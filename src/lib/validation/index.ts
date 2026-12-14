// Shared validation (arch §8, project rules "Validasi"). The same schemas run in the browser
// (stepSchemas, on "Lanjutkan") and on the server (responseSchema, on submit → 422).
//
// Issue messages are keys of ui_strings.json `errors` (ErrorCode), never display text.
import './zod';
import { z } from 'zod';
import {
  a7Item,
  buildSteps,
  allD9Codes,
  demoItems,
  fvItems,
  INSTRUMENT_VERSION,
  isD9OfD8,
  matrices,
  multiItems,
  OCAI_COLUMNS,
  OCAI_LETTERS,
  ocaiKey,
  OTHER_MAX_LENGTH,
  TIME_PAGE_COUNT,
  type MultiItem,
  type Step,
} from '@/lib/instrument';

export type ErrorCode =
  | 'required'
  | 'requiredRow'
  | 'invalid'
  | 'd9Mismatch'
  | 'minSelect'
  | 'maxSelect'
  | 'exclusiveAlone'
  | 'otherRequired'
  | 'otherNotAllowed'
  | 'otherTooLong'
  | 'ocaiEmpty'
  | 'ocaiInteger'
  | 'ocaiSum';

export type Mode = 'OFFICIAL' | 'PILOT';

export const FV_NOTE_MAX_LENGTH = 2000;

type Shape = Record<string, z.ZodType>;
type Refine = (value: Record<string, unknown>, ctx: z.RefinementCtx) => void;

const err = (code: ErrorCode) => ({ error: code });

/** Required single choice with codes 1..count. Missing or '' → 'required'. */
function choice(count: number, missing: ErrorCode = 'required') {
  return z
    .number(err(missing))
    .int(err('invalid'))
    .min(1, err('invalid'))
    .max(count, err('invalid'));
}

// ---------- building blocks per item ----------

function demoShape(): Shape {
  const shape: Shape = {};
  for (const item of demoItems) shape[item.key] = choice(item.options.length);
  shape.D9 = z
    .number(err('required'))
    .int(err('invalid'))
    .refine((v) => allD9Codes.includes(v), err('invalid'));
  return shape;
}

const refineD9: Refine = (v, ctx) => {
  const d8 = v.D8;
  const d9 = v.D9;
  if (typeof d8 === 'number' && typeof d9 === 'number' && !isD9OfD8(d8, d9)) {
    ctx.addIssue({ code: 'custom', message: 'd9Mismatch' satisfies ErrorCode, path: ['D9'] });
  }
};

function matrixShape(key: string): Shape {
  const m = matrices.find((x) => x.key === key);
  if (!m) throw new Error(`Unknown matrix ${key}`);
  return Object.fromEntries(m.rows.map((r) => [r.key, choice(m.scale.length, 'requiredRow')]));
}

function multiShape(item: MultiItem): Shape {
  const count = item.options.length;
  const selection = z
    .array(
      z
        .number(err('invalid'))
        .int(err('invalid'))
        .min(1, err('invalid'))
        .max(count, err('invalid')),
      err('minSelect'),
    )
    .min(1, err('minSelect'))
    .max(item.maxSelect, err('maxSelect'))
    .refine((a) => new Set(a).size === a.length, err('invalid'))
    .refine((a) => !a.includes(item.exclusiveCode) || a.length === 1, err('exclusiveAlone'));
  return {
    [item.key]: selection,
    // Optional at key level; presence is tied to "Lainnya" in refineMulti.
    [`${item.key}_OTHER`]: z.string(err('invalid')).optional(),
  };
}

function refineMulti(item: MultiItem): Refine {
  return (v, ctx) => {
    const selected = v[item.key];
    if (!Array.isArray(selected)) return;
    const otherKey = `${item.key}_OTHER`;
    const raw = v[otherKey];
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (selected.includes(item.otherCode)) {
      if (!text) ctx.addIssue({ code: 'custom', message: 'otherRequired', path: [otherKey] });
      else if (text.length > OTHER_MAX_LENGTH) {
        ctx.addIssue({ code: 'custom', message: 'otherTooLong', path: [otherKey] });
      }
    } else if (raw !== undefined) {
      ctx.addIssue({ code: 'custom', message: 'otherNotAllowed', path: [otherKey] });
    }
  };
}

/** OCAI cell: integer 0–100. '' / missing → 'ocaiEmpty'. Never coerced (0 is valid, empty is not). */
const ocaiCell = z
  .number(err('ocaiEmpty'))
  .int(err('ocaiInteger'))
  .min(0, err('ocaiInteger'))
  .max(100, err('ocaiInteger'));

function ocaiShape(aspect: number): Shape {
  const shape: Shape = {};
  for (const l of OCAI_LETTERS)
    for (const c of OCAI_COLUMNS) shape[ocaiKey(aspect, l, c)] = ocaiCell;
  return shape;
}

function refineOcai(aspect: number): Refine {
  return (v, ctx) => {
    // CUR and PREF are checked separately; identical columns are valid (no warning).
    for (const c of OCAI_COLUMNS) {
      const keys = OCAI_LETTERS.map((l) => ocaiKey(aspect, l, c));
      const values = keys.map((k) => v[k]);
      if (!values.every((x) => typeof x === 'number')) continue;
      const sum = (values as number[]).reduce((a, b) => a + b, 0);
      if (sum !== 100) {
        // Attach to the column's last cell; UI shows it at the column total.
        ctx.addIssue({
          code: 'custom',
          message: 'ocaiSum',
          path: [keys[keys.length - 1]],
          params: { column: c, aspect, sum },
        });
      }
    }
  };
}

function fvShape(): Shape {
  const shape: Shape = {};
  for (const item of fvItems) shape[item.key] = choice(item.options.length);
  shape.FV_NOTE = z.string(err('invalid')).max(FV_NOTE_MAX_LENGTH, err('invalid')).optional();
  return shape;
}

// ---------- per step (client) ----------

interface Part {
  shape: Shape;
  refines: Refine[];
}

function stepPart(step: Step): Part {
  switch (step.kind) {
    case 'demo':
      return { shape: demoShape(), refines: [refineD9] };
    case 'diag': {
      const part: Part = { shape: {}, refines: [] };
      for (const key of step.items ?? []) {
        if (key === 'A7') part.shape.A7 = choice(a7Item.options.length);
        else if (key.startsWith('A') && matrices.some((m) => m.key === key)) {
          Object.assign(part.shape, matrixShape(key));
        } else {
          const item = multiItems.find((m) => m.key === key);
          if (!item) throw new Error(`Unknown diagnosis item ${key}`);
          Object.assign(part.shape, multiShape(item));
          part.refines.push(refineMulti(item));
        }
      }
      return part;
    }
    case 'ocai':
      return { shape: ocaiShape(step.aspect!), refines: [refineOcai(step.aspect!)] };
    case 'fv':
      return { shape: fvShape(), refines: [] };
    default:
      return { shape: {}, refines: [] }; // intro, ocaiIntro, review: nothing to validate
  }
}

function toSchema({ shape, refines }: Part, strict: boolean) {
  const base = strict ? z.strictObject(shape) : z.object(shape);
  return base.superRefine((v, ctx) => refines.forEach((r) => r(v, ctx)));
}

/**
 * One schema per step of buildSteps(mode), same indexes. Non-strict: the client passes the
 * whole draft and only this step's keys are checked.
 */
export function stepSchemas(mode: Mode) {
  return buildSteps(mode).map((s) => toSchema(stepPart(s), false));
}

// ---------- full response (server) ----------

function answersPart(mode: Mode): Part {
  const parts = buildSteps(mode).map(stepPart);
  return {
    shape: Object.assign({}, ...parts.map((p) => p.shape)),
    refines: parts.flatMap((p) => p.refines),
  };
}

export function answersSchema(mode: Mode) {
  return toSchema(answersPart(mode), true);
}

const pageTimesSchema = z.strictObject(
  Object.fromEntries(
    Array.from({ length: TIME_PAGE_COUNT }, (_, i) => [
      String(i),
      z
        .number(err('invalid'))
        .int(err('invalid'))
        .min(0, err('invalid'))
        .max(86_400, err('invalid')),
    ]),
  ),
);

const optionOrderSchema = z
  .strictObject(
    Object.fromEntries(
      multiItems.map((m) => [
        m.key,
        z
          .array(z.number().int().min(1).max(m.options.length))
          .length(m.options.length)
          .refine((a) => new Set(a).size === a.length, err('invalid')) // a permutation
          // R-08: "Tidak ada" then "Lainnya" stay last.
          .refine((a) => a.at(-2) === m.exclusiveCode && a.at(-1) === m.otherCode, err('invalid')),
      ]),
    ),
  )
  .nullable();

const envelope = {
  submissionId: z.uuid(err('invalid')),
  instrumentVersion: z.literal(INSTRUMENT_VERSION, err('invalid')),
  pageTimes: pageTimesSchema,
  optionOrder: optionOrderSchema,
  website: z.literal('', err('invalid')), // honeypot must stay empty
};

/** Full POST /api/responses body (arch §7). Server returns 422 on failure. */
export const responseSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('OFFICIAL'), answers: answersSchema('OFFICIAL'), ...envelope }),
  z.strictObject({ mode: z.literal('PILOT'), answers: answersSchema('PILOT'), ...envelope }),
]);

export type ResponsePayload = z.infer<typeof responseSchema>;
