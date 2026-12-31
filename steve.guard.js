(function () {
    const STYLE_ID = 'steveProtectionAndScrollbarStyles';

    function injectStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            html, body {
                scrollbar-width: none;
                -ms-overflow-style: none;
            }
            html::-webkit-scrollbar,
            body::-webkit-scrollbar,
            *::-webkit-scrollbar {
                width: 0;
                height: 0;
                display: none;
                background: transparent;
            }
            * {
                -ms-overflow-style: none;
                scrollbar-width: none;
            }
            body, body *:not(input):not(textarea):not([contenteditable="true"]) {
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
            video {
                controlsList: nodownload noplaybackrate;
            }
        `;
        document.head.appendChild(style);
    }

    function isEditableTarget(target) {
        if (!target || !target.closest) return false;
        return Boolean(target.closest('input, textarea, [contenteditable="true"]'));
    }

    function lockMediaElements() {
        document.querySelectorAll('video').forEach((video) => {
            video.setAttribute('controlsList', 'nodownload noplaybackrate');
            video.setAttribute('disablePictureInPicture', '');
            video.setAttribute('playsinline', '');
        });
        document.querySelectorAll('img').forEach((img) => {
            img.setAttribute('draggable', 'false');
        });
    }

    function bindGuards() {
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

    function initGuard() {
        injectStyles();
        lockMediaElements();
        bindGuards();

        if (document.body && typeof MutationObserver === 'function') {
            const observer = new MutationObserver(lockMediaElements);
            observer.observe(document.body, { childList: true, subtree: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGuard, { once: true });
    } else {
        initGuard();
    }
})();
