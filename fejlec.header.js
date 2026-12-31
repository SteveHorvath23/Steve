(function () {
    const FAVICON_SVG =
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'>" +
        "<rect x='8' y='8' width='496' height='496' rx='112' ry='112' fill='#ffffff' stroke='#e5e5ea' stroke-width='12'/>" +
        "<path d='M187 183c-24-5-53 10-63 32-11 24 6 47 34 57 30 11 58 23 55 51-3 26-34 45-68 44-22-1-42-10-49-23-5-10-2-27 8-38' fill='none' stroke='#111111' stroke-width='20' stroke-linecap='round' stroke-linejoin='round'/>" +
        "<path d='M235 162l-8 197M204 242l66 7' fill='none' stroke='#111111' stroke-width='20' stroke-linecap='round'/>" +
        "<path d='M260 288c22 25 58 24 72 4 11-16-4-34-26-31-25 3-37 32-31 59 6 29 38 45 72 37 15-4 28-13 36-26' fill='none' stroke='#111111' stroke-width='19' stroke-linecap='round'/>" +
        "<path d='M364 252c10 39 22 76 34 103 14-29 29-66 40-104' fill='none' stroke='#111111' stroke-width='19' stroke-linecap='round' stroke-linejoin='round'/>" +
        "<path d='M448 295c24-2 37-19 29-33-8-13-33-8-41 13-9 23 0 54 27 65 25 10 56 12 84 14' fill='none' stroke='#111111' stroke-width='19' stroke-linecap='round'/>" +
        "</svg>";

    const SVG_DATA_URL = 'data:image/svg+xml;utf8,' + encodeURIComponent(FAVICON_SVG);
    const CACHE_BUSTER = 'v=steve-2026';

    function upsertLink(id, rel, href, sizes, type) {
        if (!document.head) return;
        let el = (id && document.getElementById(id)) || document.querySelector(`link[rel="${rel}"][data-steve-icon="1"]`);
        if (!el) {
            el = document.createElement('link');
            el.rel = rel;
            el.setAttribute('data-steve-icon', '1');
            document.head.appendChild(el);
        }
        if (id) el.id = id;
        if (sizes) el.setAttribute('sizes', sizes);
        if (type) el.setAttribute('type', type);
        el.href = href;
    }

    function renderPngDataUrl(size, done) {
        const img = new Image();
        img.decoding = 'async';
        img.onload = function () {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                if (!ctx) return done(SVG_DATA_URL);
                ctx.clearRect(0, 0, size, size);
                ctx.drawImage(img, 0, 0, size, size);
                done(canvas.toDataURL('image/png'));
            } catch (_) {
                done(SVG_DATA_URL);
            }
        };
        img.onerror = function () {
            done(SVG_DATA_URL);
        };
        img.src = SVG_DATA_URL;
    }

    function syncManifestIcon(png192, png512) {
        if (!document.head) return;
        let manifestLink = document.querySelector('link[rel="manifest"]');
        const manifestObj = {
            name: 'Steve - Official',
            short_name: 'Steve',
            start_url: './',
            display: 'standalone',
            background_color: '#f5f5f7',
            theme_color: '#f5f5f7',
            icons: [
                { src: png192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
                { src: png512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
            ]
        };
        try {
            const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
            const url = URL.createObjectURL(blob);
            if (!manifestLink) {
                manifestLink = document.createElement('link');
                manifestLink.rel = 'manifest';
                document.head.appendChild(manifestLink);
            }
            manifestLink.href = url;
        } catch (_) {}
    }

    function applyFavicon() {
        if (!document.head) return;

        // Azonnali fallback (SVG + ideiglenes apple link)
        upsertLink('dynamicFavicon', 'icon', SVG_DATA_URL, 'any', 'image/svg+xml');
        upsertLink('dynamicShortcutIcon', 'shortcut icon', SVG_DATA_URL, 'any', 'image/svg+xml');
        upsertLink('dynamicAppleIcon', 'apple-touch-icon', SVG_DATA_URL, '180x180', 'image/png');

        renderPngDataUrl(180, function (png180) {
            upsertLink('dynamicAppleIcon', 'apple-touch-icon', png180, '180x180', 'image/png');
            upsertLink('dynamicApplePrecomposed', 'apple-touch-icon-precomposed', png180, '180x180', 'image/png');
            upsertLink('dynamicPng180', 'icon', png180, '180x180', 'image/png');
            upsertLink('dynamicShortcutIcon', 'shortcut icon', png180, '180x180', 'image/png');

            renderPngDataUrl(512, function (png512) {
                renderPngDataUrl(192, function (png192) {
                    syncManifestIcon(png192, png512);
                });
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyFavicon, { once: true });
    } else {
        applyFavicon();
    }

    window.addEventListener('pageshow', applyFavicon, { passive: true });
    window.SteveFavicon = { apply: applyFavicon, cacheBuster: CACHE_BUSTER };
})();
