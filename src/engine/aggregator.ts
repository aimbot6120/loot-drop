/**
 * Profile Aggregator — RULING_SPEC §4-5
 * Builds UserProfile (150+ derived metrics) from merged sessions.
 */

import type { NormalizedSession } from '../types/profile.js';
import type { UserProfile } from '../types/profile.js';
import type { ClaudeCodeSecondary } from '../parsers/claude-code.js';
import { PRICING_TABLE } from '../constants/index.js';
import { CLASS_ORDER } from '../types/engine.js';
import { weekdayName } from '../utils/formatting.js';

// ─── Specialist classification ──────────────────────────────────────────────

type SpecClass = 'architect' | 'debugger' | 'strategist' | 'janitor' | 'tester';

function getToolCount(session: NormalizedSession, toolName: string): number {
  return session.toolCalls.find(t => t.toolName === toolName)?.count ?? 0;
}

function classifySession(session: NormalizedSession): SpecClass {
  const editCalls = getToolCount(session, 'Edit');
  const writeCalls = getToolCount(session, 'Write');
  const bashCalls = getToolCount(session, 'Bash');
  const totalTools = session.toolCalls.reduce((sum, t) => sum + t.count, 0);

  const hasFeature = session.keywords.includes('feature');
  const hasDebug = session.keywords.includes('debug');
  const hasRefactor = session.keywords.includes('refactor');
  const hasTest = session.keywords.includes('test');
  const hasPlan = session.keywords.includes('plan');

  const scores: Record<SpecClass, number> = {
    tester: 0,
    janitor: 0,
    debugger: 0,
    strategist: 0,
    architect: 0,
  };

  // Tester signals
  if (session.testFileCount > 0) scores.tester += 40;
  if (hasTest) scores.tester += 30;
  if (session.testFileCount > 3) scores.tester += 20;
  if (editCalls > 0 && session.testFileCount / (session.filesEdited.length || 1) > 0.5) scores.tester += 10;

  // Janitor signals
  if (hasRefactor) scores.janitor += 35;
  if (editCalls > writeCalls * 3) scores.janitor += 25;
  if (session.durationMinutes < 15) scores.janitor += 10;
  if (session.filesCreated.length === 0) scores.janitor += 15;
  if (totalTools < 10) scores.janitor += 15;

  // Debugger signals
  if (hasDebug) scores.debugger += 30;
  if (session.errorSignals > 2) scores.debugger += 30;
  if (bashCalls > editCalls) scores.debugger += 20;
  if (session.durationMinutes < 20) scores.debugger += 10;
  if (session.errorSignals > 5) scores.debugger += 10;

  // Strategist signals
  if (hasPlan) scores.strategist += 35;
  if (session.userMessageTokens > session.assistantOutputTokens * 0.5) scores.strategist += 20;
  if (totalTools < 5) scores.strategist += 20;
  if (session.assistantOutputTokens > 3000) scores.strategist += 15;
  if (session.durationMinutes > 30) scores.strategist += 10;

  // Architect signals
  if (hasFeature) scores.architect += 30;
  if (writeCalls > 0) scores.architect += 20;
  if (session.filesCreated.length > 2) scores.architect += 25;
  if (editCalls + writeCalls > bashCalls) scores.architect += 15;
  if (session.durationMinutes > 20) scores.architect += 10;

  // Tie-break priority: architect > debugger > strategist > tester > janitor
  const priority: SpecClass[] = ['architect', 'debugger', 'strategist', 'tester', 'janitor'];
  let best: SpecClass = 'architect';
  let bestScore = -1;
  for (const cls of priority) {
    if (scores[cls] > bestScore) {
      bestScore = scores[cls];
      best = cls;
    }
  }
  return best;
}

// ─── Cost estimation ────────────────────────────────────────────────────────

function estimateSessionCost(session: NormalizedSession): { total: number; byModel: Map<string, number> } {
  const byModel = new Map<string, number>();
  let total = 0;

  for (const mu of session.modelsUsed) {
    const sessionDate = session.startedAt;

    // Find matching price entry (fuzzy model match + date-aware)
    const entry = PRICING_TABLE.find(p => {
      if (p.model === '_default') return false;
      const modelMatch = mu.model.toLowerCase().startsWith(p.model.toLowerCase())
        || p.model.toLowerCase().startsWith(mu.model.toLowerCase());
      if (!modelMatch) return false;
      if (sessionDate < new Date(p.from)) return false;
      if (p.until && sessionDate >= new Date(p.until)) return false;
      return true;
    }) ?? PRICING_TABLE.find(p => p.model === '_default')!;

    const inputCost = (mu.inputTokens / 1_000_000) * entry.inputPer1M;
    const outputCost = (mu.outputTokens / 1_000_000) * entry.outputPer1M;
    const cacheCost = (mu.cacheReadTokens / 1_000_000) * entry.inputPer1M * 0.1;
    const cost = inputCost + outputCost + cacheCost;

    total += cost;
    byModel.set(mu.model, (byModel.get(mu.model) ?? 0) + cost);
  }

  return { total, byModel };
}

// ─── Helper functions ───────────────────────────────────────────────────────

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function daysBetween(a: Date, b: Date): number {
  const msPerDay = 86_400_000;
  const aDay = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const bDay = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round(Math.abs(bDay.getTime() - aDay.getTime()) / msPerDay);
}

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ─── Main aggregator ────────────────────────────────────────────────────────

export function aggregateProfile(
  sessions: NormalizedSession[],
  secondary: ClaudeCodeSecondary,
): UserProfile {
  // Sort sessions chronologically
  const sorted = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

  // ── Session-level aggregates ──
  const durations = sorted.map(s => s.durationMinutes);
  const totalDurationMinutes = durations.reduce((a, b) => a + b, 0);

  let longestSession = sorted[0];
  let maxTokenSession = sorted[0];
  let maxUserMsgTokensSession = sorted[0];
  let maxAssistantTokensVal = 0;

  for (const s of sorted) {
    if (s.durationMinutes > (longestSession?.durationMinutes ?? 0)) longestSession = s;
    const sessionTokens = s.inputTokens + s.cacheReadTokens + s.outputTokens;
    if (sessionTokens > ((maxTokenSession?.inputTokens ?? 0) + (maxTokenSession?.cacheReadTokens ?? 0) + (maxTokenSession?.outputTokens ?? 0))) {
      maxTokenSession = s;
    }
    if (s.userMessageTokens > (maxUserMsgTokensSession?.userMessageTokens ?? 0)) {
      maxUserMsgTokensSession = s;
    }
    if (s.assistantOutputTokens > maxAssistantTokensVal) {
      maxAssistantTokensVal = s.assistantOutputTokens;
    }
  }

  // ── Token aggregates (weighted by source richness per RULING_SPEC §4.2) ──
  // sourceWeight is proportional to how complete/reliable the data is from each tool.
  // Single-source users have weight=1.0 on all sessions, so weighting is a no-op.
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalCacheWriteTokens = 0;

  for (const s of sorted) {
    const w = s.sourceWeight || 1;
    totalInputTokens += s.inputTokens * w;
    totalOutputTokens += s.outputTokens * w;
    totalCacheReadTokens += s.cacheReadTokens * w;
    totalCacheWriteTokens += s.cacheWriteTokens * w;
  }

  const totalTokens = totalInputTokens + totalCacheReadTokens + totalOutputTokens;
  const cacheHitRate = (totalInputTokens + totalCacheReadTokens) > 0
    ? totalCacheReadTokens / (totalInputTokens + totalCacheReadTokens)
    : 0;
  const outputInputRatio = totalInputTokens > 0 ? totalOutputTokens / totalInputTokens : 0;

  // ── Cost estimation ──
  let estimatedTotalCost = 0;
  const costByModel = new Map<string, number>();
  const dailyCosts = new Map<string, number>();

  for (const s of sorted) {
    const { total, byModel } = estimateSessionCost(s);
    estimatedTotalCost += total;
    for (const [model, cost] of byModel) {
      costByModel.set(model, (costByModel.get(model) ?? 0) + cost);
    }
    const dk = dateKey(s.startedAt);
    dailyCosts.set(dk, (dailyCosts.get(dk) ?? 0) + total);
  }

  const dailyCostValues = [...dailyCosts.values()];
  const avgDailyCost = dailyCostValues.length > 0
    ? dailyCostValues.reduce((a, b) => a + b, 0) / dailyCostValues.length
    : 0;
  const maxDailyCost = dailyCostValues.length > 0 ? Math.max(...dailyCostValues) : 0;

  // ── Model usage ──
  const modelTokens = new Map<string, number>();
  for (const s of sorted) {
    for (const mu of s.modelsUsed) {
      const total = mu.inputTokens + mu.cacheReadTokens + mu.outputTokens;
      modelTokens.set(mu.model, (modelTokens.get(mu.model) ?? 0) + total);
    }
  }

  const modelsUsed = [...modelTokens.keys()];
  const modelCount = modelsUsed.length;
  const totalModelTokens = [...modelTokens.values()].reduce((a, b) => a + b, 0);

  let dominantModel = modelsUsed[0] ?? 'unknown';
  let dominantModelTokens = 0;
  for (const [model, tokens] of modelTokens) {
    if (tokens > dominantModelTokens) {
      dominantModel = model;
      dominantModelTokens = tokens;
    }
  }
  const dominantModelPercent = totalModelTokens > 0 ? (dominantModelTokens / totalModelTokens) * 100 : 0;

  const modelDistribution = new Map<string, number>();
  for (const [model, tokens] of modelTokens) {
    modelDistribution.set(model, totalModelTokens > 0 ? (tokens / totalModelTokens) * 100 : 0);
  }

  // ── Tool usage ──
  const toolCallsByName = new Map<string, number>();
  for (const s of sorted) {
    for (const tc of s.toolCalls) {
      toolCallsByName.set(tc.toolName, (toolCallsByName.get(tc.toolName) ?? 0) + tc.count);
    }
  }

  const toolCallTotal = [...toolCallsByName.values()].reduce((a, b) => a + b, 0);
  let dominantTool = '';
  let dominantToolCount = 0;
  for (const [tool, count] of toolCallsByName) {
    if (count > dominantToolCount) {
      dominantTool = tool;
      dominantToolCount = count;
    }
  }

  const sessionsWithSubAgents = sorted.filter(s => s.subAgentSpawned).length;

  // ── File activity ──
  const allCreated = new Set<string>();
  const allEdited = new Set<string>();
  let totalFilesCreated = 0;
  let totalFilesEdited = 0;
  let totalFilesRead = 0;

  for (const s of sorted) {
    totalFilesCreated += s.filesCreated.length;
    totalFilesEdited += s.filesEdited.length;
    totalFilesRead += s.filesRead.length;
    for (const f of s.filesCreated) allCreated.add(f);
    for (const f of s.filesEdited) allEdited.add(f);
  }

  // ── Messages ──
  let totalMessages = 0;
  let totalUserMessages = 0;
  let totalAssistantMessages = 0;
  let totalUserMessageTokens = 0;

  for (const s of sorted) {
    totalMessages += s.messageCount;
    totalUserMessages += s.userMessageCount;
    totalAssistantMessages += s.assistantMessageCount;
    totalUserMessageTokens += s.userMessageTokens;
  }

  // ── Temporal ──
  const firstSessionDate = sorted[0]?.startedAt ?? new Date();
  const lastSessionDate = sorted[sorted.length - 1]?.startedAt ?? new Date();
  const periodDays = Math.max(1, daysBetween(firstSessionDate, lastSessionDate) + 1);

  const hourDistribution = new Array(24).fill(0);
  const weekdayDistribution = new Array(7).fill(0);
  const dailySessionMap = new Map<string, number>();

  for (const s of sorted) {
    const hour = s.startedAt.getHours();
    const weekday = s.startedAt.getDay();
    hourDistribution[hour]++;
    weekdayDistribution[weekday]++;

    const dk = dateKey(s.startedAt);
    dailySessionMap.set(dk, (dailySessionMap.get(dk) ?? 0) + 1);
  }

  // Active days
  const activeDayKeys = [...dailySessionMap.keys()];
  const activeDays = activeDayKeys.length;

  // Build sorted list of active dates
  const activeDaysList: Date[] = activeDayKeys
    .map(dk => {
      const [y, m, d] = dk.split('-').map(Number);
      return new Date(y, m, d);
    })
    .sort((a, b) => a.getTime() - b.getTime());

  // Streak calculation
  let longestStreak = activeDaysList.length > 0 ? 1 : 0;
  let currentRun = 1;
  let longestStreakStart = activeDaysList[0] ?? new Date();
  let longestStreakEnd = activeDaysList[0] ?? new Date();
  let runStart = activeDaysList[0] ?? new Date();

  for (let i = 1; i < activeDaysList.length; i++) {
    const diff = daysBetween(activeDaysList[i - 1], activeDaysList[i]);
    if (diff === 1) {
      currentRun++;
      if (currentRun > longestStreak) {
        longestStreak = currentRun;
        longestStreakStart = runStart;
        longestStreakEnd = activeDaysList[i];
      }
    } else {
      currentRun = 1;
      runStart = activeDaysList[i];
    }
  }

  // Current streak (from most recent day backward)
  let currentStreak = activeDaysList.length > 0 ? 1 : 0;
  for (let i = activeDaysList.length - 1; i > 0; i--) {
    if (daysBetween(activeDaysList[i - 1], activeDaysList[i]) === 1) {
      currentStreak++;
    } else {
      break;
    }
  }

  // Peak hour/weekday
  let peakHour = 0;
  let peakHourCount = 0;
  for (let i = 0; i < 24; i++) {
    if (hourDistribution[i] > peakHourCount) {
      peakHour = i;
      peakHourCount = hourDistribution[i];
    }
  }
  const peakHourPercent = sorted.length > 0 ? (peakHourCount / sorted.length) * 100 : 0;

  let peakWeekday = 0;
  let peakWeekdayCount = 0;
  for (let i = 0; i < 7; i++) {
    if (weekdayDistribution[i] > peakWeekdayCount) {
      peakWeekday = i;
      peakWeekdayCount = weekdayDistribution[i];
    }
  }

  const weekendSessions = weekdayDistribution[0] + weekdayDistribution[6];
  const weekendPercent = sorted.length > 0 ? (weekendSessions / sorted.length) * 100 : 0;
  const weekdayPercent = 100 - weekendPercent;

  // Late night: 11pm-4am (hours 23, 0, 1, 2, 3)
  const lateNightHours = new Set([23, 0, 1, 2, 3]);
  const lateNightSessionsList = sorted.filter(s => lateNightHours.has(s.startedAt.getHours()));
  const lateNightSessions = lateNightSessionsList.length;
  const lateNightDaySet = new Set(lateNightSessionsList.map(s => dateKey(s.startedAt)));
  const lateNightDays = lateNightDaySet.size;

  // Monthly breakdown (6 months from first session)
  const monthlySessionCounts = new Array(6).fill(0);
  const monthlyTokenCounts = new Array(6).fill(0);
  const firstMonth = firstSessionDate.getMonth() + firstSessionDate.getFullYear() * 12;

  for (const s of sorted) {
    const sMonth = s.startedAt.getMonth() + s.startedAt.getFullYear() * 12;
    const idx = Math.min(sMonth - firstMonth, 5);
    if (idx >= 0 && idx < 6) {
      monthlySessionCounts[idx]++;
      monthlyTokenCounts[idx] += s.inputTokens + s.cacheReadTokens + s.outputTokens;
    }
  }

  const monthOverMonthGrowth = monthlySessionCounts[0] > 0
    ? (monthlySessionCounts[5] - monthlySessionCounts[0]) / monthlySessionCounts[0]
    : monthlySessionCounts[5] > 0 ? 10 : 0;

  let bestMonth = 0;
  let worstMonth = 0;
  for (let i = 0; i < 6; i++) {
    if (monthlySessionCounts[i] > monthlySessionCounts[bestMonth]) bestMonth = i;
    if (monthlySessionCounts[i] < monthlySessionCounts[worstMonth]) worstMonth = i;
  }

  // Max sessions in one day
  let maxSessionsInOneDay = 0;
  let maxSessionsDayKey = '';
  for (const [dk, count] of dailySessionMap) {
    if (count > maxSessionsInOneDay) {
      maxSessionsInOneDay = count;
      maxSessionsDayKey = dk;
    }
  }
  const maxSessionsDayParts = maxSessionsDayKey.split('-').map(Number);
  const maxSessionsDayDate = maxSessionsDayKey
    ? new Date(maxSessionsDayParts[0], maxSessionsDayParts[1], maxSessionsDayParts[2])
    : new Date();

  // ── Specialist classification ──
  const classificationCounts = new Map<string, number>();
  for (const cls of ['architect', 'debugger', 'strategist', 'janitor', 'tester']) {
    classificationCounts.set(cls, 0);
  }

  for (const s of sorted) {
    const cls = classifySession(s);
    classificationCounts.set(cls, (classificationCounts.get(cls) ?? 0) + 1);
  }

  const classDistribution = CLASS_ORDER.map(cls =>
    sorted.length > 0 ? ((classificationCounts.get(cls) ?? 0) / sorted.length) * 100 : 0,
  );

  let primaryClass = 'architect';
  let secondaryClass = 'debugger';
  let primaryCount = 0;
  let secondaryCount = 0;
  for (const [cls, count] of classificationCounts) {
    if (count > primaryCount) {
      secondaryClass = primaryClass;
      secondaryCount = primaryCount;
      primaryClass = cls;
      primaryCount = count;
    } else if (count > secondaryCount) {
      secondaryClass = cls;
      secondaryCount = count;
    }
  }

  // ── Sources ──
  const sourcesUsed: string[] = [...new Set(sorted.map(s => s.source))];
  const sourceCounts = new Map<string, number>();
  for (const s of sorted) {
    sourceCounts.set(s.source, (sourceCounts.get(s.source) ?? 0) + 1);
  }
  let primarySource: string = sourcesUsed[0] ?? 'claude-code';
  for (const [src, count] of sourceCounts) {
    if (count > (sourceCounts.get(primarySource) ?? 0)) primarySource = src;
  }

  // ── Max session tokens ──
  const maxSessionTokens = maxTokenSession
    ? maxTokenSession.inputTokens + maxTokenSession.cacheReadTokens + maxTokenSession.outputTokens
    : 0;

  return {
    totalSessions: sorted.length,
    totalDurationMinutes,
    avgSessionDuration: sorted.length > 0 ? totalDurationMinutes / sorted.length : 0,
    medianSessionDuration: median(durations),
    longestSessionDuration: longestSession?.durationMinutes ?? 0,
    longestSessionDate: longestSession?.startedAt ?? new Date(),
    longestSessionTokens: longestSession
      ? longestSession.inputTokens + longestSession.cacheReadTokens + longestSession.outputTokens
      : 0,
    shortestSessionDuration: durations.length > 0 ? Math.min(...durations) : 0,

    totalInputTokens,
    totalOutputTokens,
    totalCacheReadTokens,
    totalCacheWriteTokens,
    totalTokens,
    cacheHitRate,
    outputInputRatio,
    avgTokensPerSession: sorted.length > 0 ? totalTokens / sorted.length : 0,
    maxSessionTokens,
    maxSessionTokensDate: maxTokenSession?.startedAt ?? new Date(),

    estimatedTotalCost,
    costByModel,
    avgDailyCost,
    maxDailyCost,

    modelsUsed,
    modelCount,
    dominantModel,
    dominantModelPercent,
    modelDistribution,

    toolCallTotal,
    toolCallsByName,
    dominantTool,
    dominantToolCount,
    avgToolCallsPerSession: sorted.length > 0 ? toolCallTotal / sorted.length : 0,
    sessionsWithSubAgents,

    totalFilesCreated,
    totalFilesEdited,
    totalFilesRead,
    uniqueFilesCreated: allCreated.size,
    uniqueFilesEdited: allEdited.size,
    avgEditSizeEstimate: 0, // not available from parsed data

    mcpServersConfigured: secondary.mcpServersConfigured,
    mcpServersUsed: [...new Set(sorted.flatMap(s => s.mcpServersUsed))],
    mcpServerCount: secondary.mcpServersConfigured,
    customCommandCount: secondary.customCommandCount,
    customSkillCount: secondary.customSkillCount,
    claudeMdWordCount: secondary.claudeMdWordCount,

    totalMessages,
    totalUserMessages,
    totalAssistantMessages,
    avgUserMessageTokens: totalUserMessages > 0 ? totalUserMessageTokens / totalUserMessages : 0,
    maxUserMessageTokens: maxUserMsgTokensSession?.userMessageTokens ?? 0,
    maxAssistantResponseTokens: maxAssistantTokensVal,
    maxUserPromptDate: maxUserMsgTokensSession?.startedAt ?? new Date(),
    maxUserPromptOutputGenerated: maxUserMsgTokensSession?.assistantOutputTokens ?? 0,

    firstSessionDate,
    lastSessionDate,
    periodDays,
    activeDays,
    activeDaysList,
    currentStreak,
    longestStreak,
    longestStreakStart,
    longestStreakEnd,

    hourDistribution,
    peakHour,
    peakHourPercent,

    weekdayDistribution,
    peakWeekday,
    peakWeekdayName: weekdayName(peakWeekday),
    weekendPercent,
    weekdayPercent,

    lateNightSessions,
    lateNightDays,

    monthlySessionCounts,
    monthlyTokenCounts,
    monthOverMonthGrowth,
    bestMonth,
    worstMonth,

    maxSessionsInOneDay,
    maxSessionsDayDate,
    sessionsPerDayAvg: activeDays > 0 ? sorted.length / activeDays : 0,

    sessionClassifications: classificationCounts,
    primaryClass,
    secondaryClass,
    classDistribution,

    sourcesUsed,
    sourceCount: sourcesUsed.length,
    primarySource,
  };
}
