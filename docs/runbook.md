# Runbook operasional — survey-poldevugm.com

Server: VPS bersama (lihat `deploy/README.md`), user `survey`, direktori `~/survei-kementrans`.
Semua perintah di bawah dijalankan di server dari direktori itu kecuali disebut lain.
`DC` = `sudo docker compose`.

| Layanan | Isi |
|---|---|
| `app` | Next.js (port 3000, hanya di jaringan `edge`) |
| `db` | PostgreSQL 19, volume `pgdata`, TZ=UTC |
| `cron` | backup 02.00 WIB, retensi IP/UA 03.00 WIB, hapus sesi admin kedaluwarsa tiap jam (`deploy/cron`) |
| `migrate` | profil `tools`: `prisma migrate deploy` + seed (seed tidak mengubah baris yang sudah ada) |

## 1. Deploy

**Lewat pipeline (normal).** Buat tag di `main` lalu push tag:

```bash
git tag v1.0.0 && git push origin v1.0.0
```

Workflow `.github/workflows/deploy.yml` menjalankan lint, typecheck, dan tes unit, lalu membangun
image `ghcr.io/<owner>/<repo>:<tag>`. Setelah itu workflow login SSH ke VPS dan menjalankan
`deploy/deploy.sh <image>`: pull, `prisma migrate deploy`, lalu `up -d --wait`. Terakhir workflow
memeriksa `/api/health`.

Secret repo yang dibutuhkan (Settings → Secrets → Actions, environment `production`):
`DEPLOY_HOST`, `DEPLOY_USER` (`survey`), `DEPLOY_SSH_KEY` (kunci khusus deploy; kunci publiknya
di `~survey/.ssh/authorized_keys`), `DEPLOY_KNOWN_HOSTS` (`ssh-keyscan <host>`).

**Manual (tanpa GitHub).** Dari workstation:

```bash
git archive HEAD | ssh survey@<host> 'tar -x -C ~/survei-kementrans'
ssh survey@<host> 'cd ~/survei-kementrans && deploy/deploy.sh --build'
```

Rilis yang aktif tercatat di `.release`, riwayatnya di `.release-history`.

**Freeze:** selama survei resmi dibuka, jangan deploy perubahan konten atau validasi kecuali
untuk perbaikan bug kritis (arch §14). Migrasi harus aditif.

## 2. Rollback

```bash
cat .release-history                         # cari image sebelumnya
deploy/deploy.sh ghcr.io/<owner>/<repo>:<tag-sebelumnya>
```

Data tidak terdampak karena migrasi aditif. Image GHCR privat butuh login dulu
(`sudo docker login ghcr.io`, token dengan hak `read:packages`), lalu `sudo docker logout ghcr.io`.

## 3. Backup dan restore

Backup harian: `pg_dump -Fc` → gzip → gpg AES-256 (sandi `BACKUP_ENCRYPTION_KEY`) → volume
`backups` (disimpan 7 hari) → object storage `BACKUP_S3_*` (disimpan 30 hari). Bila `BACKUP_S3_*`
kosong, backup hanya disimpan lokal dan log mencatat `warn`.

> `BACKUP_ENCRYPTION_KEY` wajib disimpan juga **di luar server** (pengelola sandi tim). Tanpa
> sandi ini backup tidak bisa dibuka.

```bash
DC exec cron /ops/run.sh backup              # backup sekarang
DC exec cron ls -l /backups                  # daftar backup lokal
DC logs cron --since 48h                     # hasil job (JSON)
```

**Uji restore (aman, tidak menyentuh DB produksi):** memulihkan ke DB `restore_check`, mencetak
jumlah baris per tabel, lalu DB uji dihapus.

```bash
DC exec cron /ops/restore.sh latest                       # backup lokal terbaru
DC exec cron /ops/restore.sh s3:survei-20261214T190000Z.dump.gz.gpg   # dari object storage
DC exec db sh -c 'psql -U $POSTGRES_USER -d postgres -c "DROP DATABASE restore_check"'
```

Bandingkan jumlah baris dengan DB produksi. Uji ini wajib minimal sekali sebelum peluncuran.

**Pemulihan sungguhan (darurat):**

```bash
DC stop app
DC exec cron /ops/run.sh backup                           # simpan kondisi saat ini dulu
DC exec -e RESTORE_INTO_PRODUCTION=yes cron /ops/restore.sh <file> "$POSTGRES_DB_NAME"
DC up -d --wait app
```

(`<file>` = path di `/backups` atau `s3:<nama>`; nama DB = `POSTGRES_DB` di `.env`.)

Membuka backup di luar server: `gpg -d file.dump.gz.gpg | gunzip > file.dump`, lalu `pg_restore`.

## 4. Buka/tutup survei

Gunakan halaman **Admin → Pengaturan**: sakelar *Survei dibuka*, jadwal buka/tutup (WIB), dan
mode pilot. Status dihitung setiap ada permintaan, jadi tidak perlu job atau restart. Setiap
perubahan tercatat di `audit_log` (`SETTINGS_UPDATE`).

Atur `closeAt` sebelum survei resmi berjalan: job retensi menghapus IP/UA 30 hari sesudahnya.

## 5. Ekspor

**Admin → Ekspor**: XLSX (dianjurkan) atau CSV, mode resmi/pilot, termasuk/tanpa respons yang
dikecualikan. Codebook ikut di dalam file. Ekspor tidak memuat IP/UA. Setiap unduhan tercatat di
`audit_log` (`EXPORT`).

## 6. Buat akun admin

Tidak ada pendaftaran publik. Jalankan secara interaktif (sandi diketik, tidak lewat pipe):

```bash
DC exec -it app npx tsx scripts/admin-create.ts --email <email>
```

## 7. Pemantauan

- **Uptime:** monitor eksternal (mis. UptimeRobot/Better Stack) ke
  `https://survey-poldevugm.com/api/health` setiap 1 menit, dengan notifikasi email/WA ke
  developer. Nilai 200 `{"ok":true}` berarti app dan DB hidup, 503 berarti DB tidak terjangkau.
- **Backup:** isi `BACKUP_PING_URL` (mis. Healthchecks.io, jadwal harian, grace 2 jam) agar
  backup yang gagal atau tidak berjalan memicu notifikasi. Bila gagal, job memanggil `<url>/fail`.
- **Error:** isi `SENTRY_DSN` (opsional). Error server dikirim tanpa body, query, header,
  cookie, atau IP; pesan galat disamarkan (`src/lib/observability/sentry.ts`).
- **Log:** `DC logs app|cron`. Log berupa baris JSON tanpa IP, jawaban, atau token, dirotasi oleh
  Docker (14 berkas × 10 MB per layanan). Access log Caddy tidak diaktifkan.

## 8. Variabel `.env` server

`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `SESSION_SECRET`, `FINGERPRINT_SECRET`,
`APP_URL`, `BACKUP_ENCRYPTION_KEY`, serta opsional `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`,
`BACKUP_S3_KEY`, `BACKUP_S3_SECRET`, `BACKUP_S3_REGION`, `BACKUP_S3_PREFIX` (default `survei`),
`BACKUP_PING_URL`, `SENTRY_DSN`. Setelah `.env` diubah: `DC up -d app cron`.
