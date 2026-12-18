'use client';

// Export options (R-25). Same GET endpoint as before (/api/admin/export). With JS the file is
// fetched so the button can show progress and errors; without JS the form submits natively.
import { FileSpreadsheet, FileText, BookOpen, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { SelectField } from '@/components/admin/FilterBar';
import { VERSION_OPTIONS } from '@/lib/instrument/versionLabels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

type Format = 'xlsx' | 'csv' | 'codebook';
type Sep = 'semicolon' | 'comma';

const FORMATS: {
  value: Format;
  icon: typeof FileText;
  title: string;
  detail: React.ReactNode;
  recommended?: boolean;
}[] = [
  {
    value: 'xlsx',
    icon: FileSpreadsheet,
    title: 'XLSX (dianjurkan untuk Excel)',
    detail: (
      <>
        Sheet <code>data</code> + <code>codebook</code>, angka tersimpan sebagai angka.
      </>
    ),
    recommended: true,
  },
  {
    value: 'csv',
    icon: FileText,
    title: 'CSV',
    detail: 'Untuk SPSS, R, atau alat lain (UTF-8 dengan BOM).',
  },
  {
    value: 'codebook',
    icon: BookOpen,
    title: 'Codebook saja (CSV)',
    detail: 'Label variabel dan nilai.',
  },
];

const MODE_LABEL = { official: 'Resmi saja', pilot: 'Pilot saja', all: 'Resmi + pilot' };
const EXCL_LABEL = { exclude: 'Tidak disertakan', include: 'Disertakan (kolom EXCLUDED = 1)' };

function filenameFrom(res: Response, fallback: string) {
  const cd = res.headers.get('content-disposition') ?? '';
  return /filename="([^"]+)"/.exec(cd)?.[1] ?? fallback;
}

export function ExportForm() {
  const [format, setFormat] = useState<Format>('xlsx');
  const [version, setVersion] = useState<string>(VERSION_OPTIONS[0].value);
  const [mode, setMode] = useState<keyof typeof MODE_LABEL>('official');
  const [excluded, setExcluded] = useState<keyof typeof EXCL_LABEL>('exclude');
  const [sep, setSep] = useState<Sep>('semicolon');
  const [busy, setBusy] = useState(false);
  const csvLike = format !== 'xlsx';

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const q = new URLSearchParams({ format, version, mode, excluded, sep });
    try {
      const res = await fetch(`/api/admin/export?${q}`);
      if (!res.ok) {
        toast.error(
          res.status === 401
            ? 'Sesi berakhir. Silakan masuk lagi.'
            : 'Gagal membuat berkas ekspor. Coba lagi.',
        );
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = filenameFrom(res, `survei-kementrans.${format === 'xlsx' ? 'xlsx' : 'csv'}`);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(`Berkas ${a.download} diunduh.`);
    } catch {
      toast.error('Tidak dapat terhubung ke server. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      method="get"
      action="/api/admin/export"
      onSubmit={onSubmit}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle id="fmt-title">Format</CardTitle>
          </CardHeader>
          <CardContent>
            <RadioGroup
              name="format"
              value={format}
              onValueChange={(v) => setFormat(v as Format)}
              aria-labelledby="fmt-title"
              className="grid gap-3 md:grid-cols-3"
            >
              {FORMATS.map((f) => {
                const Icon = f.icon;
                const id = `f-${f.value}`;
                return (
                  <div
                    key={f.value}
                    className={cn(
                      'relative flex flex-col gap-2 rounded-lg border-2 border-border bg-card p-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex size-10 items-center justify-center rounded-lg bg-accent">
                        <Icon className="size-5 text-primary" aria-hidden="true" />
                      </span>
                      <RadioGroupItem id={id} value={f.value} aria-describedby={`${id}-d`} />
                    </div>
                    <Label htmlFor={id}>{f.title}</Label>
                    {f.recommended && <Badge>Dianjurkan</Badge>}
                    <p id={`${id}-d`} className="text-sm text-muted-foreground">
                      {f.detail}
                    </p>
                  </div>
                );
              })}
            </RadioGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Data</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="e-version"
              label="Versi instrumen (satu versi per berkas)"
              name="version"
              defaultValue={version}
              onValueChange={setVersion}
              options={VERSION_OPTIONS.map((o) => ({ ...o }))}
            />
            <SelectField
              id="e-mode"
              label="Mode"
              name="mode"
              defaultValue={mode}
              onValueChange={(v) => setMode(v as keyof typeof MODE_LABEL)}
              options={Object.entries(MODE_LABEL).map(([value, label]) => ({ value, label }))}
            />
            <SelectField
              id="e-excluded"
              label="Respons dikecualikan"
              name="excluded"
              defaultValue={excluded}
              onValueChange={(v) => setExcluded(v as keyof typeof EXCL_LABEL)}
              options={Object.entries(EXCL_LABEL).map(([value, label]) => ({ value, label }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle id="sep-title">Pemisah kolom CSV</CardTitle>
            <CardDescription id="sep-hint">
              Excel berbahasa Indonesia memakai titik koma. Pemisah desimal selalu titik (.),
              misalnya skor 25.8333.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RadioGroup
              name="sep"
              value={sep}
              onValueChange={(v) => setSep(v as Sep)}
              aria-labelledby="sep-title"
              aria-describedby="sep-hint"
              className="flex flex-wrap gap-x-6 gap-y-2"
            >
              {(
                [
                  ['semicolon', 'Titik koma (;)'],
                  ['comma', 'Koma (,)'],
                ] as const
              ).map(([value, label]) => (
                <div key={value} className="flex min-h-11 items-center gap-2">
                  <RadioGroupItem id={`s-${value}`} value={value} />
                  <Label htmlFor={`s-${value}`} className="font-normal">
                    {label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </CardContent>
        </Card>
      </div>

      <Card className="h-fit lg:sticky lg:top-20">
        <CardHeader>
          <CardTitle>Ringkasan</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Format</dt>
            <dd className="font-bold">{FORMATS.find((f) => f.value === format)!.title}</dd>
            <dt className="text-muted-foreground">Versi</dt>
            <dd className="font-bold">{version}</dd>
            <dt className="text-muted-foreground">Mode</dt>
            <dd className="font-bold">{MODE_LABEL[mode]}</dd>
            <dt className="text-muted-foreground">Dikecualikan</dt>
            <dd className="font-bold">{EXCL_LABEL[excluded]}</dd>
            <dt className="text-muted-foreground">Pemisah</dt>
            <dd className="font-bold">
              {csvLike ? (sep === 'semicolon' ? 'Titik koma (;)' : 'Koma (,)') : '— (XLSX)'}
            </dd>
          </dl>
          <p className="text-xs text-muted-foreground">
            IP dan user agent tidak pernah diekspor. Setiap ekspor dicatat di log audit.
          </p>
          <Button type="submit" size="lg" disabled={busy} aria-busy={busy || undefined}>
            {busy ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Download aria-hidden="true" />
            )}
            {busy ? 'Menyiapkan berkas…' : 'Unduh'}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
