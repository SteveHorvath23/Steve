(function () {
    const SITE_TITLE = 'Steve - Official';
    const HEADER_ID = 'steveHeader';
    const STYLE_ID = 'steveSharedHeaderStyles';
    const MODAL_ROOT_ID = 'steveProfileModalRoot';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const USERNAME_PREFIX = 'steve_username_v1_';
    const AVATAR_PREFIX = 'steve_avatar_v1_';
    const FAVICON_URL =
        'https://avatars.githubusercontent.com/u/99100310?s=400&u=3261094028fb7e801b7d3d77457d004376afb938&v=4';
    const ACCOUNT_ICON_URL =
        'https://appleseedcdn.apple.com/sp/assets/icons/icon-account-a8926e59fcb1875eca8281945685915b2759c9058eea15f4767dec42104d0889.svg';
    const SIGN_OUT_ICON_URL =
        'https://appleseedcdn.apple.com/sp/assets/icons/icon-sign-out-rect-ad70590c47aa82c65f5f3b88a467c2de53024462e5bee4c9457ba44c94d3f44c.svg';

    const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    let onBackCallback = null;
    let onLogoutCallback = null;
    let boundEvents = false;
    let applyingFavicon = false;
    let lastFaviconKey = '';
    let lastManifestBlobUrl = '';

    let currentUserEmail = '';
    let currentUserUid = '';
    let currentDisplayName = '';

    let cropState = {
        img: null,
        zoom: 1,
        minZoom: 1,
        offsetX: 0,
        offsetY: 0,
        dragging: false,
        startX: 0,
        startY: 0,
        startOffsetX: 0,
        startOffsetY: 0
    };

    function getAccountKeyId() {
        return (currentUserUid || currentUserEmail || '').toLowerCase().trim();
    }

    function getStoredUsername() {
        const id = getAccountKeyId();
        if (!id) return '';
        try {
            return (localStorage.getItem(`${USERNAME_PREFIX}${id}`) || '').trim();
        } catch (_) {
            return '';
        }
    }

    function setStoredUsername(name) {
        const id = getAccountKeyId();
        const clean = String(name || '').trim().slice(0, 40);
        if (!id) return;
        try {
            if (clean) {
                localStorage.setItem(`${USERNAME_PREFIX}${id}`, clean);
            } else {
                localStorage.removeItem(`${USERNAME_PREFIX}${id}`);
            }
        } catch (_) {}
        syncProfileUI();
    }

    function getStoredAvatar() {
        const id = getAccountKeyId();
        if (!id) return '';
        try {
            return localStorage.getItem(`${AVATAR_PREFIX}${id}`) || '';
        } catch (_) {
            return '';
        }
    }

    function setStoredAvatar(dataUrl) {
        const id = getAccountKeyId();
        if (!id) return;
        try {
            if (dataUrl) {
                localStorage.setItem(`${AVATAR_PREFIX}${id}`, dataUrl);
            } else {
                localStorage.removeItem(`${AVATAR_PREFIX}${id}`);
            }
        } catch (_) {}
        syncProfileUI();
    }

    function getThemePalette(isDark) {
        if (isDark) {
            return {
                manifestBg: '#07070a',
                manifestTheme: '#07070a',
                iosStatusBarStyle: 'black-translucent'
            };
        }
        return {
            manifestBg: '#f5f5f7',
            manifestTheme: '#f5f5f7',
            iosStatusBarStyle: 'default'
        };
    }

    function upsertMeta(name, content) {
        if (!document.head) return;
        const existing = Array.from(document.querySelectorAll(`meta[name="${name}"]`));
        let meta = existing[0] || null;
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = name;
            document.head.appendChild(meta);
        }
        existing.slice(1).forEach((el) => el.remove());
        meta.removeAttribute('media');
        meta.content = content;
    }

    function applyThemeColorMeta(isDark) {
        const palette = getThemePalette(isDark);
        upsertMeta('theme-color', palette.manifestTheme);
        upsertMeta('apple-mobile-web-app-status-bar-style', palette.iosStatusBarStyle);
    }

    function upsertLink(id, rel, href, sizes, type) {
        if (!document.head) return;
        let el = document.getElementById(id) || document.querySelector(`link[rel="${rel}"][data-steve-icon="1"]`);
        if (!el) {
            el = document.createElement('link');
            el.rel = rel;
            el.setAttribute('data-steve-icon', '1');
            document.head.appendChild(el);
        }
        el.id = id;
        if (sizes) el.setAttribute('sizes', sizes);
        if (type) el.setAttribute('type', type);
        el.href = href;
    }

    function removeForeignIcons() {
        if (!document.head) return;
        document.querySelectorAll('link[rel*="icon"]').forEach((el) => {
            if (!el.hasAttribute('data-steve-icon') && el.id !== 'dynamicFavicon' && el.id !== 'dynamicAppleIcon') {
                el.remove();
            }
        });
    }

    function drawRoundRectPath(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, radius);
            return;
        }
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    function loadAvatarImage(done) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = function () {
            done(img);
        };
        img.onerror = function () {
            done(null);
        };
        img.src = FAVICON_URL;
    }

    function renderRoundedAvatarPng(img, size) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        const radius = Math.round(size * 0.22);
        ctx.clearRect(0, 0, size, size);
        drawRoundRectPath(ctx, 0, 0, size, size, radius);
        ctx.save();
        ctx.clip();
        ctx.drawImage(img, 0, 0, size, size);
        ctx.restore();
        return canvas.toDataURL('image/png');
    }

    function syncManifestIcon(icon192, icon512, isDark) {
        if (!document.head) return;
        const p = getThemePalette(isDark);
        const manifestObj = {
            name: SITE_TITLE,
            short_name: SITE_TITLE,
            start_url: './',
            display: 'standalone',
            background_color: p.manifestBg,
            theme_color: p.manifestTheme,
            icons: [
                { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
                { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
            ]
        };
        try {
            const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
            const url = URL.createObjectURL(blob);
            let manifestLink = document.querySelector('link[rel="manifest"]');
            if (!manifestLink) {
                manifestLink = document.createElement('link');
                manifestLink.rel = 'manifest';
                document.head.appendChild(manifestLink);
            }
            manifestLink.href = url;
            if (lastManifestBlobUrl && lastManifestBlobUrl !== url) {
                try { URL.revokeObjectURL(lastManifestBlobUrl); } catch (_) {}
            }
            lastManifestBlobUrl = url;
        } catch (_) {}
    }

    function getSavedThemeMode() {
        try {
            const val = localStorage.getItem(THEME_STORAGE_KEY);
            return val === 'light' || val === 'dark' || val === 'auto' ? val : 'auto';
        } catch (_) {
            return 'auto';
        }
    }

    function resolveIsDark(modeOverride) {
        const mode = modeOverride === 'light' || modeOverride === 'dark' || modeOverride === 'auto'
            ? modeOverride
            : getSavedThemeMode();
        if (mode === 'dark') return true;
        if (mode === 'light') return false;
        return Boolean(systemDarkQuery.matches);
    }

    function applyBrandAndFavicon(force, modeOverride) {
        if (!document.head) return;
        const isDark = resolveIsDark(modeOverride);
        const faviconKey = `${isDark ? 'dark' : 'light'}|${FAVICON_URL}`;

        document.title = SITE_TITLE;
        upsertMeta('apple-mobile-web-app-title', SITE_TITLE);
        upsertMeta('application-name', SITE_TITLE);
        upsertMeta('apple-mobile-web-app-capable', 'yes');
        applyThemeColorMeta(isDark);

        if (!force && (applyingFavicon || lastFaviconKey === faviconKey)) return;

        applyingFavicon = true;
        lastFaviconKey = faviconKey;

        removeForeignIcons();
        upsertLink('dynamicFavicon', 'icon', FAVICON_URL, 'any', 'image/png');
        upsertLink('dynamicShortcutIcon', 'shortcut icon', FAVICON_URL, 'any', 'image/png');
        upsertLink('dynamicAppleIcon', 'apple-touch-icon', FAVICON_URL, '180x180', 'image/png');
        upsertLink('dynamicApplePrecomposed', 'apple-touch-icon-precomposed', FAVICON_URL, '180x180', 'image/png');
        syncManifestIcon(FAVICON_URL, FAVICON_URL, isDark);

        loadAvatarImage(function (img) {
            try {
                if (!img) return;
                const png180 = renderRoundedAvatarPng(img, 180);
                const png192 = renderRoundedAvatarPng(img, 192);
                const png512 = renderRoundedAvatarPng(img, 512);
                if (!png180 || !png192 || !png512) return;

                upsertLink('dynamicFavicon', 'icon', png192, '192x192', 'image/png');
                upsertLink('dynamicShortcutIcon', 'shortcut icon', png180, '180x180', 'image/png');
                upsertLink('dynamicAppleIcon', 'apple-touch-icon', png180, '180x180', 'image/png');
                upsertLink('dynamicApplePrecomposed', 'apple-touch-icon-precomposed', png180, '180x180', 'image/png');
                syncManifestIcon(png192, png512, isDark);
            } catch (_) {
            } finally {
                applyingFavicon = false;
            }
        });
    }

    function getStyleCssText() {
        return `
            header.steve-header,
            header.steve-header *,
            header.steve-header *::before,
            header.steve-header *::after {
                box-sizing: border-box;
            }
            header.steve-header {
                position: fixed;
                top: calc(12px + env(safe-area-inset-top));
                left: 50%;
                transform: translateX(-50%);
                width: min(980px, calc(100% - 24px));
                height: 54px;
                padding: 0 12px 0 22px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.88);
                backdrop-filter: blur(28px) saturate(200%);
                -webkit-backdrop-filter: blur(28px) saturate(200%);
                border: 1px solid rgba(0, 0, 0, 0.08);
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.07), 0 0 0 0.5px rgba(0, 0, 0, 0.04);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                z-index: 1000;
            }
            body.theme-dark header.steve-header {
                background: rgba(28, 28, 32, 0.88);
                border-color: rgba(255, 255, 255, 0.14);
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42), 0 0 0 0.5px rgba(255, 255, 255, 0.06);
            }
            body.device-webapp header.steve-header {
                top: calc(8px + env(safe-area-inset-top));
                width: min(980px, calc(100vw - 16px - env(safe-area-inset-left) - env(safe-area-inset-right)));
            }
            .header-left {
                display: flex;
                align-items: center;
                gap: 10px;
                min-width: 0;
            }
            .logo {
                text-decoration: none;
                color: #1d1d1f;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 8px;
            }
            body.theme-dark .logo {
                color: #f5f5f7;
            }
            .logo.is-hidden {
                display: none;
            }
            .logo-handwriting {
                font-family: 'Caveat', cursive;
                font-size: 34px;
                font-weight: 600;
                transform: rotate(-2.5deg) translateY(1px);
                line-height: 1;
                display: inline-block;
            }
            .header-back-btn {
                display: none;
                align-items: center;
                gap: 7px;
                height: 38px;
                padding: 0 16px;
                border-radius: 999px;
                background: rgba(0, 0, 0, 0.04);
                border: 1px solid rgba(0, 0, 0, 0.10);
                color: #0071e3;
                font-size: 15px;
                font-weight: 600;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                cursor: pointer;
                white-space: nowrap;
                transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
            }
            body.theme-dark .header-back-btn {
                background: rgba(255, 255, 255, 0.06);
                border-color: rgba(255, 255, 255, 0.14);
                color: #2997ff;
            }
            .header-back-btn:hover {
                background: rgba(0, 113, 227, 0.10);
                border-color: rgba(0, 113, 227, 0.32);
            }
            body.theme-dark .header-back-btn:hover {
                background: rgba(41, 151, 255, 0.16);
                border-color: rgba(41, 151, 255, 0.42);
            }
            .header-back-btn.is-visible {
                display: inline-flex;
            }
            .header-back-btn:active {
                transform: scale(0.97);
            }
            .header-right {
                position: relative;
                display: flex;
                align-items: center;
                gap: 8px;
                margin-left: auto;
                min-width: 0;
            }
            .theme-segmented {
                display: inline-flex;
                padding: 2px;
                border-radius: 999px;
                border: 1.5px solid #0071e3;
                background: rgba(255, 255, 255, 0.92);
                flex-shrink: 0;
            }
            body.theme-dark .theme-segmented {
                border-color: #2997ff;
                background: rgba(22, 22, 26, 0.95);
            }
            .theme-seg-btn {
                border: none;
                background: transparent;
                color: #0071e3;
                font-size: 12px;
                font-weight: 600;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                padding: 5px 11px;
                border-radius: 999px;
                cursor: pointer;
                transition: background-color 0.16s ease, color 0.16s ease;
            }
            body.theme-dark .theme-seg-btn {
                color: #2997ff;
            }
            .theme-seg-btn.active {
                background: #0071e3;
                color: #ffffff;
            }
            body.theme-dark .theme-seg-btn.active {
                background: #2997ff;
                color: #ffffff;
            }
            .account-popover-wrap {
                display: none;
                position: relative;
                align-items: center;
            }
            .account-popover-wrap[data-auth-visible="1"] {
                display: inline-flex;
            }
            .header-icon-btn {
                width: 36px;
                height: 36px;
                border-radius: 999px;
                border: 1px solid rgba(0, 0, 0, 0.12);
                background: #ffffff;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                padding: 0;
                overflow: hidden;
                flex-shrink: 0;
                transition: border-color 0.18s ease, transform 0.15s ease;
            }
            body.theme-dark .header-icon-btn {
                border-color: rgba(255, 255, 255, 0.18);
                background: #242429;
            }
            .header-icon-btn:hover {
                border-color: #0071e3;
            }
            body.theme-dark .header-icon-btn:hover {
                border-color: #2997ff;
            }
            .header-icon-btn img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                border-radius: 999px;
                display: block;
                pointer-events: none;
            }
            body.theme-dark .header-icon-btn img.is-default-icon {
                filter: invert(1) brightness(0.95);
            }
            .account-email-popover {
                position: absolute;
                top: calc(100% + 10px);
                right: 0;
                min-width: 248px;
                max-width: calc(100vw - 32px);
                padding: 10px;
                border-radius: 18px;
                background: #ffffff;
                border: 1px solid rgba(0, 0, 0, 0.12);
                box-shadow: 0 14px 32px rgba(0, 0, 0, 0.18);
                display: flex;
                flex-direction: column;
                gap: 6px;
                z-index: 1200;
            }
            body.theme-dark .account-email-popover {
                background: #1a1a20;
                border-color: rgba(255, 255, 255, 0.14);
                box-shadow: 0 14px 32px rgba(0, 0, 0, 0.52);
            }
            .account-email-popover[hidden] {
                display: none;
            }
            .account-identity-box {
                padding: 4px 8px 10px;
                border-bottom: 1px solid rgba(0, 0, 0, 0.08);
                display: flex;
                flex-direction: column;
                gap: 2px;
                min-width: 0;
            }
            body.theme-dark .account-identity-box {
                border-bottom-color: rgba(255, 255, 255, 0.12);
            }
            .account-username-text {
                font-size: 15.5px;
                font-weight: 700;
                letter-spacing: -0.015em;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                color: #1d1d1f;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            body.theme-dark .account-username-text {
                color: #f5f5f7;
            }
            .account-email-text {
                font-size: 12px;
                font-weight: 400;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                color: #6e6e73;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            body.theme-dark .account-email-text {
                color: #a1a1a6;
            }
            .popover-action-btn {
                width: 100%;
                border: none;
                background: transparent;
                color: #1d1d1f;
                font-size: 13.5px;
                font-weight: 600;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                padding: 8px 10px;
                border-radius: 10px;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                transition: background-color 0.15s ease;
            }
            body.theme-dark .popover-action-btn {
                color: #f5f5f7;
            }
            .popover-action-btn:hover {
                background: rgba(0, 113, 227, 0.08);
                color: #0071e3;
            }
            body.theme-dark .popover-action-btn:hover {
                background: rgba(41, 151, 255, 0.14);
                color: #2997ff;
            }
            .popover-logout-btn {
                width: 100%;
                border: none;
                background: transparent;
                color: #d92d20;
                font-size: 13.5px;
                font-weight: 600;
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
                padding: 8px 10px;
                border-radius: 10px;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                transition: background-color 0.15s ease;
            }
            .popover-logout-btn:hover {
                background: rgba(217, 45, 32, 0.08);
            }
            .popover-logout-btn img {
                width: 17px;
                height: 17px;
                object-fit: contain;
                display: block;
                flex-shrink: 0;
                filter: brightness(0) saturate(100%) invert(24%) sepia(87%) saturate(3825%) hue-rotate(353deg) brightness(91%) contrast(96%);
            }
            body.theme-dark .popover-logout-btn img {
                filter: brightness(0) saturate(100%) invert(42%) sepia(98%) saturate(2675%) hue-rotate(338deg) brightness(102%) contrast(103%);
            }
            .steve-username-backdrop {
                position: fixed;
                inset: 0;
                z-index: 5000;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 18px;
                background: rgba(0, 0, 0, 0.65);
                backdrop-filter: blur(8px);
            }
            .steve-username-backdrop.open {
                display: flex;
            }
            .steve-username-card {
                width: 100%;
                max-width: 390px;
                border-radius: 22px;
                padding: 22px;
                background: #ffffff;
                color: #1d1d1f;
                border: 1px solid rgba(0, 0, 0, 0.12);
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
            }
            body.theme-dark .steve-username-card {
                background: #18181e;
                color: #f5f5f7;
                border-color: rgba(255, 255, 255, 0.14);
            }
            .steve-username-title {
                font-size: 18px;
                font-weight: 700;
                margin-bottom: 6px;
            }
            .steve-username-desc {
                font-size: 13px;
                opacity: 0.72;
                margin-bottom: 14px;
                line-height: 1.45;
            }
            .steve-username-input {
                width: 100%;
                padding: 11px 13px;
                border-radius: 12px;
                border: 1px solid rgba(128, 128, 128, 0.35);
                background: rgba(128, 128, 128, 0.1);
                color: inherit;
                font: inherit;
                font-size: 15px;
                margin-bottom: 14px;
                outline: none;
            }
            .steve-username-input:focus {
                border-color: #0071e3;
            }
            body.theme-dark .steve-username-input:focus {
                border-color: #2997ff;
            }
            .steve-crop-stage-wrap {
                position: relative;
                width: 268px;
                height: 268px;
                margin: 0 auto 14px;
                border-radius: 999px;
                overflow: hidden;
                background: #0b0b0e;
                border: 2px solid rgba(255, 255, 255, 0.24);
                box-shadow: 0 0 0 4px rgba(41, 151, 255, 0.28);
                touch-action: none;
                cursor: grab;
            }
            .steve-crop-stage-wrap:active {
                cursor: grabbing;
            }
            .steve-crop-canvas {
                width: 100%;
                height: 100%;
                display: block;
            }
            .steve-crop-zoom-row {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-bottom: 16px;
                font-size: 12.5px;
                font-weight: 600;
            }
            .steve-crop-zoom-slider {
                flex: 1;
                accent-color: #0071e3;
                cursor: pointer;
            }
            body.theme-dark .steve-crop-zoom-slider {
                accent-color: #2997ff;
            }
            .steve-username-actions {
                display: flex;
                justify-content: flex-end;
                gap: 8px;
            }
            .steve-username-btn {
                border: none;
                border-radius: 11px;
                padding: 9px 15px;
                font: inherit;
                font-size: 13.5px;
                font-weight: 600;
                cursor: pointer;
            }
            .steve-username-btn.cancel {
                background: rgba(128, 128, 128, 0.18);
                color: inherit;
            }
            .steve-username-btn.save {
                background: #0071e3;
                color: #ffffff;
            }
            body.theme-dark .steve-username-btn.save {
                background: #2997ff;
            }
        `;
    }

    function injectStyles() {
        const css = getStyleCssText();
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = css;
            document.head.appendChild(style);
        } else if (style.textContent !== css) {
            style.textContent = css;
        }
    }

    function clampCropOffsets() {
        const img = cropState.img;
        if (!img) return;
        const stageSize = 268;
        const baseScale = Math.max(stageSize / img.width, stageSize / img.height);
        const drawW = img.width * baseScale * cropState.zoom;
        const drawH = img.height * baseScale * cropState.zoom;
        const maxX = Math.max(0, (drawW - stageSize) / 2);
        const maxY = Math.max(0, (drawH - stageSize) / 2);
        cropState.offsetX = Math.max(-maxX, Math.min(maxX, cropState.offsetX));
        cropState.offsetY = Math.max(-maxY, Math.min(maxY, cropState.offsetY));
    }

    function renderCropCanvas() {
        const canvas = document.getElementById('steveCropCanvas');
        if (!canvas || !cropState.img) return;
        const size = 268;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        clampCropOffsets();
        const img = cropState.img;
        const baseScale = Math.max(size / img.width, size / img.height);
        const drawW = img.width * baseScale * cropState.zoom;
        const drawH = img.height * baseScale * cropState.zoom;
        const drawX = (size - drawW) / 2 + cropState.offsetX;
        const drawY = (size - drawH) / 2 + cropState.offsetY;

        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        ctx.restore();
    }

    function openAvatarCropModal(img) {
        ensureProfileModals();
        const modal = document.getElementById('steveAvatarCropModal');
        const slider = document.getElementById('steveCropZoomSlider');
        if (!modal || !slider) return;

        cropState = {
            img,
            zoom: 1,
            minZoom: 1,
            offsetX: 0,
            offsetY: 0,
            dragging: false,
            startX: 0,
            startY: 0,
            startOffsetX: 0,
            startOffsetY: 0
        };
        slider.value = '1';
        renderCropCanvas();
        modal.classList.add('open');
    }

    function ensureProfileModals() {
        if (!document.body || document.getElementById(MODAL_ROOT_ID)) return;
        const root = document.createElement('div');
        root.id = MODAL_ROOT_ID;
        root.innerHTML = `
            <div class="steve-username-backdrop" id="steveUsernameModal" role="dialog" aria-modal="true" aria-labelledby="steveUsernameModalTitle">
                <div class="steve-username-card">
                    <div class="steve-username-title" id="steveUsernameModalTitle">Felhasználónév megadása</div>
                    <div class="steve-username-desc">Add meg a felhasználónevedet, amely a profilmenüben az e-mail-címed felett jelenik meg.</div>
                    <input type="text" class="steve-username-input" id="steveUsernameInput" maxlength="40" placeholder="Pl. Steve" autocomplete="nickname" />
                    <div class="steve-username-actions">
                        <button type="button" class="steve-username-btn cancel" id="steveUsernameCancelBtn">Mégse</button>
                        <button type="button" class="steve-username-btn save" id="steveUsernameSaveBtn">Mentés</button>
                    </div>
                </div>
            </div>

            <div class="steve-username-backdrop" id="steveAvatarCropModal" role="dialog" aria-modal="true" aria-labelledby="steveAvatarCropTitle">
                <div class="steve-username-card">
                    <div class="steve-username-title" id="steveAvatarCropTitle">Profilkép igazítása</div>
                    <div class="steve-username-desc">Húzd a képet a kör kereten belül, és nagyíts rajta a csúszkával mentés előtt.</div>
                    <div class="steve-crop-stage-wrap" id="steveCropStage">
                        <canvas class="steve-crop-canvas" id="steveCropCanvas" width="268" height="268"></canvas>
                    </div>
                    <div class="steve-crop-zoom-row">
                        <span>Nagyítás</span>
                        <input type="range" class="steve-crop-zoom-slider" id="steveCropZoomSlider" min="1" max="3.5" step="0.05" value="1" />
                    </div>
                    <div class="steve-username-actions">
                        <button type="button" class="steve-username-btn cancel" id="steveCropCancelBtn">Mégse</button>
                        <button type="button" class="steve-username-btn save" id="steveCropSaveBtn">Mentés</button>
                    </div>
                </div>
            </div>

            <input type="file" id="steveAvatarFileInput" accept="image/*" style="display:none;" />
        `;
        document.body.appendChild(root);

        const modal = document.getElementById('steveUsernameModal');
        const input = document.getElementById('steveUsernameInput');
        const cancelBtn = document.getElementById('steveUsernameCancelBtn');
        const saveBtn = document.getElementById('steveUsernameSaveBtn');
        const fileInput = document.getElementById('steveAvatarFileInput');

        const cropModal = document.getElementById('steveAvatarCropModal');
        const cropStage = document.getElementById('steveCropStage');
        const cropSlider = document.getElementById('steveCropZoomSlider');
        const cropCancelBtn = document.getElementById('steveCropCancelBtn');
        const cropSaveBtn = document.getElementById('steveCropSaveBtn');

        function closeNameModal() {
            modal.classList.remove('open');
        }

        function saveName() {
            const val = (input.value || '').trim();
            if (!val) {
                input.focus();
                return;
            }
            setStoredUsername(val);
            closeNameModal();
        }

        cancelBtn.addEventListener('click', closeNameModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeNameModal();
        });
        saveBtn.addEventListener('click', saveName);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') saveName();
            if (e.key === 'Escape') closeNameModal();
        });

        function closeCropModal() {
            cropModal.classList.remove('open');
            cropState.dragging = false;
            cropState.img = null;
        }

        cropCancelBtn.addEventListener('click', closeCropModal);
        cropModal.addEventListener('click', (e) => {
            if (e.target === cropModal) closeCropModal();
        });

        cropSlider.addEventListener('input', () => {
            cropState.zoom = Number(cropSlider.value) || 1;
            renderCropCanvas();
        });

        cropStage.addEventListener('pointerdown', (e) => {
            if (!cropState.img) return;
            cropState.dragging = true;
            cropState.startX = e.clientX;
            cropState.startY = e.clientY;
            cropState.startOffsetX = cropState.offsetX;
            cropState.startOffsetY = cropState.offsetY;
            cropStage.setPointerCapture(e.pointerId);
        });

        cropStage.addEventListener('pointermove', (e) => {
            if (!cropState.dragging || !cropState.img) return;
            cropState.offsetX = cropState.startOffsetX + (e.clientX - cropState.startX);
            cropState.offsetY = cropState.startOffsetY + (e.clientY - cropState.startY);
            renderCropCanvas();
        });

        function stopCropDrag(e) {
            if (!cropState.dragging) return;
            cropState.dragging = false;
            try { cropStage.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        cropStage.addEventListener('pointerup', stopCropDrag);
        cropStage.addEventListener('pointercancel', stopCropDrag);

        cropStage.addEventListener('wheel', (e) => {
            if (!cropState.img) return;
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            const nextZoom = Math.max(1, Math.min(3.5, Number((cropState.zoom + delta).toFixed(2))));
            cropState.zoom = nextZoom;
            cropSlider.value = String(nextZoom);
            renderCropCanvas();
        }, { passive: false });

        cropSaveBtn.addEventListener('click', () => {
            if (!cropState.img) return;
            const outSize = 256;
            const outCanvas = document.createElement('canvas');
            outCanvas.width = outSize;
            outCanvas.height = outSize;
            const ctx = outCanvas.getContext('2d');
            if (ctx) {
                clampCropOffsets();
                const ratio = outSize / 268;
                const img = cropState.img;
                const baseScale = Math.max(268 / img.width, 268 / img.height);
                const drawW = img.width * baseScale * cropState.zoom * ratio;
                const drawH = img.height * baseScale * cropState.zoom * ratio;
                const drawX = (outSize - drawW) / 2 + cropState.offsetX * ratio;
                const drawY = (outSize - drawH) / 2 + cropState.offsetY * ratio;

                ctx.beginPath();
                ctx.arc(outSize / 2, outSize / 2, outSize / 2, 0, Math.PI * 2);
                ctx.clip();
                ctx.drawImage(img, drawX, drawY, drawW, drawH);
                try {
                    setStoredAvatar(outCanvas.toDataURL('image/jpeg', 0.86));
                    closeCropModal();
                    return;
                } catch (_) {}
            }
            closeCropModal();
        });

        fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files[0];
            fileInput.value = '';
            if (!file) return;

            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => openAvatarCropModal(img);
                img.src = String(reader.result || '');
            };
            reader.readAsDataURL(file);
        });
    }

    function openUsernameModal(required) {
        ensureProfileModals();
        const modal = document.getElementById('steveUsernameModal');
        const input = document.getElementById('steveUsernameInput');
        const cancelBtn = document.getElementById('steveUsernameCancelBtn');
        if (!modal || !input) return;
        input.value = getStoredUsername() || currentDisplayName || '';
        if (cancelBtn) cancelBtn.style.display = required ? 'none' : '';
        modal.classList.add('open');
        setTimeout(() => input.focus(), 40);
    }

    function openAvatarPicker() {
        ensureProfileModals();
        document.getElementById('steveAvatarFileInput')?.click();
    }

    function syncProfileUI() {
        const avatar = getStoredAvatar();
        const username =
            getStoredUsername() ||
            currentDisplayName ||
            (currentUserEmail ? currentUserEmail.split('@')[0] : '');

        const popoverBtn = document.getElementById('accountPopoverBtn');
        if (popoverBtn) {
            if (avatar) {
                popoverBtn.innerHTML = `<img src="${avatar}" alt="" />`;
            } else {
                popoverBtn.innerHTML = `<img src="${ACCOUNT_ICON_URL}" alt="" class="is-default-icon" />`;
            }
        }

        const usernameEl = document.getElementById('accountUsernameText');
        const emailEl = document.getElementById('accountEmailText');
        if (usernameEl) usernameEl.textContent = username;
        if (emailEl) emailEl.textContent = currentUserEmail;

        const avatarActionLabel = document.getElementById('avatarActionLabel');
        if (avatarActionLabel) {
            avatarActionLabel.textContent = avatar ? 'Profilkép módosítás' : 'Profilkép beállítás';
        }
    }

    function applyThemeMode(mode) {
        const normalized = mode === 'light' || mode === 'dark' ? mode : 'auto';
        try {
            localStorage.setItem(THEME_STORAGE_KEY, normalized);
        } catch (_) {}
        const isDark = normalized === 'dark' || (normalized === 'auto' && systemDarkQuery.matches);
        if (document.body) {
            document.body.classList.toggle('theme-dark', isDark);
        }
        document.querySelectorAll('#headerThemeSegmented .theme-seg-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.theme === normalized);
        });
        applyThemeColorMeta(isDark);
        applyBrandAndFavicon(false, normalized);
        window.dispatchEvent(new CustomEvent('steve:themechange', {
            detail: { mode: normalized, isDark }
        }));
    }

    function triggerLogout() {
        const popover = document.getElementById('accountEmailPopover');
        const popoverBtn = document.getElementById('accountPopoverBtn');
        if (popover) popover.hidden = true;
        if (popoverBtn) popoverBtn.setAttribute('aria-expanded', 'false');

        if (typeof onLogoutCallback === 'function') {
            onLogoutCallback();
            return;
        }
        if (typeof window.SteveLogout === 'function') {
            window.SteveLogout();
            return;
        }
        window.dispatchEvent(new Event('steve:logout'));
        try {
            sessionStorage.setItem('steve_allow_home_browse_v1', '1');
            Object.keys(localStorage).forEach((k) => {
                if (k.startsWith('steve_session_expires_') || k.startsWith('steve_agreement_accepted_')) {
                    localStorage.removeItem(k);
                }
            });
        } catch (_) {}
        window.location.replace('./index.html?stay=1');
    }

    function ensureHeaderElement() {
        if (!document.body) return null;
        applyThemeColorMeta(resolveIsDark());
        applyBrandAndFavicon(false);
        injectStyles();
        ensureProfileModals();

        let header = document.getElementById(HEADER_ID);
        if (!header) {
            header = document.createElement('header');
            header.id = HEADER_ID;
            header.className = 'steve-header';
            header.innerHTML = `
                <div class="header-left">
                    <button type="button" class="header-back-btn" id="headerBackBtn" aria-label="Vissza">
                        <span aria-hidden="true">&larr;</span>
                        <span>Vissza</span>
                    </button>
                    <a href="/index.html" class="logo" id="headerLogo" aria-label="Steve főoldal">
                        <span class="logo-handwriting">Steve</span>
                    </a>
                </div>
                <div class="header-right">
                    <div class="theme-segmented" id="headerThemeSegmented" role="group" aria-label="Téma választása">
                        <button type="button" class="theme-seg-btn" data-theme="light">Világos</button>
                        <button type="button" class="theme-seg-btn" data-theme="dark">Sötét</button>
                        <button type="button" class="theme-seg-btn active" data-theme="auto">Auto</button>
                    </div>

                    <div class="account-popover-wrap" id="accountPopoverWrap" data-auth-visible="0">
                        <button type="button" class="header-icon-btn" id="accountPopoverBtn" aria-label="Fiók menü" aria-expanded="false">
                            <img src="${ACCOUNT_ICON_URL}" alt="" class="is-default-icon" />
                        </button>
                        <div class="account-email-popover" id="accountEmailPopover" hidden>
                            <div class="account-identity-box">
                                <div class="account-username-text" id="accountUsernameText"></div>
                                <div class="account-email-text" id="accountEmailText"></div>
                            </div>
                            <button type="button" class="popover-action-btn" id="editUsernameBtn">
                                <span>Felhasználónév módosítása</span>
                            </button>
                            <button type="button" class="popover-action-btn" id="avatarActionBtn">
                                <span id="avatarActionLabel">Profilkép beállítás</span>
                            </button>
                            <button type="button" class="popover-logout-btn" id="popoverLogoutBtn">
                                <span>Kijelentkezés</span>
                                <img src="${SIGN_OUT_ICON_URL}" alt="" />
                            </button>
                        </div>
                    </div>
                </div>
            `.trim();

            if (document.body.firstChild) {
                document.body.insertBefore(header, document.body.firstChild);
            } else {
                document.body.appendChild(header);
            }
        }

        if (!boundEvents) {
            boundEvents = true;

            const backBtn = document.getElementById('headerBackBtn');
            if (backBtn) {
                backBtn.addEventListener('click', () => {
                    if (typeof onBackCallback === 'function') {
                        onBackCallback();
                    } else if (window.history.length > 1) {
                        window.history.back();
                    }
                });
            }

            document.querySelectorAll('#headerThemeSegmented .theme-seg-btn').forEach((btn) => {
                btn.addEventListener('click', () => applyThemeMode(btn.dataset.theme));
            });

            systemDarkQuery.addEventListener('change', () => {
                if (getSavedThemeMode() === 'auto') applyThemeMode('auto');
            });

            const popoverBtn = document.getElementById('accountPopoverBtn');
            const popover = document.getElementById('accountEmailPopover');
            if (popoverBtn && popover) {
                popoverBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const willOpen = popover.hidden;
                    popover.hidden = !willOpen;
                    popoverBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
                });

                document.addEventListener('click', (e) => {
                    if (!popover.hidden && !e.target.closest('#accountPopoverWrap')) {
                        popover.hidden = true;
                        popoverBtn.setAttribute('aria-expanded', 'false');
                    }
                });
            }

            const editUsernameBtn = document.getElementById('editUsernameBtn');
            if (editUsernameBtn) {
                editUsernameBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (popover) popover.hidden = true;
                    if (popoverBtn) popoverBtn.setAttribute('aria-expanded', 'false');
                    openUsernameModal(false);
                });
            }

            const avatarActionBtn = document.getElementById('avatarActionBtn');
            if (avatarActionBtn) {
                avatarActionBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (popover) popover.hidden = true;
                    if (popoverBtn) popoverBtn.setAttribute('aria-expanded', 'false');
                    openAvatarPicker();
                });
            }

            const logoutBtn = document.getElementById('popoverLogoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerLogout();
                });
            }
        }

        applyThemeMode(getSavedThemeMode());
        syncProfileUI();
        return header;
    }

    function setBackVisible(visible) {
        ensureHeaderElement();
        const backBtn = document.getElementById('headerBackBtn');
        const logo = document.getElementById('headerLogo');
        if (backBtn) backBtn.classList.toggle('is-visible', Boolean(visible));
        if (logo) logo.classList.toggle('is-hidden', Boolean(visible));
    }

    function setAuthUser(userOrEmail) {
        ensureHeaderElement();
        const themeSeg = document.getElementById('headerThemeSegmented');
        const wrap = document.getElementById('accountPopoverWrap');
        const popoverBtn = document.getElementById('accountPopoverBtn');
        const popover = document.getElementById('accountEmailPopover');

        if (userOrEmail && typeof userOrEmail === 'object') {
            currentUserEmail = userOrEmail.email || '';
            currentUserUid = userOrEmail.uid || '';
            currentDisplayName = userOrEmail.displayName || '';
            if (currentDisplayName && !getStoredUsername()) {
                setStoredUsername(currentDisplayName);
            }
        } else {
            currentUserEmail = String(userOrEmail || '');
            currentUserUid = '';
            currentDisplayName = '';
        }

        if (currentUserEmail) {
            if (themeSeg) themeSeg.hidden = true;
            if (wrap) wrap.dataset.authVisible = '1';
            syncProfileUI();
            if (!getStoredUsername()) {
                setTimeout(() => openUsernameModal(true), 250);
            }
        } else {
            currentUserUid = '';
            currentDisplayName = '';
            if (themeSeg) themeSeg.hidden = false;
            if (popover) popover.hidden = true;
            if (popoverBtn) popoverBtn.setAttribute('aria-expanded', 'false');
            if (wrap) wrap.dataset.authVisible = '0';
            syncProfileUI();
        }
    }

    function init(options) {
        if (options && typeof options.onBack === 'function') onBackCallback = options.onBack;
        if (options && typeof options.onLogout === 'function') onLogoutCallback = options.onLogout;
        ensureHeaderElement();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureHeaderElement, { once: true });
    } else {
        ensureHeaderElement();
    }

    window.addEventListener('pageshow', () => applyBrandAndFavicon(true), { passive: true });

    window.SteveHeader = {
        init,
        ensure: ensureHeaderElement,
        setBackVisible,
        setAuthUser,
        openUsernameModal,
        openAvatarPicker,
        applyThemeMode,
        getThemeMode: getSavedThemeMode
    };
    window.SteveFavicon = { apply: () => applyBrandAndFavicon(true) };
})();