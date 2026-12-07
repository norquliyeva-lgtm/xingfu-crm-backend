"use strict";
/**
 * Meta Conversions API uchun hash yordamchilari.
 * Meta talabi: user_data ichidagi shaxsiy maydonlar (telefon, ism va h.k.)
 * SHA-256 bilan, kichik harf (lowercase) va bo'shliqsiz (trim) holatda hashlanishi kerak.
 */
const crypto = require("crypto");

function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value), "utf8").digest("hex");
}

/**
 * Telefon raqamini Meta formatiga keltiradi: faqat raqamlar, mamlakat kodi bilan, "+"siz.
 * Masalan: "+998 90 123 45 67" -> "998901234567"
 *
 * Agar raqam mamlakat kodisiz 9 ta raqamdan iborat bo'lsa (odatiy O'zbekiston
 * mobil format, masalan "901234567"), oldiga "998" qo'shiladi. Agar biznesingiz
 * boshqa davlatlar raqamlarini ham qabul qilsa, shu qatorni o'zgartiring yoki
 * frontendda (Lovable sahifasida) raqamni har doim to'liq xalqaro formatda
 * ("+998...") yuborishni talab qiling.
 */
function normalizePhone(rawPhone) {
  if (!rawPhone) return "";
  let digits = String(rawPhone).replace(/\D/g, "");
  if (digits.length === 9) digits = "998" + digits; // ixtiyoriy UZ-ga moslashtirish, kerak bo'lmasa o'chiring
  return digits;
}

function hashPhone(rawPhone) {
  const digits = normalizePhone(rawPhone);
  return digits ? sha256Hex(digits) : undefined;
}

/**
 * Ism maydonini Meta formatiga keltiradi: kichik harf, bosh/oxiridagi bo'shliqlarsiz.
 */
function normalizeName(rawName) {
  if (!rawName) return "";
  return String(rawName).trim().toLowerCase();
}

function hashName(rawName) {
  const normalized = normalizeName(rawName);
  return normalized ? sha256Hex(normalized) : undefined;
}

module.exports = { sha256Hex, normalizePhone, hashPhone, normalizeName, hashName };
