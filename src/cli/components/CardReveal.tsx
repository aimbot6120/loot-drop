/**
 * Card Reveal — final reveal showing saved card paths.
 */

import React, { useState, useEffect } from 'react';
import { Text, Box } from 'ink';
import type { CardAssignment } from '../../types/cards.js';

const CARD_COLORS: Record<string, string> = {
  identity: 'magenta',
  specialist: 'yellow',
  power: 'cyan',
  legends: 'red',
  temporal: 'blue',
};

interface Props {
  cards: CardAssignment[];
  filePaths: string[];
  revealInterval: number;
  onComplete: () => void;
}

export function CardReveal({ cards, filePaths, revealInterval, onComplete }: Props) {
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    if (revealed >= cards.length) {
      const timeout = setTimeout(onComplete, 1000);
      return () => clearTimeout(timeout);
    }
    const timer = setTimeout(() => setRevealed(r => r + 1), revealInterval);
    return () => clearTimeout(timer);
  }, [revealed, cards.length, revealInterval, onComplete]);

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color="green">─── Your Cards ───</Text>
      {cards.slice(0, revealed).map((card, i) => (
        <Box key={i} marginLeft={2} flexDirection="column" marginBottom={1}>
          <Text>
            <Text color={CARD_COLORS[card.cardType] ?? 'white'} bold>
              {card.cardType.toUpperCase()}
            </Text>
            {' — '}
            <Text bold color="white">{card.title}</Text>
            {card.holographic && <Text color="magenta"> ✦</Text>}
          </Text>
          <Box marginLeft={2}>
            <Text dimColor>
              {card.tier} · {card.flavorText ? `"${card.flavorText}"` : ''}
            </Text>
          </Box>
          <Box marginLeft={2}>
            <Text color="gray">
              → {filePaths[i]}
            </Text>
          </Box>
        </Box>
      ))}
      {revealed >= cards.length && (
        <Box marginTop={1}>
          <Text bold color="green">
            ✓ {cards.length} cards saved to ./loot-drop/
          </Text>
        </Box>
      )}
    </Box>
  );
}
