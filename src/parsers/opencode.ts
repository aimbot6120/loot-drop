/**
 * OpenCode SQLite Parser — reads ~/.local/share/opencode/opencode.db
 * Schema: session → message → part (data in JSON; part.type is json_extract'd from data)
 */
import Database from 'better-sqlite3';
import os from 'os';
import path from 'path';
import type { RawSession, ModelUsage, ToolCallRecord } from '../types/session.js';

interface MessageData {
  role?: string;
  modelID?: string;
  error?: unknown;
}

interface PartData {
  type: string;
  tool?: string;
  files?: string[];
  tokens?: { input?: number; output?: number; cache?: { read?: number; write?: number } };
  state?: { input?: Record<string, unknown> };
}

export function parseOpenCode(): RawSession[] {
  const dbPath = path.join(os.homedir(), '.local', 'share', 'opencode', 'opencode.db');
  let db: Database.Database | null = null;
  try {
    const fs = require('fs');
    if (!fs.existsSync(dbPath)) return [];
    db = new Database(dbPath, { readonly: true });
    return parseDatabase(db);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

function parseDatabase(db: Database.Database): RawSession[] {
  const tables = new Set(
    (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as Array<{ name: string }>)
      .map(r => r.name)
  );
  if (!tables.has('session') || !tables.has('message') || !tables.has('part')) return [];

  type SessionRow = { id: string; time_created: number; time_updated: number };
  type MessageRow = { id: string; session_id: string; time_created: number; data: string };
  type PartRow = { message_id: string; session_id: string; data: string };

  const sessions = db.prepare('SELECT id, time_created, time_updated FROM session').all() as SessionRow[];
  if (sessions.length === 0) return [];

  const allMessages = db.prepare('SELECT id, session_id, time_created, data FROM message').all() as MessageRow[];
  const allParts = db.prepare('SELECT message_id, session_id, data FROM part').all() as PartRow[];

  const messagesBySession = groupBy(allMessages, m => m.session_id);
  const partsByMessage = groupBy(allParts, p => p.message_id);

  const results: RawSession[] = [];

  for (const session of sessions) {
    const msgs = messagesBySession.get(session.id);
    if (!msgs || msgs.length === 0) continue;

    const startedAt = Math.min(session.time_created, ...msgs.map(m => m.time_created));
    const endedAt = Math.max(session.time_updated, ...msgs.map(m => m.time_created));

    let userMessages = 0;
    let assistantMessages = 0;
    let errorSignals = 0;

    for (const m of msgs) {
      let parsed: MessageData;
      try { parsed = JSON.parse(m.data); } catch { continue; }
      if (parsed.role === 'user') userMessages++;
      else if (parsed.role === 'assistant') {
        assistantMessages++;
        if (parsed.error) errorSignals++;
      }
    }

    let inputTokens = 0;
    let outputTokens = 0;
    let cacheReadTokens = 0;
    let cacheWriteTokens = 0;
    const modelUsage = new Map<string, { input: number; output: number; cacheRead: number; count: number }>();
    const toolCalls = new Map<string, number>();
    const filesEdited = new Set<string>();
    const filesCreated = new Set<string>();
    const filesRead = new Set<string>();

    for (const msg of msgs) {
      let msgData: MessageData;
      try { msgData = JSON.parse(msg.data); } catch { continue; }

      const msgParts = partsByMessage.get(msg.id) ?? [];
      let msgInput = 0, msgOutput = 0, msgCacheRead = 0, stepCount = 0;

      for (const rawPart of msgParts) {
        let pd: PartData;
        try { pd = JSON.parse(rawPart.data); } catch { continue; }

        switch (pd.type) {
          case 'step-finish': {
            const tk = pd.tokens;
            if (tk) {
              msgInput += tk.input ?? 0;
              msgOutput += tk.output ?? 0;
              msgCacheRead += tk.cache?.read ?? 0;
              inputTokens += tk.input ?? 0;
              outputTokens += tk.output ?? 0;
              cacheReadTokens += tk.cache?.read ?? 0;
              cacheWriteTokens += tk.cache?.write ?? 0;
            }
            stepCount++;
            break;
          }
          case 'tool': {
            if (pd.tool) toolCalls.set(pd.tool, (toolCalls.get(pd.tool) ?? 0) + 1);
            const inp = pd.state?.input;
            if (pd.tool === 'read' && inp?.filePath) filesRead.add(inp.filePath as string);
            if (pd.tool === 'write' && inp?.filePath) filesCreated.add(inp.filePath as string);
            break;
          }
          case 'patch': {
            pd.files?.forEach(f => filesEdited.add(f));
            break;
          }
        }
      }

      if (msgData.role === 'assistant' && msgData.modelID && (stepCount > 0 || msgInput > 0)) {
        const agg = modelUsage.get(msgData.modelID) ?? { input: 0, output: 0, cacheRead: 0, count: 0 };
        agg.input += msgInput;
        agg.output += msgOutput;
        agg.cacheRead += msgCacheRead;
        agg.count += stepCount || 1;
        modelUsage.set(msgData.modelID, agg);
      }
    }

    const allTouchedFiles = [...filesEdited, ...filesCreated, ...filesRead];
    const testFileCount = allTouchedFiles.filter(f =>
      /\.(test|spec)\.(ts|tsx|js|jsx|py)$/.test(f) || /\/(test|tests|__tests__|spec)\//.test(f)
    ).length;

    results.push({
      source: 'opencode',
      startedAt: new Date(startedAt),
      endedAt: new Date(endedAt),
      durationMinutes: (endedAt - startedAt) / 60000,
      messageCount: msgs.length,
      userMessageCount: userMessages,
      assistantMessageCount: assistantMessages,
      userMessageTokens: 0,
      assistantOutputTokens: outputTokens,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      modelsUsed: [...modelUsage.entries()].map(([model, a]) => ({
        model,
        inputTokens: a.input,
        outputTokens: a.output,
        cacheReadTokens: a.cacheRead,
        requestCount: a.count,
      })),
      toolCalls: [...toolCalls.entries()].map(([toolName, count]) => ({ toolName, count })),
      filesCreated: [...filesCreated],
      filesEdited: [...filesEdited],
      filesRead: [...filesRead],
      keywords: [],
      errorSignals,
      testFileCount,
      cwd: '',
      mcpServersUsed: [],
      subAgentSpawned: toolCalls.has('task'),
    });
  }

  return results;
}

function groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    const arr = map.get(key) ?? [];
    arr.push(item);
    map.set(key, arr);
  }
  return map;
}
