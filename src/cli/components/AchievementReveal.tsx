/**
 * Achievement Reveal — shows unlocked badges.
 */

import React from 'react';
import { Text, Box } from 'ink';
import type { AchievementResult } from '../../types/cards.js';

const RARITY_COLORS: Record<string, string> = {
  common: 'gray',
  rare: 'blue',
  epic: 'magenta',
  legendary: 'yellow',
};

interface Props {
  achievements: AchievementResult[];
  maxShow: number;
}

export function AchievementReveal({ achievements, maxShow }: Props) {
  const unlocked = achievements.filter(a => a.unlocked);
  const byRarity = {
    legendary: unlocked.filter(a => a.rarity === 'legendary'),
    epic: unlocked.filter(a => a.rarity === 'epic'),
    rare: unlocked.filter(a => a.rarity === 'rare'),
    common: unlocked.filter(a => a.rarity === 'common'),
  };

  const shown = unlocked.slice(0, maxShow);
  const remaining = unlocked.length - shown.length;

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color="yellow">─── Achievements ───</Text>
      <Box marginLeft={2} marginBottom={1}>
        <Text>
          <Text bold color="white">{unlocked.length}</Text>
          <Text> unlocked</Text>
          {byRarity.legendary.length > 0 && (
            <Text color="yellow"> ({byRarity.legendary.length} Legendary)</Text>
          )}
          {byRarity.epic.length > 0 && (
            <Text color="magenta"> ({byRarity.epic.length} Epic)</Text>
          )}
        </Text>
      </Box>
      {shown.map((a, i) => (
        <Box key={i} marginLeft={2}>
          <Text>
            <Text color={RARITY_COLORS[a.rarity] ?? 'white'}>●</Text>
            {' '}
            <Text bold>{a.name}</Text>
            <Text dimColor> — {a.description}</Text>
          </Text>
        </Box>
      ))}
      {remaining > 0 && (
        <Box marginLeft={2}>
          <Text dimColor>  ...and {remaining} more</Text>
        </Box>
      )}
    </Box>
  );
}
