<!DOCTYPE html>
<html lang="hu">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
    <title>Steve</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&display=swap" rel="stylesheet">

    <link rel="manifest" href="manifest.json">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="Steve">
    <meta name="theme-color" content="#f5f5f7">

    <style>
        :root {
            --bg: #f5f5f7;
            --surface: transparent;
            --text: #1d1d1f;
            --text-secondary: #6e6e73;
            --accent: #0071e3;
            --liquid-bg: rgba(255, 255, 255, 0.84);
            --liquid-border: rgba(255, 255, 255, 0.94);
            --liquid-ring: rgba(0, 0, 0, 0.06);
            --line-color: rgba(0, 0, 0, 0.12);
            --lock-lead-size: 22px;
            --lock-body-size: 14px;
            --splash-duration: 1s;
            --splash-fade: 0.16s;
        }

        body.theme-dark {
            --bg: #07070a;
            --surface: transparent;
            --text: #f5f5f7;
            --text-secondary: #a1a1a6;
            --accent: #2997ff;
            --liquid-bg: rgba(28, 28, 32, 0.86);
            --liquid-border: rgba(255, 255, 255, 0.18);
            --liquid-ring: rgba(255, 255, 255, 0.06);
            --line-color: rgba(255, 255, 255, 0.14);
        }

        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            -webkit-font-smoothing: antialiased;
            -webkit-user-select: none;
            user-select: none;
            -webkit-touch-callout: none;
            -webkit-user-drag: none;
            scrollbar-width: none;
            -ms-overflow-style: none;
        }

        *::-webkit-scrollbar,
        *::-webkit-scrollbar-track,
        *::-webkit-scrollbar-thumb,
        *::-webkit-scrollbar-button {
            display: none;
            width: 0;
            height: 0;
            background: transparent;
        }

        html, body {
            overflow: hidden;
            height: 100dvh;
            touch-action: none;
        }

        body {
            background: var(--bg);
            color: var(--text);
            display: flex;
            flex-direction: column;
            transition: background-color 0.25s ease, color 0.25s ease;
        }

        header {
            position: fixed;
            top: calc(12px + env(safe-area-inset-top));
            left: 50%;
            transform: translateX(-50%);
            width: min(980px, calc(100% - 24px));
            height: 54px;
            padding: 0 12px 0 22px;
            border-radius: 999px;
            background: var(--liquid-bg);
            backdrop-filter: blur(28px) saturate(200%);
            border: 1px solid var(--liquid-border);
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.07), 0 0 0 0.5px var(--liquid-ring);
            display: flex;
            align-items: center;
            justify-content: space-between;
            z-index: 1000;
        }
        header[data-header-locked="true"],
        body.steve-header-locked header,
        body.steve-locked header {
            display: none !important;
        }
        .logo { text-decoration: none; color: var(--text); cursor: pointer; }
        .logo-handwriting { font-family: 'Caveat', cursive; font-size: 34px; font-weight: 600; transform: rotate(-2.5deg) translateY(1px); line-height: 1; display: inline-block; }
        .theme-segmented { display: inline-flex; padding: 2px; border-radius: 999px; border: 1.5px solid var(--accent); background: var(--liquid-bg); }
        .theme-seg-btn { border: none; background: transparent; color: var(--accent); font-size: 12px; font-weight: 600; padding: 5px 11px; border-radius: 999px; cursor: pointer; }
        .theme-seg-btn.active { background: var(--accent); color: #fff; }

        .viewport-shell {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100dvh;
            overflow-y: auto;
            overflow-x: hidden;
            -webkit-overflow-scrolling: touch;
            touch-action: pan-y;
            padding: calc(84px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom));
            z-index: 1;
        }

        body.device-webapp,
        body.device-webapp html {
            width: 100vw;
            height: 100dvh;
            min-height: -webkit-fill-available;
            overflow: hidden;
        }
        body.device-webapp .viewport-shell {
            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100dvh;
        }
        body.device-webapp header {
            top: calc(8px + env(safe-area-inset-top));
            width: min(980px, calc(100vw - 16px - env(safe-area-inset-left) - env(safe-area-inset-right)));
        }
    </style>

    <style id="steve-guard-style">
        html, body, * {
            -webkit-user-select: none !important;
            -moz-user-select: none !important;
            -ms-user-select: none !important;
            user-select: none !important;
            -webkit-touch-callout: none !important;
            -webkit-user-drag: none !important;
        }
        body.steve-capture-shield {
            opacity: 0 !important;
            filter: blur(24px) !important;
            transition: opacity 0.1s ease, filter 0.1s ease;
        }
        @media print {
            body { display: none !important; }
        }
    </style>
    <script id="steve-guard-script">
        (() => {
            const stop = (e) => { e.preventDefault(); e.stopPropagation(); return false; };
            ['contextmenu', 'selectstart', 'dragstart', 'copy', 'cut', 'paste'].forEach((ev) => {
                document.addEventListener(ev, stop, { capture: true, passive: false });
            });
            const shield = () => {
                document.body.classList.add('steve-capture-shield');
                setTimeout(() => document.body.classList.remove('steve-capture-shield'), 1600);
            };
            document.addEventListener('keydown', (e) => {
                const k = (e.key || '').toLowerCase();
                const isPrtSc = e.key === 'PrintScreen' || e.keyCode === 44;
                const isBlockedCombo = (e.ctrlKey || e.metaKey) && (
                    k === 'c' || k === 'x' || k === 'a' || k === 's' || k === 'u' || k === 'p' ||
                    (e.shiftKey && (k === 'i' || k === 'j' || k === 'c' || k === 's'))
                );
                if (isPrtSc || isBlockedCombo || e.key === 'F12') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isPrtSc || ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 's')) shield();
                    return false;
                }
            }, { capture: true });
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) document.body.classList.add('steve-capture-shield');
                else setTimeout(() => document.body.classList.remove('steve-capture-shield'), 250);
            });
        })();
    </script>
</head>
<body class="device-pc is-loading">
    <header id="steveHeader" data-lock-guard="header">
        <a href="fooldal.html" class="logo" id="headerLogo" aria-label="Steve főoldal">
            <span class="logo-handwriting">Steve</span>
        </a>
        <div class="theme-segmented" role="group" aria-label="Téma választása">
            <button type="button" class="theme-seg-btn" data-theme="light">Világos</button>
            <button type="button" class="theme-seg-btn" data-theme="dark">Sötét</button>
            <button type="button" class="theme-seg-btn active" data-theme="auto">Auto</button>
        </div>
    </header>

    <div class="viewport-shell" id="viewportShell"></div>

    <script src="lock-schedule.js"></script>
    <script src="steve-splash.js"></script>
    <script src="steve-lock.js"></script>
    <script src="steve.footer.js?v=20261225-6"></script>

    <script>
        const LOGO_SPLASH_MS = 3000;

        const bodyEl = document.body;
        const headerEl = document.querySelector('header');
        const headerLogo = document.getElementById('headerLogo');
        const shellEl = document.getElementById('viewportShell');
        const metaThemeColor = document.querySelector('meta[name="theme-color"]');
        const themeButtons = document.querySelectorAll('.theme-seg-btn');
        const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

        let currentDeviceMode = null;

        function isLoginPage() {
            const p = (window.location.pathname || '').toLowerCase();
            return p.endsWith('/login.html') || p === 'login.html';
        }

        function syncHeaderLockState(locked) {
            if (!headerEl) return;
            if (isLoginPage()) {
                headerEl.removeAttribute('data-header-locked');
                bodyEl.classList.remove('steve-header-locked');
                return;
            }
            if (locked) {
                headerEl.setAttribute('data-header-locked', 'true');
                bodyEl.classList.add('steve-header-locked');
            } else {
                headerEl.removeAttribute('data-header-locked');
                bodyEl.classList.remove('steve-header-locked');
            }
        }

        function syncFooter() {
            if (window.SteveFooter && typeof window.SteveFooter.sync === 'function') {
                window.SteveFooter.sync();
            }
        }

        function applyThemeMode(mode) {
            const valid = ['light', 'dark', 'auto'].includes(mode) ? mode : 'auto';
            const isDark = valid === 'dark' || (valid === 'auto' && systemDarkQuery.matches);
            bodyEl.classList.toggle('theme-dark', isDark);
            if (metaThemeColor) metaThemeColor.setAttribute('content', isDark ? '#07070a' : '#f5f5f7');
            themeButtons.forEach(b => b.classList.toggle('active', b.dataset.theme === valid));
            try { localStorage.setItem('steve_theme_mode', valid); } catch (_) {}
            if (window.SteveLockScreen && typeof window.SteveLockScreen.applyTheme === 'function') {
                window.SteveLockScreen.applyTheme(valid);
            }
        }

        let savedTheme = 'auto';
        try { savedTheme = localStorage.getItem('steve_theme_mode') || 'auto'; } catch (_) {}
        applyThemeMode(savedTheme);
        themeButtons.forEach(b => b.addEventListener('click', () => applyThemeMode(b.dataset.theme)));

        headerLogo.addEventListener('click', (e) => {
            e.preventDefault();
            const resetView = () => {
                if (shellEl) shellEl.scrollTop = 0;
                syncFooter();
            };

            if (window.SteveSplash && typeof window.SteveSplash.show === 'function') {
                window.SteveSplash.show(LOGO_SPLASH_MS, resetView);
            } else {
                resetView();
            }
        });

        function isStandaloneWebApp() {
            return (
                window.matchMedia('(display-mode: standalone)').matches ||
                window.matchMedia('(display-mode: fullscreen)').matches ||
                window.navigator.standalone === true
            );
        }

        function syncWebAppFullscreen() {
            if (!isStandaloneWebApp()) return;
            const docEl = document.documentElement;
            if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
                docEl.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
            }
        }

        async function initApp() {
            syncHeaderLockState(false);
            syncFooter();

            if (window.SteveLockScreen && typeof window.SteveLockScreen.check === 'function') {
                await window.SteveLockScreen.check(true);
            }

            syncFooter();

            setInterval(async () => {
                try {
                    if (window.SteveLockEngine && typeof window.SteveLockEngine.refreshRules === 'function') {
                        await window.SteveLockEngine.refreshRules(false);
                    }
                    if (window.SteveLockScreen && typeof window.SteveLockScreen.check === 'function') {
                        await window.SteveLockScreen.check(true);
                    }
                } catch (_) {}
                syncHeaderLockState(bodyEl.classList.contains('steve-locked'));
                syncFooter();
            }, 1000);
        }

        function detectDeviceMode() {
            const isStandalone = isStandaloneWebApp();
            const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
            const isSmallCoarse = window.matchMedia('(max-width: 820px)').matches && window.matchMedia('(pointer: coarse)').matches;
            const mode = isStandalone ? 'webapp' : (isMobileUA || isSmallCoarse) ? 'phone' : 'pc';
            currentDeviceMode = mode;
            bodyEl.classList.remove('device-pc', 'device-phone', 'device-webapp');
            bodyEl.classList.add('device-' + mode);
            syncFooter();
        }

        detectDeviceMode();
        window.addEventListener('resize', detectDeviceMode);
        window.addEventListener('load', syncWebAppFullscreen);
        document.addEventListener('pointerdown', syncWebAppFullscreen, { once: true, passive: true });
        initApp();
    </script>
</body>
</html>