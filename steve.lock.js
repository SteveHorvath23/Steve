(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const TIMEZONE = 'Europe/Budapest';

    // Csak nap és idő (magyarországi idő szerint, nyári/téli óraátállást automatikusan kezeli):
    // Formátum: 'YYYY-MM-DD HH:mm' vagy 'YYYY-MM-DD HH:mm:ss'
    const LOCK_START = '2026-12-31 19:00';
    const LOCK_END   = '2026-12-31 19:55';

    // Ha nem sikerül hálózati időt lekérni, zárva tartja az oldalt (eszközóra-csalás ellen)
    const FAIL_CLOSED_IF_NO_NET_TIME = true;

    const LOCK_TITLE = 'Karbantartás alatt';
    const LOCK_MESSAGE = 'A weboldal jelenleg átmenetileg zárolva van. A megadott idő letelte után az oldal automatikusan újratöltődik, és ott folytathatod, ahol abbahagytad.';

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

    // Monoton horgony a megbízható hálózati időhöz (eszközóra-csalás ellen)
    let trustedEpochMs = null;
    let trustedPerfMs = null;
    let syncInFlight = false;

    let wasLocked = false;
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

    async function syncNetworkTime() {
        if (syncInFlight) return;
        syncInFlight = true;

        const perfBefore = typeof performance !== 'undefined' ? performance.now() : 0;

        try {
            const bustUrl = `${window.location.origin}/?steve_time_sync=${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const res = await fetch(bustUrl, {
                method: 'HEAD',
                cache: 'no-store',
                credentials: 'omit'
            });

            const dateHeader = res.headers.get('date');
            const parsedHeaderMs = dateHeader ? Date.parse(dateHeader) : NaN;

            if (!Number.isNaN(parsedHeaderMs)) {
                const perfAfter = typeof performance !== 'undefined' ? performance.now() : perfBefore;
                const rttCompensation = Math.max(0, (perfAfter - perfBefore) / 2);
                trustedEpochMs = parsedHeaderMs + rttCompensation;
                trustedPerfMs = perfAfter;
                tick();
                return;
            }
        } catch (_) {}

        try {
            const res = await fetch('https://worldtimeapi.org/api/timezone/Europe/Budapest', {
                cache: 'no-store'
            });
            if (res.ok) {
                const data = await res.json();
                const parsed = data && typeof data.unixtime === 'number' ? data.unixtime * 1000 : NaN;
                if (!Number.isNaN(parsed)) {
                    trustedEpochMs = parsed;
                    trustedPerfMs = typeof performance !== 'undefined' ? performance.now() : 0;
                    tick();
                }
            }
        } catch (_) {} finally {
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
                top: 0 !important;
                right: 0 !important;
                bottom: 0 !important;
                left: 0 !important;
                width: 100% !important;
                height: 100% !important;
                height: 100dvh !important;
                margin: 0 !important;
            }
            #${OVERLAY_ID} {
                position: fixed !important;
                top: 0 !important;
                right: 0 !important;
                bottom: 0 !important;
                left: 0 !important;
                inset: 0 !important;
                width: 100% !important;
                height: 100% !important;
                min-height: 100svh !important;
                min-height: 100dvh !important;
                z-index: 2147483647 !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: space-between !important;
                box-sizing: border-box !important;
                padding: calc(28px + env(safe-area-inset-top)) 24px calc(22px + env(safe-area-inset-bottom)) !important;
                background: #f5f5f7 !important;
                color: #1d1d1f !important;
                text-align: center !important;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif !important;
                -webkit-user-select: none !important;
                user-select: none !important;
                -webkit-touch-callout: none !important;
                touch-action: none !important;
            }
            #${OVERLAY_ID}.is-dark {
                background: #07070a !important;
                color: #f5f5f7 !important;
            }
            .steve-lock-center {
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
                color: #6e6e73;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-msg {
                color: #a1a1a6;
            }
            .steve-lock-copyright {
                flex: 0 0 auto;
                width: 100%;
                padding-top: 16px;
                text-align: center;
                font-size: 12px;
                line-height: 1.4;
                color: #86868b;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-copyright {
                color: #a1a1a6;
            }
        `;
        targetHead.appendChild(style);
    }

    function createOverlay(nowMsForYear) {
        let el = document.getElementById(OVERLAY_ID);
        if (el) return el;

        injectStyles();
        if (document.documentElement) {
            document.documentElement.classList.add('steve-lock-active');
        }

        el = document.createElement('div');
        el.id = OVERLAY_ID;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.classList.toggle('is-dark', resolveIsDark());

        const year = getHungaryYear(nowMsForYear || Date.now());
        el.innerHTML = `
            <div class="steve-lock-center">
                <div class="steve-lock-mark">Steve</div>
                <div class="steve-lock-title">${LOCK_TITLE}</div>
                <div class="steve-lock-msg">${LOCK_MESSAGE}</div>
            </div>
            <div class="steve-lock-copyright" id="steveLockCopyright">Copyright © ${year} Steve Inc. Minden jog fenntartva.</div>
        `.trim();

        const blockEvent = (e) => e.preventDefault();
        el.addEventListener('contextmenu', blockEvent, { capture: true });
        el.addEventListener('selectstart', blockEvent, { capture: true });
        el.addEventListener('dragstart', blockEvent, { capture: true });
        el.addEventListener('touchmove', blockEvent, { passive: false, capture: true });

        const mountTarget = document.body || document.documentElement;
        if (mountTarget) {
            mountTarget.appendChild(el);
        }
        return el;
    }

    function removeOverlay() {
        const el = document.getElementById(OVERLAY_ID);
        if (el && el.parentNode) {
            el.parentNode.removeChild(el);
        }
        if (document.documentElement) {
            document.documentElement.classList.remove('steve-lock-active');
        }
    }

    function renderLock(nowMsForYear) {
        wasLocked = true;
        const el = createOverlay(nowMsForYear);
        if (el) {
            el.classList.toggle('is-dark', resolveIsDark());
            if (!el.parentNode && (document.body || document.documentElement)) {
                (document.body || document.documentElement).appendChild(el);
            }
        }

        const cr = document.getElementById('steveLockCopyright');
        if (cr) {
            const year = getHungaryYear(nowMsForYear || Date.now());
            const text = `Copyright © ${year} Steve Inc. Minden jog fenntartva.`;
            if (cr.textContent !== text) {
                cr.textContent = text;
            }
        }
    }

    function tick() {
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return;

        const trustedNow = getTrustedNowMs();

        if (trustedNow === null) {
            if (FAIL_CLOSED_IF_NO_NET_TIME) {
                renderLock(Date.now());
            }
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
            if (checkTimer) {
                clearInterval(checkTimer);
                checkTimer = null;
            }
            if (syncTimer) {
                clearInterval(syncTimer);
                syncTimer = null;
            }
            window.location.reload();
        } else {
            removeOverlay();
        }
    }

    function startLoop() {
        syncNetworkTime();
        tick();

        if (!checkTimer) {
            checkTimer = window.setInterval(tick, 1000);
        }
        if (!syncTimer) {
            syncTimer = window.setInterval(syncNetworkTime, 30000);
        }

        document.addEventListener('visibilitychange', () => {
            syncNetworkTime();
            tick();
        });
        window.addEventListener('focus', () => {
            syncNetworkTime();
            tick();
        });
    }

    startLoop();
})();
