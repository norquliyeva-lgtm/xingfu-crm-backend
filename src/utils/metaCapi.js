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
function buildLeadEventPayload({ name, phone, eventId, fbp, fbc, ip, userAgent, sourceUrl }) {
  const userData = {};

  const ph = hashPhone(phone);
  if (ph) userData.ph = [ph]; // Meta har bir maydon uchun hashlangan qiymatlar massivini kutadi
  const fn = hashName(name);
  if (fn) userData.fn = [fn];
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  if (ip) userData.client_ip_address = ip;
  if (userAgent) userData.client_user_agent = userAgent;

  const event = {
    event_name: "Lead",
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    // action_source so'ralgan ro'yxatda yo'q edi, lekin Meta buni MAJBURIY maydon
    // sifatida talab qiladi — bo'lmasa, API so'rovi xato bilan qaytadi.
    action_source: "website",
    user_data: userData,
  };
  if (sourceUrl) event.event_source_url = sourceUrl;

  return { data: [event] };
}

/**
 * "Lead" hodisasini Meta Graph API'ga yuboradi.
 * Controller buni orqa fonda (await qilmasdan javobni to'xtatmay) chaqiradi.
 */
async function sendLeadEvent(params) {
  const { pixelId, accessToken } = getCredentials();
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(
    accessToken
  )}`;
  const payload = buildLeadEventPayload(params);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Meta CAPI xatosi (HTTP ${res.status}): ${JSON.stringify(json)}`);
    err.status = res.status;
    err.response = json;
    throw err;
  }
  return json;
}

module.exports = { buildLeadEventPayload, sendLeadEvent };
