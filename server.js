"use strict";
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const corsOptions = require("./src/config/cors");
const leadsRoutes = require("./src/routes/leads.routes");
const metaWebhookRoutes = require("./src/routes/metaWebhook.routes");

const app = express();

app.set("trust proxy", 1);

app.use(
  express.json({
    limit: "20kb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cors(corsOptions));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api/leads", leadsRoutes);
app.use("/api/webhooks/meta-leads", metaWebhookRoutes);

app.use((_req, res) => res.status(404).json({ success: false, error: "Topilmadi." }));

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
