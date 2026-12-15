// Export page (R-25): options for GET /api/admin/export (download). XLSX is recommended
// for Excel; CSV separator defaults to semicolon (Excel with Indonesian locale).
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ExportForm } from '@/components/admin/ExportForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { PageSkeleton } from '@/components/admin/PageSkeleton';
import { currentAdmin } from '@/lib/auth/session';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Ekspor — Panel admin' };

export default function ExportPage() {
  return (
    <Suspense fallback={<PageSkeleton kpis={0} blocks={2} />}>
      <ExportView />
    </Suspense>
  );
}

async function ExportView() {
  await connection();
  if (!(await currentAdmin())) redirect('/admin/login?next=/admin/export');
  return (
    <>
      <PageHeader
        title="Ekspor data"
        description="Satu baris per respons, kolom sesuai PRD §7.2. Pilihan tunggal diekspor sebagai kode angka; labelnya ada di codebook."
      />
      <ExportForm />
    </>
  );
}
