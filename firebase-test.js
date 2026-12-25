const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const serviceAccount = require("./serviceAccountKey.json");

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();

async function test() {
  try {
    const collections = await db.listCollections();

    console.log("✅ Firebase Admin muvaffaqiyatli ulandi!");
    console.log(
      "Collections:",
      collections.map((item) => item.id),
    );
  } catch (error) {
    console.error("Firebase xatosi:", error.message);
    process.exitCode = 1;
  }
}

test();
