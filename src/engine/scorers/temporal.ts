/**
 * Temporal Card Scorer — RULING_SPEC §6.6
 * Scores time pattern distinctiveness, consistency, and habits.
 */

import type { UserProfile } from '../../types/profile.js';
import { PERCENTILE_BANDS } from '../../constants/index.js';
import { scoreMetric, clamp, coefficientOfVariation, standardDeviation } from '../score-metric.js';
import type { ScoreResult } from './identity.js';

export function scoreTemporal(profile: UserProfile): ScoreResult {
  // Pattern sharpness: how distinct/concentrated is the time pattern?
  const hourSharpness = coefficientOfVariation(profile.hourDistribution);
  const daySharpness = coefficientOfVariation(profile.weekdayDistribution);
  const patternScore = scoreMetric(
    (hourSharpness + daySharpness) / 2,
    PERCENTILE_BANDS.patternSharpness,
  );

  const streakScore = scoreMetric(profile.longestStreak, PERCENTILE_BANDS.longestStreak);
  const activeDaysScore = scoreMetric(profile.activeDays, PERCENTILE_BANDS.activeDays);
  const lateNightScore = scoreMetric(profile.lateNightSessions, PERCENTILE_BANDS.lateNightSessions);

  // Weekend/weekday extremity: how polarized?
  // 28.57% = 2/7 = "normal" weekend percentage
  const weekendExtremity = Math.abs(profile.weekendPercent - 28.57);
  const extremityScore = scoreMetric(weekendExtremity, PERCENTILE_BANDS.weekendExtremity);

  // Consistency: sessions at similar times daily = lower std of peak hours
  // Use peakHourPercent as proxy — higher = more consistent
  const consistencyScore = clamp(profile.peakHourPercent, 0, 100);

  const composite = clamp(
    patternScore * 0.25 +
    streakScore * 0.20 +
    activeDaysScore * 0.20 +
    lateNightScore * 0.15 +
    extremityScore * 0.10 +
    consistencyScore * 0.10,
    0, 100,
  );

  return {
    composite,
    components: [
      { name: 'Pattern Sharpness', rawScore: patternScore, weight: 0.25 },
      { name: 'Streak Length', rawScore: streakScore, weight: 0.20 },
      { name: 'Active Days', rawScore: activeDaysScore, weight: 0.20 },
      { name: 'Late Night Count', rawScore: lateNightScore, weight: 0.15 },
      { name: 'Weekend Extremity', rawScore: extremityScore, weight: 0.10 },
      { name: 'Consistency', rawScore: consistencyScore, weight: 0.10 },
    ],
  };
}
