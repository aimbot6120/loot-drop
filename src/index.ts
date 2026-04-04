#!/usr/bin/env node

/**
 * Loot Drop — Entry Point
 * npx loot-drop [--force] [--no-ai] [--debug]
 */

import React from 'react';
import { render } from 'ink';
import { parseClaudeCode, parseClaudeCodeSecondary } from './parsers/claude-code.js';
import { parseOpenCode } from './parsers/opencode.js';
import { parseCodex } from './parsers/codex.js';
import { mergeSessions } from './parsers/merger.js';
import { runEngine } from './engine/index.js';
import { generateFlavorText } from './llm/flavor-text.js';
import { fetchCardAssets } from './assets/fetcher.js';
import { renderCards } from './renderer/render.js';
import { checkCooldown, writeCooldown } from './utils/cooldown.js';
import { App } from './cli/App.js';

// ─── Parse CLI args ─────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const force = args.includes('--force');
const noAi = args.includes('--no-ai');
const debug = args.includes('--debug');

async function main() {
  // ─── Cooldown check ─────────────────────────────────────────────────────
  const cooldown = checkCooldown(force);
  if (!cooldown.allowed) {
    console.log(`⏳ Loot Drop was generated recently. ${cooldown.daysRemaining} days remaining.`);
    console.log('   Use --force to bypass the cooldown.');
    process.exit(0);
  }

  // ─── Parse sessions ─────────────────────────────────────────────────────
  console.log('🔍 Scanning for AI coding agents...\n');

  interface ScanResult { name: string; sessions: number }
  const scanResults: ScanResult[] = [];

  let claudeCodeSessions: ReturnType<typeof parseClaudeCode> = [];
  try {
    claudeCodeSessions = parseClaudeCode();
    scanResults.push({ name: 'Claude Code', sessions: claudeCodeSessions.length });
    if (debug) console.log(`  Claude Code: ${claudeCodeSessions.length} sessions`);
  } catch (e) {
    if (debug) console.log(`  Claude Code: error — ${e}`);
  }

  let openCodeSessions: ReturnType<typeof parseOpenCode> = [];
  try {
    openCodeSessions = parseOpenCode();
    if (openCodeSessions.length > 0) {
      scanResults.push({ name: 'OpenCode', sessions: openCodeSessions.length });
    }
    if (debug) console.log(`  OpenCode: ${openCodeSessions.length} sessions`);
  } catch (e) {
    if (debug) console.log(`  OpenCode: error — ${e}`);
  }

  let codexSessions: ReturnType<typeof parseCodex> = [];
  try {
    codexSessions = parseCodex();
    if (codexSessions.length > 0) {
      scanResults.push({ name: 'Codex', sessions: codexSessions.length });
    }
    if (debug) console.log(`  Codex: ${codexSessions.length} sessions`);
  } catch (e) {
    if (debug) console.log(`  Codex: error — ${e}`);
  }

  // ─── Merge sessions ─────────────────────────────────────────────────────
  const sessions = mergeSessions(claudeCodeSessions, openCodeSessions, codexSessions);
  const totalSessions = sessions.length;

  if (totalSessions < 10) {
    console.log(`\n❌ Not enough data. Found ${totalSessions} sessions (minimum: 10).`);
    console.log('   Use your CLI AI agent more, then try again!');
    process.exit(0);
  }

  console.log(`\n📊 ${totalSessions} total sessions found across ${scanResults.length} tool(s).\n`);

  // ─── Secondary data ─────────────────────────────────────────────────────
  const secondary = parseClaudeCodeSecondary();

  // ─── Run engine ─────────────────────────────────────────────────────────
  if (debug) console.log('⚙️  Running rule engine...');
  const { profile, cards, achievements } = runEngine(sessions, secondary);

  if (debug) {
    console.log(`  Identity: ${cards[0].tier} (${cards[0].title})`);
    console.log(`  Specialist: ${cards[1].tier} (${cards[1].title})`);
    console.log(`  Power: ${cards[2].tier} (${cards[2].title})`);
    console.log(`  Legends: ${cards[3].tier} (${cards[3].title})`);
    console.log(`  Temporal: ${cards[4].tier} (${cards[4].title})`);
    console.log(`  Achievements unlocked: ${achievements.filter(a => a.unlocked).length}/100`);
  }

  // ─── Parallel: LLM + Assets ────────────────────────────────────────────
  if (debug) console.log('🎨 Fetching assets and generating flavor text...');

  const [assets] = await Promise.all([
    fetchCardAssets(cards),
    generateFlavorText(cards, profile, noAi),
  ]);

  // ─── Render cards ───────────────────────────────────────────────────────
  if (debug) console.log('🖼️  Rendering cards...');
  const filePaths = await renderCards(cards, profile, assets, sessions);

  if (debug) {
    console.log('  Cards saved:');
    filePaths.forEach(fp => console.log(`    ${fp}`));
  }

  // ─── Write cooldown ────────────────────────────────────────────────────
  writeCooldown();

  // ─── Launch CLI reveal ─────────────────────────────────────────────────
  const { waitUntilExit } = render(
    React.createElement(App, {
      cards,
      profile,
      achievements,
      filePaths,
      scanResults,
    }),
  );

  await waitUntilExit();
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
