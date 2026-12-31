(function () {
    const OVERLAY_ID = 'steveLockOverlay';
    const VIDEO_ID = 'steveLockVideo';
    const CANVAS_CLASS = 'steve-lock-canvas-fallback';

    let videoRafId = null;
    let videoStream = null;
    let canvasEl = null;
    let canvasCtx = null;
    let activeOverlay = null;
    let activeVideo = null;
    let startTimeMs = 0;

    function resolveOverlay(detail) {
        if (detail && detail.overlay) return detail.overlay;
        return document.getElementById(OVERLAY_ID);
    }

    function resolveVideo(detail, overlay) {
        if (detail && detail.video && detail.video.tagName === 'VIDEO') {
            return detail.video;
        }
        if (overlay) {
            const inside = overlay.querySelector('#' + VIDEO_ID);
            if (inside) return inside;
        }
        return document.getElementById(VIDEO_ID);
    }

    function syncCanvasBounds(overlay, video) {
        if (!canvasEl) return;
        const target = video || overlay;
        const rect = target && target.getBoundingClientRect ? target.getBoundingClientRect() : null;
        const width = Math.max(window.innerWidth || 0, rect ? Math.round(rect.width) : 0);
        const totalHeight = Math.max(window.innerHeight || 0, rect ? Math.round(rect.height) : 0);
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const cw = Math.max(360, Math.round((width + 24) * dpr * 0.5));
        const ch = Math.max(640, Math.round(totalHeight * dpr * 0.5));
        if (canvasEl.width !== cw || canvasEl.height !== ch) {
            canvasEl.width = cw;
            canvasEl.height = ch;
        }
    }

    function drawLightShowFrame(nowSec) {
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

    function applyVideoStyles(video) {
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
        video.style.setProperty('display', 'block', 'important');
        video.style.setProperty('filter', 'blur(28px) saturate(135%)', 'important');
        video.style.setProperty('transform', 'scale(1.08)', 'important');
    }

    function startLockVideo(detail) {
        const root = resolveOverlay(detail);
        const video = resolveVideo(detail, root);
        if (!root || !video) return;

        activeOverlay = root;
        activeVideo = video;
        applyVideoStyles(video);

        if (!canvasEl) {
            canvasEl = document.createElement('canvas');
            canvasCtx = canvasEl.getContext('2d', { alpha: false });
        }
        syncCanvasBounds(root, video);

        if (!videoStream && canvasEl && typeof canvasEl.captureStream === 'function') {
            try {
                videoStream = canvasEl.captureStream(30);
                video.srcObject = videoStream;
            } catch (_) {
                videoStream = null;
            }
        }

        startTimeMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const renderLoop = (now) => {
            if (!document.getElementById(OVERLAY_ID)) {
                stopLockVideo(detail);
                return;
            }
            syncCanvasBounds(activeOverlay, activeVideo);
            const t = (now - startTimeMs) / 1000;
            drawLightShowFrame(t);

            if (!videoStream && canvasCtx && activeOverlay) {
                // Fallback ha nincs captureStream: a vásznat közvetlenül a videó mögött tartjuk
                canvasEl.className = CANVAS_CLASS;
                canvasEl.style.setProperty('position', 'absolute', 'important');
                canvasEl.style.setProperty('inset', '0', 'important');
                canvasEl.style.setProperty('width', '100%', 'important');
                canvasEl.style.setProperty('height', '100%', 'important');
                canvasEl.style.setProperty('object-fit', 'cover', 'important');
                canvasEl.style.setProperty('display', 'block', 'important');
                canvasEl.style.setProperty('filter', 'blur(28px) saturate(135%)', 'important');
                canvasEl.style.setProperty('transform', 'scale(1.08)', 'important');
                const wrap = activeOverlay.querySelector('.steve-lock-video-wrap') || activeOverlay;
                if (canvasEl.parentNode !== wrap) {
                    wrap.appendChild(canvasEl);
                }
            }

            videoRafId = window.requestAnimationFrame(renderLoop);
        };

        if (!videoRafId) {
            drawLightShowFrame(0);
            videoRafId = window.requestAnimationFrame(renderLoop);
        }

        if (videoStream && video.paused) {
            const p = video.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        }
    }

    function stopLockVideo(detail) {
        if (videoRafId) {
            window.cancelAnimationFrame(videoRafId);
            videoRafId = null;
        }
        const video = resolveVideo(detail, activeOverlay) || activeVideo;
        if (video) {
            try {
                video.pause();
                video.srcObject = null;
                video.removeAttribute('src');
                video.load();
            } catch (_) {}
        }
        if (videoStream) {
            try {
                videoStream.getTracks().forEach((tr) => tr.stop());
            } catch (_) {}
            videoStream = null;
        }
        if (canvasEl && canvasEl.parentNode) {
            canvasEl.parentNode.removeChild(canvasEl);
        }
        activeOverlay = null;
        activeVideo = null;
    }

    const controller = {
        mount: startLockVideo,
        start: startLockVideo,
        play: startLockVideo,
        stop: stopLockVideo,
        pause: stopLockVideo,
        unmount: stopLockVideo
    };

    window.SteveLockVideo = controller;
    window.steveLockVideo = controller;

    window.addEventListener('steve:lock-video-start', (ev) => {
        startLockVideo(ev && ev.detail ? ev.detail : null);
    });
    window.addEventListener('steve:lock-video-stop', (ev) => {
        stopLockVideo(ev && ev.detail ? ev.detail : null);
    });
    window.addEventListener('resize', () => {
        if (videoRafId) syncCanvasBounds(activeOverlay, activeVideo);
    });
    window.addEventListener('orientationchange', () => {
        if (videoRafId) syncCanvasBounds(activeOverlay, activeVideo);
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
            if (videoRafId) syncCanvasBounds(activeOverlay, activeVideo);
        });
        window.visualViewport.addEventListener('scroll', () => {
            if (videoRafId) syncCanvasBounds(activeOverlay, activeVideo);
        });
    }
})();