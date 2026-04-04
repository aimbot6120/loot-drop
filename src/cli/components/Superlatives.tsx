/**
 * Personal Superlatives — reveals personal records one at a time.
 */

import React, { useState, useEffect } from 'react';
import { Text, Box } from 'ink';

interface Props {
  items: { label: string; value: string }[];
  revealInterval: number; // ms between each reveal
  onComplete: () => void;
}

export function Superlatives({ items, revealInterval, onComplete }: Props) {
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    if (revealed >= items.length) {
      const timeout = setTimeout(onComplete, 500);
      return () => clearTimeout(timeout);
    }
    const timer = setTimeout(() => setRevealed(r => r + 1), revealInterval);
    return () => clearTimeout(timer);
  }, [revealed, items.length, revealInterval, onComplete]);

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color="magenta">─── Your Stats ───</Text>
      {items.slice(0, revealed).map((item, i) => (
        <Box key={i} marginLeft={2}>
          <Text>
            <Text dimColor>{item.label}: </Text>
            <Text bold color="white">{item.value}</Text>
          </Text>
        </Box>
      ))}
    </Box>
  );
}
