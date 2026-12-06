import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = (children: ReactNode, props: IconProps) => (
  <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {children}
  </svg>
);

export const TodayIcon = (p: IconProps) =>
  base(
    <>
      <path d="M3 11l9-7 9 7" />
      <path d="M5 10v10h14V10" />
    </>,
    p,
  );
export const PeopleIcon = (p: IconProps) =>
  base(
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
      <circle cx="17.5" cy="9" r="2.5" />
      <path d="M17 14.5c2.4.2 4 1.7 4.5 4.5" />
    </>,
    p,
  );
export const MeasureIcon = (p: IconProps) =>
  base(
    <>
      <rect x="3" y="6" width="13" height="12" rx="2.5" />
      <path d="M16 10.5l5-3v9l-5-3" />
    </>,
    p,
  );
export const MenuIcon = (p: IconProps) =>
  base(
    <>
      <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
      <path d="M3 9.5h18M8 3v3M16 3v3M7.5 14h3M13.5 14h3" />
    </>,
    p,
  );
export const RecordsIcon = (p: IconProps) =>
  base(
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 12h7M9 16h7M9 8h3" />
    </>,
    p,
  );
export const ReportIcon = (p: IconProps) =>
  base(
    <>
      <path d="M4 20V5M4 20h16" />
      <path d="M8 16l3.5-4 3 2.5L19 8" />
    </>,
    p,
  );
export const DataIcon = (p: IconProps) =>
  base(
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 018 0v3" />
    </>,
    p,
  );
export const BackIcon = (p: IconProps) => base(<path d="M15 5l-7 7 7 7" />, p);
export const ChevronIcon = (p: IconProps) => base(<path d="M9 5l7 7-7 7" />, p);
export const CloseIcon = (p: IconProps) => base(<path d="M6 6l12 12M18 6L6 18" />, p);
export const ExternalIcon = (p: IconProps) =>
  base(
    <>
      <path d="M14 5h5v5" />
      <path d="M19 5l-8 8" />
      <path d="M18 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V7a1 1 0 011-1h4" />
    </>,
    p,
  );
