'use client';

import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Check,
  Gem,
  OctagonAlert,
  Star,
  ThumbsUp,
  X,
  Zap,
} from 'lucide-react';
import type { MoveClassification } from '@/lib/analysis/types';

interface ClassificationIconProps {
  classification: MoveClassification;
  className?: string;
  strokeWidth?: number;
}

/** Crisp Lucide icon mapping for every Stockfish move classification badge. */
export function ClassificationIcon({
  classification,
  className = 'w-3 h-3',
  strokeWidth = 2.6,
}: ClassificationIconProps) {
  switch (classification) {
    case 'brilliant':
      return <Gem className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'great':
      return <Zap className={className} strokeWidth={strokeWidth} fill="currentColor" aria-hidden="true" />;
    case 'best':
      return <Star className={className} strokeWidth={strokeWidth} fill="currentColor" aria-hidden="true" />;
    case 'excellent':
      return <Check className={className} strokeWidth={Math.max(strokeWidth, 3)} aria-hidden="true" />;
    case 'good':
      return <ThumbsUp className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'book':
      return <BookOpen className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'inaccuracy':
      return <AlertCircle className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'mistake':
      return <AlertTriangle className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'miss':
      return <X className={className} strokeWidth={Math.max(strokeWidth, 3)} aria-hidden="true" />;
    case 'blunder':
      return <OctagonAlert className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    default:
      return <Check className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
}
