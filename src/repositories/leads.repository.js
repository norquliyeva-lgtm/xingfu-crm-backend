"use strict";
/**
 * Leadlarni ikki joyga yozadigan saqlash qatlami:
 *
 *  1) Mahalliy JSON fayl (data/leads.json) — har doim, tezkor, hech qanday
 *     tashqi bog'liqlikka muhtoj emas. Shu fayl asosida GET /api/leads ishlaydi.
 *  2) Firestore (agar src/config/firebase.js'da sozlangan bo'lsa) — CRM aynan
 *     shu yerni "tinglab" turadi, shuning uchun bu yerga yozilgan har bir lead
 *     CRM ekranida avtomatik, darhol paydo bo'ladi.
 *
 * Firestore yozuvi "eng yaxshi urinish" (best-effort) tarzida ishlaydi: agar u
 * muvaffaqiyatsiz tugasa (masalan hali sozlanmagan yoki internet uzilgan),
 * lead baribir mahalliy faylda xavfsiz saqlanib qoladi — faqat CRM'ga
 * avtomatik yetib bormaydi, log'da esa xatolik yoziladi.
 */
const fs = require("fs/promises");
const path = require("path");
const { getFirestore } = require("../config/firebase");

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const DATA_FILE = path.join(DATA_DIR, "leads.json");

// Bir vaqtda kelgan ko'p so'rovlar faylni buzib qo'ymasligi uchun navbat (queue).
let writeQueue = Promise.resolve();

async function ensureFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, "[]", "utf8");
  }
}

async function readAll() {
  await ensureFile();
  const raw = await fs.readFile(DATA_FILE, "utf8");
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(leads) {
  writeQueue = writeQueue.catch(() => {}).then(() =>
    fs.writeFile(DATA_FILE, JSON.stringify(leads, null, 2), "utf8")
  );
  return writeQueue;
}

async function writeToFirestore(id, data) {
  const firestore = getFirestore();
  if (!firestore) return; // sozlanmagan — jim o'tkazib yuboramiz, xato emas
  try {
    // {merge:true}: CRM yoki boshqa jarayon shu hujjatga qo'shgan maydonlarni
    // (masalan CRM'dan qo'lda o'zgartirilgan bosqich/izoh) ustidan yozib
    // yubormaslik uchun.
    await firestore.collection("leads").doc(id).set(data, { merge: true });
  } catch (err) {
    console.error(`[firebase] Lead ${id} ni Firestore'ga yozishda xatolik:`, err.message);
  }
}

async function addLead(lead) {
  const leads = await readAll();
  leads.push(lead);
  await writeAll(leads);
  const { id, ...data } = lead;
  await writeToFirestore(id, data);
  return lead;
}

async function updateLead(id, patch) {
  const leads = await readAll();
  const idx = leads.findIndex((l) => l.id === id);
  if (idx === -1) return null;
  leads[idx] = { ...leads[idx], ...patch };
  await writeAll(leads);
  await writeToFirestore(id, patch);
  return leads[idx];
}

async function getAllLeads() {
  return readAll();
}

module.exports = { addLead, updateLead, getAllLeads };
