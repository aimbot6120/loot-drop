import type { ConditionalTitle } from '../types/engine';

export const SPECIALIST_TITLES: ConditionalTitle[] = [
  { title: 'The Tool Collector',  condition: 'mcpServerCount >= 10' },
  { title: 'MCP Wizard',         condition: 'mcpServerCount >= 6' },
  { title: 'The Code Architect',  condition: "primaryClass == 'architect' && classDistribution[0] > 50" },
  { title: 'The Bug Slayer',     condition: "primaryClass == 'debugger' && classDistribution[1] > 40" },
  { title: 'The Strategist',     condition: "primaryClass == 'strategist' && classDistribution[2] > 35" },
  { title: 'The Janitor King',   condition: "primaryClass == 'janitor' && classDistribution[3] > 30" },
  { title: 'The Test Evangelist', condition: "primaryClass == 'tester' && classDistribution[4] > 25" },
  { title: 'The Generalist',     condition: 'max(classDistribution) - min(classDistribution) < 10' },
  { title: 'The Dual Class',     condition: 'secondaryClass distribution > 30' },
  { title: 'The Power User',     condition: 'toolCallTotal > 5000' },
  { title: 'Tool Wielder',       condition: 'toolCallTotal > 1000' },
  { title: 'The Apprentice',     condition: 'true' },
];
