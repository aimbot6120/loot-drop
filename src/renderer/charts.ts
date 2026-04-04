/**
 * Chart Library for Temporal Card — 10 chart types, 3 picked per run.
 * All charts are compact, readable, and designed to fill a ~190×(frameW-40) slot.
 */

import type { UserProfile } from '../types/profile.js';
import { formatHour, weekdayName } from '../utils/formatting.js';

export interface ChartPalette {
  accent: string;
  accentMuted: string;
  textMuted: string;
  textSecondary?: string;
  bg?: string;
}

export interface ChartSlot {
  title: string;
  svg: string;
}

// ─── 1. Radial 24-hour clock ────────────────────────────────────────────────

function renderRadialClock(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const size = Math.min(w, h) - 10;
  const cx = w / 2;
  const cy = h / 2;
  const innerR = size * 0.15;
  const maxR = size * 0.42;
  const max = Math.max(...p.hourDistribution, 1);

  const labels = [
    { label: '12a', angle: -90 }, { label: '6a', angle: 0 },
    { label: '12p', angle: 90 }, { label: '6p', angle: 180 },
  ];

  const labelsSvg = labels.map(({ label, angle }) => {
    const r = maxR + 16;
    const rad = (angle * Math.PI) / 180;
    return `<text x="${cx + Math.cos(rad) * r}" y="${cy + Math.sin(rad) * r}" text-anchor="middle"
              dominant-baseline="middle" font-size="11" font-weight="600" fill="${pal.textMuted}"
              font-family="Inter, sans-serif">${label}</text>`;
  }).join('');

  const bars = p.hourDistribution.map((val, hour) => {
    const a1 = ((hour / 24) * 360 - 90 + 0.8) * (Math.PI / 180);
    const a2 = (((hour + 1) / 24) * 360 - 90 - 0.8) * (Math.PI / 180);
    const barR = innerR + (val / max) * (maxR - innerR);
    const isPeak = hour === p.peakHour;
    const opacity = isPeak ? 1.0 : 0.35 + (val / max) * 0.55;

    const path = `M ${cx + Math.cos(a1) * innerR} ${cy + Math.sin(a1) * innerR}
      L ${cx + Math.cos(a1) * barR} ${cy + Math.sin(a1) * barR}
      A ${barR} ${barR} 0 0 1 ${cx + Math.cos(a2) * barR} ${cy + Math.sin(a2) * barR}
      L ${cx + Math.cos(a2) * innerR} ${cy + Math.sin(a2) * innerR}
      A ${innerR} ${innerR} 0 0 0 ${cx + Math.cos(a1) * innerR} ${cy + Math.sin(a1) * innerR} Z`;

    return `<path d="${path}" fill="${isPeak ? pal.accent : pal.accentMuted}" opacity="${opacity}"/>`;
  }).join('');

  const center = `
    <circle cx="${cx}" cy="${cy}" r="${innerR - 2}" fill="${pal.bg || '#0a0a1a'}" opacity="0.9"/>
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="14" font-weight="700"
          fill="${pal.accent}" font-family="Inter, sans-serif">${formatHour(p.peakHour)}</text>
    <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="8" fill="${pal.textMuted}"
          font-family="Inter, sans-serif">peak</text>
  `;

  return { title: '24-HOUR ACTIVITY', svg: `<g>${bars}${center}${labelsSvg}</g>` };
}

// ─── 2. Weekly bar chart ────────────────────────────────────────────────────

function renderWeeklyBars(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const data = p.weekdayDistribution;
  const max = Math.max(...data, 1);
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const barW = Math.floor((w - 20) / 7) - 6;
  const chartH = h - 30;

  const bars = data.map((val, i) => {
    const bh = Math.max(3, (val / max) * chartH);
    const x = 10 + i * (barW + 6);
    const y = chartH - bh;
    const isPeak = i === p.peakWeekday;
    return `
      <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="3"
            fill="${isPeak ? pal.accent : pal.accentMuted}" opacity="${isPeak ? 1 : 0.5 + (val / max) * 0.4}"/>
      <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="10" font-weight="600"
            fill="${pal.accent}" opacity="0.8" font-family="Inter, sans-serif">${val}</text>
      <text x="${x + barW / 2}" y="${chartH + 16}" text-anchor="middle" font-size="11" font-weight="500"
            fill="${isPeak ? pal.accent : pal.textMuted}" font-family="Inter, sans-serif">${days[i]}</text>`;
  }).join('');

  return { title: 'SESSIONS BY DAY', svg: `<g>${bars}</g>` };
}

// ─── 3. Monthly sparkline ───────────────────────────────────────────────────

function renderMonthlySparkline(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const data = p.monthlySessionCounts;
  const max = Math.max(...data, 1);
  const padX = 10;
  const padY = 18;
  const chartW = w - padX * 2;
  const chartH = h - padY - 20;
  const step = chartW / (data.length - 1);
  const gid = `sg${Math.random().toString(36).slice(2, 5)}`;

  const pts = data.map((v, i) => ({ x: padX + i * step, y: padY + chartH * (1 - v / max), v }));
  const line = `M ${pts.map(p => `${p.x},${p.y}`).join(' L ')}`;
  const area = `${line} L ${padX + chartW},${padY + chartH} L ${padX},${padY + chartH} Z`;

  const labels = pts.map((pt, i) => `
    <text x="${pt.x}" y="${pt.y - 8}" text-anchor="middle" font-size="11" font-weight="700"
          fill="${pal.accent}" font-family="Inter, sans-serif">${pt.v}</text>
    <text x="${pt.x}" y="${padY + chartH + 14}" text-anchor="middle" font-size="10"
          fill="${pal.textMuted}" font-family="Inter, sans-serif">M${i + 1}</text>
  `).join('');

  const dots = pts.map(pt => `
    <circle cx="${pt.x}" cy="${pt.y}" r="5" fill="${pal.accent}" opacity="0.9"/>
    <circle cx="${pt.x}" cy="${pt.y}" r="9" fill="${pal.accent}" opacity="0.12"/>
  `).join('');

  return {
    title: 'MONTHLY SESSIONS',
    svg: `<g>
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0.02"/>
      </linearGradient></defs>
      <path d="${area}" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="${pal.accent}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}${labels}
    </g>`,
  };
}

// ─── 4. Day vs Night donut ──────────────────────────────────────────────────

function renderDayNightDonut(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const day = p.totalSessions - p.lateNightSessions;
  const night = p.lateNightSessions;
  const total = day + night || 1;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.32;
  const stroke = r * 0.35;

  const dayPct = day / total;
  const circumference = 2 * Math.PI * r;
  const dayArc = circumference * dayPct;
  const nightArc = circumference - dayArc;

  return {
    title: 'DAY vs NIGHT',
    svg: `<g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${pal.accentMuted}" stroke-width="${stroke}" opacity="0.5"
              stroke-dasharray="${nightArc} ${dayArc}" stroke-dashoffset="${circumference * 0.25}" transform="rotate(0 ${cx} ${cy})"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${pal.accent}" stroke-width="${stroke}" opacity="0.9"
              stroke-dasharray="${dayArc} ${nightArc}" stroke-dashoffset="${circumference * 0.25}"/>
      <text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="18" font-weight="700"
            fill="${pal.accent}" font-family="Inter, sans-serif">${Math.round((day / total) * 100)}%</text>
      <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="10"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">daytime</text>
      <text x="${cx - r - stroke / 2 - 8}" y="${cy + 4}" text-anchor="end" font-size="10" font-weight="600"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">🌙 ${night}</text>
      <text x="${cx + r + stroke / 2 + 8}" y="${cy + 4}" text-anchor="start" font-size="10" font-weight="600"
            fill="${pal.accent}" font-family="Inter, sans-serif">☀️ ${day}</text>
    </g>`,
  };
}

// ─── 5. Streak flame meter ──────────────────────────────────────────────────

function renderStreakMeter(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const maxStreak = 180;
  const pct = Math.min(p.longestStreak / maxStreak, 1);
  const barW = w - 40;
  const barH = 20;
  const barX = 20;
  const barY = h / 2 - barH / 2;
  const fillW = barW * pct;

  const milestones = [7, 14, 30, 60, 90, 180].filter(m => m <= maxStreak);
  const mSvg = milestones.map(m => {
    const mx = barX + (m / maxStreak) * barW;
    const hit = p.longestStreak >= m;
    return `
      <line x1="${mx}" y1="${barY - 4}" x2="${mx}" y2="${barY + barH + 4}" stroke="${hit ? pal.accent : pal.textMuted}" stroke-width="1" opacity="${hit ? 0.6 : 0.2}"/>
      <text x="${mx}" y="${barY + barH + 18}" text-anchor="middle" font-size="9" font-weight="${hit ? '700' : '400'}"
            fill="${hit ? pal.accent : pal.textMuted}" font-family="Inter, sans-serif">${m}d</text>`;
  }).join('');

  return {
    title: 'STREAK PROGRESS',
    svg: `<g>
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="10" fill="${pal.accentMuted}" opacity="0.2"/>
      <rect x="${barX}" y="${barY}" width="${fillW}" height="${barH}" rx="10" fill="${pal.accent}" opacity="0.85"/>
      <text x="${barX + fillW + 8}" y="${barY + barH / 2 + 5}" font-size="16" font-weight="700"
            fill="${pal.accent}" font-family="Inter, sans-serif">${p.longestStreak} days</text>
      ${mSvg}
    </g>`,
  };
}

// ─── 6. Weekend vs Weekday split bar ────────────────────────────────────────

function renderWeekendSplit(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const wkday = p.weekdayPercent;
  const wkend = p.weekendPercent;
  const barW = w - 40;
  const barH = 28;
  const barX = 20;
  const cy = h / 2;

  return {
    title: 'WEEKDAY vs WEEKEND',
    svg: `<g>
      <rect x="${barX}" y="${cy - barH / 2}" width="${barW}" height="${barH}" rx="14" fill="${pal.accentMuted}" opacity="0.3"/>
      <rect x="${barX}" y="${cy - barH / 2}" width="${barW * wkday / 100}" height="${barH}" rx="14" fill="${pal.accent}" opacity="0.85"/>
      <text x="${barX + 12}" y="${cy + 5}" font-size="13" font-weight="700" fill="white" font-family="Inter, sans-serif">
        Mon-Fri ${Math.round(wkday)}%</text>
      <text x="${barX + barW - 12}" y="${cy + 5}" text-anchor="end" font-size="13" font-weight="700"
            fill="${pal.textSecondary || pal.textMuted}" font-family="Inter, sans-serif">Sat-Sun ${Math.round(wkend)}%</text>
      <text x="${barX + barW / 2}" y="${cy - barH / 2 - 10}" text-anchor="middle" font-size="10"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">${p.totalSessions} total sessions</text>
    </g>`,
  };
}

// ─── 7. Monthly token burn ──────────────────────────────────────────────────

function renderTokenBurn(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const data = p.monthlyTokenCounts;
  const max = Math.max(...data, 1);
  const barW = Math.floor((w - 30) / data.length) - 6;
  const chartH = h - 30;

  const bars = data.map((val, i) => {
    const bh = Math.max(3, (val / max) * chartH);
    const x = 15 + i * (barW + 6);
    const y = chartH - bh;
    const millions = (val / 1e6).toFixed(1);
    return `
      <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="3" fill="${pal.accent}" opacity="${0.4 + (val / max) * 0.5}"/>
      <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="10" font-weight="600"
            fill="${pal.accent}" font-family="Inter, sans-serif">${val > 1e6 ? millions + 'M' : Math.round(val / 1000) + 'K'}</text>
      <text x="${x + barW / 2}" y="${chartH + 16}" text-anchor="middle" font-size="10"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">M${i + 1}</text>`;
  }).join('');

  return { title: 'TOKENS BURNED / MONTH', svg: `<g>${bars}</g>` };
}

// ─── 8. Peak hour spotlight ─────────────────────────────────────────────────

function renderPeakSpotlight(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const cx = w / 2;
  const cy = h / 2;
  const top3 = [...p.hourDistribution]
    .map((v, i) => ({ hour: i, count: v }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const rings = top3.map((entry, rank) => {
    const r = 30 + rank * 28;
    const opacity = 1 - rank * 0.25;
    const x = cx;
    const y = cy;
    return `
      <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${pal.accent}" stroke-width="2" opacity="${opacity * 0.3}"/>
      <text x="${x + r + 6}" y="${y + 4}" font-size="${14 - rank * 2}" font-weight="${rank === 0 ? '700' : '500'}"
            fill="${rank === 0 ? pal.accent : pal.textMuted}" font-family="Inter, sans-serif">
        ${formatHour(entry.hour)} — ${entry.count} sessions</text>`;
  }).join('');

  const centerText = `
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="22" font-weight="700"
          fill="${pal.accent}" font-family="Inter, sans-serif">${formatHour(top3[0].hour)}</text>
    <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10"
          fill="${pal.textMuted}" font-family="Inter, sans-serif">#1 peak hour</text>`;

  return { title: 'TOP CODING HOURS', svg: `<g>${rings}${centerText}</g>` };
}

// ─── 9. Session heatmap (hour × day-of-week) ───────────────────────────────

function renderHeatmap(p: UserProfile, sessions: { startedAt: Date }[], pal: ChartPalette, w: number, h: number): ChartSlot {
  // Build 7×24 grid
  const grid: number[][] = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const s of sessions) {
    const dow = s.startedAt.getDay();
    const hour = s.startedAt.getHours();
    grid[dow][hour]++;
  }
  const max = Math.max(...grid.flat(), 1);

  const cellW = Math.floor((w - 40) / 24);
  const cellH = Math.floor((h - 30) / 7);
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  let cells = '';
  for (let d = 0; d < 7; d++) {
    // Day label
    cells += `<text x="10" y="${d * cellH + cellH / 2 + 4}" font-size="10" font-weight="500"
                    fill="${pal.textMuted}" font-family="Inter, sans-serif">${days[d]}</text>`;
    for (let hr = 0; hr < 24; hr++) {
      const val = grid[d][hr];
      const intensity = val / max;
      if (intensity > 0) {
        cells += `<rect x="${28 + hr * cellW}" y="${d * cellH}" width="${cellW - 1}" height="${cellH - 1}"
                        rx="2" fill="${pal.accent}" opacity="${0.15 + intensity * 0.75}"/>`;
      }
    }
  }

  // Hour labels at 0, 6, 12, 18
  const hourLabels = [0, 6, 12, 18].map(hr =>
    `<text x="${28 + hr * cellW + cellW / 2}" y="${7 * cellH + 12}" text-anchor="middle" font-size="9"
           fill="${pal.textMuted}" font-family="Inter, sans-serif">${formatHour(hr)}</text>`,
  ).join('');

  return { title: 'ACTIVITY HEATMAP', svg: `<g>${cells}${hourLabels}</g>` };
}

// ─── 10. Active days gauge ──────────────────────────────────────────────────

function renderActiveDaysGauge(p: UserProfile, pal: ChartPalette, w: number, h: number): ChartSlot {
  const cx = w / 2;
  const cy = h * 0.55;
  const r = Math.min(w, h) * 0.35;
  const pct = Math.min(p.activeDays / p.periodDays, 1);
  const circumference = Math.PI * r; // semicircle
  const fill = circumference * pct;

  return {
    title: 'ACTIVE DAYS',
    svg: `<g>
      <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none"
            stroke="${pal.accentMuted}" stroke-width="14" opacity="0.2" stroke-linecap="round"/>
      <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none"
            stroke="${pal.accent}" stroke-width="14" opacity="0.85" stroke-linecap="round"
            stroke-dasharray="${fill} ${circumference}" />
      <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="28" font-weight="700"
            fill="${pal.accent}" font-family="Inter, sans-serif">${p.activeDays}</text>
      <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="11"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">of ${p.periodDays} days</text>
      <text x="${cx - r}" y="${cy + 20}" text-anchor="middle" font-size="9"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">0</text>
      <text x="${cx + r}" y="${cy + 20}" text-anchor="middle" font-size="9"
            fill="${pal.textMuted}" font-family="Inter, sans-serif">${p.periodDays}</text>
    </g>`,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// Chart selector — picks 3 different charts per run
// ═══════════════════════════════════════════════════════════════════════════

type ChartFactory = (p: UserProfile, pal: ChartPalette, w: number, h: number, sessions: { startedAt: Date }[]) => ChartSlot;

// heightWeight: 2 = needs square-ish space (tall), 1 = compact (short)
const ALL_CHARTS: { id: string; factory: ChartFactory; minSessions: number; heightWeight: number }[] = [
  { id: 'radial',    factory: (p, pal, w, h) => renderRadialClock(p, pal, w, h),         minSessions: 5,  heightWeight: 2 },
  { id: 'weekly',    factory: (p, pal, w, h) => renderWeeklyBars(p, pal, w, h),          minSessions: 5,  heightWeight: 1.5 },
  { id: 'monthly',   factory: (p, pal, w, h) => renderMonthlySparkline(p, pal, w, h),    minSessions: 10, heightWeight: 1.3 },
  { id: 'daynight',  factory: (p, pal, w, h) => renderDayNightDonut(p, pal, w, h),       minSessions: 10, heightWeight: 2 },
  { id: 'streak',    factory: (p, pal, w, h) => renderStreakMeter(p, pal, w, h),          minSessions: 5,  heightWeight: 0.8 },
  { id: 'wkend',     factory: (p, pal, w, h) => renderWeekendSplit(p, pal, w, h),        minSessions: 10, heightWeight: 0.8 },
  { id: 'tokens',    factory: (p, pal, w, h) => renderTokenBurn(p, pal, w, h),           minSessions: 10, heightWeight: 1.3 },
  { id: 'peak',      factory: (p, pal, w, h) => renderPeakSpotlight(p, pal, w, h),       minSessions: 10, heightWeight: 1.5 },
  { id: 'heatmap',   factory: (p, pal, w, h, s) => renderHeatmap(p, s, pal, w, h),       minSessions: 20, heightWeight: 1.5 },
  { id: 'gauge',     factory: (p, pal, w, h) => renderActiveDaysGauge(p, pal, w, h),     minSessions: 5,  heightWeight: 1.3 },
];

export interface PickedChart extends ChartSlot {
  allocatedH: number; // pixel height allocated to this chart's content area
}

/**
 * Pick 3 charts for this run. Selection is deterministic based on profile data.
 * Each chart gets proportional vertical space based on its heightWeight.
 */
export function pickTemporalCharts(
  profile: UserProfile,
  palette: ChartPalette,
  chartW: number,
  totalH: number,
  sessions: { startedAt: Date }[],
): PickedChart[] {
  const eligible = ALL_CHARTS.filter(c => profile.totalSessions >= c.minSessions);
  if (eligible.length === 0) return [];

  // Deterministic seed from profile data
  const seed = profile.totalSessions * 7 + profile.activeDays * 13 + profile.peakHour * 31 + profile.longestStreak * 3;

  // Shuffle deterministically
  const shuffled = [...eligible];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = (seed * (i + 1) + 17) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const picked = shuffled.slice(0, 3);

  // Allocate height proportional to each chart's weight
  const totalWeight = picked.reduce((sum, c) => sum + c.heightWeight, 0);

  return picked.map(chart => {
    const h = Math.floor((chart.heightWeight / totalWeight) * totalH);
    const slot = chart.factory(profile, palette, chartW, h, sessions);
    return { ...slot, allocatedH: h };
  });
}
