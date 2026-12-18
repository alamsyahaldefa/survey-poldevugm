# Arsitektur — Website Survei Budaya Organisasi Kementrans 2026

| | |
|---|---|
| Versi | 1.0 (draf), 8 Desember 2026 |
| Acuan | `docs/PRD.md` (v1.1), `content/kuesioner_v4.json` |
| Skala desain | ±700 pegawai, target ≥ 300 respons, puncak ratusan pengisian serentak, durasi survei 1 bulan |

Dokumen ini menjelaskan **bagaimana** sistem dibangun. **Apa** yang dibangun ada di PRD. Kode kebutuhan `R-xx` merujuk ke PRD.

---

## 1. Prinsip desain

1. **Sederhana untuk satu developer.** Satu repo, satu aplikasi (monolit Next.js), satu database, satu VPS. Tanpa microservice, antrean, atau cache terpisah.
2. **Survei berjalan di klien.** Semua langkah dirender dan divalidasi di browser. Server hanya dihubungi saat memuat halaman pertama dan saat *Kirim*. Hasilnya cepat di koneksi lambat dan beban server kecil.
3. **Validasi ganda dengan satu sumber.** Skema Zod yang sama dipakai di klien dan server.
4. **Konten sebagai data.** Teks instrumen dimuat dari `kuesioner_v4.json`, bukan ditulis di komponen.
5. **Privasi secara default.** Tidak ada identitas responden. IP/UA dipisah, dibatasi aksesnya, dan dihapus otomatis.
6. **Data tidak pernah hilang.** Submit idempoten, respons tidak dihapus (hanya ditandai), backup harian di luar VPS.

## 2. Konteks sistem

```mermaid
flowchart LR
  R[Responden<br/>pegawai, HP/laptop] -- HTTPS --> W[Website survei]
  A[Admin<br/>tim UGM] -- HTTPS + login --> W
  W --> DB[(PostgreSQL)]
  W -. backup harian .-> S3[(Object storage<br/>di luar VPS)]
  U[Uptime monitor] -. cek /api/health .-> W
  W -. notifikasi error .-> E[Error tracking]
```

Tidak ada integrasi dengan sistem kementerian (SIMPEG/SSO/email). Tautan survei disebar manual lewat kanal internal.

## 3. Topologi deployment

```mermaid
flowchart TB
  subgraph VPS["Cloud VPS (2 vCPU / 4 GB / 40 GB SSD, region Indonesia)"]
    C[Caddy :443<br/>TLS otomatis, HSTS, gzip/br] --> N[Next.js app :3000<br/>container 'app']
    N --> P[(PostgreSQL 19<br/>container 'db', volume persisten)]
    CR[cron container<br/>backup + retensi] --> P
  end
  CR -- pg_dump terenkripsi --> S3[(Object storage)]
```

- **Docker Compose** dengan 4 layanan: `caddy`, `app`, `db`, `cron`.
- Port terbuka hanya 80/443 (Caddy) dan 22 (SSH dengan key, tanpa password). Postgres tidak diekspos ke publik.
- Firewall: `ufw` + `fail2ban` untuk SSH.
- **Zona waktu:** database menyimpan semua waktu dalam **UTC**. Aplikasi mengunci `TimeZone=UTC` di setiap koneksi (`src/lib/db/config.ts`, berlaku di dev, e2e, staging, dan produksi). Migrasi `db_timezone_utc` juga menyetel default database ke UTC untuk psql, `pg_dump`, dan skrip cron. Alasannya, driver adapter Prisma (pg) mengirim nilai `DateTime` tanpa zona sehingga Postgres menafsirkannya dengan zona sesi; server lokal yang memakai `Asia/Bangkok` sempat menggeser waktu 7 jam. Container `db` dan `app` di Compose tetap diberi `TZ=UTC`. **WIB hanya untuk tampilan**: dashboard, tabel admin, pengelompokan "respons per hari" (per hari kalender WIB), formulir jadwal, dan kolom `WAKTU` di ekspor (ISO 8601 dengan `+07:00`). Konversinya dilakukan di `src/lib/time/wib.ts` dengan offset tetap +7, tidak bergantung pada zona server atau browser.
- **Domain produksi:** `survey-poldevugm.com` (Caddy site block untuk domain ini, TLS otomatis; `staging.` sebagai subdomain). Rute: `/` portal, `/budayakementrans` survei resmi, `/budayakementrans/pilotv5` pilot V5 (toggle pilot), `/budayakementrans/pilot` pilot V4 selesai (halaman statis), `/pilot` dan `/pilotv5` → 308 ke rute di bawah `/budayakementrans` (`next.config.ts` `redirects`), `/admin` panel admin.
- **Lingkungan:** `staging` (subdomain terpisah, data dummy) dan `production`. Bisa di VPS yang sama dengan Compose project berbeda untuk menghemat biaya, asalkan database terpisah.

### Kapasitas

| Asumsi | Nilai |
|---|---|
| Respons total | ≤ 1.000 (termasuk pilot) |
| Ukuran per respons | ±5–8 KB JSONB → total < 10 MB |
| Puncak serentak | ±300 pengguna dalam 1 jam setelah tautan dibagikan |
| Beban server per responden | 1× muat halaman (aset statis, di-cache) + 1× POST submit |

VPS kecil sudah lebih dari cukup. Tidak perlu CDN, tetapi aset statis Next.js diberi header cache panjang.

## 4. Komponen aplikasi

```mermaid
flowchart TB
  subgraph Browser
    SV[Survey SPA<br/>state machine langkah 0–13]
    LS[(localStorage<br/>draf + penanda selesai)]
    SV <--> LS
  end
  subgraph "Next.js (server)"
    PG[Halaman survei<br/>SSG + config publik]
    API1[POST /api/responses]
    API2[POST /api/consent-decline]
    ADM[Panel admin<br/>Server Components]
    API3[/api/admin/*]
    EXP[Export service]
    AGG[Aggregation service]
    VAL[[Zod schema bersama]]
    INS[[Instrument loader]]
  end
  SV --> PG
  SV --> API1 & API2
  API1 --> VAL
  SV --> VAL
  ADM --> AGG --> DB[(PostgreSQL)]
  API3 --> EXP --> DB
  API1 --> DB
  INS --> PG & VAL & EXP
```

| Modul | Lokasi | Tanggung jawab |
|---|---|---|
| Instrument loader | `src/lib/instrument/` | Memuat dan mengetik `kuesioner_v4.json`; membangun daftar langkah, kode opsi, dan peta D8→D9; menyediakan `INSTRUMENT_VERSION` |
| Validation | `src/lib/validation/` | Skema Zod: per langkah (untuk klien) dan skema penuh (untuk server); aturan OCAI, A8–A10, D9 |
| Portal | `src/app/page.tsx` + `src/components/portal/` | Homepage Server Component: kartu survei (teks tujuan V4), status dari `SurveySettings`, tanpa bundle survei |
| Survey UI | `src/app/budayakementrans/` + `src/components/survey/` | State machine langkah, render butir, autosave, ringkasan, kirim |
| Submission API | `src/app/api/responses/` | Validasi, rate limit, honeypot, idempotensi, hitung fingerprint, simpan |
| Scoring | `src/lib/scoring/` | Skor Clan/Adhocracy/Market/Hierarchy, gap, flag kualitas |
| Aggregation | `src/lib/aggregation/` | Query agregat dengan filter D1–D9, penerapan ambang n |
| Export | `src/lib/export/` | CSV/xlsx + codebook, escaping, tanpa IP/UA |
| Admin auth | `src/lib/auth/` | Login, sesi, rate limit login, CSRF |
| Jobs | `scripts/` (dijalankan container `cron`) | Backup, retensi IP/UA, pembersihan sesi kedaluwarsa |

## 5. Alur utama

### 5.1 Pengisian survei

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  participant D as DB
  B->>S: GET / (atau /pilot)
  S->>D: baca survey_settings
  S-->>B: HTML + bundle + config {isOpen, pilotEnabled, randomize, version}
  alt survei tutup / sudah mengisi (penanda lokal)
    B-->>B: tampilkan halaman status (R-13, R-15)
  else ada draf di localStorage
    B-->>B: dialog "Lanjutkan pengisian sebelumnya?" (R-11)
  end
  loop langkah 0..13
    B-->>B: validasi Zod langkah, autosave draf, catat waktu
  end
  B->>S: POST /api/responses {submission_id, mode, answers, page_times, ...}
  S->>S: rate limit, honeypot, Zod penuh, cek status survei
  S->>D: INSERT ... ON CONFLICT (id) DO NOTHING
  S-->>B: 201 (atau 200 bila sudah ada)
  B-->>B: hapus draf, set penanda selesai, halaman terima kasih
```

- Pilihan **Tidak** di persetujuan: `POST /api/consent-decline {mode}` menambah satu baris tanpa IP/UA, lalu tampil halaman terima kasih.
- Pilihan **Ya** lalu *Lanjutkan*: `POST /api/survey-start {mode}` (sekali per muat halaman, tidak ditunggu; perpindahan langkah tetap tanpa jaringan) menambah satu baris `survey_starts` tanpa IP/UA/jawaban/ID. Dipakai di halaman Pilot: putus di tengah ≈ mulai − selesai (perkiraan).
- **Berhenti dan hapus** (R-11a): hanya menghapus `localStorage`, tanpa panggilan server.
- **Gagal jaringan:** jawaban tetap di memori dan `localStorage`; tombol *Coba lagi* mengirim ulang dengan `submission_id` yang sama.

### 5.2 State machine klien

```
INTRO(0) ─Ya→ DEMO(1) → DIAG(2..6) → OCAI_INTRO → OCAI(7..12) → [FV(pilot)] → REVIEW(13) → SUBMITTING → DONE
   └─Tidak→ DECLINED
Setiap langkah: Lanjutkan = validasi Zod langkah ⇒ lolos → langkah berikut; gagal → error + fokus
Kembali selalu diizinkan; REVIEW dapat melompat ke langkah mana pun ("ubah")
```

`OCAI_INTRO` adalah layar pembuka Bagian IV (petunjuk + contoh). Layar ini tidak menyimpan jawaban dan tidak dihitung sebagai langkah data, jadi penomoran `TIME_PAGE_0..13` tetap sama dengan V3. Waktu di layar ini digabung ke `TIME_PAGE_7`. Layar ini **ikut dihitung** di bilah progres.

`FV` (khusus pilot) diisi sebelum ringkasan, sehingga FV1–FV3 dan `FV_NOTE` ikut dalam satu `POST /api/responses`. Teks FV disimpan di file instrumen aktif (`kuesioner_v5.json`, bagian pilot). Pesan UI non-instrumen (pesan error, dialog draf, total OCAI) disimpan di `content/ui_strings.json`; mengubahnya tidak menaikkan `INSTRUMENT_VERSION`.

### 5.3 Draf lokal

Kunci `localStorage`: `kementrans_survey_v4:{mode}`

```json
{
  "schema": 1,
  "instrumentVersion": "V5",
  "submissionId": "uuid-v4",
  "step": 8,
  "answers": { "D1": 2, "A1_1": 4, "OCAI_1A_EKS": 7, "...": "..." },
  "pageTimes": { "0": 35, "1": 80 },
  "optionOrder": { "A8": [3,1,7,...] },
  "updatedAt": "2026-12-15T09:12:00+07:00"
}
```

- Ditulis dengan debounce ±500 ms setiap ada perubahan.
- Jika `instrumentVersion` berbeda dengan instrumen aktif (mis. draf V4 setelah V5 aktif), draf dibuang dengan pemberitahuan `versionChanged`.
- Penanda selesai: `kementrans_survey_v4:{mode}:done = <timestamp>`.
- Jika `localStorage` tidak tersedia (mode privat), survei tetap jalan tanpa autosave dan muncul pemberitahuan kecil.

### 5.4 Panel admin

- Semua halaman admin adalah Server Components yang membaca DB langsung lewat service; tidak ada data admin di bundle publik.
- Next 16 (`cacheComponents`) menyimpan rute sebelumnya dalam keadaan tersembunyi (React Activity, `display: none !important`), sehingga keluar dari pohon aksesibilitas tetapi state-nya tetap ada. Karena itu form login mengosongkan field kata sandi setelah percobaan masuk (berhasil maupun gagal). Tes e2e memeriksa keduanya.
- Middleware memeriksa sesi di semua rute `/admin/*` dan `/api/admin/*`.
- Agregasi dijalankan per permintaan (data kecil, < 1.000 baris). Tidak perlu materialized view; boleh di-cache 60 detik.

### 5.5 Ekspor

`GET /api/admin/export?format=csv|xlsx|codebook&version=V5|V4&mode=official|pilot|all&excluded=include|exclude&sep=semicolon|comma` (default `xlsx`, `V5`, `official`, `exclude`, `semicolon`). Satu berkas = satu versi instrumen; nama berkas memuat versi (`survei-kementrans_V5_official_…`). Ekspor pilot (`/api/admin/pilot/export`) juga menerima `version`.

1. Ambil respons sesuai filter (tanpa kolom `ip_address`, `user_agent`).
2. Bentangkan `answers` JSONB ke kolom sesuai urutan baku PRD §7.2 (dibangun dari instrument loader, bukan daftar manual).
3. Hitung skor OCAI dan flag kualitas.
4. Kolom `WAKTU` = `submittedAt` dalam WIB, ISO 8601 dengan offset (`2027-01-05T23:30:00+07:00`, `wibIso` di `src/lib/time/wib.ts`).
5. CSV: BOM + CRLF + quote + anti formula injection. XLSX: sheet `data` + sheet `codebook`. CSV codebook diunduh sebagai file terpisah atau ZIP.
6. Catat ke `audit_log`.

## 6. Model data

### 6.1 Skema Prisma (draf)

```prisma
enum Mode { OFFICIAL PILOT }

model SurveySettings {
  id                  Int      @id @default(1)
  isOpen              Boolean  @default(false)
  openAt              DateTime?
  closeAt             DateTime?
  pilotEnabled        Boolean  @default(false)
  randomizeA8A10      Boolean  @default(false)
  smallCellThreshold  Int      @default(10)
  totalPopulation     Int      @default(746)                // pembagi default; ditimpa Σ UnitPopulation jika ada
  speedFlagSeconds    Int      @default(300)
  instrumentVersion   String   @default("V4")
  updatedAt           DateTime @updatedAt
}

model Response {
  id                String   @id @db.Uuid          // submission_id dari klien
  mode              Mode
  instrumentVersion String
  submittedAt       DateTime @default(now())
  durationSec       Int
  pageTimes         Json
  answers           Json                          // kode variabel → nilai (PRD §7.2)
  optionOrder       Json?
  excluded          Boolean  @default(false)
  excludedReason    String?
  dupFingerprint    String                        // HMAC(ip + ua), tetap ada setelah IP dihapus
  meta              ResponseMeta?
  @@index([mode, excluded])
  @@index([submittedAt])
  @@index([dupFingerprint])
}

model ResponseMeta {                               // dipisah agar mudah dibatasi & dihapus
  responseId String   @id @db.Uuid
  response   Response @relation(fields: [responseId], references: [id], onDelete: Cascade)
  ipAddress  String?  @db.Inet
  userAgent  String?
}

model ConsentDecline {
  id         Int      @id @default(autoincrement())
  mode       Mode
  declinedAt DateTime @default(now())
}

model UnitPopulation {
  d8Code     Int
  d9Code     Int                                   // 101–115, 201–207, 301–307, 401–404
  population Int
  @@id([d8Code, d9Code])
}

model AdminUser {
  id           Int      @id @default(autoincrement())
  email        String   @unique
  passwordHash String                              // Argon2id
  createdAt    DateTime @default(now())
  lastLoginAt  DateTime?
  sessions     AdminSession[]
}

model AdminSession {
  id        String    @id                          // token acak 256-bit (disimpan hash-nya)
  adminId   Int
  admin     AdminUser @relation(fields: [adminId], references: [id], onDelete: Cascade)
  expiresAt DateTime
}

model AuditLog {
  id      Int      @id @default(autoincrement())
  adminId Int?
  action  String                                   // LOGIN, EXPORT, SETTINGS_UPDATE, EXCLUDE, ...
  detail  Json
  at      DateTime @default(now())
}
```

### 6.2 Format `answers`

Satu objek datar dengan kode variabel dari PRD §7.2. Nilai pilihan tunggal berupa **kode angka**. Contoh ringkas:

```json
{
  "D1": 2, "D2": 3, "D3": 3, "D4": 1, "D5": 6, "D6": 1, "D7": 4, "D8": 1, "D9": 104,
  "A1_1": 4, "A1_2": 5, "A1_3": 4,
  "A2_1": 4, "A2_2": 2, "A2_3": 3, "A2_4": 1,
  "A7": 4,
  "A8": [1, 4, 12], "A8_OTHER": "Rapat koordinasi mingguan",
  "A9": [13],
  "A10": [2, 5, 9],
  "OCAI_1A_EKS": 7, "OCAI_1B_EKS": 5, "OCAI_1C_EKS": 6, "OCAI_1D_EKS": 8,
  "OCAI_1A_EXP": 8, "OCAI_1B_EXP": 8, "OCAI_1C_EXP": 8, "OCAI_1D_EXP": 7
}
```

- **V5 (aktif sejak 2026-12-18):** OCAI `OCAI_{1..6}{A..D}_{EKS,EXP}`, bilangan bulat 1–10, independen. Slider yang belum dinilai tidak punya kunci (tidak pernah 5).
- **V4 (arsip):** OCAI `OCAI_{1..6}{A..D}_{CUR,PREF}`, bilangan bulat 0–100, Σ 100 per aspek per kolom. Baris V4 (termasuk pilot V4) tidak diubah; `Response.instrumentVersion` membedakannya. Definisi kolom per versi: `src/lib/instrument/versions.ts`.

- Kode opsi = posisi opsi di file instrumen (V4 dan V5 identik untuk Bagian I–III; mulai 1), **bukan** posisi tampil setelah diacak.
- Kode D9 = bilangan bulat `D8 × 100 + posisi unit`: 101–115, 201–207, 301–307, 401–404. Bukan desimal (`1.10` berubah menjadi `1.1` di Excel).
- Mode pilot menambah `FV1`–`FV3` dan `FV_NOTE`.
- Jawaban persetujuan **tidak** disimpan di `answers` maupun diekspor (respons tersimpan selalu berarti "Ya").

## 7. API

| Metode & path | Akses | Fungsi | Respons |
|---|---|---|---|
| `GET /api/config` | publik | Status survei, pilot aktif, pengacakan, versi | 200 |
| `POST /api/responses` | publik | Simpan respons lengkap | 201 baru · 200 duplikat id · 409 survei tutup (`closed`) atau versi instrumen lain (`version_mismatch`) · 422 validasi · 429 rate limit |
| `POST /api/consent-decline` | publik | Tambah penghitung penolakan | 204 |
| `POST /api/survey-start` | publik | Tambah penghitung mulai mengisi | 204 |

Kedua penghitung (`consent-decline`, `survey-start`) memakai rate limit per IP yang sama longgarnya dengan `POST /api/responses` (`RATE_LIMIT_SUBMIT_PER_HOUR`, default 60/jam, limiter terpisah per endpoint, di memori). Lewat batas → 429 tanpa menyimpan apa pun; IP tidak disimpan.
| `GET /api/health` | publik | Cek app + koneksi DB | 200/503 |
| `POST /api/admin/login` · `POST /api/admin/logout` | publik/admin | Sesi admin | 200/401/429 |
| `GET/PUT /api/admin/settings` | admin | Baca/ubah pengaturan survei | 200 |
| `GET /api/admin/stats` | admin | Partisipasi (total, harian, per unit) | 200 |
| `GET /api/admin/results?filters…` | admin | Agregat OCAI, A1–A10, dengan `n` dan `belowThreshold` | 200 |
| `GET /api/admin/responses?page…` | admin | Daftar respons + flag | 200 |
| `PATCH /api/admin/responses/:id` | admin | Body `{ excluded, reason }`; alasan wajib (5–500 karakter) untuk mengecualikan **dan** membatalkan; alasan pembatalan hanya di `audit_log` (`EXCLUDE`/`INCLUDE`). Tidak ada DELETE | 200/404/422 |
| `POST /api/admin/population` | admin | Unggah CSV `d8,d9,populasi` (mengganti seluruh isi `UnitPopulation`; Σ-nya menimpa `totalPopulation`) | 200/422 |
| `GET /api/admin/export?…` | admin | CSV/XLSX/codebook (§5.5); dicatat `EXPORT` di `audit_log` | file |

Isi `POST /api/responses`:

```json
{
  "submissionId": "uuid",
  "mode": "OFFICIAL",
  "instrumentVersion": "V5",
  "answers": { "...": "..." },
  "pageTimes": { "0": 35, "...": 0 },
  "optionOrder": null,
  "website": ""          // honeypot, harus kosong
}
```

Honeypot `website` terisi → server menjawab 201 tanpa menyimpan apa pun (bot tidak mendapat sinyal). `instrumentVersion` selain versi aktif → 409 `{ error: 'version_mismatch', expected: 'V5' }` sebelum validasi skema; klien menampilkan pesan `versionChanged`. Body 422 hanya memuat path field, tidak pernah nilai jawaban. Batas rate limit dibaca dari `RATE_LIMIT_SUBMIT_PER_HOUR` (default 60).

Server menghitung sendiri `durationSec` (jumlah `pageTimes` 0–13, termasuk ringkasan), skor, dan flag. Nilai turunan dari klien tidak dipercaya.

## 8. Validasi

Satu modul `src/lib/validation/` mengekspor:

- `stepSchemas[step]`: dipakai klien untuk tombol *Lanjutkan*.
- `responseSchema`: gabungan semua langkah + `superRefine` lintas butir, dipakai server.

Aturan kunci:
- Kode opsi harus ada di instrumen. D9 harus milik D8.
- A8–A10: array unik 1–3 elemen; opsi eksklusif sendirian; `_OTHER` wajib jika "Lainnya" dipilih dan dilarang jika tidak.
- OCAI V5: 48 kunci `OCAI_{1..6}{A..D}_{EKS,EXP}`, masing-masing `z.number().int().min(1).max(10)`, wajib, tanpa `coerce`; tanpa aturan jumlah. Kosong → `ocaiEmpty`; ada tetapi bukan bilangan bulat 1–10 → `ocaiInteger`.
- OCAI V4 (arsip): `z.number().int().min(0).max(100)`, Σ per aspek per kolom = 100. Tidak lagi dipakai untuk pengisian baru; payload V4 ditolak 409.
- Kunci yang tidak dikenal ditolak (`.strict()`).

## 9. Skor dan flag kualitas

```ts
const TYPES = { A: 'Clan', B: 'Adhocracy', C: 'Market', D: 'Hierarchy' };
// Peran kolom: CUR = V4 Aktual / V5 Kondisi Eksisting (EKS); PREF = V4 Harapan / V5 Ekspektasi (EXP)
score[type][col] = mean(OCAI_{1..6}{letter}_{col})   // absolut; V5 skala 1–10
gap[type] = score[type].PREF - score[type].CUR
// V5 saja: profil relatif (normalisasi deskriptif, bukan skor ipsatif OCAI standar)
rel[aspect][type][col] = OCAI_{aspect}{letter}_{col} / Σ 4 tipe pada aspect & col × 100
relScore[type][col]  = mean over aspects 1–6 of rel[aspect][type][col]   // Σ 4 tipe = 100
relGap[type]         = relScore[type].PREF - relScore[type].CUR
```

Kolom ekspor V5: `{T}_EKS`, `{T}_EXP`, `{T}_GAP`, `{T}_EKS_REL`, `{T}_EXP_REL`, `{T}_GAP_REL`; V4: `{T}_CUR`, `{T}_PREF`, `{T}_GAP`. Agregat = rata-rata skor per responden, selalu dalam satu versi.

| Flag | Aturan |
|---|---|
| `FLAG_DUP` | Ada respons lain dengan `dupFingerprint` sama dan D1–D9 identik dalam 24 jam |
| `FLAG_SPEED` | `durationSec < speedFlagSeconds` (default 300) |
| `FLAG_STRAIGHT` | Semua baris dalam ≥ 4 dari 6 matriks A1–A6 dijawab dengan nilai sama; V5: juga bila 48 nilai OCAI semuanya sama |
| `OCAI_SAME` (khusus analisis anchoring) | Jumlah aspek (0–6) yang keempat nilai kolom pertama sama dengan kolom kedua (V4 CUR = PREF, V5 EKS = EXP) |

Flag dihitung saat dibaca (bukan disimpan) supaya ambang bisa diubah tanpa migrasi.

Implementasi: `src/lib/scoring/ocai.ts` (skor per responden, rata-rata, per aspek; nilai penuh, dibulatkan hanya saat tampil: **2 desimal di dashboard, 4 desimal di ekspor**) dan `src/lib/scoring/flags.ts` (`flagSpeed`, `flagStraight`, `ocaiSame`, `dupFlags`). Semua fungsi skor/flag menerima versi instrumen (default V5). Agregat dashboard (R-23) ada di `src/lib/aggregation/` (filter versi instrumen, mode + satu kode per D1–D9, respons dikecualikan selalu dikeluarkan; setiap blok membawa `n` dan `belowThreshold`).

## 10. Keamanan

| Ancaman | Mitigasi |
|---|---|
| Penyadapan | HTTPS + HSTS via Caddy |
| Spam/bot submit | Honeypot, rate limit per IP (60/jam, in-memory; cukup untuk 1 instance), validasi ketat |
| Pengisian ganda | Penanda lokal + `FLAG_DUP` untuk ditinjau admin (bukan blokir) |
| XSS | React escaping; teks "Lainnya" tidak pernah dirender sebagai HTML; CSP `default-src 'self'` tanpa sumber pihak ketiga (`src/lib/security/headers.ts`). `script-src` memuat `'unsafe-inline'` karena App Router mengalirkan payload lewat `<script>` inline; nonce per permintaan akan membuat halaman prerender menjadi dinamis penuh. Tanpa `'unsafe-eval'` di produksi (zod `jitless`) |
| CSRF admin | Cookie `SameSite=Lax` + token CSRF pada mutasi |
| Brute force login | Rate limit per IP + per email, jeda progresif |
| Formula injection di Excel | Escaping saat ekspor |
| Kebocoran IP | Tabel `ResponseMeta` terpisah, tidak pernah di-`select` oleh agregasi/ekspor; dihapus oleh job retensi |
| Kebocoran rahasia | `.env` di VPS dengan izin 600; tidak di-commit |

`dupFingerprint = HMAC-SHA256(FINGERPRINT_SECRET, ip + '|' + ua)`, sehingga penanda duplikat tetap berfungsi setelah IP mentah dihapus.

## 11. Job terjadwal (container `cron`)

| Job | Jadwal (WIB) | Tindakan |
|---|---|---|
| Backup | Setiap hari 02.00 | `pg_dump` → kompres → enkripsi (age/gpg) → unggah ke object storage; simpan 30 hari |
| Retensi IP/UA | Setiap hari 03.00 | Jika `now > closeAt + 30 hari`: `UPDATE response_meta SET ip_address = NULL, user_agent = NULL` |
| Bersihkan sesi | Setiap jam | Hapus `AdminSession` kedaluwarsa |
| Buka/tutup otomatis | Tidak perlu job | Status dihitung saat permintaan dari `isOpen && now ∈ [openAt, closeAt]` |

Uji pemulihan backup minimal sekali sebelum peluncuran (PRD §8).

## 12. Observabilitas

- `GET /api/health` dipantau uptime checker eksternal setiap 1 menit, dengan notifikasi ke developer.
- Log aplikasi JSON ke stdout (`docker logs`, rotasi 14 hari). **Tanpa** IP, isi jawaban, atau token.
- Error tracking (mis. Sentry) untuk server dan klien, dengan scrubbing body request.
- Dashboard admin sekaligus menjadi pemantau bisnis (respons per hari).

## 13. Konfigurasi (`.env`)

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Koneksi Postgres. Zona sesi tidak perlu diatur di URL: aplikasi selalu menambahkan `-c TimeZone=UTC` (§3) |
| `SESSION_SECRET` | Penandatangan sesi admin |
| `FINGERPRINT_SECRET` | Kunci HMAC fingerprint duplikat |
| `APP_URL` | URL publik; produksi `https://survey-poldevugm.com` |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_KEY`, `BACKUP_S3_SECRET`, `BACKUP_ENCRYPTION_KEY` | Backup |
| `SENTRY_DSN` | Opsional |

Pengaturan yang berubah selama survei (buka/tutup, pilot, pengacakan, ambang) disimpan di tabel `SurveySettings`, bukan `.env`.

Zona waktu tidak dikonfigurasi lewat `.env`. Database selalu UTC (koneksi dikunci di kode, default database lewat migrasi). Container diberi `TZ=UTC`. Tampilan dan ekspor selalu WIB (§3).

## 14. CI/CD

```
push → GitHub Actions: lint · typecheck · Vitest · build · check:bundle (≤ 250 KB gzip) · Playwright (+axe) terhadap DB survei_kementrans_test
tag v* → build image → push ke registry → SSH ke VPS: docker compose pull && prisma migrate deploy && up -d
```

- Migrasi hanya bersifat aditif selama survei berjalan.
- Rollback: deploy ulang tag sebelumnya. Data tidak terdampak karena skema aditif.
- **Freeze:** tidak ada deploy yang mengubah konten atau validasi selama survei resmi dibuka, kecuali perbaikan bug kritis.

## 15. Keputusan arsitektur (ADR ringkas)

| # | Keputusan | Alasan | Alternatif yang ditolak |
|---|---|---|---|
| 1 | Monolit Next.js | 1 developer; survei dan admin berbagi validasi dan konten | Frontend + backend terpisah (biaya pemeliharaan ganda) |
| 2 | `answers` sebagai JSONB | Instrumen bisa direvisi tanpa migrasi; data kecil | 1 kolom per variabel (±120 kolom, migrasi tiap revisi) |
| 3 | Draf hanya di `localStorage` | Sesuai PRD (draf tidak dikirim sebelum Kirim); lebih privat | Draf di server (perlu identitas sesi, menyimpan data yang belum disetujui dikirim) |
| 4 | Tidak memblokir berdasarkan IP | IP kantor dipakai bersama | Blokir IP (menolak responden sah) |
| 5 | IP/UA di tabel terpisah + HMAC fingerprint | Mudah dibatasi dan dihapus tanpa kehilangan deteksi duplikat | IP di tabel utama |
| 6 | Agregasi per permintaan | < 1.000 baris; sederhana | Materialized view/ETL |
| 7 | Rate limit in-memory | Satu instance | Redis (komponen tambahan) |
| 8 | Skor & flag dihitung saat baca | Ambang bisa diubah tanpa migrasi; selalu konsisten | Disimpan saat submit |
| 9 | Kode opsi berbasis posisi di JSON konten | Stabil walau tampilan diacak; konten dikunci per versi | Simpan label teks seperti V3 (rapuh dan besar) |

## 16. Risiko teknis

| Risiko | Dampak | Mitigasi |
|---|---|---|
| VPS mati saat survei | Responden gagal kirim | Draf lokal + tombol Coba lagi; monitor uptime; snapshot VPS |
| Konten berubah setelah ada respons | Data tidak sebanding | `instrumentVersion` per respons; freeze; draf lama dibuang |
| Browser lama/WebView WhatsApp | Tampilan rusak | Uji di WebView Android & Safari iOS; tanpa API eksperimental |
| `localStorage` penuh/diblokir | Tidak ada autosave | Survei tetap jalan, ada pemberitahuan |
| Developer tunggal berhalangan | Operasional terhenti | Runbook singkat (`docs/runbook.md`): deploy, restore, buka/tutup survei, ekspor |
