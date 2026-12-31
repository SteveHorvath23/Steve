(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
    const BACKDROP_ID = 'steveLockBackdrop';
    const BG_SCRIPT_ID = 'steveLockBgScript';
    const BG_SCRIPT_FILE = 'steve.lock.video.js';
    const BG_SCRIPT_VERSION = '20261231-2135';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const TIMEZONE = 'Europe/Budapest';

    // Magyarországi időpontok (nyári/téli óraátállást automatikusan kezeli)
    // Formátum: 'YYYY-MM-DD HH:mm' vagy 'YYYY-MM-DD HH:mm:ss'
    const LOCK_START = '2026-12-31 19:00';
    const LOCK_END   = '2027-01-01 00:30';

    // Ha true, hálózati idő hiányában is zárva tartja az oldalt
    const FAIL_CLOSED_IF_NO_NET_TIME = true;

    const LOCK_TITLE = 'Karbantartás alatt';
    const LOCK_MESSAGE = 'A weboldal jelenleg átmenetileg zárolva van. A megadott idő letelte után a zárolás automatikusan megszűnik, és ott folytathatod, ahol abbahagytad.';

    function parseLocalWallClock(str) {
        const match = String(str || '').trim().match(
            /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/
        );
        if (!match) return null;
        return {
            year: Number(match[1]),
            month: Number(match[2]),
            day: Number(match[3]),
            hour: Number(match[4]),
            minute: Number(match[5]),
            second: Number(match[6] || 0)
        };
    }

    function getZoneParts(epochMs, timeZone) {
        const dtf = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });
        const parts = dtf.formatToParts(new Date(epochMs));
        const map = {};
        for (let i = 0; i < parts.length; i++) {
            if (parts[i].type !== 'literal') {
                map[parts[i].type] = Number(parts[i].value);
            }
        }
        return map;
    }

    function wallClockToEpochMs(wall, timeZone) {
        if (!wall) return NaN;
        const targetAsUtc = Date.UTC(
            wall.year,
            wall.month - 1,
            wall.day,
            wall.hour,
            wall.minute,
            wall.second
        );

        let guess = targetAsUtc;
        for (let i = 0; i < 3; i++) {
            const p = getZoneParts(guess, timeZone);
            const currentAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
            guess += (targetAsUtc - currentAsUtc);
        }
        return guess;
    }

    const startWall = parseLocalWallClock(LOCK_START);
    const endWall = parseLocalWallClock(LOCK_END);
    const startMs = wallClockToEpochMs(startWall, TIMEZONE);
    const endMs = wallClockToEpochMs(endWall, TIMEZONE);

    let trustedEpochMs = null;
    let trustedPerfMs = null;
    let syncInFlight = false;
    let wasLocked = false;
    let removeTimer = null;
    let checkTimer = null;
    let syncTimer = null;
    let prevHtmlBg = '';
    let prevBodyBg = '';
    let bgScriptReady = false;
    let bgLoadFailed = false;
    let bgRetryCount = 0;

    function resolveIsDark() {
        if (document.body && document.body.classList.contains('theme-dark')) return true;
        if (document.documentElement && document.documentElement.dataset.playerTheme === 'dark') return true;
        try {
            const saved = localStorage.getItem(THEME_STORAGE_KEY);
            if (saved === 'dark') return true;
            if (saved === 'light') return false;
        } catch (_) {}
        return typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-color-scheme: dark)').matches
            : false;
    }

    function getHungaryYear(epochMs) {
        try {
            const p = getZoneParts(epochMs, TIMEZONE);
            if (p && p.year) return p.year;
        } catch (_) {}
        return new Date(epochMs).getUTCFullYear();
    }

    function getTrustedNowMs() {
        if (trustedEpochMs !== null && trustedPerfMs !== null && typeof performance !== 'undefined') {
            return trustedEpochMs + (performance.now() - trustedPerfMs);
        }
        return null;
    }

    function syncViewportBounds() {
        const el = document.getElementById(OVERLAY_ID);
        if (!el) return;
        const vv = window.visualViewport;
        const width = Math.max(window.innerWidth || 0, vv ? Math.round(vv.width) : 0);
        const baseHeight = Math.max(window.innerHeight || 0, vv ? Math.round(vv.height) : 0);
        const bleedTop = 120;
        const bleedBottom = 220;
        const totalHeight = baseHeight + bleedTop + bleedBottom;
        const offsetLeft = vv ? Math.min(0, Math.round(vv.offsetLeft)) : 0;
        const offsetTop = (vv ? Math.min(0, Math.round(vv.offsetTop)) : 0) - bleedTop;

        el.style.setProperty('left', `${offsetLeft}px`, 'important');
        el.style.setProperty('top', `${offsetTop}px`, 'important');
        el.style.setProperty('width', `${width + 24}px`, 'important');
        el.style.setProperty('margin-left', '-12px', 'important');
        el.style.setProperty('height', `${totalHeight}px`, 'important');
        el.style.setProperty('min-width', `${width + 24}px`, 'important');
        el.style.setProperty('min-height', `${totalHeight}px`, 'important');
        el.style.setProperty('max-width', 'none', 'important');
        el.style.setProperty(
            'padding',
            `calc(${bleedTop}px + 28px + env(safe-area-inset-top)) calc(24px + env(safe-area-inset-right)) calc(${bleedBottom}px + 28px + env(safe-area-inset-bottom)) calc(24px + env(safe-area-inset-left))`,
            'important'
        );
    }

    function findHostScriptBaseUrl() {
        if (document.currentScript && document.currentScript.src) {
            return new URL('.', document.currentScript.src).toString();
        }
        const scripts = document.getElementsByTagName('script');
        for (let i = scripts.length - 1; i >= 0; i--) {
            const src = scripts[i] && scripts[i].src ? scripts[i].src : '';
            if (src.indexOf('steve.lock.js') !== -1) {
                return new URL('.', src).toString();
            }
        }
        return `${window.location.origin}/`;
    }

    function resolveBgScriptUrl() {
        const base = findHostScriptBaseUrl();
        const tag = `${BG_SCRIPT_VERSION}_${bgRetryCount}`;
        return `${new URL(BG_SCRIPT_FILE, base).toString()}?v=${encodeURIComponent(tag)}`;
    }

    function getExternalBgApi() {
        return window.SteveLockBg || window.steveLockBg || window.SteveLockVideo || window.steveLockVideo || null;
    }

    function applyBackdropFallback(overlayEl) {
        const root = overlayEl || document.getElementById(OVERLAY_ID);
        if (!root) return;
        const host = root.querySelector('#' + BACKDROP_ID);
        if (!host) return;
        host.style.setProperty(
            'background',
            'radial-gradient(circle at 22% 24%, rgba(139, 92, 246, 0.55), transparent 52%), radial-gradient(circle at 78% 68%, rgba(14, 165, 233, 0.48), transparent 55%), radial-gradient(circle at 52% 48%, rgba(236, 72, 153, 0.34), #07070d 78%)',
            'important'
        );
    }

    function callExternalBgStart(overlayEl) {
        const hostEl = overlayEl ? overlayEl.querySelector('#' + BACKDROP_ID) : document.getElementById(BACKDROP_ID);
        const api = getExternalBgApi();
        let handled = false;
        if (api) {
            if (typeof api.mount === 'function') { api.mount({ overlay: overlayEl, container: hostEl }); handled = true; }
            if (typeof api.start === 'function') { api.start({ overlay: overlayEl, container: hostEl }); handled = true; }
            else if (typeof api.play === 'function') { api.play({ overlay: overlayEl, container: hostEl }); handled = true; }
            else if (typeof api === 'function') { api({ overlay: overlayEl, container: hostEl }); handled = true; }
        }
        window.dispatchEvent(new CustomEvent('steve:lock-bg-start', {
            detail: { overlay: overlayEl, container: hostEl }
        }));
        if (!handled && bgLoadFailed) {
            applyBackdropFallback(overlayEl);
        }
    }

    function callExternalBgStop(overlayEl) {
        const hostEl = overlayEl ? overlayEl.querySelector('#' + BACKDROP_ID) : document.getElementById(BACKDROP_ID);
        const api = getExternalBgApi();
        if (api) {
            if (typeof api.stop === 'function') api.stop({ overlay: overlayEl, container: hostEl });
            else if (typeof api.pause === 'function') api.pause({ overlay: overlayEl, container: hostEl });
            if (typeof api.unmount === 'function') api.unmount({ overlay: overlayEl, container: hostEl });
        }
        window.dispatchEvent(new CustomEvent('steve:lock-bg-stop', {
            detail: { overlay: overlayEl, container: hostEl }
        }));
    }

    function startLockBackdrop(overlayEl) {
        const root = overlayEl || document.getElementById(OVERLAY_ID);
        if (!root) return;

        applyBackdropFallback(root);

        const api = getExternalBgApi();
        if (bgScriptReady || api) {
            callExternalBgStart(root);
            return;
        }

        let script = document.getElementById(BG_SCRIPT_ID);
        const onReady = () => {
            bgScriptReady = true;
            bgLoadFailed = false;
            const currentOverlay = document.getElementById(OVERLAY_ID);
            if (currentOverlay) callExternalBgStart(currentOverlay);
        };
        const onError = () => {
            bgLoadFailed = true;
            bgRetryCount += 1;
            if (script && script.parentNode) script.parentNode.removeChild(script);
            bgScriptReady = false;
            const currentOverlay = document.getElementById(OVERLAY_ID);
            if (currentOverlay) applyBackdropFallback(currentOverlay);
        };

        if (!script) {
            script = document.createElement('script');
            script.id = BG_SCRIPT_ID;
            script.src = resolveBgScriptUrl();
            script.async = false;
            script.addEventListener('load', onReady, { once: true });
            script.addEventListener('error', onError, { once: true });
            (document.head || document.documentElement).appendChild(script);
        } else if (!script.dataset.steveBound) {
            script.dataset.steveBound = '1';
            script.addEventListener('load', onReady, { once: true });
            script.addEventListener('error', onError, { once: true });
        }
    }

    function stopLockBackdrop() {
        const overlayEl = document.getElementById(OVERLAY_ID);
        callExternalBgStop(overlayEl);
    }

    function setTrustedTime(epochMs, perfNow) {
        if (Number.isNaN(epochMs)) return false;
        trustedEpochMs = epochMs;
        trustedPerfMs = perfNow;
        tick();
        return true;
    }

    async function syncNetworkTime() {
        if (syncInFlight) return;
        syncInFlight = true;

        const perfBefore = typeof performance !== 'undefined' ? performance.now() : 0;

        const tryHead = async () => {
            const bustUrl = `${window.location.origin}/?steve_time_sync=${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const res = await fetch(bustUrl, { method: 'HEAD', cache: 'no-store', credentials: 'omit' });
            const parsed = Date.parse(res.headers.get('date') || '');
            if (Number.isNaN(parsed)) throw new Error('no date');
            const perfAfter = typeof performance !== 'undefined' ? performance.now() : perfBefore;
            return { epochMs: parsed + Math.max(0, (perfAfter - perfBefore) / 2), perfNow: perfAfter };
        };

        const tryTimeApi = async () => {
            const res = await fetch('https://timeapi.io/api/time/current/zone?timeZone=Europe%2FBudapest', { cache: 'no-store' });
            if (!res.ok) throw new Error('timeapi');
            const data = await res.json();
            const parsed = Date.parse(data && data.dateTime ? data.dateTime : '');
            if (Number.isNaN(parsed)) throw new Error('parse');
            return { epochMs: parsed, perfNow: typeof performance !== 'undefined' ? performance.now() : 0 };
        };

        const tryWorldTime = async () => {
            const res = await fetch('https://worldtimeapi.org/api/timezone/Europe/Budapest', { cache: 'no-store' });
            if (!res.ok) throw new Error('worldtime');
            const data = await res.json();
            if (typeof data.unixtime !== 'number') throw new Error('unix');
            return { epochMs: data.unixtime * 1000, perfNow: typeof performance !== 'undefined' ? performance.now() : 0 };
        };

        try {
            const winner = await new Promise((resolve, reject) => {
                let settled = false;
                let failed = 0;
                const sources = [tryHead, tryTimeApi, tryWorldTime];
                sources.forEach((fn) => {
                    fn().then((val) => {
                        if (!settled) {
                            settled = true;
                            resolve(val);
                        }
                    }).catch(() => {
                        failed += 1;
                        if (failed === sources.length && !settled) {
                            reject(new Error('all failed'));
                        }
                    });
                });
            });
            setTrustedTime(winner.epochMs, winner.perfNow);
        } catch (_) {
            // Ha egyik forrás sem elérhető, a FAIL_CLOSED_IF_NO_NET_TIME dönt
        } finally {
            syncInFlight = false;
        }
    }

    function injectStyles() {
        const targetHead = document.head || document.documentElement;
        if (!targetHead || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            html.steve-lock-active,
            html.steve-lock-active body {
                overflow: hidden !important;
                overscroll-behavior: none !important;
                position: fixed !important;
                inset: 0 !important;
                width: 100% !important;
                height: 100lvh !important;
                height: 100dvh !important;
                margin: 0 !important;
                padding: 0 !important;
                max-width: none !important;
                background: #07070d !important;
            }
            #${OVERLAY_ID} {
                position: fixed !important;
                top: -120px !important;
                right: -12px !important;
                bottom: -220px !important;
                left: -12px !important;
                width: calc(100vw + 24px) !important;
                min-width: calc(100% + 24px) !important;
                max-width: none !important;
                min-height: calc(100lvh + 340px) !important;
                transform: none !important;
                z-index: 2147483647 !important;
                isolation: isolate !important;
                overflow: hidden !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: space-between !important;
                box-sizing: border-box !important;
                background: #07070d !important;
                color: #f5f5f7 !important;
                text-align: center !important;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif !important;
                opacity: 1 !important;
                transition: opacity 0.25s ease !important;
            }
            #${OVERLAY_ID}.is-unlocking { opacity: 0 !important; pointer-events: none !important; }
            #${BACKDROP_ID} {
                position: absolute !important;
                inset: 0 !important;
                width: 100% !important;
                height: 100% !important;
                z-index: 0 !important;
                pointer-events: none !important;
                overflow: hidden !important;
            }
            .steve-lock-veil {
                position: absolute !important;
                inset: 0 !important;
                z-index: 0 !important;
                pointer-events: none !important;
                background: radial-gradient(circle at 50% 44%, rgba(7, 7, 13, 0.28), rgba(7, 7, 13, 0.62) 72%, rgba(7, 7, 13, 0.78) 100%) !important;
            }
            .steve-lock-center {
                position: relative !important;
                z-index: 1 !important;
                flex: 1 1 auto;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 18px;
                width: 100%;
                max-width: 440px;
            }
            .steve-lock-mark {
                font-family: 'Caveat', -apple-system, BlinkMacSystemFont, sans-serif;
                font-size: 60px;
                font-weight: 600;
                line-height: 1;
                transform: rotate(-2.5deg);
            }
            .steve-lock-title {
                font-size: 26px;
                font-weight: 700;
                letter-spacing: -0.02em;
            }
            .steve-lock-msg {
                max-width: 440px;
                font-size: 16px;
                line-height: 1.48;
                color: #e4e4e7;
            }
            .steve-lock-copyright {
                position: relative !important;
                z-index: 1 !important;
                flex: 0 0 auto;
                width: 100%;
                padding-top: 16px;
                text-align: center;
                font-size: 12px;
                line-height: 1.4;
                color: #c4c4cc;
            }
        `;
        targetHead.appendChild(style);
    }

    function createOverlay(nowMsForYear) {
        if (removeTimer) {
            clearTimeout(removeTimer);
            removeTimer = null;
        }
        let el = document.getElementById(OVERLAY_ID);
        if (el) {
            el.classList.remove('is-unlocking');
            syncViewportBounds();
            startLockBackdrop(el);
            return el;
        }
        injectStyles();
        if (document.documentElement) {
            prevHtmlBg = document.documentElement.style.backgroundColor;
            document.documentElement.style.backgroundColor = '#07070d';
            document.documentElement.classList.add('steve-lock-active');
        }
        if (document.body) {
            prevBodyBg = document.body.style.backgroundColor;
            document.body.style.backgroundColor = '#07070d';
        }

        el = document.createElement('div');
        el.id = OVERLAY_ID;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.classList.toggle('is-dark', resolveIsDark());

        const year = getHungaryYear(nowMsForYear || Date.now());
        el.innerHTML = `
            <div id="${BACKDROP_ID}" aria-hidden="true"></div>
            <div class="steve-lock-veil" aria-hidden="true"></div>
            <div class="steve-lock-center">
                <div class="steve-lock-mark">Steve</div>
                <div class="steve-lock-title">${LOCK_TITLE}</div>
                <div class="steve-lock-msg">${LOCK_MESSAGE}</div>
            </div>
            <div class="steve-lock-copyright" id="steveLockCopyright">Copyright © ${year} Steve Inc. Minden jog fenntartva.</div>
        `.trim();

        const mountTarget = document.body || document.documentElement;
        if (mountTarget) mountTarget.appendChild(el);
        syncViewportBounds();
        startLockBackdrop(el);
        return el;
    }

    function removeOverlay() {
        stopLockBackdrop();
        const el = document.getElementById(OVERLAY_ID);
        if (document.documentElement) {
            document.documentElement.classList.remove('steve-lock-active');
            document.documentElement.style.backgroundColor = prevHtmlBg;
        }
        if (document.body) {
            document.body.style.backgroundColor = prevBodyBg;
        }
        if (!el || !el.parentNode) return;
        el.classList.add('is-unlocking');
        removeTimer = window.setTimeout(() => {
            removeTimer = null;
            if (el.parentNode) el.parentNode.removeChild(el);
        }, 260);
    }

    function renderLock(nowMsForYear) {
        wasLocked = true;
        const el = createOverlay(nowMsForYear);
        if (el) el.classList.toggle('is-dark', resolveIsDark());
        const cr = document.getElementById('steveLockCopyright');
        if (cr) {
            const text = `Copyright © ${getHungaryYear(nowMsForYear || Date.now())} Steve Inc. Minden jog fenntartva.`;
            if (cr.textContent !== text) cr.textContent = text;
        }
    }

    function tick() {
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return;

        const trustedNow = getTrustedNowMs();
        if (trustedNow === null) {
            if (FAIL_CLOSED_IF_NO_NET_TIME) renderLock(Date.now());
            return;
        }

        const isLockedNow = trustedNow >= startMs && trustedNow < endMs;
        if (isLockedNow) {
            renderLock(trustedNow);
            return;
        }

        if (wasLocked && trustedNow >= endMs) {
            wasLocked = false;
            removeOverlay();
            return;
        }
        removeOverlay();
    }

    function startLoop() {
        tick();
        syncNetworkTime();
        if (!checkTimer) checkTimer = window.setInterval(tick, 1000);
        if (!syncTimer) syncTimer = window.setInterval(syncNetworkTime, 30000);
        document.addEventListener('visibilitychange', () => {
            syncNetworkTime();
            tick();
            if (document.getElementById(OVERLAY_ID)) startLockBackdrop();
            else stopLockBackdrop();
        });
        window.addEventListener('focus', () => {
            syncNetworkTime();
            tick();
            if (document.getElementById(OVERLAY_ID)) startLockBackdrop();
        });
        window.addEventListener('resize', syncViewportBounds);
        window.addEventListener('orientationchange', syncViewportBounds);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', syncViewportBounds);
            window.visualViewport.addEventListener('scroll', syncViewportBounds);
        }
    }

    startLoop();
})();