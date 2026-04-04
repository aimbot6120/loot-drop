import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { RawSession, ModelUsage, ToolCallRecord } from '../types/session.js';

const CODEX_DIR = path.join(os.homedir(), '.codex');

interface ParsedRecord {
  [key: string]: unknown;
}

function extractDate(v: unknown): Date | null {
  if (v instanceof Date) return v;
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function collectJsonFiles(dir: string): string[] {
  const results: string[] = [];
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...collectJsonFiles(full));
      } else if (entry.name.endsWith('.json') || entry.name.endsWith('.jsonl')) {
        results.push(full);
      }
    }
  } catch {
    // skip unreadable dirs
  }
  return results;
}

function parseJsonl(content: string): ParsedRecord[] {
  const records: ParsedRecord[] = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      records.push(JSON.parse(trimmed));
    } catch {
      // skip bad lines
    }
  }
  return records;
}

function parseJson(content: string): ParsedRecord[] {
  try {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function extractModelUsage(records: ParsedRecord[]): ModelUsage[] {
  const map = new Map<string, ModelUsage>();
  for (const r of records) {
    const model = (r.model ?? r.model_id ?? '') as string;
    if (!model) continue;
    const existing = map.get(model) ?? { model, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, requestCount: 0 };
    existing.requestCount++;
    map.set(model, existing);
  }
  return [...map.values()];
}

function extractToolCalls(records: ParsedRecord[]): ToolCallRecord[] {
  const map = new Map<string, number>();
  for (const r of records) {
    const tools = (r.tool_calls ?? r.tools) as Array<{ name?: string; toolName?: string }> | undefined;
    if (!Array.isArray(tools)) continue;
    for (const t of tools) {
      const name = t.name ?? t.toolName ?? '';
      if (!name) continue;
      map.set(name, (map.get(name) ?? 0) + 1);
    }
  }
  return [...map.entries()].map(([toolName, count]) => ({ toolName, count }));
}

function buildSession(records: ParsedRecord[]): RawSession {
  let startedAt: Date | null = null;
  let endedAt: Date | null = null;
  let userMsgCount = 0;
  let assistantMsgCount = 0;

  for (const r of records) {
    const ts = extractDate(r.timestamp ?? r.created_at ?? r.startedAt);
    if (ts && (!startedAt || ts < startedAt)) startedAt = ts;
    if (ts && (!endedAt || ts > endedAt)) endedAt = ts;

    const role = (r.role as string) ?? '';
    if (role === 'user') userMsgCount++;
    else if (role === 'assistant') assistantMsgCount++;
  }

  const start = startedAt ?? new Date(0);
  const end = endedAt;
  const durationMin = end ? (end.getTime() - start.getTime()) / 60000 : 0;

  return {
    source: 'codex',
    startedAt: start,
    endedAt: end,
    durationMinutes: durationMin,
    messageCount: records.length,
    userMessageCount: userMsgCount,
    assistantMessageCount: assistantMsgCount,
    userMessageTokens: 0,
    assistantOutputTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    modelsUsed: extractModelUsage(records),
    toolCalls: extractToolCalls(records),
    filesCreated: [],
    filesEdited: [],
    filesRead: [],
    keywords: [],
    errorSignals: 0,
    testFileCount: 0,
    cwd: '',
    mcpServersUsed: [],
    subAgentSpawned: false,
  };
}

export function parseCodex(): RawSession[] {
  if (!fs.existsSync(CODEX_DIR)) return [];

  const files = collectJsonFiles(CODEX_DIR);
  const sessions: RawSession[] = [];

  for (const file of files) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      const records = file.endsWith('.jsonl') ? parseJsonl(content) : parseJson(content);
      if (records.length > 0) {
        sessions.push(buildSession(records));
      }
    } catch {
      // skip unreadable/unparseable files
    }
  }

  return sessions;
}
