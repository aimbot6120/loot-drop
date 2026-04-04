import type { Archetype } from '../types/engine';

export const ARCHETYPE_CATALOG: Archetype[] = [
  { name: 'The Midnight Architect',  house: 'Shadow Keep',    archetype: 'Dark Scholar',      traits: ['nightCoder', 'marathoner'] },
  { name: 'The Bug Hunter',          house: 'Shadow Keep',    archetype: 'Night Sentinel',    traits: ['nightCoder', 'debugger'] },
  { name: 'The Phantom Coder',       house: 'Shadow Keep',    archetype: 'Shadow Weaver',     traits: ['nightCoder', 'sprinter'] },
  { name: 'The Nocturnal',           house: 'Shadow Keep',    archetype: 'Dark Watcher',      traits: ['nightCoder', 'highVolume'] },
  { name: 'The Twilight Refiner',    house: 'Shadow Keep',    archetype: 'Dusk Polisher',     traits: ['nightCoder', 'janitor'] },
  { name: 'The Moonlit Tester',      house: 'Shadow Keep',    archetype: 'Night Verifier',    traits: ['nightCoder', 'tester'] },

  { name: 'The Dawn Striker',        house: 'Sun Spire',      archetype: 'Morning Blade',     traits: ['earlyBird', 'sprinter'] },
  { name: 'The Sunrise Builder',     house: 'Sun Spire',      archetype: 'Dawn Forger',       traits: ['earlyBird', 'architect'] },
  { name: 'The Early Oracle',        house: 'Sun Spire',      archetype: 'Morning Sage',      traits: ['earlyBird', 'strategist'] },
  { name: 'The Daybreak Debugger',   house: 'Sun Spire',      archetype: 'Light Seeker',      traits: ['earlyBird', 'debugger'] },

  { name: 'The Relentless Builder',  house: 'Iron Forge',     archetype: 'Forge Master',      traits: ['streakKing', 'architect'] },
  { name: 'The Machine',             house: 'Iron Forge',     archetype: 'Automaton',         traits: ['highVolume'] },
  { name: 'The Iron Will',           house: 'Iron Forge',     archetype: 'Endurance Knight',  traits: ['streakKing', 'highVolume'] },
  { name: 'The Factory',             house: 'Iron Forge',     archetype: 'Assembly Line',     traits: ['highVolume', 'janitor'] },
  { name: 'The Tireless',            house: 'Iron Forge',     archetype: 'Iron Golem',        traits: ['streakKing', 'marathoner'] },
  { name: 'The Ship-It King',        house: 'Iron Forge',     archetype: 'Rapid Deployer',    traits: ['highVolume', 'sprinter'] },

  { name: 'The Velocity Caster',     house: 'Storm Gate',     archetype: 'Storm Mage',        traits: ['sprinter'] },
  { name: 'The Weekend Warrior',     house: 'Storm Gate',     archetype: 'Storm Runner',      traits: ['weekendDev', 'sprinter'] },
  { name: 'The Burst Coder',         house: 'Storm Gate',     archetype: 'Lightning Rod',     traits: ['sprinter', 'debugger'] },
  { name: 'The Quick Fixer',         house: 'Storm Gate',     archetype: 'Thunder Hand',      traits: ['sprinter', 'janitor'] },
  { name: 'The Blitz Tester',        house: 'Storm Gate',     archetype: 'Spark Checker',     traits: ['sprinter', 'tester'] },

  { name: 'The Polymath',            house: 'Archive Tower',  archetype: 'Grand Artificer',   traits: ['toolMaster', 'modelDiverse'] },
  { name: 'The Librarian',           house: 'Archive Tower',  archetype: 'Lore Keeper',       traits: ['toolMaster', 'strategist'] },
  { name: 'The Collector',           house: 'Archive Tower',  archetype: 'Artifact Hunter',   traits: ['toolMaster'] },
  { name: 'The Scholar',             house: 'Archive Tower',  archetype: 'Deep Reader',       traits: ['modelDiverse', 'strategist'] },
  { name: 'The Experimentalist',     house: 'Archive Tower',  archetype: 'Lab Mage',          traits: ['modelDiverse', 'tester'] },
  { name: 'The Plugin Wizard',       house: 'Archive Tower',  archetype: 'Extension Mage',    traits: ['toolMaster', 'highVolume'] },

  { name: 'The Opus Devotee',        house: 'Crystal Citadel', archetype: 'Oracle',           traits: ['opusLoyalist', 'highVolume'] },
  { name: 'The Focused',             house: 'Crystal Citadel', archetype: 'Single-Mind',      traits: ['opusLoyalist'] },
  { name: 'The Efficient',           house: 'Crystal Citadel', archetype: 'Cache Sage',       traits: ['cacheEfficient'] },
  { name: 'The Minimalist',          house: 'Crystal Citadel', archetype: 'Ascetic',          traits: ['lowToolCalls', 'strategist'] },
  { name: 'The Precise',             house: 'Crystal Citadel', archetype: 'Scalpel Wielder',  traits: ['smallEdits', 'highVolume'] },
  { name: 'The Sonnet Pragmatist',   house: 'Crystal Citadel', archetype: 'Balance Keeper',   traits: ['sonnetLoyalist'] },

  { name: 'The Deep Diver',          house: 'Abyss Hall',     archetype: 'Depth Walker',      traits: ['marathoner'] },
  { name: 'The Leviathan',           house: 'Abyss Hall',     archetype: 'Token Devourer',    traits: ['marathoner', 'highTokens'] },
  { name: 'The Philosopher',         house: 'Abyss Hall',     archetype: 'Deep Thinker',      traits: ['marathoner', 'strategist'] },
  { name: 'The Cave Dweller',        house: 'Abyss Hall',     archetype: 'Hermit Coder',      traits: ['marathoner', 'nightCoder'] },
  { name: 'The Whale',               house: 'Abyss Hall',     archetype: 'Cost Titan',        traits: ['highCost'] },
  { name: 'The Saga Writer',         house: 'Abyss Hall',     archetype: 'Epic Narrator',     traits: ['marathoner', 'architect'] },

  { name: 'The Code Wanderer',       house: 'Open Road',      archetype: 'Nomad',             traits: [] },
  { name: 'The Jack of All Trades',  house: 'Open Road',      archetype: 'Renaissance Dev',   traits: ['balanced'] },
  { name: 'The Drifter',             house: 'Open Road',      archetype: 'Roaming Coder',     traits: ['scattered'] },
  { name: 'The Explorer',            house: 'Open Road',      archetype: 'Pathfinder',        traits: ['modelDiverse', 'lowVolume'] },
  { name: 'The Newcomer',            house: 'Open Road',      archetype: 'Fresh Start',       traits: ['lowVolume'] },
  { name: 'The Comeback Kid',        house: 'Open Road',      archetype: 'Phoenix',           traits: ['hasGap', 'returnedStrong'] },

  { name: 'The Architect Supreme',   house: 'Iron Forge',     archetype: 'Master Builder',    traits: ['architect', 'highVolume', 'streakKing'] },
  { name: 'The Debug Lord',          house: 'Shadow Keep',    archetype: 'Error Slayer',      traits: ['debugger', 'highVolume', 'nightCoder'] },
  { name: 'The Full Stack',          house: 'Archive Tower',  archetype: 'Omni Mage',         traits: ['architect', 'tester', 'toolMaster'] },
  { name: 'The Night Machine',       house: 'Shadow Keep',    archetype: 'Dark Automaton',    traits: ['nightCoder', 'highVolume', 'sprinter'] },
  { name: 'The Perfectionist',       house: 'Crystal Citadel', archetype: 'Flawless One',     traits: ['tester', 'cacheEfficient', 'smallEdits'] },
];
