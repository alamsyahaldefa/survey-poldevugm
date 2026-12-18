# TODO — Website Survei Budaya Organisasi Kementrans 2026

Acuan: `docs/PRD.md` (R-xx), `docs/architecture.md` (§x).
Tanda: `[ ]` belum · `[x]` selesai · **P0** wajib saat peluncuran · **P1** sebelum pilot bila mungkin · **P2** boleh menyusul.
Setiap tugas selesai jika kodenya ter-merge **dan** tesnya ada (kalau relevan).

---

## 0. Non-teknis: keputusan tim kajian (paralel, tidak memblokir minggu 1–3)

- [ ] Pengacakan opsi A8–A10: aktif atau tidak (PRD §13 #1)
- [ ] Kalimat pemberitahuan pencatatan IP di Bagian I (§13 #2)
- [ ] Konfirmasi nomenklatur D8–D9, unit berpopulasi nol, dan status PPPK dengan OSDM (§13 #3)
- [ ] Data populasi per unit dari OSDM (belum ada; default N = 746, ditimpa unggahan per unit) (§13 #4)
- [ ] Izin penggunaan OCAI dan hasil *expert review* (§13 #5)
- [x] Istilah kolom OCAI: "Aktual" atau "Saat ini" (§13 #10) → V5: "Kondisi Eksisting" / "Ekspektasi"
- [ ] **Review teks baru V5 (draf, perlu review tim kajian; §13 #13):** petunjuk OCAI (`ocaiIntro`, `ocaiPageInstruction`), label + catatan + pertanyaan kolom (`ocaiColumns`), kalimat independensi, ujung skala (`ocaiScale`), teks penutup (`closing`), pesan UI `ui_strings.json` `ocai` dan `errors.ocaiEmpty/ocaiInteger`
- [ ] FV2 pilot masih menyebut "alokasi 100 poin OCAI" padahal V5 skala 1–10: ubah redaksi atau biarkan demi perbandingan pilot V4/V5? (§13 #14)
- [ ] Ambang durasi "terlalu cepat" (§13 #7, default 5 menit)
- [ ] Persetujuan platform dan tata kelola data (§13 #12)
- [ ] Daftar peserta pilot (±20–30 pegawai lintas D8/D6)
- [ ] Tanggal buka dan tutup survei resmi (1 bulan)
- [ ] Review `content/ui_strings.json` (teks antarmuka: tombol, pesan kesalahan, dialog, halaman status) oleh tim kajian

## Minggu 1: Fondasi dan alur responden langkah 0–6

### Infrastruktur (P0)
- [ ] Sewa VPS region Indonesia (2 vCPU/4 GB), domain, dan DNS untuk `survei.` dan `staging.`
- [ ] Hardening VPS: user non-root, SSH key saja, `ufw` (22/80/443), `fail2ban`, auto security updates
- [ ] Siapkan object storage untuk backup
- [x] Inisialisasi repo Next.js + TypeScript strict + ESLint + Prettier
- [x] Taruh `docs/PRD.md`, `docs/architecture.md`, `docs/reference/` (PDF V4, HTML V3), `content/kuesioner_v4.json`
- [ ] `docker-compose.yml`: `caddy`, `app`, `db` (image `postgres:19`, sama dengan lokal), `cron`; `Caddyfile` dengan HSTS dan kompresi (arch §3)
- [ ] Compose: `TZ=UTC` di container `app` dan `db` (arch §3); jalankan migrasi `db_timezone_utc` di produksi
- [ ] `.env.example` sesuai arch §13
- [ ] GitHub Actions: lint, typecheck, Vitest, build (arch §14)
- [ ] Deploy pertama ke staging (halaman "hello")

### Data (P0)
- [x] Skema Prisma sesuai arch §6.1 + migrasi awal
- [x] Seed `SurveySettings` (id = 1)
- [x] Script `npm run admin:create`

### Konten dan validasi (P0)
- [x] `content/ui_strings.json` untuk pesan UI non-instrumen
- [x] Instrument loader + tipe TS dari `kuesioner_v4.json` (arch §4)
- [x] Turunan: daftar langkah, kode opsi, kode D9 bilangan bulat (101–404), peta D8→D9, daftar kolom ekspor
- [x] Tes: jumlah opsi/baris sesuai V4 (D9 15/7/7/4, A8 12, A9 14, A10 14, A1 3, A2 4, A3–A6 5)
- [x] `stepSchemas` dan `responseSchema` Zod (arch §8)
- [x] Tes validasi: kosong ditolak, D9 tidak cocok D8, A8–A10 (0/4 pilihan, eksklusif + lainnya, Lainnya tanpa teks), kunci asing ditolak

### UI responden (P0)
- [x] Layout dan tema dari V3 (PRD §5.4): header, kartu, warna, tipografi, fokus
- [x] Komponen: `ChoiceGroup` (radio/checkbox berbentuk kartu), `Matrix` (tabel desktop / kartu HP), `StepNav`, `ProgressSteps`, `ErrorSummary`
- [x] State machine langkah (arch §5.2) + pencatatan waktu per langkah (R-14)
- [x] Langkah 0: pengantar + persetujuan + teks penutup V4 (R-01, R-02a)
- [x] Alur "Tidak": `POST /api/consent-decline` + halaman terima kasih
- [x] Langkah 1: D1–D9, D9 bertingkat + reset saat D8 berubah (R-05)
- [x] Langkah 2–6: A1–A10, keterangan skala, petunjuk pilihan jamak V4 (R-06–R-08)
- [x] Logika A8–A10: maks. 3, opsi eksklusif, isian Lainnya ≤ 300 karakter
- [x] Pesan error per butir + fokus ke butir pertama yang salah (R-04)
- [x] Chunk Bagian IV gagal diunduh (offline): pesan + *Coba lagi*, jawaban tetap; e2e `setOffline`
- [x] DB e2e dikosongkan (responses, response_meta, consent_declines) di awal setiap run
- [x] Anggaran JS halaman survei: batas 250 KB gzip (PRD §8), Bagian IV via dynamic import + prefetch, `npm run check:bundle`
- [x] Database e2e terpisah `survei_kementrans_test` (dibuat, dimigrasi, dan di-seed otomatis oleh `scripts/e2e-server.mjs`)

## Minggu 2: OCAI, kirim, autosave, pilot

### OCAI (P0)
- [x] Layar pembuka Bagian IV: tujuan, 5 petunjuk, tabel contoh lengkap, penjelasan, kalimat bantuan (R-09)
- [x] Langkah 7–12: tabel OCAI desktop / kartu HP dengan total menempel di bawah
- [x] Input bilangan bulat 0–100; kosong ≠ 0; tidak ada isi otomatis
- [x] Total berjalan dengan teks + ikon ("85 / 100 — kurang 15") + `aria-live`
- [x] Tidak ada peringatan untuk Aktual = Harapan; urutan A–D tetap
- [x] Tautan "Lihat petunjuk" di aspek 2–6
- [x] Tes Zod OCAI: Σ ≠ 100, desimal, negatif, > 100, string kosong, 0 sah, CUR = PREF sah

### Ringkasan dan kirim (P0)
- [x] Langkah 13: ringkasan per bagian + tautan "ubah" + teks penutup V4 (R-10)
- [x] `POST /api/responses`: Zod penuh, honeypot, cek status survei, rate limit in-memory, `ON CONFLICT DO NOTHING` (R-12, arch §7)
- [x] Simpan `ResponseMeta` (IP/UA) + `dupFingerprint` HMAC (arch §10)
- [x] Penanganan gagal jaringan + *Coba lagi* dengan `submissionId` sama
- [x] Halaman terima kasih; set penanda selesai (R-13)
- [x] Halaman status: belum dibuka / ditutup / sudah mengisi (R-15)
- [x] `GET /api/config`, `GET /api/health`

### Draf lokal (P0)
- [x] Autosave `localStorage` dengan debounce, format arch §5.3 (R-11)
- [x] Dialog "Lanjutkan pengisian sebelumnya?" + *Mulai ulang*
- [x] Buang draf jika `instrumentVersion` berbeda
- [x] Tautan "Berhenti dan hapus jawaban saya" (R-11a)
- [x] Fallback jika `localStorage` tidak tersedia

### Mode pilot (P1)
- [x] Rute `/pilot` aktif hanya jika `pilotEnabled` (R-16, R-18)
- [x] Tambah teks FV1–FV3 + catatan ke `kuesioner_v4.json` (bagian pilot)
- [x] Halaman FV1–FV3 + catatan sebelum ringkasan (ikut satu POST)
- [x] `mode = PILOT` disimpan; draf/penanda lokal terpisah dari mode resmi

### Opsional terkonfigurasi (P1)
- [x] Pengacakan opsi substantif A8–A10 (Tidak ada/Lainnya tetap di akhir) + simpan `optionOrder` (R-08)

### Tes e2e (P0)
- [x] Playwright: isi survei lengkap di 360×740 dan 1280×800
- [x] Lanjutkan draf setelah reload
- [x] Klik Kirim dua kali → satu baris di DB
- [x] Tolak persetujuan → tidak ada baris `Response`

## Minggu 3: Panel admin dan ekspor

### Autentikasi (P0)
- [x] Login email + kata sandi (Argon2id), sesi DB, cookie `HttpOnly; Secure; SameSite=Lax` (R-20)
- [x] Rate limit login + jeda progresif
- [x] Middleware proteksi `/admin/*` dan `/api/admin/*` + token CSRF
- [x] Logout + pembersihan sesi kedaluwarsa

### Pengaturan (P0)
- [x] Halaman pengaturan: buka/tutup manual, `openAt`/`closeAt`, pilot, pengacakan, ambang n, ambang durasi (R-21)
- [ ] Job terjadwal per jam hapus `AdminSession` kedaluwarsa (arch §12); sementara dibersihkan saat login/logout

### Pemantauan (P0)
- [x] Kartu ringkas: total, menolak, hari ini, median durasi, tingkat respons (R-22)
- [x] Grafik respons harian (per hari kalender WIB)
- [x] Tabel jumlah respons per D8/D9 (tanpa persentase per unit)

- [x] Unggah CSV populasi `d8,d9,populasi` → `UnitPopulation`; persentase per unit; populasi efektif = Σ unit jika ada, selain itu `totalPopulation` (R-22) + tes
### Hasil agregat (P0 untuk OCAI dan partisipasi; P1 untuk sisanya)
- [x] Filter D1–D9 + mode; tampilkan *n* dan peringatan n < ambang (R-23)
- [x] Skor OCAI (Clan/Adhocracy/Market/Hierarchy) Aktual/Harapan/Gap: radar/bar + tabel + per aspek, dengan label "penekanan relatif"
- [x] Tes skor: fixture yang dihitung manual + invarian Σ tipe = 100
- [x] A1–A6: stacked bar + persentase sesuai aturan analisis V4
- [x] A7: menghambat/netral/mendukung
- [x] A8–A10: peringkat % responden valid + daftar isian Lainnya
- [x] Tidak ada indeks gabungan Bagian III; butir negatif tidak dibalik

### Daftar respons (P0)
- [x] Tabel paginasi: waktu, durasi, mode, flag DUP/SPEED/STRAIGHT (R-24, arch §9)
- [x] Kecualikan/batalkan pengecualian + alasan

### Ekspor (P0 CSV, P1 XLSX)
- [x] Builder kolom dari instrument loader sesuai PRD §7.2 (R-25)
- [x] CSV: BOM, CRLF, quote, anti formula injection
- [x] Codebook (variabel, label, nilai → label)
- [x] XLSX: sheet `data` + `codebook`
- [x] Filter mode dan excluded
- [x] Kolom `WAKTU` dalam WIB via `wibIso` (`+07:00`) + tes respons 23.30 WIB
- [x] Tes: urutan kolom, dummy `_OPT_n`, tidak ada kolom IP/UA, karakter "–" tampil benar di Excel

### Audit (P1)
- [x] `AuditLog` untuk login, ekspor, perubahan pengaturan, pengecualian (R-26)

## Minggu 4: Pengerasan dan pilot

### Aksesibilitas (P0)
- [x] Tes axe di Playwright untuk semua langkah survei (0 serius/kritis) — `tests/e2e/a11y.spec.ts`, `a11y.settings.spec.ts`: semua langkah kosong/galat/terisi + halaman status
- [x] Lighthouse Accessibility ≥ 95 — mobile 2026-12-14: `/` 100, langkah 0 100, OCAI aspek 1 100 (Performance `/` 89, langkah 0 100)
- [x] Uji keyboard penuh (tanpa mouse) — otomatis: Tab/Spasi/ketik dari persetujuan sampai kirim, fokus ≥ 3 px, urutan atas→bawah
- [ ] Uji TalkBack (Android) dan NVDA atau VoiceOver
- [x] Cek kontras palet Poldev UGM (menggantikan V3; axe 0 serius/kritis di semua tes e2e)
- [x] Reflow 320 px dan zoom 200% tanpa scroll horizontal; target sentuh ≥ 44 px (otomatis, viewport 320 dan 640 px)

### Kinerja dan kompatibilitas (P0)
- [x] Bundle JS awal survei ≤ 250 KB gzip dan OCAI tetap chunk terpisah — 191,0 KB (polyfill `noModule` tidak dihitung; logo tanpa `next/image`). `check:bundle` di CI menunggu GitHub Actions
- [ ] Uji di throttling 3G lambat
- [ ] Uji di WebView WhatsApp (Android), Safari iOS, Chrome Android, browser desktop — otomatis: proyek Playwright `webkit-iphone` dan `chromium-pixel` (alur responden); perangkat nyata masih manual
- [ ] Uji beban ringan: ±300 submit dalam 10 menit — skrip siap (`npm run load:test`, deploy/README.md); belum dijalankan ke staging (staging belum ada)

### Operasional (P0)
- [ ] Container `cron`: backup harian terenkripsi ke object storage (arch §11) — container + backup lokal terenkripsi berjalan di produksi (`deploy/cron`); **sisa: isi `BACKUP_S3_*`** (object storage belum ada)
- [x] **Uji restore backup**: 2026-12-14 di server produksi ke DB terpisah `restore_check` (jumlah baris sama, lalu dihapus); ulangi dari object storage setelah tersedia
- [x] Job retensi IP/UA (30 hari setelah `closeAt`)
- [ ] Uptime monitor ke `/api/health` + notifikasi — butuh akun layanan eksternal (runbook §7)
- [x] Error tracking dengan scrubbing body (server, opsional `SENTRY_DSN`; klien tidak, demi bundle)
- [x] Rotasi log (14 × 10 MB per layanan); log JSON tanpa IP dan jawaban
- [x] Header keamanan: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy` (`src/lib/security/headers.ts`; HSTS juga di Caddy)
- [x] Pipeline deploy tag → produksi (arch §14) — perlu secret `DEPLOY_*` di GitHub sebelum dipakai
- [x] `docs/runbook.md`: deploy, rollback, restore, buka/tutup survei, ekspor, buat admin

### Pilot (P1)
- [ ] Deploy produksi; aktifkan `/pilot`; bagikan ke peserta pilot
- [ ] Pantau 3–5 hari: durasi (target 16–25 menit), tingkat putus, error
  - Alat: halaman Admin → Pilot (FV1–FV3, FV_NOTE, kuartil durasi, persetujuan ditolak vs respons, anchoring 0–6) + CSV pilot
- [ ] Analisis FV1–FV3 + catatan
- [ ] Evaluasi *anchoring bias*: % aspek dengan Aktual = Harapan
- [ ] Rekap temuan untuk tim kajian

## Minggu 5: Revisi dan peluncuran

- [ ] Terapkan revisi konten dari pilot (jika ada) → naikkan `INSTRUMENT_VERSION`
- [ ] Terapkan keputusan §0 yang tersisa (pengacakan, teks IP, istilah kolom)
- [ ] Pastikan populasi sesuai rekap terbaru (unggah per unit atau `totalPopulation`)
- [ ] Nonaktifkan mode pilot; pastikan data pilot tidak masuk ke tampilan resmi
- [ ] Atur `openAt`/`closeAt` (1 bulan)
- [ ] Uji asap di produksi: satu respons uji → kecualikan setelahnya
- [ ] **Freeze** konten dan validasi
- [ ] Bagikan tautan resmi

## Selama survei (minggu 5–9)

- [ ] Cek dashboard harian; laporkan tingkat respons per unit ke tim kajian
- [ ] Tinjau flag DUP/SPEED/STRAIGHT mingguan
- [ ] Verifikasi backup mingguan
- [ ] Bantu tim kajian menyusun pengingat partisipasi untuk unit dengan respons rendah

## Setelah ditutup

- [ ] Pastikan survei tertutup otomatis di `closeAt`
- [ ] Ekspor final CSV/XLSX + codebook → serahkan ke tim analisis
- [ ] Verifikasi job retensi menghapus IP/UA pada hari ke-30
- [ ] Arsipkan backup final; putuskan masa simpan data dengan tim kajian
- [ ] Putuskan nasib VPS (matikan atau pertahankan read-only)

## Backlog (P2)

- [ ] TOTP 2FA untuk admin
- [ ] Ekspor ZIP (CSV data + codebook sekaligus)
- [ ] Unduhan grafik dashboard sebagai PNG untuk laporan

## Portal Poldev UGM + pindah rute (2026-12-13)

- [x] `/` = homepage portal "Survei Poldev UGM" (Server Component, teks di `ui_strings.json` `portal`, tujuan & cakupan dari V4 apa adanya, status dari `SurveySettings`)
- [x] Survei pindah ke `/budayakementrans`, pilot ke `/budayakementrans/pilot`; `/pilot` → 308
- [x] Persetujuan hanya di langkah 0 V4; draf menyimpan persetujuan, draf tanpa persetujuan dibuang; tes e2e `consent-gate`
- [x] Palet Poldev UGM + logo di homepage, survei, admin (PRD §5.4)
- [x] `check:bundle` per rute (survei ≤ 250 KB, homepage ≤ 200 KB tanpa kode survei)
- [x] Isi kontak tim kajian (`portal.contact` = poldev.fisipol@ugm.ac.id)
- [ ] Review teks portal oleh tim kajian
- [ ] Caddyfile untuk `survey-poldevugm.com` (bersama `docker-compose.yml`)

## Redesign panel admin (2026-12-14)

- [x] shadcn/ui (disalin ke `src/components/ui/`, Radix + Tailwind), lucide-react, TanStack Table v9, Sonner; Recharts dibungkus `ChartContainer`
- [x] Token shadcn dipetakan ke palet Poldev (`src/app/admin/admin.css`, entri Tailwind terpisah yang hanya dimuat `/admin/*`); ramp biru untuk grafik, Harapan diarsir + label nilai (tidak hanya warna)
- [x] Sidebar kiri (grup Survei / Data & sistem, status survei, email, Keluar), ciut ke ikon (localStorage `admin.sidebar`), drawer < 1024 px (focus trap, Esc); topbar: tombol menu + breadcrumb; route group `(panel)`
- [x] Pemantauan (kartu KPI, grafik, tabel unit header lengket), Hasil (panel filter + Tabs), Respons (TanStack Table, Dialog kecualikan + toast), Pilot, Ekspor (kartu format, ringkasan, unduh dengan status), Pengaturan (Card + Switch + AlertDialog saat membuka survei), Login (kartu + logo); skeleton & empty state
- [x] `check:bundle`: radix/shadcn/TanStack/Sonner/lucide dilarang di chunk survei & homepage (penanda diuji-diri ada di chunk admin); JS survei identik dengan sebelum redesign
- [x] Tes e2e admin diperbarui (selector role/label), `admin-shell.settings.spec.ts` (navigasi, ciut, drawer, keyboard, axe semua halaman 1280/360)
- [x] Screenshot review: `SCREENSHOTS=1 npx playwright test admin-screenshots --project=settings --no-deps` → `screenshots/admin/` (lokal)
- [ ] Review screenshot oleh pengguna, lalu push/deploy
- [ ] Pengurutan kolom Respons saat ini hanya dalam halaman yang tampil (loader mengurutkan terbaru dulu); pengurutan lintas halaman butuh parameter `sort` di `loadResponseList` (perlu keputusan)

## OCAI V5: skala independen 1–10 dengan slider (2026-12-18)

Keputusan pengguna 2026-12-18; acuan `docs/reference/Simulasi_Modified_OCAI_Kementrans_Slider_1-10 (2).html`. Aturan 100 poin = V4 (arsip).
- [x] `content/kuesioner_v5.json` (I–III dan 24 pernyataan = V4; petunjuk OCAI dan penutup = draf) (R-09)
- [x] Instrumen aktif V5; definisi kolom per versi (`src/lib/instrument/versions.ts`); migrasi `SurveySettings.instrumentVersion = 'V5'`
- [x] Zod V5: 48 kunci `_EKS/_EXP` int 1–10, wajib, tanpa coerce; payload versi lain → 409 `version_mismatch`; draf V4 dibuang (`versionChanged`)
- [x] Slider responden: tanpa nilai awal, `pan-y`, ketuk vs gulir, keyboard, penghitung x/8 dan x dari 48, error + fokus slider kosong pertama, tanpa hasil ke responden (R-09)
- [x] Skor V5 absolut + relatif (`_REL`), `OCAI_SAME` per versi, `FLAG_STRAIGHT` + 48 nilai OCAI sama
- [x] Admin: pemilih versi (hasil, pilot, respons, ekspor; default V5); hasil V5 "Skor absolut 1–10" / "Profil relatif 0–100" + catatan wajib; pilot: durasi Bagian IV, FV2, OCAI_SAME per versi (R-16, R-23, R-24)
- [x] Ekspor V5 (`OCAI_1A_EKS`…, `Clan_EKS`…`Clan_GAP_REL`) + codebook; V4 tetap `_CUR/_PREF`; satu versi per berkas (R-25)
- [x] Tes unit (skema, skor, ekspor, pemisahan V4/V5) dan e2e (slider, keyboard, scroll, DB V5, ekspor V4/V5 terpisah, axe)
- [ ] Review screenshot langkah OCAI (desktop dan HP) oleh pengguna, lalu push/deploy
- [ ] Pilot ulang V5 lewat toggle pilot yang ada; bandingkan pilot V4 vs V5 di dashboard Pilot
