import type { CSSProperties } from 'react';
const paths = {
  autofill: [
    'M4 4h9v16H4zM7 8h3M7 12h3M7 16h3',
    'm18 3 1.2 3.8L23 8l-3.8 1.2L18 13l-1.2-3.8L13 8l3.8-1.2ZM17 17h5M19.5 14.5v5',
  ],
  scan: ['M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5', 'M7 7h10v10H7zM1 12h22'],
  review: ['M4 3h12l4 4v14H4zM15 3v5h5', 'm7 13 2 2 4-4M7 18h9'],
  question: [
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    'M9.5 9a2.5 2.5 0 1 1 4 2l-1.5 1.5v1M12 17h.01',
  ],
  warning: ['m12 3 10 18H2L12 3ZM12 9v5M12 17h.01'],
  layers: ['m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5'],
  area: ['M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5', 'M7 7h10v10H7zM7 7l10 10M7 12v5h5'],
  dashboard: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  projects: [
    'M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
    'M3 9h18',
  ],
  rfq: ['M4 4h16v16H4z', 'M4 14h5l2 3h2l2-3h5', 'M8 8h8M8 11h5'],
  documents: ['M6 3h8l4 4v14H6z', 'M14 3v5h4M9 12h6M9 16h5'],
  takeoff: ['M3 3h18v18H3z', 'M3 9h7v12M10 9V3M10 14h11M16 14v7', 'M15 7h2M16 6v2'],
  scope: ['M9 5h12M9 12h12M9 19h12M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2'],
  history: ['M3 11a9 9 0 1 1 2.6 7M3 4v7h7', 'M12 7v5l3 2'],
  pricing: ['M5 3h14v18H5z', 'M8 6h8v4H8zM8 14h1M12 14h1M16 14h1M8 17h1M12 17h1M16 17h1'],
  quotes: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 7h6M9 11h6M9 15h3'],
  approvals: ['M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Z', 'm8 12 3 3 5-6'],
  email: ['M3 5h18v14H3z', 'm3 5 9 8 9-8'],
  users: [
    'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M18 14a4 4 0 0 1 4 4v3',
    'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM17 3a4 4 0 0 1 0 8',
  ],
  settings: [
    'm9 3-1 3-3 1v4l-2 1 2 1v4l3 1 1 3h6l1-3 3-1v-4l2-1-2-1V7l-3-1-1-3Z',
    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  ],
  audit: ['M6 3h12v18H6z', 'M9 7h6M9 11h6M9 15h2'],
  search: ['M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', 'm15 15 6 6'],
  plus: ['M12 5v14M5 12h14'],
  arrow: ['M4 12h15m-5-5 5 5-5 5'],
  chevron: ['m9 5 7 7-7 7'],
  down: ['m5 9 7 7 7-7'],
  close: ['m6 6 12 12M6 18 18 6'],
  menu: ['M4 6h16M4 12h16M4 18h16'],
  bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8ZM10 20h4'],
  check: ['m5 12 4 4L19 6'],
  clock: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'M12 7v5l3 2'],
  upload: ['M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6'],
  download: ['M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4'],
  edit: ['m4 15 12-12 5 5L9 20l-6 1z', 'm13 6 5 5'],
  trash: ['M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'],
  lock: ['M5 10h14v11H5z', 'M8 10V7a4 4 0 0 1 8 0v3M12 14v3'],
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
  user: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v3'],
  logout: ['M10 3H4v18h6M8 12h13m-5-5 5 5-5 5'],
  info: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'M12 11v6M12 7h.01'],
  sparkle: ['m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z'],
  building: ['M4 21V7h8V3h8v18H4ZM8 10v1M8 14v1M8 18v1M16 6v1M16 10v1M16 14v1M12 21v-4h4v4'],
  calendar: ['M3 5h18v16H3z', 'M7 2v6M17 2v6M3 10h18M7 14h2M13 14h2M7 17h2'],
  grid: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  list: ['M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1'],
  phone: [
    'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2.1Z',
  ],
  location: [
    'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z',
    'M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  ],
  power: ['M12 2v10', 'M6 5a9 9 0 1 0 12 0'],
  reactivate: ['M3 3v6h6M3 9a9 9 0 1 1 1 10', 'm9 13 2 2 4-4'],
} as const;
export type IconName = keyof typeof paths;
export function Icon({
  name,
  size = 20,
  className = '',
  style,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {paths[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
export function Logo() {
  return (
    <span className="brand">
      <span className="brand-symbol">
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path
            d="M23 5c1 10-13 12-13 22a10 10 0 0 0 20 0c0-5-3-10-5-13 1 8-5 10-5 10 4-8 4-13 3-19Z"
            fill="currentColor"
          />
          <path
            d="m11 12 3 2m-7 4 4 1M29 7l-2 3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span>
        Design<span className="brand-on">On</span>
        <small>WET FIRE DESIGN STUDIO</small>
      </span>
    </span>
  );
}
