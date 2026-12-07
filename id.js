"use strict";
// CRM'dagi (Xingfu_Academy_CRM.html) uid() funksiyasi bilan bir xil uslubdagi ID,
// shunda backend'da yaratilgan leadlar CRM'ning o'z yozuvlari bilan bir xil ko'rinadi.
function genLeadId() {
  return "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
module.exports = { genLeadId };
