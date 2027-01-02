import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { steveLogin, steveLogout, auth } from "./steve.auth.js";

const LIST_URL = "./tartalmak.bejegyzesek.html";

const formEl = document.getElementById("authForm");
const emailEl = document.getElementById("emailInput");
const passwordEl = document.getElementById("passwordInput");
const continueBtn = document.getElementById("continueBtn");
const statusEl = document.getElementById("authStatus");

const goRegisterBtn = document.getElementById("goRegisterBtn");
const goLoginBtn = document.getElementById("goLoginBtn");

let busy = false;
let currentUser = null;

function showView(id) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(id)?.classList.add("active");
}

function hasAcceptedAgreement(user) {
  const email = (user?.email || emailEl?.value || localStorage.getItem("steve_last_auth_email") || "")
    .trim()
    .toLowerCase();
  if (email && window.SteveAgreement?.hasAcceptedEmail?.(email)) {
    if (user?.uid) window.SteveAgreement.syncUidFromEmail(email, user.uid);
    return true;
  }
  if (user?.uid && localStorage.getItem(`steve_agreement_accepted_${user.uid}`) === "1") {
    return true;
  }
  return false;
}

function goToMemberArea(user) {
  try {
    sessionStorage.removeItem("steve_allow_home_browse_v1");
    if (user?.uid) {
      localStorage.setItem(`steve_session_expires_${user.uid}`, String(Date.now() + 60 * 60 * 1000));
    }
  } catch (_) {}
  window.location.replace(LIST_URL);
}

goRegisterBtn?.addEventListener("click", () => {
  if (statusEl) statusEl.textContent = "";
  showView("viewAuth");
});

goLoginBtn?.addEventListener("click", () => {
  if (statusEl) statusEl.textContent = "";
  showView("viewAuth");
});

function updateReadyState() {
  const ok = Boolean((emailEl?.value || "").trim() && (passwordEl?.value || "").length >= 6);
  continueBtn?.classList.toggle("ready", ok);
}

emailEl?.addEventListener("input", updateReadyState);
passwordEl?.addEventListener("input", updateReadyState);

formEl?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;

  const email = (emailEl?.value || "").trim();
  const password = passwordEl?.value || "";

  if (!email || !password) {
    if (statusEl) statusEl.textContent = "Add meg az e-mail-címet és a jelszót.";
    return;
  }

  busy = true;
  if (continueBtn) continueBtn.disabled = true;
  if (statusEl) statusEl.textContent = "Bejelentkezés…";

  try {
    const user = await steveLogin(email, password);
    currentUser = user;
    if (hasAcceptedAgreement(user)) {
      goToMemberArea(user);
    } else {
      showView("viewAgreement");
    }
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
      if (statusEl) statusEl.textContent = "Hibás e-mail-cím vagy jelszó.";
    } else if (code === "auth/too-many-requests") {
      if (statusEl) statusEl.textContent = "Túl sok próbálkozás. Próbáld újra később.";
    } else {
      if (statusEl) statusEl.textContent = `Sikertelen bejelentkezés (${code || "hiba"}).`;
    }
  } finally {
    busy = false;
    if (continueBtn) continueBtn.disabled = false;
  }
});

document.addEventListener(
  "click",
  async (e) => {
    const agreeBtn = e.target.closest(".agree-trigger");
    if (agreeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const user = auth.currentUser || currentUser;
      const email = (user?.email || emailEl?.value || localStorage.getItem("steve_last_auth_email") || "").trim();
      if (email && window.SteveAgreement?.markAcceptedEmail) {
        window.SteveAgreement.markAcceptedEmail(email, user?.uid || "");
      } else if (user?.uid) {
        localStorage.setItem(`steve_agreement_accepted_${user.uid}`, "1");
      }
      goToMemberArea(user);
      return;
    }

    const declineBtn = e.target.closest(".decline-trigger");
    if (declineBtn) {
      e.preventDefault();
      e.stopPropagation();
      await steveLogout("./index.html?stay=1");
    }
  },
  true
);

const params = new URLSearchParams(window.location.search);
const stayOnHome = params.get("stay") === "1" || params.get("home") === "1";

onAuthStateChanged(auth, (user) => {
  currentUser = user || null;
  if (!user) return;
  if (!stayOnHome && hasAcceptedAgreement(user)) {
    goToMemberArea(user);
  }
});