(() => {
    const DEFAULT_DURATION_MS = 1000;
    const FADE_MS = 200;

    function ensureStyle() {
        if (document.getElementById('steve-splash-style')) return;
        const style = document.createElement('style');
        style.id = 'steve-splash-style';
        style.textContent = `
            :root {
                --steve-splash-duration: ${DEFAULT_DURATION_MS}ms;
                --steve-splash-fade: ${FADE_MS}ms;
            }
            .splash-screen {
                position: fixed;
                inset: 0;
                z-index: 9999;
                background: var(--bg, #f5f5f7);
                color: var(--text, #1d1d1f);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 22px;
                opacity: 1;
                visibility: visible;
                transition:
                    opacity var(--steve-splash-fade) cubic-bezier(0.22, 1, 0.36, 1),
                    visibility var(--steve-splash-fade) linear;
            }
            .splash-screen.hidden {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
            }
            .splash-logo {
                font-family: 'Caveat', cursive;
                font-size: clamp(68px, 14vw, 108px);
                font-weight: 600;
                transform: rotate(-2.5deg);
                line-height: 1;
                color: var(--text, #1d1d1f);
            }
            .splash-progress-track {
                width: min(220px, 60vw);
                height: 4px;
                border-radius: 999px;
                background: var(--track-bg, rgba(0, 0, 0, 0.08));
                overflow: hidden;
            }
            .splash-progress-bar {
                width: 0%;
                height: 100%;
                background: var(--text, #1d1d1f);
                border-radius: 999px;
            }
            .splash-screen.animate .splash-progress-bar {
                animation: steveSplashProgress var(--steve-splash-duration) linear forwards;
            }
            @keyframes steveSplashProgress {
                from { width: 0%; }
                to { width: 100%; }
            }
            .splash-copyright {
                position: fixed;
                left: 16px;
                right: 16px;
                bottom: calc(10px + env(safe-area-inset-bottom));
                text-align: center;
                font-size: 12px;
                color: var(--text-secondary, #6e6e73);
                pointer-events: none;
            }
        `;
        document.head.appendChild(style);
    }

    function getCopyrightText() {
        const year = Math.max(2026, new Date().getFullYear());
        return `Copyright © ${year} Steve Store. Minden jog fenntartva.`;
    }

    function ensureDom() {
        let el = document.getElementById('splashScreen');
        if (!el) {
            el = document.createElement('div');
            el.id = 'splashScreen';
            el.className = 'splash-screen animate';
            el.setAttribute('aria-label', 'Oldal betöltése');
            el.innerHTML = `
                <span class="splash-logo">Steve</span>
                <div class="splash-progress-track">
                    <div class="splash-progress-bar"></div>
                </div>
                <p class="splash-copyright" data-dynamic-copyright>${getCopyrightText()}</p>
            `;
            (document.body || document.documentElement).appendChild(el);
        }
        const cp = el.querySelector('[data-dynamic-copyright]');
        if (cp) cp.textContent = getCopyrightText();
        return el;
    }

    let hideTimer = null;

    function hide() {
        clearTimeout(hideTimer);
        hideTimer = null;
        const el = ensureDom();
        el.classList.add('hidden');
        document.documentElement.classList.remove('is-loading');
        if (document.body) document.body.classList.remove('is-loading');
    }

    function show(durationMs = DEFAULT_DURATION_MS, onDone = null) {
        clearTimeout(hideTimer);
        ensureStyle();
        const el = ensureDom();
        const cp = el.querySelector('[data-dynamic-copyright]');
        if (cp) cp.textContent = getCopyrightText();

        document.documentElement.style.setProperty('--steve-splash-duration', `${durationMs}ms`);
        document.documentElement.classList.add('is-loading');
        if (document.body) document.body.classList.add('is-loading');

        el.classList.remove('animate', 'hidden');
        void el.offsetWidth;
        el.classList.add('animate');

        hideTimer = setTimeout(() => {
            hide();
            if (window.SteveLockScreen && typeof window.SteveLockScreen.check === 'function') {
                window.SteveLockScreen.check(false);
            }
            if (typeof onDone === 'function') onDone();
        }, durationMs);
    }

    function init() {
        ensureStyle();
        ensureDom();
        show(DEFAULT_DURATION_MS);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    window.addEventListener('pageshow', () => {
        hide();
        if (window.SteveLockScreen && typeof window.SteveLockScreen.check === 'function') {
            window.SteveLockScreen.check(true);
        }
    });

    window.SteveSplash = { show, hide, init };
})();