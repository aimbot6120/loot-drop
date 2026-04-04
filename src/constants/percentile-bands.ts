/**
 * Complete percentile band definitions for all 5 scorers.
 * Source: RULING_SPEC §13
 *
 * Each band defines [p0, p25, p50, p75, p90, p99, p100].
 * A user's metric is interpolated within these bands to produce a 0-100 score.
 */

import type { PercentileBand } from '../types/engine';

export const PERCENTILE_BANDS: Record<string, PercentileBand> = {
  // ── Session metrics ──
  totalSessions:      { p0: 10,   p25: 50,    p50: 150,   p75: 400,    p90: 800,    p99: 2000,   p100: 5000 },
  activeDays:         { p0: 3,    p25: 20,    p50: 50,    p75: 100,    p90: 140,    p99: 170,    p100: 180 },
  longestStreak:      { p0: 1,    p25: 5,     p50: 14,    p75: 30,     p90: 50,     p99: 90,     p100: 180 },
  avgSessionDuration: { p0: 1,    p25: 5,     p50: 15,    p75: 30,     p90: 60,     p99: 120,    p100: 300 },
  longestSessionMin:  { p0: 5,    p25: 15,    p50: 30,    p75: 60,     p90: 120,    p99: 240,    p100: 600 },

  // ── Token metrics ──
  totalTokens:        { p0: 1e6,  p25: 10e6,  p50: 50e6,  p75: 150e6,  p90: 400e6,  p99: 1e9,    p100: 5e9 },
  totalOutputTokens:  { p0: 0.5e6, p25: 5e6,  p50: 20e6,  p75: 60e6,   p90: 150e6,  p99: 500e6,  p100: 2e9 },
  maxSessionTokens:   { p0: 1000, p25: 10000, p50: 50000, p75: 150000, p90: 300000, p99: 800000, p100: 2e6 },
  avgTokensPerSession:{ p0: 500,  p25: 5000,  p50: 20000, p75: 60000,  p90: 150000, p99: 400000, p100: 1e6 },
  cacheHitRate:       { p0: 0,    p25: 0.20,  p50: 0.40,  p75: 0.60,   p90: 0.75,   p99: 0.90,   p100: 0.99 },
  outputInputRatio:   { p0: 0.1,  p25: 0.3,   p50: 0.6,   p75: 1.0,    p90: 1.5,    p99: 2.5,    p100: 5.0 },

  // ── Cost metrics ──
  estimatedCost:      { p0: 0.5,  p25: 10,    p50: 50,    p75: 150,    p90: 400,    p99: 1000,   p100: 5000 },

  // ── Model metrics ──
  modelCount:         { p0: 1,    p25: 1,     p50: 2,     p75: 3,      p90: 4,      p99: 5,      p100: 6 },

  // ── Tool metrics ──
  toolCallTotal:      { p0: 10,   p25: 100,   p50: 500,   p75: 2000,   p90: 5000,   p99: 15000,  p100: 50000 },
  mcpServerCount:     { p0: 0,    p25: 1,     p50: 3,     p75: 7,      p90: 12,     p99: 20,     p100: 40 },
  bashCallCount:      { p0: 0,    p25: 20,    p50: 100,   p75: 500,    p90: 1000,   p99: 3000,   p100: 10000 },
  filesEdited:        { p0: 0,    p25: 20,    p50: 100,   p75: 500,    p90: 1500,   p99: 5000,   p100: 20000 },

  // ── Temporal metrics ──
  lateNightSessions:  { p0: 0,    p25: 3,     p50: 10,    p75: 25,     p90: 50,     p99: 100,    p100: 300 },
  patternSharpness:   { p0: 0.1,  p25: 0.4,   p50: 0.7,   p75: 1.0,    p90: 1.5,    p99: 2.0,    p100: 3.0 },
  weekendExtremity:   { p0: 0,    p25: 5,     p50: 10,    p75: 20,     p90: 35,     p99: 50,     p100: 71 },

  // ── Specialist metrics ──
  classDominanceGap:  { p0: 0,    p25: 10,    p50: 20,    p75: 35,     p90: 50,     p99: 70,     p100: 80 },
  toolTypeCount:      { p0: 1,    p25: 3,     p50: 5,     p75: 8,      p90: 12,     p99: 18,     p100: 25 },
  consistencyRatio:   { p0: 0.2,  p25: 0.3,   p50: 0.4,   p75: 0.55,   p90: 0.7,    p99: 0.85,   p100: 1.0 },

  // ── Legends metrics ──
  legendarySessionCount: { p0: 0, p25: 1,     p50: 3,     p75: 8,      p90: 15,     p99: 30,     p100: 50 },
  growthRatio:        { p0: 0.1,  p25: 0.5,   p50: 1.0,   p75: 2.0,    p90: 4.0,    p99: 8.0,    p100: 20.0 },
  milestoneCount:     { p0: 1,    p25: 3,     p50: 5,     p75: 8,      p90: 10,     p99: 12,     p100: 13 },
  goldenPromptOutput: { p0: 100,  p25: 500,   p50: 1500,  p75: 5000,   p90: 10000,  p99: 30000,  p100: 100000 },

  // ── Sub-scorer bands ──
  durationStdDev:     { p0: 0,    p25: 5,     p50: 15,    p75: 30,     p90: 60,     p99: 120,    p100: 300 },
  hourSpread:         { p0: 1,    p25: 4,     p50: 8,     p75: 14,     p90: 18,     p99: 22,     p100: 24 },
  classSpread:        { p0: 1,    p25: 2,     p50: 3,     p75: 4,      p90: 5,      p99: 5,      p100: 5 },
};
