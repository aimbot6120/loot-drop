/**
 * Asset Fetcher — SPEC §Asset Pipeline
 * Loads card art from: 1) local dev output, 2) S3, 3) placeholder fallback.
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CardAssignment, CardType } from '../types/cards.js';

export interface CardAssets {
  illustration: string; // base64 PNG data
  icon: string;         // base64 PNG data
}

const S3_BASE = 'https://loot-drop-assets.s3.ap-south-1.amazonaws.com';

interface ManifestEntry {
  image: string; // path or UUID
  icon: string;
}

type Manifest = Record<string, ManifestEntry>;

async function fetchBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const buffer = await response.arrayBuffer();
  return Buffer.from(buffer).toString('base64');
}

function readLocalBase64(filePath: string): string | null {
  try {
    if (!existsSync(filePath)) return null;
    return readFileSync(filePath).toString('base64');
  } catch {
    return null;
  }
}

/**
 * Generate a placeholder illustration as base64 PNG-compatible SVG.
 * Used when no real art is available.
 */
function placeholderIllustration(color: string, accentColor: string, width: number, height: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <radialGradient id="bg" cx="50%" cy="40%">
        <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="${color}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bg)" rx="4"/>
    <circle cx="${width / 2}" cy="${height * 0.38}" r="${width * 0.15}" fill="${accentColor}" opacity="0.12"/>
    <circle cx="${width / 2}" cy="${height * 0.38}" r="${width * 0.08}" fill="${accentColor}" opacity="0.2"/>
  </svg>`;
  return Buffer.from(svg).toString('base64');
}

function placeholderIcon(accentColor: string, size: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" fill="${accentColor}" opacity="0.3" rx="6"/>
    <rect x="4" y="4" width="${size - 8}" height="${size - 8}" fill="${accentColor}" opacity="0.15" rx="4"/>
  </svg>`;
  return Buffer.from(svg).toString('base64');
}

const TYPE_COLORS: Record<CardType, { bg: string; accent: string }> = {
  identity:   { bg: '#1a0a2e', accent: '#8b5cf6' },
  specialist: { bg: '#1a1000', accent: '#f59e0b' },
  power:      { bg: '#0a1a2e', accent: '#06b6d4' },
  legends:    { bg: '#1a0a0a', accent: '#ef4444' },
  temporal:   { bg: '#0a0a1a', accent: '#6366f1' },
};

/**
 * Try loading from local dev output directory (scripts/asset-gen/output/).
 * This allows card rendering without S3 during development.
 */
function tryLoadLocal(card: CardAssignment): CardAssets | null {
  // Try common locations for the dev output directory
  const candidates = [
    join(process.cwd(), 'scripts', 'asset-gen', 'output'),
    join(process.cwd(), '..', 'scripts', 'asset-gen', 'output'),
  ];

  for (const base of candidates) {
    const imagePath = join(base, 'images', card.cardType, `${card.index}.png`);
    const iconPath = join(base, 'icons', card.cardType, `${card.index}.png`);

    const illustration = readLocalBase64(imagePath);
    const icon = readLocalBase64(iconPath);

    if (illustration || icon) {
      const colors = TYPE_COLORS[card.cardType];
      return {
        illustration: illustration ?? placeholderIllustration(colors.bg, colors.accent, 578, 452),
        icon: icon ?? placeholderIcon(colors.accent, 36),
      };
    }
  }

  return null;
}

/**
 * Try loading from S3 using manifest.json.
 */
async function tryLoadS3(card: CardAssignment): Promise<CardAssets | null> {
  // Fetch manifest (cached across calls via module-level variable)
  if (!s3Manifest) {
    try {
      const response = await fetch(`${S3_BASE}/manifest.json`);
      if (response.ok) s3Manifest = await response.json() as Manifest;
    } catch {
      s3Manifest = {};
    }
  }

  const key = `${card.cardType}_${card.index}`;
  const entry = s3Manifest?.[key];
  if (!entry) return null;

  try {
    const [illustration, icon] = await Promise.all([
      entry.image ? fetchBase64(`${S3_BASE}/images/${card.cardType}/${entry.image}.png`) : Promise.resolve(''),
      entry.icon ? fetchBase64(`${S3_BASE}/icons/${card.cardType}/${entry.icon}.png`) : Promise.resolve(''),
    ]);

    if (illustration || icon) {
      const colors = TYPE_COLORS[card.cardType];
      return {
        illustration: illustration || placeholderIllustration(colors.bg, colors.accent, 578, 452),
        icon: icon || placeholderIcon(colors.accent, 36),
      };
    }
  } catch {
    // Fall through
  }

  return null;
}

let s3Manifest: Manifest | null = null;

export async function fetchCardAssets(
  cards: CardAssignment[],
): Promise<Map<CardType, CardAssets>> {
  const result = new Map<CardType, CardAssets>();

  for (const card of cards) {
    // 1. Try local dev assets first
    const local = tryLoadLocal(card);
    if (local) {
      result.set(card.cardType, local);
      continue;
    }

    // 2. Try S3
    const remote = await tryLoadS3(card);
    if (remote) {
      result.set(card.cardType, remote);
      continue;
    }

    // 3. Placeholder fallback
    const colors = TYPE_COLORS[card.cardType];
    result.set(card.cardType, {
      illustration: placeholderIllustration(colors.bg, colors.accent, 578, 452),
      icon: placeholderIcon(colors.accent, 36),
    });
  }

  return result;
}
