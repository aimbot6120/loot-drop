/**
 * Raw session data types — RULING_SPEC §2.1
 *
 * Every parser (Claude Code, OpenCode, Codex) produces an array of RawSession records.
 */

export interface RawSession {
  source: 'claude-code' | 'opencode' | 'codex';

  // Timing
  startedAt: Date;
  endedAt: Date | null; // null if session was abandoned / still running
  durationMinutes: number;

  // Messages
  messageCount: number;
  userMessageCount: number;
  assistantMessageCount: number;
  userMessageTokens: number; // total tokens across all user messages
  assistantOutputTokens: number; // total tokens Claude generated

  // Tokens
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;

  // Model usage
  modelsUsed: ModelUsage[]; // which models, how many tokens each

  // Tool calls
  toolCalls: ToolCallRecord[]; // every tool invocation in the session

  // Files
  filesCreated: string[]; // file paths created (Write tool)
  filesEdited: string[]; // file paths edited (Edit tool)
  filesRead: string[]; // file paths read (Read tool)

  // Content signals (extracted from messages, NOT the raw content)
  keywords: string[]; // extracted keyword signals (see §2.4)
  errorSignals: number; // count of error/stacktrace patterns found
  testFileCount: number; // count of test file patterns in files touched

  // Context
  cwd: string; // working directory of the session

  // Tool-specific metadata
  mcpServersUsed: string[]; // MCP server names invoked in this session
  subAgentSpawned: boolean; // whether Agent tool was used
}

export interface ModelUsage {
  model: string; // e.g., 'claude-opus-4', 'claude-haiku-4-5'
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  requestCount: number; // number of API calls with this model
}

export interface ToolCallRecord {
  toolName: string; // e.g., 'Edit', 'Bash', 'Write', 'Read', 'Agent'
  count: number; // aggregated count per tool per session
}

// NormalizedSession is defined in profile.ts (standalone, not extending RawSession)
// to avoid circular dependencies. Use the export from types/index.ts.
