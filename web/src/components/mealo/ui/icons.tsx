import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function HamburgerIcon({ size = 24, fill = "currentColor", ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...rest}>
      <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" fill={fill} />
    </svg>
  );
}

export function ArrowRightIcon({ size = 20, fill = "currentColor", ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true" {...rest}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12.6068 4.2343C12.2163 3.84378 11.5831 3.84378 11.1926 4.2343C10.8021 4.62482 10.8021 5.25799 11.1926 5.64851L14.5443 9.00022H4.16797C3.61568 9.00022 3.16797 9.44794 3.16797 10.0002C3.16797 10.5525 3.61568 11.0002 4.16797 11.0002H14.5451L11.1926 14.3527C10.8021 14.7433 10.8021 15.3764 11.1926 15.767C11.5831 16.1575 12.2163 16.1575 12.6068 15.767L17.666 10.7077C18.0566 10.3172 18.0566 9.68405 17.666 9.29352L12.6068 4.2343Z"
        fill={fill}
      />
    </svg>
  );
}

export function ChevronRightIcon({ width = 6.4615, height = 12, stroke = "#fff", ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg width={width} height={height} viewBox="0 0 7 13" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true" {...rest}>
      <path d="M1 1.5L6 6.5L1 11.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CarouselChevronIcon({ size = 24, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...rest}>
      <path fill="currentColor" d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 16, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} {...rest}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function CloseIcon({ size = 24, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...rest}>
      <path
        fill="currentColor"
        d="M6.93934 8.00004L3.22703 11.7124C2.93414 12.0052 2.93414 12.4801 3.22703 12.773C3.51992 13.0659 3.9948 13.0659 4.28769 12.773L8 9.0607L11.7123 12.773C12.0052 13.0659 12.4801 13.0659 12.773 12.773C13.0659 12.4801 13.0659 12.0052 12.773 11.7124L9.06066 8.00004L12.773 4.28773C13.0659 3.99484 13.0659 3.51997 12.773 3.22707C12.4801 2.93418 12.0052 2.93418 11.7123 3.22707L8 6.93938L4.28769 3.22707C3.9948 2.93418 3.51992 2.93418 3.22703 3.22707C2.93414 3.51996 2.93414 3.99484 3.22703 4.28773L6.93934 8.00004Z"
      />
    </svg>
  );
}

export function TriangleDownIcon({ size = 8, fill = "#A6FB89", ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 6 6" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...rest}>
      <path d="M0.08 1.08C-0.17 0.58 0.2 0 0.75 0H5.18C5.72 0 6.1 0.58 5.85 1.08L3.63 5.52C3.36 6.07 2.57 6.07 2.29 5.52L0.08 1.08Z" fill={fill} />
    </svg>
  );
}

export function CheckCircleIcon({ size = 48, fill = "currentColor", ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56.1932 56.1932" aria-hidden="true" {...rest}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill={fill}
        d="M28.0966 4.68277C15.1655 4.68277 4.68277 15.1655 4.68277 28.0966C4.68277 41.0277 15.1655 51.5104 28.0966 51.5104C41.0277 51.5104 51.5104 41.0277 51.5104 28.0966C51.5104 15.1655 41.0277 4.68277 28.0966 4.68277ZM36.9329 23.7259C37.7517 22.7251 37.6042 21.2499 36.6034 20.4311C35.6026 19.6122 34.1275 19.7597 33.3086 20.7606L24.4107 31.6358L21.5574 28.7824C20.643 27.8681 19.1605 27.8681 18.2462 28.7824C17.3318 29.6968 17.3318 31.1793 18.2462 32.0937L22.9289 36.7764C23.3967 37.2442 24.0405 37.4922 24.7012 37.4593C25.3619 37.4263 25.9778 37.1155 26.3967 36.6035L36.9329 23.7259Z"
      />
    </svg>
  );
}

export function CheckIcon({ size = 16, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} strokeWidth={2.4} {...rest}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function CrossIcon({ size = 16, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} strokeWidth={2.4} {...rest}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function PlusIcon({ size = 20, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} {...rest}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MailIcon({ size = 20, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} {...rest}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7.5l8 6 8-6" />
    </svg>
  );
}

export function CopyIcon({ size = 18, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} {...rest}>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M15 9V6.5A2.5 2.5 0 0 0 12.500 4h-6A2.500 2.500 0 0 0 4 6.500v6A2.500 2.500 0 0 0 6.500 15H9" />
    </svg>
  );
}

export function CameraIcon({ size = 20, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line} {...rest}>
      <path d="M4 8.500A2.500 2.500 0 0 1 6.500 6h1.200l1.300-2h6l1.300 2h1.200A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500v-8z" />
      <circle cx="12" cy="12.500" r="3.500" />
    </svg>
  );
}

export function ExternalLinkIcon({ width = 19, height = 22, stroke = "currentColor", ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg width={width} height={height} viewBox="0 0 19 22" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true" {...rest}>
      <path d="M18 14V17C18 18.1046 17.1046 19 16 19H7C5.89543 19 5 18.1046 5 17V8C5 6.89543 5.89543 6 7 6H10" stroke={stroke} strokeWidth="2" />
      <path d="M11 13L17.5 6.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <path d="M13.5 6L18 6L18 10.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
