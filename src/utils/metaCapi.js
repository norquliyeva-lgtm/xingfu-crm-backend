"use strict";
/**
 * Meta (Facebook) Conversions API (CAPI) util.
 * Lead CRM'ga saqlangandan so'ng, shu modul "Lead" hodisasini
 * Meta Graph API'ga yuboradi — brauzerdagi Pixel bilan bir xil
 * event_id orqali deduplikatsiya qilinadi.
 *
 * Hujjat: https://developers.facebook.com/docs/marketing-api/conversions-api
 */
const { hashPhone, hashName } = require("./hash");

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v19.0";

function getCredentials() {
  const pixelId = process.env.META_PIXEL_ID;
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixelId || !accessToken) {
    throw new Error(
      "META_PIXEL_ID yoki META_CAPI_ACCESS_TOKEN .env faylida topilmadi. CAPI so'rovi yuborilmadi."
    );
  }
  return { pixelId, accessToken };
}

/**
 * Bitta "Lead" hodisasi uchun Meta CAPI payload'ini quradi.
 * @param {Object} p
 * @param {string} p.name        - lead ismi (hashlanadi -> fn)
 * @param {string} p.phone       - lead telefoni (hashlanadi -> ph)
 * @param {string} p.eventId     - saytdagi Pixel chaqiruvi bilan bir xil event_id (deduplikatsiya uchun)
 * @param {string} [p.fbp]       - _fbp cookie qiymati (agar sayt yuborgan bo'lsa)
 * @param {string} [p.fbc]       - _fbc cookie qiymati (agar sayt yuborgan bo'lsa)
 * @param {string} [p.ip]        - mijozning IP manzili
 * @param {string} [p.userAgent] - mijozning brauzer user-agent'i
 * @param {string} [p.sourceUrl] - ariza yuborilgan sahifa manzili (event_source_url)
 */
function buildLeadEventPayload({ name, phone,
