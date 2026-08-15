# ລະບົບຂາຍໜ້າຮ້ານ (POS)

ລະບົບ POS ຫຼາຍຮ້ານ — ຈັດການຂໍ້ມູນສິນຄ້າ, ສະຕັອກ, ການຂາຍ ແລະ ລາຍງານ.
ຮອງຮັບຫຼາຍຮ້ານໃນລະບົບດຽວ ໂດຍແຕ່ລະຮ້ານມີຖານຂໍ້ມູນຂອງຕົນເອງ ແລະ ກຳນົດອາຍຸການໃຊ້ງານໄດ້.
ສ້າງດ້ວຍ Next.js 16 + SQLite. ຂໍ້ມູນເກັບໄວ້ໃນເຄື່ອງ ບໍ່ຕ້ອງໃຊ້ອິນເຕີເນັດ.

## ເລີ່ມໃຊ້ງານ

```bash
npm install
npm run dev
```

ເປີດ http://localhost:3000

ຄັ້ງທຳອິດທີ່ເປີດ ລະບົບຈະສ້າງຖານຂໍ້ມູນສູນກາງ `data/system.db` ໃຫ້ອັດຕະໂນມັດ.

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

|  | ຈັດການຮ້ານ | ຂາຍ | ສິນຄ້າ | ສະຕັອກ | ລາຍງານ | ຜູ້ໃຊ້ງານ |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **ຜູ້ດູແລລະບົບໃຫຍ່** (superadmin) | ✓ | — | — | — | — | — |
| **ຜູ້ດູແລລະບົບ** (admin) | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| **ເຈົ້າຂອງຮ້ານ** (owner) | — | ✓ | ✓ | ✓ | ✓ | — |
| **ຜູ້ຂາຍ** (seller) | — | ✓ | — | ເບິ່ງເທົ່ານັ້ນ | — | — |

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

## ສຳຮອງຂໍ້ມູນ

ຂໍ້ມູນທັງໝົດຢູ່ໃນໂຟນເດີ `data/` ດຽວ:

```
data/system.db              ທະບຽນຮ້ານ + ຜູ້ໃຊ້ + session
data/shops/SHOP-001/pos.db  ສິນຄ້າ, ສະຕັອກ, ການຂາຍ ຂອງຮ້ານນັ້ນ
data/shops/SHOP-001/uploads ຮູບສິນຄ້າ ຂອງຮ້ານນັ້ນ
```

ສຳຮອງທັງໝົດ = copy ໂຟນເດີ `data/`.
ສຳຮອງຮ້ານດຽວ = copy ໂຟນເດີ `data/shops/<ລະຫັດຮ້ານ>/`.

---

## Technical notes

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · better-sqlite3 ·
exceljs · TypeScript

> `npm audit` reports a moderate advisory on `uuid` (a transitive dependency of
> exceljs): a missing buffer bounds check in `v3`/`v5`/`v6` when a `buf` argument is
> passed. exceljs only ever calls `uuidv4()` with no arguments, so the affected code
> path is unreachable here. `npm audit fix` can't resolve it without `--force`
> downgrading exceljs, so it's left in place deliberately.

**Tenancy is physical, not a WHERE clause.** Each shop owns
`data/shops/<CODE>/pos.db` and its own `uploads/` folder; the central
`data/system.db` holds only the shop register, users and sessions. Every query
takes the shop code and opens that shop's file, so there is no query a bug could
write that returns another shop's rows. Shop codes are validated against
`/^[A-Z0-9][A-Z0-9-]{1,19}$/` before being used as a directory name, which is also
what stops traversal. Row ids restart per shop — sale `#1` exists in every shop and
means something different in each.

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

Timestamps are stored as local time (`datetime('now','localtime')`) so daily reports
match the shop's calendar day rather than UTC.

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

**Photos live in each shop's folder, not `public/`.** One backup of `data/` captures
every database and image together, and photos survive a rebuild. They're served
through `/api/uploads/[file]`, which reads from the caller's own shop folder and only
accepts the UUID filenames the app generates — so a crafted path can't reach a
database, and a filename guessed from another shop simply isn't there. Files are cached `immutable` since names are never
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
│   └── api/                             auth · shops · products · stock
│                                         sales · uploads · users
├── components/  Nav · Receipt · ProductImage · ImageUpload
│               ImportProductsModal · LogoutButton · ui
└── lib/         systemDb · db · paths · shops · auth · permissions · password
                 queries · types · excel · importProducts · format · client · uploads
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
| `GET` `POST` | `/api/users` | list / create (admin) |
| `GET` `PATCH` `DELETE` | `/api/users/:id` | read / update / delete (admin) |
| `GET` `POST` | `/api/products` | list / create |
| `GET` `PATCH` `DELETE` | `/api/products/:id` | read / update / delete |
| `GET` | `/api/products/lookup?code=` | barcode lookup |
| `POST` | `/api/products/import` | multipart = preview, JSON rows = commit |
| `GET` | `/api/products/import/template` | download the .xlsx template |
| `GET` `POST` | `/api/stock` | movement history / record movement |
| `GET` `POST` | `/api/sales` | sale history / checkout |
| `GET` | `/api/sales/:id` | one sale with line items |
| `POST` | `/api/uploads` | upload a product photo (multipart) |
| `GET` | `/api/uploads/:file` | serve a product photo |
