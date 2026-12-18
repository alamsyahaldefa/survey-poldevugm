// Response list (R-24): time (WIB), duration, mode, quality flags computed when read,
// exclusion status. Never shows IP, user agent, fingerprint or answers.
import type { Metadata } from 'next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { EmptyState } from '@/components/admin/EmptyState';
import { GetForm, SelectField } from '@/components/admin/FilterBar';
import { VersionField } from '@/components/admin/VersionField';
import { PageHeader } from '@/components/admin/PageHeader';
import { PageSkeleton } from '@/components/admin/PageSkeleton';
import { ResponsesTable, type ResponseRow } from '@/components/admin/ResponsesTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { formatDuration, formatInt } from '@/lib/monitoring/format';
import { loadResponseList } from '@/lib/responses/loadList';
import {
  parseListFilter,
  type FlagKey,
  type ListFilter,
  type ListShow,
} from '@/lib/responses/list';
import { formatWib } from '@/lib/time/wib';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Respons — Panel admin' };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ResponsesPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<PageSkeleton kpis={0} blocks={2} />}>
      <List searchParams={searchParams} />
    </Suspense>
  );
}

const FLAG_INFO: Record<FlagKey, { label: string; hint: string }> = {
  DUP: {
    label: 'DUP',
    hint: 'Kemungkinan duplikat: perangkat sama dan D1–D9 identik dalam 24 jam',
  },
  SPEED: { label: 'SPEED', hint: 'Durasi di bawah ambang di Pengaturan' },
  STRAIGHT: {
    label: 'STRAIGHT',
    hint: 'Jawaban sama di semua baris pada ≥ 4 dari 6 matriks A1–A6',
  },
};
const SHOW_LABEL: Record<ListShow, string> = {
  all: 'Semua',
  flagged: 'Ada penanda',
  excluded: 'Dikecualikan',
  DUP: 'DUP',
  SPEED: 'SPEED',
  STRAIGHT: 'STRAIGHT',
};
const MODE_LABEL = { OFFICIAL: 'Resmi', PILOT: 'Pilot' } as const;

function href(f: ListFilter, page: number) {
  const q = new URLSearchParams({
    version: f.version,
    mode: f.mode,
    show: f.show,
    page: String(page),
  });
  return `/admin/responses?${q}`;
}

async function List({ searchParams }: { searchParams: Search }) {
  await connection();
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login?next=/admin/responses');
  const filter = parseListFilter(await searchParams);
  const list = await loadResponseList(filter);
  const csrf = csrfToken(admin);

  const rows: ResponseRow[] = list.rows.map((r) => ({
    id: r.id,
    submittedAtIso: r.submittedAt.toISOString(),
    submittedAt: formatWib(r.submittedAt),
    mode: MODE_LABEL[r.mode],
    durationSec: r.durationSec,
    duration: formatDuration(r.durationSec),
    flags: r.flags,
    excluded: r.excluded,
    excludedReason: r.excludedReason,
  }));
  const hints = Object.fromEntries(
    (Object.keys(FLAG_INFO) as FlagKey[]).map((k) => [k, FLAG_INFO[k].hint]),
  ) as Record<FlagKey, string>;

  return (
    <>
      <PageHeader
        title="Daftar respons"
        description="Penanda dihitung saat halaman dibuka dan hanya untuk ditinjau; respons tidak pernah dihapus. Respons yang dikecualikan tidak masuk hasil agregat dan ditandai di ekspor."
      />
      <Card>
        <CardContent className="flex flex-col gap-5">
          <GetForm
            action="/admin/responses"
            className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_1fr_auto]"
          >
            <VersionField id="l-version" defaultValue={filter.version} />
            <SelectField
              id="l-mode"
              label="Mode"
              name="mode"
              defaultValue={filter.mode}
              options={[
                { value: 'ALL', label: 'Resmi + pilot' },
                { value: 'OFFICIAL', label: 'Resmi' },
                { value: 'PILOT', label: 'Pilot' },
              ]}
            />
            <SelectField
              id="l-show"
              label="Tampilkan"
              name="show"
              defaultValue={filter.show}
              options={(Object.keys(SHOW_LABEL) as ListShow[]).map((k) => ({
                value: k,
                label: `${SHOW_LABEL[k]} (${formatInt(k === 'all' ? list.counts.all : list.counts[k])})`,
              }))}
            />
            <Button type="submit" variant="outline">
              Terapkan
            </Button>
          </GetForm>
          <dl className="grid gap-2 text-sm sm:grid-cols-3">
            {(Object.keys(FLAG_INFO) as FlagKey[]).map((k) => (
              <div key={k} className="flex items-start gap-2">
                <dt>
                  <Badge variant="destructive">{FLAG_INFO[k].label}</Badge>
                </dt>
                <dd className="text-muted-foreground">{FLAG_INFO[k].hint}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm font-bold" aria-live="polite">
            {formatInt(list.total)} respons · halaman {list.page} dari {list.pages}
          </p>
          {rows.length === 0 ? (
            <EmptyState
              title={
                list.counts.all === 0 ? 'Belum ada respons' : 'Tidak ada respons untuk filter ini'
              }
            >
              {list.counts.all === 0
                ? 'Respons akan muncul di sini setelah pegawai mengirim survei.'
                : 'Ubah filter Mode atau Tampilkan.'}
            </EmptyState>
          ) : (
            <ResponsesTable rows={rows} flagHints={hints} csrf={csrf} />
          )}
          {list.pages > 1 && (
            <nav
              className="flex flex-wrap items-center justify-between gap-2"
              aria-label="Halaman daftar respons"
            >
              {list.page > 1 ? (
                <Button variant="outline" asChild>
                  <Link href={href(filter, list.page - 1)}>
                    <ChevronLeft aria-hidden="true" />
                    Sebelumnya
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted-foreground">
                Halaman {list.page} dari {list.pages}
              </span>
              {list.page < list.pages ? (
                <Button variant="outline" asChild>
                  <Link href={href(filter, list.page + 1)}>
                    Berikutnya
                    <ChevronRight aria-hidden="true" />
                  </Link>
                </Button>
              ) : (
                <span />
              )}
            </nav>
          )}
        </CardContent>
      </Card>
    </>
  );
}
