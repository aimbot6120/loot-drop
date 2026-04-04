/**
 * Ability Selection — RULING_SPEC §9.3
 * Picks top 2 most distinctive abilities per card type.
 */

import type { UserProfile } from '../types/profile.js';
import type { NormalizedSession } from '../types/profile.js';
import type { Ability, CardType } from '../types/cards.js';
import { PERCENTILE_BANDS } from '../constants/index.js';
import { CLASS_ORDER } from '../types/engine.js';
import { scoreMetric } from './score-metric.js';
import {
  abbreviateTokens,
  formatComma,
  formatDuration,
  formatHour,
  shortModelName,
} from '../utils/formatting.js';

interface Candidate {
  title: string;
  detail: string;
  impact: number;
  category: string;
}

function identityCandidates(p: UserProfile): Candidate[] {
  return [
    {
      title: 'Midnight Surge',
      detail: `Active days 11pm–3am: ${p.lateNightDays}`,
      impact: p.activeDays > 0 ? p.lateNightDays / p.activeDays : 0,
      category: 'temporal',
    },
    {
      title: 'Streak Mastery',
      detail: `${p.longestStreak}-day unbroken coding run`,
      impact: scoreMetric(p.longestStreak, PERCENTILE_BANDS.longestStreak) / 100,
      category: 'streak',
    },
    {
      title: 'Model Loyalty',
      detail: `${shortModelName(p.dominantModel)}: ${Math.round(p.dominantModelPercent)}% of tokens`,
      impact: p.dominantModelPercent > 70 ? p.dominantModelPercent / 100 : 0,
      category: 'model',
    },
    {
      title: 'Tool Arsenal',
      detail: `${p.mcpServerCount} MCPs · ${p.modelCount} models configured`,
      impact: scoreMetric(p.mcpServerCount, PERCENTILE_BANDS.mcpServerCount) / 100,
      category: 'tools',
    },
    {
      title: 'Daily Devotion',
      detail: `${p.activeDays} active days out of ${p.periodDays}`,
      impact: p.periodDays > 0 ? p.activeDays / p.periodDays : 0,
      category: 'activity',
    },
    {
      title: 'Multi-Agent Mastery',
      detail: `${p.sourceCount} CLI agents in rotation`,
      impact: p.sourceCount > 1 ? 0.7 + (p.sourceCount - 1) * 0.15 : 0,
      category: 'tools',
    },
    {
      title: 'Session Machine',
      detail: `${formatComma(p.totalSessions)} total sessions`,
      impact: scoreMetric(p.totalSessions, PERCENTILE_BANDS.totalSessions) / 100,
      category: 'volume',
    },
  ];
}

function specialistCandidates(p: UserProfile): Candidate[] {
  const mcpList = p.mcpServersUsed.slice(0, 3).join(' · ');
  const mcpMore = Math.max(p.mcpServerCount - 3, 0);

  return [
    {
      title: 'MCP Master',
      detail: mcpList + (mcpMore > 0 ? ` + ${mcpMore} more` : ''),
      impact: scoreMetric(p.mcpServerCount, PERCENTILE_BANDS.mcpServerCount) / 100,
      category: 'mcp',
    },
    {
      title: 'Model Hopper',
      detail: `${p.modelCount} distinct models used`,
      impact: p.modelCount >= 4 ? 0.8 : p.modelCount * 0.2,
      category: 'model',
    },
    {
      title: `${capitalize(p.primaryClass)} Focus`,
      detail: `${Math.round(p.classDistribution[classIndex(p.primaryClass)])}% of sessions`,
      impact: p.classDistribution[classIndex(p.primaryClass)] / 100,
      category: 'class',
    },
    {
      title: 'Edit Storm',
      detail: `${formatComma(p.totalFilesEdited)} files edited`,
      impact: scoreMetric(p.totalFilesEdited, PERCENTILE_BANDS.filesEdited) / 100,
      category: 'files',
    },
    {
      title: 'Bash Commander',
      detail: `${formatComma(p.toolCallsByName.get('Bash') ?? 0)} terminal commands`,
      impact: scoreMetric(p.toolCallsByName.get('Bash') ?? 0, PERCENTILE_BANDS.bashCallCount) / 100,
      category: 'tools',
    },
    {
      title: 'Agent Wrangler',
      detail: `Sub-agents spawned in ${p.sessionsWithSubAgents} sessions`,
      impact: p.sessionsWithSubAgents > 20 ? 0.8 : p.sessionsWithSubAgents / 25,
      category: 'agents',
    },
    {
      title: 'The Purist',
      detail: '0 MCPs — pure CLI only',
      impact: p.mcpServerCount === 0 ? 0.6 : 0,
      category: 'mcp',
    },
  ];
}

function powerCandidates(p: UserProfile): Candidate[] {
  return [
    {
      title: 'Cache Whisperer',
      detail: `${Math.round(p.cacheHitRate * 100)}% cache hit rate achieved`,
      impact: p.cacheHitRate,
      category: 'cache',
    },
    {
      title: `${shortModelName(p.dominantModel)} Devotee`,
      detail: `${shortModelName(p.dominantModel)}: ${Math.round(p.dominantModelPercent)}% of tokens`,
      impact: p.dominantModelPercent > 60 ? 0.7 : 0,
      category: 'model',
    },
    {
      title: 'Token Flood',
      detail: `${abbreviateTokens(p.totalTokens)} tokens consumed`,
      impact: scoreMetric(p.totalTokens, PERCENTILE_BANDS.totalTokens) / 100,
      category: 'tokens',
    },
    {
      title: 'Output Engine',
      detail: `${abbreviateTokens(p.totalOutputTokens)} tokens generated`,
      impact: scoreMetric(p.totalOutputTokens, PERCENTILE_BANDS.totalOutputTokens) / 100,
      category: 'tokens',
    },
    {
      title: 'Cost Titan',
      detail: `$${Math.round(p.estimatedTotalCost)} burned across ${p.periodDays} days`,
      impact: scoreMetric(p.estimatedTotalCost, PERCENTILE_BANDS.estimatedCost) / 100,
      category: 'cost',
    },
    {
      title: 'Efficiency King',
      detail: `${p.outputInputRatio.toFixed(1)}x output-to-input ratio`,
      impact: p.outputInputRatio > 1.2 ? 0.7 : 0,
      category: 'efficiency',
    },
    {
      title: 'Model Diplomat',
      detail: `${p.modelCount} models strategically deployed`,
      impact: p.modelCount >= 4 ? 0.75 : 0,
      category: 'model',
    },
  ];
}

function legendsCandidates(p: UserProfile): Candidate[] {
  return [
    {
      title: 'Marathon Session',
      detail: `Longest: ${formatDuration(p.longestSessionDuration)}, ${abbreviateTokens(p.longestSessionTokens)} tokens`,
      impact: scoreMetric(p.longestSessionDuration, PERCENTILE_BANDS.longestSessionMin) / 100,
      category: 'marathon',
    },
    {
      title: 'Best Output',
      detail: `${abbreviateTokens(p.maxSessionTokens)} tokens in one session`,
      impact: scoreMetric(p.maxSessionTokens, PERCENTILE_BANDS.maxSessionTokens) / 100,
      category: 'output',
    },
    {
      title: 'The Golden Prompt',
      detail: `Single prompt → ${abbreviateTokens(p.maxUserPromptOutputGenerated)} output tokens`,
      impact: scoreMetric(p.maxUserPromptOutputGenerated, PERCENTILE_BANDS.goldenPromptOutput) / 100,
      category: 'prompt',
    },
    {
      title: 'Growth Arc',
      detail: `${p.monthOverMonthGrowth > 0 ? '+' : ''}${Math.round(p.monthOverMonthGrowth * 100)}% month-over-month`,
      impact: Math.abs(p.monthOverMonthGrowth) > 1 ? 0.7 : Math.abs(p.monthOverMonthGrowth) * 0.7,
      category: 'growth',
    },
    {
      title: 'The Eruption',
      detail: `${p.maxSessionsInOneDay} sessions on ${p.maxSessionsDayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
      impact: p.maxSessionsInOneDay > 15 ? 0.75 : 0,
      category: 'eruption',
    },
  ];
}

function temporalCandidates(p: UserProfile): Candidate[] {
  return [
    {
      title: 'Night Owl',
      detail: `${p.lateNightSessions} late-night sessions logged`,
      impact: p.totalSessions > 0 ? p.lateNightSessions / p.totalSessions : 0,
      category: 'night',
    },
    {
      title: `${p.peakWeekdayName} Warrior`,
      detail: `Most active day: ${p.peakWeekdayName}`,
      impact: p.totalSessions > 0 ? p.weekdayDistribution[p.peakWeekday] / p.totalSessions : 0,
      category: 'weekday',
    },
    {
      title: 'Weekend Hacker',
      detail: `${Math.round(p.weekendPercent)}% of sessions on weekends`,
      impact: p.weekendPercent > 50 ? p.weekendPercent / 100 : 0,
      category: 'weekend',
    },
    {
      title: 'Consistent Clock',
      detail: `Peak hour: ${formatHour(p.peakHour)} · ${Math.round(p.peakHourPercent)}% of sessions`,
      impact: p.peakHourPercent / 100,
      category: 'consistency',
    },
    {
      title: 'Season of Fire',
      detail: `${p.monthlySessionCounts[p.bestMonth]} sessions in best month`,
      impact: p.totalSessions > 0 && p.monthlySessionCounts[p.bestMonth] / p.totalSessions > 0.3 ? 0.7 : 0,
      category: 'seasonal',
    },
    {
      title: 'Always On',
      detail: `Active ${p.activeDays} out of ${p.periodDays} days`,
      impact: p.periodDays > 0 ? p.activeDays / p.periodDays : 0,
      category: 'activity',
    },
  ];
}

function classIndex(cls: string): number {
  return Math.max(0, CLASS_ORDER.indexOf(cls as any));
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function selectAbilities(
  cardType: CardType,
  profile: UserProfile,
): [Ability, Ability] {
  let candidates: Candidate[];

  switch (cardType) {
    case 'identity': candidates = identityCandidates(profile); break;
    case 'specialist': candidates = specialistCandidates(profile); break;
    case 'power': candidates = powerCandidates(profile); break;
    case 'legends': candidates = legendsCandidates(profile); break;
    case 'temporal': candidates = temporalCandidates(profile); break;
    default: candidates = identityCandidates(profile);
  }

  // Filter out low-impact candidates
  candidates = candidates.filter(c => c.impact >= 0.1);
  candidates.sort((a, b) => b.impact - a.impact);

  if (candidates.length === 0) {
    return [
      { title: 'Getting Started', detail: 'Keep coding to unlock abilities' },
      { title: 'Potential', detail: 'More data means better insights' },
    ];
  }

  // Pick top 2 from different categories
  const first = candidates[0];
  const second = candidates.find(c => c.category !== first.category) ?? candidates[1] ?? first;

  return [
    { title: first.title, detail: first.detail },
    { title: second.title, detail: second.detail },
  ];
}
