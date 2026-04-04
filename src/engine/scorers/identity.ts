/**
 * Identity Card Scorer — RULING_SPEC §6.2
 * Scores the user's overall persona/identity based on consistency, diversity, and volume.
 */

import type { UserProfile } from '../../types/profile.js';
import { PERCENTILE_BANDS } from '../../constants/index.js';
import { scoreMetric, clamp, standardDeviation, countNonZero, countAboveThreshold } from '../score-metric.js';

export interface ScoreResult {
  composite: number;
  components: { name: string; rawScore: number; weight: number }[];
}

function scoreToolDiversity(profile: UserProfile): number {
  const toolCount = profile.toolCallsByName.size;
  const mcpCount = profile.mcpServerCount;
  const combined = toolCount * 0.4 + mcpCount * 0.6;
  return scoreMetric(combined, PERCENTILE_BANDS.toolTypeCount);
}

function scoreSessionDiversity(profile: UserProfile): number {
  const allDurations: number[] = []; // We approximate from available stats
  // Use stddev-like measure: range / mean as proxy
  const durationRange = profile.longestSessionDuration - profile.shortestSessionDuration;
  const durationStdDev = profile.avgSessionDuration > 0 ? durationRange / 3 : 0; // rough estimate
  const hourSpread = countNonZero(profile.hourDistribution);
  const classSpread = countAboveThreshold(profile.classDistribution, 10);

  return (
    scoreMetric(durationStdDev, PERCENTILE_BANDS.durationStdDev) * 0.3 +
    scoreMetric(hourSpread, PERCENTILE_BANDS.hourSpread) * 0.4 +
    scoreMetric(classSpread, PERCENTILE_BANDS.classSpread) * 0.3
  );
}

export function scoreIdentity(profile: UserProfile): ScoreResult {
  const streakScore = scoreMetric(profile.longestStreak, PERCENTILE_BANDS.longestStreak);
  const activeDaysScore = scoreMetric(profile.activeDays, PERCENTILE_BANDS.activeDays);
  const toolDiversityScore = scoreToolDiversity(profile);
  const sessionDiversityScore = scoreSessionDiversity(profile);
  const modelVarietyScore = scoreMetric(profile.modelCount, PERCENTILE_BANDS.modelCount);
  const volumeScore = scoreMetric(profile.totalSessions, PERCENTILE_BANDS.totalSessions);

  const composite = clamp(
    streakScore * 0.25 +
    activeDaysScore * 0.20 +
    toolDiversityScore * 0.15 +
    sessionDiversityScore * 0.15 +
    modelVarietyScore * 0.10 +
    volumeScore * 0.15,
    0, 100,
  );

  return {
    composite,
    components: [
      { name: 'Streak', rawScore: streakScore, weight: 0.25 },
      { name: 'Active Days', rawScore: activeDaysScore, weight: 0.20 },
      { name: 'Tool Diversity', rawScore: toolDiversityScore, weight: 0.15 },
      { name: 'Session Diversity', rawScore: sessionDiversityScore, weight: 0.15 },
      { name: 'Model Variety', rawScore: modelVarietyScore, weight: 0.10 },
      { name: 'Volume', rawScore: volumeScore, weight: 0.15 },
    ],
  };
}
