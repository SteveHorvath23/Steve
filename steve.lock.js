(function () {
    const STYLE_ID = 'steveLockStyles';
    const OVERLAY_ID = 'steveLockOverlay';
    const THEME_STORAGE_KEY = 'steve_theme_mode';

    // Itt állítsd be a zárolás kezdetét és végét (ISO formátum, magyar időzóna: +01:00 télen, +02:00 nyáron)
    const LOCK_START = '2026-12-31T19:00:00+01:00';
    const LOCK_END   = '2026-12-31T19:25:00+01:00';

    const LOCK_TITLE = 'Karbantartás alatt';
    const LOCK_MESSAGE = 'A weboldal jelenleg átmenetileg zárolva van. A megadott idő letelte után az oldal automatikusan újratöltődik, és ott folytathatod, ahol abbahagytad.';

    const startMs = new Date(LOCK_START).getTime();
    const endMs = new Date(LOCK_END).getTime();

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
                padding: calc(24px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom));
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
            .steve-lock-countdown {
                margin-top: 6px;
                padding: 12px 24px;
                border-radius: 999px;
                font-size: 22px;
                font-weight: 700;
                font-variant-numeric: tabular-nums;
                background: rgba(0, 0, 0, 0.06);
                color: #1d1d1f;
            }
            #${OVERLAY_ID}.is-dark .steve-lock-countdown {
                background: rgba(255, 255, 255, 0.12);
                color: #f5f5f7;
            }
        `;
        document.head.appendChild(style);
    }

    function formatRemaining(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        const pad = (n) => String(n).padStart(2, '0');
        return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    }

    function createOverlay() {
        let el = document.getElementById(OVERLAY_ID);
        if (el) return el;

        injectStyles();
        document.documentElement.classList.add('steve-lock-active');

        el = document.createElement('div');
        el.id = OVERLAY_ID;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.classList.toggle('is-dark', resolveIsDark());

        el.innerHTML = `
            <div class="steve-lock-mark">Steve</div>
            <div class="steve-lock-title">${LOCK_TITLE}</div>
            <div class="steve-lock-msg">${LOCK_MESSAGE}</div>
            <div class="steve-lock-countdown" id="steveLockCountdown">--:--</div>
        `.trim();

        const blockEvent = (e) => e.preventDefault();
        el.addEventListener('contextmenu', blockEvent, { capture: true });
        el.addEventListener('selectstart', blockEvent, { capture: true });
        el.addEventListener('dragstart', blockEvent, { capture: true });

        (document.body || document.documentElement).appendChild(el);
        return el;
    }

    function tick() {
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return;

        const now = Date.now();
        const isLockedNow = now >= startMs && now < endMs;

        if (isLockedNow) {
            wasLocked = true;
            const el = createOverlay();
            el.classList.toggle('is-dark', resolveIsDark());

            const cd = document.getElementById('steveLockCountdown');
            if (cd) {
                cd.textContent = formatRemaining(endMs - now);
            }
            return;
        }

        if (wasLocked && now >= endMs) {
            wasLocked = false;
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
