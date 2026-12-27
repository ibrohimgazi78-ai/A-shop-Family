const crypto = require("crypto");

const { initializeApp, getApps, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

// Firebase Admin ulanishi
function getFirebase() {
  if (getApps().length) {
    return getApps()[0];
  }

  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;

  if (!encoded) {
    throw new Error("Firebase Admin credentials sozlanmagan.");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(encoded, "base64").toString("utf8"),
  );

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

function getPremiumUntilMillis(value) {
  if (value && typeof value.toMillis === "function") {
    return value.toMillis();
  }

  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  return 0;
}

// Doimiy ishlaydigan oddiy Premium kodlar
const REUSABLE_CODES = {
  "PROMO-10 DAY": 10,
  "PROMOKOD-15": 15,
  "PROA'SHOP FAMILY 2027": 365,
};

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Faqat POST so‘rovi qabul qilinadi.",
    });
  }

  try {
    const app = getFirebase();
    const auth = getAuth(app);
    const db = getFirestore(app);

    // Firebase foydalanuvchisini tekshirish
    const authorization = req.headers.authorization || "";
    const idToken = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!idToken) {
      return res.status(401).json({
        success: false,
        message: "Avval hisobingizga kiring.",
      });
    }

    const decodedToken = await auth.verifyIdToken(idToken);
    const uid = decodedToken.uid;

    const code = String(req.body?.code || "")
      .trim()
      .toUpperCase();

    if (code.length < 8 || code.length > 64) {
      return res.status(400).json({
        success: false,
        message: "Premium kod noto‘g‘ri.",
      });
    }

    // Oddiy kod bo‘lsa, kunini aniqlaymiz
    const reusableDays = REUSABLE_CODES[code];

    // Bot yaratgan bir martalik kod uchun hash
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");

    const userRef = db.collection("users").doc(uid);
    const codeRef = db.collection("premium_codes").doc(codeHash);
    const attemptsRef = db.collection("premium_redemption_attempts").doc(uid);

    const result = await db.runTransaction(async (transaction) => {
      const now = Date.now();

      const [userSnap, codeSnap, attemptsSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(codeRef),
        transaction.get(attemptsRef),
      ]);

      const userData = userSnap.exists ? userSnap.data() : {};
      const attemptsData = attemptsSnap.exists ? attemptsSnap.data() : {};

      if (userData.blocked === true) {
        return { status: "blocked" };
      }

      const blockedUntil = getPremiumUntilMillis(attemptsData.blockedUntil);

      if (blockedUntil > now) {
        return { status: "rate_limited" };
      }

      const windowStarted = getPremiumUntilMillis(attemptsData.windowStartedAt);

      const inSameWindow =
        windowStarted > 0 && now - windowStarted < 15 * 60 * 1000;

      const failedAttempts = inSameWindow
        ? (attemptsData.failedAttempts || 0) + 1
        : 1;

      const validDays = [10, 15, 365];

      const codeData = codeSnap.exists ? codeSnap.data() : {};

      // Oddiy kodlar qayta-qayta ishlaydi.
      // Bot kodlari esa faqat bir marta ishlaydi.
      const days = reusableDays || Number(codeData.days);

      const codeIsValid = reusableDays
        ? true
        : codeSnap.exists && codeData.used !== true && validDays.includes(days);

      if (!codeIsValid) {
        transaction.set(
          attemptsRef,
          {
            failedAttempts,
            windowStartedAt: inSameWindow
              ? attemptsData.windowStartedAt
              : Timestamp.fromMillis(now),
            blockedUntil:
              failedAttempts >= 5
                ? Timestamp.fromMillis(now + 15 * 60 * 1000)
                : null,
            updatedAt: Timestamp.fromMillis(now),
          },
          { merge: true },
        );

        return {
          status: failedAttempts >= 5 ? "rate_limited" : "invalid",
        };
      }

      // Mavjud Premium muddati tugamagan bo‘lsa, ustiga qo‘shiladi
      const currentUntil = getPremiumUntilMillis(userData.premiumUntil);

      const startFrom = Math.max(now, currentUntil);
      const newUntil = Timestamp.fromMillis(
        startFrom + days * 24 * 60 * 60 * 1000,
      );

      // Faqat bot yaratgan kodni ishlatilgan deb belgilaymiz
      if (!reusableDays) {
        transaction.update(codeRef, {
          used: true,
          usedBy: uid,
          usedAt: Timestamp.fromMillis(now),
        });
      }

      // Foydalanuvchiga Premium berish
      transaction.set(
        userRef,
        {
          premium: true,
          premiumUntil: newUntil,
          premiumActivatedAt: Timestamp.fromMillis(now),
          premiumDays: days,
        },
        { merge: true },
      );

      transaction.set(
        attemptsRef,
        {
          failedAttempts: 0,
          blockedUntil: null,
          updatedAt: Timestamp.fromMillis(now),
        },
        { merge: true },
      );

      return {
        status: "success",
        days,
        premiumUntil: newUntil.toDate().toISOString(),
      };
    });

    if (result.status === "blocked") {
      return res.status(403).json({
        success: false,
        message: "Hisobingiz bloklangan.",
      });
    }

    if (result.status === "rate_limited") {
      return res.status(429).json({
        success: false,
        message: "Urinishlar ko‘payib ketdi. Keyinroq urinib ko‘ring.",
      });
    }

    if (result.status === "invalid") {
      return res.status(400).json({
        success: false,
        message: "Premium kod noto‘g‘ri yoki ishlatilgan.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Premium ${result.days} kunga faollashtirildi!`,
      days: result.days,
      premiumUntil: result.premiumUntil,
    });
  } catch (error) {
    console.error("Premium API xatosi:", error);

    return res.status(500).json({
      success: false,
      message: "Serverda xatolik yuz berdi.",
    });
  }
};
