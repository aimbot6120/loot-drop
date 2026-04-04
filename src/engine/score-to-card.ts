/**
 * Score-to-Card Mapper — RULING_SPEC §7
 * Maps composite score (0-100) → card index (1-20) + rarity tier.
 */

import type { RarityTier } from '../types/cards.js';
import { clamp } from './score-metric.js';

export interface CardMapping {
  index: number;        // 1-20
  tier: RarityTier;
  tierProgress: number; // 0.0-1.0 (progress within tier toward next)
  starRating: number;   // 1-5
  position: number;     // position within tier
  total: number;        // total cards in tier
}

const TIER_RANGES: { tier: RarityTier; min: number; max: number; indexStart: number; indexEnd: number }[] = [
  { tier: 'common',    min: 0,  max: 40,  indexStart: 1,  indexEnd: 8 },
  { tier: 'rare',      min: 40, max: 65,  indexStart: 9,  indexEnd: 14 },
  { tier: 'epic',      min: 65, max: 85,  indexStart: 15, indexEnd: 18 },
  { tier: 'legendary', min: 85, max: 100, indexStart: 19, indexEnd: 20 },
];

export function mapScoreToCard(score: number): CardMapping {
  const s = clamp(score, 0, 100);

  const range = TIER_RANGES.find(r => s <= r.max) ?? TIER_RANGES[TIER_RANGES.length - 1];

  const tierProgress = range.max > range.min
    ? (s - range.min) / (range.max - range.min)
    : 1;

  const indexRange = range.indexEnd - range.indexStart;
  const index = clamp(
    range.indexStart + Math.round(tierProgress * indexRange),
    range.indexStart,
    range.indexEnd,
  );

  const position = index - range.indexStart + 1;
  const total = range.indexEnd - range.indexStart + 1;

  return {
    index,
    tier: range.tier,
    tierProgress,
    starRating: starRating(index),
    position,
    total,
  };
}

function starRating(index: number): number {
  if (index <= 4) return 1;
  if (index <= 8) return 2;
  if (index <= 12) return 3;
  if (index <= 16) return 4;
  return 5;
}
