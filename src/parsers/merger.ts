/**
 * Session Merger — RULING_SPEC §2-3
 * Normalizes RawSession → NormalizedSession, computes source weights,
 * merges sessions from all tools into a single weighted array.
 */

import type { RawSession } from '../types/session.js';
import type { NormalizedSession } from '../types/profile.js';

/**
 * Normalize a RawSession by computing its completeness score.
 * Completeness = number of populated fields / 15 total scorable fields.
 */
export function normalizeSession(raw: RawSession): NormalizedSession {
  let fieldsPresent = 0;
  const fieldsPossible = 15;

  if (raw.inputTokens > 0) fieldsPresent++;
  if (raw.outputTokens > 0) fieldsPresent++;
  if (raw.cacheReadTokens > 0) fieldsPresent++;
  if (raw.modelsUsed.length > 0) fieldsPresent++;
  if (raw.toolCalls.length > 0) fieldsPresent++;
  if (raw.filesCreated.length > 0) fieldsPresent++;
  if (raw.filesEdited.length > 0) fieldsPresent++;
  if (raw.keywords.length > 0) fieldsPresent++;
  if (raw.durationMinutes > 0) fieldsPresent++;
  if (raw.userMessageTokens > 0) fieldsPresent++;
  if (raw.assistantOutputTokens > 0) fieldsPresent++;
  if (raw.mcpServersUsed.length > 0) fieldsPresent++;
  if (raw.messageCount > 0) fieldsPresent++;
  // errorSignals and testFileCount are always considered present
  fieldsPresent += 2;

  return {
    source: raw.source,
    startedAt: raw.startedAt,
    endedAt: raw.endedAt,
    durationMinutes: raw.durationMinutes,
    messageCount: raw.messageCount,
    userMessageCount: raw.userMessageCount,
    assistantMessageCount: raw.assistantMessageCount,
    userMessageTokens: raw.userMessageTokens,
    assistantOutputTokens: raw.assistantOutputTokens,
    inputTokens: raw.inputTokens,
    outputTokens: raw.outputTokens,
    cacheReadTokens: raw.cacheReadTokens,
    cacheWriteTokens: raw.cacheWriteTokens,
    modelsUsed: raw.modelsUsed,
    toolCalls: raw.toolCalls,
    filesCreated: raw.filesCreated,
    filesEdited: raw.filesEdited,
    filesRead: raw.filesRead,
    keywords: raw.keywords,
    errorSignals: raw.errorSignals,
    testFileCount: raw.testFileCount,
    cwd: raw.cwd,
    mcpServersUsed: raw.mcpServersUsed,
    subAgentSpawned: raw.subAgentSpawned,
    completeness: fieldsPresent / fieldsPossible,
    sourceWeight: 0, // assigned in computeSourceWeights
  };
}

/**
 * Compute proportional source weights based on data richness.
 * Each source's weight = avg_completeness × session_count, then normalized to sum=1.0.
 */
export function computeSourceWeights(sessions: NormalizedSession[]): Map<string, number> {
  const sourceStats = new Map<string, { totalCompleteness: number; count: number }>();

  for (const s of sessions) {
    const stats = sourceStats.get(s.source) ?? { totalCompleteness: 0, count: 0 };
    stats.totalCompleteness += s.completeness;
    stats.count++;
    sourceStats.set(s.source, stats);
  }

  const rawWeights = new Map<string, number>();
  let totalWeight = 0;

  for (const [source, stats] of sourceStats) {
    const avgCompleteness = stats.totalCompleteness / stats.count;
    const weight = avgCompleteness * stats.count;
    rawWeights.set(source, weight);
    totalWeight += weight;
  }

  const normalized = new Map<string, number>();
  if (totalWeight === 0) {
    // All sessions have zero completeness — assign equal weights
    for (const source of rawWeights.keys()) {
      normalized.set(source, 1 / rawWeights.size);
    }
  } else {
    for (const [source, weight] of rawWeights) {
      normalized.set(source, weight / totalWeight);
    }
  }

  return normalized;
}

/**
 * Merge sessions from all parsers into a single weighted array.
 */
export function mergeSessions(
  claudeCode: RawSession[],
  openCode: RawSession[],
  codex: RawSession[],
): NormalizedSession[] {
  const all: NormalizedSession[] = [
    ...claudeCode.map(normalizeSession),
    ...openCode.map(normalizeSession),
    ...codex.map(normalizeSession),
  ];

  if (all.length === 0) return all;

  const weights = computeSourceWeights(all);
  for (const session of all) {
    session.sourceWeight = weights.get(session.source) ?? 0;
  }

  return all;
}
