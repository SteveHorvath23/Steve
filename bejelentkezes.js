import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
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
try {
  getAnalytics(app);
} catch (_) {}

const auth = getAuth(app);
const persistenceReady = setPersistence(auth, browserLocalPersistence).catch(() => {});

const MEMBER_PAGE_URL = "./tartalmak.bejegyzesek.html";
const SESSION_DURATION_MS = 60 * 60 * 1000;
const BYPASS_KEY = "steve_allow_home_browse_v1";

const sessionKey = (uid) => `steve_session_expires_${uid}`;
const agreementKey = (uid) => `steve_agreement_accepted_${uid}`;

const params = new URLSearchParams(window.location.search);
if (
  params.get("stay") === "1" ||
  params.get("home") === "1" ||
  document.referrer.includes("tartalmak.bejegyzesek.html") ||
  document.referrer.includes("bejegyzes.html")
) {
  try {
    sessionStorage.setItem(BYPASS_KEY, "1");
  } catch (_) {}
}

function shouldSkipAutoRedirect() {
  if (params.get("stay") === "1" || params.get("home") === "1") return true;
  try {
    return sessionStorage.getItem(BYPASS_KEY) === "1";
  } catch (_) {
    return false;
  }
}

function clearHomeBypass() {
  try {
    sessionStorage.removeItem(BYPASS_KEY);
  } catch (_) {}
}

const viewLanding = document.getElementById("viewLanding");
const viewAuth = document.getElementById("viewAuth");
const viewAgreement = document.getElementById("viewAgreement");
const authHeading = document.getElementById("authHeading");
const authForm = document.getElementById("authForm");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const continueBtn = document.getElementById("continueBtn");
const authStatus = document.getElementById("authStatus");

let mode = "login"; // "login" | "register"
let pendingCredentials = null;
let redirecting = false;

function showView(target) {
  [viewLanding, viewAuth, viewAgreement].forEach((v) => {
    if (!v) return;
    v.classList.toggle("active", v === target);
  });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function setStatus(msg = "") {
  if (authStatus) authStatus.textContent = msg;
}

function syncContinueButton() {
  if (!continueBtn) return;
  const emailOk = (emailInput?.value || "").trim().includes("@");
  const passOk = (passwordInput?.value || "").length >= 6;
  continueBtn.classList.toggle("ready", Boolean(emailOk && passOk));
}

function goToMemberZone() {
  if (shouldSkipAutoRedirect() || redirecting) return;
  redirecting = true;
  window.location.replace(MEMBER_PAGE_URL);
}

document.getElementById("goRegisterBtn")?.addEventListener("click", () => {
  mode = "register";
  pendingCredentials = null;
  if (authHeading) {
    authHeading.textContent = "Hozzon létre fiókot a steve.co.hu Beta programhoz";
  }
  setStatus("");
  showView(viewAuth);
  emailInput?.focus();
});

document.getElementById("goLoginBtn")?.addEventListener("click", () => {
  mode = "login";
  pendingCredentials = null;
  if (authHeading) {
    authHeading.textContent = "Jelentkezzen be a bétaszoftver-programhoz használt fiókjába";
  }
  setStatus("");
  showView(viewAuth);
  emailInput?.focus();
});

emailInput?.addEventListener("input", syncContinueButton);
passwordInput?.addEventListener("input", syncContinueButton);

authForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("");

  const email = (emailInput?.value || "").trim();
  const password = passwordInput?.value || "";

  if (!email || !email.includes("@")) {
    setStatus("Kérjük, érvényes e-mail-címet adjon meg.");
    return;
  }
  if (password.length < 6) {
    setStatus("A jelszónak legalább 6 karakter hosszúnak kell lennie.");
    return;
  }

  if (continueBtn) continueBtn.disabled = true;

  try {
    await persistenceReady;

    if (mode === "register") {
      pendingCredentials = { email, password };
      showView(viewAgreement);
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;
      localStorage.setItem(sessionKey(uid), String(Date.now() + SESSION_DURATION_MS));

      if (localStorage.getItem(agreementKey(uid)) === "1") {
        clearHomeBypass();
        goToMemberZone();
      } else {
        pendingCredentials = { email, password, existingUser: cred.user };
        showView(viewAgreement);
      }
    }
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
      setStatus("Hibás e-mail-cím vagy jelszó.");
    } else if (code === "auth/email-already-in-use") {
      setStatus("Ez az e-mail-cím már regisztrálva van. Próbáljon bejelentkezni.");
    } else {
      setStatus("Hiba történt a belépés során. Próbálja újra.");
    }
  } finally {
    if (continueBtn) continueBtn.disabled = false;
  }
});

document.querySelectorAll(".agree-trigger").forEach((btn) => {
  btn.addEventListener("click", async () => {
    setStatus("");
    try {
      await persistenceReady;
      let user = auth.currentUser;

      if (!user && pendingCredentials) {
        if (mode === "register") {
          const cred = await createUserWithEmailAndPassword(
            auth,
            pendingCredentials.email,
            pendingCredentials.password
          );
          user = cred.user;
        } else {
          const cred = await signInWithEmailAndPassword(
            auth,
            pendingCredentials.email,
            pendingCredentials.password
          );
          user = cred.user;
        }
      }

      if (!user) {
        showView(viewAuth);
        setStatus("Kérjük, jelentkezzen be újra a szerződés elfogadásához.");
        return;
      }

      localStorage.setItem(agreementKey(user.uid), "1");
      localStorage.setItem(sessionKey(user.uid), String(Date.now() + SESSION_DURATION_MS));
      clearHomeBypass();
      goToMemberZone();
    } catch (err) {
      showView(viewAuth);
      const code = err?.code || "";
      if (code === "auth/email-already-in-use") {
        setStatus("Ez az e-mail-cím már regisztrálva van.");
      } else {
        setStatus("Nem sikerült menteni a fiókot. Próbálja újra.");
      }
    }
  });
});

document.querySelectorAll(".decline-trigger").forEach((btn) => {
  btn.addEventListener("click", async () => {
    pendingCredentials = null;
    try {
      await persistenceReady;
      if (auth.currentUser) {
        const uid = auth.currentUser.uid;
        localStorage.removeItem(agreementKey(uid));
        localStorage.removeItem(sessionKey(uid));
        await signOut(auth);
      }
    } catch (_) {}
    clearHomeBypass();
    showView(viewLanding);
  });
});

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.SteveHeader?.setAuthUser?.("");
    window.SteveFooter?.sync?.();
    return;
  }

  window.SteveHeader?.setAuthUser?.(user.email || "");
  window.SteveFooter?.sync?.();

  const accepted = localStorage.getItem(agreementKey(user.uid)) === "1";
  const expiresAt = Number(localStorage.getItem(sessionKey(user.uid)) || 0);

  if (accepted && (!expiresAt || expiresAt <= Date.now())) {
    localStorage.setItem(sessionKey(user.uid), String(Date.now() + SESSION_DURATION_MS));
  }

  if (accepted && !shouldSkipAutoRedirect()) {
    goToMemberZone();
  }
});
