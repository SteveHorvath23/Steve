(() => {
    const CHECK_INTERVAL_MS = 1000;
    const sysDark = window.matchMedia('(prefers-color-scheme: dark)');
    let wasLocked = false;
    let pollTimer = null;

    function ensureStyle() {
        if (document.getElementById('steve-lock-style')) return;
        const style = document.createElement('style');
        style.id = 'steve-lock-style';
        style.textContent = `
            .lock-screen {
                position: fixed !important;
                top: calc(-1 * env(safe-area-inset-top, 0px)) !important;
                right: calc(-1 * env(safe-area-inset-right, 0px)) !important;
                bottom: calc(-1 * env(safe-area-inset-bottom, 0px)) !important;
                left: calc(-1 * env(safe-area-inset-left, 0px)) !important;
                width: auto !important;
                min-width: 100vw !important;
                height: auto !important;
                min-height: 100vh !important;
                min-height: 100dvh !important;
                z-index: 10000;
                background: #eef2f8;
                color: #1d1d1f;
                display: none;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 16px;
                padding:
                    calc(72px + env(safe-area-inset-top, 0px))
                    calc(24px + env(safe-area-inset-right, 0px))
                    calc(56px + env(safe-area-inset-bottom, 0px))
                    calc(24px + env(safe-area-inset-left, 0px));
                text-align: center;
                isolation: isolate;
                overflow: hidden;
                touch-action: none;
                overscroll-behavior: none;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                -webkit-user-drag: none;
            }
            .lock-screen * {
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                -webkit-user-drag: none;
            }
            body.theme-dark .lock-screen {
                background: #07070b;
                color: #f5f5f7;
            }
            .lock-screen.active {
                display: flex !important;
            }
            body.steve-locked,
            body.steve-locked html {
                width: 100% !important;
                height: 100% !important;
                min-height: 100dvh !important;
                overflow: hidden !important;
                overscroll-behavior: none !important;
            }
            body.steve-locked .lock-screen * {
                touch-action: none;
            }
            body.steve-locked .lock-screen .theme-seg-btn {
                touch-action: manipulation;
            }
            .lock-event-bg {
                position: absolute;
                inset: -20%;
                z-index: 0;
                pointer-events: none;
                overflow: hidden;
            }
            .lock-event-wash {
                position: absolute;
                inset: 0;
                background: conic-gradient(
                    from 190deg at 50% 48%,
                    rgba(0, 199, 255, 0.46),
                    rgba(94, 92, 230, 0.50),
                    rgba(255, 55, 95, 0.38),
                    rgba(255, 159, 10, 0.40),
                    rgba(48, 209, 88, 0.34),
                    rgba(0, 199, 255, 0.46)
                );
                filter: blur(54px) saturate(150%);
                opacity: 0.58;
                animation: steveLockSpin 14s linear infinite;
            }
            body.theme-dark .lock-event-wash {
                opacity: 0.82;
                filter: blur(50px) saturate(160%);
            }
            .lock-event-ribbon {
                position: absolute;
                width: 145%;
                height: 46%;
                left: -22%;
                top: 27%;
                border-radius: 999px;
                background: linear-gradient(
                    90deg,
                    rgba(64, 200, 255, 0) 0%,
                    rgba(64, 200, 255, 0.46) 22%,
                    rgba(191, 90, 242, 0.52) 50%,
                    rgba(255, 138, 101, 0.46) 78%,
                    rgba(255, 138, 101, 0) 100%
                );
                filter: blur(32px);
                opacity: 0.42;
                mix-blend-mode: multiply;
                animation: steveLockRibbon 6.5s ease-in-out infinite alternate;
            }
            body.theme-dark .lock-event-ribbon {
                opacity: 0.9;
                mix-blend-mode: screen;
            }
            .lock-event-vignette {
                position: absolute;
                inset: 0;
                background: radial-gradient(circle at 50% 46%, rgba(255, 255, 255, 0.34) 0%, rgba(238, 242, 248, 0.84) 80%);
            }
            body.theme-dark .lock-event-vignette {
                background: radial-gradient(circle at 50% 46%, rgba(7, 7, 11, 0.12) 0%, rgba(7, 7, 11, 0.76) 78%);
            }
            @keyframes steveLockSpin {
                0% { transform: rotate(0deg) scale(1.06); }
                50% { transform: rotate(180deg) scale(1.14); }
                100% { transform: rotate(360deg) scale(1.06); }
            }
            @keyframes steveLockRibbon {
                0% { transform: translateY(-12%) rotate(-8deg) scaleX(0.96); }
                100% { transform: translateY(14%) rotate(7deg) scaleX(1.08); }
            }
            @media (prefers-reduced-motion: reduce) {
                .lock-event-wash, .lock-event-ribbon { animation: none; }
            }
            .lock-screen > *:not(.lock-event-bg):not(.lock-theme-toggle):not(.lock-copyright) {
                position: relative;
                z-index: 1;
            }
            .lock-screen > .lock-theme-toggle {
                position: fixed !important;
                top: calc(16px + env(safe-area-inset-top, 0px)) !important;
                right: calc(16px + env(safe-area-inset-right, 0px)) !important;
                left: auto !important;
                bottom: auto !important;
                z-index: 3 !important;
                margin: 0 !important;
            }
            .lock-logo {
                font-family: 'Caveat', cursive;
                font-size: clamp(72px, 15vw, 112px);
                font-weight: 600;
                transform: rotate(-2.5deg);
                line-height: 1;
                color: #1d1d1f;
                text-shadow: 0 4px 18px rgba(255, 255, 255, 0.65);
                pointer-events: none;
            }
            body.theme-dark .lock-logo {
                color: #f5f5f7;
                text-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
            }
            .lock-badge {
                padding: 6px 14px;
                border-radius: 999px;
                font-size: 12px;
                font-weight: 600;
                background: rgba(255, 255, 255, 0.72);
                backdrop-filter: blur(18px);
                border: 1px solid rgba(255, 255, 255, 0.9);
                pointer-events: none;
            }
            body.theme-dark .lock-badge {
                background: rgba(255, 255, 255, 0.14);
                border-color: rgba(255, 255, 255, 0.26);
            }
            .lock-messages {
                display: flex;
                flex-direction: column;
                gap: 6px;
                max-width: 520px;
                pointer-events: none;
            }
            .lock-line--lead {
                font-size: 22px;
                font-weight: 600;
                line-height: 1.25;
            }
            .lock-line--body {
                font-size: 14px;
                opacity: 0.84;
                line-height: 1.45;
            }
            .lock-clock {
                font-size: 13px;
                padding: 8px 16px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.65);
                backdrop-filter: blur(16px);
                border: 1px solid rgba(255, 255, 255, 0.88);
                pointer-events: none;
            }
            body.theme-dark .lock-clock {
                background: rgba(255, 255, 255, 0.12);
                border-color: rgba(255, 255, 255, 0.22);
            }
            .lock-screen > .lock-copyright {
                position: fixed !important;
                left: 16px !important;
                right: 16px !important;
                bottom: calc(12px + env(safe-area-inset-bottom, 0px)) !important;
                top: auto !important;
                z-index: 3 !important;
                text-align: center !important;
                font-size: 12px;
                opacity: 0.78;
                pointer-events: none;
                margin: 0 !important;
            }
            body.steve-locked header {
                display: none !important;
            }
        `;
        document.head.appendChild(style);
    }

    function getCopyrightText() {
        const year = Math.max(2026, new Date().getFullYear());
        return `Copyright © ${year} Steve Store. Minden jog fenntartva.`;
    }

    function getSavedTheme() {
        try { return localStorage.getItem('steve_theme_mode') || 'auto'; } catch (_) { return 'auto'; }
    }

    function applyTheme(mode) {
        const valid = ['light', 'dark', 'auto'].includes(mode) ? mode : 'auto';
        const isDark = valid === 'dark' || (valid === 'auto' && sysDark.matches);
        if (document.body) document.body.classList.toggle('theme-dark', isDark);
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', isDark ? '#07070a' : '#f5f5f7');
        document.querySelectorAll('.theme-seg-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.theme === valid);
        });
        try { localStorage.setItem('steve_theme_mode', valid); } catch (_) {}
    }

    function isLockActive(el) {
        return Boolean(el && el.classList.contains('active'));
    }

    function bindGuards(el) {
        if (!el || el.dataset.steveLockGuarded === '1') return;
        el.dataset.steveLockGuarded = '1';

        const blockEvent = (e) => {
            if (!isLockActive(el)) return;
            e.preventDefault();
            e.stopPropagation();
            return false;
        };

        ['contextmenu', 'selectstart', 'dragstart', 'copy', 'cut', 'paste', 'gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
            el.addEventListener(ev, blockEvent, { capture: true, passive: false });
        });

        el.addEventListener('wheel', (e) => {
            if (!isLockActive(el)) return;
            if (e.deltaY > 0 || e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
                e.preventDefault();
                e.stopPropagation();
            }
        }, { capture: true, passive: false });

        el.addEventListener('touchmove', (e) => {
            if (!isLockActive(el)) return;
            if ((e.touches && e.touches.length > 1) || e.cancelable) {
                e.preventDefault();
                e.stopPropagation();
            }
        }, { capture: true, passive: false });

        window.addEventListener('wheel', (e) => {
            if (!isLockActive(el)) return;
            if (e.deltaY > 0 || e.ctrlKey || e.metaKey) {
                e.preventDefault();
            }
        }, { capture: true, passive: false });

        window.addEventListener('touchmove', (e) => {
            if (!isLockActive(el)) return;
            if ((e.touches && e.touches.length > 1) || e.cancelable) {
                e.preventDefault();
            }
        }, { capture: true, passive: false });

        document.addEventListener('keydown', (e) => {
            if (!isLockActive(el)) return;
            const k = (e.key || '').toLowerCase();
            const isZoomKey = (e.ctrlKey || e.metaKey) && (k === '+' || k === '=' || k === '-' || k === '_' || k === '0');
            const isCopyOrSave = (e.ctrlKey || e.metaKey) && (k === 'c' || k === 'x' || k === 'a' || k === 's' || k === 'u' || k === 'p');
            const isScrollDown = k === ' ' || k === 'pagedown' || k === 'arrowdown' || k === 'end';
            if (isZoomKey || isCopyOrSave || isScrollDown || e.key === 'PrintScreen' || e.keyCode === 44) {
                e.preventDefault();
                e.stopPropagation();
            }
        }, { capture: true });
    }

    function ensureDom() {
        let el = document.getElementById('lockScreen');
        if (!el) {
            el = document.createElement('div');
            el.id = 'lockScreen';
            el.className = 'lock-screen';
            el.setAttribute('aria-hidden', 'true');
            el.innerHTML = `
                <div class="lock-event-bg" aria-hidden="true">
                    <div class="lock-event-wash"></div>
                    <div class="lock-event-ribbon"></div>
                    <div class="lock-event-vignette"></div>
                </div>
                <div class="theme-segmented lock-theme-toggle" role="group" aria-label="Téma választása a zárolási oldalon">
                    <button type="button" class="theme-seg-btn" data-theme="light">Világos</button>
                    <button type="button" class="theme-seg-btn" data-theme="dark">Sötét</button>
                    <button type="button" class="theme-seg-btn active" data-theme="auto">Auto</button>
                </div>
                <span class="lock-logo">Steve</span>
                <span class="lock-badge" id="lockBadge">Időzített zárolás</span>
                <div class="lock-messages" id="lockMessages"></div>
                <span class="lock-clock" id="lockClock"></span>
                <p class="lock-copyright" data-dynamic-copyright>${getCopyrightText()}</p>
            `;
            (document.body || document.documentElement).appendChild(el);

            el.querySelectorAll('.theme-seg-btn').forEach((btn) => {
                btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
            });
        }
        bindGuards(el);
        const cp = el.querySelector('[data-dynamic-copyright]');
        if (cp) cp.textContent = getCopyrightText();
        return el;
    }

    function renderLines(container, lines) {
        if (!container) return;
        container.innerHTML = '';
        (lines || []).forEach((line) => {
            const p = document.createElement('p');
            p.className = line.isLead ? 'lock-line--lead' : 'lock-line--body';
            p.textContent = line.text;
            if (line.size) p.style.fontSize = line.size;
            container.appendChild(p);
        });
    }

    function requestLockFullscreen(el) {
        if (!el || document.fullscreenElement) return;
        if (typeof el.requestFullscreen === 'function') {
            el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        }
    }

    function applyState(res) {
        const locked = Boolean(res && res.locked);
        const el = ensureDom();
        const badgeEl = el.querySelector('#lockBadge');
        const messagesEl = el.querySelector('#lockMessages');
        const clockEl = el.querySelector('#lockClock');

        if (document.body) document.body.classList.toggle('steve-locked', locked);
        if (document.documentElement) document.documentElement.classList.toggle('steve-locked', locked);

        if (locked) {
            if (window.SteveSplash && typeof window.SteveSplash.hide === 'function') {
                window.SteveSplash.hide();
            }
            const rule = res.rule || {};
            if (badgeEl) badgeEl.textContent = rule.badge || 'Időzített zárolás';
            renderLines(messagesEl, res.lines);
            if (clockEl) clockEl.textContent = res.clockText || '';
            el.classList.add('active');
            el.setAttribute('aria-hidden', 'false');
            el.addEventListener('pointerdown', () => requestLockFullscreen(el), { once: true, passive: true });
            wasLocked = true;
        } else {
            el.classList.remove('active');
            el.setAttribute('aria-hidden', 'true');
            if (wasLocked) {
                wasLocked = false;
                if (window.SteveSplash && typeof window.SteveSplash.show === 'function') {
                    window.SteveSplash.show(1000);
                }
            }
        }
    }

    async function check(shouldSync = false) {
        const now = new Date();
        if (!window.SteveLockEngine) {
            applyState({ locked: false });
            return;
        }
        try {
            if (typeof window.SteveLockEngine.check === 'function') {
                applyState(window.SteveLockEngine.check(now));
            }
            if (shouldSync && typeof window.SteveLockEngine.sync === 'function') {
                const res = await window.SteveLockEngine.sync(now, false);
                applyState(res);
            }
        } catch (_) {
            applyState({ locked: false });
        }
    }

    function init() {
        ensureStyle();
        ensureDom();
        applyTheme(getSavedTheme());
        check(true);
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = setInterval(() => check(true), CHECK_INTERVAL_MS);
    }

    sysDark.addEventListener('change', () => {
        if (getSavedTheme() === 'auto') applyTheme('auto');
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    window.addEventListener('pageshow', () => {
        if (window.SteveSplash && typeof window.SteveSplash.hide === 'function') {
            window.SteveSplash.hide();
        }
        check(true);
    });

    window.SteveLockScreen = { check, applyTheme, init };
})();