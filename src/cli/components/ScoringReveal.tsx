/**
 * Scoring Reveal — shows each card being scored with tier reveal.
 */

import React, { useState, useEffect } from 'react';
import { Text, Box } from 'ink';
import type { CardAssignment } from '../../types/cards.js';

const TIER_COLORS: Record<string, string> = {
  common: 'gray',
  rare: 'blue',
  epic: 'magenta',
  legendary: 'yellow',
};

interface Props {
  cards: CardAssignment[];
  revealInterval: number;
  onComplete: () => void;
}

function stars(n: number): string {
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

export function ScoringReveal({ cards, revealInterval, onComplete }: Props) {
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    if (revealed >= cards.length) {
      const timeout = setTimeout(onComplete, 500);
      return () => clearTimeout(timeout);
    }
    const timer = setTimeout(() => setRevealed(r => r + 1), revealInterval);
    return () => clearTimeout(timer);
  }, [revealed, cards.length, revealInterval, onComplete]);

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color="cyan">─── Card Scores ───</Text>
      {cards.slice(0, revealed).map((card, i) => (
        <Box key={i} marginLeft={2}>
          <Text>
            <Text color="white" bold>{card.cardType.padEnd(12)}</Text>
            <Text color={TIER_COLORS[card.tier] ?? 'white'}> {stars(card.starRating)} </Text>
            <Text color={TIER_COLORS[card.tier] ?? 'white'} bold>
              {card.tier.charAt(0).toUpperCase() + card.tier.slice(1)}
            </Text>
            {card.holographic && <Text color="magenta"> ✦ Holographic</Text>}
          </Text>
        </Box>
      ))}
    </Box>
  );
}
