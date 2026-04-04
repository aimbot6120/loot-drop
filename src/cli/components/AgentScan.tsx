/**
 * Agent Scan Phase — discovers installed tools and session counts.
 */

import React, { useState, useEffect } from 'react';
import { Text, Box } from 'ink';
import Spinner from 'ink-spinner';

interface ScanResult {
  name: string;
  sessions: number;
}

interface Props {
  results: ScanResult[];
  done: boolean;
}

export function AgentScan({ results, done }: Props) {
  return (
    <Box flexDirection="column" marginTop={1}>
      <Box marginBottom={1}>
        {!done && (
          <Text>
            <Text color="cyan">
              <Spinner type="dots" />
            </Text>
            {' '}Scanning for AI coding agents...
          </Text>
        )}
        {done && (
          <Text color="green">✓ Scan complete</Text>
        )}
      </Box>
      {results.map((r, i) => (
        <Text key={i} dimColor={!done}>
          {'  '}
          <Text color="yellow">{r.name}</Text>
          {' — '}
          <Text bold>{r.sessions}</Text>
          {' sessions found'}
        </Text>
      ))}
    </Box>
  );
}
