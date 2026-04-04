import type { SpecialistClass } from './engine';

export type CardType = 'identity' | 'specialist' | 'power' | 'legends' | 'temporal';

export type RarityTier = 'common' | 'rare' | 'epic' | 'legendary';

export interface Ability {
  title: string;
  detail: string;
  impact?: number;
}

export interface Column {
  label: string;
  value: string;
}

export interface AchievementResult {
  id: number;
  name: string;
  description: string;
  unlocked: boolean;
  rarity: RarityTier;
  cardType: CardType;
}

export interface CardAssignment {
  cardType: CardType;
  index: number; // 1-20
  tier: RarityTier;
  tierProgress: number; // 0.0-1.0 for XP bar
  tierPosition: number; // position within tier (e.g., 2 of 4 Epic)
  tierTotal: number; // total cards in this tier (e.g., 4 for Epic)
  title: string;
  subtitle?: string;
  abilities: Ability[];
  columns: Column[];
  primaryStat: { label: string; value: string };
  primaryStatValue: string;
  starRating: number; // 1-5
  flavorText?: string;
  promptSummary?: { project: string; description: string; duration: string };
  holographic: boolean;
  achievements: AchievementResult[];
  archetype?: string;
  keyFactors: string[];
}

export interface AchievementDefinition {
  id: number;
  name: string;
  description: string;
  cardType: CardType;
  rarity: RarityTier;
  criteria: string;
}

export interface SpecialistSubclassName {
  specialistClass: SpecialistClass;
  name: string;
  flavor: string;
}
