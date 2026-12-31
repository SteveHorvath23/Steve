(function () {
    const VIDEO_ID = 'steveLockVideo';
    const CANVAS_CLASS = 'steve-lock-canvas-fallback';

    let rafId = null;
    let stream = null;
    let canvasEl = null;
    let canvasCtx = null;
    let activeOverlay = null;
    let activeVideo = null;
    let startPerfMs = 0;

    function resolveVideoElement(detail) {
        if (detail && detail.video && detail.video.tagName === 'VIDEO') {
            return detail.video;
        }
        const overlay = resolveOverlayElement(detail);
        if (overlay) {
            const inside = overlay.querySelector('#' + VIDEO_ID);
            if (inside) return inside;
        }
        return document.getElementById(VIDEO_ID);
    }

    function resolveOverlayElement(detail) {
        if (detail && detail.overlay) return detail.overlay;
        return document.getElementById('steveLockOverlay');
    }

    function syncCanvasSize(overlay, video) {
        const host = video || overlay;
        if (!canvasEl || !host) return;
        const rect = host.getBoundingClientRect ? host.getBoundingClientRect() : null;
        const w = Math.max(360, Math.round((rect && rect.width ? rect.width : window.innerWidth || 390) * 0.5));
        const h = Math.max(640, Math.round((rect && rect.height ? rect.height : window.innerHeight || 844) * 0.5));
        if (canvasEl.width !== w || canvasEl.height !== h) {
            canvasEl.width = w;
            canvasEl.height = h;
        }
    }

    function drawFrame(nowSec) {
        if (!canvasCtx || !canvasEl) return;
        const w = canvasEl.width;
        const h = canvasEl.height;
        const ctx = canvasCtx;

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#07070d';
        ctx.fillRect(0, 0, w, h);

        const orbs = [
            {
                x: w * (0.5 + 0.36 * Math.sin(nowSec * 0.52)),
                y: h * (0.28 + 0.22 * Math.cos(nowSec * 0.41)),
                r: Math.max(w, h) * 0.56,
                c: 'rgba(139, 92, 246, 0.62)'
            },
            {
                x: w * (0.5 + 0.42 * Math.cos(nowSec * 0.64 + 1.4)),
                y: h * (0.52 + 0.30 * Math.sin(nowSec * 0.49 + 0.8)),
                r: Math.max(w, h) * 0.50,
                c: 'rgba(236, 72, 153, 0.40)'
            },
            {
                x: w * (0.5 + 0.38 * Math.sin(nowSec * 0.46 + 2.7)),
                y: h * (0.78 + 0.20 * Math.cos(nowSec * 0.58 + 2.1)),
                r: Math.max(w, h) * 0.58,
                c: 'rgba(14, 165, 233, 0.52)'
            },
            {
                x: w * (0.5 + 0.30 * Math.cos(nowSec * 0.77 + 4.0)),
                y: h * (0.44 + 0.26 * Math.sin(nowSec * 0.69 + 3.2)),
                r: Math.max(w, h) * 0.42,
                c: 'rgba(251, 146, 60, 0.28)'
            }
        ];

        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < orbs.length; i++) {
            const o = orbs[i];
            const g = ctx.createRadialGradient(o.x, o.y, o.r * 0.04, o.x, o.y, o.r);
            g.addColorStop(0, o.c);
            g.addColorStop(1, 'rgba(7, 7, 13, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        }
    }

    function configureVideoAttributes(video) {
        if (!video) return;
        video.muted = true;
        video.defaultMuted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.setAttribute('muted', '');
        video.setAttribute('autoplay', '');
        video.setAttribute('loop', '');
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');
        video.style.setProperty('position', 'absolute', 'important');
        video.style.setProperty('inset', '0', 'important');
        video.style.setProperty('width', '100%', 'important');
        video.style.setProperty('height', '100%', 'important');
        video.style.setProperty('object-fit', 'cover', 'important');
        video.style.setProperty('filter', 'blur(28px) saturate(135%)', 'important');
        video.style.setProperty('transform', 'scale(1.08)', 'important');
    }

    function mount(detail) {
        activeOverlay = resolveOverlayElement(detail);
        activeVideo = resolveVideoElement(detail);
        if (!activeVideo) return;

        configureVideoAttributes(activeVideo);

        if (!canvasEl) {
            canvasEl = document.createElement('canvas');
            canvasCtx = canvasEl.getContext('2d', { alpha: false });
        }
        syncCanvasSize(activeOverlay, activeVideo);

        if (!stream && canvasEl && typeof canvasEl.captureStream === 'function') {
            try {
                stream = canvasEl.captureStream(30);
                activeVideo.srcObject = stream;
            } catch (_) {
                stream = null;
            }
        }
    }

    function start(detail) {
        mount(detail);
        if (!activeVideo) return;

        startPerfMs = typeof performance !== 'undefined' ? performance.now() : 0;

        const loop = (now) => {
            if (!document.getElementById('steveLockOverlay')) {
                stop(detail);
                return;
            }
            syncCanvasSize(activeOverlay, activeVideo);
            const t = (now - startPerfMs) / 1000;
            drawFrame(t);

            if (!stream && canvasCtx && activeOverlay) {
                canvasEl.className = CANVAS_CLASS;
                canvasEl.style.setProperty('position', 'absolute', 'important');
                canvasEl.style.setProperty('inset', '0', 'important');
                canvasEl.style.setProperty('width', '100%', 'important');
                canvasEl.style.setProperty('height', '100%', 'important');
                canvasEl.style.setProperty('object-fit', 'cover', 'important');
                canvasEl.style.setProperty('filter', 'blur(28px) saturate(135%)', 'important');
                canvasEl.style.setProperty('transform', 'scale(1.08)', 'important');
                const wrap = activeOverlay.querySelector('.steve-lock-video-wrap') || activeOverlay;
                if (canvasEl.parentNode !== wrap) {
                    wrap.appendChild(canvasEl);
                }
            }

            rafId = window.requestAnimationFrame(loop);
        };

        if (!rafId) {
            drawFrame(0);
            rafId = window.requestAnimationFrame(loop);
        }

        if (stream && activeVideo.paused) {
            const p = activeVideo.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        }
    }

    function stop(detail) {
        if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
        }
        const video = resolveVideoElement(detail) || activeVideo;
        if (video) {
            try {
                video.pause();
                video.srcObject = null;
                video.removeAttribute('src');
                video.load();
            } catch (_) {}
        }
        if (stream) {
            try {
                stream.getTracks().forEach((tr) => tr.stop());
            } catch (_) {}
            stream = null;
        }
    }

    function unmount(detail) {
        stop(detail);
        if (canvasEl && canvasEl.parentNode) {
            canvasEl.parentNode.removeChild(canvasEl);
        }
        activeOverlay = null;
        activeVideo = null;
    }

    const controller = { mount, start, play: start, stop, pause: stop, unmount };
    window.SteveLockVideo = controller;
    window.steveLockVideo = controller;

    window.addEventListener('steve:lock-video-start', (ev) => {
        start(ev && ev.detail ? ev.detail : null);
    });
    window.addEventListener('steve:lock-video-stop', (ev) => {
        unmount(ev && ev.detail ? ev.detail : null);
    });
    window.addEventListener('resize', () => {
        if (rafId) syncCanvasSize(activeOverlay, activeVideo);
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
            if (rafId) syncCanvasSize(activeOverlay, activeVideo);
        });
    }
})();