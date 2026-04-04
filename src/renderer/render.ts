/**
 * Render Pipeline — SVG → PNG via resvg-js
 * Saves 5 PNG cards to ./loot-drop/
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import type { CardAssignment, CardType } from '../types/cards.js';
import type { UserProfile, NormalizedSession } from '../types/profile.js';
import type { CardAssets } from '../assets/fetcher.js';
import { renderCardSvg } from './svg-card.js';
import { applyHolographicOverlay } from './holographic.js';
import { COLOR_THEMES } from '../constants/colors.js';

export async function renderCards(
  cards: CardAssignment[],
  profile: UserProfile,
  assets: Map<CardType, CardAssets>,
  sessions?: NormalizedSession[],
): Promise<string[]> {
  // Dynamic import to handle potential loading issues
  const { Resvg } = await import('@resvg/resvg-js');

  const outputDir = join(homedir(), 'Desktop', 'loot-drop');
  mkdirSync(outputDir, { recursive: true });

  const filePaths: string[] = [];

  for (const card of cards) {
    const cardAssets = assets.get(card.cardType) ?? {
      illustration: '',
      icon: '',
    };

    // Generate SVG
    let svg = renderCardSvg(card, cardAssets, profile, sessions);

    // Apply holographic overlay if flagged
    if (card.holographic) {
      const palette = COLOR_THEMES[card.cardType];
      svg = applyHolographicOverlay(svg, palette.accent);
    }

    // Convert SVG → PNG
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width' as const, value: 650 },
      font: {
        loadSystemFonts: true,
      },
    });

    const pngData = resvg.render();
    const pngBuffer = pngData.asPng();

    const fileName = `${card.cardType}.png`;
    const filePath = join(outputDir, fileName);
    writeFileSync(filePath, pngBuffer);
    filePaths.push(filePath);
  }

  return filePaths;
}
