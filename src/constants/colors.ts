/**
 * Color palettes for each card type.
 * Source: CARD_VISUAL_SPEC "Color Themes" section
 *
 * Each palette has 8 tokens: accent, accentMuted, bg, bgLighter,
 * textPrimary, textSecondary, textMuted, glow.
 */

import type { CardType } from '../types/cards';

export interface ColorPalette {
  accent: string;
  accentMuted: string;
  bg: string;
  bgLighter: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  glow: string;
}

export const COLOR_THEMES: Record<CardType, ColorPalette> = {
  identity: {
    accent: '#8b5cf6',
    accentMuted: '#6d40d4',
    bg: '#1a0a2e',
    bgLighter: '#2a1a3e',
    textPrimary: '#ffffff',
    textSecondary: '#c4b5fd',
    textMuted: '#7c6aaf',
    glow: 'rgba(139,92,246,0.4)',
  },
  specialist: {
    accent: '#f59e0b',
    accentMuted: '#d48a09',
    bg: '#1a1000',
    bgLighter: '#2a2010',
    textPrimary: '#ffffff',
    textSecondary: '#fcd34d',
    textMuted: '#a08030',
    glow: 'rgba(245,158,11,0.4)',
  },
  power: {
    accent: '#06b6d4',
    accentMuted: '#0597b5',
    bg: '#0a1a2e',
    bgLighter: '#1a2a3e',
    textPrimary: '#ffffff',
    textSecondary: '#67e8f9',
    textMuted: '#3d8a9a',
    glow: 'rgba(6,182,212,0.4)',
  },
  legends: {
    accent: '#ef4444',
    accentMuted: '#cc3333',
    bg: '#1a0a0a',
    bgLighter: '#2a1a1a',
    textPrimary: '#ffffff',
    textSecondary: '#fca5a5',
    textMuted: '#8a4040',
    glow: 'rgba(239,68,68,0.4)',
  },
  temporal: {
    accent: '#6366f1',
    accentMuted: '#4f51d9',
    bg: '#0a0a1a',
    bgLighter: '#1a1a2a',
    textPrimary: '#ffffff',
    textSecondary: '#a5b4fc',
    textMuted: '#5558a0',
    glow: 'rgba(99,102,241,0.4)',
  },
};
