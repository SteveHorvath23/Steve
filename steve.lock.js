(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const TIMEZONE = 'Europe/Budapest';

    // Magyarországi időpontok (nyári/téli óraátállást automatikusan kezeli)
    // Formátum: 'YYYY-MM-DD HH:mm' vagy 'YYYY-MM-DD HH:mm:ss'
    const LOCK_START = '2026-12-31 19:00';
    const LOCK_END   = '2027-01-01 00:30';

    // Háttérvideó (töltsd fel a tárhelyre, pl. /assets/steve-lock-bg.mp4)
    const LOCK_VIDEO_MP4  = '/assets/steve-lock-bg.mp4';
    const LOCK_VIDEO_WEBM = '';
    const LOCK_VIDEO_POSTER = '';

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
        const bleedBottom = 160;
        const height = baseHeight + bleedBottom;
        const offsetLeft = vv ? Math.min(0, Math.round(vv.offsetLeft)) : 0;
        const offsetTop = vv ? Math.min(0, Math.round(vv.offsetTop)) : 0;

        el.style.setProperty('left', `${offsetLeft}px`, 'important');
        el.style.setProperty('top', `${offsetTop}px`, 'important');
        el.style.setProperty('width', `${width}px`, 'important');
        el.style.setProperty('height', `${height}px`, 'important');
        el.style.setProperty('min-width', `${width}px`, 'important');
        el.style.setProperty('min-height', `${height}px`, 'important');
        el.style.setProperty('max-width', 'none', 'important');
        el.style.setProperty('padding-bottom', `calc(28px + env(safe-area-inset-bottom) + ${bleedBottom}px)`, 'important');
    }

    function forceVideoAutostart(overlayEl) {
        const root = overlayEl || document.getElementById(OVERLAY_ID);
        if (!root) return;
        const video = root.querySelector('video');
        if (!video) return;

        video.muted = true;
        video.defaultMuted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.setAttribute('muted', '');
        video.setAttribute('autoplay', '');
        video.setAttribute('loop', '');
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');

        const tryPlay = () => {
            if (!video.paused) return;
            const p = video.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => {});
            }
        };

        if (!video.dataset.steveAutostartBound) {
            video.dataset.steveAutostartBound = '1';
            video.addEventListener('loadedmetadata', tryPlay, { passive: true });
            video.addEventListener('canplay', tryPlay, { passive: true });
            video.addEventListener('canplaythrough', tryPlay, { passive: true });
            root.addEventListener('touchstart', tryPlay, { passive: true });
            root.addEventListener('pointerdown', tryPlay, { passive: true });
        }

        tryPlay();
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
                background: #07070a !important;
            }
            #${OVERLAY_ID} {
                position: fixed !important;
                top: 0 !important;
                right: 0 !important;
                bottom: calc(-1 * env(safe-area-inset-bottom) - 160px) !important;
                left: 0 !important;
                width: 100vw !important;
                min-width: 100% !important;
                max-width: none !important;
                min-height: calc(100lvh + 160px) !important;
                transform: none !important;
                z-index: 2147483647 !important;
                isolation: isolate !important;
                overflow: hidden !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: space-between !important;
                box-sizing: border-box !important;
                padding: calc(28px + env(safe-area-inset-top)) calc(24px + env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom) + 160px) calc(24px + env(safe-area-inset-left)) !important;
                background: #07070a radial-gradient(circle at 50% 24%, rgba(124, 58, 237, 0.42), rgba(7, 7, 10, 0.94) 58%, rgba(14, 116, 144, 0.35) 100%) !important;
                color: #f5f5f7 !important;
                text-align: center !important;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif !important;
                opacity: 1 !important;
                transition: opacity 0.25s ease !important;
            }
            #${OVERLAY_ID}.is-unlocking { opacity: 0 !important; pointer-events: none !important; }
            .steve-lock-video-wrap {
                position: absolute !important;
                inset: 0 !important;
                width: 100% !important;
                height: 100% !important;
                z-index: 0 !important;
                pointer-events: none !important;
                overflow: hidden !important;
            }
            .steve-lock-video {
                position: absolute !important;
                inset: 0 !important;
                width: 100% !important;
                height: 100% !important;
                min-width: 100% !important;
                min-height: 100% !important;
                object-fit: cover !important;
                object-position: center !important;
                display: block !important;
            }
            .steve-lock-veil {
                position: absolute !important;
                inset: 0 !important;
                z-index: 0 !important;
                pointer-events: none !important;
                background: radial-gradient(circle at 50% 26%, rgba(139, 92, 246, 0.22), rgba(7, 7, 10, 0.56) 62%, rgba(8, 47, 73, 0.48) 100%) !important;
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
                color: #d4d4d8;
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
                color: #b8b8c0;
            }
        `;
        targetHead.appendChild(style);
    }

    function buildVideoMarkup() {
        if (!LOCK_VIDEO_MP4 && !LOCK_VIDEO_WEBM) return '';
        const sources = [];
        if (LOCK_VIDEO_WEBM) sources.push(`<source src="${LOCK_VIDEO_WEBM}" type="video/webm">`);
        if (LOCK_VIDEO_MP4) sources.push(`<source src="${LOCK_VIDEO_MP4}" type="video/mp4">`);
        const posterAttr = LOCK_VIDEO_POSTER ? ` poster="${LOCK_VIDEO_POSTER}"` : '';
        return `
            <div class="steve-lock-video-wrap" aria-hidden="true">
                <video class="steve-lock-video" autoplay loop muted playsinline webkit-playsinline preload="auto"${posterAttr}>
                    ${sources.join('')}
                </video>
            </div>
        `.trim();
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
            forceVideoAutostart(el);
            return el;
        }
        injectStyles();
        if (document.documentElement) document.documentElement.classList.add('steve-lock-active');

        el = document.createElement('div');
        el.id = OVERLAY_ID;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.classList.toggle('is-dark', resolveIsDark());

        const year = getHungaryYear(nowMsForYear || Date.now());
        el.innerHTML = `
            ${buildVideoMarkup()}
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
        forceVideoAutostart(el);
        return el;
    }

    function removeOverlay() {
        const el = document.getElementById(OVERLAY_ID);
        if (document.documentElement) document.documentElement.classList.remove('steve-lock-active');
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
        syncNetworkTime();
        if (!checkTimer) checkTimer = window.setInterval(tick, 1000);
        if (!syncTimer) syncTimer = window.setInterval(syncNetworkTime, 30000);
        document.addEventListener('visibilitychange', () => {
            syncNetworkTime();
            tick();
            forceVideoAutostart();
        });
        window.addEventListener('focus', () => {
            syncNetworkTime();
            tick();
            forceVideoAutostart();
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