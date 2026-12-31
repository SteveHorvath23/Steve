(function () {
    const STYLE_ID = 'steve404Styles';
    const ROOT_ID = 'steve404Root';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const BASE_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif';
    const systemDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    const KNOWN_PATHS = [
        '/',
        '/index.html',
        '/video.html'
    ];

    function normalizePath(pathname) {
        if (!pathname) return '/';
        const p = pathname.replace(/\/+$/, '');
        return p === '' ? '/' : p;
    }

    function isKnownRoute() {
        const current = normalizePath(window.location.pathname);
        return KNOWN_PATHS.some((route) => normalizePath(route) === current);
    }

    function getSavedThemeMode() {
        if (window.SteveHeader && typeof window.SteveHeader.getThemeMode === 'function') {
            return window.SteveHeader.getThemeMode();
        }
        try {
            const val = localStorage.getItem(THEME_STORAGE_KEY);
            return val === 'light' || val === 'dark' || val === 'auto' ? val : 'auto';
        } catch (_) {
            return 'auto';
        }
    }

    function resolveIsDark(mode) {
        if (mode === 'dark') return true;
        if (mode === 'light') return false;
        return Boolean(systemDarkQuery && systemDarkQuery.matches);
    }

    function escapeAttr(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function injectStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            body.e404-page {
                --bg: #f5f5f7;
                --text: #1d1d1f;
                --muted: #6e6e73;
                --border: #d2d2d7;
                --accent: #0071e3;
                --danger: #d92d20;
                --danger-bg: rgba(217, 45, 32, 0.08);
                --liquid-bg: rgba(255, 255, 255, 0.84);
                --liquid-border: rgba(255, 255, 255, 0.94);
                --liquid-ring: rgba(0, 0, 0, 0.06);
                --back-bg: rgba(0, 0, 0, 0.04);
                --back-border: rgba(0, 0, 0, 0.10);
                --popover-bg: #ffffff;
                --section-alt: #ffffff;
                --e404-card: #ffffff;
                --e404-text: #1d1d1f;
                --e404-muted: #6e6e73;
                --e404-border: rgba(0, 0, 0, 0.10);
                --e404-accent: #0071e3;
                display: flex;
                flex-direction: column;
                min-height: 100vh;
                margin: 0;
                background: var(--bg);
                color: var(--text);
                font-family: ${BASE_FONT};
            }
            body.e404-page.theme-dark {
                --bg: #07070a;
                --text: #f5f5f7;
                --muted: #a1a1a6;
                --border: rgba(255, 255, 255, 0.14);
                --accent: #2997ff;
                --danger: #ff453a;
                --danger-bg: rgba(255, 69, 58, 0.16);
                --liquid-bg: rgba(24, 24, 28, 0.84);
                --liquid-border: rgba(255, 255, 255, 0.14);
                --liquid-ring: rgba(255, 255, 255, 0.08);
                --back-bg: rgba(255, 255, 255, 0.08);
                --back-border: rgba(255, 255, 255, 0.14);
                --popover-bg: #141418;
                --section-alt: #1c1c21;
                --e404-card: #141418;
                --e404-text: #f5f5f7;
                --e404-muted: #a1a1a6;
                --e404-border: rgba(255, 255, 255, 0.14);
                --e404-accent: #2997ff;
            }
            body.e404-page *:not(.logo-handwriting):not(.brand) {
                font-family: inherit;
            }
            #${ROOT_ID} {
                flex: 1 0 auto;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: calc(96px + env(safe-area-inset-top)) 20px calc(36px + env(safe-area-inset-bottom));
            }
            .e404-card {
                width: min(520px, 100%);
                background: var(--e404-card);
                color: var(--e404-text);
                border: 1px solid var(--e404-border);
                border-radius: 28px;
                padding: 36px 28px;
                text-align: center;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.12);
            }
            .e404-code {
                font-size: 64px;
                font-weight: 800;
                letter-spacing: -0.04em;
                line-height: 1;
                margin-bottom: 12px;
            }
            .e404-title {
                font-size: 22px;
                font-weight: 700;
                margin-bottom: 10px;
            }
            .e404-desc {
                font-size: 15px;
                line-height: 1.5;
                color: var(--e404-muted);
                margin-bottom: 18px;
                word-break: break-word;
            }
            .e404-path {
                display: inline-block;
                font-size: 13px;
                padding: 6px 12px;
                border-radius: 999px;
                background: rgba(128, 128, 128, 0.12);
                margin-bottom: 24px;
                max-width: 100%;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .e404-actions {
                display: flex;
                gap: 10px;
                justify-content: center;
                flex-wrap: wrap;
            }
            .e404-btn {
                border: 0;
                border-radius: 999px;
                padding: 12px 20px;
                font-size: 15px;
                font-weight: 600;
                cursor: pointer;
                text-decoration: none;
            }
            .e404-btn-primary {
                background: var(--e404-accent);
                color: #ffffff;
            }
            .e404-btn-secondary {
                background: transparent;
                color: var(--e404-text);
                border: 1px solid var(--e404-border);
            }
        `;
        document.head.appendChild(style);
    }

    function ensureSharedFooter() {
        const footerApi = window.SteveFooter;
        if (!footerApi) return;
        if (typeof footerApi.init === 'function') {
            footerApi.init();
        } else if (typeof footerApi.ensure === 'function') {
            footerApi.ensure();
        } else if (typeof footerApi.render === 'function') {
            footerApi.render();
        }
    }

    function isProtectedBodyNode(el) {
        if (!el || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return true;
        if (el.id === 'steveHeader' || el.id === ROOT_ID) return true;
        if (el.tagName === 'FOOTER') return true;
        const id = (el.id || '').toLowerCase();
        const cls = (el.className || '').toString().toLowerCase();
        return id.includes('footer') || cls.includes('footer') || el.hasAttribute('data-steve-footer');
    }

    function syncHeaderAndTheme() {
        const mode = getSavedThemeMode();
        if (window.SteveHeader) {
            if (typeof window.SteveHeader.init === 'function') {
                window.SteveHeader.init({
                    onBack: function () {
                        if (window.history.length > 1) {
                            window.history.back();
                        } else {
                            window.location.href = '/index.html';
                        }
                    }
                });
            }
            if (typeof window.SteveHeader.setBackVisible === 'function') {
                window.SteveHeader.setBackVisible(false);
            }
            if (typeof window.SteveHeader.applyThemeMode === 'function') {
                window.SteveHeader.applyThemeMode(mode);
            }
        } else if (document.body) {
            document.body.classList.toggle('theme-dark', resolveIsDark(mode));
        }
    }

    function render404() {
        if (isKnownRoute() || !document.body) return;

        document.title = '404 — Steve - Official';
        document.body.classList.add('e404-page');
        injectStyles();

        syncHeaderAndTheme();

        let root = document.getElementById(ROOT_ID);
        if (!root) {
            root = document.createElement('main');
            root.id = ROOT_ID;
            document.body.appendChild(root);
        }

        const requestedPath = window.location.pathname + window.location.search;
        const safePath = escapeAttr(requestedPath);

        root.innerHTML = `
            <div class="e404-card">
                <div class="e404-code">404</div>
                <h1 class="e404-title">Ez az oldal nem található</h1>
                <p class="e404-desc">A megadott cím nem létezik a steve.co.hu oldalon, vagy áthelyezésre került.</p>
                <div class="e404-path" title="${safePath}">${safePath}</div>
                <div class="e404-actions">
                    <a class="e404-btn e404-btn-primary" id="e404HomeBtn" href="/index.html">Vissza a főoldalra</a>
                    <button type="button" class="e404-btn e404-btn-secondary" id="e404BackBtn">Előző oldal</button>
                </div>
            </div>
        `.trim();

        const backBtn = document.getElementById('e404BackBtn');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                if (window.history.length > 1) {
                    window.history.back();
                } else {
                    window.location.href = '/index.html';
                }
            });
        }

        ensureSharedFooter();

        Array.from(document.body.children).forEach((el) => {
            if (!isProtectedBodyNode(el)) {
                el.style.display = 'none';
            }
        });

        window.addEventListener('steve:themechange', () => {
            ensureSharedFooter();
        });

        if (systemDarkQuery && typeof systemDarkQuery.addEventListener === 'function') {
            systemDarkQuery.addEventListener('change', () => {
                if (getSavedThemeMode() === 'auto') {
                    syncHeaderAndTheme();
                    ensureSharedFooter();
                }
            });
        }

        window.addEventListener('storage', (e) => {
            if (!e || e.key === THEME_STORAGE_KEY) {
                syncHeaderAndTheme();
                ensureSharedFooter();
            }
        });

        window.addEventListener('pageshow', () => {
            syncHeaderAndTheme();
            ensureSharedFooter();
        }, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', render404, { once: true });
    } else {
        render404();
    }
})();
