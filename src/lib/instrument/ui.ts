// Interface strings (not instrument text) — content/ui_strings.json.
import ui from '../../../content/ui_strings.json';

export const t = ui;

/** Replace {name} placeholders. Unknown placeholders are left as-is. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}
