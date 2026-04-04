# Ruling Engine Spec — Loot Drop

The ruling engine is the core brain of Loot Drop. It takes raw parsed data from CLI agents and produces 5 card assignments + achievement evaluations.

```text
Parsed Data → Unified Profile → 5 Scorers → 5 Card Assignments
                                    ↓
                          Achievement Evaluator → Holographic flags
```

---

## 1. Pipeline Overview

The ruling engine executes in this exact order:

```text
Step 1: EXTRACT     Raw files → Structured session records
Step 2: NORMALIZE   Per-tool records → Unified schema
Step 3: MERGE       Multi-tool unified records → Single profile
Step 4: AGGREGATE   Single profile → Derived metrics (150+ data points)
Step 5: SCORE       Derived metrics → 5 independent composite scores (0–100)
Step 6: MAP         Composite scores → Card index (1–20) + rarity tier
Step 7: ACHIEVE     Derived metrics → Achievement flags → Holographic probability
Step 8: SELECT      Scores + metrics → Ability titles, stat values, card content
Step 9: OUTPUT      CardAssignment[5] ready for renderer
```

**Performance target:** Steps 1-9 complete in < 1 second (excluding file I/O from Step 1).

---

## 2. Step 1 — EXTRACT

### 2.1 Raw Session Record

Every parser (Claude Code, OpenCode, Codex) produces an array of `RawSession` records:

```typescript
interface RawSession {
  source: 'claude-code' | 'opencode' | 'codex';

  // Timing
  startedAt: Date;
  endedAt: Date | null;          // null if session was abandoned
  durationMinutes: number;

  // Messages
  messageCount: number;
  userMessageCount: number;
  assistantMessageCount: number;
  userMessageTokens: number;     // total tokens across all user messages
  assistantOutputTokens: number; // total tokens Claude generated

  // Tokens
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;

  // Model usage
  modelsUsed: ModelUsage[];      // which models, how many tokens each

  // Tool calls
  toolCalls: ToolCallRecord[];   // every tool invocation in the session

  // Files
  filesCreated: string[];        // file paths created (Write tool)
  filesEdited: string[];         // file paths edited (Edit tool)
  filesRead: string[];           // file paths read (Read tool)

  // Content signals (extracted from messages, NOT the raw content)
  keywords: string[];            // extracted keyword signals (see §2.4)
  errorSignals: number;          // count of error/stacktrace patterns found
  testFileCount: number;         // count of test file patterns in files touched

  // Tool-specific metadata
  mcpServersUsed: string[];      // MCP server names invoked in this session
  subAgentSpawned: boolean;      // whether Agent tool was used
}

interface ModelUsage {
  model: string;                 // e.g., 'claude-opus-4', 'claude-haiku-4-5'
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  requestCount: number;          // number of API calls with this model
}

interface ToolCallRecord {
  toolName: string;              // e.g., 'Edit', 'Bash', 'Write', 'Read', 'Agent'
  count: number;                 // aggregated count per tool per session
}
```

### 2.2 Claude Code Parser

**Source:** `~/.claude/projects/` — JSONL files

#### Directory Structure

```text
~/.claude/
├── projects/
│   └── -Users-username-path-to-project/        # Path-encoded project dir
│       ├── {session-uuid}.jsonl                 # Main session file
│       ├── {session-uuid}/
│       │   ├── subagents/
│       │   │   └── agent-{agent-id}.jsonl       # Subagent sessions
│       │   └── tool-results/                    # Large tool output files
│       └── CLAUDE.md                            # Project rules file
├── settings.json                                # Global user settings
├── history.jsonl                                # Command history
├── sessions/                                    # Session metadata
└── commands/                                    # Custom slash commands
```

**Project directory naming:** Path-encoded — `/Users/foo/my-project` becomes `-Users-foo-my-project`

#### JSONL Line Schema

Each line is a complete JSON object. The `type` field determines the structure:

```typescript
// Top-level line discriminator
type JournalLine =
  | UserMessage
  | AssistantMessage
  | SystemMessage
  | AttachmentMessage
  | FileHistorySnapshot
  | PermissionModeChange
  | LastPrompt;

// Common fields on every line
interface BaseLine {
  type: string;
  uuid: string;
  timestamp: string;           // ISO-8601: "2026-04-03T20:59:29.132Z"
  sessionId: string;           // UUID — same for all lines in one session
  cwd: string;                 // working directory
  version: string;             // Claude Code version, e.g., "2.1.91"
  gitBranch: string;           // current git branch
  slug: string;                // human-readable session slug
  userType: 'external';
  entrypoint: 'cli';
  parentUuid: string | null;
  isSidechain: boolean;        // true = subagent message
}
```

#### Assistant Message (where all the metrics live)

```typescript
interface AssistantMessage extends BaseLine {
  type: 'assistant';
  requestId: string;           // "req_..." — Anthropic API request ID
  message: {
    model: string;             // "claude-opus-4-6", "claude-sonnet-4-6", etc.
    id: string;                // "msg_..." — message ID
    type: 'message';
    role: 'assistant';
    content: ContentBlock[];   // text, tool_use, thinking blocks
    stop_reason: 'end_turn' | 'tool_use' | null;

    // ★ TOKEN AND COST DATA — the critical extraction point
    usage: {
      input_tokens: number;
      output_tokens: number;
      cache_creation_input_tokens: number;
      cache_read_input_tokens: number;
      cache_creation: {
        ephemeral_5m_input_tokens: number;
        ephemeral_1h_input_tokens: number;
      };
      service_tier: 'standard' | 'batch';
      server_tool_use: {
        web_search_requests: number;
        web_fetch_requests: number;
      };
    };
  };
}

type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'thinking'; thinking: string; signature: string };
```

#### User Message

```typescript
interface UserMessage extends BaseLine {
  type: 'user';
  promptId: string;
  permissionMode: 'plan' | 'normal';
  message: {
    role: 'user';
    content: string | Array<
      | { type: 'text'; text: string }
      | { type: 'tool_result'; tool_use_id: string; content: string | ContentBlock[]; is_error: boolean }
    >;
  };
}
```

#### System Message (turn duration tracking)

```typescript
interface SystemMessage extends BaseLine {
  type: 'system';
  subtype: 'turn_duration' | 'local_command';
  content: string;
  level: 'info' | 'error' | 'warning';
  durationMs?: number;         // ★ turn duration in ms — useful for session pacing
  messageCount?: number;
  isMeta: boolean;
}
```

#### Extraction Algorithm

```text
FUNCTION parseClaudeCodeSession(filePath: string) → RawSession:
  session = new RawSession(source: 'claude-code')
  modelAccumulator = Map<string, ModelUsage>()
  toolAccumulator = Map<string, number>()

  FOR each line in readLines(filePath):
    obj = JSON.parse(line)
    IF obj is malformed → SKIP (best-effort)

    SWITCH obj.type:

      CASE 'assistant':
        session.assistantMessageCount++
        model = obj.message.model
        usage = obj.message.usage

        // ★ Accumulate token counts from usage block
        session.inputTokens += usage.input_tokens + usage.cache_creation_input_tokens
        session.outputTokens += usage.output_tokens
        session.cacheReadTokens += usage.cache_read_input_tokens
        session.cacheWriteTokens += usage.cache_creation_input_tokens

        // ★ Per-model accumulation
        IF model NOT IN modelAccumulator:
          modelAccumulator[model] = { model, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, requestCount: 0 }
        modelAccumulator[model].inputTokens += usage.input_tokens + usage.cache_creation_input_tokens
        modelAccumulator[model].outputTokens += usage.output_tokens
        modelAccumulator[model].cacheReadTokens += usage.cache_read_input_tokens
        modelAccumulator[model].requestCount++

        // ★ Extract tool calls from content blocks
        FOR each block in obj.message.content:
          IF block.type == 'tool_use':
            toolName = block.name
            toolAccumulator[toolName] = (toolAccumulator[toolName] ?? 0) + 1

            // File tracking
            IF toolName == 'Write' AND block.input.file_path:
              session.filesCreated.push(block.input.file_path)
            IF toolName == 'Edit' AND block.input.file_path:
              session.filesEdited.push(block.input.file_path)
            IF toolName == 'Read' AND block.input.file_path:
              session.filesRead.push(block.input.file_path)
            IF toolName == 'Agent':
              session.subAgentSpawned = true

            // ★ MCP detection: tool names follow "mcp__server__tool" pattern
            IF toolName.startsWith('mcp__'):
              serverName = toolName.split('__')[1]  // e.g., "mcp__github__search" → "github"
              session.mcpServersUsed.addUnique(serverName)

        // Timestamps
        IF NOT session.startedAt OR obj.timestamp < session.startedAt:
          session.startedAt = obj.timestamp
        IF NOT session.endedAt OR obj.timestamp > session.endedAt:
          session.endedAt = obj.timestamp

      CASE 'user':
        session.userMessageCount++
        content = obj.message.content
        text = (typeof content === 'string') ? content : extractTextFromBlocks(content)
        session.userMessageTokens += estimateTokens(text)  // chars / 4
        extractKeywords(text, session)  // see §2.4

      CASE 'system':
        IF obj.subtype == 'turn_duration':
          // Track turn durations for session pacing analysis
          session.turnDurations.push(obj.durationMs)

  // Finalize
  session.messageCount = session.userMessageCount + session.assistantMessageCount
  session.durationMinutes = (session.endedAt - session.startedAt) / 60000
  session.modelsUsed = Array.from(modelAccumulator.values())
  session.toolCalls = Array.from(toolAccumulator.entries()).map(([name, count]) => ({ toolName: name, count }))

  RETURN session
```

#### Secondary Data Extraction

```text
FROM ~/.claude/settings.json:
  → Default model preference
  → Custom settings
  → Permission mode preferences

FROM ~/.claude/.mcp.json OR project-level .mcp.json:
  → List of configured MCP servers: parse "mcpServers" key
  → Each entry: { name, command, args[], env? }
  → Total MCP count = Object.keys(mcpServers).length

FROM ~/.claude/commands/:
  → Count of .md files = custom command count

FROM ~/.claude/projects/*/skills/:
  → Count of skill files defined

FROM ~/.claude/projects/*/CLAUDE.md:
  → Word count = content.split(/\s+/).length

FROM ~/.claude/history.jsonl:
  → Historical session slugs and timestamps (for gap detection)
```

#### Subagent Handling

Sessions with subagents have nested JSONL files in `{session-id}/subagents/`. These are parsed as separate sessions with `isSidechain: true`, then **merged into the parent session's metrics** (not counted as separate sessions):

```text
FOR each subagent file in {session-id}/subagents/*.jsonl:
  subSession = parseClaudeCodeSession(subagentFile)
  parentSession.inputTokens += subSession.inputTokens
  parentSession.outputTokens += subSession.outputTokens
  parentSession.toolCalls = mergeToolCalls(parentSession.toolCalls, subSession.toolCalls)
  // Don't increment messageCount — subagent messages are auxiliary
  // DO track subAgentSpawned = true
```

### 2.3 OpenCode Parser

**Source:** `~/.local/share/opencode/storage/session_diff/` — JSON files

```text
FOR each .json file in storage/session_diff/
  Parse JSON structure
  Extract available fields into RawSession
  Fields not available in OpenCode → set to 0 or empty array
```

**Available fields from OpenCode JSON exports:**
- Session timestamps (start, end)
- Message counts
- Tool call names and counts
- File paths from diffs

**Not available (set to defaults):**
- Token counts (estimated from message lengths)
- Model usage details (may not be exposed)
- Cache metrics (not tracked)

### 2.4 Keyword Extraction

Keywords are extracted from user messages to classify session intent. This is NOT full content analysis — it's pattern matching on specific signal words.

**Keyword categories:**

| Category | Keywords | Notes |
|----------|----------|-------|
| `feature` | "add", "create", "build", "implement", "new feature", "scaffold", "set up", "integrate", "make a", "write a", "generate" | Broadest category — default for creative tasks |
| `debug` | "fix", "bug", "error", "broken", "crash", "failing", "stack trace", "debug", "not working", "undefined", "null", "exception", "segfault", "panic", "traceback" | Includes language-specific error terms |
| `refactor` | "refactor", "cleanup", "clean up", "simplify", "restructure", "move", "rename", "extract", "split", "combine", "consolidate", "reorganize", "migrate" | Distinguishes from feature work by absence of "new" |
| `test` | "test", "spec", "coverage", "assert", "expect", "mock", "stub", "jest", "vitest", "pytest", "describe", "it(", "should", "unit test", "e2e", "integration test" | Includes framework-specific terms |
| `plan` | "plan", "design", "architect", "think about", "strategy", "approach", "review", "evaluate", "compare", "trade-off", "pros and cons", "brainstorm", "RFC", "ADR" | Planning/strategy sessions |
| `docs` | "document", "readme", "comment", "docstring", "jsdoc", "explain", "annotate" | Subcategory — maps to strategist bucket |
| `deploy` | "deploy", "CI", "CD", "pipeline", "docker", "kubernetes", "terraform", "infra" | Subcategory — maps to architect bucket |

**Extraction method:**

```text
FOR each user message in session:
  lowercase the first 200 characters (don't scan full message — performance)
  FOR each keyword category:
    IF any keyword found → add category to session.keywords[]
  
  Scan for error patterns:
    IF contains "error", "Error:", "stack trace", "TypeError", "failed" → errorSignals++
  
  Scan for test file patterns in tool arguments:
    IF file path matches *.test.*, *.spec.*, *_test.*, *_spec.* → testFileCount++
```

---

## 3. Step 2 — NORMALIZE

Each tool's parser produces `RawSession[]` but with varying data richness. Normalization assigns a **completeness score** to each session.

```typescript
interface NormalizedSession extends RawSession {
  completeness: number;   // 0.0 to 1.0 — how many fields are real vs estimated
  sourceWeight: number;   // assigned in Step 3
}
```

**Completeness calculation:**

```text
fields_present = 0
fields_possible = 15  // total scorable fields

IF inputTokens > 0           → fields_present++
IF outputTokens > 0          → fields_present++
IF cacheReadTokens > 0       → fields_present++
IF modelsUsed.length > 0     → fields_present++
IF toolCalls.length > 0      → fields_present++
IF filesCreated.length > 0   → fields_present++
IF filesEdited.length > 0    → fields_present++
IF keywords.length > 0       → fields_present++
IF durationMinutes > 0       → fields_present++
IF userMessageTokens > 0     → fields_present++
IF assistantOutputTokens > 0 → fields_present++
IF mcpServersUsed.length > 0 → fields_present++
IF messageCount > 0          → fields_present++
IF errorSignals >= 0         → fields_present++ (always present)
IF testFileCount >= 0        → fields_present++ (always present)

completeness = fields_present / fields_possible
```

**Typical completeness by tool:**

| Tool | Completeness | Notes |
|------|-------------|-------|
| Claude Code | 0.90–1.00 | Full data available |
| OpenCode | 0.50–0.70 | Missing token details, cache, model info |
| Codex | 0.30–0.50 | Best-effort, many fields estimated |

---

## 4. Step 3 — MERGE

All `NormalizedSession[]` from all tools are combined into a single array, with each session weighted by its source's data richness.

### 4.1 Source Weight Calculation

```text
FOR each source tool:
  avg_completeness = mean(session.completeness for all sessions from this tool)
  session_count = number of sessions from this tool

  source_weight = avg_completeness × session_count

THEN normalize:
  total_weight = sum of all source_weights
  FOR each source:
    normalized_weight = source_weight / total_weight
```

**Example:**

```text
Claude Code: avg_completeness=0.95, sessions=847 → raw_weight = 804.65
OpenCode:    avg_completeness=0.60, sessions=120 → raw_weight = 72.00
Codex:       avg_completeness=0.40, sessions=30  → raw_weight = 12.00

Total = 888.65
Claude Code normalized = 804.65 / 888.65 = 0.906 (90.6%)
OpenCode normalized    = 72.00 / 888.65  = 0.081 (8.1%)
Codex normalized       = 12.00 / 888.65  = 0.013 (1.3%)
```

### 4.2 Applying Weights

Each session gets its source's normalized weight. When computing aggregate metrics, each session's contribution is scaled by this weight.

```text
weighted_total_tokens = SUM(session.inputTokens × session.sourceWeight)
weighted_session_count = SUM(session.sourceWeight)  // effectively counts rich sessions more
```

**Why weight, not just merge?** If a user has 5 Codex sessions with estimated token counts and 800 Claude Code sessions with precise counts, a naive merge would let the imprecise Codex data dilute averages. Weighting ensures Claude Code's precise data dominates proportionally.

---

## 5. Step 4 — AGGREGATE

The merged, weighted session array is processed into a `UserProfile` — 150+ derived metrics that feed all 5 scorers.

```typescript
interface UserProfile {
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
  totalTokens: number;              // input + output
  cacheHitRate: number;             // cacheRead / (cacheRead + input - cacheRead)
  outputInputRatio: number;         // output / input
  avgTokensPerSession: number;
  maxSessionTokens: number;         // highest token count in a single session
  maxSessionTokensDate: Date;

  // ── Cost ──
  estimatedTotalCost: number;       // USD, time-aware pricing
  costByModel: Map<string, number>; // model → USD
  avgDailyCost: number;
  maxDailyCost: number;

  // ── Model usage ──
  modelsUsed: string[];             // unique model names
  modelCount: number;
  dominantModel: string;            // model with most tokens
  dominantModelPercent: number;     // % of tokens on dominant model
  modelDistribution: Map<string, number>; // model → % of total tokens

  // ── Tool usage ──
  toolCallTotal: number;
  toolCallsByName: Map<string, number>;  // toolName → total count
  dominantTool: string;
  dominantToolCount: number;
  avgToolCallsPerSession: number;
  sessionsWithSubAgents: number;

  // ── File activity ──
  totalFilesCreated: number;
  totalFilesEdited: number;
  totalFilesRead: number;
  uniqueFilesCreated: number;       // deduplicated paths
  uniqueFilesEdited: number;
  avgEditSizeEstimate: number;      // if available from tool args

  // ── MCP / Config ──
  mcpServersConfigured: number;     // from .mcp.json
  mcpServersUsed: string[];         // unique MCPs actually invoked in sessions
  mcpServerCount: number;
  customCommandCount: number;       // from commands/
  customSkillCount: number;         // from skills/
  claudeMdWordCount: number;        // CLAUDE.md size

  // ── Messages ──
  totalMessages: number;
  totalUserMessages: number;
  totalAssistantMessages: number;
  avgUserMessageTokens: number;
  maxUserMessageTokens: number;     // longest single user prompt
  maxAssistantResponseTokens: number; // longest single assistant response
  maxUserPromptDate: Date;
  maxUserPromptOutputGenerated: number; // how much output the best prompt triggered

  // ── Temporal ──
  firstSessionDate: Date;
  lastSessionDate: Date;
  periodDays: number;               // lastSession - firstSession
  activeDays: number;               // unique calendar days with >= 1 session
  activeDaysList: Date[];           // the actual dates
  currentStreak: number;            // consecutive days ending at lastSessionDate
  longestStreak: number;            // longest consecutive active day run
  longestStreakStart: Date;
  longestStreakEnd: Date;

  // Time of day distribution
  hourDistribution: number[];       // 24 slots: sessions per hour (0-23)
  peakHour: number;                 // hour with most sessions
  peakHourPercent: number;          // % of sessions in peak hour

  // Day of week distribution
  weekdayDistribution: number[];    // 7 slots: sessions per weekday (0=Sun, 6=Sat)
  peakWeekday: number;              // weekday with most sessions
  peakWeekdayName: string;          // "Monday", "Tuesday", etc.
  weekendPercent: number;           // % of sessions on Sat+Sun
  weekdayPercent: number;           // % on Mon-Fri

  // Late night
  lateNightSessions: number;        // sessions started between 11pm–4am
  lateNightDays: number;            // unique days with late-night sessions

  // Monthly breakdown
  monthlySessionCounts: number[];   // 6 slots for 6 months
  monthlyTokenCounts: number[];     // 6 slots
  monthOverMonthGrowth: number;     // (last month - first month) / first month
  bestMonth: number;                // month index (0-5) with most sessions
  worstMonth: number;

  // Daily patterns
  maxSessionsInOneDay: number;
  maxSessionsDayDate: Date;
  sessionsPerDayAvg: number;

  // ── Specialist classification ──
  sessionClassifications: Map<string, number>;  // class → session count
  primaryClass: string;
  secondaryClass: string;
  classDistribution: number[];      // [architect%, debugger%, strategist%, janitor%, tester%]

  // ── Sources ──
  sourcesUsed: string[];            // ['claude-code', 'opencode', 'codex']
  sourceCount: number;
  primarySource: string;            // source with most sessions
}
```

### 5.1 Temporal Aggregation

```text
FOR each session:
  day = session.startedAt.toDateString()
  hour = session.startedAt.getHours()
  weekday = session.startedAt.getDay()

  hourDistribution[hour]++
  weekdayDistribution[weekday]++
  dailySessionMap[day]++

activeDays = Object.keys(dailySessionMap).length

// Streak calculation
Sort activeDaysList chronologically
longestStreak = 1
currentRun = 1
FOR i from 1 to activeDaysList.length - 1:
  IF activeDaysList[i] - activeDaysList[i-1] == 1 day:
    currentRun++
    longestStreak = max(longestStreak, currentRun)
  ELSE:
    currentRun = 1

// Current streak (from most recent day backward)
currentStreak = 1
FOR i from activeDaysList.length - 1 down to 1:
  IF activeDaysList[i] - activeDaysList[i-1] == 1 day:
    currentStreak++
  ELSE:
    BREAK

// Late night
lateNightSessions = sessions WHERE hour >= 23 OR hour <= 3
lateNightDays = unique days from lateNightSessions
```

### 5.2 Specialist Classification

Each session is classified into exactly one bucket. The algorithm runs on every session independently:

```text
FUNCTION classifySession(session: NormalizedSession) → SpecialistClass:

  // Count tool type dominance
  editCalls = session.toolCalls['Edit'] ?? 0
  writeCalls = session.toolCalls['Write'] ?? 0
  bashCalls = session.toolCalls['Bash'] ?? 0
  readCalls = session.toolCalls['Read'] ?? 0
  totalTools = sum of all tool calls

  // Keyword signals
  hasFeatureKeywords = session.keywords includes 'feature'
  hasDebugKeywords = session.keywords includes 'debug'
  hasRefactorKeywords = session.keywords includes 'refactor'
  hasTestKeywords = session.keywords includes 'test'
  hasPlanKeywords = session.keywords includes 'plan'

  // Score each class (0-100)
  scores = {
    tester: 0,
    janitor: 0,
    debugger: 0,
    strategist: 0,
    architect: 0,
  }

  // ── Tester signals ──
  IF session.testFileCount > 0:          scores.tester += 40
  IF hasTestKeywords:                     scores.tester += 30
  IF session.testFileCount > 3:          scores.tester += 20
  IF editCalls > 0 AND session.testFileCount / (filesEdited.length || 1) > 0.5:
                                          scores.tester += 10

  // ── Janitor signals ──
  IF hasRefactorKeywords:                 scores.janitor += 35
  IF editCalls > writeCalls × 3:         scores.janitor += 25
  IF session.durationMinutes < 15:       scores.janitor += 10
  IF session.filesCreated.length == 0:   scores.janitor += 15
  IF totalTools < 10:                     scores.janitor += 15

  // ── Debugger signals ──
  IF hasDebugKeywords:                    scores.debugger += 30
  IF session.errorSignals > 2:           scores.debugger += 30
  IF bashCalls > editCalls:              scores.debugger += 20
  IF session.durationMinutes < 20:       scores.debugger += 10
  IF session.errorSignals > 5:           scores.debugger += 10

  // ── Strategist signals ──
  IF hasPlanKeywords:                     scores.strategist += 35
  IF session.userMessageTokens > session.assistantOutputTokens × 0.5:
                                          scores.strategist += 20
  IF totalTools < 5:                      scores.strategist += 20
  IF session.assistantOutputTokens > 3000:scores.strategist += 15
  IF session.durationMinutes > 30:       scores.strategist += 10

  // ── Architect signals ──
  IF hasFeatureKeywords:                  scores.architect += 30
  IF writeCalls > 0:                      scores.architect += 20
  IF session.filesCreated.length > 2:    scores.architect += 25
  IF editCalls + writeCalls > bashCalls: scores.architect += 15
  IF session.durationMinutes > 20:       scores.architect += 10

  // Return the highest scoring class
  RETURN class with max(scores)
  // Ties broken by priority: architect > debugger > strategist > tester > janitor
```

After all sessions are classified:

```text
sessionClassifications = count sessions per class
total = sum of all classified sessions

classDistribution = [
  sessionClassifications['architect'] / total × 100,
  sessionClassifications['debugger'] / total × 100,
  sessionClassifications['strategist'] / total × 100,
  sessionClassifications['janitor'] / total × 100,
  sessionClassifications['tester'] / total × 100,
]

primaryClass = class with highest count
secondaryClass = class with second highest count
```

### 5.3 Cost Estimation

**Time-aware pricing table:**

```typescript
const PRICING_TABLE: PriceEntry[] = [
  // Claude models
  { model: 'claude-opus-4',     inputPer1M: 15.00, outputPer1M: 75.00, from: '2025-05-01' },
  { model: 'claude-sonnet-4',   inputPer1M: 3.00,  outputPer1M: 15.00, from: '2025-05-01' },
  { model: 'claude-haiku-4-5',  inputPer1M: 0.80,  outputPer1M: 4.00,  from: '2025-04-01' },
  { model: 'claude-3-5-sonnet', inputPer1M: 3.00,  outputPer1M: 15.00, from: '2024-06-01', until: '2025-05-01' },
  { model: 'claude-3-opus',     inputPer1M: 15.00, outputPer1M: 75.00, from: '2024-03-01', until: '2025-05-01' },
  { model: 'claude-3-haiku',    inputPer1M: 0.25,  outputPer1M: 1.25,  from: '2024-03-01', until: '2025-04-01' },

  // OpenAI models (for Codex / OpenCode)
  { model: 'gpt-4o',            inputPer1M: 2.50,  outputPer1M: 10.00, from: '2024-05-01' },
  { model: 'gpt-4-turbo',       inputPer1M: 10.00, outputPer1M: 30.00, from: '2024-01-01' },
  { model: 'o1',                inputPer1M: 15.00, outputPer1M: 60.00, from: '2024-12-01' },
  { model: 'o3-mini',           inputPer1M: 1.10,  outputPer1M: 4.40,  from: '2025-01-01' },

  // Fallback (unknown model)
  { model: '_default',          inputPer1M: 3.00,  outputPer1M: 15.00, from: '2024-01-01' },
];
```

**Cost calculation per session:**

```text
FOR each modelUsage in session.modelsUsed:
  priceEntry = find PRICING_TABLE entry where:
    model matches (fuzzy — 'claude-opus-4' matches 'claude-opus-4-6')
    AND session.startedAt >= entry.from
    AND session.startedAt < entry.until (if present)

  IF no match → use '_default' entry

  inputCost = modelUsage.inputTokens / 1_000_000 × priceEntry.inputPer1M
  outputCost = modelUsage.outputTokens / 1_000_000 × priceEntry.outputPer1M

  // Cache read tokens are typically priced at 10% of input price
  cacheCost = modelUsage.cacheReadTokens / 1_000_000 × priceEntry.inputPer1M × 0.1

  sessionCost += inputCost + outputCost + cacheCost
```

---

## 6. Step 5 — SCORE

Each card type has its own scorer. All scorers follow the same pattern:

1. Extract relevant metrics from `UserProfile`
2. Normalize each metric to 0–100 using percentile bands
3. Apply weighted formula to get composite score (0–100)

### 6.1 Percentile Bands

Since there's no global server, we can't compute real percentiles. Instead, we define **expected bands** based on reasonable usage patterns:

```typescript
// Each band defines: [p0_value, p25, p50, p75, p90, p95, p99, p100_value]
// A user's metric is interpolated within these bands to produce a 0-100 score

interface PercentileBand {
  p0: number;    // minimum (maps to score 0)
  p25: number;   // first quartile (maps to score 25)
  p50: number;   // median (maps to score 50)
  p75: number;   // third quartile (maps to score 75)
  p90: number;   // (maps to score 90)
  p99: number;   // (maps to score 99)
  p100: number;  // maximum expected (maps to score 100, capped)
}
```

**Example band definitions:**

| Metric | p0 | p25 | p50 | p75 | p90 | p99 | p100 |
|--------|-----|------|------|------|------|------|-------|
| totalSessions | 10 | 50 | 150 | 400 | 800 | 2000 | 5000 |
| totalTokens | 1M | 10M | 50M | 150M | 400M | 1B | 5B |
| activeDays | 3 | 20 | 50 | 100 | 140 | 170 | 180 |
| longestStreak | 1 | 5 | 14 | 30 | 50 | 90 | 180 |
| estimatedCost ($) | 0.50 | 10 | 50 | 150 | 400 | 1000 | 5000 |
| cacheHitRate | 0 | 0.20 | 0.40 | 0.60 | 0.75 | 0.90 | 0.99 |
| mcpServerCount | 0 | 1 | 3 | 7 | 12 | 20 | 40 |
| lateNightSessions | 0 | 3 | 10 | 25 | 50 | 100 | 300 |
| longestSessionMin | 5 | 15 | 30 | 60 | 120 | 240 | 600 |
| modelCount | 1 | 1 | 2 | 3 | 4 | 5 | 6+ |
| toolCallTotal | 10 | 100 | 500 | 2000 | 5000 | 15000 | 50000 |

**Score interpolation:**

```text
FUNCTION scoreMetric(value: number, band: PercentileBand) → number:
  IF value <= band.p0  → return 0
  IF value >= band.p100 → return 100

  // Find which segment the value falls in
  segments = [
    { start: band.p0,  end: band.p25, scoreStart: 0,  scoreEnd: 25 },
    { start: band.p25, end: band.p50, scoreStart: 25, scoreEnd: 50 },
    { start: band.p50, end: band.p75, scoreStart: 50, scoreEnd: 75 },
    { start: band.p75, end: band.p90, scoreStart: 75, scoreEnd: 90 },
    { start: band.p90, end: band.p99, scoreStart: 90, scoreEnd: 99 },
    { start: band.p99, end: band.p100,scoreStart: 99, scoreEnd: 100 },
  ]

  FOR segment in segments:
    IF value >= segment.start AND value <= segment.end:
      ratio = (value - segment.start) / (segment.end - segment.start)
      return segment.scoreStart + ratio × (segment.scoreEnd - segment.scoreStart)
```

### 6.2 Identity Scorer

```text
FUNCTION scoreIdentity(profile: UserProfile) → number:

  streakScore = scoreMetric(profile.longestStreak, STREAK_BAND)         // weight 0.25
  activeDaysScore = scoreMetric(profile.activeDays, ACTIVE_DAYS_BAND)   // weight 0.20
  toolDiversityScore = scoreToolDiversity(profile)                       // weight 0.15
  sessionDiversityScore = scoreSessionDiversity(profile)                 // weight 0.15
  modelVarietyScore = scoreMetric(profile.modelCount, MODEL_COUNT_BAND) // weight 0.10
  volumeScore = scoreMetric(profile.totalSessions, SESSIONS_BAND)       // weight 0.15

  composite = (
    streakScore × 0.25 +
    activeDaysScore × 0.20 +
    toolDiversityScore × 0.15 +
    sessionDiversityScore × 0.15 +
    modelVarietyScore × 0.10 +
    volumeScore × 0.15
  )

  RETURN clamp(composite, 0, 100)
```

**Sub-scorers:**

```text
FUNCTION scoreToolDiversity(profile) → number:
  // Measures how many different tools and MCPs are used
  toolCount = Object.keys(profile.toolCallsByName).length
  mcpCount = profile.mcpServerCount
  combined = toolCount × 0.4 + mcpCount × 0.6
  RETURN scoreMetric(combined, TOOL_DIVERSITY_BAND)

FUNCTION scoreSessionDiversity(profile) → number:
  // Measures how varied session patterns are (duration, time, type)
  durationStdDev = standardDeviation(allSessionDurations)
  hourSpread = countNonZero(profile.hourDistribution)   // how many hours have sessions
  classSpread = countAboveThreshold(profile.classDistribution, 10)  // classes above 10%

  combined = (
    scoreMetric(durationStdDev, DURATION_STDDEV_BAND) × 0.3 +
    scoreMetric(hourSpread, HOUR_SPREAD_BAND) × 0.4 +
    scoreMetric(classSpread, CLASS_SPREAD_BAND) × 0.3
  )
  RETURN combined
```

### 6.3 Specialist Scorer

```text
FUNCTION scoreSpecialist(profile: UserProfile) → number:

  // Dominant class clarity: how clearly one class stands out
  // High score = one class strongly dominates (interesting specialist)
  // Low score = even split (no clear specialty)
  sortedClasses = sort(profile.classDistribution, descending)
  clarityScore = sortedClasses[0] - sortedClasses[1]  // gap between #1 and #2
  clarityNorm = scoreMetric(clarityScore, CLARITY_BAND)  // weight 0.30

  toolDiversityScore = scoreMetric(
    Object.keys(profile.toolCallsByName).length,
    TOOL_COUNT_BAND
  )                                                       // weight 0.20

  mcpScore = scoreMetric(profile.mcpServerCount, MCP_BAND) // weight 0.20

  // Session pattern consistency: do they consistently do the same type of work?
  primaryClassSessions = profile.sessionClassifications[profile.primaryClass]
  consistencyRatio = primaryClassSessions / profile.totalSessions
  consistencyScore = scoreMetric(consistencyRatio, CONSISTENCY_BAND)  // weight 0.15

  volumeScore = scoreMetric(profile.totalSessions, SESSIONS_BAND)     // weight 0.15

  composite = (
    clarityNorm × 0.30 +
    toolDiversityScore × 0.20 +
    mcpScore × 0.20 +
    consistencyScore × 0.15 +
    volumeScore × 0.15
  )

  RETURN clamp(composite, 0, 100)
```

### 6.4 Power Scorer

```text
FUNCTION scorePower(profile: UserProfile) → number:

  tokenScore = scoreMetric(profile.totalTokens, TOKENS_BAND)       // weight 0.25
  costScore = scoreMetric(profile.estimatedTotalCost, COST_BAND)   // weight 0.20

  // Cache efficiency
  cacheScore = scoreMetric(profile.cacheHitRate, CACHE_BAND)       // weight 0.15

  // Model mastery: using different models appropriately
  // Score is higher if user uses multiple models AND the dominant one isn't 100%
  masteryScore = computeModelMastery(profile)                       // weight 0.15

  // Output ratio: how much output per input (efficiency)
  ratioScore = scoreMetric(profile.outputInputRatio, RATIO_BAND)   // weight 0.10

  // Edit volume
  editScore = scoreMetric(
    profile.totalFilesEdited + profile.totalFilesCreated,
    EDIT_BAND
  )                                                                  // weight 0.15

  composite = (
    tokenScore × 0.25 +
    costScore × 0.20 +
    cacheScore × 0.15 +
    masteryScore × 0.15 +
    ratioScore × 0.10 +
    editScore × 0.15
  )

  RETURN clamp(composite, 0, 100)
```

**Model mastery sub-scorer:**

```text
FUNCTION computeModelMastery(profile) → number:
  IF profile.modelCount == 1: return 20   // single model = low mastery
  IF profile.modelCount == 2: return 40
  IF profile.modelCount == 3: return 60
  IF profile.modelCount == 4: return 80
  IF profile.modelCount >= 5: return 90

  // Bonus: penalize if dominant model is >95% (not actually choosing)
  IF profile.dominantModelPercent > 95: return result × 0.7
  IF profile.dominantModelPercent > 85: return result × 0.85

  RETURN result
```

### 6.5 Legends Scorer

```text
FUNCTION scoreLegends(profile: UserProfile) → number:

  marathonScore = scoreMetric(
    profile.longestSessionDuration,
    MARATHON_BAND
  )                                                         // weight 0.25

  bestOutputScore = scoreMetric(
    profile.maxSessionTokens,
    MAX_SESSION_TOKENS_BAND
  )                                                         // weight 0.20

  // Legendary sessions: sessions in top 1% by token count
  tokenThreshold = percentile(allSessionTokens, 99)
  legendaryCount = sessions where tokens > tokenThreshold
  legendaryScore = scoreMetric(legendaryCount, LEGENDARY_COUNT_BAND)  // weight 0.20

  // Growth trajectory: month 6 vs month 1
  IF profile.monthlySessionCounts[0] > 0:
    growthRatio = profile.monthlySessionCounts[5] / profile.monthlySessionCounts[0]
  ELSE:
    growthRatio = profile.monthlySessionCounts[5] > 0 ? 10 : 1
  growthScore = scoreMetric(growthRatio, GROWTH_BAND)       // weight 0.15

  // Milestone diversity: how many "firsts" and records exist
  milestones = countMilestones(profile)
  milestoneScore = scoreMetric(milestones, MILESTONE_BAND)  // weight 0.20

  composite = (
    marathonScore × 0.25 +
    bestOutputScore × 0.20 +
    legendaryScore × 0.20 +
    growthScore × 0.15 +
    milestoneScore × 0.20
  )

  RETURN clamp(composite, 0, 100)
```

**Milestone counter:**

```text
FUNCTION countMilestones(profile) → number:
  count = 0
  IF profile.totalSessions > 0: count++         // has first session
  IF profile.mcpServerCount > 0: count++         // has first MCP
  IF profile.lateNightSessions > 0: count++      // has first late night
  IF profile.longestStreak > 7: count++           // week streak milestone
  IF profile.longestStreak > 30: count++          // month streak milestone
  IF profile.totalTokens > 1_000_000: count++     // 1M token milestone
  IF profile.totalTokens > 10_000_000: count++    // 10M token milestone
  IF profile.totalTokens > 100_000_000: count++   // 100M token milestone
  IF profile.estimatedTotalCost > 10: count++      // $10 milestone
  IF profile.estimatedTotalCost > 100: count++     // $100 milestone
  IF profile.sourceCount > 1: count++              // multi-tool milestone
  IF profile.activeDays > 30: count++              // month active milestone
  IF profile.activeDays > 100: count++             // 100 days milestone
  RETURN count  // max ~13
```

### 6.6 Temporal Scorer

```text
FUNCTION scoreTemporal(profile: UserProfile) → number:

  // Pattern sharpness: how distinct is the time pattern?
  // High = sessions concentrated in specific hours/days
  // Low = evenly distributed (boring pattern)
  hourSharpness = coefficientOfVariation(profile.hourDistribution)
  daySharpness = coefficientOfVariation(profile.weekdayDistribution)
  patternScore = scoreMetric(
    (hourSharpness + daySharpness) / 2,
    PATTERN_SHARPNESS_BAND
  )                                                         // weight 0.25

  streakScore = scoreMetric(profile.longestStreak, STREAK_BAND)       // weight 0.20
  activeDaysScore = scoreMetric(profile.activeDays, ACTIVE_DAYS_BAND) // weight 0.20
  lateNightScore = scoreMetric(profile.lateNightSessions, LATE_NIGHT_BAND) // weight 0.15

  // Weekend/weekday extremity: how polarized is the distribution?
  weekendExtremity = abs(profile.weekendPercent - 28.57)  // 28.57% = 2/7 days = "normal"
  extremityScore = scoreMetric(weekendExtremity, EXTREMITY_BAND)      // weight 0.10

  // Consistency: do they code at the same time every day?
  // Measured by standard deviation of peak hour across active days
  hourConsistency = 100 - standardDeviation(dailyPeakHours)  // lower std = more consistent
  consistencyScore = clamp(hourConsistency, 0, 100)           // weight 0.10

  composite = (
    patternScore × 0.25 +
    streakScore × 0.20 +
    activeDaysScore × 0.20 +
    lateNightScore × 0.15 +
    extremityScore × 0.10 +
    consistencyScore × 0.10
  )

  RETURN clamp(composite, 0, 100)
```

**Coefficient of variation:**

```text
FUNCTION coefficientOfVariation(distribution: number[]) → number:
  mean = average(distribution)
  IF mean == 0: return 0
  stddev = standardDeviation(distribution)
  RETURN stddev / mean
  // Higher CV = more variable = sharper peaks = more interesting pattern
```

---

## 7. Step 6 — MAP

Map composite score (0–100) → card index (1–20) + rarity tier.

```text
FUNCTION mapScoreToCard(score: number) → { index: number, tier: string }:

  IF score <= 40:
    tier = 'common'
    tierStart = 0
    tierEnd = 40
    indexStart = 1
    indexEnd = 8
  ELSE IF score <= 65:
    tier = 'rare'
    tierStart = 40
    tierEnd = 65
    indexStart = 9
    indexEnd = 14
  ELSE IF score <= 85:
    tier = 'epic'
    tierStart = 65
    tierEnd = 85
    indexStart = 15
    indexEnd = 18
  ELSE:
    tier = 'legendary'
    tierStart = 85
    tierEnd = 100
    indexStart = 19
    indexEnd = 20

  // Linear interpolation within tier
  tierProgress = (score - tierStart) / (tierEnd - tierStart)
  indexRange = indexEnd - indexStart
  index = indexStart + Math.round(tierProgress × indexRange)
  index = clamp(index, indexStart, indexEnd)

  RETURN { index, tier, tierProgress }
```

### Tier progress (for XP bar)

`tierProgress` is the 0.0–1.0 value used for the progress bar fill:

```text
score = 72, tier = epic (65-85)
tierProgress = (72 - 65) / (85 - 65) = 0.35 → bar is 35% filled
```

### Card position within tier (for card number)

```text
FUNCTION cardPosition(index: number, tier: string) → { position: number, total: number }:
  tiers = {
    common:    { start: 1,  end: 8  },
    rare:      { start: 9,  end: 14 },
    epic:      { start: 15, end: 18 },
    legendary: { start: 19, end: 20 },
  }
  t = tiers[tier]
  position = index - t.start + 1
  total = t.end - t.start + 1
  RETURN { position, total }

// Example: index=16, tier=epic → position=2, total=4 → "#2 / 4 Epic"
```

---

## 8. Step 7 — ACHIEVE

Evaluate all 100 achievements against the `UserProfile`.

### 8.1 Achievement Evaluation

```typescript
interface AchievementResult {
  id: number;
  name: string;
  unlocked: boolean;
  criteria: string;         // human-readable criteria
  cardType: string;         // which card type this boosts
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}
```

Each achievement is a pure boolean check against `UserProfile`:

```text
FUNCTION evaluateAchievements(profile: UserProfile) → AchievementResult[]:
  results = []

  // Achievement #1: Night Stalker
  results.push({
    id: 1,
    name: 'Night Stalker',
    unlocked: profile.lateNightSessions >= 30,
    criteria: '30+ sessions between 11pm–4am',
    cardType: 'temporal',
    rarity: 'rare',
  })

  // Achievement #7: The Centurion
  results.push({
    id: 7,
    name: 'The Centurion',
    unlocked: profile.totalSessions >= 100,
    criteria: '100+ total sessions',
    cardType: 'identity',
    rarity: 'common',
  })

  // ... repeat for all 100 achievements ...

  // Achievement #100: The Legend (capstone)
  hasLegendaryInAll = checkLegendaryInAllTypes(results)
  results.push({
    id: 100,
    name: 'The Legend',
    unlocked: hasLegendaryInAll,
    criteria: 'Legendary achievement in every card type',
    cardType: 'legends',
    rarity: 'legendary',
  })

  RETURN results
```

### 8.2 Holographic Probability

```text
FUNCTION computeHolographic(
  cardType: string,
  achievements: AchievementResult[]
) → boolean:

  // Count unlocked achievements that boost this card type
  relevantUnlocked = achievements.filter(
    a => a.unlocked && a.cardType == cardType
  )

  // Base probability: 0%
  // Each achievement adds probability based on its rarity
  probability = 0
  FOR each achievement in relevantUnlocked:
    IF achievement.rarity == 'common':    probability += 5
    IF achievement.rarity == 'rare':      probability += 15
    IF achievement.rarity == 'epic':      probability += 25
    IF achievement.rarity == 'legendary': probability += 40

  probability = clamp(probability, 0, 100)

  // Deterministic: use a hash, not random
  // Same user data → same holographic result every time
  hash = hashCode(cardType + JSON.stringify(relevantUnlocked.map(a => a.id)))
  threshold = hash % 100

  RETURN threshold < probability
```

**Why deterministic?** If a user runs `npx loot-drop` twice with the same data (within the 30-day cooldown bypass), they should get the same holographic results. This prevents gaming by re-running until lucky.

---

## 9. Step 8 — SELECT

Map scores + metrics → card content (abilities, stat values, titles, etc.)

### 9.1 Identity Card — Archetype Selection

```text
FUNCTION selectArchetype(profile: UserProfile) → Archetype:

  // Build trait vector
  traits = {
    nightCoder:    profile.lateNightSessions > 20,
    earlyBird:     countHourRange(profile, 5, 8) > 20,
    marathoner:    profile.longestSessionDuration > 180,
    sprinter:      profile.avgSessionDuration < 10,
    toolMaster:    profile.mcpServerCount > 5,
    modelDiverse:  profile.modelCount >= 4,
    opusLoyalist:  profile.dominantModel.includes('opus') && profile.dominantModelPercent > 70,
    streakKing:    profile.longestStreak > 30,
    weekendDev:    profile.weekendPercent > 60,
    debugger:      profile.primaryClass == 'debugger',
    architect:     profile.primaryClass == 'architect',
    highVolume:    profile.totalSessions > 500,
  }

  // Match traits to archetypes (priority order — first match wins)
  IF traits.nightCoder AND traits.marathoner:
    RETURN { name: "The Midnight Architect", house: "Shadow Keep", archetype: "Dark Scholar" }
  IF traits.nightCoder AND traits.debugger:
    RETURN { name: "The Bug Hunter", house: "Shadow Keep", archetype: "Night Sentinel" }
  IF traits.earlyBird AND traits.sprinter:
    RETURN { name: "The Dawn Striker", house: "Sun Spire", archetype: "Morning Blade" }
  IF traits.toolMaster AND traits.modelDiverse:
    RETURN { name: "The Polymath", house: "Archive Tower", archetype: "Grand Artificer" }
  IF traits.opusLoyalist AND traits.highVolume:
    RETURN { name: "The Opus Devotee", house: "Crystal Citadel", archetype: "Oracle" }
  IF traits.streakKing AND traits.architect:
    RETURN { name: "The Relentless Builder", house: "Iron Forge", archetype: "Forge Master" }
  IF traits.weekendDev AND traits.sprinter:
    RETURN { name: "The Weekend Warrior", house: "Storm Gate", archetype: "Storm Runner" }
  IF traits.marathoner:
    RETURN { name: "The Deep Diver", house: "Abyss Hall", archetype: "Depth Walker" }
  IF traits.highVolume:
    RETURN { name: "The Machine", house: "Iron Forge", archetype: "Automaton" }
  IF traits.sprinter:
    RETURN { name: "The Velocity Caster", house: "Storm Gate", archetype: "Storm Mage" }

  // Default
  RETURN { name: "The Code Wanderer", house: "Open Road", archetype: "Nomad" }
```

#### Full Archetype Catalog (50+)

Archetypes are grouped by **house**. Each house represents a behavioral family. The archetype is the specific variant within that house.

**Houses and their themes:**

| House | Theme | Core Signal |
|-------|-------|-------------|
| Shadow Keep | Night/dark energy | Late-night coding, long sessions |
| Sun Spire | Morning/light energy | Early bird, dawn sessions |
| Iron Forge | Relentless building | High volume, streaks, architect class |
| Storm Gate | Speed and chaos | Short sessions, sprints, variety |
| Archive Tower | Knowledge/tools | Tool mastery, MCPs, model diversity |
| Crystal Citadel | Precision/loyalty | Model loyalty, cache efficiency, focus |
| Abyss Hall | Depth/endurance | Marathon sessions, deep dives |
| Open Road | Exploration | No clear pattern, jack-of-all-trades |

```typescript
const ARCHETYPE_CATALOG: Archetype[] = [
  // ── Shadow Keep (night coders) ──
  { name: "The Midnight Architect",  house: "Shadow Keep",    archetype: "Dark Scholar",      traits: ['nightCoder', 'marathoner'] },
  { name: "The Bug Hunter",         house: "Shadow Keep",    archetype: "Night Sentinel",    traits: ['nightCoder', 'debugger'] },
  { name: "The Phantom Coder",      house: "Shadow Keep",    archetype: "Shadow Weaver",     traits: ['nightCoder', 'sprinter'] },
  { name: "The Nocturnal",          house: "Shadow Keep",    archetype: "Dark Watcher",      traits: ['nightCoder', 'highVolume'] },
  { name: "The Twilight Refiner",   house: "Shadow Keep",    archetype: "Dusk Polisher",     traits: ['nightCoder', 'janitor'] },
  { name: "The Moonlit Tester",     house: "Shadow Keep",    archetype: "Night Verifier",    traits: ['nightCoder', 'tester'] },

  // ── Sun Spire (morning coders) ──
  { name: "The Dawn Striker",       house: "Sun Spire",      archetype: "Morning Blade",     traits: ['earlyBird', 'sprinter'] },
  { name: "The Sunrise Builder",    house: "Sun Spire",      archetype: "Dawn Forger",       traits: ['earlyBird', 'architect'] },
  { name: "The Early Oracle",       house: "Sun Spire",      archetype: "Morning Sage",      traits: ['earlyBird', 'strategist'] },
  { name: "The Daybreak Debugger",  house: "Sun Spire",      archetype: "Light Seeker",      traits: ['earlyBird', 'debugger'] },

  // ── Iron Forge (relentless builders) ──
  { name: "The Relentless Builder", house: "Iron Forge",     archetype: "Forge Master",      traits: ['streakKing', 'architect'] },
  { name: "The Machine",            house: "Iron Forge",     archetype: "Automaton",         traits: ['highVolume'] },
  { name: "The Iron Will",          house: "Iron Forge",     archetype: "Endurance Knight",  traits: ['streakKing', 'highVolume'] },
  { name: "The Factory",            house: "Iron Forge",     archetype: "Assembly Line",     traits: ['highVolume', 'janitor'] },
  { name: "The Tireless",           house: "Iron Forge",     archetype: "Iron Golem",        traits: ['streakKing', 'marathoner'] },
  { name: "The Ship-It King",       house: "Iron Forge",     archetype: "Rapid Deployer",    traits: ['highVolume', 'sprinter'] },

  // ── Storm Gate (speed and chaos) ──
  { name: "The Velocity Caster",    house: "Storm Gate",     archetype: "Storm Mage",        traits: ['sprinter'] },
  { name: "The Weekend Warrior",    house: "Storm Gate",     archetype: "Storm Runner",      traits: ['weekendDev', 'sprinter'] },
  { name: "The Burst Coder",        house: "Storm Gate",     archetype: "Lightning Rod",     traits: ['sprinter', 'debugger'] },
  { name: "The Quick Fixer",        house: "Storm Gate",     archetype: "Thunder Hand",      traits: ['sprinter', 'janitor'] },
  { name: "The Blitz Tester",       house: "Storm Gate",     archetype: "Spark Checker",     traits: ['sprinter', 'tester'] },

  // ── Archive Tower (knowledge/tools) ──
  { name: "The Polymath",           house: "Archive Tower",  archetype: "Grand Artificer",   traits: ['toolMaster', 'modelDiverse'] },
  { name: "The Librarian",          house: "Archive Tower",  archetype: "Lore Keeper",       traits: ['toolMaster', 'strategist'] },
  { name: "The Collector",          house: "Archive Tower",  archetype: "Artifact Hunter",   traits: ['toolMaster'] },
  { name: "The Scholar",            house: "Archive Tower",  archetype: "Deep Reader",       traits: ['modelDiverse', 'strategist'] },
  { name: "The Experimentalist",    house: "Archive Tower",  archetype: "Lab Mage",          traits: ['modelDiverse', 'tester'] },
  { name: "The Plugin Wizard",      house: "Archive Tower",  archetype: "Extension Mage",    traits: ['toolMaster', 'highVolume'] },

  // ── Crystal Citadel (precision/loyalty) ──
  { name: "The Opus Devotee",       house: "Crystal Citadel", archetype: "Oracle",           traits: ['opusLoyalist', 'highVolume'] },
  { name: "The Focused",            house: "Crystal Citadel", archetype: "Single-Mind",      traits: ['opusLoyalist'] },
  { name: "The Efficient",          house: "Crystal Citadel", archetype: "Cache Sage",       traits: ['cacheEfficient'] },
  { name: "The Minimalist",         house: "Crystal Citadel", archetype: "Ascetic",          traits: ['lowToolCalls', 'strategist'] },
  { name: "The Precise",            house: "Crystal Citadel", archetype: "Scalpel Wielder",  traits: ['smallEdits', 'highVolume'] },
  { name: "The Sonnet Pragmatist",  house: "Crystal Citadel", archetype: "Balance Keeper",   traits: ['sonnetLoyalist'] },

  // ── Abyss Hall (depth/endurance) ──
  { name: "The Deep Diver",         house: "Abyss Hall",     archetype: "Depth Walker",      traits: ['marathoner'] },
  { name: "The Leviathan",          house: "Abyss Hall",     archetype: "Token Devourer",    traits: ['marathoner', 'highTokens'] },
  { name: "The Philosopher",        house: "Abyss Hall",     archetype: "Deep Thinker",      traits: ['marathoner', 'strategist'] },
  { name: "The Cave Dweller",       house: "Abyss Hall",     archetype: "Hermit Coder",      traits: ['marathoner', 'nightCoder'] },
  { name: "The Whale",              house: "Abyss Hall",     archetype: "Cost Titan",        traits: ['highCost'] },
  { name: "The Saga Writer",        house: "Abyss Hall",     archetype: "Epic Narrator",     traits: ['marathoner', 'architect'] },

  // ── Open Road (exploration/no clear pattern) ──
  { name: "The Code Wanderer",      house: "Open Road",      archetype: "Nomad",             traits: [] },  // default
  { name: "The Jack of All Trades", house: "Open Road",      archetype: "Renaissance Dev",   traits: ['balanced'] },
  { name: "The Drifter",            house: "Open Road",      archetype: "Roaming Coder",     traits: ['scattered'] },
  { name: "The Explorer",           house: "Open Road",      archetype: "Pathfinder",        traits: ['modelDiverse', 'lowVolume'] },
  { name: "The Newcomer",           house: "Open Road",      archetype: "Fresh Start",       traits: ['lowVolume'] },
  { name: "The Comeback Kid",       house: "Open Road",      archetype: "Phoenix",           traits: ['hasGap', 'returnedStrong'] },

  // ── Special archetypes (multi-trait combinations) ──
  { name: "The Architect Supreme",  house: "Iron Forge",     archetype: "Master Builder",    traits: ['architect', 'highVolume', 'streakKing'] },
  { name: "The Debug Lord",         house: "Shadow Keep",    archetype: "Error Slayer",      traits: ['debugger', 'highVolume', 'nightCoder'] },
  { name: "The Full Stack",         house: "Archive Tower",  archetype: "Omni Mage",         traits: ['architect', 'tester', 'toolMaster'] },
  { name: "The Night Machine",      house: "Shadow Keep",    archetype: "Dark Automaton",    traits: ['nightCoder', 'highVolume', 'sprinter'] },
  { name: "The Perfectionist",      house: "Crystal Citadel",archetype: "Flawless One",      traits: ['tester', 'cacheEfficient', 'smallEdits'] },
];
```

**Selection algorithm:** Score each archetype by counting how many of its required traits match the user's trait vector. Highest match wins. If tied, prefer archetypes earlier in the list (more specific multi-trait archetypes are listed after simpler ones, so sort by trait count descending first).

```text
FUNCTION selectArchetype(profile: UserProfile) → Archetype:
  traits = buildTraitVector(profile)  // the boolean trait map shown in §9.1

  // Additional traits not in original set
  traits.cacheEfficient = profile.cacheHitRate > 0.65
  traits.highTokens = profile.totalTokens > 100_000_000
  traits.highCost = profile.estimatedTotalCost > 300
  traits.lowToolCalls = profile.avgToolCallsPerSession < 3
  traits.smallEdits = profile.avgEditSizeEstimate < 10 && profile.totalFilesEdited > 500
  traits.sonnetLoyalist = profile.dominantModel.includes('sonnet') && profile.dominantModelPercent > 70
  traits.janitor = profile.primaryClass == 'janitor'
  traits.tester = profile.primaryClass == 'tester'
  traits.strategist = profile.primaryClass == 'strategist'
  traits.balanced = max(profile.classDistribution) - min(profile.classDistribution) < 15
  traits.scattered = coefficientOfVariation(profile.hourDistribution) < 0.3
  traits.lowVolume = profile.totalSessions < 50
  traits.hasGap = longestGapDays(profile) > 14
  traits.returnedStrong = traits.hasGap && sessionsAfterGap(profile) > 10

  bestMatch = null
  bestScore = -1

  // Sort catalog: more traits = more specific = checked first
  sorted = ARCHETYPE_CATALOG.sortBy(a => a.traits.length, descending)

  FOR each archetype in sorted:
    IF archetype.traits.length == 0: continue  // skip defaults
    matchCount = archetype.traits.filter(t => traits[t]).length
    IF matchCount == archetype.traits.length AND matchCount > bestScore:
      bestScore = matchCount
      bestMatch = archetype

  IF bestMatch: RETURN bestMatch
  IF traits.balanced: RETURN catalog.find("The Jack of All Trades")
  IF traits.lowVolume: RETURN catalog.find("The Newcomer")
  RETURN catalog.find("The Code Wanderer")  // ultimate fallback
```

### 9.2 Temporal Card — Persona Selection

```text
FUNCTION selectTemporalPersona(profile: UserProfile) → string:

  peakHour = profile.peakHour
  lateNight = profile.lateNightSessions > 20
  earlyMorning = countHourRange(profile, 5, 8) > 20
  weekendHeavy = profile.weekendPercent > 60
  weekdayHeavy = profile.weekdayPercent > 85
  alwaysOn = profile.activeDays > 150
  shortSessions = profile.avgSessionDuration < 10
  scattered = coefficientOfVariation(profile.hourDistribution) < 0.5

  // ── Primary personas (multi-trait, checked first) ──
  IF lateNight AND profile.longestStreak > 30 AND marathoner:    RETURN "The Vampire Architect"
  IF lateNight AND profile.longestStreak > 30:                    RETURN "The Insomniac"
  IF lateNight AND weekendHeavy:                                  RETURN "The Midnight Weekend Warrior"
  IF earlyMorning AND shortSessions AND weekdayHeavy:            RETURN "The Corporate Dawn"
  IF earlyMorning AND shortSessions:                              RETURN "The Morning Sprinter"
  IF earlyMorning AND marathoner:                                 RETURN "The Dawn Marathon"
  IF scattered AND alwaysOn:                                      RETURN "The Always On"
  IF weekendHeavy AND lateNight:                                  RETURN "The Weekend Night Owl"
  IF weekendHeavy AND earlyMorning:                               RETURN "The Weekend Early Bird"

  // ── Time-of-day personas ──
  IF peakHour >= 0 AND peakHour <= 3:              RETURN "The After-Hours Ghost"
  IF peakHour >= 4 AND peakHour <= 6:              RETURN "The Dawn Patrol"
  IF peakHour >= 7 AND peakHour <= 8:              RETURN "The Early Starter"
  IF peakHour >= 9 AND peakHour <= 11:             RETURN "The Morning Person"
  IF peakHour >= 11 AND peakHour <= 13:            RETURN "The Stealth Coder"
  IF peakHour >= 14 AND peakHour <= 16:            RETURN "The Afternoon Cruiser"
  IF peakHour >= 17 AND peakHour <= 19:            RETURN "The Evening Builder"
  IF peakHour >= 20 AND peakHour <= 22:            RETURN "The Night Shift"
  IF peakHour == 23:                                RETURN "The Night Owl"

  // ── Pattern personas ──
  IF weekendHeavy AND !weekdayHeavy:               RETURN "The Saturday Architect"
  IF weekdayHeavy AND peakHour >= 9 AND peakHour <= 17: RETURN "The 9-to-5er"
  IF hasBimodalDistribution(profile):              RETURN "The Bimodal"
  IF alwaysOn:                                      RETURN "The Steady Hand"
  IF profile.activeDays < 20:                       RETURN "The Occasional Visitor"
  IF seasonalSpike(profile):                        RETURN "The Deadline Chaser"

  RETURN "The Coder"  // generic fallback
```

### 9.3 Ability Selection

For each card type, select the 2 most "distinctive" traits to display as abilities.

```text
FUNCTION selectAbilities(
  cardType: string,
  profile: UserProfile
) → Ability[2]:

  // Build a ranked list of candidate abilities with impact scores
  candidates = []

  // ── IDENTITY ABILITY CANDIDATES ──
  IF cardType == 'identity':
    candidates.push({
      title: "Midnight Surge",
      detail: `Active days 11pm–3am: ${profile.lateNightDays}`,
      impact: profile.lateNightDays / max(profile.activeDays, 1),
    })
    candidates.push({
      title: "Streak Mastery",
      detail: `${profile.longestStreak}-day unbroken coding run`,
      impact: scoreMetric(profile.longestStreak, STREAK_BAND) / 100,
    })
    candidates.push({
      title: "Model Loyalty",
      detail: `${shortModelName(profile.dominantModel)}: ${profile.dominantModelPercent}% of tokens`,
      impact: profile.dominantModelPercent > 70 ? profile.dominantModelPercent / 100 : 0,
    })
    candidates.push({
      title: "Tool Arsenal",
      detail: `${profile.mcpServerCount} MCPs · ${profile.modelCount} models configured`,
      impact: scoreMetric(profile.mcpServerCount, MCP_BAND) / 100,
    })
    candidates.push({
      title: "Daily Devotion",
      detail: `${profile.activeDays} active days out of ${profile.periodDays}`,
      impact: profile.activeDays / max(profile.periodDays, 1),
    })
    candidates.push({
      title: "Multi-Agent Mastery",
      detail: `${profile.sourceCount} CLI agents in rotation`,
      impact: profile.sourceCount > 1 ? 0.7 + (profile.sourceCount - 1) * 0.15 : 0,
    })
    candidates.push({
      title: "Session Machine",
      detail: `${formatComma(profile.totalSessions)} total sessions`,
      impact: scoreMetric(profile.totalSessions, SESSIONS_BAND) / 100,
    })

  // ── SPECIALIST ABILITY CANDIDATES ──
  IF cardType == 'specialist':
    candidates.push({
      title: "MCP Master",
      detail: `${joinList(profile.mcpServersUsed.slice(0, 3))} + ${max(profile.mcpServerCount - 3, 0)} more`,
      impact: scoreMetric(profile.mcpServerCount, MCP_BAND) / 100,
    })
    candidates.push({
      title: "Model Hopper",
      detail: `${profile.modelCount} distinct models used`,
      impact: profile.modelCount >= 4 ? 0.8 : profile.modelCount * 0.2,
    })
    candidates.push({
      title: "${profile.primaryClass} Focus",
      detail: `${Math.round(profile.classDistribution[classIndex(profile.primaryClass)])}% of sessions`,
      impact: profile.classDistribution[classIndex(profile.primaryClass)] / 100,
    })
    candidates.push({
      title: "Edit Storm",
      detail: `${formatComma(profile.totalFilesEdited)} files edited`,
      impact: scoreMetric(profile.totalFilesEdited, FILES_EDITED_BAND) / 100,
    })
    candidates.push({
      title: "Bash Commander",
      detail: `${formatComma(profile.toolCallsByName['Bash'] ?? 0)} terminal commands`,
      impact: scoreMetric(profile.toolCallsByName['Bash'] ?? 0, BASH_CALLS_BAND) / 100,
    })
    candidates.push({
      title: "Agent Wrangler",
      detail: `Sub-agents spawned in ${profile.sessionsWithSubAgents} sessions`,
      impact: profile.sessionsWithSubAgents > 20 ? 0.8 : profile.sessionsWithSubAgents / 25,
    })
    candidates.push({
      title: "The Purist",
      detail: `0 MCPs — pure CLI only`,
      impact: profile.mcpServerCount == 0 ? 0.6 : 0,
    })
    candidates.push({
      title: "Skill Hacker",
      detail: `${profile.customSkillCount} custom skills · ${profile.customCommandCount} commands`,
      impact: (profile.customSkillCount + profile.customCommandCount) > 5 ? 0.7 : 0,
    })

  // ── POWER ABILITY CANDIDATES ──
  IF cardType == 'power':
    candidates.push({
      title: "Cache Whisperer",
      detail: `${Math.round(profile.cacheHitRate * 100)}% cache hit rate achieved`,
      impact: profile.cacheHitRate,
    })
    candidates.push({
      title: "${shortModelName(profile.dominantModel)} Devotee",
      detail: `${shortModelName(profile.dominantModel)}: ${Math.round(profile.dominantModelPercent)}% of tokens`,
      impact: profile.dominantModelPercent > 60 ? 0.7 : 0,
    })
    candidates.push({
      title: "Token Flood",
      detail: `${abbreviateTokens(profile.totalTokens)} tokens consumed`,
      impact: scoreMetric(profile.totalTokens, TOKENS_BAND) / 100,
    })
    candidates.push({
      title: "Output Engine",
      detail: `${abbreviateTokens(profile.totalOutputTokens)} tokens generated`,
      impact: scoreMetric(profile.totalOutputTokens, OUTPUT_TOKENS_BAND) / 100,
    })
    candidates.push({
      title: "Cost Titan",
      detail: `$${Math.round(profile.estimatedTotalCost)} burned across ${profile.periodDays} days`,
      impact: scoreMetric(profile.estimatedTotalCost, COST_BAND) / 100,
    })
    candidates.push({
      title: "Efficiency King",
      detail: `${profile.outputInputRatio.toFixed(1)}x output-to-input ratio`,
      impact: profile.outputInputRatio > 1.2 ? 0.7 : 0,
    })
    candidates.push({
      title: "Model Diplomat",
      detail: `${profile.modelCount} models strategically deployed`,
      impact: profile.modelCount >= 4 ? 0.75 : 0,
    })

  // ── LEGENDS ABILITY CANDIDATES ──
  IF cardType == 'legends':
    candidates.push({
      title: "Marathon Session",
      detail: `Longest: ${formatDuration(profile.longestSessionDuration)}, ${abbreviateTokens(profile.longestSessionTokens)} tokens`,
      impact: scoreMetric(profile.longestSessionDuration, MARATHON_BAND) / 100,
    })
    candidates.push({
      title: "Best Output",
      detail: profile.goldenPromptSummary ?? `${abbreviateTokens(profile.maxSessionTokens)} tokens in one session`,
      impact: scoreMetric(profile.maxSessionTokens, MAX_SESSION_TOKENS_BAND) / 100,
    })
    candidates.push({
      title: "The Golden Prompt",
      detail: `Single prompt → ${abbreviateTokens(profile.maxUserPromptOutputGenerated)} output tokens`,
      impact: scoreMetric(profile.maxUserPromptOutputGenerated, GOLDEN_PROMPT_BAND) / 100,
    })
    candidates.push({
      title: "Growth Arc",
      detail: `${profile.monthOverMonthGrowth > 0 ? '+' : ''}${Math.round(profile.monthOverMonthGrowth * 100)}% month-over-month`,
      impact: abs(profile.monthOverMonthGrowth) > 1 ? 0.7 : abs(profile.monthOverMonthGrowth) * 0.7,
    })
    candidates.push({
      title: "Legendary Sessions",
      detail: `${legendarySessionCount} sessions in the top 1%`,
      impact: legendarySessionCount > 3 ? 0.8 : legendarySessionCount * 0.2,
    })
    candidates.push({
      title: "The Eruption",
      detail: `${profile.maxSessionsInOneDay} sessions on ${formatDate(profile.maxSessionsDayDate)}`,
      impact: profile.maxSessionsInOneDay > 15 ? 0.75 : 0,
    })

  // ── TEMPORAL ABILITY CANDIDATES ──
  IF cardType == 'temporal':
    candidates.push({
      title: "Night Owl",
      detail: `${profile.lateNightSessions} late-night sessions logged`,
      impact: profile.lateNightSessions / max(profile.totalSessions, 1),
    })
    candidates.push({
      title: "${profile.peakWeekdayName} Warrior",
      detail: `Most active day: ${profile.peakWeekdayName}`,
      impact: profile.weekdayDistribution[profile.peakWeekday] / max(profile.totalSessions, 1),
    })
    candidates.push({
      title: "Weekend Hacker",
      detail: `${Math.round(profile.weekendPercent)}% of sessions on weekends`,
      impact: profile.weekendPercent > 50 ? profile.weekendPercent / 100 : 0,
    })
    candidates.push({
      title: "Consistent Clock",
      detail: `Peak hour: ${formatHour(profile.peakHour)} · ${Math.round(profile.peakHourPercent)}% of sessions`,
      impact: profile.peakHourPercent / 100,
    })
    candidates.push({
      title: "The Bimodal",
      detail: `Two peak hours: ${formatHour(peak1)} and ${formatHour(peak2)}`,
      impact: hasTwoPeaks(profile) ? 0.8 : 0,
    })
    candidates.push({
      title: "Season of Fire",
      detail: `${profile.monthlySessionCounts[profile.bestMonth]} sessions in ${monthName(profile.bestMonth)}`,
      impact: profile.monthlySessionCounts[profile.bestMonth] / max(profile.totalSessions, 1) > 0.3 ? 0.7 : 0,
    })
    candidates.push({
      title: "Always On",
      detail: `Active ${profile.activeDays} out of ${profile.periodDays} days`,
      impact: profile.activeDays / max(profile.periodDays, 1),
    })

  // Sort by impact (highest first), pick top 2
  // Filter out candidates with impact < 0.1 (not distinctive enough)
  candidates = candidates.filter(c => c.impact >= 0.1)
  candidates.sort((a, b) => b.impact - a.impact)

  // Ensure the two selected abilities are from different categories
  // (don't show two model-related or two streak-related abilities)
  selected = [candidates[0]]
  FOR i from 1 to candidates.length:
    IF NOT isSameCategory(candidates[i], selected[0]):
      selected.push(candidates[i])
      BREAK
  IF selected.length < 2: selected.push(candidates[1])

  RETURN selected
```

### 9.4 Summary Explanation (Key Factors)

```text
FUNCTION selectKeyFactors(
  cardType: string,
  scorerInputs: { name: string, rawScore: number, weight: number }[]
) → string[]:

  // Sort inputs by weighted contribution (rawScore × weight)
  ranked = scorerInputs.sort((a, b) =>
    (b.rawScore × b.weight) - (a.rawScore × a.weight)
  )

  // Take top 2
  factor1 = formatFactor(ranked[0])  // e.g., "42-day streak"
  factor2 = formatFactor(ranked[1])  // e.g., "14 MCPs configured"

  RETURN [factor1, factor2]

// Displayed on card as: "Legendary because: 42-day streak + 14 MCPs configured"
```

---

## 10. Step 9 — OUTPUT

Final card assignment structure passed to the renderer:

```typescript
interface CardAssignment {
  cardType: 'identity' | 'specialist' | 'power' | 'legends' | 'temporal';

  // Index + tier
  index: number;                   // 1–20
  tier: 'common' | 'rare' | 'epic' | 'legendary';
  tierProgress: number;            // 0.0–1.0 for XP bar
  tierPosition: number;            // position within tier (e.g., 2)
  tierTotal: number;               // total cards in tier (e.g., 4)

  // Holographic
  holographic: boolean;

  // Display content
  title: string;                   // card title (archetype name, class name, etc.)
  starRating: number;              // 1–5
  primaryStat: { label: string, value: string };  // e.g., { label: "HP", value: "9000" }
  abilities: [Ability, Ability];   // two ability rows
  columns: [Column, Column, Column]; // three stat columns
  keyFactors: string[];            // 1-2 summary explanation strings

  // Generated later by LLM / template
  flavorText?: string;
  goldenPromptSummary?: string;    // only for legends card
}

interface Ability {
  title: string;                   // bold title
  detail: string;                  // muted sub-text
}

interface Column {
  label: string;                   // ALL CAPS label
  value: string;                   // formatted value
}
```

### Star Rating Mapping

```text
FUNCTION starRating(index: number) → number:
  IF index <= 4:  return 1
  IF index <= 8:  return 2
  IF index <= 12: return 3
  IF index <= 16: return 4
  RETURN 5
```

### Primary Stat Mapping

```text
FUNCTION primaryStat(cardType: string, profile: UserProfile) → { label, value }:
  SWITCH cardType:
    'identity':  return { label: 'HP',  value: formatNumber(profile.identityScore × 100) }
    'specialist': return { label: 'INT', value: formatNumber(profile.specialistScore × 10) }
    'power':     return { label: 'ATK', value: formatLargeNumber(profile.totalOutputTokens) }
    'legends':   return { label: 'DEF', value: formatDefense(profile.longestStreak) }
    'temporal':  return { label: 'SPD', value: formatNumber(profile.temporalScore) }
```

### Column Content Mapping

Defined per card type (see CARD_VISUAL_SPEC.md Zone 8 for full table):

```text
FUNCTION columns(cardType: string, profile: UserProfile) → Column[3]:
  SWITCH cardType:
    'identity':
      return [
        { label: 'ARCHETYPE', value: profile.archetype.archetype },
        { label: 'HOUSE',     value: profile.archetype.house },
        { label: 'LEVEL',     value: String(Math.round(profile.identityScore)) },
      ]
    'specialist':
      return [
        { label: 'MCPS',   value: String(profile.mcpServerCount) },
        { label: 'TOOLS',  value: `${abbreviate(profile.toolCallTotal)} calls` },
        { label: 'MODELS', value: String(profile.modelCount) },
      ]
    'power':
      return [
        { label: 'INPUT',  value: abbreviateTokens(profile.totalInputTokens) },
        { label: 'OUTPUT', value: abbreviateTokens(profile.totalOutputTokens) },
        { label: 'COST',   value: `$${Math.round(profile.estimatedTotalCost)}` },
      ]
    'legends':
      return [
        { label: 'SESSIONS', value: formatComma(profile.totalSessions) },
        { label: 'LONGEST',  value: formatDuration(profile.longestSessionDuration) },
        { label: 'TOP PROMPT', value: abbreviateTokens(profile.maxUserPromptOutputGenerated) },
      ]
    'temporal':
      return [
        { label: 'PEAK HOUR',   value: formatHour(profile.peakHour) },
        { label: 'ACTIVE DAYS', value: String(profile.activeDays) },
        { label: 'STREAK',      value: `${profile.longestStreak} days` },
      ]
```

---

## 11. Formatting Utilities

```text
FUNCTION abbreviateTokens(n: number) → string:
  IF n >= 1_000_000_000: return `${(n / 1_000_000_000).toFixed(1)}B`
  IF n >= 1_000_000:     return `${(n / 1_000_000).toFixed(1)}M`
  IF n >= 1_000:         return `${(n / 1_000).toFixed(1)}K`
  RETURN String(n)

FUNCTION formatComma(n: number) → string:
  RETURN n.toLocaleString()  // 1847 → "1,847"

FUNCTION formatDuration(minutes: number) → string:
  hours = Math.floor(minutes / 60)
  mins = Math.round(minutes % 60)
  IF hours > 0: return `${hours}h ${mins}m`
  RETURN `${mins}m`

FUNCTION formatHour(hour: number) → string:
  IF hour == 0: return "12am"
  IF hour < 12: return `${hour}am`
  IF hour == 12: return "12pm"
  RETURN `${hour - 12}pm`

FUNCTION formatNumber(n: number) → string:
  RETURN String(Math.round(n))

FUNCTION formatDefense(streak: number) → string:
  IF streak >= 90: return "MAX"
  IF streak >= 60: return String(Math.round(streak × 1.5))
  RETURN String(streak)
```

---

## 12. Edge Cases

| Scenario | Handling |
|----------|----------|
| User has exactly 10 sessions (minimum) | All scores will be very low. Most cards will be Common (index 1-3). Abilities will still be selected — even sparse data has a "peak hour" and "longest session." |
| User only has Claude Code, no other tools | sourceCount=1, all weights=1.0. Multi-tool achievement locked. No merge needed. |
| All sessions are on the same day | longestStreak=1, activeDays=1. Temporal card will be Common. But if 50 sessions in one day, Legends card could be high (Golden Hour achievement). |
| User has 0 MCP servers | mcpServerCount=0. MCP-related abilities won't be selected (impact score=0). Specialist card focuses on tool calls and class distribution instead. |
| Session file is 0 bytes or corrupt | Silently skipped. No warning. Does not count toward session total. |
| User bypasses cooldown and runs again with same data | Same result every time (deterministic scoring + deterministic holographic hash). No new cards. |
| Token counts are missing (OpenCode/Codex) | Estimated from message character count ÷ 4. Completeness score reduced. Weight is lower in merge. |
| Only 1 session with data | Score for each card type will be very low but non-zero. Every session has at least a timestamp and duration. |
| Session has no tool calls | toolCallTotal=0 for that session. Classified as "strategist" (high user message, no tools). |
| User has only Haiku usage | modelCount=1, dominantModelPercent=100. Model mastery score = low. But if cache rate is high, Power card can still score well on other axes. |
| User has sessions across 3 projects | All sessions merged regardless of project. The project path is used only for locating JSONL files, not for segmenting data. |
| Session is still running (no endedAt) | endedAt = null. Use current time as endedAt for duration calculation. Mark session as `ongoing: true`. |
| Session has 1 message only | Valid session. Duration = 0. Classified as "strategist" if user message, or skipped if only a system message. |
| Extremely large session (500+ messages) | Parsed normally. May dominate marathon/legends metrics. No cap on per-session contribution. |
| Two sessions overlap in time | Possible if user has two terminals. Both counted independently. Could inflate hourDistribution for that time slot. Acceptable edge case. |
| Model name format varies | Fuzzy matching: "claude-opus-4-6" and "claude-opus-4" both match "claude-opus-4" in pricing table. Extract base model by stripping trailing version suffixes. |

---

## 13. Complete Percentile Band Definitions

All bands used across all 5 scorers:

```typescript
const PERCENTILE_BANDS = {
  // ── Session metrics ──
  totalSessions:      { p0: 10,   p25: 50,    p50: 150,   p75: 400,    p90: 800,    p99: 2000,   p100: 5000 },
  activeDays:         { p0: 3,    p25: 20,    p50: 50,    p75: 100,    p90: 140,    p99: 170,    p100: 180 },
  longestStreak:      { p0: 1,    p25: 5,     p50: 14,    p75: 30,     p90: 50,     p99: 90,     p100: 180 },
  avgSessionDuration: { p0: 1,    p25: 5,     p50: 15,    p75: 30,     p90: 60,     p99: 120,    p100: 300 },
  longestSessionMin:  { p0: 5,    p25: 15,    p50: 30,    p75: 60,     p90: 120,    p99: 240,    p100: 600 },

  // ── Token metrics ──
  totalTokens:        { p0: 1e6,  p25: 10e6,  p50: 50e6,  p75: 150e6,  p90: 400e6,  p99: 1e9,   p100: 5e9 },
  totalOutputTokens:  { p0: 0.5e6,p25: 5e6,   p50: 20e6,  p75: 60e6,   p90: 150e6,  p99: 500e6, p100: 2e9 },
  maxSessionTokens:   { p0: 1000, p25: 10000, p50: 50000, p75: 150000, p90: 300000, p99: 800000, p100: 2e6 },
  avgTokensPerSession:{ p0: 500,  p25: 5000,  p50: 20000, p75: 60000,  p90: 150000, p99: 400000, p100: 1e6 },
  cacheHitRate:       { p0: 0,    p25: 0.20,  p50: 0.40,  p75: 0.60,   p90: 0.75,   p99: 0.90,  p100: 0.99 },
  outputInputRatio:   { p0: 0.1,  p25: 0.3,   p50: 0.6,   p75: 1.0,    p90: 1.5,    p99: 2.5,   p100: 5.0 },

  // ── Cost metrics ──
  estimatedCost:      { p0: 0.5,  p25: 10,    p50: 50,    p75: 150,    p90: 400,    p99: 1000,  p100: 5000 },

  // ── Model metrics ──
  modelCount:         { p0: 1,    p25: 1,     p50: 2,     p75: 3,      p90: 4,      p99: 5,     p100: 6 },

  // ── Tool metrics ──
  toolCallTotal:      { p0: 10,   p25: 100,   p50: 500,   p75: 2000,   p90: 5000,   p99: 15000, p100: 50000 },
  mcpServerCount:     { p0: 0,    p25: 1,     p50: 3,     p75: 7,      p90: 12,     p99: 20,    p100: 40 },
  bashCallCount:      { p0: 0,    p25: 20,    p50: 100,   p75: 500,    p90: 1000,   p99: 3000,  p100: 10000 },
  filesEdited:        { p0: 0,    p25: 20,    p50: 100,   p75: 500,    p90: 1500,   p99: 5000,  p100: 20000 },

  // ── Temporal metrics ──
  lateNightSessions:  { p0: 0,    p25: 3,     p50: 10,    p75: 25,     p90: 50,     p99: 100,   p100: 300 },
  patternSharpness:   { p0: 0.1,  p25: 0.4,   p50: 0.7,   p75: 1.0,    p90: 1.5,    p99: 2.0,   p100: 3.0 },
  weekendExtremity:   { p0: 0,    p25: 5,     p50: 10,    p75: 20,     p90: 35,     p99: 50,    p100: 71 },

  // ── Specialist metrics ──
  classDominanceGap:  { p0: 0,    p25: 10,    p50: 20,    p75: 35,     p90: 50,     p99: 70,    p100: 80 },
  toolTypeCount:      { p0: 1,    p25: 3,     p50: 5,     p75: 8,      p90: 12,     p99: 18,    p100: 25 },
  consistencyRatio:   { p0: 0.2,  p25: 0.3,   p50: 0.4,   p75: 0.55,   p90: 0.7,    p99: 0.85,  p100: 1.0 },

  // ── Legends metrics ──
  legendarySessionCount: { p0: 0, p25: 1,     p50: 3,     p75: 8,      p90: 15,     p99: 30,    p100: 50 },
  growthRatio:        { p0: 0.1,  p25: 0.5,   p50: 1.0,   p75: 2.0,    p90: 4.0,    p99: 8.0,   p100: 20.0 },
  milestoneCount:     { p0: 1,    p25: 3,     p50: 5,     p75: 8,      p90: 10,     p99: 12,    p100: 13 },
  goldenPromptOutput: { p0: 100,  p25: 500,   p50: 1500,  p75: 5000,   p90: 10000,  p99: 30000, p100: 100000 },

  // ── Sub-scorer bands ──
  durationStdDev:     { p0: 0,    p25: 5,     p50: 15,    p75: 30,     p90: 60,     p99: 120,   p100: 300 },
  hourSpread:         { p0: 1,    p25: 4,     p50: 8,     p75: 14,     p90: 18,     p99: 22,    p100: 24 },
  classSpread:        { p0: 1,    p25: 2,     p50: 3,     p75: 4,      p90: 5,      p99: 5,     p100: 5 },
};
```

**Band calibration methodology:** These bands are estimated from expected usage patterns of Claude Code power users. They will be tuned after the first 100 real users generate cards. The key principle is that:
- p50 (median) should produce a score of 50 → Common tier (index ~5)
- p75 should produce ~75 → low Epic (index ~15)
- p90+ should be genuinely exceptional behavior → Legendary territory

---

## 14. Worked Example — Complete Pipeline Trace

**User profile:** A developer who has used Claude Code heavily for 4 months and OpenCode occasionally.

### Input Data

```text
Claude Code: 423 sessions over 4 months
  - Models: Opus (68%), Sonnet (28%), Haiku (4%)
  - Total tokens: 89.4M input, 134.6M output
  - Cache read: 52.3M tokens → hit rate = 52.3/(52.3+89.4-52.3) = 58.5%
  - Tool calls: Edit (2,341), Read (1,892), Bash (987), Write (456), Agent (89), Glob (234), Grep (178)
  - MCPs configured: 6 (github, postgres, figma, slack, sentry, context7)
  - Files created: 234 unique
  - Files edited: 1,456 unique
  - Peak hour: 11pm (23:00)
  - Late-night sessions: 47
  - Longest streak: 42 days
  - Active days: 98 / 120 period days
  - Longest session: 6h 14m (374 min), 41K tokens
  - Max single-day sessions: 18
  - Custom commands: 3, skills: 2, CLAUDE.md: 847 words
  - Estimated cost: $482

OpenCode: 34 sessions over 2 months
  - Models: unknown (estimated as GPT-4o)
  - Estimated tokens: 2.1M input, 3.4M output
  - Tool calls: limited data
  - Active days: 12
```

### Step 3 — Merge Weights

```text
Claude Code: completeness=0.95, sessions=423 → raw=401.85
OpenCode:    completeness=0.55, sessions=34  → raw=18.70

Total = 420.55
Claude Code weight = 401.85 / 420.55 = 0.955 (95.5%)
OpenCode weight    = 18.70 / 420.55  = 0.045 (4.5%)
```

### Step 5 — Scoring

**Identity Score:**

```text
longestStreak = 42 → scoreMetric(42, STREAK_BAND) = interpolate(30-50 range) = 82.0
activeDays = 110 (98+12) → scoreMetric(110, ACTIVE_DAYS_BAND) = 77.0
toolDiversity = 7 tools + 6 MCPs → scoreToolDiversity → 71.0
sessionDiversity → durationStdDev=high, hourSpread=14, classSpread=3 → 62.0
modelVariety = 3 models → scoreMetric(3, MODEL_COUNT_BAND) = 75.0
volume = 457 total → scoreMetric(457, SESSIONS_BAND) = 78.0

identity_composite = 82×0.25 + 77×0.20 + 71×0.15 + 62×0.15 + 75×0.10 + 78×0.15
                   = 20.5 + 15.4 + 10.65 + 9.3 + 7.5 + 11.7
                   = 75.05

→ mapScoreToCard(75.05) → tier: 'epic', index: 16, tierProgress: 0.50
→ Archetype: traits match [nightCoder, streakKing, architect] → best match: "The Midnight Architect" (Shadow Keep)
```

**Power Score:**

```text
totalTokens = 224M → scoreMetric = 81.0
estimatedCost = $482 → scoreMetric = 82.0
cacheHitRate = 0.585 → scoreMetric = 72.0
modelMastery = 3 models, dominant 68% → base 60, no penalty → 60.0
outputInputRatio = 134.6/89.4 = 1.51 → scoreMetric = 90.0
editCount = 1690 → scoreMetric = 78.0

power_composite = 81×0.25 + 82×0.20 + 72×0.15 + 60×0.15 + 90×0.10 + 78×0.15
               = 20.25 + 16.4 + 10.8 + 9.0 + 9.0 + 11.7
               = 77.15

→ mapScoreToCard(77.15) → tier: 'epic', index: 17, tierProgress: 0.61
→ Title: "Token Emperor" (selected from Power title catalog based on high total tokens)
```

**Temporal Score:**

```text
patternSharpness: hour CV = 1.4 (sharp peak at 11pm), day CV = 0.8 → avg 1.1 → 71.0
streakScore = 42 → 82.0
activeDaysScore = 110 → 77.0
lateNightScore = 47 → 72.0
weekendExtremity = abs(22% - 28.57%) = 6.57 → 16.0  (not very polarized)
consistency = std of peak hours across days = 3.2 → hourConsistency = 96.8 → 96.8

temporal_composite = 71×0.25 + 82×0.20 + 77×0.20 + 72×0.15 + 16×0.10 + 96.8×0.10
                   = 17.75 + 16.4 + 15.4 + 10.8 + 1.6 + 9.68
                   = 71.63

→ mapScoreToCard(71.63) → tier: 'epic', index: 16, tierProgress: 0.33
→ Persona: "The Night Owl" (lateNight=true, but no extreme streak → not "Insomniac")
```

### Step 7 — Achievements

Checking relevant achievements:

```text
✓ #1  Night Stalker (47 >= 30 late-night sessions)        → temporal
✓ #2  Model Polyglot (3 >= 4? NO — fails)                 → ✗
✓ #3  Marathon Runner (374 min > 180)                       → legends
✓ #4  Token Tsunami (224M > 50M)                            → power
✓ #5  Streak Lord (42 >= 30)                                → identity
✓ #6  MCP Collector (6 < 10? NO — fails)                   → ✗
✓ #7  The Centurion (457 >= 100)                            → identity
✗ #8  Weekend Warrior (22% < 80%)                           → ✗
✗ #9  Speed Demon (avg session too long)                    → ✗
✗ #10 Cache Master (58.5% < 70%)                            → ✗
✗ #11 Golden Hour (18 < 20)                                 → ✗
✓ #12 Tool Hoarder (6,177 >= 500)                           → specialist
✓ #13 The Architect (234 >= 100 files created)              → specialist
✗ #14 Dawn Patrol (not enough 5-7am sessions)               → ✗
✓ #15 Big Spender ($482 > $200)                             → power
✗ ... (checking all 100) ...
✓ #35 The Megaton (224M > 100M)                             → power
✓ #68 Bash Basher (987 < 1000? NO — fails)                 → ✗
✓ #69 Edit Storm (2,341 >= 2000)                            → specialist

Total unlocked: ~12 achievements
```

**Holographic calculation for Temporal card:**

```text
Temporal-relevant achievements: [#1 Night Stalker (rare)]
Probability = 15% (one rare achievement)
Hash("temporal" + "[1]") % 100 = 67
67 < 15? NO → Not holographic
```

**Holographic calculation for Power card:**

```text
Power-relevant achievements: [#4 Token Tsunami (rare), #15 Big Spender (rare), #35 The Megaton (epic)]
Probability = 15 + 15 + 25 = 55%
Hash("power" + "[4,15,35]") % 100 = 31
31 < 55? YES → ✨ HOLOGRAPHIC!
```

### Final Output

```text
Card 1: IDENTITY — "The Midnight Architect"
  tier: epic, index: 16, tierProgress: 0.50
  holographic: false
  starRating: 4
  stat: HP: 7505
  ability1: "Midnight Surge" / "Active days 11pm–3am: 47"
  ability2: "Streak Mastery" / "42-day unbroken coding run"
  columns: ARCHETYPE="Dark Scholar" | HOUSE="Shadow Keep" | LEVEL="75"
  keyFactors: ["42-day streak", "110 active days"]

Card 2: SPECIALIST — "The Tool Collector"
  tier: epic, index: 16, tierProgress: 0.44
  holographic: false
  starRating: 4
  stat: INT: 72
  ability1: "Edit Storm" / "2,341 files edited"
  ability2: "Bash Commander" / "987 terminal commands"
  columns: MCPS="6" | TOOLS="6,177 calls" | MODELS="3"
  keyFactors: ["architect class 41%", "6,177 tool calls"]

Card 3: POWER — "Token Emperor"
  tier: epic, index: 17, tierProgress: 0.61
  holographic: true ✨
  starRating: 5
  stat: ATK: 134.6M
  ability1: "Cache Whisperer" / "59% cache hit rate achieved"
  ability2: "Opus Devotee" / "claude-opus-4: 68% of tokens"
  columns: INPUT="89.4M" | OUTPUT="134.6M" | COST="$482"
  keyFactors: ["224M total tokens", "$482 estimated cost"]

Card 4: LEGENDS — "The War Chronicler"
  tier: rare, index: 12, tierProgress: 0.60
  holographic: false
  starRating: 3
  stat: DEF: 42
  ability1: "Marathon Session" / "Longest: 6h 14m, 41K tokens"
  ability2: "Best Output" / "Rewrote entire auth system solo" (LLM summarized)
  columns: SESSIONS="457" | LONGEST="6h 14m" | TOP PROMPT="2,400 tkn"
  keyFactors: ["6h 14m marathon", "41K token session"]

Card 5: TEMPORAL — "The Night Owl"
  tier: epic, index: 16, tierProgress: 0.33
  holographic: false
  starRating: 4
  stat: SPD: 72
  ability1: "Night Owl" / "47 late-night sessions logged"
  ability2: "Always On" / "Active 110 out of 120 days"
  columns: PEAK HOUR="11pm" | ACTIVE DAYS="110" | STREAK="42 days"
  keyFactors: ["sharp 11pm peak", "42-day streak"]
```

---

## 15. Power Card & Legends Card Title Catalogs

The Identity card uses archetypes (§9.1) and Temporal uses personas (§9.2). The remaining card types also need title catalogs.

### Power Card Titles

Selected based on the dominant power axis:

```typescript
const POWER_TITLES: { title: string; condition: (p: UserProfile) => boolean }[] = [
  // Mass-dominant
  { title: "Token Emperor",     condition: p => p.totalTokens > 200e6 },
  { title: "Token Titan",       condition: p => p.totalTokens > 100e6 },
  { title: "The Heavyweight",   condition: p => p.totalTokens > 50e6 },
  { title: "Token Crusher",     condition: p => p.totalTokens > 20e6 },

  // Cost-dominant
  { title: "The Whale",         condition: p => p.estimatedTotalCost > 500 },
  { title: "Big Spender",       condition: p => p.estimatedTotalCost > 200 },
  { title: "The Investor",      condition: p => p.estimatedTotalCost > 100 },

  // Cache-dominant
  { title: "Cache God",         condition: p => p.cacheHitRate > 0.85 },
  { title: "The Efficient",     condition: p => p.cacheHitRate > 0.70 },
  { title: "Cache Sage",        condition: p => p.cacheHitRate > 0.55 },

  // Model mastery
  { title: "Model Diplomat",    condition: p => p.modelCount >= 5 },
  { title: "The Polyglot",      condition: p => p.modelCount >= 4 },

  // Output dominant
  { title: "Output Monster",    condition: p => p.totalOutputTokens > 100e6 },
  { title: "The Generator",     condition: p => p.totalOutputTokens > 50e6 },

  // Fallbacks
  { title: "Power User",        condition: p => p.totalTokens > 5e6 },
  { title: "The Spark",         condition: p => true },  // ultimate default
];

// Select first matching title (ordered by impressiveness)
```

### Legends Card Titles

Selected based on the dominant legend pillar:

```typescript
const LEGENDS_TITLES: { title: string; condition: (p: UserProfile) => boolean }[] = [
  // Marathon dominant
  { title: "The Ultramarathoner",  condition: p => p.longestSessionDuration > 360 },
  { title: "The War Chronicler",   condition: p => p.longestSessionDuration > 180 },
  { title: "The Endurance Runner", condition: p => p.longestSessionDuration > 90 },

  // Output dominant
  { title: "The Magnum Opus",     condition: p => p.maxSessionTokens > 500000 },
  { title: "The Epic Writer",     condition: p => p.maxSessionTokens > 200000 },

  // Growth dominant
  { title: "The Phoenix",         condition: p => p.monthOverMonthGrowth > 3 },
  { title: "The Rising Star",     condition: p => p.monthOverMonthGrowth > 1.5 },

  // Volume dominant
  { title: "The Veteran",         condition: p => p.totalSessions > 1000 },
  { title: "The Seasoned",        condition: p => p.totalSessions > 500 },

  // Fallbacks
  { title: "The Journeyman",      condition: p => p.totalSessions > 50 },
  { title: "The Apprentice",      condition: p => true },
];
```

### Specialist Card Titles

Selected based on primary class + secondary signal:

```typescript
const SPECIALIST_TITLES: { title: string; condition: (p: UserProfile) => boolean }[] = [
  // MCP-focused
  { title: "The Tool Collector",  condition: p => p.mcpServerCount >= 10 },
  { title: "MCP Wizard",         condition: p => p.mcpServerCount >= 6 },

  // Class-focused
  { title: "The Code Architect",  condition: p => p.primaryClass == 'architect' && p.classDistribution[0] > 50 },
  { title: "The Bug Slayer",     condition: p => p.primaryClass == 'debugger' && p.classDistribution[1] > 40 },
  { title: "The Strategist",     condition: p => p.primaryClass == 'strategist' && p.classDistribution[2] > 35 },
  { title: "The Janitor King",   condition: p => p.primaryClass == 'janitor' && p.classDistribution[3] > 30 },
  { title: "The Test Evangelist",condition: p => p.primaryClass == 'tester' && p.classDistribution[4] > 25 },

  // Breadth-focused
  { title: "The Generalist",     condition: p => max(p.classDistribution) - min(p.classDistribution) < 10 },
  { title: "The Dual Class",     condition: p => p.classDistribution[classIndex(p.secondaryClass)] > 30 },

  // Volume-focused
  { title: "The Power User",     condition: p => p.toolCallTotal > 5000 },
  { title: "Tool Wielder",       condition: p => p.toolCallTotal > 1000 },

  // Fallbacks
  { title: "The Apprentice",     condition: p => true },
];
```

---

## 16. Superlative Selection (CLI Reveal Phase)

During the dramatic reveal, 6 personal superlatives are shown before the cards. These are selected from a pool of ~20 candidates, ranked by "wow factor."

```typescript
interface Superlative {
  text: string;          // display text with emoji
  wowFactor: number;    // 0-1, how impressive/surprising this stat is
}

FUNCTION selectSuperlatives(profile: UserProfile) → Superlative[6]:
  candidates: Superlative[] = []

  // ── Always-interesting stats ──
  candidates.push({
    text: `You coded past midnight... ${profile.lateNightDays} times`,
    wowFactor: profile.lateNightDays > 30 ? 0.9 : profile.lateNightDays / 40,
  })
  candidates.push({
    text: `Your longest streak: ${profile.longestStreak} days straight`,
    wowFactor: scoreMetric(profile.longestStreak, STREAK_BAND) / 100,
  })
  candidates.push({
    text: `Estimated tokens burned: ${formatComma(profile.totalTokens)}`,
    wowFactor: scoreMetric(profile.totalTokens, TOKENS_BAND) / 100,
  })
  candidates.push({
    text: `Longest single session: ${formatDuration(profile.longestSessionDuration)}`,
    wowFactor: scoreMetric(profile.longestSessionDuration, MARATHON_BAND) / 100,
  })
  candidates.push({
    text: `Most used tool: ${profile.dominantTool} (${formatComma(profile.dominantToolCount)} calls)`,
    wowFactor: 0.5 + (profile.dominantToolCount / max(profile.toolCallTotal, 1)) * 0.3,
  })
  candidates.push({
    text: `Favorite model: ${shortModelName(profile.dominantModel)} (${Math.round(profile.dominantModelPercent)}% of your tokens)`,
    wowFactor: profile.dominantModelPercent > 70 ? 0.7 : 0.4,
  })

  // ── Conditional stats (only if impressive) ──
  IF profile.estimatedTotalCost > 50:
    candidates.push({
      text: `Estimated cost: $${Math.round(profile.estimatedTotalCost)} in API tokens`,
      wowFactor: scoreMetric(profile.estimatedTotalCost, COST_BAND) / 100,
    })
  IF profile.maxSessionsInOneDay > 10:
    candidates.push({
      text: `Most sessions in one day: ${profile.maxSessionsInOneDay} on ${formatDate(profile.maxSessionsDayDate)}`,
      wowFactor: profile.maxSessionsInOneDay > 20 ? 0.85 : 0.6,
    })
  IF profile.mcpServerCount > 3:
    candidates.push({
      text: `MCP servers configured: ${profile.mcpServerCount} integrations`,
      wowFactor: scoreMetric(profile.mcpServerCount, MCP_BAND) / 100,
    })
  IF profile.sessionsWithSubAgents > 10:
    candidates.push({
      text: `Sub-agents spawned in ${profile.sessionsWithSubAgents} sessions`,
      wowFactor: 0.7,
    })
  IF profile.totalFilesCreated > 100:
    candidates.push({
      text: `Files created from scratch: ${formatComma(profile.uniqueFilesCreated)}`,
      wowFactor: 0.65,
    })
  IF profile.sourceCount > 1:
    candidates.push({
      text: `CLI agents used: ${profile.sourcesUsed.join(', ')} (${profile.sourceCount} tools)`,
      wowFactor: 0.6,
    })
  IF profile.cacheHitRate > 0.5:
    candidates.push({
      text: `Cache hit rate: ${Math.round(profile.cacheHitRate * 100)}% — your context game is strong`,
      wowFactor: profile.cacheHitRate > 0.7 ? 0.75 : 0.5,
    })
  IF profile.activeDays > 100:
    candidates.push({
      text: `Active ${profile.activeDays} out of ${profile.periodDays} days — ${Math.round(profile.activeDays/profile.periodDays*100)}% uptime`,
      wowFactor: 0.7,
    })
  IF profile.monthOverMonthGrowth > 1:
    candidates.push({
      text: `Usage grew ${Math.round(profile.monthOverMonthGrowth * 100)}% from first to last month`,
      wowFactor: 0.65,
    })

  // Sort by wowFactor descending, pick top 6
  candidates.sort((a, b) => b.wowFactor - a.wowFactor)
  RETURN candidates.slice(0, 6)
```

**Pacing:** Each superlative is revealed with a 1.5-second gap. The first 3 are guaranteed high-impact (tokens, streak, midnight). The last 3 are chosen dynamically based on what's most impressive in this user's data.

---

## 17. Model Name Normalization

Model names in JSONL vary between versions and providers. Normalize before aggregation:

```typescript
FUNCTION normalizeModelName(raw: string) → string:
  // Strip version suffixes: "claude-opus-4-6" → "claude-opus-4"
  // Strip date suffixes: "claude-3-5-sonnet-20241022" → "claude-3-5-sonnet"
  normalized = raw
    .replace(/-\d{8}$/, '')          // strip YYYYMMDD suffix
    .replace(/-(\d+)$/, '')           // strip trailing version number

  // Map known aliases
  aliases = {
    'claude-3-5-sonnet': 'claude-sonnet-3-5',
    'claude-3-opus': 'claude-opus-3',
    'claude-3-haiku': 'claude-haiku-3',
  }
  RETURN aliases[normalized] ?? normalized

FUNCTION shortModelName(model: string) → string:
  // For display: "claude-opus-4" → "Opus 4"
  short = {
    'claude-opus-4': 'Opus 4',
    'claude-sonnet-4': 'Sonnet 4',
    'claude-haiku-4-5': 'Haiku 4.5',
    'claude-sonnet-3-5': 'Sonnet 3.5',
    'claude-opus-3': 'Opus 3',
    'claude-haiku-3': 'Haiku 3',
    'gpt-4o': 'GPT-4o',
    'gpt-4-turbo': 'GPT-4 Turbo',
    'o1': 'o1',
    'o3-mini': 'o3-mini',
  }
  RETURN short[normalizeModelName(model)] ?? model
```

---

## 18. Fuzzy Model Matching for Pricing

```text
FUNCTION findPriceEntry(model: string, date: Date) → PriceEntry:
  normalized = normalizeModelName(model)

  // Exact match first
  entry = PRICING_TABLE.find(e =>
    e.model == normalized AND date >= e.from AND (!e.until OR date < e.until)
  )
  IF entry: RETURN entry

  // Prefix match: "claude-opus-4" matches "claude-opus-4-6"
  entry = PRICING_TABLE.find(e =>
    normalized.startsWith(e.model) AND date >= e.from AND (!e.until OR date < e.until)
  )
  IF entry: RETURN entry

  // Reverse prefix: "claude-opus-4-6" matches "claude-opus-4"
  entry = PRICING_TABLE.find(e =>
    e.model.startsWith(normalized) AND date >= e.from AND (!e.until OR date < e.until)
  )
  IF entry: RETURN entry

  // Family match: extract provider family
  IF normalized.includes('opus'):   RETURN findLatestEntry('claude-opus')
  IF normalized.includes('sonnet'): RETURN findLatestEntry('claude-sonnet')
  IF normalized.includes('haiku'):  RETURN findLatestEntry('claude-haiku')
  IF normalized.includes('gpt-4'):  RETURN findLatestEntry('gpt-4o')

  // Ultimate fallback
  RETURN PRICING_TABLE.find(e => e.model == '_default')
```
