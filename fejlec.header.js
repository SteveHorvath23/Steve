(function () {
    const SITE_TITLE = 'Steve - Official';
    const HEADER_ID = 'steveHeader';
    const STYLE_ID = 'steveSharedHeaderStyles';
    const MODAL_ROOT_ID = 'steveProfileModalRoot';
    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const USERNAME_PREFIX = 'steve_username_v1_';
    const FAVICON_URL =
        'https://avatars.githubusercontent.com/u/99100310?s=400&u=3261094028fb7e801b7d3d77457d004376afb938&v=4';
    const ACCOUNT_ICON_URL =
        'https://appleseedcdn.apple.com/sp/assets/icons/icon-account-a8926e59fcb1875eca8281945685915b2759c9058eea15f4767dec42104d0889.svg';
    const SIGN_OUT_ICON_URL =
        'https://appleseedcdn.apple.com/sp/assets/icons/icon-sign-out-rect-ad70590c47aa82c65f5f3b88a467c2de53024462e5bee4c9457ba44c94d3f44c.svg';

    const FIREBASE_SDK_BASE = 'https://www.gstatic.com/firebasejs/11.6.1';
    const FIREBASE_CONFIG = {
        apiKey: 'AIzaSyBslJIGxsZrgLF4oR71wE9OFbGibw4B-88',
        authDomain: 'steve-store.firebaseapp.com',
        projectId: 'steve-store',
        storageBucket: 'steve-store.firebasestorage.app',
        messagingSenderId: '90897381187',
        appId: '1:90897381187:web:a7d28e67370d966ffb21f6',
        measurementId: 'G-EVWXGXBY9M'
    };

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
    let isSavingProfile = false;
    let isDeletingProfile = false;
    let firebaseReadyPromise = null;

    let lockedScrollY = 0;
    let bodyLockActive = false;
    let prevHtmlOverflow = '';
    let prevBodyOverflow = '';
    let prevBodyPosition = '';
    let prevBodyTop = '';
    let prevBodyWidth = '';
    let prevBodyTouchAction = '';

    function blockBackgroundTouchMove(e) {
        const modal = document.getElementById('steveDeleteProfileModal');
        if (!modal || !modal.classList.contains('open')) return;
        const card = modal.querySelector('.steve-username-card');
        if (card && card.contains(e.target)) {
            if (e.cancelable) e.preventDefault();
            return;
        }
        if (e.cancelable) e.preventDefault();
    }

    function blockBackgroundWheel(e) {
        const modal = document.getElementById('steveDeleteProfileModal');
        if (!modal || !modal.classList.contains('open')) return;
        if (e.cancelable) e.preventDefault();
    }

    function lockBackgroundForDeleteModal() {
        if (bodyLockActive || !document.body || !document.documentElement) return;
        bodyLockActive = true;
        lockedScrollY = window.scrollY || window.pageYOffset || 0;

        prevHtmlOverflow = document.documentElement.style.overflow;
        prevBodyOverflow = document.body.style.overflow;
        prevBodyPosition = document.body.style.position;
        prevBodyTop = document.body.style.top;
        prevBodyWidth = document.body.style.width;
        prevBodyTouchAction = document.body.style.touchAction;

        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
        document.body.style.position = 'fixed';
        document.body.style.top = `-${lockedScrollY}px`;
        document.body.style.width = '100%';
        document.body.style.touchAction = 'none';

        const header = document.getElementById(HEADER_ID);
        if (header) header.setAttribute('inert', '');

        Array.from(document.body.children).forEach((el) => {
            if (el.id !== MODAL_ROOT_ID && el.id !== HEADER_ID) {
                el.dataset.stevePrevInert = el.hasAttribute('inert') ? '1' : '0';
                el.setAttribute('inert', '');
            }
        });

        window.addEventListener('touchmove', blockBackgroundTouchMove, { passive: false, capture: true });
        window.addEventListener('wheel', blockBackgroundWheel, { passive: false, capture: true });
    }

    function unlockBackgroundForDeleteModal() {
        if (!bodyLockActive || !document.body || !document.documentElement) return;
        bodyLockActive = false;

        window.removeEventListener('touchmove', blockBackgroundTouchMove, { capture: true });
        window.removeEventListener('wheel', blockBackgroundWheel, { capture: true });

        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        document.body.style.position = prevBodyPosition;
        document.body.style.top = prevBodyTop;
        document.body.style.width = prevBodyWidth;
        document.body.style.touchAction = prevBodyTouchAction;

        const header = document.getElementById(HEADER_ID);
        if (header) header.removeAttribute('inert');

        Array.from(document.body.children).forEach((el) => {
            if (el.dataset.stevePrevInert !== undefined) {
                if (el.dataset.stevePrevInert === '0') el.removeAttribute('inert');
                delete el.dataset.stevePrevInert;
            }
        });

        window.scrollTo(0, lockedScrollY);
    }

    function getFirebaseServices() {
        if (firebaseReadyPromise) return firebaseReadyPromise;
        firebaseReadyPromise = (async () => {
            const [{ initializeApp, getApps, getApp }, authMod, firestoreMod] = await Promise.all([
                import(`${FIREBASE_SDK_BASE}/firebase-app.js`),
                import(`${FIREBASE_SDK_BASE}/firebase-auth.js`),
                import(`${FIREBASE_SDK_BASE}/firebase-firestore.js`)
            ]);
            const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
            const auth = authMod.getAuth(app);
            const db = firestoreMod.getFirestore(app);
            return { app, auth, authMod, db, firestoreMod };
        })().catch((err) => {
            console.warn('SteveHeader Firebase init hiba:', err);
            return null;
        });
        return firebaseReadyPromise;
    }

    function getAccountKeyId() {
        return (currentUserUid || currentUserEmail || '').toLowerCase().trim();
    }

    function getCachedUsername() {
        const id = getAccountKeyId();
        if (!id) return '';
        try {
            return (localStorage.getItem(`${USERNAME_PREFIX}${id}`) || '').trim();
        } catch (_) {
            return '';
        }
    }

    function setCachedUsername(name) {
        const id = getAccountKeyId();
        const clean = String(name || '').trim().slice(0, 40);
        if (!id) return;
        try {
            if (clean) localStorage.setItem(`${USERNAME_PREFIX}${id}`, clean);
            else localStorage.removeItem(`${USERNAME_PREFIX}${id}`);
        } catch (_) {}
    }

    function clearLocalAccountData() {
        const keysToRemove = [];
        const uidLower = (currentUserUid || '').toLowerCase().trim();
        const emailLower = (currentUserEmail || '').toLowerCase().trim();
        try {
            for (let i = 0; i < localStorage.length; i += 1) {
                const key = localStorage.key(i);
                if (!key) continue;
                const kLower = key.toLowerCase();
                if (
                    key.startsWith(USERNAME_PREFIX) ||
                    key.startsWith('steve_avatar_v1_') ||
                    key.startsWith('steve_session_expires_') ||
                    key.startsWith('steve_agreement_accepted_')
                ) {
                    if (
                        (!uidLower && !emailLower) ||
                        (uidLower && kLower.includes(uidLower)) ||
                        (emailLower && kLower.includes(emailLower))
                    ) {
                        keysToRemove.push(key);
                    }
                }
            }
            keysToRemove.forEach((k) => localStorage.removeItem(k));
            sessionStorage.setItem('steve_allow_home_browse_v1', '1');
        } catch (_) {}
    }

    async function loadUsernameFromFirebase(uid) {
        if (!uid) return;
        const fb = await getFirebaseServices();
        if (!fb) return;

        const authUser = fb.auth.currentUser;
        if (authUser && authUser.uid === uid && authUser.displayName && !currentDisplayName) {
            currentDisplayName = authUser.displayName.trim();
            setCachedUsername(currentDisplayName);
        }

        try {
            const { doc, getDoc } = fb.firestoreMod;
            const snap = await getDoc(doc(fb.db, 'users', uid));
            if (snap.exists()) {
                const data = snap.data() || {};
                if (typeof data.username === 'string' && data.username.trim()) {
                    currentDisplayName = data.username.trim();
                    setCachedUsername(currentDisplayName);
                }
            }
        } catch (err) {
            console.warn('Firestore felhasználónév betöltési hiba:', err);
        }

        syncProfileUI();
    }

    async function saveUsernameToFirebase(name) {
        const clean = String(name || '').trim().slice(0, 40);
        if (!clean) return false;

        currentDisplayName = clean;
        setCachedUsername(clean);
        syncProfileUI();

        const fb = await getFirebaseServices();
        if (!fb) return false;

        const user = fb.auth.currentUser;
        if (!user) return false;

        try {
            await fb.authMod.updateProfile(user, { displayName: clean });
        } catch (err) {
            console.warn('Firebase Auth displayName mentési hiba:', err);
        }

        try {
            const { doc, setDoc, serverTimestamp } = fb.firestoreMod;
            await setDoc(
                doc(fb.db, 'users', user.uid),
                {
                    uid: user.uid,
                    email: user.email || currentUserEmail || '',
                    username: clean,
                    updatedAt: serverTimestamp()
                },
                { merge: true }
            );
            return true;
        } catch (err) {
            console.warn('Firestore felhasználónév mentési hiba:', err);
            alert('Nem sikerült elmenteni a felhasználónevet a Firestore-ba. Ellenőrizd a szabályokat és a bejelentkezést.');
            return false;
        }
    }

    async function deleteProfileAndAllData() {
        const fb = await getFirebaseServices();
        const user = fb?.auth?.currentUser || null;
        const uid = user?.uid || currentUserUid;

        if (fb && uid) {
            try {
                const { doc, deleteDoc } = fb.firestoreMod;
                await deleteDoc(doc(fb.db, 'users', uid));
            } catch (err) {
                console.warn('Firestore profil törlési hiba:', err);
            }
        }

        if (fb && user) {
            try {
                await fb.authMod.deleteUser(user);
            } catch (err) {
                if (err && err.code === 'auth/requires-recent-login') {
                    clearLocalAccountData();
                    unlockBackgroundForDeleteModal();
                    alert('Biztonsági okból a fiók végleges törléséhez jelentkezz be újra, majd próbáld meg még egyszer.');
                    try { await fb.authMod.signOut(fb.auth); } catch (_) {}
                    window.location.replace('./index.html?stay=1');
                    return;
                }
                console.warn('Firebase Auth fiók törlési hiba:', err);
                unlockBackgroundForDeleteModal();
                alert('A profiladatok törlődtek, de a fiók törléséhez ellenőrizd a bejelentkezést.');
            }
        }

        clearLocalAccountData();
        unlockBackgroundForDeleteModal();
        currentUserEmail = '';
        currentUserUid = '';
        currentDisplayName = '';
        window.dispatchEvent(new Event('steve:profile-deleted'));
        window.location.replace('./index.html?stay=1');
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
        img.onload = function () { done(img); };
        img.onerror = function () { done(null); };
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
            header.steve-header, header.steve-header *, header.steve-header *::before, header.steve-header *::after { box-sizing: border-box; }
            header.steve-header {
                position: fixed; top: calc(12px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
                width: min(980px, calc(100% - 24px)); height: 54px; padding: 0 12px 0 22px; border-radius: 999px;
                background: rgba(255, 255, 255, 0.88); backdrop-filter: blur(28px) saturate(200%); -webkit-backdrop-filter: blur(28px) saturate(200%);
                border: 1px solid rgba(0, 0, 0, 0.08); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.07), 0 0 0 0.5px rgba(0, 0, 0, 0.04);
                display: flex; align-items: center; justify-content: space-between; gap: 10px; z-index: 1000;
            }
            body.theme-dark header.steve-header {
                background: rgba(28, 28, 32, 0.88); border-color: rgba(255, 255, 255, 0.14);
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42), 0 0 0 0.5px rgba(255, 255, 255, 0.06);
            }
            .header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
            .logo { text-decoration: none; color: #1d1d1f; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
            body.theme-dark .logo { color: #f5f5f7; }
            .logo.is-hidden { display: none; }
            .logo-handwriting { font-family: 'Caveat', cursive; font-size: 34px; font-weight: 600; transform: rotate(-2.5deg) translateY(1px); line-height: 1; display: inline-block; }
            .header-back-btn {
                display: none; align-items: center; gap: 7px; height: 38px; padding: 0 16px; border-radius: 999px;
                background: rgba(0, 0, 0, 0.04); border: 1px solid rgba(0, 0, 0, 0.10); color: #0071e3;
                font-size: 15px; font-weight: 600; cursor: pointer; white-space: nowrap;
            }
            body.theme-dark .header-back-btn { background: rgba(255, 255, 255, 0.06); border-color: rgba(255, 255, 255, 0.14); color: #2997ff; }
            .header-back-btn.is-visible { display: inline-flex; }
            .header-right { position: relative; display: flex; align-items: center; gap: 8px; margin-left: auto; min-width: 0; }
            .theme-segmented { display: inline-flex; padding: 2px; border-radius: 999px; border: 1.5px solid #0071e3; background: rgba(255, 255, 255, 0.92); flex-shrink: 0; }
            body.theme-dark .theme-segmented { border-color: #2997ff; background: rgba(22, 22, 26, 0.95); }
            .theme-seg-btn { border: none; background: transparent; color: #0071e3; font-size: 12px; font-weight: 600; padding: 5px 11px; border-radius: 999px; cursor: pointer; }
            body.theme-dark .theme-seg-btn { color: #2997ff; }
            .theme-seg-btn.active { background: #0071e3; color: #ffffff; }
            body.theme-dark .theme-seg-btn.active { background: #2997ff; color: #ffffff; }
            .account-popover-wrap { display: none; position: relative; align-items: center; }
            .account-popover-wrap[data-auth-visible="1"] { display: inline-flex; }
            .header-icon-btn {
                width: 36px; height: 36px; border-radius: 999px; border: 1px solid rgba(0, 0, 0, 0.12); background: #ffffff;
                display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; overflow: hidden; flex-shrink: 0;
            }
            body.theme-dark .header-icon-btn { border-color: rgba(255, 255, 255, 0.18); background: #242429; }
            .header-icon-btn img { width: 100%; height: 100%; object-fit: cover; border-radius: 999px; display: block; pointer-events: none; }
            body.theme-dark .header-icon-btn img.is-default-icon { filter: invert(1) brightness(0.95); }
            .account-email-popover {
                position: absolute; top: calc(100% + 10px); right: 0; min-width: 248px; max-width: calc(100vw - 32px);
                padding: 10px; border-radius: 18px; background: #ffffff; border: 1px solid rgba(0, 0, 0, 0.12);
                box-shadow: 0 14px 32px rgba(0, 0, 0, 0.18); display: flex; flex-direction: column; gap: 6px; z-index: 1200;
            }
            body.theme-dark .account-email-popover { background: #1a1a20; border-color: rgba(255, 255, 255, 0.14); box-shadow: 0 14px 32px rgba(0, 0, 0, 0.52); }
            .account-email-popover[hidden] { display: none; }
            .account-identity-box { padding: 4px 8px 10px; border-bottom: 1px solid rgba(0, 0, 0, 0.08); display: flex; flex-direction: column; gap: 2px; min-width: 0; }
            body.theme-dark .account-identity-box { border-bottom-color: rgba(255, 255, 255, 0.12); }
            .account-username-text { font-size: 15.5px; font-weight: 700; letter-spacing: -0.015em; color: #1d1d1f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            body.theme-dark .account-username-text { color: #f5f5f7; }
            .account-email-text { font-size: 12px; font-weight: 400; color: #6e6e73; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            body.theme-dark .account-email-text { color: #a1a1a6; }
            .popover-action-btn { width: 100%; border: none; background: transparent; color: #1d1d1f; font-size: 13.5px; font-weight: 600; padding: 8px 10px; border-radius: 10px; cursor: pointer; display: inline-flex; align-items: center; justify-content: space-between; gap: 10px; }
            body.theme-dark .popover-action-btn { color: #f5f5f7; }
            .popover-action-btn:hover { background: rgba(0, 113, 227, 0.08); color: #0071e3; }
            body.theme-dark .popover-action-btn:hover { background: rgba(41, 151, 255, 0.14); color: #2997ff; }
            .popover-delete-btn,
            body.theme-dark .popover-delete-btn,
            #deleteProfileBtn,
            body.theme-dark #deleteProfileBtn {
                width: 100%; border: none; background: transparent; color: #1d1d1f; font-size: 13.5px; font-weight: 600;
                padding: 8px 10px; border-radius: 10px; cursor: pointer; display: inline-flex; align-items: center; justify-content: space-between; gap: 10px;
            }
            body.theme-dark .popover-delete-btn,
            body.theme-dark #deleteProfileBtn { color: #f5f5f7; }
            .popover-delete-btn:hover, #deleteProfileBtn:hover { background: rgba(0, 113, 227, 0.08); color: #0071e3; }
            body.theme-dark .popover-delete-btn:hover, body.theme-dark #deleteProfileBtn:hover { background: rgba(41, 151, 255, 0.14); color: #2997ff; }
            .popover-logout-btn { width: 100%; border: none; background: transparent; color: #d92d20; font-size: 13.5px; font-weight: 600; padding: 8px 10px; border-radius: 10px; cursor: pointer; display: inline-flex; align-items: center; justify-content: space-between; gap: 10px; }
            .popover-logout-btn:hover { background: rgba(217, 45, 32, 0.08); }
            .popover-logout-btn img { width: 17px; height: 17px; object-fit: contain; filter: brightness(0) saturate(100%) invert(24%) sepia(87%) saturate(3825%) hue-rotate(353deg) brightness(91%) contrast(96%); }
            body.theme-dark .popover-logout-btn img { filter: brightness(0) saturate(100%) invert(42%) sepia(98%) saturate(2675%) hue-rotate(338deg) brightness(102%) contrast(103%); }

            .steve-username-backdrop { position: fixed; inset: 0; z-index: 5000; display: none; align-items: center; justify-content: center; padding: 20px; background: rgba(0, 0, 0, 0.65); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
            .steve-username-backdrop.open { display: flex; }
            .steve-username-backdrop.locked { pointer-events: auto; touch-action: none; overscroll-behavior: none; }
            .steve-username-card {
                width: min(320px, calc(100vw - 40px)); border-radius: 24px; padding: 24px 20px 20px;
                background: rgba(255, 255, 255, 0.96); color: #1d1d1f; border: 1px solid rgba(0, 0, 0, 0.12);
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35); text-align: center; pointer-events: auto;
            }
            body.theme-dark .steve-username-card {
                background: rgba(28, 28, 34, 0.96); color: #f5f5f7; border-color: rgba(255, 255, 255, 0.14);
            }
            .steve-username-title { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 10px; }
            .steve-username-desc { font-size: 15.5px; opacity: 0.86; margin-bottom: 20px; line-height: 1.48; }
            .steve-username-input {
                width: 100%; padding: 12px 14px; border-radius: 13px; border: 1px solid rgba(128, 128, 128, 0.35);
                background: rgba(128, 128, 128, 0.12); color: inherit; font: inherit; font-size: 16px; margin-bottom: 16px; outline: none; text-align: left;
            }
            .steve-username-actions { display: flex; justify-content: center; align-items: center; gap: 10px; flex-wrap: wrap; }
            .steve-username-btn {
                min-width: 112px; border: none; border-radius: 13px; padding: 11px 16px; font: inherit; font-size: 15px; font-weight: 600; cursor: pointer;
            }
            .steve-username-btn:disabled { opacity: 0.6; cursor: not-allowed; }
            .steve-username-btn.cancel { background: rgba(128, 128, 128, 0.22); color: #1d1d1f; }
            body.theme-dark .steve-username-btn.cancel { background: rgba(255, 255, 255, 0.16); color: #f5f5f7; }
            .steve-username-btn.save { background: #0071e3; color: #ffffff; }
            body.theme-dark .steve-username-btn.save { background: #2997ff; }
            .steve-username-btn.danger { background: #d92d20; color: #ffffff; }
            body.theme-dark .steve-username-btn.danger { background: #e03125; color: #ffffff; }

            @media (max-width: 480px) {
                .steve-username-card { width: min(304px, calc(100vw - 44px)); padding: 22px 18px 18px; border-radius: 22px; }
                .steve-username-title { font-size: 19px; }
                .steve-username-desc { font-size: 15px; }
                .steve-username-btn { flex: 1 1 0; min-width: 0; padding: 11px 12px; font-size: 14.5px; }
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

    function ensureProfileModals() {
        if (!document.body || document.getElementById(MODAL_ROOT_ID)) return;
        const root = document.createElement('div');
        root.id = MODAL_ROOT_ID;
        root.innerHTML = `
            <div class="steve-username-backdrop" id="steveUsernameModal" role="dialog" aria-modal="true" aria-labelledby="steveUsernameModalTitle">
                <div class="steve-username-card">
                    <div class="steve-username-title" id="steveUsernameModalTitle">Felhasználónév megadása</div>
                    <div class="steve-username-desc">Add meg a felhasználónevedet, amely a Firestore-fiókodhoz mentve jelenik meg.</div>
                    <input type="text" class="steve-username-input" id="steveUsernameInput" maxlength="40" placeholder="Pl. Steve" autocomplete="nickname" />
                    <div class="steve-username-actions">
                        <button type="button" class="steve-username-btn cancel" id="steveUsernameCancelBtn">Mégsem</button>
                        <button type="button" class="steve-username-btn save" id="steveUsernameSaveBtn">Mentés</button>
                    </div>
                </div>
            </div>
            <div class="steve-username-backdrop locked" id="steveDeleteProfileModal" role="dialog" aria-modal="true" aria-labelledby="steveDeleteProfileTitle">
                <div class="steve-username-card">
                    <div class="steve-username-title" id="steveDeleteProfileTitle">Profil törlése</div>
                    <div class="steve-username-desc">Biztosan törölni szeretnéd a profilt? Ez a művelet véglegesen törli a regisztrált fiókot és a hozzá tartozó összes adatot.</div>
                    <div class="steve-username-actions">
                        <button type="button" class="steve-username-btn cancel" id="steveDeleteProfileCancelBtn">Mégsem</button>
                        <button type="button" class="steve-username-btn danger" id="steveDeleteProfileConfirmBtn">Törlés</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(root);

        const modal = document.getElementById('steveUsernameModal');
        const input = document.getElementById('steveUsernameInput');
        const cancelBtn = document.getElementById('steveUsernameCancelBtn');
        const saveBtn = document.getElementById('steveUsernameSaveBtn');

        function closeNameModal() { modal.classList.remove('open'); }

        async function saveName() {
            if (isSavingProfile) return;
            const val = (input.value || '').trim();
            if (!val) { input.focus(); return; }
            isSavingProfile = true;
            saveBtn.disabled = true;
            saveBtn.textContent = 'Mentés...';
            try {
                await saveUsernameToFirebase(val);
                closeNameModal();
            } finally {
                isSavingProfile = false;
                saveBtn.disabled = false;
                saveBtn.textContent = 'Mentés';
            }
        }

        cancelBtn.addEventListener('click', closeNameModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeNameModal(); });
        saveBtn.addEventListener('click', saveName);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') saveName();
            if (e.key === 'Escape') closeNameModal();
        });

        const deleteModal = document.getElementById('steveDeleteProfileModal');
        const deleteCancelBtn = document.getElementById('steveDeleteProfileCancelBtn');
        const deleteConfirmBtn = document.getElementById('steveDeleteProfileConfirmBtn');

        function closeDeleteModal() {
            if (isDeletingProfile) return;
            deleteModal.classList.remove('open');
            unlockBackgroundForDeleteModal();
        }

        deleteCancelBtn.addEventListener('click', closeDeleteModal);
        deleteModal.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
        });
        deleteConfirmBtn.addEventListener('click', async () => {
            if (isDeletingProfile) return;
            isDeletingProfile = true;
            deleteCancelBtn.disabled = true;
            deleteConfirmBtn.disabled = true;
            deleteConfirmBtn.textContent = 'Törlés...';
            try {
                await deleteProfileAndAllData();
            } finally {
                isDeletingProfile = false;
                deleteCancelBtn.disabled = false;
                deleteConfirmBtn.disabled = false;
                deleteConfirmBtn.textContent = 'Törlés';
            }
        });
    }

    function openUsernameModal(required) {
        ensureProfileModals();
        const modal = document.getElementById('steveUsernameModal');
        const input = document.getElementById('steveUsernameInput');
        const cancelBtn = document.getElementById('steveUsernameCancelBtn');
        if (!modal || !input) return;
        input.value = getCachedUsername() || currentDisplayName || '';
        if (cancelBtn) cancelBtn.style.display = required ? 'none' : '';
        modal.classList.add('open');
        setTimeout(() => input.focus(), 40);
    }

    function openDeleteProfileModal() {
        ensureProfileModals();
        const modal = document.getElementById('steveDeleteProfileModal');
        if (!modal) return;
        lockBackgroundForDeleteModal();
        modal.classList.add('open');
    }

    function syncProfileUI() {
        const username =
            getCachedUsername() ||
            currentDisplayName ||
            (currentUserEmail ? currentUserEmail.split('@')[0] : '');

        const popoverBtn = document.getElementById('accountPopoverBtn');
        if (popoverBtn) {
            popoverBtn.innerHTML = `<img src="${ACCOUNT_ICON_URL}" alt="" class="is-default-icon" />`;
        }

        const usernameEl = document.getElementById('accountUsernameText');
        const emailEl = document.getElementById('accountEmailText');
        if (usernameEl) usernameEl.textContent = username;
        if (emailEl) emailEl.textContent = currentUserEmail;
    }

    function applyThemeMode(mode) {
        const normalized = mode === 'light' || mode === 'dark' ? mode : 'auto';
        try { localStorage.setItem(THEME_STORAGE_KEY, normalized); } catch (_) {}
        const isDark = normalized === 'dark' || (normalized === 'auto' && systemDarkQuery.matches);
        if (document.body) document.body.classList.toggle('theme-dark', isDark);
        document.querySelectorAll('#headerThemeSegmented .theme-seg-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.theme === normalized);
        });
        applyThemeColorMeta(isDark);
        applyBrandAndFavicon(false, normalized);
        window.dispatchEvent(new CustomEvent('steve:themechange', { detail: { mode: normalized, isDark } }));
    }

    function triggerLogout() {
        const popover = document.getElementById('accountEmailPopover');
        const popoverBtn = document.getElementById('accountPopoverBtn');
        if (popover) popover.hidden = true;
        if (popoverBtn) popoverBtn.setAttribute('aria-expanded', 'false');

        if (typeof onLogoutCallback === 'function') { onLogoutCallback(); return; }
        if (typeof window.SteveLogout === 'function') { window.SteveLogout(); return; }
        window.dispatchEvent(new Event('steve:logout'));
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
                    <button type="button" class="header-back-btn" id="headerBackBtn" aria-label="Vissza"><span aria-hidden="true">&larr;</span><span>Vissza</span></button>
                    <a href="/index.html" class="logo" id="headerLogo" aria-label="Steve főoldal"><span class="logo-handwriting">Steve</span></a>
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
                            <button type="button" class="popover-action-btn" id="editUsernameBtn"><span>Felhasználónév módosítása</span></button>
                            <button type="button" class="popover-delete-btn" id="deleteProfileBtn"><span>Profil törlése</span></button>
                            <button type="button" class="popover-logout-btn" id="popoverLogoutBtn"><span>Kijelentkezés</span><img src="${SIGN_OUT_ICON_URL}" alt="" /></button>
                        </div>
                    </div>
                </div>
            `.trim();
            document.body.insertBefore(header, document.body.firstChild);
        }

        if (!boundEvents) {
            boundEvents = true;
            const backBtn = document.getElementById('headerBackBtn');
            backBtn?.addEventListener('click', () => {
                if (typeof onBackCallback === 'function') onBackCallback();
                else if (window.history.length > 1) window.history.back();
            });
            document.querySelectorAll('#headerThemeSegmented .theme-seg-btn').forEach((btn) => {
                btn.addEventListener('click', () => applyThemeMode(btn.dataset.theme));
            });
            systemDarkQuery.addEventListener('change', () => {
                if (getSavedThemeMode() === 'auto') applyThemeMode('auto');
            });
            const popoverBtn = document.getElementById('accountPopoverBtn');
            const popover = document.getElementById('accountEmailPopover');
            popoverBtn?.addEventListener('click', (e) => {
                e.stopPropagation();
                const willOpen = popover.hidden;
                popover.hidden = !willOpen;
                popoverBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            });
            document.addEventListener('click', (e) => {
                if (popover && !popover.hidden && !e.target.closest('#accountPopoverWrap')) {
                    popover.hidden = true;
                    popoverBtn?.setAttribute('aria-expanded', 'false');
                }
            });
            document.getElementById('editUsernameBtn')?.addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation();
                if (popover) popover.hidden = true;
                openUsernameModal(false);
            });
            document.getElementById('deleteProfileBtn')?.addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation();
                if (popover) popover.hidden = true;
                popoverBtn?.setAttribute('aria-expanded', 'false');
                openDeleteProfileModal();
            });
            document.getElementById('popoverLogoutBtn')?.addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation();
                triggerLogout();
            });
        }

        applyThemeMode(getSavedThemeMode());
        syncProfileUI();
        return header;
    }

    function setBackVisible(visible) {
        ensureHeaderElement();
        document.getElementById('headerBackBtn')?.classList.toggle('is-visible', Boolean(visible));
        document.getElementById('headerLogo')?.classList.toggle('is-hidden', Boolean(visible));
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
        } else {
            currentUserEmail = String(userOrEmail || '');
            currentUserUid = '';
            currentDisplayName = '';
        }

        if (currentUserEmail) {
            if (themeSeg) themeSeg.hidden = true;
            if (wrap) wrap.dataset.authVisible = '1';
            syncProfileUI();

            if (currentUserUid) {
                loadUsernameFromFirebase(currentUserUid).then(() => {
                    if (!getCachedUsername() && !currentDisplayName) {
                        setTimeout(() => openUsernameModal(true), 250);
                    }
                });
            } else if (!getCachedUsername()) {
                setTimeout(() => openUsernameModal(true), 250);
            }
        } else {
            currentUserUid = '';
            currentDisplayName = '';
            if (themeSeg) themeSeg.hidden = false;
            if (popover) popover.hidden = true;
            popoverBtn?.setAttribute('aria-expanded', 'false');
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
        openDeleteProfileModal,
        applyThemeMode,
        getThemeMode: getSavedThemeMode
    };
    window.SteveFavicon = { apply: () => applyBrandAndFavicon(true) };
})();