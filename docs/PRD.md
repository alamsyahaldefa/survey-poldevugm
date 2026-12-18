# PRD — Website Survei Budaya Organisasi Kementerian Transmigrasi 2026

| | |
|---|---|
| Versi dokumen | 1.1 (draf, dicek ulang terhadap V4) |
| Tanggal | 8 Desember 2026 |
| Sumber konten | Kuesioner Survei Budaya Organisasi Kementrans **V4** (PDF) |
| Acuan prototipe | Simulasi Survei OCAI Kementrans **V3** (HTML, mode lokal) |
| Pemilik produk | Tim kajian UGM (bersama Biro OSDM) |
| Pengembang | 1 orang fullstack |
| Lampiran | `kuesioner_v4.json` (seluruh teks butir V4 dalam format data) |

---

## 1. Latar belakang

Tim kajian UGM bersama Biro OSDM melaksanakan kajian budaya organisasi Kementerian Transmigrasi. Instrumennya (V4) terdiri atas empat bagian: pengantar dan persetujuan, profil responden (D1–D9), identifikasi dan diagnosis budaya (A1–A10), serta profil budaya OCAI (6 aspek). **Sejak 2026-12-18 instrumen aktif adalah V5**: Bagian I–III sama dengan V4, sedangkan OCAI dinilai independen pada skala 1–10 per pernyataan untuk Kondisi Eksisting dan Ekspektasi (slider). Format V4 (alokasi 100 poin untuk Aktual dan Harapan) menjadi arsip untuk data yang sudah masuk, termasuk pilot V4.

Prototipe V3 sudah membuktikan alur pengisian di browser, tetapi datanya hanya tersimpan di `localStorage` perangkat masing-masing dan harus digabung manual dari file CSV. Website ini menggantikan prototipe tersebut dengan sistem daring yang menyimpan respons ke server, memantau partisipasi, dan menyediakan ekspor data untuk analisis.

## 2. Tujuan dan ukuran keberhasilan

| Tujuan | Ukuran |
|---|---|
| Mengumpulkan respons lengkap dan valid | Target ≥ 300 respons lengkap dari populasi ±700–746 pegawai (≥ 40%) selama 1 bulan |
| Data bersih tanpa olah manual | 100% respons tersimpan memenuhi validasi (semua butir terisi, total OCAI = 100) |
| Pengisian lancar di HP | Median durasi ≤ 25 menit; tingkat putus di tengah jalan < 30% dari yang menyetujui |
| Pemantauan real time | Tim UGM bisa melihat jumlah respons per kelompok unit setiap hari |
| Aksesibel | Lolos audit WCAG 2.1 AA (otomatis + manual) sebelum peluncuran |

**Di luar cakupan (non-goals):** analisis statistik lanjutan (regresi, uji beda) di dalam aplikasi, multi-survei atau pembuat kuesioner generik, integrasi dengan SIMPEG/SSO kementerian, notifikasi email ke pegawai, dan bahasa selain Indonesia.

## 3. Pengguna

| Persona | Kebutuhan |
|---|---|
| **Responden** — pegawai Kementrans (PNS, PPPK penuh/paruh waktu) di kantor pusat dan balai daerah, mayoritas lewat HP | Mengisi dengan mudah dan cepat, bisa melanjutkan jika terputus, yakin jawabannya anonim |
| **Admin** — tim kajian UGM (satu peran, akses penuh) | Memantau partisipasi, melihat hasil agregat, mengunduh data mentah, membuka/menutup survei |

Biro OSDM dan pimpinan **tidak** mendapat akses ke aplikasi. Hasil diserahkan oleh tim UGM dalam bentuk laporan.

## 4. Keputusan yang sudah ditetapkan

| # | Topik | Keputusan |
|---|---|---|
| 1 | Hosting | Cloud VPS |
| 2 | Akses responden | Satu tautan terbuka untuk semua pegawai, tanpa login/token |
| 3 | Metadata teknis | Server boleh mencatat IP address dan user-agent (lihat §9 soal batasannya) |
| 4 | Butir wajib | Semua butir wajib diisi, tidak ada opsi "lewati". Ini menjawab catatan V4 yang meminta mekanisme *missing/skip* diputuskan sebelum peluncuran; karena semua wajib, tidak ada jawaban "tidak relevan" yang perlu dikodekan (dan tidak boleh dikodekan sebagai 0) |
| 5 | Lanjutkan nanti | Progres disimpan otomatis di perangkat/browser yang sama |
| 6 | Admin | Hanya tim UGM, satu peran, melihat semua data dan dashboard |
| 7 | Ekspor | CSV dan Excel (.xlsx) |
| 8 | Skala | Populasi ±700, target respons < 300 (rencanakan kapasitas hingga 1.000) |
| 9 | Jadwal | Secepatnya; survei dibuka selama 1 bulan |
| 10 | Pembangunan | Dibangun sendiri oleh 1 developer fullstack |
| 12 | Aksesibilitas | Ramah HP dan memenuhi WCAG 2.1 AA |

## 5. Ruang lingkup fitur

Prioritas: **P0** = wajib saat peluncuran, **P1** = wajib sebelum pilot jika memungkinkan, **P2** = boleh menyusul.

### 5.1 Alur responden (P0)

**Rute (2026-12-13).** `/` = portal "Survei Poldev UGM" (Server Component, tanpa bundle survei; kartu survei berisi paragraf tujuan dan cakupan V4 apa adanya, status Dibuka/Belum dibuka/Ditutup dari `SurveySettings`, tombol *Mulai survei* hanya saat dibuka). Survei resmi di `/budayakementrans`; langkah 0 tetap Bagian I V4 (pengantar + persetujuan), tanpa layar persetujuan kedua di portal. D1 dst. tidak dapat diakses tanpa "Ya" di langkah 0, termasuk lewat draf (draf menyimpan persetujuan; draf tanpanya dibuang) atau URL. Domain produksi: `survey-poldevugm.com`.

Urutan halaman (14 langkah, sama dengan V3 minus halaman uji keterbacaan):

| Langkah | Isi |
|---|---|
| 0 | Bagian I — Pengantar dan persetujuan |
| 1 | Bagian II — Profil responden D1–D9 |
| 2–6 | Bagian III — Diagnosis: (A1, A2), (A3, A4), (A5, A6), (A7, A8), (A9, A10) |
| 7–12 | Bagian IV — OCAI, satu aspek per layar (1–6) |
| 13 | Ringkasan sebelum kirim → tombol **Kirim jawaban** |
| — | Halaman terima kasih |

**Kebutuhan fungsional:**

- **R-01 Persetujuan.** Pilihan "Ya" melanjutkan survei. Pilihan "Tidak" menampilkan halaman terima kasih dan **tidak menyimpan apa pun** ke server selain penambahan penghitung anonim "menolak" (tanpa IP).
- **R-02 Indikator kemajuan.** Tampilkan bagian aktif (1. Intro · 2. Profil · 3. Diagnosis · 4. OCAI) dan bilah kemajuan. Judul bagian memakai redaksi V4 persis ("BAGIAN I — Pengantar dan persetujuan", dst.).
- **R-02a Teks pengantar tiap bagian.** Semua teks penjelas V4 ditampilkan apa adanya (tersedia di `kuesioner_v4.json`): paragraf pengantar dan kalimat penutup Bagian I ("Jika bersedia, silakan lanjutkan…"), petunjuk Bagian II ("Pilih satu jawaban pada setiap pertanyaan… bukan penilaian individu."), petunjuk D9 ("Pilih unit kerja tempat Bapak/Ibu melaksanakan tugas saat ini."), petunjuk Bagian III (rentang tiga bulan terakhir), keterangan skala tiap matriks ("1 = … ; 2 = …"), dan petunjuk Bagian IV. Prototipe V3 meringkas sebagian teks ini; website harus memakai redaksi V4.
- **R-03 Navigasi.** Tombol *Kembali* dan *Lanjutkan*. Validasi dijalankan saat menekan *Lanjutkan*. Jawaban yang sudah diisi tetap ada saat kembali.
- **R-04 Validasi wajib.** Semua butir wajib diisi. Pesan kesalahan muncul di atas formulir dan di dekat butir yang belum terisi, lalu fokus pindah ke butir pertama yang bermasalah.
- **R-05 D9 bertingkat.** Opsi D9 ditampilkan sesuai jawaban D8. Jika D8 diubah, jawaban D9 dikosongkan.
- **R-06 Matriks skala (A1–A6).** Desktop: tabel (baris = pernyataan, kolom = skala). HP (< 640 px): setiap pernyataan menjadi kartu dengan pilihan skala tersusun vertikal dan label lengkap (bukan hanya angka 1–5).
- **R-07 A7.** Pilihan tunggal 5 opsi.
- **R-08 A8–A10 pilihan jamak.**
  - Petunjuk di bawah pertanyaan memakai redaksi V4: "Pilih maksimal tiga jawaban. Tidak perlu mengurutkan pilihan." (bukan "Pilih 1–3 opsi" seperti V3).
  - Minimal 1, maksimal 3 pilihan. Pilihan ke-4 ditolak dengan pesan "Maksimal tiga pilihan."
  - Opsi "Tidak ada … (pilihan tunggal)" bersifat eksklusif: memilihnya menghapus pilihan lain, dan memilih opsi lain menghapusnya.
  - Memilih "Lainnya" memunculkan isian teks wajib (maks. 300 karakter).
  - Pengacakan urutan opsi substantif: **dapat diaktifkan lewat konfigurasi** (default mati sampai tim kajian memutuskan, lihat §13). Jika aktif, urutan acak dicatat per respons. Opsi "Tidak ada" dan "Lainnya" selalu di posisi terakhir.
- **R-09 OCAI (V5, skala independen 1–10; keputusan 2026-12-18).** Acuan perilaku: `docs/reference/Simulasi_Modified_OCAI_Kementrans_Slider_1-10 (2).html`; pernyataan dan judul aspek tetap V4.
  - Satu aspek per layar; tiap pernyataan 1A–6D punya dua slider: **Kondisi Eksisting** dan **Ekspektasi**, rentang 1–10, langkah 1. Desktop: pernyataan kiri, dua slider kanan; HP: menumpuk.
  - **Tidak ada nilai awal.** Status awal "—" / `aria-valuetext="Belum dinilai"`, tanpa thumb. Nilai baru tercatat saat responden menggeser, mengetuk track, atau menekan panah/Home/End/PageUp/PageDown (dari kosong: End = 10, tombol lain = 1). Nilai yang belum dinilai tidak pernah disimpan sebagai 5.
  - Cegah perubahan tak sengaja: `touch-action: pan-y`; gulir halaman, roda mouse, dan ketukan saat halaman masih bergulir tidak mengubah nilai.
  - Nilai besar tampil di sebelah label; penghitung "x/8 terisi" per aspek dan "x dari 48 penilaian" (`aria-live="polite"`).
  - *Lanjutkan* hanya jika 8 nilai aspek terisi; slider kosong diberi pesan error masing-masing dan fokus pindah ke slider kosong pertama. **Tidak ada total 100 dan tidak ada validasi jumlah.** Eksisting dan Ekspektasi boleh sama atau berbeda, tanpa peringatan (kesamaan hanya diukur diam-diam untuk *anchoring*, `OCAI_SAME`).
  - Warna: Eksisting `--brand-primary`, Ekspektasi `--brand-primary-light` di latar `--brand-tint`, selalu disertai label teks.
  - Layar pembuka Bagian IV: paragraf tujuan, petunjuk V5 (draf, perlu review tim kajian), penjelasan dua kolom, ujung skala "1 · Sangat rendah" / "10 · Sangat tinggi", kalimat bantuan. Aspek 2–6: "Lihat petunjuk".
  - Responden tidak melihat hasil/profil apa pun (tidak ada "Lihat hasil", "Isi data contoh", unduh, cetak). Nama tipe budaya tidak pernah tampil ke responden. Urutan A–D tetap.
  - Label input: "1A, Kondisi Eksisting" dan sejenisnya; `aria-valuetext` "7 dari 10" / "Belum dinilai"; target sentuh ≥ 44 px.
  - **V4 (arsip, untuk data lama):** kolom Aktual/Harapan, bilangan bulat 0–100, 0 sah dan kosong tidak sah, Σ tiap kolom = 100 per aspek, total berjalan dengan teks + ikon, tabel contoh 40/10/20/30 dan 25/25/30/20. Aturan ini tidak lagi berlaku untuk pengisian baru.
- **R-10 Ringkasan sebelum kirim.** Daftar bagian dengan status lengkap dan tautan "ubah" ke tiap langkah. Teks penutup V5 (draf, perlu review tim kajian): "Terima kasih. Sebelum mengirim jawaban, pastikan setiap pernyataan pada setiap aspek sudah dinilai pada kedua kolom." (V4: "…pastikan setiap kolom pada setiap aspek berjumlah tepat 100.")
- **R-11 Simpan otomatis (lanjutkan nanti).** Jawaban dan posisi langkah disimpan ke `localStorage` setiap kali ada perubahan. Saat halaman dibuka kembali di browser yang sama, tampilkan "Lanjutkan pengisian sebelumnya?" dengan pilihan *Lanjutkan* atau *Mulai ulang*. Draf dihapus setelah berhasil dikirim. Draf **tidak** dikirim ke server sebelum tombol *Kirim*.
- **R-11a Berhenti kapan saja.** Sesuai V4 ("dapat menghentikan pengisian sebelum mengirim jawaban"), sediakan tautan "Berhenti dan hapus jawaban saya" di setiap langkah. Tautan ini menghapus draf lokal tanpa mengirim apa pun ke server.
- **R-12 Kirim.** Satu permintaan `POST` berisi seluruh jawaban. Server memvalidasi ulang semua aturan (R-04 s.d. R-09). Jika jaringan gagal, tampilkan pesan dan tombol *Coba lagi* tanpa kehilangan jawaban. Gunakan `submission_id` (UUID yang dibuat di klien) agar pengiriman ganda karena klik berulang hanya tersimpan sekali (idempoten).
- **R-13 Pencegahan pengisian ganda (ringan).** Setelah mengirim, browser diberi penanda. Membuka tautan lagi di browser yang sama menampilkan "Anda sudah mengisi survei ini. Terima kasih." **Jangan memblokir berdasarkan IP**, karena banyak pegawai kantor pusat atau balai berbagi satu IP publik. IP dan user-agent hanya dipakai untuk menandai kemungkinan duplikat di dashboard (lihat R-24).
- **R-14 Pencatatan durasi.** Catat waktu aktif per langkah (detik) dan durasi total, seperti V3 (`TIME_PAGE_n`, `DURASI_DETIK`).
- **R-15 Status survei.** Jika survei belum dibuka atau sudah ditutup, tampilkan halaman informasi dan jangan tampilkan formulir.

### 5.2 Mode pilot (P1)

**Maksudnya:** catatan internal V4 mensyaratkan pilot sebelum distribusi (uji durasi, keterpahaman, dan *anchoring bias*). Mode pilot adalah **tautan terpisah** (`/budayakementrans/pilotv5` untuk uji ulang OCAI V5, dibuka toggle pilot; `/budayakementrans/pilot` = pilot V4 yang sudah selesai dan hanya menampilkan halaman "pilot selesai"; `/pilot` dan `/pilotv5` dialihkan permanen 308) dari aplikasi yang sama, dipakai oleh sekelompok kecil pegawai sebelum peluncuran resmi.

- **R-16** Alur sama dengan survei resmi, ditambah satu halaman "Review pengalaman pengisian" (FV1–FV3 dan catatan bebas, teks sama seperti V3) setelah aspek OCAI 6 dan **sebelum** ringkasan, sehingga jawaban FV ikut dalam satu pengiriman bersama jawaban lain (keputusan 2026-12-08).
- **R-17** Respons pilot ditandai `mode = PILOT` dan **dikecualikan** dari dashboard dan ekspor resmi secara default. Admin bisa memfilter dan mengekspornya terpisah.
- **R-18** Mode pilot bisa dimatikan admin setelah pilot selesai.

Manfaatnya, pilot dijalankan di server dan perangkat sungguhan (bukan file HTML lokal), data pilot langsung terkumpul di satu tempat, dan data resmi tidak tercampur data uji. Biayanya kecil karena halaman FV sudah ada di V3.

### 5.3 Panel admin (P0 kecuali disebut lain)

- **R-20 Login.** Email + kata sandi (hash Argon2id), sesi via cookie `HttpOnly; Secure; SameSite=Lax`, batas percobaan login. TOTP 2FA = P2. Akun dibuat lewat perintah CLI, tanpa pendaftaran publik.
- **R-21 Pengaturan survei.** Buka/tutup survei (manual + jadwal tanggal buka/tutup), aktif/nonaktif mode pilot, aktif/nonaktif pengacakan A8–A10.
- **R-22 Pemantauan partisipasi.**
  - Kartu ringkas: total respons lengkap, jumlah menolak persetujuan, respons hari ini, median durasi, perkiraan tingkat respons (respons ÷ populasi efektif). Populasi efektif: jika tabel `unit_population` berisi data, pembagi = Σ populasi per unit (menimpa N = 746); jika kosong, pakai `totalPopulation` (default 746).
  - Grafik respons harian.
  - Tabel per D8 dan D9: jumlah respons. Admin dapat mengunggah CSV `d8,d9,populasi`; jika ada, tabel menampilkan populasi dan persentase per unit, dan Σ populasi per unit menimpa N = 746. Tanpa unggahan, tabel hanya menampilkan jumlah respons.
- **R-23 Hasil agregat.**
  - Filter: versi instrumen (default V5; V4 dan V5 tidak pernah digabung dalam satu agregat), D1–D9 (bisa kombinasi) dan mode (resmi/pilot).
  - **OCAI V5:** dua mode tampilan, "Skor absolut 1–10" dan "Profil relatif 0–100"; skor rata-rata Clan/Adhocracy/Market/Hierarchy (Eksisting, Ekspektasi, Gap bertanda) sebagai grafik dan tabel, ditambah rata-rata per aspek 1–6. Catatan wajib: "Skor independen 1–10; profil relatif adalah normalisasi deskriptif, bukan skor ipsatif OCAI standar."
  - **OCAI V4 (arsip):** Aktual, Harapan, Gap sebagai penekanan relatif 0–100.
  - **A1–A6:** distribusi per baris (stacked bar) dan persentase sesuai catatan analisis V4:
    - A1: % memahami/sangat memahami (4–5)
    - A2: distribusi + % cukup memahami/memahami dengan baik (3–4)
    - A3, A6: % positif (4–5) / netral (3) / negatif (1–2)
    - A4, A5: % sering/sangat sering (4–5)
  - **A7:** % menghambat (1–2) / netral (3) / mendukung (4–5).
  - **A8–A10:** peringkat opsi berdasarkan % responden valid yang memilih (total bisa > 100%), plus daftar isian "Lainnya".
  - **Tidak ada skor indeks gabungan Bagian III.** V4 menegaskan Bagian III tidak membentuk satu indeks psikometrik, jadi dashboard hanya menyajikan per butir/baris. Pernyataan bernada negatif (A4 baris 5, A5 baris 3–5) ditampilkan apa adanya, tidak dibalik skornya.
  - **Aturan sel kecil:** setiap tampilan yang terfilter menampilkan *n*. Jika *n* < 10 (nilai bisa diatur), muncul peringatan "n < 10 — jangan disajikan terpisah dalam laporan". Data tetap terlihat oleh admin karena hanya tim UGM yang mengakses.
- **R-24 Daftar respons.** Tabel respons dengan waktu, durasi, mode, dan penanda kualitas:
  - kemungkinan duplikat (IP + user-agent sama dan jawaban demografi identik dalam 24 jam);
  - durasi sangat singkat (default < 5 menit);
  - pola *straight-lining* (semua baris dijawab dengan nilai sama pada ≥ 4 dari 6 matriks A1–A6; arch §9).

  Admin bisa menandai respons sebagai **dikecualikan** (soft-exclude dengan alasan, bukan dihapus). Respons yang dikecualikan tidak masuk agregat dan diberi kolom penanda di ekspor.
- **R-25 Ekspor.**
  - CSV (UTF-8 dengan BOM, aman dari formula injection seperti V3) dan .xlsx.
  - Satu baris per respons, kolom sesuai §7.
  - Sheet/CSV kedua: **codebook** (kode variabel, label pertanyaan, nilai → label).
  - Opsi: resmi saja / pilot saja / semua; sertakan atau buang respons yang dikecualikan.
  - IP dan user-agent **tidak** ikut diekspor.
- **R-26 Log audit (P1).** Catat login admin, ekspor, perubahan pengaturan, dan pengecualian respons.

### 5.4 Desain UI/UX: dasar dari V3

Tampilan dan alur responden **melanjutkan prototipe V3** (`Simulasi Survei OCAI Kementrans - V3.html`), karena V3 sudah dipakai untuk uji keterpahaman dan usability. Developer memakai V3 sebagai acuan visual, lalu menerapkan perubahan di bawah.

**Dipertahankan dari V3:**

| Elemen | Spesifikasi V3 |
|---|---|
| Tata letak | Satu kolom, kartu putih di tengah (lebar maks. ±920 px), header berlogo Poldev UGM dengan judul "Survei Budaya Organisasi" dan subjudul "Kementerian Transmigrasi \| 2026" (warna: palet Poldev UGM di bawah) |
| Warna | Diganti palet Poldev UGM (tabel *Palet* di bawah); hanya error `#a62f25` dan valid `#18714e` yang tetap dari V3 |
| Tipografi | `system-ui`, 16 px, line-height 1.55; judul bagian 23 px |
| Pilihan jawaban | Setiap opsi berupa kotak berbingkai yang bisa diklik penuh; opsi terpilih diberi bingkai `--brand-primary` dan latar `--brand-tint` |
| Navigasi | Tombol *Kembali* (sekunder) dan *Lanjutkan* (primer) di bawah kartu |
| Progres | 4 label bagian (aktif ditebalkan) + bilah progres `--brand-primary-light`, 14 langkah |
| Pengelompokan halaman | Diagnosis 2 butir per halaman; OCAI 1 aspek per halaman; demografi 1 halaman |
| Matriks desktop | Tabel dengan baris pernyataan dan kolom angka skala, keterangan skala di atas tabel |
| OCAI desktop | Tabel Kode–Pernyataan–Aktual–Harapan dengan baris total berwarna valid/tidak valid |
| Fokus | Outline 3 px `--brand-primary` (di atas latar biru: `--brand-ivory`) untuk fokus keyboard |

**Dihapus dari V3** (khusus simulasi): kotak "Mode simulasi internal…", panel "Panel tim kajian — data uji lokal" (diganti panel admin §5.3), footer "Simulasi kuesioner V.3 • Bukan survei resmi", dan tag "Prototipe • Face validity • V.3".

**Dikembangkan dari V3:**
1. **Matriks dan OCAI di HP** menjadi kartu per pernyataan (R-06, R-09), dengan total OCAI menempel di bawah layar.
2. **Total OCAI** diberi teks dan ikon ("85 / 100 — kurang 15"), bukan hanya warna.
3. **Layar pembuka Bagian IV** berisi petunjuk dan contoh lengkap V4, bukan hanya panel lipat.
4. **Dialog "Lanjutkan pengisian sebelumnya?"** saat halaman dibuka kembali (R-11).
5. **Tautan "Berhenti dan hapus jawaban saya"** di setiap langkah (R-11a).
6. **Halaman ringkasan sebelum kirim** (R-10), menggantikan tombol "Simpan respons uji".
7. **Halaman terima kasih** tanpa tombol unduh CSV atau durasi pengisian.
8. **Pesan kesalahan** muncul di dekat butir yang belum diisi (V3 hanya satu pesan di bawah kartu), dan halaman menggulir ke butir tersebut.
9. **Halaman status** untuk survei belum dibuka/ditutup dan sudah pernah mengisi (R-13, R-15).
10. **Kontras dicek ulang** terhadap WCAG (axe di Playwright, 0 pelanggaran serius/kritis): `--brand-primary-light` tidak dipakai untuk teks kecil, dan bilah progres ≥ 3:1 terhadap latarnya.
11. **Target sentuh** minimal 44 px, termasuk sel radio matriks yang di V3 hanya 18 px.

Panel admin tidak punya acuan di V3. Gunakan gaya warna yang sama dengan komponen tabel dan grafik sederhana.

**Palet Poldev UGM** (2026-12-13; dari logo Institute for Policy Development, menggantikan warna V3 di homepage, survei, dan admin; token CSS di `src/app/globals.css`). Tidak ada warna aksen lain, kecuali **hijau OCAI Ekspektasi `#0f766e`** (token `--ocai-exp`, keputusan 2026-12-18): seri Ekspektasi pada slider survei dan grafik hasil admin; Kondisi Eksisting tetap `#2F4E9D`. Seri selalu disertai label teks.

| Token | Nilai | Pemakaian | Kontras |
|---|---|---|---|
| `--brand-primary` | `#2F4E9D` | header, tombol utama, tautan, radio/checkbox terpilih | teks putih 7,8:1 |
| `--brand-primary-dark` | `#1F3570` | hover tombol, footer | teks putih 11,7:1 |
| `--brand-primary-light` | `#576EAD` | ikon, garis, bilah progres; **bukan** teks kecil | 4,95:1 |
| `--brand-tint` | `#E8ECF6` | latar kartu/opsi terpilih | teks biru 6,6:1 |
| `--brand-ivory` | `#EFEAEB` | teks/logo di atas biru, area hero | 6,5:1 di atas biru |
| `--brand-surface` | `#F4F5F9` | latar halaman | teks biru 7,2:1 |
| `--brand-text` | `#1A2433` | teks utama | 13:1 |
| valid / error | `#18714e` / `#a62f25` | status (tetap dari V3; selalu disertai teks/ikon) | ≥ 4,5:1 |

Netral pendukung (bukan aksen): teks redup `#4a5468`, bingkai dekoratif `#c9d0e4`. Logo `public/brand/logo-poldev.png` tinggi ±40 px, alt "Institute for Policy Development, Universitas Gadjah Mada".

## 6. Konten instrumen

Seluruh teks diambil dari instrumen aktif **V5** (`content/kuesioner_v5.json`). V5 = V4 (termasuk revisi 2026-12-14) kecuali petunjuk OCAI, label kolom, ujung skala, dan teks penutup; teks baru itu **draf, perlu review tim kajian**. `kuesioner_v4.json` tetap ada untuk data V4. Konten disimpan sebagai file konfigurasi di repositori, tidak di-*hardcode* di komponen. Konten dikunci selama survei berjalan; setiap perubahan menaikkan `INSTRUMENT_VERSION`.

**Sumber kebenaran sejak 2026-12-14.** Sejak revisi redaksi tim kajian 2026-12-14, `content/kuesioner_v4.json` adalah sumber kebenaran teks instrumen. PDF V4 di `docs/reference/` belum memuat 8 revisi redaksi tersebut. Sampai dokumen terbaru dari tim kajian tersedia, pemeriksaan kesesuaian V4 membandingkan ke JSON ditambah daftar revisi berikut (selain itu, JSON harus sama kata per kata dengan PDF V4):

1. A8, pertanyaan: + "di unit kerja Bapak/Ibu".
2. A9, pertanyaan: + "Bapak/Ibu" di akhir.
3. A2 baris 2: "Rancangan nilai budaya IMPACT (Integrity Meticulousness Perseverance Achievement Curiosity Truth-Based Objectivity) Kementrans".
4. A2 baris 3: "Tiga karakter unggul pegawai Kementrans: …".
5. A2 baris 4: "Prinsip 8 Mission Patriot Kementrans".
6. A4 baris 4: "Bawahan/Pegawai diberi keleluasaan …".
7. Petunjuk OCAI butir 2: kolom "Saat ini" → "Aktual".
8. Petunjuk OCAI butir 5: "… masing-masing kolom aktual dan harapan untuk setiap aspek/pernyataan …".

Ringkasan butir:

| Bagian | Butir | Tipe | Jumlah isian |
|---|---|---|---|
| I | Persetujuan | Pilihan tunggal (Ya/Tidak) | 1 |
| II | D1–D8 | Pilihan tunggal | 8 |
| II | D9 | Pilihan tunggal, bergantung D8 (15/7/7/4 opsi) | 1 |
| III | A1 | Matriks 3 baris × skala 1–5 (pemahaman) | 3 |
| III | A2 | Matriks 4 baris × skala 1–4 (awareness) | 4 |
| III | A3, A6 | Matriks 5 baris × skala 1–5 (setuju) | 10 |
| III | A4, A5 | Matriks 5 baris × skala 1–5 (frekuensi) | 10 |
| III | A7 | Pilihan tunggal 5 opsi | 1 |
| III | A8 / A9 / A10 | Pilihan jamak 1–3 dari 12/14/14 opsi (sudah termasuk "Tidak ada …" dan "Lainnya") | 3 (+ teks) |
| IV | OCAI 1–6 (V5) | 4 pernyataan × (Kondisi Eksisting, Ekspektasi), masing-masing 1–10, independen | 48 |
| IV | OCAI 1–6 (V4, arsip) | 4 pernyataan × (Aktual, Harapan), total 100 per kolom | 48 |

**Koreksi terhadap V3 yang wajib diterapkan:**
1. A2 baris 4 menjadi "Prinsip **8** Mission Patriot" (revisi 2026-12-14: "Prinsip 8 Mission Patriot Kementrans").
2. Hapus data A3 versi lama ("Seberapa familier…") yang tidak dipakai di V3.
3. Halaman FV1–FV3 hanya muncul di mode pilot (§5.2).
4. Teks penjelas yang di V3 diringkas atau hilang dikembalikan ke redaksi V4: penutup Bagian I, petunjuk Bagian II dan D9, petunjuk pilihan jamak, paragraf tujuan Bagian IV, pernyataan ilustratif dan penjelasan tabel contoh OCAI, kalimat bantuan, petunjuk per aspek, dan kalimat penutup.
5. Judul dan pertanyaan A7–A10 dipisah (judul butir tebal, pertanyaan di bawahnya) seperti tata letak V4, bukan digabung dengan tanda "—" seperti V3.

**Revisi redaksi tim kajian 2026-12-14** (versi tetap `V4`; tidak ada butir/opsi/baris yang ditambah, dihapus, atau diurutkan ulang, sehingga kode variabel §7.2 tidak berubah): pertanyaan A8 dan A9, baris A2 ke-2–4, baris A4 ke-4, petunjuk OCAI butir 2 dan 5. Teks terbaru ada di `kuesioner_v4.json`; rincian di catatan perubahan proyek.

Seluruh teks di `kuesioner_v4.json` sudah dicocokkan kata per kata dengan PDF V4 (sebelum revisi 2026-12-14), termasuk jumlah opsi (D1–D8, D9 15/7/7/4, A8 12, A9 14, A10 14) dan jumlah baris matriks (A1 3, A2 4, A3–A6 masing-masing 5).

## 7. Model data dan kode variabel

### 7.1 Tabel utama (PostgreSQL)

```
survey_settings (id, is_open, open_at, close_at, pilot_enabled, randomize_a8_a10,
                 small_cell_threshold default 10, instrument_version)

responses (
  id               uuid pk           -- = submission_id dari klien (idempoten)
  mode             enum('OFFICIAL','PILOT')
  instrument_version text           -- 'V5' (data lama: 'V4')
  submitted_at     timestamptz
  duration_sec     int
  page_times       jsonb            -- {"0":35,"1":80,...}
  answers          jsonb            -- seluruh jawaban dengan kode variabel §7.2
  option_order     jsonb null       -- urutan opsi A8–A10 jika diacak
  dup_fingerprint  text             -- hash(IP + UA + salt) untuk penanda duplikat
  excluded         boolean default false
  excluded_reason  text null
)

response_meta (response_id uuid pk fk, ip_address inet null, user_agent text null)
                 -- dipisah dari responses; akses terbatas, dihapus saat retensi (§9)

consent_declines (id, declined_at, mode)   -- tanpa IP/UA
survey_starts (id, started_at, mode)       -- tanpa IP/UA/jawaban/ID; dikirim saat persetujuan = Ya
unit_population (d8_code, d9_code, population)
admin_users (id, email, password_hash, created_at, last_login_at)
audit_log (id, admin_id, action, detail jsonb, at)
```

`answers` disimpan sebagai JSONB agar skema tidak perlu diubah jika ada revisi kecil. Kolom turunan OCAI dihitung saat ekspor/agregasi atau disimpan sebagai *materialized view*.

### 7.2 Kode variabel (kolom ekspor)

| Kode | Nilai |
|---|---|
| `ID`, `MODE`, `VERSION`, `WAKTU` (ISO 8601, WIB), `DURASI_DETIK` | Metadata |
| `D1`–`D9` | Kode angka opsi (1..k); label ada di codebook. D9 memakai kode bilangan bulat unik global `D8 × 100 + posisi unit`: 101–115, 201–207, 301–307, 401–404 (bukan desimal, karena `1.10` menjadi `1.1` di Excel) |
| `A1_1`…`A1_3`, `A2_1`…`A2_4`, `A3_1`…`A6_5` | 1–5 (A2: 1–4) |
| `A7` | 1–5 |
| `A8`, `A8_OPT_1`…`A8_OPT_12`, `A8_OTHER`, lalu `A9`, `A9_OPT_1`…`A9_OPT_14`, `A9_OTHER`, lalu `A10`, `A10_OPT_1`…`A10_OPT_14`, `A10_OTHER` | **Urutan kolom dikelompokkan per butir** seperti tertulis. `Ax` = daftar kode opsi terpilih dipisah `\|`; `Ax_OPT_n` = dummy 0/1 per opsi; `Ax_OTHER` = teks "Lainnya" |
| **V5:** `OCAI_1A_EKS`, `OCAI_1A_EXP` … `OCAI_6D_EXP` | Bilangan bulat 1–10 (48 kolom), dinilai independen |
| **V5:** `Clan_EKS`, `Clan_EXP`, `Clan_GAP`, `Clan_EKS_REL`, `Clan_EXP_REL`, `Clan_GAP_REL` (dan Adhocracy, Market, Hierarchy) | Absolut: rata-rata 6 aspek skor 1–10 (A = Clan, B = Adhocracy, C = Market, D = Hierarchy); `_GAP = EXP − EKS`. Relatif: per aspek skor tipe ÷ jumlah 4 skor pada kondisi yang sama × 100, lalu rata-rata 6 aspek; Σ 4 tipe = 100 per responden; `_GAP_REL = EXP_REL − EKS_REL`. 4 desimal di ekspor, 2 di dashboard. Catatan wajib di dashboard dan codebook: "Skor independen 1–10; profil relatif adalah normalisasi deskriptif, bukan skor ipsatif OCAI standar." |
| **V4 (arsip):** `OCAI_1A_CUR` … `OCAI_6D_PREF` | Bilangan bulat 0–100 (48 kolom) |
| **V4 (arsip):** `Clan_CUR`, `Clan_PREF`, `Clan_GAP` (dan Adhocracy, Market, Hierarchy) | Rata-rata 6 aspek; A = Clan, B = Adhocracy, C = Market, D = Hierarchy; GAP = PREF − CUR (4 desimal di ekspor; dashboard menampilkan 2 desimal; perhitungan memakai nilai penuh). Pemetaan A–D mengikuti Cameron & Quinn dan prototipe V3 (V4 tidak menuliskannya secara eksplisit, hanya menyebut nama tipe tidak ditampilkan). Karena tiap aspek berjumlah 100, jumlah keempat tipe per responden selalu 100 untuk CUR dan untuk PREF (bisa dipakai sebagai cek). Skor dibaca sebagai penekanan relatif, bukan persentase pegawai atau penilaian baik/buruk, dan label grafik dashboard harus menyatakannya |
| `TIME_PAGE_0` … `TIME_PAGE_13` | Detik per langkah |
| `FLAG_DUP`, `FLAG_SPEED`, `FLAG_STRAIGHT` (0/1), `OCAI_SAME` (0–6: jumlah aspek dengan kedua kolom identik pada keempat pernyataan); V5: `FLAG_STRAIGHT` = 1 juga bila 48 nilai OCAI semuanya sama, `EXCLUDED` (0/1), `EXCLUDED_REASON` | Penanda kualitas, dihitung saat ekspor (arch §9) |
| `FV1`–`FV3`, `FV_NOTE` | Hanya untuk mode pilot |

Satu berkas ekspor selalu satu versi instrumen (pemilih versi, default V5; nama berkas memuat versi). Ekspor V4 tetap memakai kolom `_CUR/_PREF`.

Format berkas: CSV UTF-8 dengan BOM, CRLF, semua sel di-quote, pemisah kolom titik koma (default, untuk Excel berlocale Indonesia) atau koma; pemisah desimal selalu titik (`25.8333`), dicatat di codebook. XLSX (dianjurkan untuk Excel) berisi sheet `data` (angka sebagai sel angka, skor dengan format `0.0000`) dan `codebook`. `WAKTU` = ISO 8601 WIB, mis. `2027-01-05T23:30:00+07:00`.

Catatan: V3 menyimpan label teks untuk pilihan tunggal. V4 web memakai **kode angka + codebook** supaya langsung siap diolah di SPSS/R/Excel.

## 8. Kebutuhan non-fungsional

| Area | Kebutuhan |
|---|---|
| Kinerja | JS awal halaman survei ≤ 250 KB gzip (keputusan 2026-12-10; framework Next/React sendiri ±173 KB), dengan langkah OCAI (Bagian IV) dimuat terpisah lewat *dynamic import* dan di-*prefetch* di latar belakang sejak Bagian III; dicek otomatis oleh `npm run check:bundle` setelah build untuk `/budayakementrans` dan `/budayakementrans/pilotv5`; homepage `/` diukur terpisah (≤ 200 KB, hanya runtime framework, tanpa kode survei); tampil < 3 detik di 3G lambat; seluruh langkah dirender di klien sehingga perpindahan halaman tidak butuh jaringan |
| Ketersediaan | Uptime ≥ 99% selama periode survei; pemantauan uptime eksternal dengan notifikasi ke developer |
| Kapasitas | Ratusan pengisian serentak (mis. saat tautan dibagikan di grup WhatsApp). Cukup VPS 2 vCPU / 4 GB RAM |
| Peramban | Chrome/Edge/Firefox/Safari 2 versi terakhir, Android 9+, iOS 15+ |
| Cadangan data | Backup database otomatis harian (retensi 30 hari) ke penyimpanan terpisah dari VPS; uji pemulihan minimal sekali sebelum peluncuran |
| Lokasi server | Utamakan VPS region Indonesia (lihat §13) |

## 9. Keamanan dan privasi

- HTTPS wajib (TLS otomatis, HSTS).
- Tidak ada nama, NIP, atau email responden yang dikumpulkan, sesuai teks pengantar.
- **IP dan user-agent:** disimpan sesuai keputusan #3, tetapi hanya untuk kontrol kualitas. Tidak diekspor, tidak tampil di dashboard (yang tampil hanya penanda duplikat), dan **dihapus otomatis 30 hari setelah survei ditutup**. Teks pengantar V4 menyatakan kuesioner tidak meminta nama/NIP/email tetapi tidak menyebut IP. Disarankan menambah satu kalimat pemberitahuan (lihat §13).
- Log server (Nginx/Caddy) tidak menyimpan IP lebih dari 14 hari.
- Proteksi form: rate limit per IP pada endpoint kirim (60/jam, longgar karena IP bersama), honeypot field, dan validasi server-side penuh.
- Proteksi admin: lihat R-20; endpoint admin di bawah prefix terpisah dengan CSRF token.
- Ekspor aman dari CSV/formula injection.
- Kepatuhan: UU No. 27/2022 tentang Pelindungan Data Pribadi. Persetujuan eksplisit sudah ada di Bagian I.

## 10. Aksesibilitas (WCAG 2.1 AA)

**Dampaknya terhadap pengembangan:**

| Kriteria | Yang harus dilakukan di website ini |
|---|---|
| Kontras (1.4.3, 1.4.11) | Teks ≥ 4.5:1, komponen UI (border input, radio) ≥ 3:1. Palet V3 sebagian besar sudah aman; warna oranye dan abu-abu muda perlu dicek ulang |
| Tidak bergantung warna (1.4.1) | Total OCAI valid/tidak valid diberi teks + ikon, bukan hanya hijau/merah |
| Reflow dan zoom (1.4.10, 1.4.4) | Tetap bisa dipakai di lebar 320 px dan zoom 200% tanpa scroll horizontal. **Dampak terbesar:** tabel matriks A1–A6 dan tabel OCAI harus berubah jadi kartu di layar sempit |
| Label dan struktur (1.3.1, 3.3.2) | Setiap grup pilihan memakai `fieldset` + `legend`; setiap slider OCAI punya label yang menyebut kode dan kolom ("1A, Kondisi Eksisting") dan `aria-valuetext` ("7 dari 10" / "Belum dinilai") |
| Keyboard (2.1.1, 2.4.7) | Seluruh survei bisa diisi tanpa mouse, fokus terlihat jelas, urutan tab logis |
| Pesan kesalahan (3.3.1, 3.3.3, 4.1.3) | Kesalahan dijelaskan dengan teks, diumumkan ke pembaca layar (`role="alert"` / `aria-live`), fokus dipindah ke butir yang salah |
| Total berjalan OCAI (4.1.3) | Perubahan total diumumkan lewat `aria-live="polite"` |
| Target sentuh | Area klik pilihan minimal 44×44 px (praktik baik untuk HP) |
| Batas waktu (2.2.1) | Tidak ada batas waktu pengisian; sesi tidak kedaluwarsa karena draf tersimpan lokal |
| Bahasa (3.1.1) | `<html lang="id">` |

**Perkiraan biaya:** tambahan ±15–20% waktu pengembangan antarmuka responden, terutama untuk tampilan kartu matriks/OCAI di HP dan pengujian. Pengujian: axe DevTools/Lighthouse (otomatis), navigasi keyboard penuh, dan uji dengan pembaca layar TalkBack (Android) serta NVDA atau VoiceOver. Panel admin cukup memenuhi kontras dan keyboard (tidak menjadi target audit penuh).

## 11. Arsitektur dan teknologi (rekomendasi)

Dipilih agar satu developer fullstack bisa membangun dan mengoperasikannya:

| Lapisan | Pilihan |
|---|---|
| Aplikasi | **Next.js** (TypeScript) — halaman survei, panel admin, dan API dalam satu repo |
| Validasi | **Zod**: satu skema dipakai bersama di klien dan server |
| Database | **PostgreSQL 19** + Prisma/Drizzle ORM |
| Grafik admin | Recharts atau Chart.js |
| Ekspor Excel | `exceljs` |
| Deploy | Docker Compose di VPS (app + Postgres), **Caddy** sebagai reverse proxy + TLS otomatis |
| Backup | `pg_dump` harian via cron ke object storage (S3-compatible) |
| Monitoring | Uptime checker eksternal + log error (mis. Sentry free tier atau log file) |

Alternatif setara jika developer lebih terbiasa: Laravel + PostgreSQL/MySQL. Prinsipnya tetap sama: satu repo, satu VPS, validasi ganda klien-server, konten dari file konfigurasi.

## 12. Rencana rilis

| Minggu | Kegiatan | Hasil |
|---|---|---|
| 1 | Setup repo, VPS, domain, CI; skema DB; konten V4 → konfigurasi; alur responden langkah 0–6 | Responden bisa mengisi s.d. A10 di staging |
| 2 | OCAI, ringkasan, kirim, autosave, mode pilot; tampilan HP; aksesibilitas | Alur responden lengkap di staging |
| 3 | Panel admin: login, pengaturan, pemantauan, hasil agregat, daftar respons, ekspor + codebook | Admin siap pakai |
| 4 | Audit WCAG, uji beban ringan, uji backup/restore, **pilot** (± 20–30 pegawai, ±3–5 hari) | Laporan pilot, perbaikan |
| 5 | Revisi dari pilot (konten dikunci), **peluncuran resmi** | Survei dibuka 1 bulan |
| 5–9 | Pemantauan harian, pengingat partisipasi lewat kanal internal | Target ≥ 300 respons |
| 9+ | Survei ditutup, ekspor final, penghapusan IP setelah 30 hari | Data final ke tim analisis |

Jika harus lebih cepat, potong urutan ini: P0 dulu (alur responden, simpan, ekspor CSV, pemantauan jumlah), lalu hasil agregat dan .xlsx menyusul selama survei berjalan (dashboard tidak dibutuhkan responden).

## 13. Isu terbuka (perlu konfirmasi)

| # | Isu | Pemilik | Default sementara |
|---|---|---|---|
| 1 | Pengacakan urutan opsi A8–A10 | Tim kajian | Fitur tersedia, **mati** |
| 2 | Kalimat pemberitahuan pencatatan IP di Bagian I | Tim kajian | Tambahkan: "Sistem mencatat data teknis (alamat IP) semata untuk mencegah pengisian ganda dan dihapus setelah survei berakhir." |
| 3 | Konfirmasi nomenklatur D8–D9, unit berpopulasi nol, dan status PPPK dengan OSDM (catatan V4) | Tim kajian + OSDM | Pakai daftar V4 |
| 4 | Data populasi per unit untuk tingkat respons | OSDM | **Diputuskan:** data per unit belum ada; default N = 746, dapat ditimpa unggahan CSV per unit (R-22) |
| 5 | Izin penggunaan OCAI dan hasil *expert review* | Tim kajian | Diselesaikan sebelum peluncuran resmi |
| 6 | Penyedia VPS dan domain (region Indonesia lebih disarankan) | Developer | VPS lokal atau region Jakarta |
| 7 | Ambang durasi "terlalu cepat" untuk penanda kualitas | Tim kajian | < 5 menit |
| 8 | Perlu tidaknya mode pilot | Tim kajian | Dibangun (P1) |
| 9 | Hasil FGD Room 3 yang belum masuk, mobilitas lintas lokasi, dan butir tambahan kejelasan perilaku A2 (catatan V4: belum dimasukkan) | Tim kajian | Konten V4 apa adanya |
| 10 | Istilah kolom OCAI: "Saat ini" (petunjuk V4) atau "Aktual" (tabel V4) | Tim kajian | **Selesai 2026-12-14:** "Aktual" (revisi petunjuk). V5 (2026-12-18): "Kondisi Eksisting" dan "Ekspektasi" |
| 11 | Evaluasi *anchoring bias* saat pilot (syarat V4), misalnya membandingkan berapa banyak responden yang mengisi Harapan identik dengan Aktual | Tim kajian | Dashboard pilot menampilkan % aspek dengan Aktual = Harapan |
| 12 | Persetujuan platform dan tata kelola data (syarat V4 sebelum distribusi) | Tim kajian + OSDM | Dokumen ini + §9 sebagai bahan pengajuan |
| 13 | Review teks baru V5: petunjuk OCAI, label kolom, kalimat independensi, ujung skala, teks penutup | Tim kajian | Draf dari prototipe slider (2026-12-18) dipakai sampai disetujui |
| 14 | FV2 pilot masih berbunyi "Seberapa mudah mekanisme alokasi 100 poin OCAI?", padahal V5 tidak memakai 100 poin | Tim kajian | Redaksi V4 dibiarkan (kode FV2 sama agar pilot V4/V5 bisa dibandingkan) sampai ada keputusan |
| 15 | Skor OCAI V5 independen 1–10 bukan skor ipsatif OCAI standar; profil relatif hanya normalisasi deskriptif | Tim kajian | Keduanya ditampilkan dan diekspor dengan catatan wajib |

## 14. Kriteria penerimaan (ringkas)

- [ ] Responden di HP 360 px bisa menyelesaikan seluruh survei tanpa scroll horizontal.
- [ ] Tidak bisa melanjutkan langkah jika ada butir kosong; slider OCAI yang belum dinilai ditolak di klien **dan** server (V4 arsip: total ≠ 100).
- [ ] Opsi eksklusif dan batas 3 pilihan A8–A10 berfungsi; "Lainnya" wajib diisi teks.
- [ ] D9 menyesuaikan D8 dan direset saat D8 berubah.
- [ ] Menutup tab lalu membuka lagi di browser yang sama menawarkan lanjutkan pengisian.
- [ ] Klik "Kirim" dua kali hanya menghasilkan satu respons.
- [ ] Penolakan persetujuan tidak menyimpan data respons.
- [ ] Ekspor CSV/xlsx memuat semua kolom §7.2, codebook, tanpa IP; terbuka benar di Excel (karakter "–" dan "/" tampil benar).
- [ ] Skor Clan/Adhocracy/Market/Hierarchy (absolut dan relatif V5) di ekspor sama dengan perhitungan manual dari 48 kolom OCAI; V4 dan V5 tidak pernah tercampur dalam satu agregat atau berkas.
- [ ] Peringatan n < 10 muncul di dashboard saat filter menghasilkan kelompok kecil.
- [ ] Semua teks yang tampil ke responden identik dengan instrumen aktif (diperiksa terhadap `kuesioner_v5.json`).
- [ ] Respons pilot tidak muncul di dashboard/ekspor resmi.
- [ ] Lighthouse Accessibility ≥ 95 dan 0 pelanggaran axe kritis di semua langkah survei; lulus uji keyboard dan TalkBack.
- [ ] Backup harian berjalan dan pernah dipulihkan dengan sukses.
