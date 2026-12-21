/* =========================================
   A'SHOP FAMILY — GOOGLE AUTHENTICATION
   Firebase Authentication + Firestore
   ChatGPT uslubidagi pastki akkaunt
========================================= */

const firebaseConfig = {
  apiKey: "AIzaSyDLypq8Wt9nl3ic_Xwdz-GsEByejGWR-W4",
  authDomain: "a-shop-family.firebaseapp.com",
  projectId: "a-shop-family",
  storageBucket: "a-shop-family.firebasestorage.app",
  messagingSenderId: "284026802317",
  appId: "1:284026802317:web:24f9cb0a01e46528a812c4",
  measurementId: "G-98EQWMK9J3",
};

const AUTH_VERSION = "11.6.0";

/* =========================================
   AKKAUNT DIZAYNI
========================================= */

const authStyles = `
.account-widget {
  position: fixed;
  left: 22px;
  bottom: 20px;
  z-index: 9997;
  width: 250px;
  font-family: "Poppins", sans-serif;
}

.account-login,
.account-user {
  width: 100%;
  min-height: 66px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 13px;
  border: 1px solid var(--border);
  border-radius: 15px;
  background: var(--surface);
  color: var(--text);
  text-align: left;
  cursor: pointer;
  box-shadow: 0 8px 30px rgba(0,0,0,.16);
  transition: .25s;
}

.account-login:hover,
.account-user:hover,
.account-user.menu-open {
  border-color: var(--accent);
  background: var(--surface-light);
  transform: translateY(-2px);
}

.account-login[hidden],
.account-user[hidden],
.account-menu[hidden],
.account-error[hidden] {
  display: none;
}

.google-symbol {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 50%;
  background: white;
  color: #4285f4;
  font-size: 22px;
  font-weight: 800;
}

.account-avatar {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border: 2px solid var(--accent);
  border-radius: 50%;
  object-fit: cover;
  background: var(--surface-light);
}

.account-user-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.account-user-info strong {
  max-width: 155px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
}

.account-user-info small {
  color: var(--muted);
  font-size: 11px;
  font-weight: 500;
}

.account-user-info small.premium {
  color: #fbbf24;
  font-weight: 700;
}

.account-arrow {
  color: var(--muted);
  font-size: 17px;
  transition: .25s;
}

.account-user.menu-open .account-arrow {
  transform: rotate(180deg);
}

.account-menu {
  position: absolute;
  left: 0;
  bottom: 76px;
  width: 100%;
  padding: 15px;
  border: 1px solid var(--border);
  border-radius: 15px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 15px 45px rgba(0,0,0,.25);
  animation: accountAppear .2s ease;
}

.account-menu-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 13px;
  border-bottom: 1px solid var(--border);
}

.account-menu-heading strong {
  font-size: 14px;
}

.account-menu-heading span {
  color: var(--muted);
  font-size: 11px;
  overflow-wrap: anywhere;
}

.account-menu-plan {
  margin: 13px 0;
  padding: 10px;
  border-radius: 10px;
  background: var(--bg);
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
}

.account-menu-plan.premium {
  color: #fbbf24;
  border: 1px solid rgba(251,191,36,.3);
}

.account-logout {
  width: 100%;
  padding: 11px;
  border: 1px solid rgba(248,113,113,.35);
  border-radius: 10px;
  background: transparent;
  color: #f87171;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: .25s;
}

.account-logout:hover {
  background: #ef4444;
  color: white;
}

.account-error {
  margin-top: 8px;
  padding: 10px;
  border-radius: 9px;
  background: rgba(248,113,113,.12);
  color: #f87171;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.account-loading {
  opacity: .65;
  pointer-events: none;
}

@keyframes accountAppear {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media(max-width:650px) {
  .account-widget {
    left: 12px;
    bottom: 12px;
    width: 210px;
  }

  .account-login,
  .account-user {
    min-height: 58px;
    padding: 8px 10px;
    gap: 9px;
  }

  .account-avatar {
    width: 35px;
    height: 35px;
  }

  .account-user-info strong {
    font-size: 12px;
  }

  .account-user-info small {
    font-size: 10px;
  }

  .account-menu {
    bottom: 67px;
  }
}
`;

/* =========================================
   FIREBASE SCRIPT YUKLASH
========================================= */

function loadFirebaseScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);

    if (existing) {
      if (window.firebase) {
        resolve();
      } else {
        existing.addEventListener("load", resolve, {
          once: true,
        });

        existing.addEventListener("error", reject, {
          once: true,
        });
      }

      return;
    }

    const script = document.createElement("script");
    script.src = src;

    script.onload = resolve;

    script.onerror = () => {
      reject(new Error("Firebase yuklanmadi: " + src));
    };

    document.head.appendChild(script);
  });
}

/* =========================================
   AKKAUNT INTERFEYSINI YARATISH
========================================= */

function createAuthInterface() {
  const style = document.createElement("style");

  style.textContent = authStyles;

  document.head.appendChild(style);

  const widget = document.createElement("div");

  widget.className = "account-widget";

  widget.innerHTML = `
    <button
      class="account-login"
      id="accountLogin"
      type="button"
    >
      <span class="google-symbol">G</span>
      <span>Google bilan kirish</span>
    </button>

    <button
      class="account-user"
      id="accountUser"
      type="button"
      hidden
    >
      <img
        class="account-avatar"
        id="accountAvatar"
        src=""
        alt="Profil rasmi"
      >

      <span class="account-user-info">
        <strong id="accountName">Foydalanuvchi</strong>
        <small id="accountPlan">Free</small>
      </span>

      <span class="account-arrow">⌃</span>
    </button>

    <div
      class="account-menu"
      id="accountMenu"
      hidden
    >
      <div class="account-menu-heading">
        <strong id="menuName">Foydalanuvchi</strong>
        <span id="menuEmail"></span>
      </div>

      <div
        class="account-menu-plan"
        id="menuPlan"
      >
        Free akkaunt
      </div>

      <button
        class="account-logout"
        id="accountLogout"
        type="button"
      >
        ↪ Akkauntdan chiqish
      </button>
    </div>

    <p
      class="account-error"
      id="accountError"
      hidden
    ></p>
  `;

  document.body.appendChild(widget);

  const elements = {
    widget,

    loginButton: widget.querySelector("#accountLogin"),
    userButton: widget.querySelector("#accountUser"),

    avatar: widget.querySelector("#accountAvatar"),
    name: widget.querySelector("#accountName"),
    plan: widget.querySelector("#accountPlan"),

    menu: widget.querySelector("#accountMenu"),
    menuName: widget.querySelector("#menuName"),
    menuEmail: widget.querySelector("#menuEmail"),
    menuPlan: widget.querySelector("#menuPlan"),

    logoutButton: widget.querySelector("#accountLogout"),
    error: widget.querySelector("#accountError"),
  };

  function showError(message) {
    elements.error.textContent = message;
    elements.error.hidden = false;
  }

  function clearError() {
    elements.error.textContent = "";
    elements.error.hidden = true;
  }

  function closeMenu() {
    elements.menu.hidden = true;
    elements.userButton.classList.remove("menu-open");
  }

  function toggleMenu() {
    const isOpening = elements.menu.hidden;

    elements.menu.hidden = !isOpening;

    elements.userButton.classList.toggle("menu-open", isOpening);
  }

  elements.userButton.addEventListener("click", toggleMenu);

  document.addEventListener("click", (event) => {
    if (!elements.widget.contains(event.target)) {
      closeMenu();
    }
  });

  return {
    ...elements,
    showError,
    clearError,
    closeMenu,
  };
}

/* =========================================
   ASOSIY FIREBASE AUTHENTICATION
========================================= */

async function startAshopAuth() {
  let ui;

  try {
    ui = createAuthInterface();

    await loadFirebaseScript(
      `https://www.gstatic.com/firebasejs/${AUTH_VERSION}/firebase-app-compat.js`,
    );

    await loadFirebaseScript(
      `https://www.gstatic.com/firebasejs/${AUTH_VERSION}/firebase-auth-compat.js`,
    );

    await loadFirebaseScript(
      `https://www.gstatic.com/firebasejs/${AUTH_VERSION}/firebase-firestore-compat.js`,
    );

    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }

    const auth = firebase.auth();
    const db = firebase.firestore();

    const provider = new firebase.auth.GoogleAuthProvider();

    provider.setCustomParameters({
      prompt: "select_account",
    });

    /* =====================================
       GOOGLE ORQALI KIRISH
    ===================================== */

    ui.loginButton.addEventListener("click", async () => {
      ui.clearError();

      ui.loginButton.classList.add("account-loading");

      ui.loginButton.disabled = true;

      ui.loginButton.innerHTML = `
          <span>Kirilmoqda...</span>
        `;

      try {
        await auth.signInWithPopup(provider);
      } catch (error) {
        console.error("Google orqali kirish xatosi:", error);

        if (error.code === "auth/popup-blocked") {
          try {
            await auth.signInWithRedirect(provider);
            return;
          } catch (redirectError) {
            console.error(redirectError);

            ui.showError("Google orqali kirishda xatolik yuz berdi.");
          }
        } else if (error.code === "auth/popup-closed-by-user") {
          ui.showError("Kirish oynasi yopildi. Qayta urinib ko‘ring.");
        } else if (error.code === "auth/unauthorized-domain") {
          ui.showError("Bu domen Firebase'da ruxsat etilmagan.");
        } else {
          ui.showError(error.message || "Google orqali kirish amalga oshmadi.");
        }
      } finally {
        ui.loginButton.classList.remove("account-loading");

        ui.loginButton.disabled = false;

        ui.loginButton.innerHTML = `
            <span class="google-symbol">G</span>
            <span>Google bilan kirish</span>
          `;
      }
    });

    /* =====================================
       AKKAUNTDAN CHIQISH
    ===================================== */

    ui.logoutButton.addEventListener("click", async () => {
      ui.clearError();

      try {
        await auth.signOut();

        ui.closeMenu();
      } catch (error) {
        console.error("Akkauntdan chiqish xatosi:", error);

        ui.showError("Akkauntdan chiqishda xatolik yuz berdi.");
      }
    });

    /* =====================================
       FOYDALANUVCHI HOLATINI KUZATISH
    ===================================== */

    auth.onAuthStateChanged(async (user) => {
      ui.clearError();

      if (!user) {
        ui.loginButton.hidden = false;
        ui.userButton.hidden = true;

        ui.closeMenu();

        return;
      }

      ui.loginButton.hidden = true;
      ui.userButton.hidden = false;

      const displayName =
        user.displayName ||
        (user.email ? user.email.split("@")[0] : "Foydalanuvchi");

      const avatarUrl =
        user.photoURL || "https://www.gravatar.com/avatar/?d=mp&s=100";

      /* PROFIL MA'LUMOTLARI */

      ui.name.textContent = displayName;
      ui.menuName.textContent = displayName;
      ui.menuEmail.textContent = user.email || "";

      ui.avatar.src = avatarUrl;

      ui.avatar.onerror = () => {
        ui.avatar.onerror = null;

        ui.avatar.src = "https://www.gravatar.com/avatar/?d=mp&s=100";
      };

      /* BOSHLANG'ICH TARIF */

      ui.plan.textContent = "Free";
      ui.menuPlan.textContent = "Free akkaunt";

      ui.plan.classList.remove("premium");
      ui.menuPlan.classList.remove("premium");

      /* =================================
         FIRESTORE'DAN PREMIUM TEKSHIRISH
      ================================= */

      try {
        const userDocument = await db.collection("users").doc(user.uid).get();

        if (auth.currentUser?.uid !== user.uid) {
          return;
        }

        const userData = userDocument.exists ? userDocument.data() : {};

        const isPremium = userData.premium === true;

        if (isPremium) {
          ui.plan.textContent = "Premium";

          ui.menuPlan.textContent = "✦ Premium akkaunt";

          ui.plan.classList.add("premium");

          ui.menuPlan.classList.add("premium");
        } else {
          ui.plan.textContent = "Free";

          ui.menuPlan.textContent = "Free akkaunt";
        }
      } catch (error) {
        console.error("Premium holatini tekshirishda xatolik:", error);

        if (auth.currentUser?.uid === user.uid) {
          ui.plan.textContent = "Free";

          ui.menuPlan.textContent = "Free akkaunt";
        }
      }
    });
  } catch (error) {
    console.error("A'Shop Family Auth xatoligi:", error);

    if (ui?.loginButton) {
      ui.loginButton.textContent = "Kirish vaqtincha ishlamayapti";

      ui.loginButton.disabled = true;
    }
  }
}

/* =========================================
   ISHGA TUSHIRISH
========================================= */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startAshopAuth, { once: true });
} else {
  startAshopAuth();
}
