# Xingfu Academy — Leads API + Meta CAPI backend

Lovable landing saytidan keladigan arizalarni qabul qiladigan kichik
Express.js backend. Har bir ariza:

1. `POST /api/leads` orqali qabul qilinadi va darhol saqlanadi (status: `new` / "Yangi")
   — ham mahalliy faylga, ham Firestore'ga (agar sozlangan bo'lsa), shu orqali
   CRM'da (Netlify) avtomatik va real vaqtda ko'rinadi;
2. Mijozga javob qaytarilgach, **orqa fonda** Meta Conversions API'ga `Lead`
   hodisasi sifatida yuboriladi (brauzerdagi Pixel bilan bir xil `event_id`
   orqali deduplikatsiya qilinadi).

## Ishga tushirish

```bash
npm install
cp .env.example .env
# .env faylini oching va META_PIXEL_ID, META_CAPI_ACCESS_TOKEN,
# ALLOWED_ORIGINS, GOOGLE_APPLICATION_CREDENTIALS qiymatlarini to'ldiring
npm start
```

Server standart holda `http://localhost:3000` da ishlaydi.
Tekshirish: `GET /health` → `{"ok": true}`.

## Loyiha tuzilishi

```
server.js                          Express ilovasi, CORS, marshrutlarni ulash
src/config/cors.js                 ALLOWED_ORIGINS asosida CORS sozlamasi
src/routes/leads.routes.js         POST/GET /api/leads marshrutlari + rate-limit
src/controllers/leads.controller.js  Validatsiya, CRM formatiga moslash, CAPI chaqiruvi
src/utils/metaCapi.js              CAPI payload va Graph API'ga yuborish ("CAPI util")
src/utils/hash.js                  Telefon/ism uchun SHA-256 normalizatsiya
src/utils/id.js                    CRM uslubidagi lead ID generatori
src/repositories/leads.repository.js  Saqlash: data/leads.json (har doim) + Firestore (sozlansa)
src/config/firebase.js             Firebase Admin SDK ulanishi (Firestore)
```

## POST /api/leads

So'rov tanasi (Lovable sayti yuboradi):

```json
{
  "name": "Dilnoza Karimova",
  "phone": "+998901234567",
  "schedule_preference": "Kechki guruh, Du-Chor-Ju",
  "location_status": "Toshkentda",
  "event_id": "lead_1733571234567",
  "fbp": "fb.1.1699999999.123456789",
  "fbc": "fb.1.1699999999.AbCdEfGhIj"
}
```

Javob:

```json
{ "success": true, "id": "xlh3k2p9a" }
```

`name` va `phone` majburiy; qolganlari ixtiyoriy. `event_id` kelmasa,
lead baribir saqlanadi — faqat CAPI-Pixel deduplikatsiyasi ishlamaydi
(shu sabab, uni Lovable tarafida albatta yuborish tavsiya etiladi).

### Lovable (frontend) tomonidan chaqirish — namuna

Meta Pixel'ning brauzerdagi `fbq('track', 'Lead', ...)` chaqiruvi bilan
**aynan bir xil** `eventId`dan foydalaning — aks holda CAPI deduplikatsiyasi
ishlamaydi:

```js
const eventId = `lead_${Date.now()}`;

// 1) Brauzer Pixel'i (agar saytda allaqachon o'rnatilgan bo'lsa)
fbq('track', 'Lead', {}, { eventID: eventId });

// 2) Backend'ga ariza
await fetch('https://sizning-backend-domeningiz.uz/api/leads', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name,
    phone,
    schedule_preference: schedulePreference,
    location_status: locationStatus,
    event_id: eventId,
    fbp: getCookie('_fbp'),
    fbc: getCookie('_fbc'),
  }),
});
```

## CRM (Xingfu_Academy_CRM.html) bilan bog'lash: Firebase/Firestore arxitekturasi

CRM endi Netlify'da (yoki boshqa oddiy static-hosting'da) joylashtiriladi va
ma'lumotlarni **Firebase Firestore**'da saqlaydi — barcha qurilmalarda real
vaqtda sinxron. Bu backend har bir yangi leadni **xuddi shu Firestore'ga**
yozadi, shuning uchun CRM uni hech qanday qo'shimcha so'rovsiz (fetch/polling),
avtomatik va darhol ko'radi (Firestore'ning `onSnapshot` real-vaqt mexanizmi
orqali).

**Nega to'g'ridan-to'g'ri `fetch` emas, aynan Firestore?** Agar CRM claude.ai
artifact havolasi orqali ochilsa, brauzer xavfsizlik siyosati tashqi domenga
`fetch` yuborishni butunlay bloklaydi. Firestore esa Google'ning o'z
protokoli (WebSocket asosida) orqali ishlaydi va CRM qayerda joylashtirilgan
bo'lmasin (Netlify, boshqa server yoki hatto claude.ai'dan tashqarida)
barqaror ishlaydi — shu bilan birga, bir nechta xodim bir vaqtning o'zida
turli qurilmalarda bir xil ma'lumotni ko'rishi ta'minlanadi.

### 1-qadam: Firebase loyihasini sozlash

1. [console.firebase.google.com](https://console.firebase.google.com) →
   **Add project** → nom bering (masalan `xingfu-academy-crm`) → yarating
   (Google Analytics shart emas, o'chirib qo'ysa ham bo'ladi).
2. **Build → Firestore Database** → **Create database** → *production mode*
   → eng yaqin mintaqani tanlang (masalan Mumbai/`asia-south1` yoki
   Frankfurt/`europe-west3`) → **Enable**.
3. **Build → Authentication** → **Get started** → **Sign-in method** →
   **Email/Password** → yoqing → **Save**.
4. **Authentication → Users** → **Add user** → CRM'dan foydalanadigan HAR
   BIR xodim uchun alohida email + parol kiriting.
5. **Project settings** (tishli g'ildirakcha) → **General** → **Your apps**
   → **`</>`** (Web) belgisi → ilovaga nom bering → **Register app** →
   ko'rsatilgan `firebaseConfig` obyektini nusxalab oling — bu **CRM HTML**
   fayliga (`FIREBASE_CONFIG` konstantasiga) joylashtiriladi.
6. **Firestore Database → Rules** bo'limiga o'ting va quyidagini joylashtirib
   **Publish** qiling:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /leads/{id}      { allow read, write: if request.auth != null; }
       match /students/{id}   { allow read, write: if request.auth != null; }
       match /groups/{id}     { allow read, write: if request.auth != null; }
       match /staff/{id}      { allow read, write: if request.auth != null; }
       match /attendance/{id} { allow read, write: if request.auth != null; }
       match /tx/{id}         { allow read, write: if request.auth != null; }
       match /tasks/{id}      { allow read, write: if request.auth != null; }
       match /{document=**}   { allow read, write: if false; }
     }
   }
   ```

   Bu qoida: faqat 4-qadamda yaratilgan hisoblar bilan tizimga kirgan
   xodimlar o'qiy/yoza oladi; boshqa hamma narsa (va bu yerda sanalmagan
   har qanday to'plam) butunlay yopiq.
7. **Project settings → Service accounts** → **Generate new private key** →
   yuklab olingan JSON faylni **shu backend serveringizga** joylashtiring
   (frontendga EMAS!) va `.env`dagi `GOOGLE_APPLICATION_CREDENTIALS`ga
   to'liq yo'lini yozing.

### 2-qadam: CRM faylini sozlash va Netlify'ga joylashtirish

`Xingfu_Academy_CRM.html` faylida (ichidagi `<script>` bo'limida)
`FIREBASE_CONFIG` konstantasini toping va 5-qadamda olingan qiymatlar bilan
to'ldiring, so'ng faylni Netlify'ga joylashtiring (masalan Netlify saytiga
shu bitta HTML faylni sudrab tashlash — "drag and drop" — orqali ham
bo'ladi). CRM ochilganda avval kirish (email/parol) ekranini so'raydi —
4-qadamda yaratilgan xodim hisoblaridan biri bilan kiriladi.

### 3-qadam: Backend'ni ishga tushirish

Yuqoridagi "Ishga tushirish" bo'limidagi kabi — faqat endi `.env`da
`GOOGLE_APPLICATION_CREDENTIALS` ham to'ldirilgan bo'lsin. Backend'ni
`ALLOWED_ORIGINS`ga **CRM domenini qo'shish SHART EMAS** — chunki CRM bu
backend'ga endi to'g'ridan-to'g'ri so'rov yubormaydi. `ALLOWED_ORIGINS`da
faqat `POST /api/leads` yuboradigan saytlar (Lovable va h.k.) qolishi kerak.

## Ishlab chiqarishga (production) chiqarishdan oldin

- `.env` faylini **hech qachon** git'ga qo'shmang (`.gitignore`da bor) —
  ayniqsa `GOOGLE_APPLICATION_CREDENTIALS` ko'rsatgan Firebase service-account
  JSON fayli: u butun Firebase loyihangizga to'liq (administrator) huquq beradi.
- `data/leads.json` — zaxira (backup) fayl-bazasi: Firestore vaqtincha
  ishlamasa ham lead yo'qolmasligi uchun. Asosiy, CRM ko'radigan manba —
  Firestore. Agar bir nechta server nusxasi ishlatsangiz va fayl-bazasi
  kerak bo'lmasa, `src/repositories/leads.repository.js`dagi mahalliy
  fayl qismini olib tashlashingiz ham mumkin — Firestore yozuvi mustaqil
  ishlayveradi.
- `express-rate-limit` orqali IP bo'yicha oddiy cheklov qo'yilgan
  (`src/routes/leads.routes.js`) — kerak bo'lsa qiymatlarni sozlang.
- Firestore xavfsizlik qoidalarini albatta yuqoridagi kabi auth-talab
  qiladigan holatda saqlang — aks holda har kim (konfiguratsiya ochiq
  bo'lgani uchun) o'quvchilar, to'lovlar va boshqa ma'lumotlarni o'qiy
  yoki o'zgartira oladi.
