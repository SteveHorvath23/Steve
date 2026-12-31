(function () {
    const STYLE_ID = 'steveWebappSplashStyles';
    const SPLASH_ID = 'steveWebappSplash';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const MIN_DURATION_MS = 950;
    const MAX_DURATION_MS = 2200;

    function isIndexPage() {
        const path = (window.location.pathname || '/').toLowerCase();
        return path === '/' || path === '/index.html' || path.endsWith('/index.html');
    }

    function isStandaloneWebapp() {
        if (window.navigator && window.navigator.standalone === true) {
            return true;
        }
        if (typeof window.matchMedia === 'function') {
            const modes = ['standalone', 'fullscreen', 'minimal-ui'];
            for (let i = 0; i < modes.length; i++) {
                if (window.matchMedia('(display-mode: ' + modes[i] + ')').matches) {
                    return true;
                }
            }
        }
        return false;
    }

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
            html.steve-splash-active,
            html.steve-splash-active body {
                overflow: hidden !important;
            }
            #${SPLASH_ID} {
                position: fixed;
                inset: 0;
                z-index: 2147483647;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 20px;
                padding: calc(24px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom));
                background: #f5f5f7;
                color: #1d1d1f;
                opacity: 1;
                visibility: visible;
                transition: opacity 0.36s ease, visibility 0.36s ease;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
            }
            #${SPLASH_ID}.is-dark {
                background: #07070a;
                color: #f5f5f7;
            }
            #${SPLASH_ID}.is-hiding {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
            }
            .steve-splash-mark {
                font-family: 'Caveat', -apple-system, BlinkMacSystemFont, sans-serif;
                font-size: 64px;
                font-weight: 600;
                line-height: 1;
                letter-spacing: -0.02em;
                transform: rotate(-2.5deg);
            }
            .steve-splash-bar {
                width: 148px;
                height: 3px;
                border-radius: 999px;
                overflow: hidden;
                background: rgba(0, 0, 0, 0.12);
            }
            #${SPLASH_ID}.is-dark .steve-splash-bar {
                background: rgba(255, 255, 255, 0.16);
            }
            .steve-splash-bar > span {
                display: block;
                width: 48%;
                height: 100%;
                border-radius: 999px;
                background: #0071e3;
                animation: steveSplashSweep 1.05s ease-in-out infinite;
            }
            #${SPLASH_ID}.is-dark .steve-splash-bar > span {
                background: #2997ff;
            }
            @keyframes steveSplashSweep {
                0% { transform: translateX(-110%); }
                50% { transform: translateX(160%); }
                100% { transform: translateX(280%); }
            }
        `;
        document.head.appendChild(style);
    }

    function createSplashDom() {
        if (!document.documentElement || document.getElementById(SPLASH_ID)) return null;
        injectStyles();
        document.documentElement.classList.add('steve-splash-active');

        const el = document.createElement('div');
        el.id = SPLASH_ID;
        el.setAttribute('aria-hidden', 'true');
        if (resolveIsDark()) el.classList.add('is-dark');

        el.innerHTML = `
            <div class="steve-splash-mark">Steve</div>
            <div class="steve-splash-bar"><span></span></div>
        `.trim();

        const blockSplashEvent = (e) => e.preventDefault();
        el.addEventListener('contextmenu', blockSplashEvent, { capture: true });
        el.addEventListener('selectstart', blockSplashEvent, { capture: true });
        el.addEventListener('dragstart', blockSplashEvent, { capture: true });

        (document.body || document.documentElement).appendChild(el);
        return el;
    }

    function syncSplashTheme(el) {
        if (!el) return;
        el.classList.toggle('is-dark', resolveIsDark());
    }

    function runWebappSplash() {
        if (!isIndexPage() || !isStandaloneWebapp()) return;
        if (window.__steveSplashRan) return;
        window.__steveSplashRan = true;

        const startedAt = Date.now();
        const splashEl = createSplashDom();
        if (!splashEl) return;

        let finished = false;
        const finishSplash = () => {
            if (finished) return;
            finished = true;
            syncSplashTheme(splashEl);
            splashEl.classList.add('is-hiding');
            document.documentElement.classList.remove('steve-splash-active');
            window.setTimeout(() => {
                if (splashEl && splashEl.parentNode) {
                    splashEl.parentNode.removeChild(splashEl);
                }
            }, 420);
        };

        const scheduleFinish = () => {
            const elapsed = Date.now() - startedAt;
            const waitMs = Math.max(0, MIN_DURATION_MS - elapsed);
            window.setTimeout(finishSplash, waitMs);
        };

        if (document.readyState === 'complete') {
            scheduleFinish();
        } else {
            window.addEventListener('load', scheduleFinish, { once: true });
        }

        window.setTimeout(finishSplash, MAX_DURATION_MS);

        if (typeof MutationObserver === 'function') {
            const themeObs = new MutationObserver(() => syncSplashTheme(splashEl));
            if (document.body) {
                themeObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
            }
            window.setTimeout(() => themeObs.disconnect(), MAX_DURATION_MS + 500);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runWebappSplash, { once: true });
    } else {
        runWebappSplash();
    }
})();
