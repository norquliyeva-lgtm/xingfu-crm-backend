"use strict";
const { randomUUID } = require("crypto");
const leadsRepository = require("../repositories/leads.repository");
const metaCapi = require("../utils/metaCapi");
const { genLeadId } = require("../utils/id");

// CRM'dagi SOURCES ro'yxatidan ("Facebook","Instagram","Telegram","Tavsiya",
// "Sayt","Qo'ng'iroq","Ko'cha reklamasi","Boshqa") — Lovable orqali kelgan
// barcha arizalar shu manba bilan belgilanadi.
const SOURCE_LABEL = "Sayt";

function getClientIp(req) {
  // Agar server Nginx/Cloudflare/Render kabi proksi orqasida ishlasa,
  // server.js'da app.set("trust proxy", true) o'rnatilgan — shunda
  // req.ip X-Forwarded-For'dan haqiqiy mijoz IP'sini oladi.
  return req.ip;
}

/**
 * POST /api/leads
 * Lovable landing saytidan kelgan arizani qabul qiladi, CRM lead
 * formatiga mos holda saqlaydi va Meta CAPI'ga "Lead" hodisasini
 * orqa fonda (background) yuboradi.
 */
async function createLead(req, res) {
  const body = req.body || {};
  const name = String(body.name || "").trim();
  const phone = String(body.phone || "").trim();
  const schedulePreference = String(body.schedule_preference || "").trim();
  const locationStatus = String(body.location_status || "").trim();
  const fbp = body.fbp ? String(body.fbp) : undefined;
  const fbc = body.fbc ? String(body.fbc) : undefined;
  // event_id bo'lmasa ham leadni yo'qotmaymiz — faqat CAPI-Pixel deduplikatsiyasi
  // ishlamay qoladi, shuning uchun zaxira ID yaratamiz va ogohlantiramiz.
  const eventIdProvided = Boolean(body.event_id);
  const eventId = eventIdProvided ? String(body.event_id) : randomUUID();

  if (!name || !phone) {
    return res.status(400).json({ success: false, error: "`name` va `phone` majburiy maydonlar." });
  }
  if (!eventIdProvided) {
    console.warn(`[leads] event_id kelmadi (lead: ${name}) — zaxira ID ishlatildi: ${eventId}`);
  }

  const now = Date.now();
  const noteParts = [
    "Lovable saytidan avtomatik ariza.",
    schedulePreference && `Qulay vaqt: ${schedulePreference}`,
    locationStatus && `Joylashuv holati: ${locationStatus}`,
  ].filter(Boolean);

  const lead = {
    id: genLeadId(),
    name,
    phone,
    schedulePref: schedulePreference || undefined, // CRM forma maydoni (schedulePref) bilan bir xil nom
    locationStatus: locationStatus || undefined,
    source: SOURCE_LABEL,
    stage: "new", // CRM STAGES ro'yxatida "new" = "Yangi lead"
    notes: [{ t: now, text: noteParts.join(" ") }],
    meta: { eventId, fbp, fbc, capiStatus: "pending" },
    createdAt: now,
    updatedAt: now,
  };

  try {
    await leadsRepository.addLead(lead);
  } catch (err) {
    console.error("[leads] Saqlashda xatolik:", err);
    return res.status(500).json({ success: false, error: "Leadni saqlab bo'lmadi." });
  }

  // Mijozga (Lovable saytiga) darhol javob qaytaramiz.
  res.status(201).json({ success: true, id: lead.id });

  // --- Orqa fonda: Meta Conversions API'ga "Lead" hodisasini yuborish ---
  // Bu await qilinmaydi — Lovable saytidagi foydalanuvchi Meta javobini kutib turmaydi.
  sendCapiInBackground(lead, {
    ip: getClientIp(req),
    userAgent: req.headers["user-agent"],
    sourceUrl: req.headers.referer || req.headers.origin,
  });
}

async function sendCapiInBackground(lead, { ip, userAgent, sourceUrl }) {
  try {
    const result = await metaCapi.sendLeadEvent({
      name: lead.name,
      phone: lead.phone,
      eventId: lead.meta.eventId,
      fbp: lead.meta.fbp,
      fbc: lead.meta.fbc,
      ip,
      userAgent,
      sourceUrl,
    });
    await leadsRepository.updateLead(lead.id, {
      meta: { ...lead.meta, capiStatus: "sent", capiResponse: result },
    });
    console.log(`[CAPI] Lead ${lead.id} uchun 'Lead' hodisasi Meta'ga yuborildi.`);
  } catch (err) {
    await leadsRepository.updateLead(lead.id, {
      meta: { ...lead.meta, capiStatus: "failed", capiError: err.message },
    });
    console.error(`[CAPI] Lead ${lead.id} uchun Meta'ga yuborishda xatolik: ${err.message}`);
  }
}

/**
 * GET /api/leads
 * Ixtiyoriy yordamchi endpoint: saqlangan leadlarni ko'rish/tekshirish uchun
 * (masalan test qilishda, yoki CRM frontend'ini shu API'ga ulaganda).
 */
async function listLeads(_req, res) {
  try {
    const leads = await leadsRepository.getAllLeads();
    res.json({ success: true, leads });
  } catch (err) {
    console.error("[leads] O'qishda xatolik:", err);
    res.status(500).json({ success: false, error: "Leadlarni o'qib bo'lmadi." });
  }
}

module.exports = { createLead, listLeads };
