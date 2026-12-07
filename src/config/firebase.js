"use strict";
/**
 * Firebase Admin SDK orqali Firestore'ga ulanish.
 *
 * Bu backend yozgan har bir yangi lead shu yerdagi Firestore'ga ham yoziladi —
 * va CRM (Netlify'da yoki boshqa joyda joylashtirilgan) xuddi shu Firestore'ni
 * "tinglab" (onSnapshot) turgani uchun, yangi ariza CRM ekranida HECH QANDAY
 * qo'shimcha so'rovsiz, avtomatik va darhol paydo bo'ladi.
 *
 * Kerakli narsa: Firebase konsolida "Service account" kaliti (JSON fayl).
 *   Firebase Console → Project settings (tishli g'ildirakcha) → Service accounts
 *   → "Generate new private key".
 *
 * SHU FAYLNI HECH QACHON frontend'ga, Git repozitoriyaga yoki boshqa birov bilan
 * baham ko'rmang — u butun Firebase loyihangizga to'liq (administrator) huquq beradi.
 *
 * Buni serverga ikki xil usulda berish mumkin (ikkalasi ham qo'llab-quvvatlanadi,
 * qaysi birini sozlasangiz o'shani ishlatadi):
 *
 *   A) Render/Railway kabi platformalarda, qayerda faqat oddiy matn (KEY=VALUE)
 *      ko'rinishidagi Environment Variables bo'lsa (fayl yuklash imkoni yo'q):
 *      service-account JSON faylini TO'LIQ matnini ochib, bir butun qator
 *      qilib (JSON.stringify bilan "siqilgan" holda ham bo'laveradi) shu
 *      o'zgaruvchiga joylashtiring:
 *        FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...", ...}
 *
 *   B) Fayl tizimiga ega serverlarda (yoki Render'ning "Secret Files"
 *      bo'limida, yoki o'z VPS'ingizda), faylni serverga joylashtirib, unga
 *      TO'LIQ yo'lni ko'rsating:
 *        GOOGLE_APPLICATION_CREDENTIALS=/full/path/to/serviceAccountKey.json
 *
 * Ikkalasi ham sozlanmasa — hammasi baribir ishlayveradi, faqat Firestore'ga
 * yozilmaydi: leadlar mahalliy data/leads.json fayliga saqlanadi va backend
 * shu haqda ogohlantirib turadi.
 */
let firestore = null;
let initTried = false;

function buildCredential(admin) {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    console.log("[firebase][diag] FIREBASE_SERVICE_ACCOUNT_JSON uzunligi:", rawJson.length);
    const serviceAccount = JSON.parse(rawJson); // xato bo'lsa tashqi catch ushlaydi
    console.log("[firebase][diag] JSON.parse OK. Kalitlar:", Object.keys(serviceAccount).join(", "));
    console.log(
      "[firebase][diag] private_key mavjudmi:",
      typeof serviceAccount.private_key,
      serviceAccount.private_key ? serviceAccount.private_key.length : "YO'Q"
    );
    return admin.credential.cert(serviceAccount);
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return admin.credential.applicationDefault();
  }
  return null; // ikkalasi ham yo'q
}

function getFirestore() {
  if (initTried) return firestore;
  initTried = true;

  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.warn(
      "[firebase] FIREBASE_SERVICE_ACCOUNT_JSON yoki GOOGLE_APPLICATION_CREDENTIALS .env'da " +
        "ko'rsatilmagan — leadlar FAQAT mahalliy faylga saqlanadi, Firestore'ga (demak CRM'ga " +
        "avtomatik) yozilmaydi."
    );
    return null;
  }

  try {
    // eslint-disable-next-line global-require
    const admin = require("firebase-admin");
    console.log(
      "[firebase][diag] admin.apps turi:",
      typeof admin.apps,
      Array.isArray(admin.apps) ? "array, uzunligi=" + admin.apps.length : admin.apps
    );
    if (!admin.apps.length) {
      const credential = buildCredential(admin);
      console.log("[firebase][diag] credential qurildi, initializeApp chaqirilmoqda...");
      admin.initializeApp({ credential });
    }
    firestore = admin.firestore();
    console.log("[firebase] Firestore'ga muvaffaqiyatli ulanildi.");
  } catch (err) {
    console.error(
      "[firebase] Firestore'ga ulanishda xatolik (FIREBASE_SERVICE_ACCOUNT_JSON / " +
        "GOOGLE_APPLICATION_CREDENTIALS qiymatini tekshiring):",
      err.message
    );
    console.error("[firebase][diag] STACK:", err.stack);
    firestore = null;
  }
  return firestore;
}

module.exports = { getFirestore };
