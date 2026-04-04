import type { ConditionalTitle } from '../types/engine';

export const LEGENDS_TITLES: ConditionalTitle[] = [
  { title: 'The Ultramarathoner',  condition: 'longestSessionDuration > 360' },
  { title: 'The War Chronicler',   condition: 'longestSessionDuration > 180' },
  { title: 'The Endurance Runner', condition: 'longestSessionDuration > 90' },
  { title: 'The Magnum Opus',     condition: 'maxSessionTokens > 500000' },
  { title: 'The Epic Writer',     condition: 'maxSessionTokens > 200000' },
  { title: 'The Phoenix',         condition: 'monthOverMonthGrowth > 3' },
  { title: 'The Rising Star',     condition: 'monthOverMonthGrowth > 1.5' },
  { title: 'The Veteran',         condition: 'totalSessions > 1000' },
  { title: 'The Seasoned',        condition: 'totalSessions > 500' },
  { title: 'The Journeyman',      condition: 'totalSessions > 50' },
  { title: 'The Apprentice',      condition: 'true' },
];
