/**
 * Legends Card Scorer — RULING_SPEC §6.5
 * Scores war stories, milestones, rare feats, and career arc.
 */

import type { UserProfile } from '../../types/profile.js';
import type { NormalizedSession } from '../../types/profile.js';
import { PERCENTILE_BANDS } from '../../constants/index.js';
import { scoreMetric, clamp } from '../score-metric.js';
import type { ScoreResult } from './identity.js';

function countMilestones(profile: UserProfile): number {
  let count = 0;
  if (profile.totalSessions > 0) count++;
  if (profile.mcpServerCount > 0) count++;
  if (profile.lateNightSessions > 0) count++;
  if (profile.longestStreak > 7) count++;
  if (profile.longestStreak > 30) count++;
  if (profile.totalTokens > 1_000_000) count++;
  if (profile.totalTokens > 10_000_000) count++;
  if (profile.totalTokens > 100_000_000) count++;
  if (profile.estimatedTotalCost > 10) count++;
  if (profile.estimatedTotalCost > 100) count++;
  if (profile.sourceCount > 1) count++;
  if (profile.activeDays > 30) count++;
  if (profile.activeDays > 100) count++;
  return count; // max ~13
}

export function scoreLegends(profile: UserProfile, sessions: NormalizedSession[]): ScoreResult {
  const marathonScore = scoreMetric(profile.longestSessionDuration, PERCENTILE_BANDS.longestSessionMin);

  const bestOutputScore = scoreMetric(profile.maxSessionTokens, PERCENTILE_BANDS.maxSessionTokens);

  // Legendary sessions: sessions in top 1% by token count
  const sessionTokens = sessions.map(s => s.inputTokens + s.outputTokens).sort((a, b) => b - a);
  const threshold99 = sessionTokens.length > 0
    ? sessionTokens[Math.floor(sessionTokens.length * 0.01)] ?? 0
    : 0;
  const legendaryCount = sessionTokens.filter(t => t > threshold99 && threshold99 > 0).length;
  const legendaryScore = scoreMetric(legendaryCount, PERCENTILE_BANDS.legendarySessionCount);

  // Growth trajectory
  let growthRatio: number;
  if (profile.monthlySessionCounts[0] > 0) {
    growthRatio = profile.monthlySessionCounts[5] / profile.monthlySessionCounts[0];
  } else {
    growthRatio = profile.monthlySessionCounts[5] > 0 ? 10 : 1;
  }
  const growthScore = scoreMetric(growthRatio, PERCENTILE_BANDS.growthRatio);

  const milestones = countMilestones(profile);
  const milestoneScore = scoreMetric(milestones, PERCENTILE_BANDS.milestoneCount);

  const composite = clamp(
    marathonScore * 0.25 +
    bestOutputScore * 0.20 +
    legendaryScore * 0.20 +
    growthScore * 0.15 +
    milestoneScore * 0.20,
    0, 100,
  );

  return {
    composite,
    components: [
      { name: 'Marathon Duration', rawScore: marathonScore, weight: 0.25 },
      { name: 'Best Session Output', rawScore: bestOutputScore, weight: 0.20 },
      { name: 'Legendary Sessions', rawScore: legendaryScore, weight: 0.20 },
      { name: 'Growth Trajectory', rawScore: growthScore, weight: 0.15 },
      { name: 'Milestone Diversity', rawScore: milestoneScore, weight: 0.20 },
    ],
  };
}
