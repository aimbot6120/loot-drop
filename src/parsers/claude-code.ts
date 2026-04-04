/**
 * Claude Code JSONL Parser
 *
 * Scans ~/.claude/projects/ recursively for JSONL session files
 * and returns RawSession[] with all fields populated from real data.
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';
import type { RawSession, ModelUsage, ToolCallRecord } from '../types/session.js';

// ─── Keyword definitions ────────────────────────────────────────────────────

const KEYWORD_CATEGORIES: Record<string, string[]> = {
  feature: ['implement', 'add', 'create', 'build', 'new feature', 'support for'],
  debug:   ['fix', 'debug', 'error', 'bug', 'issue', 'crash', 'broken', 'not working', 'traceback', 'stack trace'],
  refactor: ['refactor', 'clean up', 'reorganize', 'restructure', 'simplify', 'optimize', 'rename'],
  test:    ['test', 'spec', 'coverage', 'unit test', 'integration test'],
  plan:    ['plan', 'design', 'architect', 'roadmap', 'spec', 'how should', 'what if'],
  docs:    ['document', 'readme', 'comment', 'docs', 'documentation'],
  deploy:  ['deploy', 'release', 'ci', 'cd', 'pipeline', 'production', 'staging'],
};

const ERROR_PATTERNS = /\berror\b|\bError:|stack trace|TypeError|ReferenceError|SyntaxError|failed|exception/i;
const TEST_FILE_PATTERN = /\.(test|spec)\.|[_-](test|spec)\./;

// ─── Types ──────────────────────────────────────────────────────────────────

interface ParsedLine {
  type: string;
  subtype?: string;
  isMeta?: boolean;
  timestamp?: string;
  cwd?: string;
  message?: {
    model?: string;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
    };
    content?: unknown;
  };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function safeReadJSONL(filePath: string): ParsedLine[] {
  try {
    const raw = readFileSync(filePath, 'utf-8');
    const lines: ParsedLine[] = [];
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      try {
        lines.push(JSON.parse(line));
      } catch {
        // best-effort: malformed JSONL lines are silently skipped
      }
    }
    return lines;
  } catch {
    return [];
  }
}

function extractUserText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const block of content) {
      if (isObject(block)) {
        if (block.type === 'tool_result') continue;
        if (typeof block.text === 'string') parts.push(block.text);
      }
    }
    return parts.join(' ');
  }
  return '';
}

function extractAssistantText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const block of content) {
      if (isObject(block) && typeof block.text === 'string') {
        parts.push(block.text);
      }
    }
    return parts.join(' ');
  }
  return '';
}

function extractKeywords(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const [category, keywords] of Object.entries(KEYWORD_CATEGORIES)) {
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        found.push(category);
        break;
      }
    }
  }
  return [...new Set(found)];
}

function countErrorSignals(text: string): number {
  const matches = text.match(ERROR_PATTERNS);
  return matches ? matches.length : 0;
}

function isTestFile(filePath: string): boolean {
  return TEST_FILE_PATTERN.test(filePath);
}

// ─── Session parsing ────────────────────────────────────────────────────────

interface Accumulator {
  startedAt: Date | null;
  endedAt: Date | null;
  userMessageCount: number;
  assistantMessageCount: number;
  userMessageTokens: number;
  assistantOutputTokens: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  modelMap: Map<string, { inputTokens: number; outputTokens: number; cacheReadTokens: number; requestCount: number }>;
  toolCallMap: Map<string, number>;
  filesCreated: Set<string>;
  filesEdited: Set<string>;
  filesRead: Set<string>;
  mcpServers: Set<string>;
  subAgentSpawned: boolean;
  userTexts: string[];
  errorSignals: number;
  totalDurationMs: number;
  cwd: string;
}

function createAccumulator(): Accumulator {
  return {
    startedAt: null,
    endedAt: null,
    userMessageCount: 0,
    assistantMessageCount: 0,
    userMessageTokens: 0,
    assistantOutputTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    modelMap: new Map(),
    toolCallMap: new Map(),
    filesCreated: new Set(),
    filesEdited: new Set(),
    filesRead: new Set(),
    mcpServers: new Set(),
    subAgentSpawned: false,
    userTexts: [],
    errorSignals: 0,
    totalDurationMs: 0,
    cwd: '',
  };
}

function processLine(acc: Accumulator, line: ParsedLine): void {
  if (line.isMeta) return;

  // Extract cwd from the first line that has it
  if (!acc.cwd && line.cwd) {
    acc.cwd = line.cwd;
  }

  if (line.timestamp) {
    const ts = new Date(line.timestamp);
    if (!isNaN(ts.getTime())) {
      if (!acc.startedAt || ts < acc.startedAt) acc.startedAt = ts;
      if (!acc.endedAt || ts > acc.endedAt) acc.endedAt = ts;
    }
  }

  switch (line.type) {
    case 'assistant': {
      acc.assistantMessageCount++;
      const msg = line.message;
      if (!msg) break;

      if (msg.model) {
        const usage = msg.usage;
        const inTok = usage?.input_tokens ?? 0;
        const outTok = usage?.output_tokens ?? 0;
        const cacheRead = usage?.cache_read_input_tokens ?? 0;
        const cacheWrite = usage?.cache_creation_input_tokens ?? 0;

        acc.inputTokens += inTok + cacheRead;
        acc.outputTokens += outTok;
        acc.cacheReadTokens += cacheRead;
        acc.cacheWriteTokens += cacheWrite;
        acc.assistantOutputTokens += outTok;

        const existing = acc.modelMap.get(msg.model);
        if (existing) {
          existing.inputTokens += inTok + cacheRead;
          existing.outputTokens += outTok;
          existing.cacheReadTokens += cacheRead;
          existing.requestCount++;
        } else {
          acc.modelMap.set(msg.model, {
            inputTokens: inTok + cacheRead,
            outputTokens: outTok,
            cacheReadTokens: cacheRead,
            requestCount: 1,
          });
        }
      }

      if (Array.isArray(msg.content)) {
        for (const block of msg.content) {
          if (!isObject(block) || block.type !== 'tool_use') continue;
          const toolName = typeof block.name === 'string' ? block.name : 'Unknown';
          acc.toolCallMap.set(toolName, (acc.toolCallMap.get(toolName) || 0) + 1);

          const input = block.input;
          if (isObject(input) && typeof input.file_path === 'string') {
            const fp = input.file_path;
            if (toolName === 'Write') acc.filesCreated.add(fp);
            else if (toolName === 'Edit') acc.filesEdited.add(fp);
            else if (toolName === 'Read') acc.filesRead.add(fp);
          }

          if (toolName.startsWith('mcp__')) {
            const parts = toolName.split('__');
            if (parts.length >= 2) acc.mcpServers.add(parts[1]);
          }

          if (toolName === 'Agent' || toolName === 'Task') {
            acc.subAgentSpawned = true;
          }
        }

        const text = extractAssistantText(msg.content);
        if (text) acc.errorSignals += countErrorSignals(text);
      }
      break;
    }

    case 'user': {
      acc.userMessageCount++;
      const msg = line.message;
      if (!msg) break;

      const text = extractUserText(msg.content);
      if (text) {
        const snippet = text.substring(0, 200);
        acc.userTexts.push(snippet);
        acc.errorSignals += countErrorSignals(snippet);

        // chars / 4 token estimation
        acc.userMessageTokens += Math.ceil(text.length / 4);
      }

      if (Array.isArray(msg.content)) {
        for (const block of msg.content) {
          if (isObject(block) && block.type === 'tool_result') {
            // already tracked from the tool_use side
          }
        }
      }
      break;
    }

    case 'system': {
      if (line.subtype === 'turn_duration') {
        const raw = line as unknown as Record<string, unknown>;
        if (typeof raw.durationMs === 'number') {
          acc.totalDurationMs += raw.durationMs as number;
        }
      }
      break;
    }
  }
}

function buildSession(acc: Accumulator): RawSession {
  const modelsUsed: ModelUsage[] = [];
  for (const [model, data] of acc.modelMap) {
    modelsUsed.push({
      model,
      inputTokens: data.inputTokens,
      outputTokens: data.outputTokens,
      cacheReadTokens: data.cacheReadTokens,
      requestCount: data.requestCount,
    });
  }

  const toolCalls: ToolCallRecord[] = [];
  for (const [toolName, count] of acc.toolCallMap) {
    toolCalls.push({ toolName, count });
  }

  const allFiles = [...acc.filesCreated, ...acc.filesEdited, ...acc.filesRead];
  const testFileCount = allFiles.filter(f => isTestFile(basename(f))).length;

  const allText = acc.userTexts.join(' ');
  const keywords = extractKeywords(allText);

  const startedAt = acc.startedAt ?? new Date(0);
  const endedAt = acc.endedAt;
  const durationMinutes =
    acc.totalDurationMs > 0
      ? acc.totalDurationMs / 60000
      : endedAt && startedAt
        ? (endedAt.getTime() - startedAt.getTime()) / 60000
        : 0;

  return {
    source: 'claude-code',
    startedAt,
    endedAt,
    durationMinutes,
    messageCount: acc.userMessageCount + acc.assistantMessageCount,
    userMessageCount: acc.userMessageCount,
    assistantMessageCount: acc.assistantMessageCount,
    userMessageTokens: acc.userMessageTokens,
    assistantOutputTokens: acc.assistantOutputTokens,
    inputTokens: acc.inputTokens,
    outputTokens: acc.outputTokens,
    cacheReadTokens: acc.cacheReadTokens,
    cacheWriteTokens: acc.cacheWriteTokens,
    modelsUsed,
    toolCalls,
    filesCreated: [...acc.filesCreated],
    filesEdited: [...acc.filesEdited],
    filesRead: [...acc.filesRead],
    keywords,
    errorSignals: acc.errorSignals,
    testFileCount,
    cwd: acc.cwd,
    mcpServersUsed: [...acc.mcpServers],
    subAgentSpawned: acc.subAgentSpawned,
  };
}

// ─── Directory walking ──────────────────────────────────────────────────────

interface SessionEntry {
  mainFile: string;
  subagentFiles: string[];
}

function discoverSessions(projectsDir: string): Map<string, SessionEntry> {
  const sessions = new Map<string, SessionEntry>();

  let projectDirs: string[];
  try {
    projectDirs = readdirSync(projectsDir).map(d => join(projectsDir, d));
  } catch {
    return sessions;
  }

  for (const projectDir of projectDirs) {
    let entries: string[];
    try {
      entries = readdirSync(projectDir);
    } catch {
      continue;
    }

    for (const entry of entries) {
      const fullPath = join(projectDir, entry);

      if (entry.endsWith('.jsonl')) {
        const id = entry.replace('.jsonl', '');
        if (!sessions.has(id)) {
          sessions.set(id, { mainFile: fullPath, subagentFiles: [] });
        }
        continue;
      }

      try {
        const stat = statSync(fullPath);
        if (!stat.isDirectory()) continue;

        const innerFile = join(fullPath, `${entry}.jsonl`);
        let mainFile: string | null = null;

        if (existsSync(innerFile)) {
          mainFile = innerFile;
        } else {
          const dirEntries = readdirSync(fullPath);
          const jsonlFile = dirEntries.find(e => e.endsWith('.jsonl'));
          if (jsonlFile) {
            mainFile = join(fullPath, jsonlFile);
          }
        }

        const subagentFiles: string[] = [];
        const subagentDir = join(fullPath, 'subagents');
        try {
          const saEntries = readdirSync(subagentDir);
          for (const sa of saEntries) {
            if (sa.endsWith('.jsonl')) {
              subagentFiles.push(join(subagentDir, sa));
            }
          }
        } catch {
          // intentionally empty — subagents dir may not exist
        }

        if (mainFile) {
          if (!sessions.has(entry)) {
            sessions.set(entry, { mainFile, subagentFiles });
          } else {
            // Merge subagents if session already exists from flat file
            const existing = sessions.get(entry)!;
            existing.subagentFiles.push(...subagentFiles);
          }
        }
      } catch {
        continue;
      }
    }
  }

  return sessions;
}

// ─── Main parser ────────────────────────────────────────────────────────────

export function parseClaudeCode(): RawSession[] {
  const claudeDir = join(homedir(), '.claude');
  const projectsDir = join(claudeDir, 'projects');

  const sessionEntries = discoverSessions(projectsDir);
  const results: RawSession[] = [];

  for (const [, entry] of sessionEntries) {
    const lines = safeReadJSONL(entry.mainFile);
    if (lines.length === 0) continue;

    const acc = createAccumulator();

    // Process main session
    for (const line of lines) {
      processLine(acc, line);
    }

    // Process subagent files — merge into parent
    for (const saFile of entry.subagentFiles) {
      const saLines = safeReadJSONL(saFile);
      acc.subAgentSpawned = true; // subagent dir existence means spawning
      for (const line of saLines) {
        processLine(acc, line);
      }
    }

    // Skip sessions with zero messages (empty/corrupt)
    if (acc.userMessageCount + acc.assistantMessageCount === 0) continue;

    results.push(buildSession(acc));
  }

  return results;
}

// ─── Secondary data ─────────────────────────────────────────────────────────

export interface ClaudeCodeSecondary {
  mcpServersConfigured: number;
  customCommandCount: number;
  customSkillCount: number;
  claudeMdWordCount: number;
  defaultModel?: string;
}

export function parseClaudeCodeSecondary(): ClaudeCodeSecondary {
  const claudeDir = join(homedir(), '.claude');
  const projectsDir = join(claudeDir, 'projects');
  const result: ClaudeCodeSecondary = {
    mcpServersConfigured: 0,
    customCommandCount: 0,
    customSkillCount: 0,
    claudeMdWordCount: 0,
  };

  // 1. Default model from settings.json
  try {
    const settings = JSON.parse(readFileSync(join(claudeDir, 'settings.json'), 'utf-8'));
    if (typeof settings.model === 'string') {
      result.defaultModel = settings.model;
    }
  } catch {
    // No settings file — fine
  }

  // 2. MCP server count from ~/.claude/.mcp.json or project-level .mcp.json
  const mcpPaths = [join(claudeDir, '.mcp.json')];
  try {
    const projectDirs = readdirSync(projectsDir);
    for (const pd of projectDirs) {
      const projectMcp = join(projectsDir, pd, '.mcp.json');
      if (existsSync(projectMcp)) mcpPaths.push(projectMcp);
    }
  } catch {
    // no projects dir
  }

  const allMcpServers = new Set<string>();
  for (const mp of mcpPaths) {
    try {
      const mcp = JSON.parse(readFileSync(mp, 'utf-8'));
      if (isObject(mcp.mcpServers)) {
        for (const key of Object.keys(mcp.mcpServers)) {
          allMcpServers.add(key);
        }
      }
    } catch {
      // skip
    }
  }
  result.mcpServersConfigured = allMcpServers.size;

  // 3. Custom command count from ~/.claude/commands/*.md
  try {
    const cmdDir = join(claudeDir, 'commands');
    const cmds = readdirSync(cmdDir);
    result.customCommandCount = cmds.filter(f => f.endsWith('.md')).length;
  } catch {
    // No commands dir
  }

  // 4. Skills count from projects/*/skills/
  let skillCount = 0;
  try {
    const projectDirs = readdirSync(projectsDir);
    for (const pd of projectDirs) {
      const skillsDir = join(projectsDir, pd, 'skills');
      try {
        const entries = readdirSync(skillsDir);
        skillCount += entries.length;
      } catch {
        // no skills dir
      }
    }
  } catch {
    // no projects dir
  }
  result.customSkillCount = skillCount;

  // 5. CLAUDE.md word count
  let totalWords = 0;
  try {
    const projectDirs = readdirSync(projectsDir);
    for (const pd of projectDirs) {
      const mdPath = join(projectsDir, pd, 'CLAUDE.md');
      try {
        const content = readFileSync(mdPath, 'utf-8');
        totalWords += content.split(/\s+/).filter(Boolean).length;
      } catch {
        // no CLAUDE.md
      }
    }
  } catch {
    // no projects dir
  }
  result.claudeMdWordCount = totalWords;

  return result;
}
