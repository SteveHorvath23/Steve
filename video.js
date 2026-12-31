(function () {
    const STYLE_ID = 'steveVideoPlayerStyles';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const BASE_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif';
    const systemDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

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

    function resolveIsDark() {
        const mode = getSavedThemeMode();
        if (mode === 'dark') return true;
        if (mode === 'light') return false;
        if (document.body && document.body.classList.contains('theme-dark')) return true;
        return Boolean(systemDarkQuery && systemDarkQuery.matches);
    }

    function applyFallbackThemeColorMeta(isDark) {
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

    function syncPlayerTheme() {
        const isDark = resolveIsDark();
        const themeName = isDark ? 'dark' : 'light';

        if (document.documentElement) {
            document.documentElement.dataset.playerTheme = themeName;
        }
        if (document.body) {
            document.body.dataset.playerTheme = themeName;
            document.body.classList.toggle('theme-dark', isDark);
        }

        if (!window.SteveHeader) {
            applyFallbackThemeColorMeta(isDark);
        }
    }

    function bindHeaderThemeEvents() {
        syncPlayerTheme();

        const headerEl = document.getElementById('steveHeader');
        if (headerEl && headerEl.dataset.videoThemeBound !== '1') {
            headerEl.dataset.videoThemeBound = '1';
            headerEl.addEventListener('click', (e) => {
                if (e.target && e.target.closest('.theme-seg-btn')) {
                    requestAnimationFrame(syncPlayerTheme);
                }
            });
        }

        if (window.SteveHeader && typeof window.SteveHeader.applyThemeMode === 'function' && !window.SteveHeader.__videoThemeWrapped) {
            const origApplyThemeMode = window.SteveHeader.applyThemeMode;
            window.SteveHeader.applyThemeMode = function (mode) {
                const res = origApplyThemeMode.apply(this, arguments);
                syncPlayerTheme();
                return res;
            };
            window.SteveHeader.__videoThemeWrapped = true;
        }

        if (!window.__steveVideoThemeChangeBound) {
            window.addEventListener('steve:themechange', syncPlayerTheme);
            window.__steveVideoThemeChangeBound = true;
        }

        if (document.body && typeof MutationObserver === 'function' && !window.__steveVideoBodyObserver) {
            const observer = new MutationObserver(() => {
                syncPlayerTheme();
            });
            observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
            window.__steveVideoBodyObserver = observer;
        }

        if (systemDarkQuery && typeof systemDarkQuery.addEventListener === 'function' && !window.__steveVideoMediaBound) {
            systemDarkQuery.addEventListener('change', () => {
                if (getSavedThemeMode() === 'auto') syncPlayerTheme();
            });
            window.__steveVideoMediaBound = true;
        }

        if (!window.__steveVideoStorageBound) {
            window.addEventListener('storage', (e) => {
                if (!e || e.key === THEME_STORAGE_KEY) {
                    syncPlayerTheme();
                }
            });
            window.__steveVideoStorageBound = true;
        }
    }

    function ensureFontLink() {
        if (!document.head) return;
        if (!document.querySelector('link[href*="Caveat"]')) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&display=swap';
            document.head.appendChild(link);
        }
    }

    function isEditableTarget(target) {
        if (!target || !target.closest) return false;
        return Boolean(target.closest('input, textarea, [contenteditable="true"]'));
    }

    function lockMediaProtection() {
        document.querySelectorAll('video').forEach((video) => {
            video.setAttribute('controlsList', 'nodownload noplaybackrate');
            video.setAttribute('disablePictureInPicture', '');
            video.setAttribute('playsinline', '');
            video.setAttribute('draggable', 'false');
            try {
                video.controlsList.add('nodownload', 'noplaybackrate');
            } catch (_) {}
        });
        document.querySelectorAll('img').forEach((img) => {
            img.setAttribute('draggable', 'false');
        });
    }

    function bindProtectionGuards() {
        if (window.__steveVideoGuardsBound) return;
        window.__steveVideoGuardsBound = true;

        document.addEventListener('contextmenu', (e) => {
            if (isEditableTarget(e.target)) return;
            e.preventDefault();
        }, { capture: true });

        ['copy', 'cut', 'dragstart', 'selectstart'].forEach((evtName) => {
            document.addEventListener(evtName, (e) => {
                if (isEditableTarget(e.target)) return;
                e.preventDefault();
            }, { capture: true });
        });

        document.addEventListener('dblclick', (e) => {
            if (isEditableTarget(e.target)) return;
            if (e.target && e.target.closest && e.target.closest('video')) return;
            e.preventDefault();
        }, { capture: true });

        document.addEventListener('keydown', (e) => {
            if (isEditableTarget(e.target)) return;
            const key = (e.key || '').toLowerCase();
            if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'u'].includes(key)) {
                e.preventDefault();
            }
        }, { capture: true });
    }

    function injectStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            *, *::before, *::after {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
                scrollbar-width: none;
                -ms-overflow-style: none;
            }
            *::-webkit-scrollbar,
            html::-webkit-scrollbar,
            body::-webkit-scrollbar,
            :fullscreen::-webkit-scrollbar,
            :-webkit-full-screen::-webkit-scrollbar {
                width: 0;
                height: 0;
                display: none;
                background: transparent;
            }
            :root {
                --vp-bg: #f5f5f7;
                --vp-text: #1d1d1f;
                --vp-muted: #6e6e73;
                --vp-bar-bg: rgba(255, 255, 255, 0.84);
                --vp-bar-border: rgba(0, 0, 0, 0.10);
                --vp-btn-bg: rgba(0, 0, 0, 0.06);
                --vp-btn-text: #1d1d1f;
                --vp-gate-bg: rgba(255, 255, 255, 0.90);
                --vp-gate-border: rgba(0, 0, 0, 0.14);
                --vp-err-bg: rgba(255, 255, 255, 0.86);
                --vp-err-border: rgba(0, 0, 0, 0.12);
                --vp-shadow: 0 24px 70px rgba(0, 0, 0, 0.18);
            }
            html[data-player-theme="dark"],
            body.theme-dark {
                --vp-bg: #07070a;
                --vp-text: #f5f5f7;
                --vp-muted: #a1a1a6;
                --vp-bar-bg: rgba(28, 28, 32, 0.82);
                --vp-bar-border: rgba(255, 255, 255, 0.16);
                --vp-btn-bg: rgba(255, 255, 255, 0.12);
                --vp-btn-text: #ffffff;
                --vp-gate-bg: rgba(20, 20, 24, 0.88);
                --vp-gate-border: rgba(255, 255, 255, 0.24);
                --vp-err-bg: rgba(255, 255, 255, 0.06);
                --vp-err-border: rgba(255, 255, 255, 0.14);
                --vp-shadow: 0 24px 70px rgba(0, 0, 0, 0.55);
            }
            html, body {
                height: 100%;
                background: var(--vp-bg);
                color: var(--vp-text);
                font-family: ${BASE_FONT};
                overflow: hidden;
                -webkit-user-select: none;
                -moz-user-select: none;
                -ms-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                transition: background-color 0.25s ease, color 0.25s ease;
            }
            body *:not(.logo-handwriting):not(.brand) {
                font-family: inherit;
            }
            body *:not(input):not(textarea):not([contenteditable="true"]) {
                -webkit-user-select: none;
                -moz-user-select: none;
                -ms-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
            }
            img, video, picture, source {
                -webkit-user-drag: none;
                -khtml-user-drag: none;
                -moz-user-drag: none;
                -o-user-drag: none;
                user-drag: none;
                -webkit-touch-callout: none;
            }
            .topbar {
                position: fixed;
                top: calc(12px + env(safe-area-inset-top));
                left: 50%;
                transform: translateX(-50%);
                width: min(980px, calc(100% - 24px));
                height: 54px;
                padding: 0 16px;
                border-radius: 999px;
                background: var(--vp-bar-bg);
                backdrop-filter: blur(24px);
                border: 1px solid var(--vp-bar-border);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                z-index: 20;
                transition: background-color 0.25s ease, border-color 0.25s ease;
            }
            .back-btn {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                color: var(--vp-btn-text);
                background: var(--vp-btn-bg);
                border: none;
                font-size: 14px;
                font-weight: 600;
                padding: 8px 14px;
                border-radius: 999px;
                cursor: pointer;
            }
            .title-wrap {
                min-width: 0;
                text-align: center;
                flex: 1;
            }
            .video-title {
                font-size: 15px;
                font-weight: 700;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .video-sub {
                font-size: 12px;
                color: var(--vp-muted);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .brand {
                font-family: 'Caveat', cursive;
                font-size: 32px;
                font-weight: 600;
                transform: rotate(-2.5deg);
                line-height: 1;
                color: var(--vp-btn-text);
                border: none;
                background: transparent;
                cursor: pointer;
            }
            .player-shell {
                position: relative;
                width: 100%;
                height: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: calc(82px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom));
            }
            video {
                width: min(1240px, 100%);
                max-height: 100%;
                border-radius: 22px;
                background: #000;
                box-shadow: var(--vp-shadow);
                controlsList: nodownload noplaybackrate;
            }
            .sound-gate {
                position: fixed;
                left: 50%;
                bottom: calc(36px + env(safe-area-inset-bottom));
                transform: translateX(-50%);
                z-index: 30;
                display: none;
                align-items: center;
                gap: 8px;
                padding: 11px 18px;
                border-radius: 999px;
                border: 1px solid var(--vp-gate-border);
                background: var(--vp-gate-bg);
                backdrop-filter: blur(18px);
                color: var(--vp-text);
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.30);
            }
            .sound-gate.show { display: inline-flex; }
            .error-box {
                display: none;
                text-align: center;
                max-width: 480px;
                padding: 24px;
                border-radius: 20px;
                background: var(--vp-err-bg);
                border: 1px solid var(--vp-err-border);
            }
            .error-box.show { display: block; }
            .error-box a {
                display: inline-block;
                margin-top: 14px;
                color: #fff;
                background: #0071e3;
                padding: 10px 18px;
                border-radius: 999px;
                text-decoration: none;
                font-weight: 600;
                font-size: 14px;
            }
        `;
        document.head.appendChild(style);
    }

    function ensurePlayerDom() {
        if (!document.body) return;
        if (!document.getElementById('player')) {
            const wrapper = document.createElement('div');
            wrapper.innerHTML = `
                <header class="topbar">
                    <button type="button" class="back-btn" id="backBtn">← Vissza</button>
                    <div class="title-wrap">
                        <div class="video-title" id="videoTitle">Videólejátszó</div>
                        <div class="video-sub" id="videoSub">Steve Store</div>
                    </div>
                    <button type="button" class="brand" id="brandBtn" aria-label="Vissza a főoldalra">Steve</button>
                </header>
                <main class="player-shell">
                    <video id="player" controls autoplay playsinline preload="metadata" controlsList="nodownload noplaybackrate" disablePictureInPicture draggable="false"></video>
                    <button type="button" class="sound-gate" id="soundGate">Hang bekapcsolása</button>
                    <div class="error-box" id="errorBox">
                        <p>A videó nem tölthető be beágyazva ezen az eszközön.</p>
                        <a id="directLink" href="#" target="_blank" rel="noopener">Megnyitás külső linkként</a>
                    </div>
                </main>
            `.trim();
            while (wrapper.firstChild) {
                document.body.appendChild(wrapper.firstChild);
            }
        }
    }

    function syncHeaderBridge() {
        const mode = getSavedThemeMode();
        if (window.SteveHeader) {
            if (typeof window.SteveHeader.applyThemeMode === 'function') {
                window.SteveHeader.applyThemeMode(mode);
            }
            if (window.currentSteveUserEmail && typeof window.SteveHeader.setAuthUser === 'function') {
                window.SteveHeader.setAuthUser(window.currentSteveUserEmail);
            }
        }
        bindHeaderThemeEvents();
    }

    function initVideoJs() {
        ensureFontLink();
        injectStyles();
        ensurePlayerDom();
        lockMediaProtection();
        bindProtectionGuards();

        if (document.body && typeof MutationObserver === 'function' && !window.__steveVideoMediaObserver) {
            const mediaObserver = new MutationObserver(lockMediaProtection);
            mediaObserver.observe(document.body, { childList: true, subtree: true });
            window.__steveVideoMediaObserver = mediaObserver;
        }

        const params = new URLSearchParams(location.search);
        const src = (params.get('src') || '').trim();
        const title = (params.get('title') || 'Videólejátszó').trim();
        const subtitle = (params.get('subtitle') || '').trim();
        const poster = (params.get('poster') || '').trim();

        document.title = `${title} — Steve`;

        const titleEl = document.getElementById('videoTitle');
        const subEl = document.getElementById('videoSub');
        const player = document.getElementById('player');
        const soundGate = document.getElementById('soundGate');
        const errorBox = document.getElementById('errorBox');
        const directLink = document.getElementById('directLink');
        const backBtn = document.getElementById('backBtn');
        const brandBtn = document.getElementById('brandBtn');

        if (titleEl) titleEl.textContent = title;
        if (subEl) subEl.textContent = subtitle || 'Steve Videó';

        function handleBackClick(e) {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            let sameOriginRef = false;
            try {
                sameOriginRef = Boolean(document.referrer) && new URL(document.referrer).origin === location.origin;
            } catch (_) {
                sameOriginRef = false;
            }
            if (window.history.length > 1 || sameOriginRef) {
                window.history.back();
            } else {
                window.location.href = '/index.html';
            }
        }

        if (backBtn) backBtn.addEventListener('click', handleBackClick);
        if (brandBtn) brandBtn.addEventListener('click', handleBackClick);

        window.addEventListener('pagehide', () => {
            if (!player) return;
            try {
                player.pause();
            } catch (_) {}
        });

        if (soundGate && player) {
            soundGate.addEventListener('click', () => {
                player.muted = false;
                player.volume = 1;
                soundGate.classList.remove('show');
                player.play().catch(() => {});
            });
        }

        if (player) {
            player.addEventListener('dblclick', (e) => {
                e.preventDefault();
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
                if (fsEl) {
                    if (document.exitFullscreen) {
                        document.exitFullscreen().catch(() => {});
                    } else if (document.webkitExitFullscreen) {
                        document.webkitExitFullscreen();
                    }
                    return;
                }
                if (player.requestFullscreen) {
                    player.requestFullscreen().catch(() => {});
                } else if (player.webkitRequestFullscreen) {
                    player.webkitRequestFullscreen();
                }
            });

            const onFullscreenChange = () => {
                lockMediaProtection();
            };
            document.addEventListener('fullscreenchange', onFullscreenChange, { capture: true });
            document.addEventListener('webkitfullscreenchange', onFullscreenChange, { capture: true });

            player.addEventListener('volumechange', () => {
                if (!player.muted && soundGate) soundGate.classList.remove('show');
            });

            if (!src) {
                player.style.display = 'none';
                if (errorBox) errorBox.classList.add('show');
                if (directLink) directLink.style.display = 'none';
            } else {
                if (directLink) directLink.href = src;
                if (poster) player.poster = poster;
                player.muted = false;
                player.volume = 1;
                player.src = src;

                player.play().then(() => {
                    if (soundGate) soundGate.classList.remove('show');
                }).catch(() => {
                    player.muted = true;
                    if (soundGate) soundGate.classList.add('show');
                    player.play().catch(() => {});
                });

                player.addEventListener('error', () => {
                    if (soundGate) soundGate.classList.remove('show');
                    player.style.display = 'none';
                    if (errorBox) errorBox.classList.add('show');
                });
            }
        }

        syncHeaderBridge();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initVideoJs, { once: true });
    } else {
        initVideoJs();
    }
})();
