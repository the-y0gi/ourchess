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
          <stop offset="0%" stopColor="#16161b" />
          <stop offset="26%" stopColor="#464652" />
          <stop offset="56%" stopColor="#1e1e24" />
          <stop offset="88%" stopColor="#0b0b0e" />
          <stop offset="100%" stopColor="#2e2e37" />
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
          <stop offset="0%" stopColor="#050507" />
          <stop offset="100%" stopColor="#272730" />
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
          <stop offset="0%" stopColor="#4a4a56" />
          <stop offset="48%" stopColor="#1e1e24" />
          <stop offset="100%" stopColor="#09090b" />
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
    rimStroke: isWhite ? '#94a3b8' : '#32323a',
    innerRim: isWhite ? '#ffffff' : '#63636e',
    specular: isWhite ? '#ffffff' : '#71717a',
    cleftColor: isWhite ? '#475569' : '#09090b',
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

// 1. KING — Tallest Sculpted Tower, Open Spiral Window + Lower Flute Groove
export const SpiralKing = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={22} />

      {/* Inner 3D Thickness Wall hugging ONLY the upper-left inner edge (keeps air gap open!) */}
      <path
        d="M 55.5 32.5 C 44.5 45.5, 40.5 60.5, 43.5 76 C 45.5 64, 49.5 49, 57 35 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Main Sculpted Spiral Body with TRUE Transparent Open Window */}
      <path
        fillRule="evenodd"
        d="M 39.5 27.5 L 60.5 27.5 C 56 44, 62 65, 69 81.5 L 31 81.5 C 38 65, 44 44, 39.5 27.5 Z
           M 56 32.5 C 60 45.5, 55.5 62, 43.5 76.5 C 39.5 62.5, 44 45.5, 56 32.5 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Crisp Specular Bevel along Spiral Carving */}
      <path
        d="M 56 32.5 C 60 45.5, 55.5 62, 43.5 76.5"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Secondary Helical Flute Groove on Lower Skirt */}
      <path
        d="M 35 79.5 C 45 73, 55 64, 63 52"
        fill="none"
        stroke={palette.cleftColor}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.75"
      />

      {/* Stepped Double Neck Collar */}
      <ellipse
        cx="50"
        cy="27.2"
        rx="11.2"
        ry="2.2"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />
      <ellipse
        cx="50"
        cy="24.5"
        rx="9.5"
        ry="1.8"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />

      {/* Flared Royal Crown Cup */}
      <path
        d="M 41.5 24 L 38 14 Q 44 17 50 13 Q 56 17 62 14 L 58.5 24 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Spire / Cross Finial */}
      <circle
        cx="50"
        cy="10.8"
        r="2.5"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />
      <path
        d="M 50 5 L 50 9.5 M 47.5 7 L 52.5 7"
        stroke={palette.innerRim}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
};

// 2. QUEEN — Slender Architectural Spiral & Delicate Coronet
export const SpiralQueen = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={20.5} />

      {/* 3D Inner Cut Thickness hugging left edge of cutout */}
      <path
        d="M 54.5 34.5 C 44.5 47, 41 61, 43.5 76 C 45.5 64, 49 50, 56 37 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Main Body with Open Spiral Cutout */}
      <path
        fillRule="evenodd"
        d="M 40.5 29.5 L 59.5 29.5 C 55.5 45, 61 65, 67.5 81.5 L 32.5 81.5 C 39 65, 44.5 45, 40.5 29.5 Z
           M 55 34.5 C 58.5 47, 54.5 62, 43.5 76 C 40 62.5, 44 47, 55 34.5 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Cutout Bevel Highlight */}
      <path
        d="M 55 34.5 C 58.5 47, 54.5 62, 43.5 76"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Neck Collar */}
      <ellipse
        cx="50"
        cy="29.2"
        rx="10"
        ry="2.1"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />

      {/* Coronet Crown */}
      <path
        d="M 42 28 L 39 17 L 44.5 20.8 L 50 15 L 55.5 20.8 L 61 17 L 58 28 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Crown Pearl Tip */}
      <circle
        cx="50"
        cy="12"
        r="2.4"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />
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

// 4. BISHOP — Tall Mitre with Diagonal Cleft & Open Spiral Waist
export const SpiralBishop = ({ color, svgStyle }: PieceProps) => {
  const { palette, isWhite } = usePiecePalette(color);

  return (
    <svg viewBox="0 0 100 100" style={svgStyle} className="select-none">
      <PieceDefs palette={palette} isWhite={isWhite} />

      <PieceBase palette={palette} width={19} />

      {/* 3D Inner Wall Depth */}
      <path
        d="M 54.5 40.5 C 45 51.5, 41 63.5, 43.5 76.5 C 45.5 65, 49.5 52, 56 42.5 Z"
        fill={`url(#${palette.gradInnerWallId})`}
      />

      {/* Slender Body with Open Spiral Cutout */}
      <path
        fillRule="evenodd"
        d="M 41.5 36 L 58.5 36 C 55.5 50, 60.5 66, 66 81.5 L 34 81.5 C 39.5 66, 44.5 50, 41.5 36 Z
           M 55 40.5 C 58 51.5, 54 64, 43.5 76.5 C 40 64, 44 51.5, 55 40.5 Z"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Bevel Highlight */}
      <path
        d="M 55 40.5 C 58 51.5, 54 64, 43.5 76.5"
        fill="none"
        stroke={palette.innerRim}
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Collar Ring */}
      <ellipse
        cx="50"
        cy="35.8"
        rx="9.5"
        ry="2"
        fill={`url(#${palette.gradFrontId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />

      {/* Mitre Head */}
      <path
        d="M 42 34.8 C 38.5 27, 42.5 18.2, 50 15.2 C 57.5 18.2, 61.5 27, 58 34.8 Z"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.9"
      />

      {/* Mitre Cleft */}
      <path
        d="M 49.5 21.2 L 56.5 27.2"
        stroke={palette.cleftColor}
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Pearl Finial */}
      <circle
        cx="50"
        cy="12.5"
        r="2.9"
        fill={`url(#${palette.gradCrownId})`}
        stroke={palette.rimStroke}
        strokeWidth="0.8"
      />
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
