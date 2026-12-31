(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
    const THEME_STORAGE_KEY = 'steve_theme_mode';

    // Világóra (UTC) időpontok: Z a végén, nincs téli/nyári időszámítás-eltolás
    const LOCK_START_UTC = '2026-12-31T19:00:00Z';
    const LOCK_END_UTC   = '2026-12-31T20:00:00Z';

    const LOCK_TITLE = 'Karbantartás alatt';
    const LOCK_MESSAGE = 'A weboldal jelenleg átmenetileg zárolva van. A megadott idő letelte után az oldal automatikusan újratöltődik, és ott folytathatod, ahol abbahagytad.';

    const startMs = Date.parse(LOCK_START_UTC);
    const endMs = Date.parse(LOCK_END_UTC);

    let wasLocked = false;
    let checkTimer = null;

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

    function getUtcYear(nowUtcMs) {
        return new Date(nowUtcMs).getUTCFullYear();
    }

    function injectStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            html.steve-lock-active,
            html.steve-lock-active body {
                overflow: hidden !important;
            }
            #${OVERLAY_ID} {
                position: fixed;
                inset: 0;
                z-index: 2147483647;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 18px;
                padding: calc(24px + env(safe-area-inset-top)) 24px calc(56px + env(safe-area-inset-bottom));
                background: #f5f5f7;
                color: #1d1d1f;
                text-align: center;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
            }
            #${OVERLAY_ID}.is-dark {
                background: #07070a;
                color: #f5f5f7;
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
                position: absolute;
                left: 24px;
                right: 24px;
                bottom: calc(20px + env(safe-area-inset-bottom));
                text-align: center;
                font-size: 12px;
                line-height: 1.4;
                color: #86868b;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-copyright {
                color: #a1a1a6;
            }
        `;
        document.head.appendChild(style);
    }

    function createOverlay(nowUtcMs) {
        let el = document.getElementById(OVERLAY_ID);
        if (el) return el;

        injectStyles();
        document.documentElement.classList.add('steve-lock-active');

        el = document.createElement('div');
        el.id = OVERLAY_ID;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.classList.toggle('is-dark', resolveIsDark());

        const year = getUtcYear(nowUtcMs);
        el.innerHTML = `
            <div class="steve-lock-mark">Steve</div>
            <div class="steve-lock-title">${LOCK_TITLE}</div>
            <div class="steve-lock-msg">${LOCK_MESSAGE}</div>
            <div class="steve-lock-copyright" id="steveLockCopyright">Copyright © ${year} Steve Inc. Minden jog fenntartva.</div>
        `.trim();

        const blockEvent = (e) => e.preventDefault();
        el.addEventListener('contextmenu', blockEvent, { capture: true });
        el.addEventListener('selectstart', blockEvent, { capture: true });
        el.addEventListener('dragstart', blockEvent, { capture: true });

        (document.body || document.documentElement).appendChild(el);
        return el;
    }

    function removeOverlay() {
        const el = document.getElementById(OVERLAY_ID);
        if (el && el.parentNode) {
            el.parentNode.removeChild(el);
        }
        document.documentElement.classList.remove('steve-lock-active');
    }

    function tick() {
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return;

        // Aktuális világóra (UTC epoch ms)
        const nowUtcMs = Date.now();
        const isLockedNow = nowUtcMs >= startMs && nowUtcMs < endMs;

        if (isLockedNow) {
            wasLocked = true;
            const el = createOverlay(nowUtcMs);
            el.classList.toggle('is-dark', resolveIsDark());

            const cr = document.getElementById('steveLockCopyright');
            if (cr) {
                const year = getUtcYear(nowUtcMs);
                const text = `Copyright © ${year} Steve Inc. Minden jog fenntartva.`;
                if (cr.textContent !== text) {
                    cr.textContent = text;
                }
            }
            return;
        }

        if (wasLocked && nowUtcMs >= endMs) {
            wasLocked = false;
            removeOverlay();
            if (checkTimer) {
                clearInterval(checkTimer);
                checkTimer = null;
            }
            window.location.reload();
        }
    }

    function initLock() {
        tick();
        if (!checkTimer) {
            checkTimer = window.setInterval(tick, 1000);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLock, { once: true });
    } else {
        initLock();
    }
})();
