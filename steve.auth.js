import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBslJIGxsZrgLF4oR71wE9OFbGibw4B-88",
  authDomain: "steve-store.firebaseapp.com",
  projectId: "steve-store",
  storageBucket: "steve-store.firebasestorage.app",
  messagingSenderId: "90897381187",
  appId: "1:90897381187:web:a7d28e67370d966ffb21f6",
  measurementId: "G-EVWXGXBY9M"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const persistenceReady = setPersistence(auth, browserLocalPersistence).catch(() => {});

const HOME_URL = "./index.html?stay=1";
const LIST_URL = "./tartalmak.bejegyzesek.html";
const SESSION_DURATION_MS = 60 * 60 * 1000;

let isSigningOut = false;

function clearAuthStorage(uid = "") {
  try {
    sessionStorage.removeItem("steve_selected_post_v1");
    localStorage.removeItem("steve_selected_post_v1");
    localStorage.removeItem("steve_last_auth_email");
    if (uid) {
      localStorage.removeItem(`steve_session_expires_${uid}`);
      localStorage.removeItem(`steve_agreement_accepted_${uid}`);
    }
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith("steve_session_expires_") || k.startsWith("steve_agreement_accepted_")) {
        localStorage.removeItem(k);
      }
    });
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith("steve_session_") || k.startsWith("steve_auth_")) {
        sessionStorage.removeItem(k);
      }
    });
  } catch (_) {}
}

export async function steveLogin(email, password) {
  await persistenceReady;
  isSigningOut = false;
  const cleanEmail = String(email || "").trim();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, String(password || ""));
  const user = cred.user;
  try {
    localStorage.setItem("steve_last_auth_email", user.email || cleanEmail);
    localStorage.setItem(`steve_session_expires_${user.uid}`, String(Date.now() + SESSION_DURATION_MS));
    sessionStorage.setItem("steve_allow_home_browse_v1", "0");
  } catch (_) {}
  return user;
}

export async function steveLogout(redirectUrl = HOME_URL) {
  if (isSigningOut) return;
  isSigningOut = true;
  const uid = auth.currentUser?.uid || "";

  try {
    sessionStorage.setItem("steve_allow_home_browse_v1", "1");
  } catch (_) {}

  clearAuthStorage(uid);

  try {
    await persistenceReady;
    await signOut(auth);
  } catch (_) {}

  // IndexedDB Firebase auth kulcsok takarítása, ha beragadt a session
  try {
    if (indexedDB && typeof indexedDB.databases === "function") {
      const dbs = await indexedDB.databases();
      for (const db of dbs) {
        if (db?.name && db.name.toLowerCase().includes("firebase")) {
          indexedDB.deleteDatabase(db.name);
        }
      }
    }
  } catch (_) {}

  window.location.replace(redirectUrl);
}

window.SteveAuth = {
  auth,
  login: steveLogin,
  logout: steveLogout,
  clearStorage: clearAuthStorage,
  listUrl: LIST_URL,
  homeUrl: HOME_URL
};
window.SteveLogout = () => steveLogout(HOME_URL);

document.addEventListener(
  "click",
  (e) => {
    const target = e.target.closest("button, a, [role='button']");
    if (!target) return;
    const txt = (target.textContent || "").toLowerCase();
    const action = `${target.id || ""} ${target.dataset?.action || ""}`.toLowerCase();
    if (txt.includes("kijelentkez") || action.includes("logout") || action.includes("signout")) {
      e.preventDefault();
      e.stopPropagation();
      steveLogout(HOME_URL);
    }
  },
  true
);

window.addEventListener("steve:logout", () => {
  steveLogout(HOME_URL);
});

window.SteveHeader?.init?.({
  onLogout: () => steveLogout(HOME_URL)
});

onAuthStateChanged(auth, (user) => {
  if (isSigningOut) return;
  window.SteveHeader?.init?.({
    onLogout: () => steveLogout(HOME_URL)
  });
  window.SteveHeader?.setAuthUser?.(user?.email || "");
  window.SteveFooter?.sync?.();
});