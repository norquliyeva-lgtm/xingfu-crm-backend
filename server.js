"use strict";
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const corsOptions = require("./src/config/cors");
const leadsRoutes = require("./src/routes/leads.routes");

const app = express();

// Nginx/Cloudflare/Render/Railway kabi proksi orqasida ishga tushirsangiz,
// req.ip'ni (va rate-limit'ni) to'g'ri ishlashi uchun kerak. `true` qo'ymang —
// bu HAR QANDAY X-Forwarded-For sarlavhasiga ishonish degani va mijoz uni
// soxtalashtirib (spoof) rate-limit'ni chetlab o'tishi mumkin. Buning o'rniga
// server oldida nechta proksi qatlami borligini aniq ko'rsating:
//   - 1 ta proksi (Render/Railway/Heroku-uslub, yoki to'g'ridan-to'g'ri Nginx) -> 1
//   - Cloudflare + Nginx kabi 2 qatlam -> 2
// Proksisiz, to'g'ridan-to'g'ri internetga ochiq bo'lsa, bu qatorni butunlay
// o'chirib tashlang (shunda req.ip ulanishning haqiqiy manzili bo'ladi).
app.set("trust proxy", 1);

app.use(express.json({ limit: "20kb" }));
app.use(cors(corsOptions));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api/leads", leadsRoutes);

app.use((_req, res) => res.status(404).json({ success: false, error: "Topilmadi." }));

// CORS va boshqa xatolarni toza JSON ko'rinishida qaytarish uchun.
app.use((err, _req, res, _next) => {
  if (err && err.message && err.message.startsWith("CORS:")) {
    return res.status(403).json({ success: false, error: err.message });
  }
  console.error(err);
  res.status(500).json({ success: false, error: "Server xatosi." });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Xingfu Academy CRM backend ${PORT}-portda ishga tushdi.`);
});

module.exports = app;
