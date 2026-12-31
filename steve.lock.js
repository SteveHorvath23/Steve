(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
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
        const visibleHeight = Math.max(window.innerHeight || 0, vv ? Math.round(vv.height) : 0);
        const bleedTop = 120;
        const bleedBottom = 220;
        const totalHeight = visibleHeight + bleedTop + bleedBottom;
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
        el.style.setProperty('padding', '0', 'important');

        const frame = el.querySelector('.steve-lock-frame');
        if (frame) {
            frame.style.setProperty('margin-top', `${bleedTop}px`, 'important');
            frame.style.setProperty('height', `${visibleHeight}px`, 'important');
            frame.style.setProperty('min-height', `${visibleHeight}px`, 'important');
            frame.style.setProperty('max-height', `${visibleHeight}px`, 'important');
            frame.style.setProperty('width', `${width}px`, 'important');
        }

        const cr = el.querySelector('.steve-lock-copyright');
        if (cr) {
            const bottomOffset = vv
                ? Math.max(0, Math.round((window.innerHeight || visibleHeight) - (vv.height + vv.offsetTop)))
                : 0;
            cr.style.setProperty(
                'bottom',
                `calc(14px + env(safe-area-inset-bottom) + ${bottomOffset}px)`,
                'important'
            );
        }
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
                justify-content: flex-start !important;
                box-sizing: border-box !important;
                background: #07070d !important;
                color: #f5f5f7 !important;
                text-align: center !important;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif !important;
                opacity: 1 !important;
                transition: opacity 0.25s ease !important;
            }
            #${OVERLAY_ID}.is-unlocking { opacity: 0 !important; pointer-events: none !important; }
            .steve-lock-frame {
                position: relative !important;
                z-index: 1 !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                width: 100% !important;
                height: 100dvh !important;
                padding: calc(28px + env(safe-area-inset-top)) calc(24px + env(safe-area-inset-right)) calc(56px + env(safe-area-inset-bottom)) calc(24px + env(safe-area-inset-left)) !important;
            }
            .steve-lock-center {
                position: relative !important;
                z-index: 1 !important;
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
                position: fixed !important;
                left: 0 !important;
                right: 0 !important;
                bottom: calc(14px + env(safe-area-inset-bottom)) !important;
                z-index: 2147483647 !important;
                width: 100% !important;
                padding: 8px 16px 0 !important;
                text-align: center !important;
                font-size: 12px !important;
                line-height: 1.4 !important;
                color: #c4c4cc !important;
                pointer-events: none !important;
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
            <div class="steve-lock-frame">
                <div class="steve-lock-center">
                    <div class="steve-lock-mark">Steve</div>
                    <div class="steve-lock-title">${LOCK_TITLE}</div>
                    <div class="steve-lock-msg">${LOCK_MESSAGE}</div>
                </div>
            </div>
            <div class="steve-lock-copyright" id="steveLockCopyright">Copyright © ${year} Steve Inc. Minden jog fenntartva.</div>
        `.trim();

        const mountTarget = document.body || document.documentElement;
        if (mountTarget) mountTarget.appendChild(el);
        syncViewportBounds();
        return el;
    }

    function removeOverlay() {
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
        });
        window.addEventListener('focus', () => {
            syncNetworkTime();
            tick();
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