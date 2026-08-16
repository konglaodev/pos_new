# ລະບົບຂາຍໜ້າຮ້ານ (POS)

ລະບົບ POS ຫຼາຍຮ້ານ — ຈັດການຂໍ້ມູນສິນຄ້າ, ສະຕັອກ, ການຂາຍ ແລະ ລາຍງານ.
ຮອງຮັບຫຼາຍຮ້ານໃນລະບົບດຽວ ພ້ອມກຳນົດອາຍຸການໃຊ້ງານແຕ່ລະຮ້ານໄດ້.
ສ້າງດ້ວຍ **Next.js 16 + Prisma + PostgreSQL** — ຂໍ້ມູນທັງໝົດຢູ່ໃນຖານຂໍ້ມູນອອນລາຍ.

> ⚠️ **ຕ້ອງມີອິນເຕີເນັດ** — ລະບົບອ່ານ-ຂຽນຖານຂໍ້ມູນອອນລາຍໂດຍກົງ.
> ຖ້າເນັດຂາດ ຫຼື ຖານຂໍ້ມູນລົ້ມ ຈະຂາຍບໍ່ໄດ້ຈົນກວ່າຈະກັບມາ.

## ເລີ່ມໃຊ້ງານ

```bash
npm install
cp .env.example .env.local     # ຕື່ມ DATABASE_URL
npx prisma db push             # ສ້າງຕາຕະລາງໃນ PostgreSQL
npm run dev
```

ເປີດ http://localhost:3000

ຕ້ອງມີ `DATABASE_URL` ຊີ້ໄປຫາ PostgreSQL — ໃຊ້ Prisma Postgres, Supabase, Neon
ຫຼື ຕິດຕັ້ງໃນເຄື່ອງກໍ່ໄດ້.

### ບັນຊີເລີ່ມຕົ້ນ

| ຊື່ຜູ້ໃຊ້ | ລະຫັດຜ່ານ | ສິດການໃຊ້ງານ | ສັງກັດ |
| --- | --- | --- | --- |
| `superadmin` | `super123` | ຜູ້ດູແລລະບົບໃຫຍ່ | ທຸກຮ້ານ |
| `admin` | `admin123` | ຜູ້ດູແລລະບົບ | ຮ້ານຂອງຕົນ |
| `owner` | `owner123` | ເຈົ້າຂອງຮ້ານ | ຮ້ານຂອງຕົນ |
| `seller` | `seller123` | ຜູ້ຂາຍ | ຮ້ານຂອງຕົນ |

ຊື່ຜູ້ໃຊ້ຕ້ອງ**ບໍ່ຊ້ຳກັນທົ່ວທັງລະບົບ** — ບັນຊີເອງຮູ້ວ່າຕົນສັງກັດຮ້ານໃດ ຈຶ່ງບໍ່ຕ້ອງເລືອກຮ້ານຕອນ login.

> ⚠️ **ກະລຸນາປ່ຽນລະຫັດຜ່ານທັງໝົດກ່ອນໃຊ້ງານຈິງ** — ກົດຊື່ຜູ້ໃຊ້ມຸມຂວາເທິງ → `ປ່ຽນລະຫັດຜ່ານ`.
> ບັນຊີເລີ່ມຕົ້ນຈະສະແດງຢູ່ໜ້າ login ສະເພາະຕອນ `npm run dev` ເທົ່ານັ້ນ.

| ຄຳສັ່ງ | ໜ້າທີ່ |
| --- | --- |
| `npm run dev` | ເປີດໃຊ້ງານແບບພັດທະນາ |
| `npm run build` && `npm start` | ໃຊ້ງານຈິງ |
| `npm run db:reset` | ລຶບຖານຂໍ້ມູນທັງໝົດ ແລ້ວເລີ່ມໃໝ່ |

## ສິດການໃຊ້ງານ

|  | ຈັດການຮ້ານ | ຂາຍ | ສິນຄ້າ | ສະຕັອກ | ລາຍງານ | ຜູ້ໃຊ້ງານ | ຕັ້ງຄ່າ |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **ຜູ້ດູແລລະບົບໃຫຍ່** (superadmin) | ✓ | — | — | — | — | — | — |
| **ຜູ້ດູແລລະບົບ** (admin) | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **ເຈົ້າຂອງຮ້ານ** (owner) | — | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| **ຜູ້ຂາຍ** (seller) | — | ✓ | — | ເບິ່ງເທົ່ານັ້ນ | — | — | — |

ຜູ້ດູແລລະບົບໃຫຍ່ບໍ່ໄດ້ສັງກັດຮ້ານໃດ ຈຶ່ງບໍ່ຂາຍເອງ — ໜ້າທີ່ຄືສ້າງຮ້ານ, ຕໍ່ອາຍຸ ແລະ ເປີດ-ປິດຮ້ານ.
ຜູ້ໃຊ້ຂອງແຕ່ລະຮ້ານບໍ່ຮູ້ວ່າມີຮ້ານອື່ນຢູ່ໃນລະບົບ.

ຜູ້ຂາຍຈະບໍ່ເຫັນລາຄາຕົ້ນທຶນ, ມູນຄ່າສະຕັອກ, ຍອດຂາຍລວມ ຫຼື ກຳໄລ —
ເຫັນສະເພາະລາຄາຂາຍ ແລະ ຈຳນວນຄົງເຫຼືອເທົ່ານັ້ນ.
ທຸກໃບບິນຈະບັນທຶກຊື່ຜູ້ຂາຍໄວ້ ແລະ ສະແດງຢູ່ໃບບິນ ແລະ ໜ້າລາຍງານ.

## ໜ້າຕ່າງໆ

### 🏪 ຈັດການຮ້ານ — `/shops` (ສະເພາະຜູ້ດູແລລະບົບໃຫຍ່)

ໜ້ານີ້ຄືສູນກາງຂອງລະບົບຫຼາຍຮ້ານ:

- **ເພີ່ມຮ້ານໃໝ່** — ກຳນົດລະຫັດຮ້ານ, ຊື່, ທີ່ຢູ່, ເບີໂທ, **ໄລຍະເວລາໃຊ້ງານ**
  (1 ເດືອນ / 3 ເດືອນ / 6 ເດືອນ / 1 ປີ ຫຼື ໃສ່ຈຳນວນມື້ເອງ) ພ້ອມສ້າງບັນຊີຜູ້ດູແລຮ້ານໃຫ້ເລີຍ
- **ຕໍ່ອາຍຸ** — ກົດ `+30 ມື້` ຫຼື ຕັ້ງວັນໝົດອາຍຸເອງ
  (ຮ້ານທີ່ໝົດອາຍຸໄປແລ້ວຈະນັບຕໍ່ຈາກມື້ນີ້ ບໍ່ແມ່ນຈາກວັນເກົ່າ)
- **ເປີດ-ປິດຮ້ານ** — ປິດໄດ້ທັນທີ ໂດຍບໍ່ຂຶ້ນກັບວັນໝົດອາຍຸ
- **ລຶບຮ້ານ** — ຕ້ອງພິມລະຫັດຮ້ານຢືນຢັນ ເພາະຈະລຶບຂໍ້ມູນທັງໝົດຖາວອນ
- ເຫັນສະຖິຕິແຕ່ລະຮ້ານ: ຈຳນວນຜູ້ໃຊ້, ສິນຄ້າ, ບິນ ແລະ ຍອດຂາຍລວມ

ສະຖານະຮ້ານ: `ໃຊ້ງານປົກກະຕິ` · `ໃກ້ໝົດອາຍຸ` (ເຫຼືອ ≤ 7 ມື້) · `ໝົດອາຍຸ` · `ປິດການໃຊ້ງານ`

**ເມື່ອຮ້ານໝົດອາຍຸ ຫຼື ຖືກປິດ** — ພະນັກງານຍັງ login ໄດ້ ແຕ່ທຸກໜ້າຈະສະແດງແຈ້ງການ
ພ້ອມວັນທີໝົດອາຍຸ ແລະ ຂໍ້ຄວາມໃຫ້ຕິດຕໍ່ຜູ້ໃຫ້ບໍລິການ. **ຂໍ້ມູນຍັງຢູ່ຄົບ**
ແລະ ກັບມາໃຊ້ໄດ້ທັນທີເມື່ອຕໍ່ອາຍຸ. ເມື່ອເຫຼືອ ≤ 7 ມື້ ຈະມີແຖບເຕືອນສີເຫຼືອງຢູ່ເທິງສຸດ.

### 🔐 ເຂົ້າສູ່ລະບົບ — `/login`

ທຸກໜ້າຕ້ອງເຂົ້າສູ່ລະບົບກ່ອນ. ເມນູຈະສະແດງສະເພາະໜ້າທີ່ບັນຊີນັ້ນມີສິດເຂົ້າໄດ້.
ກົດຊື່ຜູ້ໃຊ້ມຸມຂວາເທິງເພື່ອປ່ຽນລະຫັດຜ່ານ ຫຼື ອອກຈາກລະບົບ.

### 👥 ຜູ້ໃຊ້ງານ — `/users` (ສະເພາະຜູ້ດູແລລະບົບຂອງຮ້ານ)

ເພີ່ມ / ແກ້ໄຂ / ລຶບ ບັນຊີ, ກຳນົດສິດການໃຊ້ງານ, ຕັ້ງລະຫັດຜ່ານໃໝ່ ແລະ ປິດ-ເປີດການໃຊ້ງານບັນຊີ.
ເຫັນ ແລະ ແກ້ໄຂໄດ້**ສະເພາະຜູ້ໃຊ້ຂອງຮ້ານຕົນເອງ**ເທົ່ານັ້ນ.

### 🛒 ຂາຍສິນຄ້າ — `/`

- **ສະແກນບາໂຄດ** — ຍິງເຄື່ອງສະແກນໃສ່ຊ່ອງດ້ານເທິງ ສິນຄ້າຈະເຂົ້າຕະກ້າທັນທີ (ກົດ `F2` ເພື່ອກັບໄປຊ່ອງສະແກນ)
- ພິມຊື່ສິນຄ້າເພື່ອຄົ້ນຫາ ຫຼື ກົດເລືອກຈາກຕາຕະລາງສິນຄ້າ / ກັ່ນຕອງຕາມໝວດ
- ຕະກ້າ: ປັບຈຳນວນ, ລຶບລາຍການ, ໃສ່ສ່ວນຫຼຸດ
- ຮັບຊຳລະ: ເງິນສົດ / ໂອນເງິນ / ສະແກນ QR — ມີປຸ່ມເງິນດ່ວນ ແລະ ຄິດເງິນທອນໃຫ້
- **ພິມໃບບິນ** ຫຼັງຂາຍສຳເລັດ (ຈັດໜ້າສຳລັບເຄື່ອງພິມ 80mm)
- ສະຫຼຸບຍອດຂາຍມື້ນີ້ຢູ່ດ້ານເທິງ

### 📦 ຂໍ້ມູນສິນຄ້າ — `/products`

ເພີ່ມ / ແກ້ໄຂ / ລຶບ ສິນຄ້າ. ແຕ່ລະລາຍການເກັບ: **ຮູບສິນຄ້າ**, ບາໂຄດ, ຊື່, ໝວດ, ຫົວໜ່ວຍ,
ລາຄາຕົ້ນທຶນ, ລາຄາຂາຍ, ຈຸດເຕືອນສິນຄ້າໃກ້ໝົດ, ລາຍລະອຽດ ແລະ ຈຳນວນເລີ່ມຕົ້ນ.

**ຮູບສິນຄ້າ** — ກົດ `ເລືອກຮູບ` ເພື່ອອັບໂຫຼດຈາກເຄື່ອງ ຫຼື `ຖ່າຍຮູບ` ເພື່ອຖ່າຍດ້ວຍກ້ອງມືຖື.
ຮູບຈະຖືກຫຍໍ້ຂະໜາດໃຫ້ອັດຕະໂນມັດກ່ອນອັບໂຫຼດ. ສິນຄ້າທີ່ຍັງບໍ່ມີຮູບຈະສະແດງເປັນຕົວອັກສອນທຳອິດ
ຂອງຊື່ພ້ອມສີປະຈຳຕົວ. ຮູບຈະສະແດງຢູ່ໜ້າຂາຍ, ໜ້າສິນຄ້າ, ຕະກ້າ ແລະ ໜ້າສະຕັອກ.

ສິນຄ້າທີ່ເຄີຍຂາຍໄປແລ້ວຈະຖືກ **ປິດການຂາຍ** ແທນການລຶບ ເພື່ອຮັກສາປະຫວັດການຂາຍໄວ້.

#### 📥 ນຳເຂົ້າສິນຄ້າຈາກ Excel

ກົດ `ນຳເຂົ້າຈາກ Excel` ເພື່ອເພີ່ມ ຫຼື ອັບເດດສິນຄ້າຫຼາຍລາຍການພ້ອມກັນ:

1. **ດາວໂຫຼດແບບຟອມ** `.xlsx` ທີ່ມີຫົວຕາຕະລາງ ແລະ ຕົວຢ່າງໃຫ້ພ້ອມ
2. ຕື່ມຂໍ້ມູນ ແລ້ວອັບໂຫຼດຄືນ (`.xlsx` ຫຼື `.csv`, ສູງສຸດ 5MB / 2,000 ແຖວ)
3. ລະບົບຈະ **ສະແດງຕົວຢ່າງໃຫ້ກວດກ່ອນ** — ບອກວ່າແຖວໃດ `ໃໝ່`, `ອັບເດດ`, ຫຼື `ຜິດພາດ`
4. ກົດຢືນຢັນຈຶ່ງຈະບັນທຶກ — ແຖວທີ່ຜິດພາດຈະຖືກຂ້າມ ແຖວອື່ນຍັງນຳເຂົ້າໄດ້

ຖັນທີ່ຮອງຮັບ (ຮັບທັງພາສາລາວ ແລະ ອັງກິດ, ບໍ່ຈຳເປັນຕ້ອງຮຽງລຳດັບ):

| ຖັນ | ຈຳເປັນ | ໝາຍເຫດ |
| --- | :---: | --- |
| ບາໂຄດ / SKU | ✓ | ຖ້າມີຢູ່ແລ້ວ = ອັບເດດ, ຖ້າບໍ່ມີ = ສ້າງໃໝ່ |
| ຊື່ສິນຄ້າ / Name | ✓ | ສຳລັບສິນຄ້າໃໝ່ |
| ໝວດສິນຄ້າ / Category | | |
| ຫົວໜ່ວຍ / Unit | | |
| ລາຄາຕົ້ນທຶນ / Cost | | |
| ລາຄາຂາຍ / Price | ✓* | *ສະເພາະສິນຄ້າໃໝ່ — ປະຫວ່າງໄວ້ເພື່ອຮັກສາລາຄາເດີມ |
| ຈຸດເຕືອນ / Reorder | | |
| ຈຳນວນ / Quantity | | ປັບສະຕັອກໃຫ້ເທົ່າຕົວເລກນີ້ · ປະຫວ່າງໄວ້ = ບໍ່ປັບ |
| ລາຍລະອຽດ / Description | | |

ຮັບຕົວເລກແບບ `12,000`, `18 000` ແລະ `4000 ₭` ໄດ້ໝົດ.
ທຸກການປັບສະຕັອກຈາກການນຳເຂົ້າຈະຖືກບັນທຶກໄວ້ໃນປະຫວັດພ້ອມຊື່ຜູ້ນຳເຂົ້າ.

### ⚙️ ຕັ້ງຄ່າ — `/settings` (ຜູ້ດູແລຮ້ານ ແລະ ເຈົ້າຂອງຮ້ານ)

**ສະກຸນເງິນ** — ເລືອກໄດ້ 5 ສະກຸນ: ₭ ກີບ, ฿ ບາດ, $ ໂດລາ, ¥ ຢວນ, ₫ ດົງ.
ປ່ຽນແລ້ວທຸກລາຄາ, ໃບບິນ ແລະ ລາຍງານຈະສະແດງຕາມສະກຸນນັ້ນທັນທີ.

> ⚠️ ເປັນການປ່ຽນ**ຮູບແບບການສະແດງ**ເທົ່ານັ້ນ — ບໍ່ມີການແປງຄ່າເງິນ ແລະ ຕົວເລກລາຄາໃນຖານຂໍ້ມູນບໍ່ປ່ຽນ.
> ຖ້າຕ້ອງການປ່ຽນລາຄາຈິງ ຕ້ອງແກ້ລາຄາສິນຄ້າເອງ.

**QR ຮັບເງິນ** — ອັບໂຫຼດຮູບ QR ຂອງທະນາຄານ ຫຼື ກະເປົາເງິນໄດ້ຫຼາຍອັນ
(BCEL One, LDB, JDB…). ແຕ່ລະອັນຕັ້ງຊື່ ແລະ ໝາຍເຫດ (ເຊັ່ນ ຊື່ບັນຊີ) ໄດ້:

- **ເພີ່ມ / ແກ້ໄຂ / ລຶບ** ໄດ້ຕາມໃຈ
- **ເປີດ-ປິດ** ແຕ່ລະອັນ — ອັນທີ່ປິດຈະບໍ່ປາກົດໃຫ້ພະນັກງານເລືອກ
- **ຈັດລຳດັບ** ດ້ວຍປຸ່ມ ↑ ↓ — ອັນທຳອິດຈະຖືກເລືອກໃຫ້ໂດຍອັດຕະໂນມັດ

QR ຈະສະແດງ 3 ບ່ອນ:

1. **ຕອນຮັບເງິນ** — ເລືອກ `ສະແກນ QR` ແລ້ວ QR ຈະຂຶ້ນມາໃຫ້ລູກຄ້າສະແກນ
2. **ເຕັມຈໍ** — ກົດປຸ່ມ `📱 QR` ຢູ່ໜ້າຂາຍ ເພື່ອສະແດງເຕັມຈໍ ຫັນຈໍໃຫ້ລູກຄ້າ (ໃຊ້ໄດ້ຕະຫຼອດເວລາ)
3. **ໃນໃບບິນ** — ພິມ QR ໃສ່ໃບບິນ ສະເພາະບິນທີ່ຈ່າຍດ້ວຍ QR ເທົ່ານັ້ນ

### 🏷️ ສະຕັອກ — `/stock`

- ແຈ້ງເຕືອນ **ສິນຄ້າໃກ້ໝົດ** ຢູ່ດ້ານເທິງ ພ້ອມປຸ່ມຮັບເຂົ້າດ່ວນ
- ບັນທຶກການເຄື່ອນໄຫວ 4 ປະເພດ:
  - `ຮັບເຂົ້າ` — ເພີ່ມສິນຄ້າເຂົ້າສາງ
  - `ຈ່າຍອອກ` — ຫຼຸດອອກ (ເສຍຫາຍ, ໃຊ້ພາຍໃນ)
  - `ປັບປຸງ` — ກຳນົດຈຳນວນຕາມການນັບຈິງ
  - `ຮັບຄືນ` — ລູກຄ້າສົ່ງຄືນ
- ຕາຕະລາງຈຳນວນຄົງເຫຼືອ ແລະ ປະຫວັດການເຄື່ອນໄຫວທັງໝົດ

### 📊 ລາຍງານ — `/reports`

ຍອດຂາຍລາຍວັນ, ກຳໄລເບື້ອງຕົ້ນ, ສິນຄ້າຂາຍດີ ແລະ ປະຫວັດບິນທັງໝົດ.
ກັ່ນຕອງຕາມຊ່ວງວັນທີ (ມື້ນີ້ / 7 ມື້ / 30 ມື້ / ທັງໝົດ) ແລະ ເປີດເບິ່ງ-ພິມບິນເກົ່າໄດ້.

## ຕັ້ງຄ່າຂໍ້ມູນຮ້ານ

ຊື່ຮ້ານ, ທີ່ຢູ່, ເບີໂທ ແລະ ເລກຜູ້ເສຍພາສີ ທີ່ພິມໃສ່ໃບບິນ ມາຈາກຂໍ້ມູນຮ້ານ —
ແກ້ໄດ້ທີ່ໜ້າ `/shops` (ຜູ້ດູແລລະບົບໃຫຍ່).

## ເວັບລາຍງານອອນລາຍ

ມີເວັບແຍກຕ່າງຫາກຢູ່ [`../pos-dashboard`](../pos-dashboard) ສຳລັບເບິ່ງລາຍງານທຸກຮ້ານ
ຈາກທຸກບ່ອນ — ອ່ານຂໍ້ມູນຈາກ PostgreSQL ທີ່ລະບົບນີ້ສົ່ງຂຶ້ນໄປ ແລະ deploy ຂຶ້ນ Vercel ໄດ້.

## ແອັບແທັບເລັດສຳລັບພະນັກງານຂາຍ

ມີແອັບແຍກຕ່າງຫາກຢູ່ໂຟນເດີ [`../pos-tablet`](../pos-tablet) ສຳລັບໃຊ້ເທິງແທັບເລັດ —
ຕິດຕັ້ງໃສ່ໜ້າຈໍຫຼັກໄດ້ ແລະ ເຊື່ອມຕໍ່ມາຫາລະບົບນີ້ຜ່ານ Wi-Fi.
ພະນັກງານໃຊ້ບັນຊີເດີມ ແລະ ການຂາຍຈະເຂົ້າລາຍງານຂອງຮ້ານທັນທີ.

## ☁️ ຖານຂໍ້ມູນ

ທຸກຢ່າງເກັບຢູ່ PostgreSQL ດຽວ — ຮ້ານ, ຜູ້ໃຊ້, ສິນຄ້າ, ສະຕັອກ, ການຂາຍ
ແລະ **ຮູບພາບ** (ເກັບເປັນ bytea ໃນຖານຂໍ້ມູນ ບໍ່ແມ່ນໄຟລ໌ໃນເຄື່ອງ).

ໝາຍຄວາມວ່າ:

- ເປີດຈາກຫຼາຍເຄື່ອງ ຫຼາຍສາຂາ ກໍ່ເຫັນຂໍ້ມູນຊຸດດຽວກັນ
- ສຳຮອງຂໍ້ມູນ = backup ຖານຂໍ້ມູນ (ຜູ້ໃຫ້ບໍລິການສ່ວນຫຼາຍເຮັດໃຫ້ອັດຕະໂນມັດ)
- deploy ຂຶ້ນ Vercel ໄດ້ ເພາະບໍ່ຕ້ອງໃຊ້ໄຟລ໌ໃນເຄື່ອງອີກຕໍ່ໄປ

### ຂຶ້ນ Vercel

push ຂຶ້ນ GitHub → Vercel New Project → ໃສ່ `DATABASE_URL` → Deploy.

## ສຳຮອງຂໍ້ມູນ

ຂໍ້ມູນທັງໝົດຢູ່ໃນ PostgreSQL — ສຳຮອງດ້ວຍ `pg_dump` ຫຼື ໃຊ້ backup
ຂອງຜູ້ໃຫ້ບໍລິການ. ໂຟນເດີ `data/` ເປັນພຽງຂໍ້ມູນເກົ່າກ່ອນຍ້າຍ ບໍ່ໄດ້ໃຊ້ແລ້ວ.

---

## Technical notes

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Prisma 7 ·
PostgreSQL · exceljs · TypeScript

> `npm audit` reports a moderate advisory on `uuid` (a transitive dependency of
> exceljs): a missing buffer bounds check in `v3`/`v5`/`v6` when a `buf` argument is
> passed. exceljs only ever calls `uuidv4()` with no arguments, so the affected code
> path is unreachable here. `npm audit fix` can't resolve it without `--force`
> downgrading exceljs, so it's left in place deliberately.

**Currency is presentation, not conversion.** A shop picks one of five display
currencies; prices stay plain numbers in the database and nothing is ever
converted, so there is no exchange rate to go stale. Formatting lives in
[`src/lib/currency.ts`](src/lib/currency.ts) as a pure function of
`(code, value)`, reached in the UI through a React context rather than a
module-level "current currency" — on the server one process serves every shop,
so a mutable global could format one shop's prices in another's currency.
Quantities keep their own formatter: stock counts must not gain two decimals
because the shop switched to dollars. The quick-cash ladder follows the currency
too, since a 100,000 note and a 100 note are not the same suggestion.

**Tenancy is row-level, and that is the main risk this design accepts.** Shops
used to be separate SQLite files, which made isolation physical. In one shared
database it is only as strong as the `WHERE` clauses, so every function in
[`queries.ts`](src/lib/queries.ts) takes `shopId` as its **first, required**
argument, and that value always comes from the session — never from anything the
client sent. Uniqueness that matters is scoped per shop
(`@@unique([shopId, sku])`, `@@unique([shopId, code])`) rather than global.

This is verified rather than assumed: a second shop was created and confirmed
unable to read, edit, delete, sell, restock, or fetch the photo of another
shop's product by id, and unable to touch another shop's users or sales — every
attempt returns 404 rather than leaking existence.

**Expiry is derived, never a stored flag.** A shop's status is computed from
`expires_at` against today plus its manual `active` switch, so nothing has to run on
a schedule to expire a shop and the state can't drift. `requireAuth` sends blocked
shops to `/suspended`; `requireApiUser` returns 403. Extending an already-expired
shop counts from today rather than the stale date, so "+30 days" always yields 30
usable days. Switching a shop off also drops its live sessions, so open tills stop
immediately instead of at next login.

**Stock is a ledger, not a counter.** Every change writes a signed row to
`stock_movements`; the on-hand quantity is always derived with `SUM(qty)`. There is
no denormalised `stock` column to drift out of sync, and every movement is auditable.

**Checkout is one transaction.** [`createSale()`](src/lib/queries.ts) re-reads live
stock inside the transaction, rejects the sale if any line exceeds what's on hand or
if payment is short, then writes the sale, its line items, and the stock movements
together — so a failure mid-way leaves nothing behind.

**Costs are snapshotted.** `sale_items` stores the price *and* cost at the moment of
sale, so profit reports stay accurate even after a product is repriced.

**Timestamps are absolute; days are local.** PostgreSQL stores `timestamptz`, but
a shop's "today" is a calendar day in its own timezone, so daily reports and
sale numbering resolve the day through `POS_TIMEZONE` (default `Asia/Vientiane`)
in [`time.ts`](src/lib/time.ts) and, for the report aggregate, an explicit
`AT TIME ZONE` in SQL. Grouping in UTC would push an evening sale in Vientiane
onto the previous day's report.

**Prisma returns `Decimal`, not `number`.** Adding two `Decimal`s with `+`
concatenates strings, so every money value is passed through `toNumber()` at the
boundary in [`prisma.ts`](src/lib/prisma.ts) rather than being guarded at each
call site.

**Auth is server-enforced, not just hidden in the UI.** Every page calls
`requireAuth(permission)` and every route handler calls `requireApiUser(permission)`
before touching data — hiding a nav link is presentation only. Passwords are scrypt
hashed (Node stdlib, no dependency); sessions are random 32-byte tokens in SQLite
behind an httpOnly cookie, so deactivating an account kills its live sessions at once.
The cashier recorded on a sale comes from the session, never from the request body.
Failed logins are counted per username and throttled after 10 tries in 5 minutes,
which slows guessing without letting one locked account block the whole till.

**Excel import previews before it writes.** The upload endpoint parses and validates
against the live catalogue but writes nothing — it returns a per-row verdict
(`create` / `update` / `error`) that the UI shows for confirmation. The commit step
re-runs the same validation server-side rather than trusting the rows the client
sends back, so a tampered payload can't slip past the checks; bad rows are skipped
and the rest still import, all inside one transaction. Header matching is
alias-based (Lao and English, order-independent), and the stock column is treated as
an absolute count, recorded as a delta in the movement ledger with the importer's name.

**The tablet till talks bearer tokens, not cookies.** `/api/terminal/*` serves the
companion tablet app in `../pos-tablet`, which runs on its own origin where a
`SameSite=Lax` cookie would never be sent. Those routes accept an
`Authorization: Bearer <session token>` header — the same session rows as the web
UI — and answer CORS preflight without allowing credentials, so ambient cookie
auth stays impossible there. They also strip `cost_price` from every response: a
seller's tablet is the easiest device in the shop to lose, so margins never travel
to it. Set `POS_ALLOWED_ORIGINS` to restrict which origins may call them.

**Payment QR codes reuse the photo pipeline.** They are rows in the shop's own
database pointing at images in that shop's upload folder, so they inherit the
same isolation and cleanup: replacing or deleting a code unlinks the old file.
The till receives only active codes, and receipts print one only for sales
actually paid by QR — a cash receipt shouldn't spend thermal paper on it.

**Photos live in the database as `bytea`.** A hosted POS has no persistent
filesystem to write to, so product and QR images are rows in `images`, keyed by
`(shopId, filename)`. They are served through `/api/uploads/[file]`, which looks
them up under the caller's own shop — a filename guessed from another shop
simply is not found. Images are removed with their shop by the same cascade as
everything else. Files are cached `immutable` since names are never
reused, images are downscaled to 800px in the browser before upload, and replacing or
deleting a product unlinks the old file.

### Layout

```
src/
├── app/
│   ├── page.tsx / SellClient.tsx        ຂາຍສິນຄ້າ
│   ├── login/                           ເຂົ້າສູ່ລະບົບ
│   ├── shops/                           ຈັດການຮ້ານ (superadmin)
│   ├── suspended/                       ແຈ້ງການໝົດອາຍຸ
│   ├── products/                        ຂໍ້ມູນສິນຄ້າ
│   ├── stock/                           ສະຕັອກ
│   ├── reports/                         ລາຍງານ
│   ├── users/                           ຜູ້ໃຊ້ງານ (admin)
│   ├── settings/                        ຕັ້ງຄ່າ: ສະກຸນເງິນ + QR
│   └── api/                             auth · shops · products · stock · sales
│                                         uploads · users · settings · payment-qr
│                                         terminal (tablet till)
prisma/schema.prisma                     the database schema (source of truth)
scripts/migrate-to-postgres.ts           one-time SQLite -> PostgreSQL import
├── components/  Nav · Receipt · ProductImage · ImageUpload · QrDisplay
│               CurrencyProvider · ImportProductsModal · LogoutButton · ui
└── lib/         prisma · time · paths · shops · auth · permissions · password
                 queries · types · currency · paymentQr · seed · terminal · cors
                 excel · importProducts · format · client · uploads
data/system.db                           shop register, users, sessions (gitignored)
data/shops/<CODE>/                       one folder per shop (gitignored)
```

### API

Every route below requires a session; the permission needed matches the matrix above.

| Method | Route | |
| --- | --- | --- |
| `POST` | `/api/auth/login` · `/logout` · `/password` | sign in / out / change own password |
| `GET` `POST` | `/api/shops` | list with stats / create (superadmin) |
| `GET` `PATCH` `DELETE` | `/api/shops/:id` | read / update, extend, on-off / delete (superadmin) |
| `PATCH` | `/api/settings` | shop currency and receipt details (own shop only) |
| `GET` `POST` | `/api/payment-qr` | list / create / reorder QR codes |
| `PATCH` `DELETE` | `/api/payment-qr/:id` | edit / remove a QR code |
| `GET` `POST` | `/api/users` | list / create (admin) |
| `GET` `PATCH` `DELETE` | `/api/users/:id` | read / update / delete (admin) |
| `GET` `POST` | `/api/products` | list / create |
| `GET` `PATCH` `DELETE` | `/api/products/:id` | read / update / delete |
| `GET` | `/api/products/lookup?code=` | barcode lookup |
| `POST` | `/api/products/import` | multipart = preview, JSON rows = commit |
| `POST` | `/api/terminal/login` · `GET`/`POST` `/session` | tablet till: bearer-token auth |
| `GET` | `/api/terminal/catalog` · `/image/:file` | tablet till: products, photos |
| `POST` | `/api/terminal/sales` | tablet till: checkout |
| `GET` | `/api/products/import/template` | download the .xlsx template |
| `GET` `POST` | `/api/stock` | movement history / record movement |
| `GET` `POST` | `/api/sales` | sale history / checkout |
| `GET` | `/api/sales/:id` | one sale with line items |
| `POST` | `/api/uploads` | upload a product photo (multipart) |
| `GET` | `/api/uploads/:file` | serve a product photo |
