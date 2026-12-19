import type { ReactElement } from 'react';

interface IconProps {
  readonly size?: number;
}

export function PlayIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5.2v13.6c0 .8.9 1.3 1.6.9l11.2-6.8c.7-.4.7-1.4 0-1.8L8.6 4.3C7.9 3.9 7 4.4 7 5.2Z" />
    </svg>
  );
}

export function PauseIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4" width="4" height="16" rx="2" />
      <rect x="14" y="4" width="4" height="16" rx="2" />
    </svg>
  );
}

export function BackIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H6" />
      <path d="m12 6-6 6 6 6" />
    </svg>
  );
}

export function ArrowIcon({ direction, size = 22 }: { readonly direction: 'left' | 'down' | 'right'; readonly size?: number }): ReactElement {
  const rotate = direction === 'left' ? 0 : direction === 'down' ? -90 : 180;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${rotate}deg)` }} aria-hidden="true">
      <path d="M19 12H6" />
      <path d="m12 6-6 6 6 6" />
    </svg>
  );
}

export function RotateIcon({ direction, size = 22 }: { readonly direction: 'ccw' | 'cw'; readonly size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={direction === 'ccw' ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <path d="M20 11a8 8 0 1 1-2.3-5.6L20 7.5" />
      <path d="M20 3.5v4h-4" />
    </svg>
  );
}

export function SwapIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9h15l-3.5-3.5" />
      <path d="M20 15H5l3.5 3.5" />
    </svg>
  );
}

export function DropIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11" />
      <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
      <path d="M5 20h14" />
    </svg>
  );
}

export function LeaderboardIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="12" width="5" height="8" rx="1" />
      <rect x="9.5" y="5" width="5" height="15" rx="1" />
      <rect x="16" y="9" width="5" height="11" rx="1" />
    </svg>
  );
}

export function HelpIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.5" />
      <circle cx="12" cy="17" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SettingsIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
      <circle cx="9" cy="7" r="2" fill="var(--color-surface)" />
      <circle cx="15" cy="12" r="2" fill="var(--color-surface)" />
      <circle cx="10" cy="17" r="2" fill="var(--color-surface)" />
    </svg>
  );
}

export function HomeIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 11.5 12 5l8 6.5" />
      <path d="M6.5 10.5V19h11v-8.5" />
      <path d="M10 19v-5h4v5" />
    </svg>
  );
}

export function EditIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4 11.5-11.5Z" />
    </svg>
  );
}

export function CheckIcon({ size = 16 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function StarIcon({ size = 16 }: IconProps): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    </svg>
  );
}

export function SmilingBlocksGraphic({ compact = false }: { readonly compact?: boolean }): ReactElement {
  const height = compact ? 52 : 84;
  return (
    <svg width={Math.round(height * 2.15)} height={height} viewBox="0 0 215 100" aria-hidden="true">
      <g transform="translate(22 22) rotate(-10)">
        <rect x="0" y="0" width="54" height="54" rx="12" fill="#42B8D5" stroke="#382C50" strokeWidth="3.5" />
        <rect x="6" y="5" width="42" height="10" rx="5" fill="rgba(255,255,255,0.35)" />
        <circle cx="19" cy="28" r="3" fill="#382C50" />
        <circle cx="35" cy="28" r="3" fill="#382C50" />
        <path d="M21 35c2 3 10 3 12 0" fill="none" stroke="#382C50" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="translate(79 10) rotate(2)">
        <rect x="0" y="0" width="58" height="58" rx="13" fill="#FFD05A" stroke="#382C50" strokeWidth="3.5" />
        <rect x="6" y="5" width="46" height="10" rx="5" fill="rgba(255,255,255,0.4)" />
        <circle cx="20" cy="29" r="3.2" fill="#382C50" />
        <circle cx="38" cy="29" r="3.2" fill="#382C50" />
        <path d="M22 36c3 4 11 4 14 0" fill="none" stroke="#382C50" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="translate(141 21) rotate(11)">
        <rect x="0" y="0" width="54" height="54" rx="12" fill="#F57668" stroke="#382C50" strokeWidth="3.5" />
        <rect x="6" y="5" width="42" height="10" rx="5" fill="rgba(255,255,255,0.3)" />
        <path d="M16 28c1.5-2.5 4.5-2.5 6 0" fill="none" stroke="#382C50" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M32 28c1.5-2.5 4.5-2.5 6 0" fill="none" stroke="#382C50" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M21 35c2 3 10 3 12 0" fill="none" stroke="#382C50" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}
