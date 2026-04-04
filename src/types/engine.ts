/**
 * Engine-internal types — used by scorers, archetypes, and pricing.
 */

/** RULING_SPEC §6.1 — Percentile band for score interpolation */
export interface PercentileBand {
  p0: number; // minimum (maps to score 0)
  p25: number; // first quartile (maps to score 25)
  p50: number; // median (maps to score 50)
  p75: number; // third quartile (maps to score 75)
  p90: number; // maps to score 90
  p99: number; // maps to score 99
  p100: number; // maximum expected (maps to score 100, capped)
}

/** RULING_SPEC §9.1 — Archetype entry in the catalog */
export interface Archetype {
  name: string;
  house: string;
  archetype: string;
  traits: string[];
  description?: string;
}

/** RULING_SPEC §5.2 — Specialist classification buckets */
export type SpecialistClass =
  | 'architect'
  | 'debugger'
  | 'strategist'
  | 'janitor'
  | 'tester';

/**
 * Canonical ordering of specialist classes.
 * classDistribution[i] corresponds to CLASS_ORDER[i].
 * Used by aggregator, scorers, and content selectors.
 */
export const CLASS_ORDER: SpecialistClass[] = ['architect', 'debugger', 'strategist', 'janitor', 'tester'];

/** RULING_SPEC §5.3 — Model pricing entry */
export interface PriceEntry {
  model: string;
  inputPer1M: number;
  outputPer1M: number;
  from: string; // ISO date
  until?: string; // ISO date, optional
}

/** RULING_SPEC §15 — Conditional title entry */
export interface ConditionalTitle {
  title: string;
  condition: string; // description of the condition (not a function, just metadata)
}
