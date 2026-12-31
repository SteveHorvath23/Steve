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

    function lockSingleElement(el) {
        if (!el || el.nodeType !== 1) return;

        if (el.tagName === 'VIDEO') {
            el.setAttribute('controlsList', 'nodownload noplaybackrate');
            el.setAttribute('disablePictureInPicture', '');
            el.setAttribute('playsinline', '');
            el.setAttribute('draggable', 'false');
            try {
                el.controlsList.add('nodownload', 'noplaybackrate');
            } catch (_) {}
        } else if (el.tagName === 'IMG' || el.tagName === 'PICTURE' || el.tagName === 'SOURCE') {
            el.setAttribute('draggable', 'false');
        }
    }

    function lockMediaTree(root) {
        if (!root) return;
        if (root.nodeType === 1) {
            lockSingleElement(root);
            if (typeof root.querySelectorAll === 'function') {
                root.querySelectorAll('video, img, picture, source').forEach(lockSingleElement);
            }
        }
    }

    function lockMediaElements() {
        lockMediaTree(document.documentElement);
    }

    function isEditableTarget(target) {
        if (!target || !target.closest) return false;
        return Boolean(target.closest('input, textarea, [contenteditable="true"]'));
    }

    function hookDomInsertionForInstantLock() {
        if (window.__steveGuardDomHooked) return;
        window.__steveGuardDomHooked = true;

        const origAppendChild = Node.prototype.appendChild;
        Node.prototype.appendChild = function (node) {
            const res = origAppendChild.call(this, node);
            lockMediaTree(node);
            return res;
        };

        const origInsertBefore = Node.prototype.insertBefore;
        Node.prototype.insertBefore = function (node, ref) {
            const res = origInsertBefore.call(this, node, ref);
            lockMediaTree(node);
            return res;
        };
    }

    function bindGuards() {
        if (window.__steveGuardEventsBound) return;
        window.__steveGuardEventsBound = true;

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
        hookDomInsertionForInstantLock();
        lockMediaElements();
        bindGuards();

        const targetRoot = document.body || document.documentElement;
        if (targetRoot && typeof MutationObserver === 'function' && !window.__steveGuardObserver) {
            const observer = new MutationObserver((mutations) => {
                for (let i = 0; i < mutations.length; i++) {
                    const added = mutations[i].addedNodes;
                    for (let j = 0; j < added.length; j++) {
                        lockMediaTree(added[j]);
                    }
                }
            });
            observer.observe(targetRoot, { childList: true, subtree: true });
            window.__steveGuardObserver = observer;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGuard, { once: true });
    } else {
        initGuard();
    }
})();
