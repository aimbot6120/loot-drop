/**
 * Flavor Text Templates — SPEC §LLM Integration
 * Fallback templates when LLM is unavailable.
 * These should be witty, sassy, specific, and memorable.
 */

import type { CardType } from '../types/cards.js';
import type { UserProfile } from '../types/profile.js';
import type { CardAssignment } from '../types/cards.js';
import { abbreviateTokens, formatHour, formatComma, formatDuration, shortModelName } from '../utils/formatting.js';

const IDENTITY_TEMPLATES = [
  (p: UserProfile) => `${p.longestStreak} days straight. Sleep is a suggestion, not a requirement.`,
  (p: UserProfile) => `Showed up ${p.activeDays} days. Called in sick zero times.`,
  (p: UserProfile) => `${formatHour(p.peakHour)} hits and suddenly it's a personality trait.`,
  (p: UserProfile) => `${shortModelName(p.dominantModel)} simp. ${Math.round(p.dominantModelPercent)}% loyalty. No regrets.`,
  (p: UserProfile) => `${formatComma(p.totalSessions)} conversations with an AI. Therapists charge more.`,
  (p: UserProfile) => `Born to code at ${formatHour(p.peakHour)}. Forced to attend standups at 9am.`,
  (p: UserProfile) => `${p.longestStreak}-day streak. Even Duolingo is impressed.`,
  (p: UserProfile) => `${p.sourceCount > 1 ? 'Dates multiple AIs' : 'Loyal to one AI'}. Judges no one.`,
  (p: UserProfile) => `Other devs have hobbies. This one has a ${p.longestStreak}-day streak.`,
  (p: UserProfile) => `Somewhere between genius and "why is this still running?"`,
];

const SPECIALIST_TEMPLATES = [
  (p: UserProfile) => `${p.mcpServerCount} MCPs. ${p.modelCount} models. Zero chill.`,
  (p: UserProfile) => `${formatComma(p.toolCallTotal)} tool calls. Not a single one was "go outside."`,
  (p: UserProfile) => `Half ${p.primaryClass}, half ${p.secondaryClass}, 100% unhinged.`,
  (p: UserProfile) => `${p.mcpServerCount === 0 ? 'Zero plugins. Just vibes and raw CLI energy.' : `${p.mcpServerCount} MCPs. Collects integrations like Infinity Stones.`}`,
  (p: UserProfile) => `${formatComma(p.totalFilesEdited)} files touched. Most of them consented.`,
  (p: UserProfile) => `Spawned ${p.sessionsWithSubAgents} sub-agents. Even the AI has an AI.`,
  (p: UserProfile) => `${formatComma(p.toolCallTotal)} tool calls and not one of them was "git blame."`,
  (p: UserProfile) => `Certified ${p.primaryClass}. LinkedIn doesn't have a badge for this.`,
  (p: UserProfile) => `Edits files at a rate that makes version control nervous.`,
  (p: UserProfile) => `Bash called ${formatComma(p.toolCallsByName.get('Bash') ?? 0)} times. The terminal has Stockholm syndrome.`,
];

const POWER_TEMPLATES = [
  (p: UserProfile) => `${abbreviateTokens(p.totalTokens)} tokens. Anthropic's billing team knows this name.`,
  (p: UserProfile) => `$${Math.round(p.estimatedTotalCost)} spent. Still cheaper than a junior dev.`,
  (p: UserProfile) => `${Math.round(p.cacheHitRate * 100)}% cache hits. Memory? Photographic.`,
  (p: UserProfile) => `${abbreviateTokens(p.totalOutputTokens)} output tokens. Claude's fingers are tired.`,
  (p: UserProfile) => `$${Math.round(p.estimatedTotalCost)} and counting. The CFO doesn't need to know.`,
  (p: UserProfile) => `Fed ${abbreviateTokens(p.totalInputTokens)} tokens in. Got ${abbreviateTokens(p.totalOutputTokens)} back. Good ROI.`,
  (p: UserProfile) => `${abbreviateTokens(p.totalTokens)} tokens. That's not a typo. That's a lifestyle.`,
  (p: UserProfile) => `Cache hit rate: ${Math.round(p.cacheHitRate * 100)}%. Even the CPU is showing off.`,
  (p: UserProfile) => `Burned $${Math.round(p.estimatedTotalCost)}. Built priceless things. Probably.`,
  (p: UserProfile) => `${p.modelCount} models, ${abbreviateTokens(p.totalTokens)} tokens. This isn't usage, it's a relationship.`,
];

const LEGENDS_TEMPLATES = [
  (p: UserProfile) => `${formatDuration(p.longestSessionDuration)} in one session. The chair still hasn't forgiven them.`,
  (p: UserProfile) => `${p.maxSessionsInOneDay} sessions in one day. Meal prep? Never heard of it.`,
  (p: UserProfile) => `${abbreviateTokens(p.maxSessionTokens)} tokens in one sitting. The session didn't end — it ascended.`,
  (p: UserProfile) => `Month 1: ${p.monthlySessionCounts[0]} sessions. Now: ${p.monthlySessionCounts[5]}. Character development.`,
  (p: UserProfile) => `${formatComma(p.totalSessions)} sessions deep. The saga needs more seasons.`,
  (p: UserProfile) => `${p.longestStreak} days without touching grass. Legendary commitment.`,
  (p: UserProfile) => `${formatDuration(p.longestSessionDuration)} session. Started with a bug fix. Ended with a rewrite.`,
  (p: UserProfile) => `That ${formatDuration(p.longestSessionDuration)} session? Yeah, that was "just a quick fix."`,
  (p: UserProfile) => `${p.maxSessionsInOneDay} sessions, one calendar day. Sleep is for people without deadlines.`,
  (p: UserProfile) => `Produced ${abbreviateTokens(p.maxSessionTokens)} tokens in one go. The servers asked for a water break.`,
];

const TEMPORAL_TEMPLATES = [
  (p: UserProfile) => `Peak hour: ${formatHour(p.peakHour)}. Normal people are ${p.peakHour >= 22 || p.peakHour <= 5 ? 'sleeping' : p.peakHour <= 8 ? 'commuting' : 'in meetings'}.`,
  (p: UserProfile) => `${p.lateNightSessions} late-night sessions. The moon is a coworker at this point.`,
  (p: UserProfile) => `Active ${p.activeDays} of ${p.periodDays} days. The other ${p.periodDays - p.activeDays}? Buffering.`,
  (p: UserProfile) => `${Math.round(p.weekendPercent)}% weekends. Worklife balance is a spectrum, not a rule.`,
  (p: UserProfile) => `${p.peakWeekdayName}s hit different when you have Claude on speed dial.`,
  (p: UserProfile) => `${p.longestStreak}-day streak. The GitHub graph is jealous.`,
  (p: UserProfile) => `Codes at ${formatHour(p.peakHour)} like clockwork. The schedule is non-negotiable.`,
  (p: UserProfile) => `${p.lateNightSessions} sessions after dark. The best code is written when no one's on Slack.`,
  (p: UserProfile) => `${p.activeDays} active days. ${p.periodDays - p.activeDays} rest days. Actually, those were just shorter sessions.`,
  (p: UserProfile) => `${formatHour(p.peakHour)} energy. Every. Single. Day. The algorithm respects consistency.`,
];

const TEMPLATE_MAP: Record<CardType, ((p: UserProfile) => string)[]> = {
  identity: IDENTITY_TEMPLATES,
  specialist: SPECIALIST_TEMPLATES,
  power: POWER_TEMPLATES,
  legends: LEGENDS_TEMPLATES,
  temporal: TEMPORAL_TEMPLATES,
};

export function getTemplateFallback(
  cardType: CardType,
  profile: UserProfile,
  card: CardAssignment,
): string {
  const templates = TEMPLATE_MAP[cardType];
  // Use card index + hash for varied but deterministic selection
  const hash = card.title.length + card.index * 7;
  const idx = hash % templates.length;
  return templates[idx](profile);
}
