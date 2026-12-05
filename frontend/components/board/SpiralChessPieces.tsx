'use client';

import React, { useId } from 'react';
import { PieceRenderObject } from 'react-chessboard';

/**
 * Studio-Shaded Sculpted Spiral Chess Pieces
 * True transparent hollow spiral cutouts with 3D inner-wall depth,
 * cylindrical studio lighting, crisp bevel rims, and soft contact shadows.
 */

export interface PieceProps {
  color: 'w' | 'b';
  svgStyle?: React.CSSProperties;
}

interface PiecePalette {
  gradFrontId: string;
  gradInnerWallId: string;
  gradCrownId: string;
  shadowId: string;
  rimStroke: string;
  innerRim: string;
  specular: string;
  cleftColor: string;
}

const PieceDefs = ({ palette, isWhite }: { palette: PiecePalette; isWhite: boolean }) => (
  <defs>
    {/* 3D Cylindrical Sculpture Lighting */}
    <linearGradient id={palette.gradFrontId} x1="0%" y1="0%" x2="100%" y2="0%">
      {isWhite ? (
        <>
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="24%" stopColor="#ffffff" />
          <stop offset="56%" stopColor="#e2e8f0" />
          <stop offset="86%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </>
      ) : (
        <>
          <stop offset="0%" stopColor="#23252f" />
          <stop offset="26%" stopColor="#5c6070" />
          <stop offset="56%" stopColor="#272a35" />
          <stop offset="88%" stopColor="#161820" />
          <stop offset="100%" stopColor="#444856" />
        </>
      )}
    </linearGradient>

    {/* Recessed 3D Inner Wall Depth along Cutout Edge */}
    <linearGradient id={palette.gradInnerWallId} x1="0%" y1="0%" x2="100%" y2="100%">
      {isWhite ? (
        <>
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#94a3b8" />
        </>
      ) : (
        <>
          <stop offset="0%" stopColor="#0d0e13" />
          <stop offset="100%" stopColor="#3f4250" />
        </>
      )}
    </linearGradient>

    {/* Head / Crown Studio Gradient */}
    <linearGradient id={palette.gradCrownId} x1="15%" y1="0%" x2="90%" y2="100%">
      {isWhite ? (
        <>
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </>
      ) : (
        <>
          <stop offset="0%" stopColor="#626678" />
          <stop offset="48%" stopColor="#262934" />
          <stop offset="100%" stopColor="#13151b" />
        </>
      )}
    </linearGradient>

    {/* Soft Studio Contact Shadow */}
    <radialGradient id={palette.shadowId} cx="50%" cy="50%" r="50%">
      <stop offset="0%" stopColor="#000000" stopOpacity={isWhite ? 0.3 : 0.48} />
      <stop offset="70%" stopColor="#000000" stopOpacity={isWhite ? 0.1 : 0.18} />
      <stop offset="100%" stopColor="#000000" stopOpacity="0" />
    </radialGradient>
  </defs>
);

const usePiecePalette = (color: 'w' | 'b') => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const isWhite = color === 'w';

  const palette: PiecePalette = {
    gradFrontId: `front-${uid}`,
    gradInnerWallId: `inner-${uid}`,
    gradCrownId: `crown-${uid}`,
    shadowId: `shadow-${uid}`,
    rimStroke: isWhite ? '#94a3b8' : '#787a87',
    innerRim: isWhite ? '#ffffff' : '#9ea2b0',
    specular: isWhite ? '#ffffff' : '#a1a1aa',
    cleftColor: isWhite ? '#475569' : '#0d0e13',
  };

  return { palette, isWhite };
};

/**
 * Shared Sculpted Circular Plinth Base
 */
const PieceBase = ({
  palette,
  width = 22,
}: {
  palette: PiecePalette;
  width?: number;
}) => {
  const leftX = 50 - width;
  const rightX = 50 + width;
  const topLeftX = 50 - (width - 4);
  const topRightX = 50 + (width - 4);

  return (
    <g>
      <ellipse cx="50" cy="92" rx={width + 4.5} ry="4.5" fill={`url(#${palette.shadowId})`} />

      <ellipse
        cx="50"
        cy="88.5"
        rx={width}
        ry="3.6"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
      />

      <path
        d={`M ${leftX} 88 C ${leftX + 1.5} 84.5, ${topLeftX - 1} 82.5, ${topLeftX} 81.5 L ${topRightX} 81.5 C ${topRightX + 1} 82.5, ${rightX - 1.5} 84.5, ${rightX} 88 Z`}
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
      />

      {/* Base Bevel Highlight */}
      <path
        d={`M ${leftX + 3} 87.8 Q 50 90.2 ${rightX - 3} 87.8`}
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="0.7"
        opacity="0.55"
      />
    </g>
  );
};

// 1. KING — Broad Imperial Spiral Tower, Rounded Two-Lobe Crown & Bold Sculpted Cross
export const SpiralKing = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={22.5} />

      {/* Inner 3D Thickness Wall hugging ONLY the upper-left inner edge (keeps air gap open!) */}
      <path
        d="M 55.5 33 C 44.5 46, 40.5 60.5, 43.5 76 C 45.5 64, 49.5 49, 57 35.5 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Broad Regal Spiral Body with TRUE Transparent Open Window */}
      <path
        fillRule="evenodd"
        d="M 38.5 28.5 L 61.5 28.5 C 57.5 45, 62.5 65, 69.5 81.5 L 30.5 81.5 C 37.5 65, 42.5 45, 38.5 28.5 Z
           M 56 33 C 60 46, 55.5 62, 43.5 76.5 C 39.5 62.5, 44 46, 56 33 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Crisp Specular Bevel along Spiral Carving */}
      <path
        d="M 56 33 C 60 46, 55.5 62, 43.5 76.5"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Heavy Stepped Double Neck Collar */}
      <ellipse
        cx="50"
        cy="28.2"
        rx="12"
        ry="2.3"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.85"
      />
      <ellipse
        cx="50"
        cy="25.4"
        rx="10.2"
        ry="1.8"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.85"
      />

      {/* Imperial Domed Two-Lobe Royal Crown */}
      <path
        d="M 39.5 25 L 37.2 18.2 C 37.8 14, 43.8 13, 48 16 L 50 14.2 L 52 16 C 56.2 13, 62.2 14, 62.8 18.2 L 60.5 25 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.95"
        strokeLinejoin="round"
      />
      <path
        d="M 39 22.2 Q 50 24 61 22.2"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="0.85"
        opacity="0.6"
      />

      {/* Bold Architectural Royal Cross Finial */}
      <path
        d="M 48 3.6 L 52 3.6 L 51.6 7.4 L 55.8 7.1 L 55.8 10.6 L 51.6 10.3 L 52 14.6 L 48 14.6 L 48.4 10.3 L 44.2 10.6 L 44.2 7.1 L 48.4 7.4 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.95"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// 2. QUEEN — Graceful Hourglass Spiral & Sculpted Curved 5-Point Staunton Coronet
export const SpiralQueen = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  const queenPearls = [
    { cx: 35.4, cy: 17.5, r: 1.75 },
    { cx: 42.6, cy: 13.9, r: 1.9 },
    { cx: 50.0, cy: 11.9, r: 2.2 },
    { cx: 57.4, cy: 13.9, r: 1.9 },
    { cx: 64.6, cy: 17.5, r: 1.75 },
  ];

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={20} />

      {/* 3D Inner Cut Thickness hugging left edge of cutout */}
      <path
        d="M 54 37.5 C 44.2 48.5, 41.2 61.5, 44 76 C 46 64.5, 49.2 51.5, 55.2 39.8 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Graceful Hourglass Body with Open Spiral Cutout */}
      <path
        fillRule="evenodd"
        d="M 43 32.5 L 57 32.5 C 55.5 46, 61 64.5, 67.5 81.5 L 32.5 81.5 C 39 64.5, 44.5 46, 43 32.5 Z
           M 54 37.5 C 57.5 49, 54 62.5, 44 76 C 40.8 63, 44 48.5, 54 37.5 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Cutout Bevel Highlight */}
      <path
        d="M 54 37.5 C 57.5 49, 54 62.5, 44 76"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Recessed Royal Inner Dome Depth behind Tiara Spires */}
      <path
        d="M 40.5 26 C 41.5 18.8, 45.6 15.8, 50 15.8 C 54.4 15.8, 58.5 18.8, 59.5 26 Z"
        fill={`url(#${palette.gradInnerWallId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.7"
      />

      {/* Delicate Double Chalice Neck Collar */}
      <ellipse
        cx="50"
        cy="32.2"
        rx="8.6"
        ry="1.9"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />
      <ellipse
        cx="50"
        cy="29.8"
        rx="9.5"
        ry="1.7"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />

      {/* Sculpted Curved 5-Point Staunton Coronet */}
      <path
        d="M 40.8 28.8
           Q 37.8 24, 35.8 18.5
           Q 39 21.8, 40.6 23.2
           Q 41.6 19.2, 42.8 15
           Q 45.2 19.2, 47 22.2
           Q 48.6 18, 50 13.4
           Q 51.4 18, 53 22.2
           Q 54.8 19.2, 57.2 15
           Q 58.4 19.2, 59.4 23.2
           Q 61 21.8, 64.2 18.5
           Q 62.2 24, 59.2 28.8 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Crown Band Rim & Center Crest */}
      <path
        d="M 41.8 27 Q 50 28.5 58.2 27"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="0.85"
        opacity="0.65"
      />
      <circle
        cx="50"
        cy="24.9"
        r="1.15"
        fill={palette.innerRim}
        stroke={palette.rimStroke}
        strokeWidth="0.45"
        opacity="0.85"
      />

      {/* 5 Delicate Pearl Finials */}
      {queenPearls.map((pearl, idx) => (
        <circle
          key={idx}
          cx={pearl.cx}
          cy={pearl.cy}
          r={pearl.r}
          fill={`url(#${palette.gradCrownId})`}
          stroke={palette.rimStroke}
          strokeWidth="0.8"
        />
      ))}
      <circle cx="49.4" cy="11.2" r="0.65" fill={palette.specular} opacity="0.6" />
    </svg>
  );
};

// 3. ROOK — Turret Cylinder with Crisp Battlements & Open Diagonal Slot
export const SpiralRook = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={19.5} />

      {/* 3D Inner Thickness Wall along left-upper edge */}
      <path
        d="M 56 37.5 C 45 49.5, 40.5 62, 43 76 C 45.5 64, 50 51, 57.5 40 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Tower Body with Open Diagonal Cutout */}
      <path
        fillRule="evenodd"
        d="M 37.5 33 L 62.5 33 C 62 50, 63 66, 66.5 81.5 L 33.5 81.5 C 37 66, 38 50, 37.5 33 Z
           M 56.5 37.5 C 59.5 49.5, 54 63.5, 43 76 C 39.5 63.5, 44.5 49.5, 56.5 37.5 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Bevel Highlight */}
      <path
        d="M 56.5 37.5 C 59.5 49.5, 54 63.5, 43 76"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.6"
      />

      {/* Neck Groove */}
      <rect
        x="36"
        y="31.2"
        width="28"
        height="2.2"
        rx="1"
        fill={`url(#${palette.gradInnerWallId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.6"
      />

      {/* Crenel Battlements */}
      <path
        d="M 35.5 31.2 L 35.5 20.5 L 41.5 20.5 L 41.5 24.8 L 47 24.8 L 47 20.5 L 53 20.5 L 53 24.8 L 58.5 24.8 L 58.5 20.5 L 64.5 20.5 L 64.5 31.2 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// 4. BISHOP — Sculpted Gothic Staunton Mitre with Carved Cleft, Stepped Collar & Open Spiral Waist
export const SpiralBishop = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={19} />

      {/* 3D Inner Wall Depth hugging left-upper cutout edge */}
      <path
        d="M 54.4 40.8 C 45.2 51.6, 41.2 63.8, 43.6 76.5 C 45.6 65, 49.4 52.2, 55.8 42.8 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Slender Architectural Stem with Open Spiral Cutout */}
      <path
        fillRule="evenodd"
        d="M 43 36.4 L 57 36.4 C 54.8 50.2, 60.2 66.2, 65.6 81.5 L 34.4 81.5 C 39.8 66.2, 45.2 50.2, 43 36.4 Z
           M 54.6 40.8 C 57.4 51.8, 53.6 64.2, 43.6 76.5 C 40.4 64.2, 44.2 51.6, 54.6 40.8 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Spiral Cutout Specular Bevel */}
      <path
        d="M 54.6 40.8 C 57.4 51.8, 53.6 64.2, 43.6 76.5"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.68"
      />

      {/* Refined Stepped Double Collar */}
      <ellipse
        cx="50"
        cy="35.8"
        rx="8.2"
        ry="1.6"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />
      <ellipse
        cx="50"
        cy="33.5"
        rx="10.2"
        ry="1.85"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.85"
      />

      {/* Recessed 3D Inner Shadow inside Carved Mitre Cleft */}
      <path
        d="M 57.8 20.8 L 49.4 27.1 L 50.6 28.4 L 58.6 22.8 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Pointed Sculpted Staunton Mitre with True Carved Diagonal Cleft */}
      <path
        d="M 41.8 33.2
           C 38.2 26.6, 41.6 18.6, 50 14.8
           C 54.1 16.6, 56.8 18.8, 57.9 21.0
           L 49.7 26.8
           C 49.0 27.3, 49.6 28.5, 50.6 28.1
           L 58.7 23.0
           C 59.5 26.6, 59.2 30.2, 58.2 33.2
           Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Crisp Studio Highlights on Mitre Cheek, Cleft Rim & Collar Band */}
      <path
        d="M 44.0 29.2 C 42.2 24.4, 44.4 19.2, 48.8 16.4"
        fill="none"
        stroke={palette.specular}
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.4"
      />
      <path
        d="M 50.8 28.0 L 58.5 23.1"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="0.75"
        strokeLinecap="round"
        opacity="0.75"
      />
      <path
        d="M 42.8 31.6 Q 50 33.0 57.2 31.6"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="0.75"
        opacity="0.55"
      />

      {/* Finial Orb & Specular Crown Dot */}
      <circle
        cx="50"
        cy="12.3"
        r="2.55"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.85"
      />
      <circle cx="49.2" cy="11.5" r="0.7" fill={palette.specular} opacity="0.55" />
    </svg>
  );
};

// 5. KNIGHT — Chiseled Geometric Horse Head & Sweeping Open Spiral Neck
export const SpiralKnight = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={19.5} />

      {/* 3D Inner Wall along front-left edge of neck cutout */}
      <path
        d="M 55 34 C 46 47, 41.5 61.5, 43.5 76.5 C 46 64, 50 49, 57 36.5 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Sculpted Equine Profile with Open Transparent Spiral Cutout */}
      <path
        fillRule="evenodd"
        d="M 33.5 81.5 C 35.5 66, 40 53, 44 43 L 34 43.5 L 28.5 38.5 L 40.5 25 L 49 20.5 L 51.5 14.5 L 56.5 19 C 63.5 25.5, 65.5 39, 64.5 57 C 64 68, 65.5 75, 67 81.5 Z
           M 55.5 34 C 59.5 47, 55.5 62.5, 43.5 76.5 C 40.5 62, 45 46.5, 55.5 34 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Cutout Rim & Mane Highlights */}
      <path
        d="M 55.5 34 C 59.5 47, 55.5 62.5, 43.5 76.5"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />
      <path
        d="M 56.5 22 C 61.5 28.5, 62.5 41, 61.5 56"
        fill="none"
        stroke={palette.specular}
        strokeWidth="0.85"
        opacity="0.35"
      />
      <path
        d="M 33.5 43 L 43 41.5"
        stroke={palette.cleftColor}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
};

// 6. PAWN — Compact Poised Sphere on Cup Collar & Open Spiral Pedestal
export const SpiralPawn = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={17.5} />

      {/* 3D Inner Wall Depth */}
      <path
        d="M 53.5 43.5 C 45 53, 42 64, 44 76 C 46 65.5, 49.5 54, 55 45.5 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Tapered Waist with Transparent Spiral Cutout */}
      <path
        fillRule="evenodd"
        d="M 42.5 39.5 L 57.5 39.5 C 55.5 52, 59.5 67, 64 81.5 L 36 81.5 C 40.5 67, 44.5 52, 42.5 39.5 Z
           M 54 43.5 C 56.5 54, 53 65.5, 44 76 C 41.5 64.5, 44.5 53, 54 43.5 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Inner Helix Bevel */}
      <path
        d="M 54 43.5 C 56.5 54, 53 65.5, 44 76"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Cup Collar */}
      <path
        d="M 41 35.2 L 59 35.2 C 58 37.8, 56 39.5, 53 40 L 47 40 C 44 39.5, 42 37.8, 41 35.2 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />

      {/* Spherical Head */}
      <circle
        cx="50"
        cy="27.2"
        r="7.8"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
      />
      <circle cx="47.5" cy="24.5" r="2" fill={palette.specular} opacity="0.4" />
    </svg>
  );
};

/**
 * Custom Piece Render Object for react-chessboard
 */
export const customSpiralPieces: PieceRenderObject = {
  wP: (props) => <SpiralPawn color="w" svgStyle={props?.svgStyle} />,
  wN: (props) => <SpiralKnight color="w" svgStyle={props?.svgStyle} />,
  wB: (props) => <SpiralBishop color="w" svgStyle={props?.svgStyle} />,
  wR: (props) => <SpiralRook color="w" svgStyle={props?.svgStyle} />,
  wQ: (props) => <SpiralQueen color="w" svgStyle={props?.svgStyle} />,
  wK: (props) => <SpiralKing color="w" svgStyle={props?.svgStyle} />,
  bP: (props) => <SpiralPawn color="b" svgStyle={props?.svgStyle} />,
  bN: (props) => <SpiralKnight color="b" svgStyle={props?.svgStyle} />,
  bB: (props) => <SpiralBishop color="b" svgStyle={props?.svgStyle} />,
  bR: (props) => <SpiralRook color="b" svgStyle={props?.svgStyle} />,
  bQ: (props) => <SpiralQueen color="b" svgStyle={props?.svgStyle} />,
  bK: (props) => <SpiralKing color="b" svgStyle={props?.svgStyle} />,
};
