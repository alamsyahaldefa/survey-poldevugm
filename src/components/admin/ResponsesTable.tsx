'use client';

// Response list table (R-24) with TanStack Table v9. Pagination and filters stay on the
// server (query string → loadResponseList); header sorting reorders the rows of the page
// shown. Never receives IP, user agent, fingerprint or answers.
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Ban, CircleCheck } from 'lucide-react';
import { ExclusionControl } from '@/components/admin/ExclusionControl';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export type FlagKey = 'DUP' | 'SPEED' | 'STRAIGHT';

export interface ResponseRow {
  id: string;
  submittedAtIso: string;
  submittedAt: string; // formatted WIB
  mode: 'Resmi' | 'Pilot';
  durationSec: number;
  duration: string; // formatted
  flags: FlagKey[];
  excluded: boolean;
  excludedReason: string | null;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic, text: sortFn_text },
});
const col = createColumnHelper<typeof features, ResponseRow>();

export function ResponsesTable({
  rows,
  flagHints,
  csrf,
}: {
  rows: ResponseRow[];
  flagHints: Record<FlagKey, string>;
  csrf: string;
}) {
  const columns = col.columns([
    col.accessor('submittedAtIso', {
      id: 'time',
      header: 'Waktu (WIB)',
      sortFn: 'text',
      cell: (c) => <span className="whitespace-nowrap">{c.row.original.submittedAt}</span>,
    }),
    col.accessor('id', {
      header: 'ID',
      enableSorting: false,
      cell: (c) => <code title={c.getValue()}>{c.getValue().slice(0, 8)}</code>,
    }),
    col.accessor('mode', { header: 'Mode', sortFn: 'text' }),
    col.accessor('durationSec', {
      id: 'duration',
      header: 'Durasi',
      sortFn: 'basic',
      cell: (c) => <span className="tabular-nums">{c.row.original.duration}</span>,
    }),
    col.accessor((r) => r.flags.length, {
      id: 'flags',
      header: 'Penanda',
      sortFn: 'basic',
      cell: (c) => {
        const flags = c.row.original.flags;
        if (!flags.length) return <span className="text-muted-foreground">—</span>;
        return (
          <ul className="flex flex-wrap gap-1" aria-label="Penanda">
            {flags.map((f) => (
              <li key={f}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center"
                      aria-label={`${f}: ${flagHints[f]}`}
                    >
                      <Badge variant="destructive">{f}</Badge>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{flagHints[f]}</TooltipContent>
                </Tooltip>
              </li>
            ))}
          </ul>
        );
      },
    }),
    col.accessor((r) => (r.excluded ? 1 : 0), {
      id: 'status',
      header: 'Status',
      sortFn: 'basic',
      cell: (c) => {
        const r = c.row.original;
        return r.excluded ? (
          <div className="flex flex-col gap-1">
            <Badge variant="outline" className="border-destructive text-destructive">
              <Ban aria-hidden="true" />
              Dikecualikan
            </Badge>
            <span className="max-w-56 text-xs break-words text-muted-foreground">
              {r.excludedReason}
            </span>
          </div>
        ) : (
          <Badge variant="success">
            <CircleCheck aria-hidden="true" />
            Dihitung
          </Badge>
        );
      },
    }),
    col.display({
      id: 'action',
      header: 'Aksi',
      cell: (c) => (
        <ExclusionControl
          id={c.row.original.id}
          shortId={c.row.original.id.slice(0, 8)}
          excluded={c.row.original.excluded}
          csrf={csrf}
        />
      ),
    }),
  ]);

  const table = useTable({ features, columns, data: rows, getRowId: (r) => r.id });

  return (
    <TooltipProvider delayDuration={150}>
      <Table region={{ 'aria-label': 'Tabel respons' }}>
        <TableHeader>
          {table.getHeaderGroups().map((g) => (
            <TableRow key={g.id}>
              {g.headers.map((h) => {
                const sorted = h.column.getIsSorted();
                const canSort = h.column.getCanSort();
                return (
                  <TableHead
                    key={h.id}
                    scope="col"
                    aria-sort={
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                    }
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={h.column.getToggleSortingHandler()}
                        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-md px-2 uppercase hover:bg-white/70"
                        title="Urutkan baris di halaman ini"
                      >
                        <table.FlexRender header={h} />
                        {sorted === 'asc' ? (
                          <ArrowUp className="size-3.5" aria-hidden="true" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="size-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="size-3.5 text-icon" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      <table.FlexRender header={h} />
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} data-response-id={row.original.id}>
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TooltipProvider>
  );
}
