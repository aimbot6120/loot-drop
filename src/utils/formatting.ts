/**
 * Formatting utilities — RULING_SPEC §11
 * Pure functions for displaying numbers, durations, and tokens.
 */

export function abbreviateTokens(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function formatComma(n: number): string {
  return n.toLocaleString('en-US');
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatHour(hour: number): string {
  if (hour === 0) return '12am';
  if (hour < 12) return `${hour}am`;
  if (hour === 12) return '12pm';
  return `${hour - 12}pm`;
}

export function shortModelName(model: string): string {
  const lower = model.toLowerCase();
  if (lower.includes('opus')) return 'Opus';
  if (lower.includes('sonnet')) return 'Sonnet';
  if (lower.includes('haiku')) return 'Haiku';
  if (lower.includes('gpt-4o')) return 'GPT-4o';
  if (lower.includes('gpt-4-turbo')) return 'GPT-4 Turbo';
  if (lower.includes('o1')) return 'o1';
  if (lower.includes('o3')) return 'o3-mini';
  return model;
}

export function formatNumber(n: number): string {
  return String(Math.round(n));
}

export function formatDefense(streak: number): string {
  if (streak >= 90) return 'MAX';
  if (streak >= 60) return String(Math.round(streak * 1.5));
  return String(streak);
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function weekdayName(dayIndex: number): string {
  return WEEKDAY_NAMES[dayIndex] ?? 'Unknown';
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthName(monthIndex: number): string {
  return MONTH_NAMES[monthIndex] ?? 'Unknown';
}
