/**
 * SVG Card Template — CARD_VISUAL_SPEC (10 zones)
 * Generates a complete 650×1050 SVG trading card.
 *
 * Layout changes from v1:
 * - Image frame taller (portrait, ~420px)
 * - Font sizes bumped up (card type, abilities, stats)
 * - New "Prompt Summary" zone between stat line and abilities
 * - No bottom dead space — content fills the card
 * - Temporal charts stacked vertically + bigger
 */

import type { CardAssignment } from '../types/cards.js';
import type { CardAssets } from '../assets/fetcher.js';
import type { UserProfile } from '../types/profile.js';
import { COLOR_THEMES } from '../constants/colors.js';
import { pickTemporalCharts } from './charts.js';
import type { NormalizedSession } from '../types/profile.js';

interface Palette {
  accent: string;
  accentMuted: string;
  bg: string;
  bgLighter: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  glow: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stars(rating: number): string {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

function tierLabel(tier: string): string {
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}

function userHash(card: CardAssignment): number {
  let h = 0;
  const s = card.title + card.cardType + card.index;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h) + s.charCodeAt(i);
    h = h & h;
  }
  return Math.abs(h);
}

export function renderCardSvg(
  card: CardAssignment,
  assets: CardAssets,
  profile: UserProfile,
  sessions?: NormalizedSession[],
): string {
  const p = COLOR_THEMES[card.cardType] as Palette;
  const hueRotate = userHash(card) % 360;

  const W = 650;
  const H = 1050;
  const PAD = 24;
  const CONTENT_W = W - PAD * 2;

  let y = PAD;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 1: Header — card type label, stars, title, rarity
  // ═══════════════════════════════════════════════════════════════════════
  const typeLabel = card.cardType.toUpperCase();
  const starStr = stars(card.starRating);
  const titleText = escapeXml(card.title);
  const rarityText = card.holographic ? 'Holographic' : tierLabel(card.tier);
  const subtitleSvg = card.subtitle
    ? `<text x="${PAD}" y="${y + 74}" font-family="Inter, sans-serif" font-size="14"
            fill="${p.textSecondary}">${escapeXml(card.subtitle)}</text>`
    : '';
  const headerH = card.subtitle ? 88 : 76;

  const headerSvg = `
    <text x="${PAD}" y="${y + 20}" font-family="Inter, sans-serif" font-weight="600"
          font-size="14" letter-spacing="2" fill="${p.accent}">${typeLabel}</text>
    <text x="${W - PAD}" y="${y + 20}" font-family="Inter, sans-serif" font-size="18"
          fill="${p.accent}" text-anchor="end">${starStr}</text>
    <text x="${PAD}" y="${y + 56}" font-family="Inter, sans-serif" font-weight="700"
          font-size="30" fill="${p.textPrimary}">${titleText}</text>
    <text x="${W - PAD}" y="${y + 56}" font-family="Inter, sans-serif" font-size="15"
          fill="${p.accent}" text-anchor="end" id="rarity-badge">${rarityText}</text>
    ${subtitleSvg}
  `;
  y += headerH;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 2: Image Frame — PORTRAIT (taller, ~420px)
  // ═══════════════════════════════════════════════════════════════════════
  const frameX = PAD + 8;
  const frameY = y;
  const frameW = CONTENT_W - 16;
  const frameH = 460;

  let imageSvg: string;
  if (card.cardType === 'temporal') {
    // Temporal: 3 charts with proportional vertical space
    const chartPalette = { accent: p.accent, accentMuted: p.accentMuted, textMuted: p.textMuted, textSecondary: p.textSecondary, bg: p.bg };
    const titleH = 22;
    const gapH = 6;
    const usableH = frameH - 14; // top + bottom padding
    const chartContentH = usableH - 3 * titleH - 2 * gapH;
    const chartW = frameW - 40;

    const charts = pickTemporalCharts(profile, chartPalette, chartW, chartContentH, sessions ?? []);

    let curY = frameY + 8;
    const chartsSvg = charts.map((chart, i) => {
      if (i > 0) curY += gapH;
      const titleY = curY;
      curY += titleH;
      const contentY = curY;
      curY += chart.allocatedH;

      const separator = i > 0
        ? `<line x1="${frameX + 24}" y1="${titleY - gapH / 2}" x2="${frameX + frameW - 24}" y2="${titleY - gapH / 2}"
                 stroke="${p.accentMuted}" stroke-width="0.5" opacity="0.3"/>`
        : '';
      return `
        ${separator}
        <text x="${frameX + frameW / 2}" y="${titleY + 14}" text-anchor="middle" font-family="Inter, sans-serif"
              font-size="11" font-weight="600" fill="${p.textSecondary}" letter-spacing="1.5">${chart.title}</text>
        <g transform="translate(${frameX + 20}, ${contentY})">
          ${chart.svg}
        </g>
      `;
    }).join('');

    imageSvg = `
      <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}"
            rx="16" fill="${p.bgLighter}" stroke="${p.accentMuted}" stroke-width="1"/>
      ${chartsSvg}
    `;
  } else {
    // Detect MIME type: PNG starts with iVBOR (base64 of \x89PNG), SVG starts with PHN or PD
    const isSvg = assets.illustration.startsWith('PHN') || assets.illustration.startsWith('PD');
    const imgMime = isSvg ? 'image/svg+xml' : 'image/png';

    imageSvg = `
      <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}"
            rx="16" fill="${p.bgLighter}" stroke="${p.accentMuted}" stroke-width="1"/>
      <defs>
        <clipPath id="img-clip">
          <rect x="${frameX + 4}" y="${frameY + 4}" width="${frameW - 8}" height="${frameH - 8}" rx="12"/>
        </clipPath>
      </defs>
      <image x="${frameX + 4}" y="${frameY + 4}" width="${frameW - 8}" height="${frameH - 8}"
             href="data:${imgMime};base64,${assets.illustration}"
             preserveAspectRatio="xMidYMid slice" clip-path="url(#img-clip)"/>
    `;
  }
  y += frameH + 14;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 3: Icon + Progress Bar
  // ═══════════════════════════════════════════════════════════════════════
  const iconSize = 36;
  const barX = PAD + iconSize + 12;
  const barW = CONTENT_W - iconSize - 12;
  const barH = 8;
  const fillW = barW * card.tierProgress;

  const iconIsSvg = assets.icon.startsWith('PHN') || assets.icon.startsWith('PD');
  const iconMime = iconIsSvg ? 'image/svg+xml' : 'image/png';

  const zone3Svg = `
    <image x="${PAD}" y="${y}" width="${iconSize}" height="${iconSize}"
           href="data:${iconMime};base64,${assets.icon}"
           preserveAspectRatio="xMidYMid meet"/>
    <rect x="${barX}" y="${y + 14}" width="${barW}" height="${barH}"
          rx="4" fill="${p.bgLighter}"/>
    <rect x="${barX}" y="${y + 14}" width="${fillW}" height="${barH}"
          rx="4" fill="${p.accent}"/>
  `;
  y += 42;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 4: Stat Line (HP/INT/ATK/DEF/SPD + brand)
  // ═══════════════════════════════════════════════════════════════════════
  const zone4Svg = `
    <text x="${PAD}" y="${y + 16}" font-family="Inter, sans-serif" font-weight="600" font-size="15" fill="${p.textMuted}">
      <tspan fill="${p.accent}">${escapeXml(card.primaryStat.label)}</tspan>: ${escapeXml(card.primaryStat.value)}
    </text>
    <text x="${W - PAD}" y="${y + 16}" font-family="Inter, sans-serif" font-size="12"
          fill="${p.textMuted}" text-anchor="end">Loot Drop '26</text>
  `;
  y += 28;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 4.5: Prompt Summary — project, description, duration
  // ═══════════════════════════════════════════════════════════════════════
  let promptSummarySvg = '';
  if (card.promptSummary) {
    const ps = card.promptSummary;
    const boxX = PAD;
    const boxW = CONTENT_W;
    const boxH = 52;
    promptSummarySvg = `
      <rect x="${boxX}" y="${y}" width="${boxW}" height="${boxH}"
            rx="10" fill="${p.accent}" opacity="0.08"/>
      <text x="${boxX + 14}" y="${y + 20}" font-family="Inter, sans-serif"
            font-weight="700" font-size="13" fill="${p.accent}">
        ⚡ ${escapeXml(ps.project)}
      </text>
      <text x="${boxX + 14}" y="${y + 40}" font-family="Inter, sans-serif"
            font-size="12" fill="${p.textSecondary}">
        ${escapeXml(ps.description)} · ${escapeXml(ps.duration)}
      </text>
    `;
    y += boxH + 8;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 5: Section Label — "Abilities"
  // ═══════════════════════════════════════════════════════════════════════
  const zone5Svg = `
    <text x="${PAD}" y="${y + 14}" font-family="Inter, sans-serif" font-size="14" font-weight="600"
          fill="${p.textMuted}">Abilities</text>
    <line x1="${PAD}" y1="${y + 22}" x2="${W - PAD}" y2="${y + 22}"
          stroke="${p.accentMuted}" stroke-width="1" opacity="0.3"/>
  `;
  y += 30;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 6 & 7: Ability Rows (font sizes bumped up)
  // ═══════════════════════════════════════════════════════════════════════
  function abilityRow(ability: { title: string; detail: string }, yPos: number): string {
    const boxX = PAD;
    const boxW = CONTENT_W;
    const boxH = 60;
    return `
      <rect x="${boxX}" y="${yPos}" width="${boxW}" height="${boxH}"
            rx="12" fill="${p.accentMuted}" opacity="0.15"/>
      <rect x="${boxX}" y="${yPos}" width="4" height="${boxH}"
            rx="2" fill="${p.accent}"/>
      <text x="${boxX + 20}" y="${yPos + 24}" font-family="Inter, sans-serif"
            font-weight="700" font-size="18" fill="${p.textPrimary}">
        ${escapeXml(ability.title)}
      </text>
      <text x="${boxX + 20}" y="${yPos + 46}" font-family="Inter, sans-serif"
            font-size="14" fill="${p.textSecondary}">
        ${escapeXml(ability.detail)}
      </text>
    `;
  }

  const ability1Svg = abilityRow(card.abilities[0] ?? { title: '', detail: '' }, y);
  y += 72;
  const ability2Svg = abilityRow(card.abilities[1] ?? { title: '', detail: '' }, y);
  y += 72;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 8: Triple Stat Columns (font sizes bumped up)
  // ═══════════════════════════════════════════════════════════════════════
  const colBoxX = PAD;
  const colBoxW = CONTENT_W;
  const colBoxH = 66;
  const colW = Math.floor(colBoxW / 3);

  function statColumn(col: { label: string; value: string }, idx: number): string {
    const cx = colBoxX + colW * idx + colW / 2;
    const divider = idx > 0
      ? `<line x1="${colBoxX + colW * idx}" y1="${y + 8}" x2="${colBoxX + colW * idx}" y2="${y + colBoxH - 8}"
              stroke="${p.accentMuted}" stroke-width="1" opacity="0.3"/>`
      : '';
    return `
      ${divider}
      <text x="${cx}" y="${y + 22}" text-anchor="middle" font-family="Inter, sans-serif"
            font-weight="600" font-size="12" letter-spacing="1" fill="${p.textMuted}">
        ${escapeXml(col.label)}
      </text>
      <text x="${cx}" y="${y + 50}" text-anchor="middle" font-family="Inter, sans-serif"
            font-weight="700" font-size="22" fill="${p.textPrimary}">
        ${escapeXml(col.value)}
      </text>
    `;
  }

  const zone8Svg = `
    <rect x="${colBoxX}" y="${y}" width="${colBoxW}" height="${colBoxH}"
          rx="12" fill="${p.bgLighter}" opacity="0.5"/>
    ${card.columns.map((col, i) => statColumn(col, i)).join('')}
  `;
  y += colBoxH + 16;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 9: Flavor Text
  // ═══════════════════════════════════════════════════════════════════════
  const flavorText = card.flavorText ?? '';
  const zone9Svg = `
    <text x="${W / 2}" y="${y + 16}" text-anchor="middle" font-family="Inter, sans-serif"
          font-style="italic" font-size="15" fill="${p.textSecondary}">
      "${escapeXml(flavorText)}"
    </text>
  `;
  y += 30;

  // ═══════════════════════════════════════════════════════════════════════
  // ZONE 10: Card Number / Series
  // ═══════════════════════════════════════════════════════════════════════
  const tierName = tierLabel(card.tier);
  const zone10Svg = `
    <text x="${W / 2}" y="${y + 16}" text-anchor="middle" font-family="Inter, sans-serif"
          font-weight="600" font-size="13" fill="${p.accent}" opacity="0.85">
      #${card.tierPosition} / ${card.tierTotal} ${escapeXml(tierName)}  —  Loot Drop Series I
    </text>
  `;

  // ═══════════════════════════════════════════════════════════════════════
  // Assemble full SVG
  // ═══════════════════════════════════════════════════════════════════════
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&amp;display=swap');
    </style>
    <radialGradient id="card-bg" cx="50%" cy="30%">
      <stop offset="0%" stop-color="${p.bgLighter}"/>
      <stop offset="100%" stop-color="${p.bg}"/>
    </radialGradient>
    <filter id="card-glow">
      <feGaussianBlur in="SourceAlpha" stdDeviation="20"/>
      <feFlood flood-color="${p.accent}" flood-opacity="0.4"/>
      <feComposite in2="blur" operator="in"/>
      <feMerge>
        <feMergeNode/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <!-- Outer glow -->
  <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="24"
        fill="${p.accent}" opacity="0.15" filter="url(#card-glow)"/>

  <!-- Card body -->
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="24"
        fill="url(#card-bg)" stroke="${p.accent}" stroke-width="1.5"/>

  <!-- Content -->
  ${headerSvg}
  ${imageSvg}
  ${zone3Svg}
  ${zone4Svg}
  ${promptSummarySvg}
  ${zone5Svg}
  ${ability1Svg}
  ${ability2Svg}
  ${zone8Svg}
  ${zone9Svg}
  ${zone10Svg}
</svg>`;
}
