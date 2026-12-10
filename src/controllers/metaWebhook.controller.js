"use strict";
const crypto = require("crypto");
const leadsRepository = require("../repositories/leads.repository");

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v19.0";
const SOURCE_LABEL = "Facebook";

function verifySubscription(req, res) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    console.log("[meta-webhook] Tasdiqlash so'rovi muvaffaqiyatli.");
    return res.status(200).send(challenge);
  }
  console.warn("[meta-webhook] Tasdiqlash so'rovi rad etildi (hub.verify_token mos kelmadi).");
  return res.sendStatus(403);
}

function isValidSignature(req) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) return true;

  const signatureHeader = req.headers["x-hub-signature-256"];
  if (!signatureHeader || !req.rawBody) return false;

  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(req.rawBody).digest("hex");

  try {
    return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
  } catch {
    return false;
  }
}

async function receiveNotification(req, res) {
  if (!isValidSignature(req)) {
    console.warn("[meta-webhook] Imzo (signature) tekshiruvidan o'tmadi — so'rov e'tiborsiz qoldirildi.");
    return res.sendStatus(403);
  }
  if (!process.env.META_APP_SECRET) {
    console.warn("[meta-webhook] META_APP_SECRET sozlanmagan — imzo tekshiruvisiz ishlayapti.");
  }

  res.sendStatus(200);

  const body = req.body || {};
  if (body.object !== "page") return;

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== "leadgen") continue;
      const leadgenId = change.value && change.value.leadgen_id;
      if (!leadgenId) continue;

      processLeadgenInBackground(leadgenId, change.value).catch((err) => {
        console.error(`[meta-webhook] leadgen_id=${leadgenId} ishlov berishda xatolik:`, err.message);
      });
    }
  }
}

function fieldValue(fieldData, key) {
  const match = (fieldData || []).find((f) => f.name === key);
  return match && Array.isArray(match.values) && match.values.length ? String(match.values[0]) : "";
}

async function fetchLeadFromGraphApi(leadgenId) {
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error(
      "META_PAGE_ACCESS_TOKEN .env'da topilmadi — Graph API'dan lead ma'lumotini olib bo'lmadi."
    );
  }
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${leadgenId}?access_token=${encodeURIComponent(
    accessToken
  )}`;
  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Graph API xatosi (HTTP ${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function processLeadgenInBackground(leadgenId, webhookValue) {
  const data = await fetchLeadFromGraphApi(leadgenId);
  const fieldData = data.field_data || [];

  const name = fieldValue(fieldData, "full_name") || fieldValue(fieldData, "first_name");
  const phone = fieldValue(fieldData, "phone_number");

  const knownKeys = new Set(["full_name", "first_name", "last_name", "phone_number", "email"]);
  const extraAnswers = fieldData
    .filter((f) => !knownKeys.has(f.name))
    .map((f) => `${f.name}: ${(f.values || []).join(", ")}`)
    .join(" | ");

  if (!name || !phone) {
    console.error(
      `[meta-webhook] leadgen_id=${leadgenId} uchun name/phone topilmadi. Xom field_data:`,
      JSON.stringify(fieldData)
    );
  }

  const now = Date.now();
  const noteParts = [
    "Facebook Instant Form orqali avtomatik ariza.",
    extraAnswers && `Javoblar: ${extraAnswers}`,
    "(Izoh: bu yerga Meta CAPI hodisasi ataylab yuborilmaydi — Instant Form " +
      "arizasini Meta reklama natijasi sifatida allaqachon o'zi hisoblaydi.)",
  ].filter(Boolean);

  const lead = {
    id: "fb" + leadgenId,
    name: name || "(Ism ko'rsatilmagan)",
    phone: phone || "",
    schedulePref: undefined,
    locationStatus: undefined,
    source: SOURCE_LABEL,
    stage: "new",
    notes: [{ t: now, text: noteParts.join(" ") }],
    meta: {
      metaLeadgenId: leadgenId,
      metaFormId: data.form_id,
      metaAdId: (webhookValue && webhookValue.ad_id) || undefined,
      capiStatus: "not_applicable",
    },
    createdAt: now,
    updatedAt: now,
  };

  await leadsRepository.addLead(lead);
  console.log(`[meta-webhook] Lead ${lead.id} (${lead.name}) CRM'ga qo'shildi.`);
}

module.exports = { verifySubscription, receiveNotification };
