/**
 * Cooldown Manager — SPEC §Non-Functional
 * 30-day soft lock between generations, --force to bypass.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const COOLDOWN_FILE = join(homedir(), '.claude', 'loot-drop-cooldown.json');
const COOLDOWN_DAYS = 30;

interface CooldownData {
  lastGenerated: string; // ISO date
}

export function checkCooldown(force: boolean): { allowed: boolean; daysRemaining: number } {
  if (force) return { allowed: true, daysRemaining: 0 };

  try {
    const data: CooldownData = JSON.parse(readFileSync(COOLDOWN_FILE, 'utf-8'));
    const lastDate = new Date(data.lastGenerated);
    const now = new Date();
    const daysPassed = Math.floor((now.getTime() - lastDate.getTime()) / 86_400_000);
    const daysRemaining = Math.max(0, COOLDOWN_DAYS - daysPassed);

    return {
      allowed: daysPassed >= COOLDOWN_DAYS,
      daysRemaining,
    };
  } catch {
    // No cooldown file = first run
    return { allowed: true, daysRemaining: 0 };
  }
}

export function writeCooldown(): void {
  const dir = join(homedir(), '.claude');
  mkdirSync(dir, { recursive: true });

  const data: CooldownData = {
    lastGenerated: new Date().toISOString(),
  };
  writeFileSync(COOLDOWN_FILE, JSON.stringify(data, null, 2));
}
