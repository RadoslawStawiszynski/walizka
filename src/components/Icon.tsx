import type { SVGProps } from 'react';

const PATHS = {
  mountains: <path d="M2 19 9 6l4.5 8 2.5-4 6 9H2Zm7-13 2.4 4.3" />,
  sea: (
    <>
      <path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
      <path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
      <circle cx="16.5" cy="6.5" r="3" />
    </>
  ),
  city: <path d="M3 21V9l6-3v15M9 21V4l7 3v14M16 21V11l5 2v8M3 21h18M12 10h1M12 14h1M6 12h1M6 16h1" />,
  business: <path d="M3 8h18v11H3V8Zm6 0V5h6v3M3 13h18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4" />,
  up: <path d="m6 14 6-6 6 6" />,
  down: <path d="m6 10 6 6 6-6" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1.2" />
      <circle cx="15" cy="6" r="1.2" />
      <circle cx="9" cy="12" r="1.2" />
      <circle cx="15" cy="12" r="1.2" />
      <circle cx="9" cy="18" r="1.2" />
      <circle cx="15" cy="18" r="1.2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />,
  bag: <path d="M7 8V6a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v2M4 8h16l-1 12H5L4 8Zm5 4v2m6-2v2" />,
  map: <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6-2v14m6-12v14" />,
  wallet: <path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h14V9H5a2 2 0 0 1-2-2Zm13 6h2" />,
  cloud: <path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 11a3.5 3.5 0 0 1-.5 7H7Z" />,
  print: <path d="M7 9V3h10v6M7 17H4v-6h16v6h-3M7 14h10v7H7v-7Z" />,
  copy: <path d="M9 9h11v11H9V9ZM5 15H4V4h11v1" />,
  share: <path d="M12 3v12M8 7l4-4 4 4M5 13v7h14v-7" />,
  download: <path d="M12 4v11m-4-4 4 4 4-4M5 20h14" />,
  upload: <path d="M12 16V5m-4 4 4-4 4 4M5 20h14" />,
  reset: <path d="M4 12a8 8 0 1 1 2.5 5.8M4 12V6m0 6h6" />,
  wand: <path d="m4 20 11-11m0 0 2-2 2 2-2 2-2-2ZM6 4v3M4.5 5.5h3M18 15v3M16.5 16.5h3" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
    </>
  ),
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" focusable="false" {...props}>
      <rect width="512" height="512" rx="112" fill="#12343b" />
      <path d="M196 150v-20a28 28 0 0 1 28-28h64a28 28 0 0 1 28 28v20" fill="none" stroke="#f6f0e4" strokeWidth="22" strokeLinecap="round" />
      <rect x="104" y="150" width="304" height="236" rx="40" fill="#e4572e" />
      <rect x="164" y="150" width="26" height="236" fill="#f2b134" />
      <rect x="322" y="150" width="26" height="236" fill="#f2b134" />
      <rect x="226" y="236" width="60" height="44" rx="10" fill="#f6f0e4" />
      <circle cx="256" cy="258" r="8" fill="#12343b" />
    </svg>
  );
}

export function WeatherIcon({ condition, ...rest }: { condition: 'sunny' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'snow' } & SVGProps<SVGSVGElement>) {
  const sun = <circle cx="22" cy="22" r="9" fill="#f2b134" stroke="#12343b" strokeWidth="2.5" />;
  const rays = (
    <g stroke="#12343b" strokeWidth="2.5" strokeLinecap="round">
      <path d="M22 4v4M22 36v4M4 22h4M36 22h4M9.3 9.3l2.8 2.8M31.9 31.9l2.8 2.8M9.3 34.7l2.8-2.8M31.9 12.1l2.8-2.8" />
    </g>
  );
  const cloud = (fill: string) => (
    <path d="M18 50a10 10 0 0 1-1-20 14 14 0 0 1 27 3 8.5 8.5 0 0 1-1 17H18Z" fill={fill} stroke="#12343b" strokeWidth="2.5" strokeLinejoin="round" />
  );
  let body;
  switch (condition) {
    case 'sunny':
      body = (
        <>
          {rays}
          {sun}
        </>
      );
      break;
    case 'partly':
      body = (
        <>
          <g transform="translate(-4 -4) scale(0.8)">
            {rays}
            {sun}
          </g>
          {cloud('#fffaf0')}
        </>
      );
      break;
    case 'cloudy':
      body = cloud('#cdd8d6');
      break;
    case 'rain':
      body = (
        <>
          {cloud('#b6c6c8')}
          <path d="M22 54l-2 5M30 54l-2 5M38 54l-2 5" stroke="#1f6b86" strokeWidth="3" strokeLinecap="round" />
        </>
      );
      break;
    case 'storm':
      body = (
        <>
          {cloud('#9aa9ad')}
          <path d="m31 46-5 8h5l-3 8 8-11h-5l3-5Z" fill="#f2b134" stroke="#12343b" strokeWidth="2" strokeLinejoin="round" />
        </>
      );
      break;
    case 'snow':
      body = (
        <>
          {cloud('#e6eef0')}
          <g fill="#12343b">
            <circle cx="22" cy="56" r="2.2" />
            <circle cx="31" cy="58" r="2.2" />
            <circle cx="40" cy="56" r="2.2" />
          </g>
        </>
      );
  }
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" {...rest}>
      {body}
    </svg>
  );
}
