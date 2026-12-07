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
 *   → "Generate new private key" → yuklab olingan faylni serverga joylashtiring.
 *
 * SHU FAYLNI HECH QACHON frontend'ga, Git repozitoriyaga yoki boshqa birov bilan
 * baham ko'rmang — u butun Firebase loyihangizga to'liq (administrator) huquq beradi.
 *
 * .env faylida shu faylga TO'LIQ yo'lni ko'rsating:
 *   GOOGLE_APPLICATION_CREDENTIALS=/full/path/to/serviceAccountKey.json
 *
 * Agar bu o'zgaruvchi sozlanmagan bo'lsa — hammasi baribir ishlayveradi, faqat
 * Firestore'ga yozilmaydi: leadlar mahalliy data/leads.json fayliga saqlanadi va
 * backend shu haqda ogohlantirib turadi.
 */
let firestore = null;
let initTried = false;

function getFirestore() {
  if (initTried) return firestore;
  initTried = true;

  const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!keyPath) {
    console.warn(
      "[firebase] GOOGLE_APPLICATION_CREDENTIALS .env faylida ko'rsatilmagan — " +
        "leadlar FAQAT mahalliy faylga saqlanadi, Firestore'ga (demak CRM'ga avtomatik) yozilmaydi."
    );
    return null;
  }

  try {
    // eslint-disable-next-line global-require
    const admin = require("firebase-admin");
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
      });
    }
    firestore = admin.firestore();
    console.log("[firebase] Firestore'ga muvaffaqiyatli ulanildi.");
  } catch (err) {
    console.error(
      "[firebase] Firestore'ga ulanishda xatolik (GOOGLE_APPLICATION_CREDENTIALS faylini tekshiring):",
      err.message
    );
    firestore = null;
  }
  return firestore;
}

module.exports = { getFirestore };
