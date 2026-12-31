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

const MEMBER_HUB_URL = "./member-hub.html";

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

function needsFirstAgreement(uid) {
  return localStorage.getItem(`needsFirstAgreement_${uid}`) === "1";
}

function hasAcceptedAgreement(uid) {
  return localStorage.getItem(`agreementAccepted_${uid}`) === "1";
}

function markAgreementPending(uid) {
  localStorage.setItem(`needsFirstAgreement_${uid}`, "1");
  localStorage.removeItem(`agreementAccepted_${uid}`);
}

function markAgreementAccepted(uid) {
  localStorage.setItem(`agreementAccepted_${uid}`, "1");
  localStorage.removeItem(`needsFirstAgreement_${uid}`);
}

function clearAgreementFlags(uid) {
  localStorage.removeItem(`needsFirstAgreement_${uid}`);
  localStorage.removeItem(`agreementAccepted_${uid}`);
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
    if (continueBtn) continueBtn.textContent = "Fiók mentése";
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
  const mustAcceptAgreement = needsFirstAgreement(user.uid) || !hasAcceptedAgreement(user.uid);
  if (mustAcceptAgreement) {
    pendingNewUser = user;
    markAgreementPending(user.uid);
    showView(viewAgreement);
    return false;
  }
  window.location.replace(MEMBER_HUB_URL);
  return true;
}

async function handleLogout() {
  await persistenceReady;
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
  if (!user || isDecliningAgreement) return;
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
      markAgreementPending(cred.user.uid);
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

document.querySelectorAll(".agree-trigger").forEach((btn) => {
  btn.addEventListener("click", () => {
    const user = auth.currentUser || pendingNewUser;
    if (!user) {
      showView(viewLanding);
      return;
    }
    markAgreementAccepted(user.uid);
    pendingNewUser = null;
    window.location.replace(MEMBER_HUB_URL);
  });
});

document.querySelectorAll(".decline-trigger").forEach((btn) => {
  btn.addEventListener("click", async () => {
    isDecliningAgreement = true;
    const user = auth.currentUser || pendingNewUser;
    try {
      if (user) {
        clearAgreementFlags(user.uid);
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
      showView(viewLanding);
    }
  });
});
