(function () {
  const PREFIX = "steve_agreement_email_v1_";
  const VERSION = "2026-12";

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function storageKey(email) {
    const norm = normalizeEmail(email);
    return norm ? PREFIX + encodeURIComponent(norm) : "";
  }

  function hasAcceptedEmail(email) {
    const key = storageKey(email);
    if (!key) return false;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      if (raw === "1") return true;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.accepted === true && parsed.version === VERSION);
    } catch (_) {
      return false;
    }
  }

  function markAcceptedEmail(email, uid) {
    const norm = normalizeEmail(email);
    const key = storageKey(norm);
    if (!key) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          accepted: true,
          email: norm,
          version: VERSION,
          acceptedAt: Date.now()
        })
      );
      if (uid) {
        localStorage.setItem(`steve_agreement_accepted_${uid}`, "1");
      }
    } catch (_) {}
  }

  function syncUidFromEmail(email, uid) {
    if (!uid || !email) return false;
    const accepted = hasAcceptedEmail(email);
    try {
      if (accepted) {
        localStorage.setItem(`steve_agreement_accepted_${uid}`, "1");
      }
    } catch (_) {}
    return accepted;
  }

  window.SteveAgreement = {
    version: VERSION,
    normalizeEmail,
    hasAcceptedEmail,
    markAcceptedEmail,
    syncUidFromEmail
  };
})();