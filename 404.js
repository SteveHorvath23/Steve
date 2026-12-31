(function () {
    const STYLE_ID = 'steve404Styles';
    const ROOT_ID = 'steve404Root';
    const FOOTER_ID = 'steve404Footer';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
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

    function applyThemeColor(isDark) {
        if (!document.head) return;
        const color = isDark ? '#07070a' : '#f5f5f7';
        const barStyle = isDark ? 'black-translucent' : 'default';

        let themeMeta = document.querySelector('meta[name="theme-color"]');
        if (!themeMeta) {
            themeMeta = document.createElement('meta');
            themeMeta.name = 'theme-color';
            document.head.appendChild(themeMeta);
        }
        themeMeta.content = color;

        let iosMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
        if (!iosMeta) {
            iosMeta = document.createElement('meta');
            iosMeta.name = 'apple-mobile-web-app-status-bar-style';
            document.head.appendChild(iosMeta);
        }
        iosMeta.content = barStyle;
    }

    function injectStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            :root {
                --e404-bg: #f5f5f7;
                --e404-card: #ffffff;
                --e404-text: #1d1d1f;
                --e404-muted: #6e6e73;
                --e404-border: rgba(0, 0, 0, 0.10);
                --e404-accent: #0071e3;
            }
            body.theme-dark {
                --e404-bg: #07070a;
                --e404-card: #141418;
                --e404-text: #f5f5f7;
                --e404-muted: #a1a1a6;
                --e404-border: rgba(255, 255, 255, 0.14);
                --e404-accent: #2997ff;
            }
            html, body {
                min-height: 100%;
                margin: 0;
                background: var(--e404-bg);
                color: var(--e404-text);
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif;
            }
            body.e404-page {
                display: flex;
                flex-direction: column;
                min-height: 100vh;
            }
            #${ROOT_ID} {
                flex: 1 0 auto;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: calc(92px + env(safe-area-inset-top)) 20px calc(32px + env(safe-area-inset-bottom));
            }
            .e404-card {
                width: min(520px, 100%);
                background: var(--e404-card);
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
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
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
            .e404-footer {
                flex-shrink: 0;
                width: min(980px, calc(100% - 24px));
                margin: 0 auto calc(18px + env(safe-area-inset-bottom));
                padding: 14px 20px;
                border-radius: 22px;
                background: var(--e404-card);
                border: 1px solid var(--e404-border);
                color: var(--e404-muted);
                font-size: 13px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
            }
            .e404-footer-links {
                display: flex;
                gap: 14px;
                flex-wrap: wrap;
            }
            .e404-footer a {
                color: var(--e404-text);
                text-decoration: none;
                font-weight: 500;
            }
            .e404-footer a:hover {
                color: var(--e404-accent);
            }
        `;
        document.head.appendChild(style);
    }

    function escapeAttr(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function syncThemeFromHeader(detail) {
        const mode = (detail && detail.mode) || getSavedThemeMode();
        const isDark = detail && typeof detail.isDark === 'boolean'
            ? detail.isDark
            : resolveIsDark(mode);

        if (document.body) {
            document.body.classList.toggle('theme-dark', isDark);
        }
        if (!window.SteveHeader) {
            applyThemeColor(isDark);
        }
        document.querySelectorAll('#headerThemeSegmented .theme-seg-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.theme === mode);
        });
    }

    function render404() {
        if (isKnownRoute()) return;

        document.title = '404 — Steve - Official';
        injectStyles();
        if (document.body) {
            document.body.classList.add('e404-page');
        }

        if (window.SteveHeader && typeof window.SteveHeader.init === 'function') {
            window.SteveHeader.init({
                onBack: function () {
                    if (window.history.length > 1) {
                        window.history.back();
                    } else {
                        window.location.href = './index.html';
                    }
                }
            });
            window.SteveHeader.setBackVisible(false);
        }

        Array.from(document.body.children).forEach((el) => {
            const isFooter = el.tagName === 'FOOTER' || el.id === FOOTER_ID;
            if (el.id !== 'steveHeader' && el.id !== ROOT_ID && !isFooter && el.tagName !== 'SCRIPT') {
                el.style.display = 'none';
            }
        });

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
                    <a class="e404-btn e404-btn-primary" id="e404HomeBtn" href="./index.html">Vissza a főoldalra</a>
                    <button type="button" class="e404-btn e404-btn-secondary" id="e404BackBtn">Előző oldal</button>
                </div>
            </div>
        `.trim();

        const hasExternalFooter = Array.from(document.body.querySelectorAll('footer')).some(
            (el) => el.id !== FOOTER_ID
        );

        let footer = document.getElementById(FOOTER_ID);
        if (!hasExternalFooter) {
            if (!footer) {
                footer = document.createElement('footer');
                footer.id = FOOTER_ID;
                footer.className = 'e404-footer';
                document.body.appendChild(footer);
            }
            const year = new Date().getFullYear();
            footer.innerHTML = `
                <span>© ${year} Steve - Official</span>
                <nav class="e404-footer-links" aria-label="Lábléc navigáció">
                    <a href="./index.html">Főoldal</a>
                    <a href="./video.html">Videólejátszó</a>
                </nav>
            `.trim();
        } else if (footer) {
            footer.remove();
        }

        const backBtn = document.getElementById('e404BackBtn');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                if (window.history.length > 1) {
                    window.history.back();
                } else {
                    window.location.href = './index.html';
                }
            });
        }

        window.addEventListener('steve:themechange', (e) => {
            syncThemeFromHeader(e && e.detail);
        });

        if (window.SteveHeader && typeof window.SteveHeader.applyThemeMode === 'function') {
            window.SteveHeader.applyThemeMode(getSavedThemeMode());
        } else {
            syncThemeFromHeader();
        }

        if (systemDarkQuery && typeof systemDarkQuery.addEventListener === 'function') {
            systemDarkQuery.addEventListener('change', () => {
                if (getSavedThemeMode() === 'auto') {
                    if (window.SteveHeader && typeof window.SteveHeader.applyThemeMode === 'function') {
                        window.SteveHeader.applyThemeMode('auto');
                    } else {
                        syncThemeFromHeader({ mode: 'auto', isDark: systemDarkQuery.matches });
                    }
                }
            });
        }
        window.addEventListener('storage', (e) => {
            if (!e || e.key === THEME_STORAGE_KEY) {
                const mode = getSavedThemeMode();
                if (window.SteveHeader && typeof window.SteveHeader.applyThemeMode === 'function') {
                    window.SteveHeader.applyThemeMode(mode);
                } else {
                    syncThemeFromHeader({ mode, isDark: resolveIsDark(mode) });
                }
            }
        });
        window.addEventListener('pageshow', () => {
            const mode = getSavedThemeMode();
            if (window.SteveHeader && typeof window.SteveHeader.applyThemeMode === 'function') {
                window.SteveHeader.applyThemeMode(mode);
            } else {
                syncThemeFromHeader({ mode, isDark: resolveIsDark(mode) });
            }
        }, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', render404, { once: true });
    } else {
        render404();
    }
})();
