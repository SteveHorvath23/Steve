import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  deleteUser,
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

const CONTENTS_PAGE_URL = "./tartalmak.bejegyzesek.html";
const HOME_PAGE_URL = "./index.html";

const SESSION_DURATION_MS = 60 * 60 * 1000; // 1 óra
const WARNING_LEAD_MS = 60 * 1000;        // 1 perccel a lejárat előtt figyelmeztet

const viewLanding = document.getElementById("viewLanding");
const viewAuth = document.getElementById("viewAuth");
const viewAgreement = document.getElementById("viewAgreement");
const authHeading = document.getElementById("authHeading");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const continueBtn = document.getElementById("continueBtn");
const authForm = document.getElementById("authForm");
const authStatus = document.getElementById("authStatus");

let authMode = "login";
let pendingNewUser = null;
let isDecliningAgreement = false;
let sessionTimer = null;
let warningShown = false;

function sessionKey(uid) {
  return `steve_session_expires_${uid}`;
}

function agreementKey(uid) {
  return `steve_agreement_accepted_${uid}`;
}

function hasAcceptedAgreement(uid) {
  return localStorage.getItem(agreementKey(uid)) === "1";
}

function saveAgreementAcceptance(uid) {
  localStorage.setItem(agreementKey(uid), "1");
}

function clearUserLocalState(uid) {
  if (!uid) return;
  localStorage.removeItem(agreementKey(uid));
  localStorage.removeItem(sessionKey(uid));
}

function renewSession(uid) {
  if (!uid) return;
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  localStorage.setItem(sessionKey(uid), String(expiresAt));
  warningShown = false;
  removeSessionWarningModal();
}

function getSessionExpiresAt(uid) {
  const raw = Number(localStorage.getItem(sessionKey(uid)) || 0);
  return Number.isFinite(raw) ? raw : 0;
}

function removeSessionWarningModal() {
  document.getElementById("steveSessionModal")?.remove();
}

function showSessionWarningModal(uid) {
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
    renewSession(uid);
  });
}

function stopSessionWatcher() {
  if (sessionTimer) {
    clearInterval(sessionTimer);
    sessionTimer = null;
  }
  warningShown = false;
  removeSessionWarningModal();
}

function startSessionWatcher(user) {
  stopSessionWatcher();
  if (!user) return;

  const existingExpiry = getSessionExpiresAt(user.uid);
  if (!existingExpiry || existingExpiry <= Date.now()) {
    renewSession(user.uid);
  }

  sessionTimer = setInterval(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      stopSessionWatcher();
      return;
    }

    const expiresAt = getSessionExpiresAt(currentUser.uid);
    const remaining = expiresAt - Date.now();

    if (remaining <= 0) {
      stopSessionWatcher();
      clearUserLocalState(currentUser.uid);
      await signOut(auth);
      window.location.replace(HOME_PAGE_URL);
      return;
    }

    if (remaining <= WARNING_LEAD_MS && !warningShown) {
      warningShown = true;
      showSessionWarningModal(currentUser.uid);
    }
  }, 1000);
}

function syncHeaderNav(target) {
  const showBack = target === viewAuth || target === viewAgreement;
  window.SteveHeader?.setBackVisible(showBack);
}

function showView(target) {
  [viewLanding, viewAuth, viewAgreement].forEach((v) => v?.classList.remove("active"));
  target?.classList.add("active");
  syncHeaderNav(target);
  window.scrollTo(0, 0);
  window.SteveFooter?.sync?.();
}

function openAuth(mode) {
  authMode = mode;
  if (authStatus) authStatus.textContent = "";
  if (mode === "register") {
    if (authHeading) authHeading.textContent = "Regisztráljon a bétaszoftver-programhoz";
    if (passwordInput) passwordInput.autocomplete = "new-password";
    if (continueBtn) continueBtn.textContent = "Fiók létrehozása";
  } else {
    if (authHeading) authHeading.textContent = "Jelentkezzen be a bétaszoftver-programhoz használt fiókjába";
    if (passwordInput) passwordInput.autocomplete = "current-password";
    if (continueBtn) continueBtn.textContent = "Folytatás";
  }
  showView(viewAuth);
}

function updateReadyState() {
  const ok =
    Boolean(emailInput?.value.trim().includes("@")) &&
    Boolean(passwordInput && passwordInput.value.length >= 6);
  continueBtn?.classList.toggle("ready", ok);
}

function routeAuthenticatedUser(user) {
  if (!hasAcceptedAgreement(user.uid)) {
    pendingNewUser = user;
    showView(viewAgreement);
    return false;
  }
  renewSession(user.uid);
  startSessionWatcher(user);
  window.location.replace(CONTENTS_PAGE_URL);
  return true;
}

async function handleLogout() {
  const uid = auth.currentUser?.uid;
  stopSessionWatcher();
  await persistenceReady;
  clearUserLocalState(uid);
  await signOut(auth);
  pendingNewUser = null;
  window.SteveHeader?.setAuthUser("");
  showView(viewLanding);
}

window.SteveHeader?.init({
  onBack: () => showView(viewLanding),
  onLogout: handleLogout
});

syncHeaderNav(viewLanding);

onAuthStateChanged(auth, (user) => {
  window.SteveHeader?.setAuthUser(user && user.email ? user.email : "");
  if (!user || isDecliningAgreement) {
    stopSessionWatcher();
    return;
  }
  routeAuthenticatedUser(user);
});

document.getElementById("goRegisterBtn")?.addEventListener("click", () => openAuth("register"));
document.getElementById("goLoginBtn")?.addEventListener("click", () => openAuth("login"));

emailInput?.addEventListener("input", updateReadyState);
passwordInput?.addEventListener("input", updateReadyState);

authForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = emailInput ? emailInput.value.trim() : "";
  const password = passwordInput ? passwordInput.value : "";

  if (!email || password.length < 6) {
    if (authStatus) {
      authStatus.textContent = "Adjon meg érvényes e-mail-címet és legalább 6 karakteres jelszót.";
    }
    return;
  }

  if (authStatus) authStatus.textContent = "Feldolgozás...";
  try {
    await persistenceReady;
    if (authMode === "register") {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      pendingNewUser = cred.user;
      localStorage.removeItem(agreementKey(cred.user.uid));
      showView(viewAgreement);
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      routeAuthenticatedUser(cred.user);
    }
  } catch (err) {
    console.error(err);
    if (!authStatus) return;
    if (err.code === "auth/email-already-in-use") {
      authStatus.textContent = "Ez az e-mail-cím már regisztrálva van.";
    } else if (
      err.code === "auth/invalid-credential" ||
      err.code === "auth/wrong-password" ||
      err.code === "auth/user-not-found"
    ) {
      authStatus.textContent = "Hibás e-mail-cím vagy jelszó.";
    } else if (err.code === "auth/weak-password") {
      authStatus.textContent = "A jelszónak legalább 6 karakter hosszúnak kell lennie.";
    } else if (err.code === "auth/invalid-email") {
      authStatus.textContent = "Érvénytelen e-mail-cím formátum.";
    } else {
      authStatus.textContent = "Hiba történt: " + (err.message || "Próbálja újra.");
    }
  }
});

// Elfogadás gomb -> menti az elfogadást, elindítja az 1 órás munkamenetet, átvisz a tartalmak.js-re
document.querySelectorAll(".agree-trigger").forEach((btn) => {
  btn.addEventListener("click", () => {
    const user = auth.currentUser || pendingNewUser;
    if (!user) {
      window.location.replace(HOME_PAGE_URL);
      return;
    }
    saveAgreementAcceptance(user.uid);
    renewSession(user.uid);
    startSessionWatcher(user);
    pendingNewUser = null;
    window.location.replace(CONTENTS_PAGE_URL);
  });
});

// Elutasítás gomb -> törli a felhasználó fiókját és adatait, majd index.html-re visz
document.querySelectorAll(".decline-trigger").forEach((btn) => {
  btn.addEventListener("click", async () => {
    isDecliningAgreement = true;
    stopSessionWatcher();
    const user = auth.currentUser || pendingNewUser;
    try {
      if (user) {
        clearUserLocalState(user.uid);
        await deleteUser(user);
      }
    } catch (err) {
      console.error("Fiók törlési hiba:", err);
      try {
        await signOut(auth);
      } catch (_) {}
    } finally {
      pendingNewUser = null;
      isDecliningAgreement = false;
      window.SteveHeader?.setAuthUser("");
      if (emailInput) emailInput.value = "";
      if (passwordInput) passwordInput.value = "";
      updateReadyState();
      window.location.replace(HOME_PAGE_URL);
    }
  });
});
