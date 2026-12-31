import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signOut
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBslJIGxsZrgLF4oR71wE9OFbGibw4B-88",
  authDomain: "steve-store.firebaseapp.com",
  projectId: "steve-store",
  storageBucket: "steve-store.firebasestorage.app",
  messagingSenderId: "90897381187",
  appId: "1:90897381187:web:a7d28e67370d966ffb21f6",
  measurementId: "G-EVWXGXBY9M"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const persistenceReady = setPersistence(auth, browserLocalPersistence);

const HOME_PAGE_URL = "./index.html";
const SESSION_DURATION_MS = 60 * 60 * 1000;
const WARNING_LEAD_MS = 60 * 1000;

let watcherTimer = null;
let warningShown = false;

function sessionKey(uid) {
  return `steve_session_expires_${uid}`;
}

function agreementKey(uid) {
  return `steve_agreement_accepted_${uid}`;
}

function denyAccess() {
  if (watcherTimer) {
    clearInterval(watcherTimer);
    watcherTimer = null;
  }
  window.location.replace(HOME_PAGE_URL);
}

function removeWarningModal() {
  document.getElementById("steveSessionModal")?.remove();
}

function showWarningModal(uid) {
  if (document.getElementById("steveSessionModal")) return;

  const backdrop = document.createElement("div");
  backdrop.id = "steveSessionModal";
  backdrop.style.cssText = [
    "position:fixed",
    "inset:0",
    "z-index:2147483647",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "padding:20px",
    "background:rgba(7,7,13,0.78)",
    "backdrop-filter:blur(8px)"
  ].join(";");

  const box = document.createElement("div");
  box.style.cssText = [
    "width:100%",
    "max-width:380px",
    "padding:24px",
    "border-radius:18px",
    "background:#12121d",
    "color:#f5f5f7",
    "border:1px solid rgba(255,255,255,0.12)",
    "text-align:center",
    "font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text',sans-serif"
  ].join(";");

  box.innerHTML = `
    <h3 style="margin:0 0 10px;font-size:20px;">Figyelmeztetés</h3>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.45;color:#d4d4d8;">
      Biztonsági okok miatt hamarosan ki lesz jelentkeztetve az oldalról.
    </p>
    <button id="steveStayLoggedInBtn" type="button" style="
      width:100%;
      padding:12px 16px;
      border:0;
      border-radius:12px;
      background:#f5f5f7;
      color:#07070d;
      font-size:15px;
      font-weight:600;
      cursor:pointer;
    ">Maradj bejelentkezve</button>
  `;

  backdrop.appendChild(box);
  document.body.appendChild(backdrop);

  document.getElementById("steveStayLoggedInBtn")?.addEventListener("click", () => {
    localStorage.setItem(sessionKey(uid), String(Date.now() + SESSION_DURATION_MS));
    warningShown = false;
    removeWarningModal();
  });
}

function startGuardWatcher(user) {
  if (watcherTimer) clearInterval(watcherTimer);
  warningShown = false;

  watcherTimer = setInterval(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      denyAccess();
      return;
    }

    const expiresAt = Number(localStorage.getItem(sessionKey(currentUser.uid)) || 0);
    const remaining = expiresAt - Date.now();

    if (remaining <= 0) {
      localStorage.removeItem(sessionKey(currentUser.uid));
      await persistenceReady;
      await signOut(auth);
      denyAccess();
      return;
    }

    if (remaining <= WARNING_LEAD_MS && !warningShown) {
      warningShown = true;
      showWarningModal(currentUser.uid);
    }
  }, 1000);
}

// Alapból elrejtjük a védett tartalmat a hitelesítés lezárásáig
if (document.documentElement) {
  document.documentElement.style.visibility = "hidden";
}

onAuthStateChanged(auth, (user) => {
  if (!user || localStorage.getItem(agreementKey(user.uid)) !== "1") {
    denyAccess();
    return;
  }

  const expiresAt = Number(localStorage.getItem(sessionKey(user.uid)) || 0);
  if (!expiresAt || expiresAt <= Date.now()) {
    localStorage.setItem(sessionKey(user.uid), String(Date.now() + SESSION_DURATION_MS));
  }

  if (document.documentElement) {
    document.documentElement.style.visibility = "visible";
  }

  startGuardWatcher(user);
});
