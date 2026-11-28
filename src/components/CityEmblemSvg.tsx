import type { MapId } from '../game/types';

/**
 * Restrained Bengal ink-stamp / woodblock emblem for the quiet header lockup.
 */
export function RallyCrestSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      <rect
        x="2"
        y="2"
        width="40"
        height="40"
        rx="8"
        fill="#F5EEDB"
        stroke="#1E1B18"
        strokeWidth="2"
      />
      <rect
        x="5"
        y="5"
        width="34"
        height="34"
        rx="5"
        fill="none"
        stroke="#A84432"
        strokeWidth="1"
        strokeDasharray="3 2"
      />
      <circle cx="22" cy="13.5" r="5" fill="#B5332A" opacity="0.88" />
      <path
        d="M14.5 34.5 L16.5 19.5 L27.5 19.5 L29.5 34.5 Z"
        fill="#B48A3E"
        stroke="#1E1B18"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M16.5 21.5 Q22 23 27.5 21.5" fill="none" stroke="#1E1B18" strokeWidth="1.2" />
      <path d="M19 27.5 H25 M22 24.5 V30.5" stroke="#1E1B18" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Woodcut / parchment-styled regional vignette for Dhaka, Chattagram & Sylhet.
 */
export function CityEmblemSvg({
  cityId,
  className = 'w-14 h-9',
}: {
  cityId: MapId;
  className?: string;
}) {
  if (cityId === 'dhaka') {
    return (
      <svg viewBox="0 0 72 44" className={className} aria-hidden="true">
        <rect x="1.5" y="1.5" width="69" height="41" rx="6" fill="#F5EEDB" stroke="#1E1B18" strokeWidth="1.8" />
        {/* Warm afternoon sun disc */}
        <circle cx="15" cy="11" r="4" fill="#E2B43B" opacity="0.6" />
        {/* Dhaka neighbourhood flats & Curzon arch facade */}
        <rect x="7" y="15" width="11" height="18" fill="#1E3148" stroke="#1E1B18" strokeWidth="1.1" />
        <rect x="20" y="10" width="12" height="23" fill="#A84432" stroke="#1E1B18" strokeWidth="1.1" />
        <path d="M23 18 Q26 14 29 18" fill="none" stroke="#F5EEDB" strokeWidth="1" />
        <rect x="52" y="12" width="13" height="21" fill="#B48A3E" stroke="#1E1B18" strokeWidth="1.1" />
        {/* Dangling Dhaka utility wires */}
        <path d="M3 13 Q26 19 52 12 Q61 16 69 12" fill="none" stroke="#1E1B18" strokeWidth="1" opacity="0.7" />
        {/* Street */}
        <rect x="2" y="32" width="68" height="10" fill="#2A2622" />
        {/* Authentic cycle rickshaw with curved canopy */}
        <path d="M33 22 Q40 18 46 24 L45 31 L34 31 Z" fill="#A84432" stroke="#1E1B18" strokeWidth="1.2" />
        <circle cx="33" cy="34" r="3.6" fill="#FAF5E8" stroke="#1E1B18" strokeWidth="1.3" />
        <circle cx="46" cy="34" r="3.6" fill="#FAF5E8" stroke="#1E1B18" strokeWidth="1.3" />
      </svg>
    );
  }

  if (cityId === 'chattogram') {
    return (
      <svg viewBox="0 0 72 44" className={className} aria-hidden="true">
        <rect x="1.5" y="1.5" width="69" height="41" rx="6" fill="#E7ECE8" stroke="#1E1B18" strokeWidth="1.8" />
        {/* Misty Batali hill ridge & harbour bay */}
        <path d="M2 29 Q16 13 31 24 Q45 15 69 27 L69 32 L2 32 Z" fill="#174E3B" opacity="0.88" />
        {/* Port STS gantry crane + suspended container */}
        <path d="M44 31 L46 10 L58 10 L60 31" fill="none" stroke="#A84432" strokeWidth="2" strokeLinejoin="round" />
        <line x1="36" y1="10" x2="66" y2="10" stroke="#1E1B18" strokeWidth="1.8" />
        <line x1="53" y1="10" x2="53" y2="17" stroke="#1E1B18" strokeWidth="1" />
        <rect x="49" y="17" width="8" height="5" fill="#B48A3E" stroke="#1E1B18" strokeWidth="1.1" />
        {/* Coastal palm & Bay waves */}
        <path d="M12 31 Q10 21 14 15" stroke="#5C3E1E" strokeWidth="1.8" fill="none" />
        <ellipse cx="14" cy="14" rx="5" ry="2.2" fill="#174E3B" />
        <rect x="2" y="31" width="68" height="11" fill="#1E3148" />
        <path d="M6 36 Q13 33 20 36 T34 36 T48 36 T64 36" fill="none" stroke="#F5EEDB" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 72 44" className={className} aria-hidden="true">
      <rect x="1.5" y="1.5" width="69" height="41" rx="6" fill="#ECF0E4" stroke="#1E1B18" strokeWidth="1.8" />
      {/* Khasi foothills & layered tea terraces */}
      <path d="M2 27 Q18 14 36 22 Q54 13 69 25 L69 31 L2 31 Z" fill="#174E3B" />
      <path d="M2 30 Q20 22 42 28 Q58 21 69 28" fill="none" stroke="#B48A3E" strokeWidth="1.3" opacity="0.85" />
      {/* Keane Bridge riveted arch + Ali Amjad clock turret */}
      <path d="M12 31 Q35 11 58 31" fill="none" stroke="#A84432" strokeWidth="2.4" />
      <line x1="10" y1="31" x2="60" y2="31" stroke="#1E1B18" strokeWidth="1.8" />
      <line x1="25" y1="22" x2="25" y2="31" stroke="#1E1B18" strokeWidth="1.2" />
      <line x1="35" y1="19" x2="35" y2="31" stroke="#1E1B18" strokeWidth="1.2" />
      <line x1="45" y1="22" x2="45" y2="31" stroke="#1E1B18" strokeWidth="1.2" />
      <circle cx="59" cy="18" r="3.6" fill="#FAF5E8" stroke="#1E1B18" strokeWidth="1.1" />
      <rect x="2" y="32" width="68" height="10" fill="#1E3148" />
      <path d="M8 37 Q18 35 28 37 T48 37 T65 37" fill="none" stroke="#F5EEDB" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
