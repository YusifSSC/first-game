import React from 'react';

export const GearIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 008 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H2a2 2 0 010-4h.09A1.65 1.65 0 004.6 8a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V2a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H22a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

export const SoundIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path fill="currentColor" stroke="none" d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M16.5 8.5a5 5 0 010 7M19 6a8 8 0 010 10" />
  </svg>
);

export const MuteIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path fill="currentColor" stroke="none" d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M17 9l5 6M22 9l-5 6" />
  </svg>
);

export const RestartIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path d="M20 12a8 8 0 11-2.34-5.66" />
    <path d="M20 3v5h-5" />
  </svg>
);

export const InfoIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.4 9a2.6 2.6 0 115.2.5c0 1.6-2.6 2.1-2.6 3.7" />
    <circle cx="12" cy="17.2" r="0.7" fill="currentColor" stroke="none" />
  </svg>
);

export const BackIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const LockIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <rect x="5" y="10" width="14" height="10" rx="2" />
    <path d="M8 10V7a4 4 0 018 0v3" />
    <circle cx="12" cy="15" r="1.4" />
  </svg>
);

export const ShirtIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path d="M8.5 3.5L3.5 6.5l2 4 2.5-1.2V20.5h8V9.3l2.5 1.2 2-4-5-3a3.5 3.5 0 01-7 0z" />
  </svg>
);

export const PlayIcon: React.FC = () => (
  <svg viewBox="0 0 44 44">
    <path d="M14 9 L34 22 L14 35 Z" fill="currentColor" stroke="none" />
  </svg>
);

export const ShopIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path d="M5 8h14l-1.2 12H6.2L5 8z" />
    <path d="M9 8V6a3 3 0 016 0v2" />
    <path d="M9 13h6" />
  </svg>
);

export const MusicIcon: React.FC = () => (
  <svg viewBox="0 0 24 24">
    <path d="M9 18V5l10-2v13" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
  </svg>
);

/**
 * Unmistakable pointing index-finger hand icon (index extended on the left side of the palm,
 * thumb resting outward on the lower-left, and middle/ring/pinky fingers curled down on the right).
 */
export const FingerIcon: React.FC = () => (
  <svg viewBox="0 0 80 112" fill="none">
    {/* Palm base */}
    <path
      d="M22 52 C22 44 26 40 34 40 L58 40 C65 40 70 46 70 54 L70 78 C70 94 58 104 42 104 C26 104 18 94 18 78 L18 64 Z"
      fill="#ffffff"
      stroke="#171235"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Extended Index Finger (positioned clearly on the index side, left of curled fingers) */}
    <rect
      x="18"
      y="6"
      width="17"
      height="54"
      rx="8.5"
      fill="#ffffff"
      stroke="#171235"
      strokeWidth="3"
    />
    {/* Fingernail detail on index finger */}
    <rect x="22" y="10" width="9" height="14" rx="4.5" fill="#bfefff" stroke="#171235" strokeWidth="1.6" />
    {/* Knuckle crease on index finger */}
    <line x1="22" y1="34" x2="31" y2="34" stroke="#171235" strokeWidth="2" strokeLinecap="round" opacity="0.55" />

    {/* Curled Middle Finger */}
    <rect x="35" y="36" width="12" height="24" rx="6" fill="#eef2ff" stroke="#171235" strokeWidth="2.8" />
    {/* Curled Ring Finger */}
    <rect x="47" y="40" width="12" height="22" rx="6" fill="#eef2ff" stroke="#171235" strokeWidth="2.8" />
    {/* Curled Pinky Finger */}
    <rect x="59" y="45" width="11" height="19" rx="5.5" fill="#eef2ff" stroke="#171235" strokeWidth="2.8" />

    {/* Thumb folded/angled naturally on the lower-left */}
    <path
      d="M19 66 C11 60 5 64 6 72 C7 79 14 85 22 86"
      fill="#ffffff"
      stroke="#171235"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Wrist cuff accent */}
    <rect x="27" y="88" width="28" height="4" rx="2" fill="#23f0c7" opacity="0.85" />
    <rect x="31" y="95" width="20" height="3.5" rx="1.75" fill="#171235" opacity="0.4" />
  </svg>
);
