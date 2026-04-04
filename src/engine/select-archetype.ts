/**
 * Archetype Selection — RULING_SPEC §9.1
 * Maps user traits to fantasy archetypes from the catalog.
 */

import type { UserProfile } from '../types/profile.js';
import type { NormalizedSession } from '../types/profile.js';
import type { Archetype } from '../types/engine.js';
import { ARCHETYPE_CATALOG } from '../constants/index.js';
import { coefficientOfVariation } from './score-metric.js';

export interface TraitVector {
  nightCoder: boolean;
  earlyBird: boolean;
  marathoner: boolean;
  sprinter: boolean;
  toolMaster: boolean;
  modelDiverse: boolean;
  opusLoyalist: boolean;
  sonnetLoyalist: boolean;
  streakKing: boolean;
  weekendDev: boolean;
  debugger: boolean;
  architect: boolean;
  janitor: boolean;
  tester: boolean;
  strategist: boolean;
  highVolume: boolean;
  cacheEfficient: boolean;
  highTokens: boolean;
  highCost: boolean;
  lowToolCalls: boolean;
  smallEdits: boolean;
  balanced: boolean;
  scattered: boolean;
  lowVolume: boolean;
  hasGap: boolean;
  returnedStrong: boolean;
  [key: string]: boolean;
}

function longestGapDays(profile: UserProfile): number {
  const days = profile.activeDaysList;
  let maxGap = 0;
  for (let i = 1; i < days.length; i++) {
    const gap = Math.round((days[i].getTime() - days[i - 1].getTime()) / 86_400_000);
    maxGap = Math.max(maxGap, gap);
  }
  return maxGap;
}

function countHourRange(profile: UserProfile, startH: number, endH: number): number {
  let count = 0;
  for (let h = startH; h <= endH; h++) {
    count += profile.hourDistribution[h] ?? 0;
  }
  return count;
}

export function buildTraitVector(profile: UserProfile): TraitVector {
  const maxClassDist = Math.max(...profile.classDistribution);
  const minClassDist = Math.min(...profile.classDistribution);
  const gap = longestGapDays(profile);

  return {
    nightCoder: profile.lateNightSessions > 20,
    earlyBird: countHourRange(profile, 5, 8) > 20,
    marathoner: profile.longestSessionDuration > 180,
    sprinter: profile.avgSessionDuration < 10,
    toolMaster: profile.mcpServerCount > 5,
    modelDiverse: profile.modelCount >= 4,
    opusLoyalist: profile.dominantModel.toLowerCase().includes('opus') && profile.dominantModelPercent > 70,
    sonnetLoyalist: profile.dominantModel.toLowerCase().includes('sonnet') && profile.dominantModelPercent > 70,
    streakKing: profile.longestStreak > 30,
    weekendDev: profile.weekendPercent > 60,
    debugger: profile.primaryClass === 'debugger',
    architect: profile.primaryClass === 'architect',
    janitor: profile.primaryClass === 'janitor',
    tester: profile.primaryClass === 'tester',
    strategist: profile.primaryClass === 'strategist',
    highVolume: profile.totalSessions > 500,
    cacheEfficient: profile.cacheHitRate > 0.65,
    highTokens: profile.totalTokens > 100_000_000,
    highCost: profile.estimatedTotalCost > 300,
    lowToolCalls: profile.avgToolCallsPerSession < 3,
    smallEdits: profile.avgEditSizeEstimate < 10 && profile.totalFilesEdited > 500,
    balanced: maxClassDist - minClassDist < 15,
    scattered: coefficientOfVariation(profile.hourDistribution) < 0.3,
    lowVolume: profile.totalSessions < 50,
    hasGap: gap > 14,
    returnedStrong: gap > 14 && profile.totalSessions > 10, // simplified
  };
}

export function selectArchetype(profile: UserProfile): Archetype {
  const traits = buildTraitVector(profile);

  // Sort catalog: more traits = more specific = checked first
  const sorted = [...ARCHETYPE_CATALOG].sort((a, b) => b.traits.length - a.traits.length);

  let bestMatch: Archetype | null = null;
  let bestScore = 0;

  for (const archetype of sorted) {
    if (archetype.traits.length === 0) continue; // skip defaults

    const matchCount = archetype.traits.filter(t => traits[t]).length;

    // Require ALL traits to match
    if (matchCount === archetype.traits.length && matchCount > bestScore) {
      bestScore = matchCount;
      bestMatch = archetype;
    }
  }

  if (bestMatch) return bestMatch;

  // Fallback chain
  if (traits.balanced) {
    return ARCHETYPE_CATALOG.find(a => a.name === 'The Jack of All Trades')
      ?? ARCHETYPE_CATALOG[ARCHETYPE_CATALOG.length - 1];
  }
  if (traits.lowVolume) {
    return ARCHETYPE_CATALOG.find(a => a.name === 'The Newcomer')
      ?? ARCHETYPE_CATALOG[ARCHETYPE_CATALOG.length - 1];
  }

  return ARCHETYPE_CATALOG.find(a => a.name === 'The Code Wanderer')
    ?? ARCHETYPE_CATALOG[ARCHETYPE_CATALOG.length - 1];
}
