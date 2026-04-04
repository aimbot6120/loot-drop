/**
 * Power Card Scorer — RULING_SPEC §6.4
 * Scores raw scale, efficiency, model mastery, and composite strength.
 */

import type { UserProfile } from '../../types/profile.js';
import { PERCENTILE_BANDS } from '../../constants/index.js';
import { scoreMetric, clamp } from '../score-metric.js';
import type { ScoreResult } from './identity.js';

function computeModelMastery(profile: UserProfile): number {
  let result: number;
  if (profile.modelCount === 1) result = 20;
  else if (profile.modelCount === 2) result = 40;
  else if (profile.modelCount === 3) result = 60;
  else if (profile.modelCount === 4) result = 80;
  else result = 90;

  // Penalize if dominant model is overwhelming (not actually choosing)
  if (profile.dominantModelPercent > 95) result *= 0.7;
  else if (profile.dominantModelPercent > 85) result *= 0.85;

  return result;
}

export function scorePower(profile: UserProfile): ScoreResult {
  const tokenScore = scoreMetric(profile.totalTokens, PERCENTILE_BANDS.totalTokens);
  const costScore = scoreMetric(profile.estimatedTotalCost, PERCENTILE_BANDS.estimatedCost);
  const cacheScore = scoreMetric(profile.cacheHitRate, PERCENTILE_BANDS.cacheHitRate);
  const masteryScore = computeModelMastery(profile);
  const ratioScore = scoreMetric(profile.outputInputRatio, PERCENTILE_BANDS.outputInputRatio);
  const editScore = scoreMetric(
    profile.totalFilesEdited + profile.totalFilesCreated,
    PERCENTILE_BANDS.filesEdited,
  );

  const composite = clamp(
    tokenScore * 0.25 +
    costScore * 0.20 +
    cacheScore * 0.15 +
    masteryScore * 0.15 +
    ratioScore * 0.10 +
    editScore * 0.15,
    0, 100,
  );

  return {
    composite,
    components: [
      { name: 'Total Tokens', rawScore: tokenScore, weight: 0.25 },
      { name: 'Estimated Cost', rawScore: costScore, weight: 0.20 },
      { name: 'Cache Efficiency', rawScore: cacheScore, weight: 0.15 },
      { name: 'Model Mastery', rawScore: masteryScore, weight: 0.15 },
      { name: 'Output Ratio', rawScore: ratioScore, weight: 0.10 },
      { name: 'Edit Volume', rawScore: editScore, weight: 0.15 },
    ],
  };
}
