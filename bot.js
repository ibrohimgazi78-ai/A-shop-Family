const path = require("path");
const crypto = require("crypto");

require("dotenv").config({
  path: path.resolve(__dirname, ".env"),
});

const TelegramBot = require("node-telegram-bot-api");

const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const serviceAccount = require("./serviceAccountKey.json");

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();

const token = process.env.BOT_TOKEN?.trim();
const ADMIN_ID = process.env.ADMIN_ID;

if (!token) {
  console.error("BOT_TOKEN topilmadi!");
  process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

const plans = {
  10: { name: "10 kunlik Premium", days: 10 },
  15: { name: "15 kunlik Premium", days: 15 },
  365: { name: "1 yillik Premium", days: 365 },
};

const menu = {
  reply_markup: {
    keyboard: [["👑 Premium tariflar"], ["🛍 Do'kon haqida"], ["📞 Yordam"]],
    resize_keyboard: true,
  },
};

bot.onText(/^\/start$/, (msg) => {
  bot.sendMessage(msg.chat.id, "💚 A'Shop Family botiga xush kelibsiz!", menu);
});

bot.onText(/^\/id$/, (msg) => {
  bot.sendMessage(msg.chat.id, `Telegram ID: ${msg.from.id}`);
});

bot.on("message", (msg) => {
  if (!msg.text || msg.text.startsWith("/")) return;

  if (msg.text === "👑 Premium tariflar") {
    bot.sendMessage(msg.chat.id, "👑 Premium tarifini tanlang:", {
      reply_markup: {
        inline_keyboard: [
          [{ text: "💎 10 kunlik", callback_data: "plan:10" }],
          [{ text: "💎 15 kunlik", callback_data: "plan:15" }],
          [{ text: "💎 1 yillik", callback_data: "plan:365" }],
        ],
      },
    });
  }

  if (msg.text === "🛍 Do'kon haqida") {
    bot.sendMessage(msg.chat.id, "🛍 A'Shop Family — onlayn do'kon!");
  }

  if (msg.text === "📞 Yordam") {
    bot.sendMessage(msg.chat.id, "📞 Administratorga murojaat qiling.");
  }
});

bot.on("callback_query", async (query) => {
  try {
    const data = query.data || "";

    // XARIDOR TARIF TANLADI
    if (data.startsWith("plan:")) {
      const planId = data.split(":")[1];
      const plan = plans[planId];

      if (!plan) return;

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

    // ADMIN TASDIQLASHI YOKI RAD ETISHI
    if (data.startsWith("admin:")) {
      if (String(query.from.id) !== String(ADMIN_ID)) {
        return bot.answerCallbackQuery(query.id, {
          text: "Bu amal faqat administrator uchun!",
          show_alert: true,
        });
      }

      const [, decision, requestId] = data.split(":");

      if (!["approve", "reject"].includes(decision) || !requestId) {
        return bot.answerCallbackQuery(query.id, {
          text: "Noto'g'ri so'rov.",
        });
      }

      const requestRef = db.collection("premium_requests").doc(requestId);

      const result = await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(requestRef);

        if (!snapshot.exists) {
          return { ok: false, reason: "So'rov topilmadi." };
        }

        const request = snapshot.data();

        if (request.status !== "pending") {
          return { ok: false, reason: "Bu so'rov oldin ko'rib chiqilgan." };
        }

        const newStatus = decision === "approve" ? "approved" : "rejected";

        transaction.update(requestRef, {
          status: newStatus,
          reviewedAt: FieldValue.serverTimestamp(),
          reviewedBy: ADMIN_ID,
        });

        return { ok: true, request };
      });

      if (!result.ok) {
        return bot.answerCallbackQuery(query.id, {
          text: result.reason,
          show_alert: true,
        });
      }

      if (decision === "approve") {
        await bot.sendMessage(
          result.request.telegramId,
          "✅ To'lovingiz administrator tomonidan tasdiqlandi!",
        );
      } else {
        await bot.sendMessage(
          result.request.telegramId,
          "❌ Premium so'rovingiz rad etildi. Administrator bilan bog'laning.",
        );
      }

      await bot.answerCallbackQuery(query.id, {
        text: decision === "approve" ? "Tasdiqlandi!" : "Rad etildi!",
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
    console.error("Xatolik:", error.message);

    await bot
      .answerCallbackQuery(query.id, {
        text: "Xatolik yuz berdi!",
        show_alert: true,
      })
      .catch(() => {});
  }
});

bot.on("polling_error", (error) => {
  console.error("Telegram xatosi:", error.message);
});

console.log("💚 A'Shop Family bot ishga tushdi!");
