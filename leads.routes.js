"use strict";
const express = require("express");
const rateLimit = require("express-rate-limit");
const leadsController = require("../controllers/leads.controller");

const router = express.Router();

// Ommaviy (public) ariza endpointi — spam/bot hujumlaridan asosiy himoya.
// Kerak bo'lsa limitni o'zgartiring yoki olib tashlang.
const leadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 daqiqa
  max: 20, // bir IP'dan daqiqasiga eng ko'pi bilan 20 ta ariza
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Juda ko'p so'rov yuborildi. Birozdan keyin qayta urinib ko'ring." },
});

router.post("/", leadLimiter, leadsController.createLead);
router.get("/", leadsController.listLeads); // ixtiyoriy: tekshirish/CRM uchun

module.exports = router;
