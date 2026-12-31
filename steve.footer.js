(function () {
    const FOOTER_ID = 'steveFooter';
    const STYLE_ID = 'steveSharedFooterStyles';
    const RENDER_VERSION = '12';

    let attachedTarget = null;
    let sentinel = null;
    let syncing = false;
    let expectedMarkup = '';

    function getCopyrightText() {
        const year = Math.max(2026, new Date().getFullYear());
        return `Copyright © ${year} Steve Inc. Minden jog fenntartva.`;
    }

    function getExpectedInnerHtml() {
        const copyText = getCopyrightText();
        return `
            <div class="steve-footer-inner">
                <div class="steve-footer-bottom">
                    <span class="steve-footer-copy">${copyText}</span>
                </div>
            </div>
        `.trim();
    }

    function getStyleCssText() {
        return `
            footer.steve-footer--hidden { display: none !important; }
            footer.steve-footer--flow {
                position: relative;
                width: 100%;
                margin: auto auto 0;
                max-width: 980px;
                background: transparent;
                color: var(--text-secondary, #6e6e73);
                border-top: 1px solid var(--line-color, rgba(128, 128, 128, 0.25));
                opacity: 1 !important;
                visibility: visible !important;
                transform: translateY(0);
                transition: opacity 0.25s ease, transform 0.25s ease, visibility 0.25s ease;
                clear: both;
                z-index: 5;
            }
            .steve-footer-inner {
                padding: 28px 16px calc(30px + env(safe-area-inset-bottom));
                font-size: 13px;
                line-height: 1.5;
                font-weight: 400;
                text-align: center;
            }
            .steve-footer-bottom {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 8px;
                text-align: center;
            }
            .steve-footer-copy {
                color: var(--text-secondary, #8e8e93);
                text-align: center;
            }
        `;
    }

    function injectStyles() {
        const desiredCss = getStyleCssText();
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = desiredCss;
            document.head.appendChild(style);
        } else if (style.textContent !== desiredCss) {
            style.textContent = desiredCss;
        }
    }

    function removeDuplicateFooters(keepFooter) {
        document.querySelectorAll('footer, .site-footer, #siteFooter, [data-steve-footer]').forEach((el) => {
            if (el !== keepFooter) el.remove();
        });
    }

    function ensureFooterElement() {
        let footer = document.getElementById(FOOTER_ID);
        if (!footer) {
            footer = document.createElement('footer');
            footer.id = FOOTER_ID;
            footer.className = 'steve-footer--hidden';
            footer.setAttribute('data-steve-footer', 'true');
        } else if (!footer.hasAttribute('data-steve-footer')) {
            footer.setAttribute('data-steve-footer', 'true');
        }
        removeDuplicateFooters(footer);
        return footer;
    }

    function renderFooterContent(footer) {
        const copyText = getCopyrightText();
        const renderKey = `${RENDER_VERSION}:${copyText}`;
        const freshHtml = getExpectedInnerHtml();

        if (footer.dataset.steveRendered === renderKey && footer.innerHTML.trim() === freshHtml) {
            expectedMarkup = freshHtml;
            return;
        }

        footer.innerHTML = freshHtml;
        expectedMarkup = freshHtml;
        footer.dataset.steveRendered = renderKey;
    }

    function getScrollContainer() {
        return (
            document.querySelector('.news-scroll') ||
            document.querySelector('.article-scroll') ||
            document.querySelector('.video-scroll') ||
            document.scrollingElement ||
            document.documentElement
        );
    }

    function isWindowScroller(el) {
        return el === document.documentElement || el === document.body || el === document.scrollingElement;
    }

    function updateVisibility() {
        const footer = document.getElementById(FOOTER_ID);
        if (!footer || !footer.classList.contains('steve-footer--flow')) return;
        footer.classList.add('is-visible');
    }

    function isSplashVisible(splashScreen) {
        if (!splashScreen) return false;
        if (splashScreen.classList.contains('hidden')) return false;
        const style = window.getComputedStyle(splashScreen);
        return style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity || '1') > 0.05;
    }

    function syncPlacement() {
        if (syncing) return;
        syncing = true;
        try {
            injectStyles();
            const footer = ensureFooterElement();
            renderFooterContent(footer);

            if (expectedMarkup && footer.innerHTML.trim() !== expectedMarkup) {
                footer.innerHTML = expectedMarkup;
            }

            const lockScreen = document.getElementById('lockScreen');
            const splashScreen = document.getElementById('splashScreen');

            const isFixedScreen =
                (lockScreen && lockScreen.classList.contains('active')) ||
                isSplashVisible(splashScreen);

            if (isFixedScreen) {
                footer.classList.remove('steve-footer--flow', 'is-visible');
                footer.classList.add('steve-footer--hidden');
                return;
            }

            footer.classList.remove('steve-footer--hidden');
            footer.classList.add('steve-footer--flow', 'is-visible');

            const scrollEl = getScrollContainer();
            if (scrollEl && !isWindowScroller(scrollEl)) {
                if (!sentinel) {
                    sentinel = document.createElement('div');
                    sentinel.setAttribute('data-steve-footer-sentinel', 'true');
                    sentinel.style.cssText = 'width:100%;height:1px;pointer-events:none;clear:both;';
                }
                if (sentinel.parentNode !== scrollEl) {
                    scrollEl.appendChild(sentinel);
                }
                if (footer.parentNode !== scrollEl || footer.previousElementSibling !== sentinel) {
                    scrollEl.appendChild(footer);
                }
            } else if (document.body && footer.parentNode !== document.body) {
                document.body.appendChild(footer);
            }

            const eventTarget = isWindowScroller(scrollEl) ? window : scrollEl;
            if (eventTarget && attachedTarget !== eventTarget) {
                if (attachedTarget) attachedTarget.removeEventListener('scroll', updateVisibility);
                eventTarget.addEventListener('scroll', updateVisibility, { passive: true });
                attachedTarget = eventTarget;
            }

            updateVisibility();
        } finally {
            syncing = false;
        }
    }

    function init() {
        injectStyles();
        syncPlacement();
        window.addEventListener('resize', syncPlacement, { passive: true });
        window.addEventListener('pageshow', syncPlacement, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    window.SteveFooter = {
        sync: syncPlacement,
        updateVisibility
    };
})();
