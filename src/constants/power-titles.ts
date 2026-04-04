import type { ConditionalTitle } from '../types/engine';

export const POWER_TITLES: ConditionalTitle[] = [
  { title: 'Token Emperor',     condition: 'totalTokens > 200e6' },
  { title: 'Token Titan',       condition: 'totalTokens > 100e6' },
  { title: 'The Heavyweight',   condition: 'totalTokens > 50e6' },
  { title: 'Token Crusher',     condition: 'totalTokens > 20e6' },
  { title: 'The Whale',         condition: 'estimatedTotalCost > 500' },
  { title: 'Big Spender',       condition: 'estimatedTotalCost > 200' },
  { title: 'The Investor',      condition: 'estimatedTotalCost > 100' },
  { title: 'Cache God',         condition: 'cacheHitRate > 0.85' },
  { title: 'The Efficient',     condition: 'cacheHitRate > 0.70' },
  { title: 'Cache Sage',        condition: 'cacheHitRate > 0.55' },
  { title: 'Model Diplomat',    condition: 'modelCount >= 5' },
  { title: 'The Polyglot',      condition: 'modelCount >= 4' },
  { title: 'Output Monster',    condition: 'totalOutputTokens > 100e6' },
  { title: 'The Generator',     condition: 'totalOutputTokens > 50e6' },
  { title: 'Power User',        condition: 'totalTokens > 5e6' },
  { title: 'The Spark',         condition: 'true' },
];
