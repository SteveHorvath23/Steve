(function () {
    const STYLE_ID = 'steveProtectionAndScrollbarStyles';

    function injectStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            html, body, :fullscreen, :-webkit-full-screen {
                scrollbar-width: none;
                -ms-overflow-style: none;
            }
            html::-webkit-scrollbar,
            body::-webkit-scrollbar,
            *::-webkit-scrollbar,
            :fullscreen::-webkit-scrollbar,
            :-webkit-full-screen::-webkit-scrollbar {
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

    function blockProtectedEvent(e) {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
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
            if (el.dataset.steveFsGuard !== '1') {
                el.dataset.steveFsGuard = '1';
                el.addEventListener('contextmenu', blockProtectedEvent, { capture: true });
                el.addEventListener('dragstart', blockProtectedEvent, { capture: true });
            }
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl) lockMediaTree(fsEl);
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

        document.addEventListener('contextmenu', blockProtectedEvent, { capture: true });
        ['copy', 'cut', 'dragstart', 'selectstart'].forEach((evtName) => {
            document.addEventListener(evtName, blockProtectedEvent, { capture: true });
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

        const onFullscreenChange = () => {
            lockMediaElements();
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (fsEl && fsEl.dataset.steveFsBound !== '1') {
                fsEl.dataset.steveFsBound = '1';
                fsEl.addEventListener('contextmenu', blockProtectedEvent, { capture: true });
                fsEl.addEventListener('dragstart', blockProtectedEvent, { capture: true });
            }
        };

        document.addEventListener('fullscreenchange', onFullscreenChange, { capture: true });
        document.addEventListener('webkitfullscreenchange', onFullscreenChange, { capture: true });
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

    window.SteveGuard = {
        active: true,
        lockElement: lockSingleElement,
        lockTree: lockMediaTree,
        refresh: lockMediaElements
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGuard, { once: true });
    } else {
        initGuard();
    }
})();
