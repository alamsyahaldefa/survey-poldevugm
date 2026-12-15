// Pilot evaluation (mode = PILOT only; excluded responses left out): FV1–FV3, FV_NOTE notes,
// duration quartiles, consent declines vs responses, and the anchoring check (aspects with
// Aktual = Harapan per respondent). Every block shows n and the small-cell warning.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Gauge,
  LogIn,
  MessageSquareText,
  Timer,
  TimerOff,
  TimerReset,
  Target,
  UserMinus,
} from 'lucide-react';
import { DistBar, ScaleLegend } from '@/components/admin/DistBar';
import { EmptyState } from '@/components/admin/EmptyState';
import { KpiCard } from '@/components/admin/KpiCard';
import { PageHeader } from '@/components/admin/PageHeader';
import { PageSkeleton } from '@/components/admin/PageSkeleton';
import { SelectField } from '@/components/admin/FilterBar';
import { NBadge, SmallCellAlert } from '@/components/admin/SmallCellNote';
import { TableToggle } from '@/components/admin/TableToggle';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { currentAdmin } from '@/lib/auth/session';
import { formatDuration, formatInt, formatRate } from '@/lib/monitoring/format';
import { loadPilot } from '@/lib/pilot';
import { computePilot } from '@/lib/pilot/stats';
import { formatWib } from '@/lib/time/wib';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Pilot — Panel admin' };

export default function PilotPage() {
  return (
    <Suspense fallback={<PageSkeleton kpis={4} blocks={3} />}>
      <PilotView />
    </Suspense>
  );
}

async function PilotView() {
  await connection();
  if (!(await currentAdmin())) redirect('/admin/login?next=/admin/pilot');
  const { rows, counts, threshold } = await loadPilot();
  const s = computePilot(rows, counts, threshold);

  return (
    <>
      <PageHeader
        title="Evaluasi pilot"
        description="Data: mode pilot saja, tanpa respons yang dikecualikan. Data pilot tidak masuk ke pemantauan, hasil, dan ekspor resmi."
        actions={<NBadge n={s.n} />}
      />
      <SmallCellAlert n={s.n} threshold={s.threshold} />

      <section aria-labelledby="pilot-sum" className="flex flex-col gap-4">
        <h2 id="pilot-sum" className="sr-only">
          Ringkasan pilot
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard icon={CheckCircle2} label="Respons pilot" value={formatInt(s.n)} />
          <KpiCard icon={Timer} label="Median durasi" value={formatDuration(s.duration.median)} />
          <KpiCard
            icon={MessageSquareText}
            label="Catatan peserta"
            value={formatInt(s.notes.length)}
          />
          <KpiCard
            icon={UserMinus}
            label="Putus di tengah (perkiraan)"
            value={`${formatInt(s.funnel.dropout)} (${formatRate(s.funnel.dropoutRate)})`}
          />
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-export">Ekspor CSV pilot</CardTitle>
          <CardDescription>
            Satu baris per respons pilot: ID, WAKTU (WIB), DURATION_SEC, FV1–FV3 (kode), FV_NOTE,
            OCAI_SAME (0–6). Data lengkap pilot ada di halaman Ekspor (mode Pilot saja).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            method="get"
            action="/api/admin/pilot/export"
            className="grid items-end gap-4 sm:grid-cols-[minmax(0,20rem)_auto]"
          >
            <SelectField
              id="p-sep"
              label="Pemisah kolom"
              name="sep"
              defaultValue="semicolon"
              options={[
                { value: 'semicolon', label: 'Titik koma (;)' },
                { value: 'comma', label: 'Koma (,)' },
              ]}
            />
            <Button type="submit" className="justify-self-start">
              <Download aria-hidden="true" />
              Unduh CSV pilot
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-fv">Face validity (FV1–FV3)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {s.fv.map((item) => (
            <div key={item.key} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm">
                  <span className="mr-1 font-mono text-xs font-bold text-muted-foreground">
                    {item.key}
                  </span>{' '}
                  {item.title}
                </p>
                <NBadge n={item.n} />
              </div>
              <SmallCellAlert n={item.n} threshold={s.threshold} />
              <ScaleLegend scale={item.dist} />
              <DistBar dist={item.dist} label={`${item.key} ${item.title}`} />
            </div>
          ))}
          <CountTable
            caption="FV1–FV3: jumlah per pilihan"
            head={['1', '2', '3', '4', '5']}
            rows={s.fv.map((f) => ({ key: f.key, counts: f.dist.map((d) => d.count), n: f.n }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-dur">Durasi pengisian</CardTitle>
          <CardDescription>
            Durasi = jumlah waktu per halaman (termasuk ringkasan). Kuartil dihitung dengan
            interpolasi linear.
          </CardDescription>
          <CardAction>
            <NBadge n={s.duration.n} />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <SmallCellAlert n={s.duration.n} threshold={s.threshold} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <KpiCard icon={TimerReset} label="P25" value={formatDuration(s.duration.p25)} />
            <KpiCard icon={Clock} label="Median" value={formatDuration(s.duration.median)} />
            <KpiCard icon={TimerOff} label="P75" value={formatDuration(s.duration.p75)} />
            <KpiCard
              icon={Gauge}
              label="Tercepat – terlama"
              value={`${formatDuration(s.duration.min)} – ${formatDuration(s.duration.max)}`}
            />
            <KpiCard
              icon={Target}
              label="Dalam target 16–25 menit"
              value={formatRate(s.duration.inTarget)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-anchor">Evaluasi anchoring (Aktual = Harapan)</CardTitle>
          <CardDescription>
            Jumlah aspek OCAI (0–6) yang kolom Aktual dan Harapannya identik, per responden. Nilai
            identik sah dan tidak pernah diberi peringatan kepada responden; angka ini hanya untuk
            menilai kemungkinan anchoring.
          </CardDescription>
          <CardAction>
            <NBadge n={s.anchoring.n} />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <SmallCellAlert n={s.anchoring.n} threshold={s.threshold} />
          <p>
            Aspek identik: <strong>{formatRate(s.anchoring.aspectShare)}</strong> dari semua aspek ·
            responden dengan ≥ 1 aspek identik: <strong>{formatRate(s.anchoring.anyShare)}</strong>
          </p>
          <ul className="flex flex-col gap-1" aria-label="Sebaran jumlah aspek identik">
            {s.anchoring.dist.map((d) => (
              <li key={d.code} className="flex items-center gap-3 py-1 text-sm">
                <span className="w-16 shrink-0">{d.label}</span>
                <span
                  className="h-3 flex-1 overflow-hidden rounded-full bg-accent"
                  aria-hidden="true"
                >
                  <span
                    className="block h-3 rounded-full bg-chart-1"
                    style={{ width: `${(d.pct ?? 0) * 100}%` }}
                  />
                </span>
                <span className="w-28 shrink-0 text-right tabular-nums">
                  {formatInt(d.count)} ({formatRate(d.pct)})
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-funnel">Mulai, selesai, dan putus di tengah</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard icon={LogIn} label="Mulai mengisi" value={formatInt(s.funnel.starts)} />
            <KpiCard
              icon={CheckCircle2}
              label="Selesai (terkirim)"
              value={formatInt(s.funnel.completed)}
            />
            <KpiCard
              icon={UserMinus}
              label="Putus di tengah (perkiraan)"
              value={`${formatInt(s.funnel.dropout)} (${formatRate(s.funnel.dropoutRate)})`}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Mulai = responden yang memilih &quot;Ya&quot; pada persetujuan lalu lanjut (dihitung
            tanpa IP, perangkat, atau jawaban). Selesai = semua respons pilot yang terkirim,
            termasuk yang dikecualikan. Putus di tengah = mulai − selesai, persentase terhadap
            mulai. Angka ini perkiraan: responden yang mulai lagi di browser atau perangkat lain,
            atau yang drafnya terhapus, terhitung mulai lebih dari sekali, sehingga angka putus bisa
            sedikit lebih tinggi dari kenyataan. Draf yang dilanjutkan di browser yang sama tidak
            dihitung ulang. Penghitung ini baru berjalan sejak 14 Desember 2026.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-consent">Persetujuan ditolak vs respons</CardTitle>
          <CardDescription>
            Proporsi = menolak ÷ (menolak + respons). Pengisian yang berhenti di tengah jalan tidak
            terhitung karena draf hanya tersimpan di perangkat responden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>
            Menolak persetujuan: <strong>{formatInt(s.consent.declines)}</strong> · respons
            terkirim: <strong>{formatInt(s.consent.responses)}</strong> · proporsi menolak:{' '}
            <strong>{formatRate(s.consent.declineRate)}</strong>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pilot-notes">Catatan peserta (FV_NOTE)</CardTitle>
          <CardDescription>
            <strong className="text-foreground">{formatInt(s.notes.length)}</strong> catatan dari{' '}
            {formatInt(s.n)} respons
          </CardDescription>
        </CardHeader>
        <CardContent>
          {s.notes.length === 0 ? (
            <EmptyState title="Belum ada catatan" icon={MessageSquareText} />
          ) : (
            <ol className="grid gap-3">
              {s.notes.map((note, i) => (
                <li key={i} className="rounded-lg border border-border bg-background p-3">
                  <p className="text-sm text-muted-foreground">{formatWib(note.submittedAt)} WIB</p>
                  <p className="break-words whitespace-pre-wrap">{note.text}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function CountTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: { key: string; counts: number[]; n: number }[];
}) {
  return (
    <TableToggle>
      <Table region={{ 'aria-label': caption }}>
        <TableCaption className="px-3 pt-3">{caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Butir</TableHead>
            {head.map((h) => (
              <TableHead key={h} scope="col" className="text-right">
                {h}
              </TableHead>
            ))}
            <TableHead scope="col" className="text-right">
              n
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>
              <th scope="row" className="px-3 py-2.5 text-left font-bold">
                {r.key}
              </th>
              {r.counts.map((c, i) => (
                <TableCell key={i} className="text-right tabular-nums">
                  {formatInt(c)}
                </TableCell>
              ))}
              <TableCell className="text-right tabular-nums">{formatInt(r.n)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableToggle>
  );
}
