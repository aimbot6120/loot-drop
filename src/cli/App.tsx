/**
 * Main Ink Application — SPEC §CLI UX
 * Manages the dramatic reveal flow across 5 phases.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Text, Box } from 'ink';
import type { CardAssignment, AchievementResult } from '../types/cards.js';
import type { UserProfile } from '../types/profile.js';
import { AgentScan } from './components/AgentScan.js';
import { Superlatives } from './components/Superlatives.js';
import { ScoringReveal } from './components/ScoringReveal.js';
import { AchievementReveal } from './components/AchievementReveal.js';
import { CardReveal } from './components/CardReveal.js';
import {
  formatDuration,
  formatComma,
  formatHour,
  abbreviateTokens,
  shortModelName,
} from '../utils/formatting.js';

type Phase = 'scan' | 'superlatives' | 'scoring' | 'achievements' | 'cards' | 'done';

interface ScanResult {
  name: string;
  sessions: number;
}

interface AppProps {
  cards: CardAssignment[];
  profile: UserProfile;
  achievements: AchievementResult[];
  filePaths: string[];
  scanResults: ScanResult[];
}

export function App({ cards, profile, achievements, filePaths, scanResults }: AppProps) {
  const [phase, setPhase] = useState<Phase>('scan');

  // Auto-advance from scan after 2s
  useEffect(() => {
    const timer = setTimeout(() => setPhase('superlatives'), 2500);
    return () => clearTimeout(timer);
  }, []);

  const superlativeItems = [
    { label: 'Longest session', value: formatDuration(profile.longestSessionDuration) },
    { label: 'Longest streak', value: `${profile.longestStreak} days` },
    { label: 'Total tokens burned', value: abbreviateTokens(profile.totalTokens) },
    { label: 'Most used tool', value: `${profile.dominantTool} (${formatComma(profile.dominantToolCount)} calls)` },
    { label: 'Favorite model', value: `${shortModelName(profile.dominantModel)} (${Math.round(profile.dominantModelPercent)}%)` },
    { label: 'Late night sessions', value: String(profile.lateNightSessions) },
  ];

  const onSuperlativesDone = useCallback(() => setPhase('scoring'), []);
  const onScoringDone = useCallback(() => setPhase('achievements'), []);
  const onCardsDone = useCallback(() => setPhase('done'), []);

  // Auto-advance from achievements after 3s
  useEffect(() => {
    if (phase !== 'achievements') return;
    const timer = setTimeout(() => setPhase('cards'), 3000);
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <Box flexDirection="column" padding={1}>
      {/* Header */}
      <Box marginBottom={1}>
        <Text bold color="yellow">
          ╔══════════════════════════════╗{'\n'}
          ║       LOOT DROP  '26        ║{'\n'}
          ╚══════════════════════════════╝
        </Text>
      </Box>

      {/* Phase: Scan */}
      <AgentScan results={scanResults} done={phase !== 'scan'} />

      {/* Phase: Superlatives */}
      {(phase === 'superlatives' || phase === 'scoring' || phase === 'achievements' || phase === 'cards' || phase === 'done') && (
        <Superlatives
          items={superlativeItems}
          revealInterval={1500}
          onComplete={onSuperlativesDone}
        />
      )}

      {/* Phase: Scoring */}
      {(phase === 'scoring' || phase === 'achievements' || phase === 'cards' || phase === 'done') && (
        <ScoringReveal
          cards={cards}
          revealInterval={1200}
          onComplete={onScoringDone}
        />
      )}

      {/* Phase: Achievements */}
      {(phase === 'achievements' || phase === 'cards' || phase === 'done') && (
        <AchievementReveal achievements={achievements} maxShow={8} />
      )}

      {/* Phase: Cards */}
      {(phase === 'cards' || phase === 'done') && (
        <CardReveal
          cards={cards}
          filePaths={filePaths}
          revealInterval={3000}
          onComplete={onCardsDone}
        />
      )}

      {/* Done */}
      {phase === 'done' && (
        <Box marginTop={1}>
          <Text color="gray">Share your cards! Find them in ./loot-drop/</Text>
        </Box>
      )}
    </Box>
  );
}
