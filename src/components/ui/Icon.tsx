// Inline SVG icons (decorative: aria-hidden). Stroke icons, 24 px grid.
type Name = 'check' | 'arrow-right' | 'lock' | 'users' | 'chart' | 'hand';

const PATHS: Record<Name, string> = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  'arrow-right': 'M5 12h14M13 6l6 6-6 6',
  lock: 'M7 11V8a5 5 0 0110 0v3M5.5 11h13v9.5h-13z',
  users:
    'M16 20v-1.5a4 4 0 00-4-4H7a4 4 0 00-4 4V20M9.5 10.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-1.5a4 4 0 00-3-3.85M15.5 3.6a3.5 3.5 0 010 6.8',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  hand: 'M8 13V5.5a1.5 1.5 0 013 0V12m0-1.5v-2a1.5 1.5 0 013 0V12m0-1a1.5 1.5 0 013 0v4.5a6 6 0 01-6 6h-1a6 6 0 01-5-2.7l-2.3-3.6a1.5 1.5 0 012.4-1.8L8 15',
};

export function Icon({ name, className = 'size-5' }: { name: Name; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
