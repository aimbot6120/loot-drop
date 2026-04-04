/**
 * Rule Engine Orchestrator — RULING_SPEC §1
 * Runs the full pipeline: aggregate → score → map → achieve → select → output
 */

import type { NormalizedSession, UserProfile } from '../types/profile.js';
import type { CardAssignment, CardType, AchievementResult } from '../types/cards.js';
import type { ClaudeCodeSecondary } from '../parsers/claude-code.js';
import { aggregateProfile } from './aggregator.js';
import { scoreIdentity } from './scorers/identity.js';
import { scoreSpecialist } from './scorers/specialist.js';
import { scorePower } from './scorers/power.js';
import { scoreLegends } from './scorers/legends.js';
import { scoreTemporal } from './scorers/temporal.js';
import { mapScoreToCard } from './score-to-card.js';
import { evaluateAchievements, computeHolographic } from './achievements.js';
import { selectArchetype } from './select-archetype.js';
import { selectAbilities } from './select-abilities.js';
import { selectTitle, selectPrimaryStat, selectColumns, selectKeyFactors } from './select-content.js';
import { formatDuration } from '../utils/formatting.js';

export interface EngineResult {
  profile: UserProfile;
  cards: CardAssignment[];
  achievements: AchievementResult[];
}

const CARD_TYPES: CardType[] = ['identity', 'specialist', 'power', 'legends', 'temporal'];

export function runEngine(
  sessions: NormalizedSession[],
  secondary: ClaudeCodeSecondary,
): EngineResult {
  // Step 4: Aggregate
  const profile = aggregateProfile(sessions, secondary);

  // Step 5: Score
  const scores = {
    identity: scoreIdentity(profile),
    specialist: scoreSpecialist(profile),
    power: scorePower(profile),
    legends: scoreLegends(profile, sessions),
    temporal: scoreTemporal(profile),
  };

  // Step 7: Achievements
  const achievements = evaluateAchievements(profile, sessions);

  // Step 9.1: Archetype (identity card)
  const archetype = selectArchetype(profile);

  // ── Prompt summaries: unique session per card type ──
  // Each card picks a different "interesting" session from a different repo.

  function repoNameFromCwd(cwd: string): string {
    if (!cwd) return '';
    // cwd is like /Users/foo/Documents/projects/my-repo or /home/user/my-repo
    const parts = cwd.replace(/\/$/, '').split('/');
    return parts[parts.length - 1] ?? '';
  }

  function describeSession(session: NormalizedSession): string {
    const keywords = session.keywords;
    const fileCount = session.filesCreated.length + session.filesEdited.length;
    if (keywords.includes('feature') && fileCount > 0) return `Built features across ${fileCount} files`;
    if (keywords.includes('debug')) return `Debugged and fixed issues`;
    if (keywords.includes('refactor') && fileCount > 0) return `Refactored ${fileCount} files`;
    if (keywords.includes('test')) return `Wrote and ran tests`;
    if (keywords.includes('plan')) return `Architecture and planning session`;
    if (fileCount > 20) return `Major session touching ${fileCount} files`;
    if (fileCount > 0) return `Worked across ${fileCount} files`;
    return `Intensive coding session`;
  }

  // Pick the most interesting session for each card type, preferring different repos
  function pickSessionForCard(
    cardType: CardType,
    allSessions: NormalizedSession[],
    usedRepos: Set<string>,
  ): NormalizedSession | undefined {
    // Sessions with cwd (needed for repo name)
    const withCwd = allSessions.filter(s => s.cwd);
    if (withCwd.length === 0) return allSessions[0];

    // Sort by card-type-relevant criteria
    let ranked: NormalizedSession[];
    switch (cardType) {
      case 'identity':
        // Most files touched — a session that defines your coding identity
        ranked = [...withCwd].sort((a, b) => {
          const aFiles = a.filesCreated.length + a.filesEdited.length + a.filesRead.length;
          const bFiles = b.filesCreated.length + b.filesEdited.length + b.filesRead.length;
          return bFiles - aFiles;
        });
        break;
      case 'specialist':
        // Most tool calls
        ranked = [...withCwd].sort((a, b) => {
          const aTool = a.toolCalls.reduce((s, t) => s + t.count, 0);
          const bTool = b.toolCalls.reduce((s, t) => s + t.count, 0);
          return bTool - aTool;
        });
        break;
      case 'power':
        // Highest token count
        ranked = [...withCwd].sort((a, b) =>
          (b.inputTokens + b.outputTokens) - (a.inputTokens + a.outputTokens),
        );
        break;
      case 'legends':
        // Longest session (marathon)
        ranked = [...withCwd].sort((a, b) => b.durationMinutes - a.durationMinutes);
        break;
      case 'temporal':
        // A late-night or unusual-hour session
        ranked = [...withCwd].sort((a, b) => {
          const aHour = a.startedAt.getHours();
          const bHour = b.startedAt.getHours();
          // Prefer sessions started between 10pm-4am, or early morning 5-7am
          const aLate = (aHour >= 22 || aHour <= 4) ? 1 : 0;
          const bLate = (bHour >= 22 || bHour <= 4) ? 1 : 0;
          if (aLate !== bLate) return bLate - aLate;
          return b.durationMinutes - a.durationMinutes;
        });
        break;
      default:
        ranked = withCwd;
    }

    // Prefer a session from a repo not yet used
    for (const s of ranked) {
      const repo = repoNameFromCwd(s.cwd);
      if (repo && !usedRepos.has(repo)) {
        usedRepos.add(repo);
        return s;
      }
    }
    // Fallback: pick top regardless
    return ranked[0];
  }

  const usedRepos = new Set<string>();
  const promptSummaries = new Map<CardType, { project: string; description: string; duration: string }>();
  for (const ct of CARD_TYPES) {
    const session = pickSessionForCard(ct, sessions, usedRepos);
    if (session) {
      const repo = repoNameFromCwd(session.cwd);
      promptSummaries.set(ct, {
        project: repo || 'project',
        description: describeSession(session),
        duration: formatDuration(session.durationMinutes),
      });
    }
  }

  // Build cards
  const cards: CardAssignment[] = CARD_TYPES.map(cardType => {
    const scoreResult = scores[cardType];
    const mapping = mapScoreToCard(scoreResult.composite);
    const holographic = computeHolographic(cardType, achievements);
    const title = selectTitle(cardType, profile, cardType === 'identity' ? archetype : undefined);
    const primaryStat = selectPrimaryStat(cardType, profile, scoreResult.composite);
    const abilities = selectAbilities(cardType, profile);
    const columns = selectColumns(cardType, profile, cardType === 'identity' ? archetype : undefined);
    const keyFactors = selectKeyFactors(scoreResult.components);
    const cardAchievements = achievements.filter(a => a.cardType === cardType);

    // Subtitle: specialist gets "Primary / Secondary" class label
    let subtitle: string | undefined;
    if (cardType === 'specialist') {
      const primary = profile.primaryClass.charAt(0).toUpperCase() + profile.primaryClass.slice(1);
      const secondary = profile.secondaryClass.charAt(0).toUpperCase() + profile.secondaryClass.slice(1);
      subtitle = `${primary} / ${secondary}`;
    }

    return {
      cardType,
      index: mapping.index,
      tier: mapping.tier,
      tierProgress: mapping.tierProgress,
      tierPosition: mapping.position,
      tierTotal: mapping.total,
      title,
      subtitle,
      abilities: [...abilities],
      columns: [...columns],
      primaryStat,
      primaryStatValue: primaryStat.value,
      starRating: mapping.starRating,
      promptSummary: promptSummaries.get(cardType),
      holographic,
      achievements: cardAchievements,
      archetype: cardType === 'identity' ? archetype.archetype : undefined,
      keyFactors,
    };
  });

  return { profile, cards, achievements };
}
