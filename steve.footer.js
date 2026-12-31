<!DOCTYPE html>
<html lang="hu">
<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
  />
  <title>steve.co.hu Beta Software program</title>

  <!-- Beágyazott (feltöltés nélküli) lekerekített SVG favicon + Apple Touch Icon -->
  <link
    id="dynamicFavicon"
    rel="icon"
    type="image/svg+xml"
    sizes="any"
    href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect x='8' y='8' width='496' height='496' rx='112' ry='112' fill='%23ffffff' stroke='%23e5e5ea' stroke-width='12'/%3E%3Cpath d='M187 183c-24-5-53 10-63 32-11 24 6 47 34 57 30 11 58 23 55 51-3 26-34 45-68 44-22-1-42-10-49-23-5-10-2-27 8-38' fill='none' stroke='%23111111' stroke-width='20' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M235 162l-8 197M204 242l66 7' fill='none' stroke='%23111111' stroke-width='20' stroke-linecap='round'/%3E%3Cpath d='M260 288c22 25 58 24 72 4 11-16-4-34-26-31-25 3-37 32-31 59 6 29 38 45 72 37 15-4 28-13 36-26' fill='none' stroke='%23111111' stroke-width='19' stroke-linecap='round'/%3E%3Cpath d='M364 252c10 39 22 76 34 103 14-29 29-66 40-104' fill='none' stroke='%23111111' stroke-width='19' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M448 295c24-2 37-19 29-33-8-13-33-8-41 13-9 23 0 54 27 65 25 10 56 12 84 14' fill='none' stroke='%23111111' stroke-width='19' stroke-linecap='round'/%3E%3C/svg%3E"
  />
  <link id="dynamicAppleIcon" rel="apple-touch-icon" sizes="180x180" href="" />

  <script src="./steve.footer.js" defer></script>

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #f5f5f7;
      --section-alt: #ffffff;
      --text: #1d1d1f;
      --muted: #6e6e73;
      --blue: #0071e3;
      --blue-hover: #0077ed;
      --blue-soft: #9ec5f8;
      --danger: #d92d20;
      --danger-bg: rgba(217, 45, 32, 0.08);
      --border: #d2d2d7;
      --error: #c41e1e;
      --accent: #0071e3;
      --liquid-bg: rgba(255, 255, 255, 0.84);
      --liquid-border: rgba(255, 255, 255, 0.94);
      --liquid-ring: rgba(0, 0, 0, 0.06);
      --popover-bg: #ffffff;
      --back-bg: rgba(0, 0, 0, 0.04);
      --back-border: rgba(0, 0, 0, 0.10);
    }

    body.theme-dark {
      --bg: #07070a;
      --section-alt: #141418;
      --text: #f5f5f7;
      --muted: #a1a1a6;
      --blue: #2997ff;
      --blue-hover: #40a4ff;
      --blue-soft: #2b4c73;
      --danger: #ff453a;
      --danger-bg: rgba(255, 69, 58, 0.14);
      --border: rgba(255, 255, 255, 0.16);
      --accent: #2997ff;
      --liquid-bg: rgba(28, 28, 32, 0.86);
      --liquid-border: rgba(255, 255, 255, 0.18);
      --liquid-ring: rgba(255, 255, 255, 0.06);
      --popover-bg: #18181d;
      --back-bg: rgba(255, 255, 255, 0.05);
      --back-border: rgba(255, 255, 255, 0.16);
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-user-select: none;
      -moz-user-select: none;
      -ms-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      touch-action: pan-y;
    }

    html, body {
      width: 100%;
      min-height: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      overflow-x: hidden;
      transition: background-color 0.25s ease, color 0.25s ease;
    }

    header.steve-header {
      position: fixed;
      top: calc(12px + env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%);
      width: min(980px, calc(100% - 24px));
      height: 54px;
      padding: 0 12px 0 22px;
      border-radius: 999px;
      background: var(--liquid-bg);
      backdrop-filter: blur(28px) saturate(200%);
      -webkit-backdrop-filter: blur(28px) saturate(200%);
      border: 1px solid var(--liquid-border);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.07), 0 0 0 0.5px var(--liquid-ring);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      z-index: 1000;
    }

    body.device-webapp header.steve-header {
      top: calc(8px + env(safe-area-inset-top));
      width: min(980px, calc(100vw - 16px - env(safe-area-inset-left) - env(safe-area-inset-right)));
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .logo {
      text-decoration: none;
      color: var(--text);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
    }

    .logo.is-hidden {
      display: none;
    }

    .logo-handwriting {
      font-family: 'Caveat', cursive;
      font-size: 34px;
      font-weight: 600;
      transform: rotate(-2.5deg) translateY(1px);
      line-height: 1;
      display: inline-block;
    }

    .header-back-btn {
      display: none;
      align-items: center;
      gap: 6px;
      height: 38px;
      padding: 0 15px;
      border-radius: 999px;
      background: var(--back-bg);
      border: 1px solid var(--back-border);
      color: var(--accent);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
    }

    .header-back-btn.is-visible {
      display: inline-flex;
    }

    .header-back-btn:active {
      transform: scale(0.97);
    }

    .header-right {
      position: relative;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      min-width: 0;
    }

    .theme-segmented {
      display: inline-flex;
      padding: 2px;
      border-radius: 999px;
      border: 1.5px solid var(--accent);
      background: var(--liquid-bg);
      flex-shrink: 0;
    }

    .theme-seg-btn {
      border: none;
      background: transparent;
      color: var(--accent);
      font-size: 12px;
      font-weight: 600;
      padding: 5px 11px;
      border-radius: 999px;
      cursor: pointer;
    }

    .theme-seg-btn.active {
      background: var(--accent);
      color: #fff;
    }

    .account-popover-wrap {
      display: none;
      position: relative;
      align-items: center;
    }

    .account-popover-wrap[data-auth-visible="1"] {
      display: inline-flex;
    }

    .header-icon-btn {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--section-alt);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      overflow: hidden;
      flex-shrink: 0;
      transition: border-color 0.18s ease, transform 0.15s ease;
    }

    .header-icon-btn:hover {
      border-color: var(--accent);
    }

    .header-icon-btn img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 999px;
      display: block;
      pointer-events: none;
    }

    body.theme-dark .header-icon-btn img {
      filter: invert(1) brightness(1.08);
    }

    .account-email-popover {
      position: absolute;
      top: calc(100% + 10px);
      right: 0;
      min-width: 224px;
      max-width: calc(100vw - 32px);
      padding: 10px;
      border-radius: 16px;
      background: var(--popover-bg);
      border: 1px solid var(--border);
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.18);
      display: flex;
      flex-direction: column;
      gap: 8px;
      z-index: 1200;
    }

    .account-email-popover[hidden] {
      display: none;
    }

    .account-email-text {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--muted);
      padding: 2px 6px 8px;
      border-bottom: 1px solid var(--border);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .popover-logout-btn {
      width: 100%;
      border: none;
      background: transparent;
      color: var(--danger);
      font-size: 13.5px;
      font-weight: 600;
      padding: 8px 10px;
      border-radius: 10px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      transition: background-color 0.15s ease;
    }

    .popover-logout-btn:hover {
      background: var(--danger-bg);
    }

    .popover-logout-btn img {
      width: 17px;
      height: 17px;
      object-fit: contain;
      display: block;
      flex-shrink: 0;
      filter: brightness(0) saturate(100%) invert(24%) sepia(87%) saturate(3825%) hue-rotate(353deg) brightness(91%) contrast(96%);
    }

    body.theme-dark .popover-logout-btn img {
      filter: brightness(0) saturate(100%) invert(42%) sepia(98%) saturate(2675%) hue-rotate(338deg) brightness(102%) contrast(103%);
    }

    .view {
      display: none;
      min-height: 100vh;
      width: 100%;
      padding-top: calc(84px + env(safe-area-inset-top));
    }

    .view.active {
      display: block;
    }

    .media-slot {
      display: block;
      object-fit: contain;
      margin-left: auto;
      margin-right: auto;
      pointer-events: none;
      -webkit-user-drag: none;
    }

    .hero-picture {
      display: block;
      width: 100%;
      max-width: 390px;
      margin: 0 auto 24px;
    }

    .hero-banner-img {
      display: block;
      width: 100%;
      height: auto;
      max-height: 155px;
      object-fit: contain;
      pointer-events: none;
      -webkit-user-drag: none;
    }

    .how-picture {
      display: block;
      width: 82px;
      height: 82px;
      margin: 0 auto 20px;
    }

    .how-banner-img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      border-radius: 22px;
      pointer-events: none;
      -webkit-user-drag: none;
    }

    .auth-badge-img {
      width: 84px;
      height: 84px;
      border-radius: 22px;
      margin-bottom: 22px;
    }

    .privacy-badge-img {
      width: 38px;
      height: 26px;
      border-radius: 7px;
      margin: 0;
    }

    .landing-hero {
      max-width: 920px;
      margin: 0 auto;
      padding: 24px 22px 56px;
      text-align: center;
    }

    .landing-title {
      font-size: 38px;
      line-height: 1.08;
      font-weight: 700;
      letter-spacing: -0.025em;
      max-width: 460px;
      margin: 0 auto 20px;
    }

    .landing-copy {
      font-size: 18px;
      line-height: 1.48;
      color: var(--muted);
      max-width: 540px;
      margin: 0 auto 28px;
    }

    .pill-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--blue);
      color: #ffffff;
      border: 0;
      border-radius: 999px;
      padding: 12px 26px;
      font-size: 17px;
      font-weight: 500;
      cursor: pointer;
    }

    .pill-btn:hover {
      background: var(--blue-hover);
    }

    .already-member {
      margin-top: 16px;
      font-size: 17px;
      color: var(--text);
    }

    .already-member button {
      background: transparent;
      border: 0;
      color: var(--blue);
      font-size: 17px;
      cursor: pointer;
    }

    .how-section {
      background: var(--section-alt);
      padding: 54px 22px 68px;
      text-align: center;
    }

    .how-title {
      font-size: 34px;
      line-height: 1.12;
      font-weight: 700;
      max-width: 420px;
      margin: 0 auto 18px;
    }

    .how-copy {
      font-size: 18px;
      line-height: 1.48;
      color: var(--muted);
      max-width: 460px;
      margin: 0 auto;
    }

    .auth-wrap {
      max-width: 520px;
      margin: 0 auto;
      padding: 20px 22px 54px;
      text-align: center;
    }

    .auth-title {
      font-size: 32px;
      line-height: 1.16;
      font-weight: 700;
      letter-spacing: -0.02em;
      max-width: 420px;
      margin: 0 auto 28px;
    }

    .field-stack {
      max-width: 430px;
      margin: 0 auto 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .auth-input {
      width: 100%;
      height: 54px;
      border-radius: 14px;
      border: 1px solid #86868b;
      background: var(--section-alt);
      color: var(--text);
      font-size: 17px;
      padding: 0 16px;
      outline: none;
      -webkit-user-select: text;
      user-select: text;
    }

    .auth-input:focus {
      border-color: var(--blue);
      box-shadow: 0 0 0 3px rgba(0, 113, 227, 0.16);
    }

    .info-icon-row {
      max-width: 430px;
      margin: 26px auto 10px;
      text-align: left;
    }

    .auth-privacy {
      max-width: 430px;
      margin: 0 auto 28px;
      text-align: left;
      font-size: 14.5px;
      line-height: 1.48;
      color: var(--muted);
    }

    .auth-privacy span {
      color: var(--blue);
    }

    .auth-actions {
      max-width: 430px;
      margin: 0 auto;
    }

    .btn-continue {
      width: 100%;
      height: 52px;
      border-radius: 14px;
      border: 0;
      background: var(--blue-soft);
      color: #ffffff;
      font-size: 17px;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-continue.ready {
      background: var(--blue);
    }

    .status-msg {
      max-width: 430px;
      margin: 16px auto 0;
      font-size: 14px;
      color: var(--error);
      min-height: 20px;
    }

    .agreement-wrap {
      max-width: 780px;
      margin: 0 auto;
      padding: 20px 22px 48px;
      text-align: center;
    }

    .agreement-title {
      font-size: 38px;
      font-weight: 700;
      margin-bottom: 18px;
    }

    .agreement-intro {
      max-width: 580px;
      margin: 0 auto 22px;
      font-size: 17px;
      line-height: 1.48;
      color: var(--muted);
    }

    .agreement-box {
      border: 1px solid #9e9ea4;
      background: #ffffff;
      padding: 20px;
      text-align: left;
      font-size: 15px;
      line-height: 1.5;
      color: #1d1d1f;
      max-height: 360px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      touch-action: pan-y;
    }

    .agreement-box .terms-bold { font-weight: 700; margin-bottom: 16px; }
    .agreement-box .terms-heading-center { font-weight: 700; text-align: center; margin: 18px 0 20px; line-height: 1.4; }
    .agreement-box .terms-normal { font-weight: 400; color: #1d1d1f; }
    .agreement-box .terms-normal p { margin-bottom: 14px; }
    .agreement-box .terms-normal p:last-child { margin-bottom: 0; }

    .agreement-pdf {
      margin: 22px 0 24px;
      font-size: 17px;
      color: var(--muted);
    }

    .agreement-pdf span {
      color: var(--blue);
    }

    .agreement-actions-mobile {
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-width: 520px;
      margin: 0 auto;
    }

    .btn-agree {
      height: 52px;
      border-radius: 14px;
      border: 0;
      background: var(--blue);
      color: #ffffff;
      font-size: 18px;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-decline {
      height: 52px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: var(--section-alt);
      color: var(--blue);
      font-size: 18px;
      font-weight: 500;
      cursor: pointer;
    }

    .agreement-actions-desktop { display: none; }

    @media (min-width: 820px) {
      .hero-picture { max-width: 720px; margin-bottom: 32px; }
      .hero-banner-img { max-height: 290px; }
      .how-picture { width: 96px; height: 96px; }
      .landing-title { font-size: 48px; max-width: 580px; }
      .agreement-actions-mobile { display: none; }
      .agreement-actions-desktop {
        display: flex;
        justify-content: flex-end;
        gap: 14px;
        margin-top: 12px;
      }
      .agreement-actions-desktop .btn-decline,
      .agreement-actions-desktop .btn-agree {
        border-radius: 999px;
        padding: 0 26px;
        height: 44px;
        font-size: 16px;
      }
    }
  </style>
</head>
<body class="device-pc">
  <header class="steve-header">
    <div class="header-left">
      <button type="button" class="header-back-btn" id="headerBackBtn" aria-label="Vissza">
        <span aria-hidden="true">&larr;</span>
        <span>Vissza</span>
      </button>
      <a href="index.html" class="logo" id="headerLogo" aria-label="Steve főoldal">
        <span class="logo-handwriting">Steve</span>
      </a>
    </div>
    <div class="header-right">
      <div class="theme-segmented" id="headerThemeSegmented" role="group" aria-label="Téma választása">
        <button type="button" class="theme-seg-btn" data-theme="light">Világos</button>
        <button type="button" class="theme-seg-btn" data-theme="dark">Sötét</button>
        <button type="button" class="theme-seg-btn active" data-theme="auto">Auto</button>
      </div>

      <div class="account-popover-wrap" id="accountPopoverWrap" data-auth-visible="0">
        <button type="button" class="header-icon-btn" id="accountPopoverBtn" aria-label="Fiók e-mail-cím" aria-expanded="false">
          <img
            src="https://appleseedcdn.apple.com/sp/assets/icons/icon-account-a8926e59fcb1875eca8281945685915b2759c9058eea15f4767dec42104d0889.svg"
            alt=""
          />
        </button>
        <div class="account-email-popover" id="accountEmailPopover" hidden>
          <div class="account-email-text" id="accountEmailText"></div>
          <button type="button" class="popover-logout-btn" id="popoverLogoutBtn">
            <span>Kijelentkezés</span>
            <img
              src="https://appleseedcdn.apple.com/sp/assets/icons/icon-sign-out-rect-ad70590c47aa82c65f5f3b88a467c2de53024462e5bee4c9457ba44c94d3f44c.svg"
              alt=""
            />
          </button>
        </div>
      </div>
    </div>
  </header>

  <section id="viewLanding" class="view active">
    <div class="landing-hero">
      <picture class="hero-picture">
        <source
          media="(min-width: 820px)"
          srcset="https://appleseedcdn.apple.com/sp/assets/welcome/hero-large-1x-1d4ae701d272b0b5d59526d2cd76490ebf548dec70a9ed7d885e3f35f51fcef7.png"
        />
        <img
          class="hero-banner-img"
          src="https://appleseedcdn.apple.com/sp/assets/welcome/hero-small-2x-28b3d73ba7cfac44ad68c265fd959c23d7acccb33c2ae4b800205aa44741252a.png"
          alt="steve.co.hu eszközök"
        />
      </picture>

      <h1 class="landing-title">steve.co.hu Beta Software program</h1>
      <p class="landing-copy">
        Segíthet, hogy a valaha volt legjobb rendszerünkké tegyük a steve.co.hu kiadásait. Tagként
        hozzáférhet az előzetes verziókhoz és az extra tartalmakhoz.
      </p>

      <button id="goRegisterBtn" class="pill-btn" type="button">Regisztráció</button>
      <div class="already-member">
        Ön már tag? <button id="goLoginBtn" type="button">Bejelentkezés &gt;</button>
      </div>
    </div>

    <div class="how-section">
      <picture class="how-picture">
        <source
          media="(min-width: 820px)"
          srcset="https://appleseedcdn.apple.com/sp/assets/welcome/feedback-assistant-1x-b4cd11732d8f48d7b57ee3819951952a7ab8865e0564022ae1cd050c7ecf1170.png"
        />
        <img
          class="how-banner-img"
          src="https://appleseedcdn.apple.com/sp/assets/welcome/feedback-assistant-2x-573627001958fc948b70f8051b00697422a795ed9ee089590f1dc611ad0d4d56.png"
          alt="Program információ"
        />
      </picture>
      <h2 class="how-title">Hogyan vehetek részt a programban?</h2>
      <p class="how-copy">
        A steve.co.hu Beta program tagjaként regisztrálhatja fiókját, hogy hozzáférjen az extra
        tartalmakhoz és kipróbálhassa az új funkciókat.
      </p>
    </div>
  </section>

  <section id="viewAuth" class="view">
    <div class="auth-wrap">
      <img id="authBadge" class="media-slot auth-badge-img" alt="Fiók embléma" />
      <h1 id="authHeading" class="auth-title">
        Jelentkezzen be a bétaszoftver-programhoz használt fiókjába
      </h1>

      <form id="authForm" novalidate>
        <div class="field-stack">
          <input id="emailInput" class="auth-input" type="email" placeholder="E-mail-cím" autocomplete="email" required />
          <input id="passwordInput" class="auth-input" type="password" placeholder="Jelszó (min. 6 karakter)" autocomplete="current-password" required />
        </div>

        <div class="info-icon-row">
          <img id="privacyBadge" class="media-slot privacy-badge-img" alt="Adatvédelmi ikon" />
        </div>
        <p class="auth-privacy">
          A fiókadatait arra használjuk, hogy biztonságosan bejelentkezhessen és hozzáférhessen a
          steve.co.hu extra tartalmaihoz. A rendszer biztonsági és hitelesítési célból rögzíti a belépési
          állapotot. <span>Az adatok kezelésének áttekintése…</span>
        </p>

        <div class="auth-actions">
          <button id="continueBtn" class="btn-continue" type="submit">Folytatás</button>
        </div>

        <div id="authStatus" class="status-msg" role="status"></div>
      </form>
    </div>
  </section>

  <section id="viewAgreement" class="view">
    <div class="agreement-wrap">
      <h1 class="agreement-title">Szerződés</h1>
      <p class="agreement-intro">
        Kérjük, figyelmesen olvassa el a steve.co.hu Beta Software program megállapodását. Elutasítás
        esetén a fiók nem kerül mentésre, és újra kell regisztrálnia.
      </p>

      <img id="agreementBadge" class="media-slot auth-badge-img" alt="Szerződés embléma" />

      <div class="agreement-box" tabindex="0" aria-label="Szerződés szövege">
        <div class="terms-bold">
          KÉRJÜK, GÖRGESSEN LE, ÉS FIGYELMESEN OLVASSA EL A STEVE.CO.HU BETA SOFTWARE PROGRAM („MEGÁLLAPODÁS”) ÖSSZES FELTÉTELÉT. AZ „ELFOGADÁS” GOMBRA KATTINTVA ÖN ELFOGADJA, HOGY A JELEN MEGÁLLAPODÁS FELTÉTELEI ÖNRE NÉZVE KÖTELEZŐ ÉRVÉNYŰEK. AMENNYIBEN NEM FOGADJA EL A FELTÉTELEKET, KATTINTSON AZ „ELUTASÍTÁS” GOMBRA, ÉS NEM LESZ JOGOSULT A PROGRAMBAN VALÓ RÉSZVÉTELRE.
        </div>
        <div class="terms-heading-center">
          STEVE.CO.HU BETA SOFTWARE AGREEMENT<br />
          STEVE.CO.HU
        </div>
        <div class="terms-normal">
          <p><strong>1. Részvétel a Beta programban.</strong> A steve.co.hu Beta Software Program („Beta Program”) célja, hogy időről időre előzetes verziójú funkciókat, tartalmakat és kapcsolódó dokumentációkat tegyen elérhetővé a résztvevők számára visszajelzés és tesztelés céljából.</p>
          <p><strong>2. Hozzáférés és kiegészítő feltételek.</strong> A steve.co.hu az előzetes tartalmakat online felületen keresztül, a jelen Megállapodás feltételei szerint biztosítja a regisztrált tagok számára.</p>
          <p><strong>3. Adatvédelem és fiókkezelés.</strong> A bejelentkezési állapot a böngészőben tárolódik a biztonságos hozzáférés érdekében. A fiók bármikor törölhető vagy kijelentkezhető.</p>
          <p>steve.co.hu<br /><br />2026</p>
        </div>
      </div>

      <div class="agreement-pdf">
        Tekintse meg a megállapodást <span>PDF formátumban</span>.
      </div>

      <div class="agreement-actions-mobile">
        <button class="btn-agree agree-trigger" type="button">Elfogadás</button>
        <button class="btn-decline decline-trigger" type="button">Elutasítás</button>
      </div>

      <div class="agreement-actions-desktop">
        <button class="btn-decline decline-trigger" type="button">Elutasítás</button>
        <button class="btn-agree agree-trigger" type="button">Elfogadás</button>
      </div>
    </div>
  </section>

  <script>
    const FAVICON_FALLBACK_OVERRIDE = ""; // Ide tehetsz saját "data:image/jpeg;base64,..." értéket, ha akarod
    (function syncRoundedFavicon() {
      const iconLink = document.getElementById("dynamicFavicon");
      const appleLink = document.getElementById("dynamicAppleIcon");
      const href = FAVICON_FALLBACK_OVERRIDE || (iconLink ? iconLink.href : "");
      if (!href) return;
      if (iconLink) iconLink.href = href;
      if (appleLink) appleLink.href = href;
    })();

    const THEME_STORAGE_KEY = 'steve_theme_mode';
    const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

    function applyThemeMode(mode) {
      const normalized = (mode === 'light' || mode === 'dark') ? mode : 'auto';
      try { localStorage.setItem(THEME_STORAGE_KEY, normalized); } catch (_) {}
      const isDark = normalized === 'dark' || (normalized === 'auto' && systemDarkQuery.matches);
      document.body.classList.toggle('theme-dark', isDark);
      document.querySelectorAll('.theme-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.theme === normalized);
      });
    }

    document.querySelectorAll('.theme-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyThemeMode(btn.dataset.theme));
    });
    systemDarkQuery.addEventListener('change', () => {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) || 'auto';
      if (saved === 'auto') applyThemeMode('auto');
    });
    applyThemeMode(localStorage.getItem(THEME_STORAGE_KEY) || 'auto');

    const MEDIA_SLOTS = {
      authBadge:
        "https://appleseedcdn.apple.com/sp/assets/welcome/feedback-assistant-2x-573627001958fc948b70f8051b00697422a795ed9ee089590f1dc611ad0d4d56.png",
      privacyBadge:
        "data:image/svg+xml;utf8," +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 52"><rect width="76" height="52" rx="12" fill="#e8f1fc"/><circle cx="28" cy="21" r="6.5" fill="#0071e3"/><path d="M16 40c1-6.5 6.5-10 12-10s11 3.5 12 10" fill="#0071e3"/><circle cx="48" cy="22" r="5.5" fill="#64a8f0"/><path d="M39 40c.8-5.5 5-8.5 9-8.5s8.2 3 9 8.5" fill="#64a8f0"/></svg>'
        )
    };

    document.getElementById("authBadge").src = MEDIA_SLOTS.authBadge;
    document.getElementById("agreementBadge").src = MEDIA_SLOTS.authBadge;
    document.getElementById("privacyBadge").src = MEDIA_SLOTS.privacyBadge;

    const accountPopoverBtnEl = document.getElementById('accountPopoverBtn');
    const accountEmailPopoverEl = document.getElementById('accountEmailPopover');

    accountPopoverBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = accountEmailPopoverEl.hidden;
      accountEmailPopoverEl.hidden = !willOpen;
      accountPopoverBtnEl.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!accountEmailPopoverEl.hidden && !e.target.closest('#accountPopoverWrap')) {
        accountEmailPopoverEl.hidden = true;
        accountPopoverBtnEl.setAttribute('aria-expanded', 'false');
      }
    });
  </script>

  <script type="module">
    import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
    import {
      getAuth,
      setPersistence,
      browserLocalPersistence,
      createUserWithEmailAndPassword,
      signInWithEmailAndPassword,
      deleteUser,
      onAuthStateChanged,
      signOut
    } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

    const firebaseConfig = {
      apiKey: "AIzaSyDrw0ei5eLLeEHxJxdcUDnO0U8_epRfY4A",
      authDomain: "stevestorehu.firebaseapp.com",
      projectId: "stevestorehu",
      storageBucket: "stevestorehu.firebasestorage.app",
      messagingSenderId: "652978605015",
      appId: "1:652978605015:web:d3ea95879d7a744a701992",
      measurementId: "G-JHXR353XQX"
    };

    const app = initializeApp(firebaseConfig);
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
    const headerBackBtn = document.getElementById("headerBackBtn");
    const headerLogo = document.getElementById("headerLogo");
    const headerThemeSegmented = document.getElementById("headerThemeSegmented");
    const accountPopoverWrap = document.getElementById("accountPopoverWrap");
    const accountPopoverBtn = document.getElementById("accountPopoverBtn");
    const accountEmailPopover = document.getElementById("accountEmailPopover");
    const accountEmailText = document.getElementById("accountEmailText");
    const popoverLogoutBtn = document.getElementById("popoverLogoutBtn");

    let authMode = "login";
    let pendingNewUser = null;
    let isDecliningAgreement = false;

    function syncHeaderAuthUI(user) {
      const email = user && user.email ? user.email : "";
      if (email) {
        headerThemeSegmented.hidden = true;
        accountEmailText.textContent = email;
        accountPopoverWrap.dataset.authVisible = "1";
      } else {
        headerThemeSegmented.hidden = false;
        accountEmailText.textContent = "";
        accountEmailPopover.hidden = true;
        accountPopoverBtn.setAttribute("aria-expanded", "false");
        accountPopoverWrap.dataset.authVisible = "0";
      }
    }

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
      headerBackBtn.classList.toggle("is-visible", showBack);
      headerLogo.classList.toggle("is-hidden", showBack);
    }

    function showView(target) {
      [viewLanding, viewAuth, viewAgreement].forEach((v) => v.classList.remove("active"));
      target.classList.add("active");
      syncHeaderNav(target);
      window.scrollTo(0, 0);
      window.SteveFooter?.sync();
    }

    syncHeaderNav(viewLanding);

    headerBackBtn.addEventListener("click", () => {
      showView(viewLanding);
    });

    function openAuth(mode) {
      authMode = mode;
      authStatus.textContent = "";
      if (mode === "register") {
        authHeading.textContent = "Regisztráljon a bétaszoftver-programhoz";
        passwordInput.autocomplete = "new-password";
        continueBtn.textContent = "Fiók mentése";
      } else {
        authHeading.textContent = "Jelentkezzen be a bétaszoftver-programhoz használt fiókjába";
        passwordInput.autocomplete = "current-password";
        continueBtn.textContent = "Folytatás";
      }
      showView(viewAuth);
    }

    document.getElementById("goRegisterBtn").addEventListener("click", () => openAuth("register"));
    document.getElementById("goLoginBtn").addEventListener("click", () => openAuth("login"));

    function updateReadyState() {
      const ok = emailInput.value.trim().includes("@") && passwordInput.value.length >= 6;
      continueBtn.classList.toggle("ready", ok);
    }
    emailInput.addEventListener("input", updateReadyState);
    passwordInput.addEventListener("input", updateReadyState);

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

    onAuthStateChanged(auth, (user) => {
      syncHeaderAuthUI(user);
      if (!user || isDecliningAgreement) return;
      routeAuthenticatedUser(user);
    });

    async function handleLogout() {
      await persistenceReady;
      await signOut(auth);
      syncHeaderAuthUI(null);
      showView(viewLanding);
    }

    popoverLogoutBtn.addEventListener("click", handleLogout);

    async function submitAuth() {
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      if (!email || password.length < 6) {
        authStatus.textContent = "Adjon meg érvényes e-mail-címet és legalább 6 karakteres jelszót.";
        return;
      }
      authStatus.textContent = "Feldolgozás...";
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
        if (err.code === "auth/email-already-in-use") {
          authStatus.textContent = "Ez az e-mail-cím már regisztrálva van.";
        } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
          authStatus.textContent = "Hibás e-mail-cím vagy jelszó.";
        } else if (err.code === "auth/weak-password") {
          authStatus.textContent = "A jelszónak legalább 6 karakter hosszúnak kell lennie.";
        } else if (err.code === "auth/invalid-email") {
          authStatus.textContent = "Érvénytelen e-mail-cím formátum.";
        } else {
          authStatus.textContent = "Hiba történt: " + (err.message || "Próbálja újra.");
        }
      }
    }

    authForm.addEventListener("submit", (e) => {
      e.preventDefault();
      submitAuth();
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
          try { await signOut(auth); } catch (_) {}
        } finally {
          pendingNewUser = null;
          isDecliningAgreement = false;
          syncHeaderAuthUI(null);
          emailInput.value = "";
          passwordInput.value = "";
          updateReadyState();
          showView(viewLanding);
        }
      });
    });
  </script>
</body>
</html>
