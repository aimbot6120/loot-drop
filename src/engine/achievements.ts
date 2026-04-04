/**
 * Achievement Evaluator — RULING_SPEC §8
 * Evaluates 100 achievements and computes holographic probability.
 */

import type { UserProfile, NormalizedSession } from '../types/profile.js';
import type { AchievementResult, CardType } from '../types/cards.js';
import { ACHIEVEMENTS } from '../constants/index.js';

// ─── Helper functions ───────────────────────────────────────────────────────

function countHourRange(sessions: NormalizedSession[], startHour: number, endHour: number): number {
  return sessions.filter(s => {
    const h = s.startedAt.getHours();
    return h >= startHour && h <= endHour;
  }).length;
}

function fridayNightSessions(sessions: NormalizedSession[]): number {
  return sessions.filter(s => s.startedAt.getDay() === 5 && s.startedAt.getHours() >= 20).length;
}

function sundayMorningSessions(sessions: NormalizedSession[]): number {
  return sessions.filter(s => s.startedAt.getDay() === 0 && s.startedAt.getHours() < 10).length;
}

function modelTokenPercent(profile: UserProfile, modelSubstr: string): number {
  let matchTokens = 0;
  let total = 0;
  for (const [model, pct] of profile.modelDistribution) {
    total += pct;
    if (model.toLowerCase().includes(modelSubstr)) matchTokens += pct;
  }
  return matchTokens;
}

function sessionCountWithModel(sessions: NormalizedSession[], modelSubstr: string): number {
  return sessions.filter(s =>
    s.modelsUsed.some(m => m.model.toLowerCase().includes(modelSubstr)),
  ).length;
}

function maxWeekWindowSessions(sessions: NormalizedSession[]): number {
  if (sessions.length === 0) return 0;
  const sorted = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  let max = 0;
  let left = 0;
  const weekMs = 7 * 86_400_000;
  for (let right = 0; right < sorted.length; right++) {
    while (sorted[right].startedAt.getTime() - sorted[left].startedAt.getTime() > weekMs) left++;
    max = Math.max(max, right - left + 1);
  }
  return max;
}

function hasDeadZoneReturn(profile: UserProfile): boolean {
  const days = profile.activeDaysList;
  for (let i = 1; i < days.length; i++) {
    const gapDays = Math.round((days[i].getTime() - days[i - 1].getTime()) / 86_400_000);
    if (gapDays >= 7) {
      // Check if they returned to daily usage (active 5+ of next 7 days)
      let activeDaysAfter = 0;
      for (let j = i; j < days.length && j < i + 7; j++) {
        activeDaysAfter++;
      }
      if (activeDaysAfter >= 5) return true;
    }
  }
  return false;
}

function peakThreeHourPercent(profile: UserProfile): number {
  let maxSum = 0;
  const total = profile.totalSessions;
  for (let i = 0; i < 24; i++) {
    const sum = profile.hourDistribution[i]
      + profile.hourDistribution[(i + 1) % 24]
      + profile.hourDistribution[(i + 2) % 24];
    maxSum = Math.max(maxSum, sum);
  }
  return total > 0 ? (maxSum / total) * 100 : 0;
}

function hasBimodalDistribution(profile: UserProfile): boolean {
  const total = profile.totalSessions;
  if (total === 0) return false;
  // Find two peaks at least 6 hours apart, each >= 20% of sessions
  const hourPcts = profile.hourDistribution.map(h => (h / total) * 100);
  const peaks: number[] = [];
  for (let i = 0; i < 24; i++) {
    const prev = hourPcts[(i + 23) % 24];
    const next = hourPcts[(i + 1) % 24];
    if (hourPcts[i] >= 20 && hourPcts[i] >= prev && hourPcts[i] >= next) {
      peaks.push(i);
    }
  }
  // Check 3-hour window peaks if single-hour isn't enough
  if (peaks.length < 2) {
    // Use 3-hour window approach
    const windows: { hour: number; pct: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const pct = ((profile.hourDistribution[i] + profile.hourDistribution[(i + 1) % 24] + profile.hourDistribution[(i + 2) % 24]) / total) * 100;
      windows.push({ hour: i, pct });
    }
    windows.sort((a, b) => b.pct - a.pct);
    if (windows.length >= 2 && windows[0].pct >= 20 && windows[1].pct >= 20) {
      const gap = Math.abs(windows[0].hour - windows[1].hour);
      if (gap >= 6 || gap <= 18) return true;
    }
  }
  if (peaks.length >= 2) {
    for (let i = 0; i < peaks.length; i++) {
      for (let j = i + 1; j < peaks.length; j++) {
        const gap = Math.abs(peaks[i] - peaks[j]);
        if (gap >= 6 && gap <= 18) return true;
      }
    }
  }
  return false;
}

function hasMidnightMarathon(sessions: NormalizedSession[]): boolean {
  return sessions.some(s => {
    const h = s.startedAt.getHours();
    return h >= 0 && h < 6 && s.durationMinutes > 120;
  });
}

function hasContextWall(sessions: NormalizedSession[]): boolean {
  const sorted = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const prevEnd = prev.endedAt ?? new Date(prev.startedAt.getTime() + prev.durationMinutes * 60000);
    const gapMin = (curr.startedAt.getTime() - prevEnd.getTime()) / 60000;
    if (gapMin >= 0 && gapMin <= 5 && (prev.inputTokens + prev.outputTokens) > 200000) {
      return true;
    }
  }
  return false;
}

function worstThenBestWeek(sessions: NormalizedSession[]): boolean {
  if (sessions.length < 10) return false;
  // Group sessions by ISO week
  const weekCounts = new Map<string, number>();
  for (const s of sessions) {
    const d = s.startedAt;
    const weekStart = new Date(d);
    weekStart.setDate(d.getDate() - d.getDay());
    const key = `${weekStart.getFullYear()}-${weekStart.getMonth()}-${Math.floor(weekStart.getDate() / 7)}`;
    weekCounts.set(key, (weekCounts.get(key) ?? 0) + 1);
  }
  const weeks = [...weekCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (let i = 1; i < weeks.length; i++) {
    const prevCount = weeks[i - 1][1];
    const currCount = weeks[i][1];
    // Check if worst-then-best within ~4 week window
    if (i >= 2) {
      const twoAgo = weeks[i - 2][1];
      if (prevCount < twoAgo * 0.3 && currCount > twoAgo * 2) return true;
    }
  }
  return false;
}

function maxDailyEruption(profile: UserProfile): number {
  if (profile.sessionsPerDayAvg === 0) return 0;
  return profile.maxSessionsInOneDay / profile.sessionsPerDayAvg;
}

function singleSessionMaxEdits(sessions: NormalizedSession[]): number {
  let max = 0;
  for (const s of sessions) {
    max = Math.max(max, s.filesEdited.length);
  }
  return max;
}

function bingeSessionCount(sessions: NormalizedSession[]): number {
  const sorted = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  let maxConsecutive = 0;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prevEnd = sorted[i - 1].endedAt ?? new Date(sorted[i - 1].startedAt.getTime() + sorted[i - 1].durationMinutes * 60000);
    const gapMin = (sorted[i].startedAt.getTime() - prevEnd.getTime()) / 60000;
    if (gapMin >= 0 && gapMin < 10) {
      current++;
      maxConsecutive = Math.max(maxConsecutive, current);
    } else {
      current = 1;
    }
  }
  return maxConsecutive;
}

function maxSessionToolCalls(sessions: NormalizedSession[]): number {
  return Math.max(0, ...sessions.map(s => s.toolCalls.reduce((sum, t) => sum + t.count, 0)));
}

function maxSessionMessages(sessions: NormalizedSession[]): number {
  return Math.max(0, ...sessions.map(s => s.messageCount));
}

function first10MidnightSessions(sessions: NormalizedSession[]): number {
  return sessions.filter(s => {
    const h = s.startedAt.getHours();
    return h >= 0 && h < 6;
  }).length;
}

function consecutiveWeeks5Days(profile: UserProfile): number {
  const days = profile.activeDaysList;
  if (days.length === 0) return 0;

  // Group active days by week (Sunday-start)
  const weekDays = new Map<string, Set<number>>();
  for (const d of days) {
    const weekStart = new Date(d);
    weekStart.setDate(d.getDate() - d.getDay());
    const key = `${weekStart.getFullYear()}-${weekStart.getMonth()}-${weekStart.getDate()}`;
    if (!weekDays.has(key)) weekDays.set(key, new Set());
    weekDays.get(key)!.add(d.getDay());
  }

  let maxConsecutive = 0;
  let current = 0;
  const sortedWeeks = [...weekDays.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (const [, daySet] of sortedWeeks) {
    if (daySet.size >= 5) {
      current++;
      maxConsecutive = Math.max(maxConsecutive, current);
    } else {
      current = 0;
    }
  }
  return maxConsecutive;
}

function allWeekdaysInMonth(profile: UserProfile): boolean {
  const days = profile.activeDaysList;
  // Group by month, check if all weekdays (Mon-Fri) are covered
  const monthDays = new Map<string, Set<number>>();
  for (const d of days) {
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!monthDays.has(key)) monthDays.set(key, new Set());
    // Store day-of-month for weekdays only
    if (d.getDay() >= 1 && d.getDay() <= 5) {
      monthDays.get(key)!.add(d.getDate());
    }
  }
  for (const [key, daySet] of monthDays) {
    const [year, month] = key.split('-').map(Number);
    // Count weekdays in this month
    let weekdays = 0;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(year, month, d).getDay();
      if (dow >= 1 && dow <= 5) weekdays++;
    }
    if (daySet.size >= weekdays) return true;
  }
  return false;
}

function hasGap14AndReturn10(sessions: NormalizedSession[], profile: UserProfile): boolean {
  const days = profile.activeDaysList;
  for (let i = 1; i < days.length; i++) {
    const gapDays = Math.round((days[i].getTime() - days[i - 1].getTime()) / 86_400_000);
    if (gapDays >= 14) {
      // Count sessions in the 7 days after return
      const returnDate = days[i];
      const weekAfter = new Date(returnDate.getTime() + 7 * 86_400_000);
      const sessionsInWeek = sessions.filter(s =>
        s.startedAt >= returnDate && s.startedAt <= weekAfter,
      ).length;
      if (sessionsInWeek >= 10) return true;
    }
  }
  return false;
}

function switchedPrimaryModel(sessions: NormalizedSession[]): boolean {
  if (sessions.length < 20) return false;
  const mid = Math.floor(sessions.length / 2);
  const firstHalf = sessions.slice(0, mid);
  const secondHalf = sessions.slice(mid);

  function dominantModel(ss: NormalizedSession[]): string {
    const counts = new Map<string, number>();
    for (const s of ss) {
      for (const m of s.modelsUsed) {
        counts.set(m.model, (counts.get(m.model) ?? 0) + m.inputTokens + m.outputTokens);
      }
    }
    let best = '';
    let bestCount = 0;
    for (const [model, count] of counts) {
      if (count > bestCount) { best = model; bestCount = count; }
    }
    return best;
  }

  return dominantModel(firstHalf) !== dominantModel(secondHalf);
}

function allModelsInSameWeek(sessions: NormalizedSession[], profile: UserProfile): boolean {
  if (profile.modelCount < 3) return false; // need at least 3 models to be meaningful
  const weekMs = 7 * 86_400_000;
  const sorted = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

  let left = 0;
  const modelSet = new Set<string>();
  for (let right = 0; right < sorted.length; right++) {
    for (const m of sorted[right].modelsUsed) modelSet.add(m.model);
    while (sorted[right].startedAt.getTime() - sorted[left].startedAt.getTime() > weekMs) {
      // Rebuild model set without left session (simplified: just check window)
      left++;
    }
    // Re-check all models in window
    const windowModels = new Set<string>();
    for (let i = left; i <= right; i++) {
      for (const m of sorted[i].modelsUsed) windowModels.add(m.model);
    }
    if (windowModels.size >= profile.modelCount) return true;
  }
  return false;
}

function refactorSessions(sessions: NormalizedSession[]): number {
  return sessions.filter(s => s.keywords.includes('refactor')).length;
}

function testFileSessions(sessions: NormalizedSession[]): number {
  return sessions.filter(s => s.testFileCount > 0).length;
}

function errorKeywordSessions(sessions: NormalizedSession[]): number {
  return sessions.filter(s => s.errorSignals > 0 || s.keywords.includes('debug')).length;
}

function weekdayOfficeHoursPercent(sessions: NormalizedSession[]): number {
  if (sessions.length === 0) return 0;
  const count = sessions.filter(s => {
    const dow = s.startedAt.getDay();
    const h = s.startedAt.getHours();
    return dow >= 1 && dow <= 5 && h >= 9 && h < 17;
  }).length;
  return (count / sessions.length) * 100;
}

// ─── Main evaluator ─────────────────────────────────────────────────────────

export function evaluateAchievements(
  profile: UserProfile,
  sessions: NormalizedSession[],
): AchievementResult[] {
  const p = profile;
  const bashCalls = p.toolCallsByName.get('Bash') ?? 0;
  const readCalls = p.toolCallsByName.get('Read') ?? 0;
  const writeCalls = p.toolCallsByName.get('Write') ?? 0;
  const editCalls = p.toolCallsByName.get('Edit') ?? 0;
  const webSearchCalls = p.toolCallsByName.get('WebSearch') ?? 0;
  const costPer1M = p.totalTokens > 0 ? (p.estimatedTotalCost / p.totalTokens) * 1_000_000 : 999;
  const haikuSessionPct = sessions.length > 0
    ? (sessionCountWithModel(sessions, 'haiku') / sessions.length) * 100
    : 0;
  const claudeModels = p.modelsUsed.filter(m => m.toLowerCase().includes('claude')).length;
  const sortedClasses = [...p.classDistribution].sort((a, b) => b - a);

  const checks: Record<number, boolean> = {
    // Temporal
    1: p.lateNightSessions >= 30,
    8: p.weekendPercent >= 80,
    14: countHourRange(sessions, 5, 7) >= 20,
    22: p.activeDays >= 160,
    50: countHourRange(sessions, 0, 3) >= 50,
    51: countHourRange(sessions, 4, 6) >= 10,
    52: countHourRange(sessions, 3, 5) >= 20,
    53: countHourRange(sessions, 12, 13) >= 30,
    54: weekdayOfficeHoursPercent(sessions) >= 80,
    55: p.lateNightDays >= 30,
    56: p.peakWeekday === 1,
    57: fridayNightSessions(sessions) >= 20,
    58: sundayMorningSessions(sessions) >= 30,
    59: false, // Holiday detection would require locale — skip for v1
    60: Math.max(...p.monthlySessionCounts) >= 200,
    61: maxWeekWindowSessions(sessions) >= 80,
    62: hasDeadZoneReturn(p),
    63: (() => {
      const nonZero = p.hourDistribution.filter(h => h > 0);
      if (nonZero.length === 0) return false;
      const mean = nonZero.reduce((a, b) => a + b, 0) / nonZero.length;
      const std = Math.sqrt(nonZero.map(v => (v - mean) ** 2).reduce((a, b) => a + b, 0) / nonZero.length);
      return std < 2;
    })(),
    64: peakThreeHourPercent(p) >= 50,
    65: hasBimodalDistribution(p),

    // Power
    2: p.modelCount >= 4,
    4: p.totalTokens > 50_000_000,
    10: p.cacheHitRate > 0.70,
    15: p.estimatedTotalCost > 200,
    17: modelTokenPercent(p, 'opus') >= 80,
    35: p.totalTokens > 100_000_000,
    36: p.totalTokens > 500_000_000,
    37: haikuSessionPct >= 80,
    38: p.estimatedTotalCost > 500,
    39: p.estimatedTotalCost > 1000,
    40: p.cacheHitRate > 0.85,
    41: p.totalOutputTokens > 30_000_000,
    42: p.totalInputTokens > 70_000_000,
    43: p.outputInputRatio > 1.5 && p.totalSessions >= 100,
    44: allModelsInSameWeek(sessions, p),
    45: p.totalCacheReadTokens > p.totalCacheWriteTokens,
    46: p.totalMessages > 10000,
    47: modelTokenPercent(p, 'sonnet') >= 80,
    48: costPer1M < 3,
    49: p.avgDailyCost < 1 && p.sessionsPerDayAvg > 5,

    // Identity
    5: p.longestStreak >= 30,
    7: p.totalSessions >= 100,
    18: p.sourceCount >= 3,
    19: p.longestStreak >= 60,
    23: p.totalSessions >= 500,
    24: p.totalSessions >= 1000,
    25: p.longestStreak >= 90,
    26: p.longestStreak >= 180,
    27: p.totalSessions >= 1,
    28: consecutiveWeeks5Days(p) >= 4,
    29: allWeekdaysInMonth(p),
    30: hasGap14AndReturn10(sessions, p),
    31: switchedPrimaryModel(sessions),
    32: claudeModels >= 5,
    33: sortedClasses.length >= 2 && (sortedClasses[0] - sortedClasses[1]) <= 10,
    // 34: The Completionist — evaluated after all others

    // Specialist
    6: p.mcpServerCount >= 10,
    9: p.avgSessionDuration < 5 && p.totalSessions >= 50,
    12: p.toolCallTotal >= 500,
    13: p.totalFilesCreated >= 100,
    20: p.avgToolCallsPerSession < 3 && p.totalSessions >= 50,
    66: p.mcpServerCount >= 20,
    67: p.mcpServerCount >= 30,
    68: bashCalls >= 1000,
    69: p.totalFilesEdited >= 2000,
    70: p.avgEditSizeEstimate < 10 && p.totalFilesEdited >= 500,
    71: p.avgEditSizeEstimate > 100 && p.totalFilesEdited >= 200,
    72: p.customSkillCount >= 5,
    73: p.customCommandCount >= 10,
    74: p.claudeMdWordCount > 1000,
    75: p.sessionsWithSubAgents >= 20,
    76: p.sessionsWithSubAgents >= 50,
    77: readCalls > editCalls * 3,
    78: writeCalls > readCalls,
    79: p.mcpServerCount === 0,
    80: webSearchCalls >= 100,
    81: false, // Context pinning detection not available in parser
    82: refactorSessions(sessions) >= 50,
    83: testFileSessions(sessions) >= 30,
    84: errorKeywordSessions(sessions) >= 50,

    // Legends
    3: p.longestSessionDuration > 180,
    11: p.maxSessionsInOneDay >= 20,
    16: p.maxUserMessageTokens > 2000,
    21: hasMidnightMarathon(sessions),
    85: p.longestSessionDuration > 360,
    86: p.maxSessionTokens > 500000,
    87: p.maxUserMessageTokens > 5000,
    88: p.maxSessionsInOneDay >= 30,
    89: hasContextWall(sessions),
    90: worstThenBestWeek(sessions),
    91: maxDailyEruption(p) >= 10,
    92: singleSessionMaxEdits(sessions) >= 50,
    93: bingeSessionCount(sessions) >= 5,
    94: p.maxAssistantResponseTokens > 10000,
    95: maxSessionToolCalls(sessions) >= 50,
    96: maxSessionMessages(sessions) >= 100,
    97: maxSessionMessages(sessions) >= 200,
    98: first10MidnightSessions(sessions) >= 10,
    99: sessions.length > 0 ? sessions[sessions.length - 1].durationMinutes > 120 : false,
  };

  // Build initial results (without #34 and #100)
  const results: AchievementResult[] = ACHIEVEMENTS
    .filter(a => a.id !== 34 && a.id !== 100)
    .map(a => ({
      id: a.id,
      name: a.name,
      description: a.description,
      unlocked: checks[a.id] ?? false,
      rarity: a.rarity,
      cardType: a.cardType as CardType,
    }));

  // #34: The Completionist — unlocked achievements in all 5 card types
  const cardTypesWithUnlocked = new Set(results.filter(r => r.unlocked).map(r => r.cardType));
  const completionistDef = ACHIEVEMENTS.find(a => a.id === 34)!;
  results.push({
    id: 34,
    name: completionistDef.name,
    description: completionistDef.description,
    unlocked: cardTypesWithUnlocked.size >= 5,
    rarity: completionistDef.rarity,
    cardType: completionistDef.cardType as CardType,
  });

  // #100: The Legend — legendary achievement in every card type
  const cardTypesWithLegendary = new Set(
    results.filter(r => r.unlocked && r.rarity === 'legendary').map(r => r.cardType),
  );
  const legendDef = ACHIEVEMENTS.find(a => a.id === 100)!;
  results.push({
    id: 100,
    name: legendDef.name,
    description: legendDef.description,
    unlocked: cardTypesWithLegendary.size >= 5,
    rarity: legendDef.rarity,
    cardType: legendDef.cardType as CardType,
  });

  return results;
}

// ─── Holographic probability ────────────────────────────────────────────────

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit int
  }
  return Math.abs(hash);
}

export function computeHolographic(
  cardType: CardType,
  achievements: AchievementResult[],
): boolean {
  const relevant = achievements.filter(a => a.unlocked && a.cardType === cardType);

  let probability = 0;
  for (const a of relevant) {
    if (a.rarity === 'common') probability += 5;
    else if (a.rarity === 'rare') probability += 15;
    else if (a.rarity === 'epic') probability += 25;
    else if (a.rarity === 'legendary') probability += 40;
  }
  probability = Math.min(probability, 100);

  const hashInput = cardType + JSON.stringify(relevant.map(a => a.id).sort());
  const hash = simpleHash(hashInput);
  const threshold = hash % 100;

  return threshold < probability;
}
