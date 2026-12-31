(function () {
    const HEADER_ID = 'steveHeader';
    const STYLE_ID = 'steveSharedHeaderStyles';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const ACCOUNT_ICON_URL =
        'https://appleseedcdn.apple.com/sp/assets/icons/icon-account-a8926e59fcb1875eca8281945685915b2759c9058eea15f4767dec42104d0889.svg';
    const SIGN_OUT_ICON_URL =
        'https://appleseedcdn.apple.com/sp/assets/icons/icon-sign-out-rect-ad70590c47aa82c65f5f3b88a467c2de53024462e5bee4c9457ba44c94d3f44c.svg';

    const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    let onBackCallback = null;
    let onLogoutCallback = null;
    let boundEvents = false;

    function getStyleCssText() {
        return `
            header.steve-header {
                position: fixed;
                top: calc(12px + env(safe-area-inset-top));
                left: 50%;
                transform: translateX(-50%);
                width: min(980px, calc(100% - 24px));
                height: 54px;
                padding: 0 12px 0 22px;
                border-radius: 999px;
                background: var(--liquid-bg, rgba(255, 255, 255, 0.84));
                backdrop-filter: blur(28px) saturate(200%);
                -webkit-backdrop-filter: blur(28px) saturate(200%);
                border: 1px solid var(--liquid-border, rgba(255, 255, 255, 0.94));
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.07), 0 0 0 0.5px var(--liquid-ring, rgba(0, 0, 0, 0.06));
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                z-index: 1000;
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
                color: var(--text, #1d1d1f);
                cursor: pointer;
                display: inline-flex;
                align-items: center;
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
                gap: 6px;
                height: 38px;
                padding: 0 15px;
                border-radius: 999px;
                background: var(--back-bg, rgba(0, 0, 0, 0.04));
                border: 1px solid var(--back-border, rgba(0, 0, 0, 0.10));
                color: var(--accent, #0071e3);
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
                transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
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
                border: 1.5px solid var(--accent, #0071e3);
                background: var(--liquid-bg, rgba(255, 255, 255, 0.84));
                flex-shrink: 0;
            }
            .theme-seg-btn {
                border: none;
                background: transparent;
                color: var(--accent, #0071e3);
                font-size: 12px;
                font-weight: 600;
                padding: 5px 11px;
                border-radius: 999px;
                cursor: pointer;
            }
            .theme-seg-btn.active {
                background: var(--accent, #0071e3);
                color: #fff;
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
                width: 34px;
                height: 34px;
                border-radius: 999px;
                border: 1px solid var(--border, #d2d2d7);
                background: var(--section-alt, #ffffff);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                padding: 0;
                overflow: hidden;
                flex-shrink: 0;
                transition: border-color 0.18s ease, transform 0.15s ease;
            }
            .header-icon-btn:hover {
                border-color: var(--accent, #0071e3);
            }
            .header-icon-btn img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                border-radius: 999px;
                display: block;
                pointer-events: none;
            }
            body.theme-dark .header-icon-btn img {
                filter: invert(1) brightness(1.08);
            }
            .account-email-popover {
                position: absolute;
                top: calc(100% + 10px);
                right: 0;
                min-width: 224px;
                max-width: calc(100vw - 32px);
                padding: 10px;
                border-radius: 16px;
                background: var(--popover-bg, #ffffff);
                border: 1px solid var(--border, #d2d2d7);
                box-shadow: 0 14px 32px rgba(0, 0, 0, 0.18);
                display: flex;
                flex-direction: column;
                gap: 8px;
                z-index: 1200;
            }
            .account-email-popover[hidden] {
                display: none;
            }
            .account-email-text {
                font-size: 12.5px;
                font-weight: 500;
                color: var(--muted, #6e6e73);
                padding: 2px 6px 8px;
                border-bottom: 1px solid var(--border, #d2d2d7);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .popover-logout-btn {
                width: 100%;
                border: none;
                background: transparent;
                color: var(--danger, #d92d20);
                font-size: 13.5px;
                font-weight: 600;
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
                background: var(--danger-bg, rgba(217, 45, 32, 0.08));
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

    function getSavedThemeMode() {
        try {
            return localStorage.getItem(THEME_STORAGE_KEY) || 'auto';
        } catch (_) {
            return 'auto';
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
    }

    function ensureHeaderElement() {
        injectStyles();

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
                    <a href="index.html" class="logo" id="headerLogo" aria-label="Steve főoldal">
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
                        <button type="button" class="header-icon-btn" id="accountPopoverBtn" aria-label="Fiók e-mail-cím" aria-expanded="false">
                            <img src="${ACCOUNT_ICON_URL}" alt="" />
                        </button>
                        <div class="account-email-popover" id="accountEmailPopover" hidden>
                            <div class="account-email-text" id="accountEmailText"></div>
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
                    if (typeof onBackCallback === 'function') onBackCallback();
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

            const logoutBtn = document.getElementById('popoverLogoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', () => {
                    if (typeof onLogoutCallback === 'function') onLogoutCallback();
                });
            }
        }

        applyThemeMode(getSavedThemeMode());
        return header;
    }

    function setBackVisible(visible) {
        ensureHeaderElement();
        const backBtn = document.getElementById('headerBackBtn');
        const logo = document.getElementById('headerLogo');
        if (backBtn) backBtn.classList.toggle('is-visible', Boolean(visible));
        if (logo) logo.classList.toggle('is-hidden', Boolean(visible));
    }

    function setAuthUser(email) {
        ensureHeaderElement();
        const themeSeg = document.getElementById('headerThemeSegmented');
        const wrap = document.getElementById('accountPopoverWrap');
        const popoverBtn = document.getElementById('accountPopoverBtn');
        const popover = document.getElementById('accountEmailPopover');
        const emailEl = document.getElementById('accountEmailText');

        if (email) {
            if (themeSeg) themeSeg.hidden = true;
            if (emailEl) emailEl.textContent = email;
            if (wrap) wrap.dataset.authVisible = '1';
        } else {
            if (themeSeg) themeSeg.hidden = false;
            if (emailEl) emailEl.textContent = '';
            if (popover) popover.hidden = true;
            if (popoverBtn) popoverBtn.setAttribute('aria-expanded', 'false');
            if (wrap) wrap.dataset.authVisible = '0';
        }
    }

    function init(options) {
        if (options && typeof options.onBack === 'function') onBackCallback = options.onBack;
        if (options && typeof options.onLogout === 'function') onLogoutCallback = options.onLogout;
        ensureHeaderElement();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => ensureHeaderElement(), { once: true });
    } else {
        ensureHeaderElement();
    }

    window.SteveHeader = {
        init,
        ensure: ensureHeaderElement,
        setBackVisible,
        setAuthUser,
        applyThemeMode
    };
})();
