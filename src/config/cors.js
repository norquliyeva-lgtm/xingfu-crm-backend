"use strict";
/**
 * .env faylidagi ALLOWED_ORIGINS qiymatini vergul bilan ajratilgan
 * domenlar ro'yxatiga aylantiradi, masalan:
 *   ALLOWED_ORIGINS=https://speak-chinese-confidently.lovable.app,https://xingfuacademy.uz
 */
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // origin bo'lmasa (Postman, server-ichidagi so'rov, curl) — ruxsat beramiz.
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error(`CORS: "${origin}" domeniga ruxsat berilmagan.`));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
  maxAge: 86400,
};

module.exports = corsOptions;
