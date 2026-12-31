(function () {
    const STYLE_ID = 'steve404Styles';
    const ROOT_ID = 'steve404Root';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const REDIRECT_SECONDS = 5;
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
        try {
            return localStorage.getItem(THEME_STORAGE_KEY) || 'auto';
        } catch (_) {
            return 'auto';
        }
    }

    function resolveIsDark() {
        const mode = getSavedThemeMode();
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
            #${ROOT_ID} {
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: calc(92px + env(safe-area-inset-top)) 20px calc(40px + env(safe-area-inset-bottom));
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
                margin-bottom: 18px;
                max-width: 100%;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .e404-countdown {
                font-size: 14px;
                font-weight: 600;
                color: var(--e404-muted);
                margin-bottom: 22px;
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
            .e404-btn-cancel {
                background: rgba(217, 45, 32, 0.12);
                color: #d92d20;
            }
            body.theme-dark .e404-btn-cancel {
                background: rgba(255, 69, 58, 0.18);
                color: #ff453a;
            }
            .e404-btn-restart {
                background: transparent;
                color: var(--e404-accent);
                border: 1px solid var(--e404-accent);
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

    function syncTheme() {
        const isDark = resolveIsDark();
        if (document.body) {
            document.body.classList.toggle('theme-dark', isDark);
        }
        if (window.SteveHeader && typeof window.SteveHeader.applyThemeMode === 'function') {
            window.SteveHeader.applyThemeMode(getSavedThemeMode());
        } else {
            applyThemeColor(isDark);
        }
    }

    function render404() {
        if (isKnownRoute()) return;

        document.title = '404 — Steve - Official';
        injectStyles();

        Array.from(document.body.children).forEach((el) => {
            if (el.id !== 'steveHeader' && el.id !== ROOT_ID && el.tagName !== 'SCRIPT') {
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
                <div class="e404-countdown" id="e404Countdown">Automatikus átirányítás a főoldalra: ${REDIRECT_SECONDS} mp</div>
                <div class="e404-actions">
                    <a class="e404-btn e404-btn-primary" id="e404HomeBtn" href="./index.html">Vissza a főoldalra</a>
                    <button type="button" class="e404-btn e404-btn-secondary" id="e404BackBtn">Előző oldal</button>
                    <button type="button" class="e404-btn e404-btn-cancel" id="e404ToggleTimerBtn">Megszakítás</button>
                </div>
            </div>
        `.trim();

        let remaining = REDIRECT_SECONDS;
        let isRunning = false;
        const countdownEl = document.getElementById('e404Countdown');
        const toggleBtn = document.getElementById('e404ToggleTimerBtn');
        const backBtn = document.getElementById('e404BackBtn');
        const homeBtn = document.getElementById('e404HomeBtn');

        function clearTimerOnly() {
            if (window.__steve404Timer) {
                clearInterval(window.__steve404Timer);
                window.__steve404Timer = null;
            }
        }

        function setToggleButtonState(running) {
            if (!toggleBtn) return;
            if (running) {
                toggleBtn.textContent = 'Megszakítás';
                toggleBtn.classList.remove('e404-btn-restart');
                toggleBtn.classList.add('e404-btn-cancel');
            } else {
                toggleBtn.textContent = 'Újraindítás';
                toggleBtn.classList.remove('e404-btn-cancel');
                toggleBtn.classList.add('e404-btn-restart');
            }
        }

        function goHome() {
            clearTimerOnly();
            isRunning = false;
            if (countdownEl) {
                countdownEl.textContent = 'Átirányítás folyamatban...';
            }
            window.location.href = './index.html';
        }

        function stopCountdown(message) {
            clearTimerOnly();
            isRunning = false;
            setToggleButtonState(false);
            if (countdownEl && message) {
                countdownEl.textContent = message;
            }
        }

        function startCountdown(seconds) {
            clearTimerOnly();
            remaining = typeof seconds === 'number' && seconds > 0 ? seconds : REDIRECT_SECONDS;
            isRunning = true;
            setToggleButtonState(true);
            if (countdownEl) {
                countdownEl.textContent = `Automatikus átirányítás a főoldalra: ${remaining} mp`;
            }

            window.__steve404Timer = setInterval(() => {
                if (!isRunning) return;
                remaining -= 1;
                if (remaining <= 0) {
                    goHome();
                    return;
                }
                if (countdownEl) {
                    countdownEl.textContent = `Automatikus átirányítás a főoldalra: ${remaining} mp`;
                }
            }, 1000);
        }

        if (homeBtn) {
            homeBtn.addEventListener('click', (e) => {
                e.preventDefault();
                goHome();
            });
        }

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                stopCountdown('Átirányítás megszakítva.');
                if (window.history.length > 1) {
                    window.history.back();
                } else {
                    window.location.href = './index.html';
                }
            });
        }

        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                if (isRunning) {
                    stopCountdown('Automatikus átirányítás megszakítva.');
                } else {
                    startCountdown(REDIRECT_SECONDS);
                }
            });
        }

        startCountdown(REDIRECT_SECONDS);

        window.addEventListener('pagehide', () => stopCountdown(), { once: true });

        syncTheme();

        if (systemDarkQuery && typeof systemDarkQuery.addEventListener === 'function') {
            systemDarkQuery.addEventListener('change', () => {
                if (getSavedThemeMode() === 'auto') syncTheme();
            });
        }
        window.addEventListener('storage', (e) => {
            if (!e || e.key === THEME_STORAGE_KEY) syncTheme();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', render404, { once: true });
    } else {
        render404();
    }
})();
