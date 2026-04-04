/**
 * User profile types — RULING_SPEC §5
 * 150+ derived metrics from merged, weighted session data.
 */

export interface UserProfile {
  // ── Session-level aggregates ──
  totalSessions: number;
  totalDurationMinutes: number;
  avgSessionDuration: number;
  medianSessionDuration: number;
  longestSessionDuration: number;
  longestSessionDate: Date;
  longestSessionTokens: number;
  shortestSessionDuration: number;

  // ── Token aggregates ──
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheReadTokens: number;
  totalCacheWriteTokens: number;
  totalTokens: number; // input + output
  cacheHitRate: number; // cacheRead / (cacheRead + input - cacheRead)
  outputInputRatio: number; // output / input
  avgTokensPerSession: number;
  maxSessionTokens: number; // highest token count in a single session
  maxSessionTokensDate: Date;

  // ── Cost ──
  estimatedTotalCost: number; // USD, time-aware pricing
  costByModel: Map<string, number>; // model → USD
  avgDailyCost: number;
  maxDailyCost: number;

  // ── Model usage ──
  modelsUsed: string[]; // unique model names
  modelCount: number;
  dominantModel: string; // model with most tokens
  dominantModelPercent: number; // % of tokens on dominant model
  modelDistribution: Map<string, number>; // model → % of total tokens

  // ── Tool usage ──
  toolCallTotal: number;
  toolCallsByName: Map<string, number>; // toolName → total count
  dominantTool: string;
  dominantToolCount: number;
  avgToolCallsPerSession: number;
  sessionsWithSubAgents: number;

  // ── File activity ──
  totalFilesCreated: number;
  totalFilesEdited: number;
  totalFilesRead: number;
  uniqueFilesCreated: number; // deduplicated paths
  uniqueFilesEdited: number;
  avgEditSizeEstimate: number; // if available from tool args

  // ── MCP / Config ──
  mcpServersConfigured: number; // from .mcp.json
  mcpServersUsed: string[]; // unique MCPs actually invoked in sessions
  mcpServerCount: number;
  customCommandCount: number; // from commands/
  customSkillCount: number; // from skills/
  claudeMdWordCount: number; // CLAUDE.md size

  // ── Messages ──
  totalMessages: number;
  totalUserMessages: number;
  totalAssistantMessages: number;
  avgUserMessageTokens: number;
  maxUserMessageTokens: number; // longest single user prompt
  maxAssistantResponseTokens: number; // longest single assistant response
  maxUserPromptDate: Date;
  maxUserPromptOutputGenerated: number; // how much output the best prompt triggered

  // ── Temporal ──
  firstSessionDate: Date;
  lastSessionDate: Date;
  periodDays: number; // lastSession - firstSession
  activeDays: number; // unique calendar days with >= 1 session
  activeDaysList: Date[]; // the actual dates
  currentStreak: number; // consecutive days ending at lastSessionDate
  longestStreak: number; // longest consecutive active day run
  longestStreakStart: Date;
  longestStreakEnd: Date;

  // Time of day distribution
  hourDistribution: number[]; // 24 slots: sessions per hour (0-23)
  peakHour: number; // hour with most sessions
  peakHourPercent: number; // % of sessions in peak hour

  // Day of week distribution
  weekdayDistribution: number[]; // 7 slots: sessions per weekday (0=Sun, 6=Sat)
  peakWeekday: number; // weekday with most sessions
  peakWeekdayName: string; // "Monday", "Tuesday", etc.
  weekendPercent: number; // % of sessions on Sat+Sun
  weekdayPercent: number; // % on Mon-Fri

  // Late night
  lateNightSessions: number; // sessions started between 11pm–4am
  lateNightDays: number; // unique days with late-night sessions

  // Monthly breakdown
  monthlySessionCounts: number[]; // 6 slots for 6 months
  monthlyTokenCounts: number[]; // 6 slots
  monthOverMonthGrowth: number; // (last month - first month) / first month
  bestMonth: number; // month index (0-5) with most sessions
  worstMonth: number;

  // Daily patterns
  maxSessionsInOneDay: number;
  maxSessionsDayDate: Date;
  sessionsPerDayAvg: number;

  // ── Specialist classification ──
  sessionClassifications: Map<string, number>; // class → session count
  primaryClass: string;
  secondaryClass: string;
  classDistribution: number[]; // [architect%, debugger%, strategist%, janitor%, tester%]

  // ── Sources ──
  sourcesUsed: string[]; // ['claude-code', 'opencode', 'codex']
  sourceCount: number;
  primarySource: string; // source with most sessions
}

/**
 * Normalized session — RULING_SPEC §3
 * Extends RawSession with completeness scoring.
 */
export interface NormalizedSession {
  source: 'claude-code' | 'opencode' | 'codex';
  startedAt: Date;
  endedAt: Date | null;
  durationMinutes: number;
  messageCount: number;
  userMessageCount: number;
  assistantMessageCount: number;
  userMessageTokens: number;
  assistantOutputTokens: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  modelsUsed: import('./session').ModelUsage[];
  toolCalls: import('./session').ToolCallRecord[];
  filesCreated: string[];
  filesEdited: string[];
  filesRead: string[];
  keywords: string[];
  errorSignals: number;
  testFileCount: number;
  cwd: string;
  mcpServersUsed: string[];
  subAgentSpawned: boolean;
  completeness: number; // 0.0 to 1.0 — how many fields are real vs estimated
  sourceWeight: number; // assigned in Step 3 (merge)
}
