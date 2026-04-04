/**
 * Score Metric — RULING_SPEC §6.1
 * Piecewise linear interpolation against percentile bands.
 */

import type { PercentileBand } from '../types/engine.js';

/**
 * Interpolate a raw value to a 0-100 score using percentile bands.
 */
export function scoreMetric(value: number, band: PercentileBand): number {
  if (value <= band.p0) return 0;
  if (value >= band.p100) return 100;

  const segments = [
    { start: band.p0, end: band.p25, scoreStart: 0, scoreEnd: 25 },
    { start: band.p25, end: band.p50, scoreStart: 25, scoreEnd: 50 },
    { start: band.p50, end: band.p75, scoreStart: 50, scoreEnd: 75 },
    { start: band.p75, end: band.p90, scoreStart: 75, scoreEnd: 90 },
    { start: band.p90, end: band.p99, scoreStart: 90, scoreEnd: 99 },
    { start: band.p99, end: band.p100, scoreStart: 99, scoreEnd: 100 },
  ];

  for (const seg of segments) {
    if (value >= seg.start && value <= seg.end) {
      const range = seg.end - seg.start;
      if (range === 0) return seg.scoreStart;
      const ratio = (value - seg.start) / range;
      return seg.scoreStart + ratio * (seg.scoreEnd - seg.scoreStart);
    }
  }

  return 50; // shouldn't reach here
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function standardDeviation(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map(v => (v - mean) ** 2);
  return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / values.length);
}

export function coefficientOfVariation(distribution: number[]): number {
  const mean = distribution.reduce((a, b) => a + b, 0) / distribution.length;
  if (mean === 0) return 0;
  return standardDeviation(distribution) / mean;
}

export function countNonZero(arr: number[]): number {
  return arr.filter(v => v > 0).length;
}

export function countAboveThreshold(arr: number[], threshold: number): number {
  return arr.filter(v => v > threshold).length;
}
