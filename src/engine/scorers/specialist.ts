/**
 * Specialist Card Scorer — RULING_SPEC §6.3
 * Scores how clearly the user specializes in a particular usage pattern.
 */

import type { UserProfile } from '../../types/profile.js';
import { PERCENTILE_BANDS } from '../../constants/index.js';
import { scoreMetric, clamp } from '../score-metric.js';
import type { ScoreResult } from './identity.js';

export function scoreSpecialist(profile: UserProfile): ScoreResult {
  // Dominant class clarity: gap between #1 and #2 class percentages
  const sortedClasses = [...profile.classDistribution].sort((a, b) => b - a);
  const clarityScore = scoreMetric(
    sortedClasses[0] - (sortedClasses[1] ?? 0),
    PERCENTILE_BANDS.classDominanceGap,
  );

  const toolDiversityScore = scoreMetric(
    profile.toolCallsByName.size,
    PERCENTILE_BANDS.toolTypeCount,
  );

  const mcpScore = scoreMetric(profile.mcpServerCount, PERCENTILE_BANDS.mcpServerCount);

  // Consistency: ratio of primary class sessions to total
  const primaryClassSessions = profile.sessionClassifications.get(profile.primaryClass) ?? 0;
  const consistencyRatio = profile.totalSessions > 0 ? primaryClassSessions / profile.totalSessions : 0;
  const consistencyScore = scoreMetric(consistencyRatio, PERCENTILE_BANDS.consistencyRatio);

  const volumeScore = scoreMetric(profile.totalSessions, PERCENTILE_BANDS.totalSessions);

  const composite = clamp(
    clarityScore * 0.30 +
    toolDiversityScore * 0.20 +
    mcpScore * 0.20 +
    consistencyScore * 0.15 +
    volumeScore * 0.15,
    0, 100,
  );

  return {
    composite,
    components: [
      { name: 'Class Clarity', rawScore: clarityScore, weight: 0.30 },
      { name: 'Tool Diversity', rawScore: toolDiversityScore, weight: 0.20 },
      { name: 'MCPs', rawScore: mcpScore, weight: 0.20 },
      { name: 'Consistency', rawScore: consistencyScore, weight: 0.15 },
      { name: 'Volume', rawScore: volumeScore, weight: 0.15 },
    ],
  };
}
