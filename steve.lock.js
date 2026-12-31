(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const TIMEZONE = 'Europe/Budapest';

    // Csak nap és idő (magyarországi idő szerint, nyári/téli óraátállást automatikusan kezeli):
    // Formátum: 'YYYY-MM-DD HH:mm' vagy 'YYYY-MM-DD HH:mm:ss'
    const LOCK_START = '2026-12-31 19:00';
    const LOCK_END   = '2026-12-31 20:05';

    // Ha nem sikerül hálózati időt lekérni, zárva tartja az oldalt (eszközóra-csalás ellen)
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
                isolation: isolate !important;
                overflow: hidden !important;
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
                opacity: 1 !important;
                transition: opacity 0.3s ease !important;
            }
            #${OVERLAY_ID}.is-dark {
                background: #07070a !important;
                color: #f5f5f7 !important;
            }
            #${OVERLAY_ID}.is-unlocking {
                opacity: 0 !important;
                pointer-events: none !important;
            }
            .steve-lock-ambient {
                position: absolute !important;
                inset: -32% !important;
                z-index: 0 !important;
                pointer-events: none !important;
                overflow: hidden !important;
                filter: blur(52px) saturate(165%) !important;
                transform: translateZ(0);
            }
            .steve-lock-orb {
                position: absolute !important;
                border-radius: 999px !important;
                will-change: transform, opacity !important;
                mix-blend-mode: multiply;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-orb {
                mix-blend-mode: screen;
            }
            .steve-lock-orb--1 {
                width: 72vmax;
                height: 72vmax;
                top: -12%;
                left: -12%;
                background: radial-gradient(circle at 38% 38%, rgba(41, 151, 255, 0.50), rgba(0, 113, 227, 0.08) 72%);
                animation: steveOrbRoamA 9.5s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
            }
            .steve-lock-orb--2 {
                width: 66vmax;
                height: 66vmax;
                right: -14%;
                top: 8%;
                background: radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.40), rgba(236, 72, 153, 0.08) 72%);
                animation: steveOrbRoamB 11.2s cubic-bezier(0.42, 0, 0.58, 1) infinite;
            }
            .steve-lock-orb--3 {
                width: 74vmax;
                height: 74vmax;
                bottom: -18%;
                left: 10%;
                background: radial-gradient(circle at 50% 60%, rgba(56, 189, 248, 0.44), rgba(16, 185, 129, 0.08) 74%);
                animation: steveOrbRoamC 12.8s cubic-bezier(0.37, 0, 0.63, 1) infinite;
            }
            .steve-lock-orb--4 {
                width: 58vmax;
                height: 58vmax;
                top: 26%;
                left: 28%;
                background: radial-gradient(circle at 50% 50%, rgba(251, 146, 60, 0.30), rgba(244, 63, 94, 0.05) 72%);
                animation: steveOrbRoamD 8.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-orb--1 {
                background: radial-gradient(circle at 38% 38%, rgba(41, 151, 255, 0.46), rgba(0, 113, 227, 0) 72%);
            }
            #${OVERLAY_ID}.is-dark .steve-lock-orb--2 {
                background: radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.40), rgba(236, 72, 153, 0) 72%);
            }
            #${OVERLAY_ID}.is-dark .steve-lock-orb--3 {
                background: radial-gradient(circle at 50% 60%, rgba(34, 211, 238, 0.34), rgba(16, 185, 129, 0) 74%);
            }
            #${OVERLAY_ID}.is-dark .steve-lock-orb--4 {
                background: radial-gradient(circle at 50% 50%, rgba(251, 146, 60, 0.28), rgba(244, 63, 94, 0) 72%);
            }
            .steve-lock-veil {
                position: absolute !important;
                inset: 0 !important;
                z-index: 0 !important;
                pointer-events: none !important;
                background: radial-gradient(circle at 50% 48%, rgba(255, 255, 255, 0.52), rgba(245, 245, 247, 0.20) 68%, rgba(245, 245, 247, 0.42) 100%);
            }
            #${OVERLAY_ID}.is-dark .steve-lock-veil {
                background: radial-gradient(circle at 50% 48%, rgba(7, 7, 10, 0.44), rgba(7, 7, 10, 0.20) 68%, rgba(7, 7, 10, 0.58) 100%);
            }
            @keyframes steveOrbRoamA {
                0%   { transform: translate3d(-8%, -6%, 0) rotate(0deg) scale(1); }
                25%  { transform: translate3d(34%, 14%, 0) rotate(45deg) scale(1.18); }
                50%  { transform: translate3d(16%, 38%, 0) rotate(95deg) scale(0.92); }
                75%  { transform: translate3d(-22%, 24%, 0) rotate(140deg) scale(1.14); }
                100% { transform: translate3d(-8%, -6%, 0) rotate(180deg) scale(1); }
            }
            @keyframes steveOrbRoamB {
                0%   { transform: translate3d(12%, -10%, 0) rotate(0deg) scale(1.08); }
                25%  { transform: translate3d(-36%, 22%, 0) rotate(-55deg) scale(0.9); }
                50%  { transform: translate3d(-12%, -28%, 0) rotate(-110deg) scale(1.2); }
                75%  { transform: translate3d(26%, 32%, 0) rotate(-165deg) scale(0.96); }
                100% { transform: translate3d(12%, -10%, 0) rotate(-220deg) scale(1.08); }
            }
            @keyframes steveOrbRoamC {
                0%   { transform: translate3d(-14%, 16%, 0) rotate(0deg) scale(0.94); }
                25%  { transform: translate3d(28%, -32%, 0) rotate(60deg) scale(1.22); }
                50%  { transform: translate3d(-28%, -16%, 0) rotate(125deg) scale(1.02); }
                75%  { transform: translate3d(18%, 26%, 0) rotate(190deg) scale(0.88); }
                100% { transform: translate3d(-14%, 16%, 0) rotate(250deg) scale(0.94); }
            }
            @keyframes steveOrbRoamD {
                0%   { transform: translate3d(0%, 0%, 0) scale(0.88); opacity: 0.72; }
                33%  { transform: translate3d(-32%, -24%, 0) scale(1.24); opacity: 1; }
                66%  { transform: translate3d(30%, 22%, 0) scale(0.95); opacity: 0.8; }
                100% { transform: translate3d(0%, 0%, 0) scale(0.88); opacity: 0.72; }
            }
            @media (prefers-reduced-motion: reduce) {
                .steve-lock-orb { animation: none !important; }
                #${OVERLAY_ID} { transition: none !important; }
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
                color: #4a4a50;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-msg {
                color: #b8b8c0;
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
                color: #6e6e73;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-copyright {
                color: #a1a1a6;
            }
        `;
        targetHead.appendChild(style);
    }

    function createOverlay(nowMsForYear) {
        let el = document.getElementById(OVERLAY_ID);
        if (el) {
            el.classList.remove('is-unlocking');
            return el;
        }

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
            <div class="steve-lock-ambient" aria-hidden="true">
                <div class="steve-lock-orb steve-lock-orb--1"></div>
                <div class="steve-lock-orb steve-lock-orb--2"></div>
                <div class="steve-lock-orb steve-lock-orb--3"></div>
                <div class="steve-lock-orb steve-lock-orb--4"></div>
            </div>
            <div class="steve-lock-veil" aria-hidden="true"></div>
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
        if (document.documentElement) {
            document.documentElement.classList.remove('steve-lock-active');
        }
        if (!el || !el.parentNode) return;

        el.classList.add('is-unlocking');
        window.setTimeout(() => {
            if (el.parentNode) {
                el.parentNode.removeChild(el);
            }
        }, 320);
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
            return;
        }

        removeOverlay();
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
