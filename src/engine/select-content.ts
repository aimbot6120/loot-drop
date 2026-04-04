/**
 * Content Selection — RULING_SPEC §9.2-9.4
 * Title, primary stat, columns, key factors for each card type.
 */

import type { UserProfile } from '../types/profile.js';
import type { CardType, Column } from '../types/cards.js';
import { type Archetype, CLASS_ORDER } from '../types/engine.js';
import {
  POWER_TITLES,
  LEGENDS_TITLES,
  SPECIALIST_TITLES,
  TEMPORAL_PERSONAS,
} from '../constants/index.js';
import { SPECIALIST_NAMES } from '../constants/specialist-names.js';
import {
  abbreviateTokens,
  formatComma,
  formatDuration,
  formatHour,
  formatNumber,
  formatDefense,
  shortModelName,
} from '../utils/formatting.js';
import { coefficientOfVariation } from './score-metric.js';

// ─── Title Selection ────────────────────────────────────────────────────────

function selectPowerTitle(p: UserProfile): string {
  if (p.totalTokens > 200e6) return 'Token Emperor';
  if (p.totalTokens > 100e6) return 'Token Titan';
  if (p.totalTokens > 50e6) return 'The Heavyweight';
  if (p.totalTokens > 20e6) return 'Token Crusher';
  if (p.estimatedTotalCost > 500) return 'The Whale';
  if (p.estimatedTotalCost > 200) return 'Big Spender';
  if (p.estimatedTotalCost > 100) return 'The Investor';
  if (p.cacheHitRate > 0.85) return 'Cache God';
  if (p.cacheHitRate > 0.70) return 'The Efficient';
  if (p.cacheHitRate > 0.55) return 'Cache Sage';
  if (p.modelCount >= 5) return 'Model Diplomat';
  if (p.modelCount >= 4) return 'The Polyglot';
  if (p.totalOutputTokens > 100e6) return 'Output Monster';
  if (p.totalOutputTokens > 50e6) return 'The Generator';
  if (p.totalTokens > 5e6) return 'Power User';
  return 'The Spark';
}

function selectLegendsTitle(p: UserProfile): string {
  if (p.longestSessionDuration > 360) return 'The Ultramarathoner';
  if (p.longestSessionDuration > 180) return 'The War Chronicler';
  if (p.longestSessionDuration > 90) return 'The Endurance Runner';
  if (p.maxSessionTokens > 500000) return 'The Magnum Opus';
  if (p.maxSessionTokens > 200000) return 'The Epic Writer';
  if (p.monthOverMonthGrowth > 3) return 'The Phoenix';
  if (p.monthOverMonthGrowth > 1.5) return 'The Rising Star';
  if (p.totalSessions > 1000) return 'The Veteran';
  if (p.totalSessions > 500) return 'The Seasoned';
  if (p.totalSessions > 50) return 'The Journeyman';
  return 'The Apprentice';
}

function classDistPct(p: UserProfile, cls: string): number {
  const idx = CLASS_ORDER.indexOf(cls as any);
  return idx >= 0 ? (p.classDistribution[idx] ?? 0) : 0;
}

function selectSpecialistTitle(p: UserProfile): string {
  if (p.mcpServerCount >= 10) return 'The Tool Collector';
  if (p.mcpServerCount >= 6) return 'MCP Wizard';
  if (p.primaryClass === 'architect' && classDistPct(p, 'architect') > 50) return 'The Code Architect';
  if (p.primaryClass === 'debugger' && classDistPct(p, 'debugger') > 40) return 'The Bug Slayer';
  if (p.primaryClass === 'strategist' && classDistPct(p, 'strategist') > 35) return 'The Strategist';
  if (p.primaryClass === 'janitor' && classDistPct(p, 'janitor') > 30) return 'The Janitor King';
  if (p.primaryClass === 'tester' && classDistPct(p, 'tester') > 25) return 'The Test Evangelist';
  const cd = p.classDistribution;
  if (Math.max(...cd) - Math.min(...cd) < 10) return 'The Generalist';
  if (p.toolCallTotal > 5000) return 'The Power User';
  if (p.toolCallTotal > 1000) return 'Tool Wielder';
  return 'The Apprentice';
}

function countHourRange(p: UserProfile, start: number, end: number): number {
  let count = 0;
  for (let h = start; h <= end; h++) count += p.hourDistribution[h] ?? 0;
  return count;
}

function selectTemporalTitle(p: UserProfile): string {
  const lateNight = p.lateNightSessions > 20;
  const earlyMorning = countHourRange(p, 5, 8) > 20;
  const marathoner = p.longestSessionDuration > 180;
  const shortSessions = p.avgSessionDuration < 10;
  const weekendHeavy = p.weekendPercent > 60;
  const weekdayHeavy = p.weekdayPercent > 85;
  const alwaysOn = p.activeDays > 150;
  const scattered = coefficientOfVariation(p.hourDistribution) < 0.5;

  if (lateNight && p.longestStreak > 30 && marathoner) return 'The Vampire Architect';
  if (lateNight && p.longestStreak > 30) return 'The Insomniac';
  if (lateNight && weekendHeavy) return 'The Midnight Weekend Warrior';
  if (earlyMorning && shortSessions && weekdayHeavy) return 'The Corporate Dawn';
  if (earlyMorning && shortSessions) return 'The Morning Sprinter';
  if (earlyMorning && marathoner) return 'The Dawn Marathon';
  if (scattered && alwaysOn) return 'The Always On';
  if (weekendHeavy && lateNight) return 'The Weekend Night Owl';
  if (weekendHeavy && earlyMorning) return 'The Weekend Early Bird';

  const ph = p.peakHour;
  if (ph >= 0 && ph <= 3) return 'The After-Hours Ghost';
  if (ph >= 4 && ph <= 6) return 'The Dawn Patrol';
  if (ph >= 7 && ph <= 8) return 'The Early Starter';
  if (ph >= 9 && ph <= 11) return 'The Morning Person';
  if (ph >= 11 && ph <= 13) return 'The Stealth Coder';
  if (ph >= 14 && ph <= 16) return 'The Afternoon Cruiser';
  if (ph >= 17 && ph <= 19) return 'The Evening Builder';
  if (ph >= 20 && ph <= 22) return 'The Night Shift';
  if (ph === 23) return 'The Night Owl';

  if (weekendHeavy && !weekdayHeavy) return 'The Saturday Architect';
  if (weekdayHeavy && ph >= 9 && ph <= 17) return 'The 9-to-5er';
  if (alwaysOn) return 'The Steady Hand';
  if (p.activeDays < 20) return 'The Occasional Visitor';

  return 'The Coder';
}

export function selectTitle(
  cardType: CardType,
  profile: UserProfile,
  archetype?: Archetype,
): string {
  switch (cardType) {
    case 'identity': return archetype?.name ?? 'The Code Wanderer';
    case 'specialist': return selectSpecialistTitle(profile);
    case 'power': return selectPowerTitle(profile);
    case 'legends': return selectLegendsTitle(profile);
    case 'temporal': return selectTemporalTitle(profile);
  }
}

// ─── Primary Stat ───────────────────────────────────────────────────────────

export function selectPrimaryStat(
  cardType: CardType,
  profile: UserProfile,
  score: number,
): { label: string; value: string } {
  switch (cardType) {
    case 'identity': return { label: 'HP', value: formatNumber(score * 100) };
    case 'specialist': return { label: 'INT', value: formatNumber(score * 10) };
    case 'power': return { label: 'ATK', value: abbreviateTokens(profile.totalOutputTokens) };
    case 'legends': return { label: 'DEF', value: formatDefense(profile.longestStreak) };
    case 'temporal': return { label: 'SPD', value: formatNumber(score) };
  }
}

// ─── Columns ────────────────────────────────────────────────────────────────

export function selectColumns(
  cardType: CardType,
  profile: UserProfile,
  archetype?: Archetype,
): [Column, Column, Column] {
  switch (cardType) {
    case 'identity':
      return [
        { label: 'ARCHETYPE', value: archetype?.archetype ?? 'Nomad' },
        { label: 'HOUSE', value: archetype?.house ?? 'Open Road' },
        { label: 'LEVEL', value: String(Math.round(profile.longestStreak + profile.activeDays / 3)) },
      ];
    case 'specialist':
      return [
        { label: 'MCPS', value: String(profile.mcpServerCount) },
        { label: 'TOOLS', value: `${formatComma(profile.toolCallTotal)} calls` },
        { label: 'MODELS', value: String(profile.modelCount) },
      ];
    case 'power':
      return [
        { label: 'INPUT', value: abbreviateTokens(profile.totalInputTokens) },
        { label: 'OUTPUT', value: abbreviateTokens(profile.totalOutputTokens) },
        { label: 'COST', value: `$${Math.round(profile.estimatedTotalCost)}` },
      ];
    case 'legends':
      return [
        { label: 'SESSIONS', value: formatComma(profile.totalSessions) },
        { label: 'LONGEST', value: formatDuration(profile.longestSessionDuration) },
        { label: 'TOP PROMPT', value: abbreviateTokens(profile.maxUserPromptOutputGenerated) },
      ];
    case 'temporal':
      return [
        { label: 'PEAK HOUR', value: formatHour(profile.peakHour) },
        { label: 'ACTIVE DAYS', value: String(profile.activeDays) },
        { label: 'STREAK', value: `${profile.longestStreak} days` },
      ];
  }
}

// ─── Key Factors ────────────────────────────────────────────────────────────

export function selectKeyFactors(
  components: { name: string; rawScore: number; weight: number }[],
): string[] {
  const ranked = [...components].sort((a, b) => (b.rawScore * b.weight) - (a.rawScore * a.weight));
  return ranked.slice(0, 2).map(c => `${c.name}: ${Math.round(c.rawScore)}`);
}
