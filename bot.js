const path = require("path");
const crypto = require("crypto");

require("dotenv").config({
  path: path.resolve(__dirname, ".env"),
});

const TelegramBot = require("node-telegram-bot-api");

const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

// FIREBASE
const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64
  ? JSON.parse(
      Buffer.from(
        process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
        "base64",
      ).toString("utf8"),
    )
  : require("./serviceAccountKey.json");

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();

// BOT SOZLAMALARI
const token = process.env.BOT_TOKEN?.trim();
const ADMIN_ID = process.env.ADMIN_ID?.trim();

if (!token || !ADMIN_ID) {
  console.error("BOT_TOKEN yoki ADMIN_ID topilmadi!");
  process.exit(1);
}

const bot = new TelegramBot(token, {
  polling: true,
});

// QAYTA ISHLATILADIGAN PREMIUM KODLAR
const reusableCodes = {
  "PROMO-10 DAY": 10,
  "PROMOKOD-15": 15,
  "PROA'SHOP FAMILY 2027": 365,
};

// PREMIUM TARIFLAR
const plans = {
  10: {
    name: "10 kunlik Premium",
    days: 10,
  },
  15: {
    name: "15 kunlik Premium",
    days: 15,
  },
  365: {
    name: "1 yillik Premium",
    days: 365,
  },
};

// ASOSIY MENYU
const menu = {
  reply_markup: {
    keyboard: [["👑 Premium tariflar"], ["🛍 Do'kon haqida"], ["📞 Yordam"]],
    resize_keyboard: true,
  },
};

// START
bot.onText(/^\/start$/, (msg) => {
  bot.sendMessage(msg.chat.id, "💚 A'Shop Family botiga xush kelibsiz!", menu);
});

// TELEGRAM ID
bot.onText(/^\/id$/, (msg) => {
  bot.sendMessage(msg.chat.id, `Telegram ID: ${msg.from.id}`);
});

// FOYDALANUVCHI MENYUSI
bot.on("message", async (msg) => {
  try {
    if (!msg.text || msg.text.startsWith("/")) return;

    // ADMIN KOD KIRITISH JARAYONI
    if (String(msg.from.id) === ADMIN_ID) {
      const sessionRef = db.collection("admin_code_sessions").doc(ADMIN_ID);

      const sessionSnap = await sessionRef.get();

      if (sessionSnap.exists) {
        const code = msg.text.trim().toUpperCase();

        if (code.length < 3 || code.length > 80) {
          return bot.sendMessage(ADMIN_ID, "❌ Kod uzunligi noto'g'ri.");
        }

        const { requestId } = sessionSnap.data();

        const requestRef = db.collection("premium_requests").doc(requestId);

        const reusableDays = reusableCodes[code];

        // FAQAT BIR MARTALIK KODLARDA BO'SH JOY TAQIQLANADI
        if (!reusableDays && /\s/.test(code)) {
          return bot.sendMessage(
            ADMIN_ID,
            "❌ Bir martalik kod bo'sh joysiz bo'lishi kerak.",
          );
        }

        const codeHash = crypto.createHash("sha256").update(code).digest("hex");

        const codeRef = db.collection("premium_codes").doc(codeHash);

        const result = await db.runTransaction(async (transaction) => {
          const requestSnap = await transaction.get(requestRef);

          if (!requestSnap.exists) {
            throw new Error("Buyurtma topilmadi.");
          }

          const request = requestSnap.data();

          if (request.status !== "awaiting_code") {
            throw new Error("Buyurtma holati o'zgargan.");
          }

          // QAYTA ISHLATILADIGAN KOD
          if (reusableDays) {
            if (reusableDays !== request.days) {
              throw new Error(
                `Bu kod ${reusableDays} kunlik tarif uchun. Xaridor ${request.days} kunlik tarif tanlagan.`,
              );
            }

            transaction.update(requestRef, {
              status: "code_sent",
              codeType: "reusable",
              codeSentAt: FieldValue.serverTimestamp(),
            });

            transaction.delete(sessionRef);

            return {
              request,
              code,
            };
          }

          // BOT YARATGAN BIR MARTALIK KOD
          const codeSnap = await transaction.get(codeRef);

          if (codeSnap.exists) {
            throw new Error("Bu kod bazada mavjud. Boshqa kod kiriting.");
          }

          transaction.set(codeRef, {
            days: request.days,
            used: false,
            telegramId: request.telegramId,
            requestId,
            createdAt: FieldValue.serverTimestamp(),
          });

          transaction.update(requestRef, {
            status: "code_sent",
            codeHash,
            codeType: "one_time",
            codeSentAt: FieldValue.serverTimestamp(),
          });

          transaction.delete(sessionRef);

          return {
            request,
            code,
          };
        });

        await bot.sendMessage(
          result.request.telegramId,
          "🎉 Premium kodingiz tayyor!\n\n" +
            `🔑 Kod: ${result.code}\n\n` +
            "Saytdagi Premium bo'limiga kirib, kodni kiriting.",
        );

        await bot.sendMessage(
          ADMIN_ID,
          "✅ Premium kodi foydalanuvchiga yuborildi!",
        );

        return;
      }
    }

    // PREMIUM TARIFLAR
    if (msg.text === "👑 Premium tariflar") {
      return bot.sendMessage(msg.chat.id, "👑 Premium tarifini tanlang:", {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "💎 10 kunlik",
                callback_data: "plan:10",
              },
            ],
            [
              {
                text: "💎 15 kunlik",
                callback_data: "plan:15",
              },
            ],
            [
              {
                text: "💎 1 yillik",
                callback_data: "plan:365",
              },
            ],
          ],
        },
      });
    }

    // DO'KON HAQIDA
    if (msg.text === "🛍 Do'kon haqida") {
      return bot.sendMessage(msg.chat.id, "🛍 A'Shop Family — onlayn do'kon!");
    }

    // YORDAM
    if (msg.text === "📞 Yordam") {
      return bot.sendMessage(
        msg.chat.id,
        "📞 Administratorga murojaat qiling.",
      );
    }
  } catch (error) {
    console.error("Xabar xatosi:", error.message);

    bot.sendMessage(ADMIN_ID, `❌ Xatolik: ${error.message}`).catch(() => {});
  }
});

// TUGMALAR
bot.on("callback_query", async (query) => {
  try {
    const data = query.data || "";

    // FOYDALANUVCHI TARIF TANLADI
    if (data.startsWith("plan:")) {
      const planId = data.split(":")[1];
      const plan = plans[planId];

      if (!plan) {
        return bot.answerCallbackQuery(query.id, {
          text: "Tarif topilmadi!",
          show_alert: true,
        });
      }

      const user = query.from;

      const request = await db.collection("premium_requests").add({
        telegramId: user.id,
        firstName: user.first_name,
        username: user.username || "",
        plan: plan.name,
        days: plan.days,
        status: "pending",
        createdAt: FieldValue.serverTimestamp(),
      });

      await bot.sendMessage(
        ADMIN_ID,
        "🔔 YANGI PREMIUM BUYURTMA!\n\n" +
          `👤 Ism: ${user.first_name}\n` +
          `📱 Username: @${user.username || "yo'q"}\n` +
          `🆔 ID: ${user.id}\n` +
          `👑 Tarif: ${plan.name}`,
        {
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "✅ Tasdiqlash",
                  callback_data: `admin:approve:${request.id}`,
                },
              ],
              [
                {
                  text: "❌ Rad etish",
                  callback_data: `admin:reject:${request.id}`,
                },
              ],
            ],
          },
        },
      );

      await bot.answerCallbackQuery(query.id, {
        text: "So'rov adminga yuborildi!",
      });

      await bot.sendMessage(
        user.id,
        "✅ Premium so'rovingiz yuborildi. Javobni kuting.",
      );

      return;
    }

    // ADMIN AMALLARI
    if (data.startsWith("admin:")) {
      if (String(query.from.id) !== ADMIN_ID) {
        return bot.answerCallbackQuery(query.id, {
          text: "Bu amal faqat administrator uchun!",
          show_alert: true,
        });
      }

      const [, decision, requestId] = data.split(":");

      if (!["approve", "reject"].includes(decision) || !requestId) {
        return bot.answerCallbackQuery(query.id, {
          text: "Noto'g'ri so'rov.",
          show_alert: true,
        });
      }

      const requestRef = db.collection("premium_requests").doc(requestId);

      const sessionRef = db.collection("admin_code_sessions").doc(ADMIN_ID);

      const result = await db.runTransaction(async (transaction) => {
        const requestSnap = await transaction.get(requestRef);
        const sessionSnap = await transaction.get(sessionRef);

        if (!requestSnap.exists) {
          return {
            ok: false,
            reason: "So'rov topilmadi.",
          };
        }

        const request = requestSnap.data();

        if (request.status !== "pending") {
          return {
            ok: false,
            reason: "Bu so'rov oldin ko'rib chiqilgan.",
          };
        }

        if (decision === "approve" && sessionSnap.exists) {
          return {
            ok: false,
            reason: "Avvalgi buyurtma uchun kod yuboring.",
          };
        }

        if (decision === "approve") {
          transaction.update(requestRef, {
            status: "awaiting_code",
            reviewedAt: FieldValue.serverTimestamp(),
            reviewedBy: ADMIN_ID,
          });

          transaction.set(sessionRef, {
            requestId,
            createdAt: FieldValue.serverTimestamp(),
          });
        } else {
          transaction.update(requestRef, {
            status: "rejected",
            reviewedAt: FieldValue.serverTimestamp(),
            reviewedBy: ADMIN_ID,
          });
        }

        return {
          ok: true,
          request,
        };
      });

      if (!result.ok) {
        return bot.answerCallbackQuery(query.id, {
          text: result.reason,
          show_alert: true,
        });
      }

      if (decision === "approve") {
        await bot.sendMessage(
          ADMIN_ID,
          "✅ Buyurtma tasdiqlandi!\n\n" +
            `👤 Xaridor: ${result.request.firstName}\n` +
            `👑 Tarif: ${result.request.plan}\n\n` +
            "Endi Premium kodni shu yerga yuboring:",
        );
      } else {
        await bot.sendMessage(
          result.request.telegramId,
          "❌ Premium so'rovingiz rad etildi. Administrator bilan bog'laning.",
        );
      }

      await bot.answerCallbackQuery(query.id, {
        text:
          decision === "approve"
            ? "Tasdiqlandi! Kodni yuboring."
            : "Rad etildi!",
      });

      await bot.editMessageReplyMarkup(
        { inline_keyboard: [] },
        {
          chat_id: query.message.chat.id,
          message_id: query.message.message_id,
        },
      );
    }
  } catch (error) {
    console.error("Telegram xatosi:", error.message);

    await bot
      .answerCallbackQuery(query.id, {
        text: "Xatolik yuz berdi!",
        show_alert: true,
      })
      .catch(() => {});
  }
});

// BOT XATOLIKLARI
bot.on("polling_error", (error) => {
  console.error("Polling xatosi:", error.message);
});

console.log("💚 A'Shop Family bot ishga tushdi!");
