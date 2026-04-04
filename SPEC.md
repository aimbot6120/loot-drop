# Loot Drop — Spec

> Collectible trading cards for your AI coding life.
> `npx loot-drop`

---

## What is it?

A CLI tool that generates 5 personalized collectible trading cards based on your usage of CLI-based AI coding agents. Spotify Wrapped meets Pokemon cards for developers.

**Supported agents:** Claude Code, OpenCode, Codex (CLI agents only — no IDEs)
**Platform:** Mac + Linux
**Runtime:** Node.js (v18+), distributed via npx
**Output:** 5 PNG trading cards saved locally

---

## How it works

```
npx loot-drop
  → Discovers installed CLI agents and parses local session data
  → Merges data across tools (proportional weighting by data richness)
  → Rule engine independently scores 5 card types
  → Fetches matching card artwork from S3
  → LLM generates flavor text (user's own Claude API key)
  → Renders personalized SVG cards → PNG via resvg-js
  → 1-2 minute dramatic CLI reveal (Ink)
  → 5 PNGs saved to ./loot-drop/
```

---

## The 5 Card Types

### 1. Identity — "Who you are"

**Theme:** Purple (#8b5cf6 on #1a0a2e)
**Inspired by:** Fantasy/sci-fi archetypes (genre-inspired names, no trademarked IP)

Maps user's overall persona to a single archetype based on use-case mix, time patterns, tool affinity, streak behavior, and model loyalty.

**Example archetypes:**

- Late night + debugging + long sessions + Opus → "The Midnight Architect" (Dark Scholar archetype)
- Fast features + many tools + short sessions → "The Velocity Caster" (Storm Mage archetype)

**Card stats:** Archetype name, House alignment, Level (1-100), Superpower, Signature tool

**Scoring inputs:** Streak length (0.25), active days (0.20), tool diversity (0.15), session diversity (0.15), model variety (0.10), total volume (0.15)

---

### 2. Specialist — "What you do"

**Theme:** Gold (#f59e0b on #1a1000)
**Inspired by:** D&D class cards, RPG job boards

Classifies sessions into 5 use-case buckets via hardcoded heuristics (no LLM). User gets a primary + secondary class.

| Class                | Heuristic Signals                                              |
| -------------------- | -------------------------------------------------------------- |
| **Architect**  | Write/Edit dominant, new files created, feature keywords       |
| **Debugger**   | Bash heavy, repeated short sessions, error/fix keywords        |
| **Strategist** | Long user messages, low tool calls, high output tokens         |
| **Janitor**    | Edit dominant, repetitive short sessions, refactor keywords    |
| **Tester**     | Test file patterns (*.test.*, *.spec.*), coverage keywords |

**Card stats:** Primary class, secondary class, % breakdown, MCPs count, tool calls, models used

**Scoring inputs:** Dominant class clarity (0.30), tool call diversity (0.20), MCP count (0.20), session pattern consistency (0.15), classified sessions (0.15)

---

### 3. Power — "How hard you hit"

**Theme:** Cyan (#06b6d4 on #0a1a2e)
**Inspired by:** Pokemon HP bars, MTG power/toughness

Raw scale + efficiency + model mastery + composite strength.

**Four power axes:**

- **Mass** — total tokens, USD burned, messages, edits
- **Velocity** — cache hit rate, avg session length, tokens/min
- **Mastery** — model diversity, appropriate model selection
- **Force** — composite power score, mapped to tier: Bronze / Silver / Gold / Platinum / Obsidian

**Card stats:** Total input tokens, total output tokens, estimated cost (time-aware pricing)

**Cost estimation:** Maintains a historical pricing table mapping model + date → $/token. Best-effort for all models across tools.

**Scoring inputs:** Total tokens (0.25), estimated cost (0.20), cache efficiency (0.15), model mastery (0.15), output ratio (0.10), edit count (0.15)

---

### 4. Legends — "Your hall of fame"

**Theme:** Crimson (#ef4444 on #1a0a0a)
**Inspired by:** Sports hall-of-fame plaques

War stories + milestones + rare feats + career arc.

**Four legend pillars:**

- **War Stories** — marathon session, magnum opus, golden prompt
- **Milestones** — first session, first MCP, first late-night, streak records
- **Rare Feats** — top 1% behaviors (10+ MCPs, 50+ day streak, 100K+ token session)
- **The Arc** — month 1 vs month 6 growth comparison

**Golden prompt:** Never shows raw text (privacy risk). LLM generates a 1-line safe summary: "Asked Claude to refactor an auth system" instead of actual prompt content.

**Card stats:** Total sessions, longest session, top prompt output tokens

**Scoring inputs:** Marathon duration (0.25), best session output (0.20), legendary session count (0.20), growth trajectory (0.15), milestone diversity (0.20)

---

### 5. Temporal — "Your time fingerprint"

**Theme:** Indigo (#6366f1 on #0a0a1a)
**Inspired by:** Astronomy charts, biorhythm cards

**Four temporal layers:**

- **Persona** — evocative title: "The Insomniac", "Morning Sprinter", "Stealth Coder", "Saturday Architect", "Always On"
- **Full Pattern** — peak hour, peak weekday, active days/180, streak, late-night count
- **Heatmap** — GitHub-style 6-month calendar (rendered as real SVG mini-chart)
- **Seasons** — month-over-month sparkline with AI-generated observations

**Card stats:** Peak hour, active days, streak length
**Real mini-charts in SVG:** 7-day distribution bar chart, month-over-month sparkline

**Scoring inputs:** Pattern sharpness (0.25), streak length (0.20), active days (0.20), late-night count (0.15), weekend/weekday extremity (0.10), consistency (0.10)

---

## Card Layout (all types follow this structure)

Refer to sample images: sample_images/1.png through sample_images/6.png

```
┌─────────────────────────────────────────┐
│ CARD_TYPE                    ★★★★☆      │
│ Card Title                   Rarity     │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │                                     │ │
│ │        Character Illustration       │ │
│ │           (from S3)                 │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ │                                     │ │
│ └─────────────────────────────────────┘ │
│ [Icon]  ██████████░░░░ (tier progress)  │
│ STAT: XX              Loot Drop '26     │
│                                         │
│ Abilities                               │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ ▌ Ability Title 1                   │ │
│ │   Sub-tag / fun fact                │ │
│ └─────────────────────────────────────┘ │
│ ┌─────────────────────────────────────┐ │
│ │ ▌ Ability Title 2                   │ │
│ │   Sub-tag / fun fact                │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ ┌───────────┬───────────┬────────────┐  │
│ │  LABEL 1  │  LABEL 2  │  LABEL 3   │  │
│ │  value    │  value    │  value     │  │
│ └───────────┴───────────┴────────────┘  │
│                                         │
│ "Flavor text / witty one-liner"         │
│ #3 / 4 Epic — Loot Drop Series I        │
└─────────────────────────────────────────┘
```

**Card dimensions:** 650 x 1050px (trading card proportions)

---

## Rarity System

### Tiers (20 cards per type, pyramid distribution)

| Tier      | Index Range | Count/Type | Total (5 types) | Art Quality                    |
| --------- | ----------- | ---------- | --------------- | ------------------------------ |
| Common    | 1–8        | 8          | 40              | Simple flat, minimal detail    |
| Rare      | 9–14       | 6          | 30              | More detail, richer colors     |
| Epic      | 15–18      | 4          | 20              | Complex illustrations, effects |
| Legendary | 19–20      | 2          | 10              | Premium detailed art           |

**100 total unique cards** (20 per type)

### Scoring → Index Mapping

Each card type has an independent composite score (0–100):

- 0–40 → Common (mapped to index 1–8)
- 41–65 → Rare (mapped to index 9–14)
- 66–85 → Epic (mapped to index 15–18)
- 86–100 → Legendary (mapped to index 19–20)

**Independent scoring:** A user can get Legendary Identity + Common Power. Each card type is scored separately.

### Tier Progress Bar

XP bar on each card shows progress within current tier toward the next tier. Motivates re-generation.

### Card Numbering

Format: `#3 / 4 Epic — Loot Drop Series I`

- Position within tier / total cards in tier + tier name + brand

### Summary Explanation

Each card shows 1-2 key factors explaining the rarity:

- "Legendary because: 42-day streak + 14 MCPs configured"

---

## Holographic Variant

Holographic is a visual treatment, **not a rarity tier**. Can apply to any tier.

**Trigger:** Achievement-based. Each unlocked achievement increases holographic probability for its card type.

**Probability:** Base 0%. Each relevant achievement → +15%. At 4+ achievements → guaranteed holographic.

**Visual:** Programmatic SVG filter — rainbow gradient overlay, shimmer effect, enhanced glow. Applied at render time.

---

## Achievement System


### Identity (what kind of dev you are)

| #  | Achievement        | Criteria                                                 | Rarity    |
| -- | ------------------ | -------------------------------------------------------- | --------- |
| 5  | Streak Lord        | 30+ day consecutive streak                               | Rare      |
| 7  | The Centurion      | 100+ total sessions                                      | Common    |
| 18 | Multi-Tool         | Used all 3 CLI agents (build/plan/general)               | Rare      |
| 19 | Iron Streak        | 60+ day consecutive streak                               | Epic      |
| 23 | The Obsessed       | 500+ total sessions                                      | Rare      |
| 24 | The Devoted        | 1000+ total sessions                                     | Epic      |
| 25 | Legendary Streak   | 90+ day consecutive streak                               | Legendary |
| 26 | The Immortal       | 180-day streak — all 6 months                           | Legendary |
| 27 | First Blood        | Completed first session                                  | Common    |
| 28 | The Regular        | Active 5+ days per week for 4 consecutive weeks          | Rare      |
| 29 | No Days Off        | Active every single weekday for a month                  | Epic      |
| 30 | Comeback Kid       | Resumed after 14+ day gap and hit 10+ sessions next week | Rare      |
| 31 | The Convert        | Switched primary model mid-period and stayed             | Rare      |
| 32 | Jack of All Trades | Used all 5 Claude models at least once                   | Rare      |
| 33 | Renaissance Dev    | Top 2 use-case types within 10% of each other            | Rare      |
| 34 | The Completionist  | Unlocked achievements in all 5 card types                | Legendary |

---

### Power (raw scale and dominance)

| #  | Achievement        | Criteria                                                     | Rarity    |
| -- | ------------------ | ------------------------------------------------------------ | --------- |
| 2  | Model Polyglot     | Used 4+ different models                                     | Rare      |
| 4  | Token Tsunami      | Total tokens > 50M                                           | Rare      |
| 10 | Cache Master       | Cache hit rate > 70%                                         | Rare      |
| 15 | Big Spender        | Estimated cost > $200                                        | Rare      |
| 17 | Opus Loyalist      | 80%+ tokens on Opus models                                   | Rare      |
| 35 | The Megaton        | Total tokens > 100M                                          | Epic      |
| 36 | The Gigaton        | Total tokens > 500M                                          | Legendary |
| 37 | Haiku Sprinter     | 80%+ sessions using Haiku — pure speed                      | Rare      |
| 38 | Whale              | Estimated cost > $500                                        | Epic      |
| 39 | The Patron         | Estimated cost > $1000                                       | Legendary |
| 40 | Cache God          | Cache hit rate > 85%                                         | Epic      |
| 41 | Output Monster     | Total output tokens > 30M                                    | Rare      |
| 42 | Input Overlord     | Total input tokens > 70M                                     | Rare      |
| 43 | The Efficient      | Avg output/input ratio > 1.5x across 100+ sessions           | Rare      |
| 44 | Model Diplomat     | Used every available model in the same week                  | Epic      |
| 45 | Zero Waste         | Cache read tokens > cache creation tokens                    | Rare      |
| 46 | The Hoarder        | Total messages > 10,000                                      | Epic      |
| 47 | Sonnet Supreme     | 80%+ tokens on Sonnet — the pragmatist's choice             | Rare      |
| 48 | Cost Per Token God | Estimated cost per 1M tokens below $3 avg (cache efficiency) | Epic      |
| 49 | The Economist      | Avg cost per day < $1 with > 5 sessions/day for a month      | Rare      |

---

### Temporal (when you code)

| #  | Achievement        | Criteria                                                     | Rarity |
| -- | ------------------ | ------------------------------------------------------------ | ------ |
| 1  | Night Stalker      | 30+ sessions between 11pm–4am                               | Rare   |
| 8  | Weekend Warrior    | 80%+ of sessions on weekends                                 | Rare   |
| 14 | Dawn Patrol        | 20+ sessions between 5am–7am                                | Rare   |
| 22 | Always On          | Active 160+ out of 180 days                                  | Epic   |
| 50 | The Vampire        | 50+ sessions between midnight–3am                           | Epic   |
| 51 | Sunrise Coder      | 10+ sessions that started before 6am                         | Rare   |
| 52 | The Ghost          | 20+ sessions between 3am–5am                                | Epic   |
| 53 | Lunch Rusher       | 30+ sessions between 12pm–1pm                               | Common |
| 54 | 9-to-5er           | 80%+ of sessions between 9am–5pm Mon–Fri                   | Common |
| 55 | The Insomniac      | Late-night sessions on 30+ distinct calendar days            | Rare   |
| 56 | Monday Warrior     | Most active day = Monday across the period                   | Common |
| 57 | Friday Night Fever | 20+ sessions on Friday nights after 8pm                      | Rare   |
| 58 | The Monk           | 30+ sessions on Sunday mornings before 10am                  | Rare   |
| 59 | Holiday Hacker     | Active on 3+ public holidays                                 | Rare   |
| 60 | Season of Fire     | Any single month with 200+ sessions                          | Epic   |
| 61 | The Sprinter       | Any 7-day window with 80+ sessions                           | Rare   |
| 62 | Dead Zone          | Gap of 7+ days followed by immediate return to daily usage   | Common |
| 63 | Consistent Carl    | Hourly distribution std deviation < 2 — same time every day | Rare   |
| 64 | Peak Hours         | 50%+ of sessions in the same 3-hour window daily             | Rare   |
| 65 | The Bimodal        | Two distinct peak hours (morning AND night) both 20%+        | Epic   |

---

### Specialist (how you use Claude)

| #  | Achievement        | Criteria                                                         | Rarity    |
| -- | ------------------ | ---------------------------------------------------------------- | --------- |
| 6  | MCP Collector      | 10+ MCPs configured                                              | Rare      |
| 9  | Speed Demon        | Avg session < 5 minutes, 50+ sessions                            | Rare      |
| 12 | Tool Hoarder       | 500+ total tool calls                                            | Rare      |
| 13 | The Architect      | 100+ files created                                               | Rare      |
| 20 | The Minimalist     | Avg < 3 tool calls/session, 50+ sessions                         | Rare      |
| 66 | MCP Maximalist     | 20+ MCPs configured                                              | Epic      |
| 67 | MCP Fanatic        | 30+ MCPs configured                                              | Legendary |
| 68 | Bash Basher        | 1000+ bash tool calls                                            | Rare      |
| 69 | Edit Storm         | 2000+ total file edits                                           | Epic      |
| 70 | The Surgeon        | Avg edit size < 10 lines, 500+ edits — precise, minimal changes | Rare      |
| 71 | The Bulldozer      | Avg edit size > 100 lines, 200+ edits — goes big                | Rare      |
| 72 | Skill Hacker       | 5+ custom skills defined in skills/                              | Rare      |
| 73 | Command Builder    | 10+ custom commands defined in commands/                         | Rare      |
| 74 | CLAUDE.md Novelist | CLAUDE.md word count > 1000                                      | Rare      |
| 75 | The Automator      | Sub-agent spawned in 20+ sessions                                | Epic      |
| 76 | Agent Wrangler     | Sub-agent spawned in 50+ sessions                                | Legendary |
| 77 | Read Heavy         | Read tool calls > edit tool calls by 3x                          | Common    |
| 78 | Write First        | Write tool calls > Read tool calls                               | Rare      |
| 79 | The Purist         | 0 MCP servers, pure CLI only                                     | Common    |
| 80 | Web Crawler        | WebSearch tool used 100+ times                                   | Rare      |
| 81 | Context Pinner     | Uses context pinning in 20+ sessions                             | Rare      |
| 82 | Refactor King      | Edit-dominant with refactor/cleanup keywords — 50+ sessions     | Rare      |
| 83 | Test Evangelist    | *.test.* or *.spec.* files in 30+ sessions                   | Rare      |
| 84 | The Debugger       | Error/fix/stack-trace keywords in 50+ sessions                   | Rare      |

---

### Legends (your greatest moments)

| #   | Achievement        | Criteria                                                               | Rarity    |
| --- | ------------------ | ---------------------------------------------------------------------- | --------- |
| 3   | Marathon Runner    | Single session > 3 hours                                               | Rare      |
| 11  | Golden Hour        | 20+ sessions in a single calendar day                                  | Epic      |
| 16  | The Novelist       | Single prompt > 2000 tokens                                            | Rare      |
| 21  | Midnight Marathon  | Session > 2 hours starting after midnight                              | Rare      |
| 85  | The Ultramarathon  | Single session > 6 hours                                               | Legendary |
| 86  | Token Bomb         | Single session > 500K tokens                                           | Epic      |
| 87  | The Megaprompt     | Single prompt > 5000 tokens                                            | Epic      |
| 88  | Black Friday       | 30+ sessions in a single calendar day                                  | Legendary |
| 89  | The Wall           | Session that hit context limit and continued in a new one within 5 min | Rare      |
| 90  | The Comeback       | Worst week followed by best week in same month                         | Rare      |
| 91  | The Eruption       | 10x normal daily session count on a single day                         | Epic      |
| 92  | One-Shot Wonder    | Single-session project that produced 50+ file edits                    | Epic      |
| 93  | The Binge          | 5+ consecutive sessions with < 10 min gap between them                 | Rare      |
| 94  | The Philosopher    | Single assistant response > 10K tokens                                 | Rare      |
| 95  | Deep Dive          | Session with 50+ tool calls                                            | Rare      |
| 96  | The Saga           | Session with 100+ messages                                             | Epic      |
| 97  | The Epic           | Session with 200+ messages                                             | Legendary |
| 98  | First of the Night | First session of 10+ started after midnight                            | Common    |
| 99  | The Grand Finale   | Last session of the 6-month period > 2 hours long                      | Rare      |
| 100 | The Legend         | Holds at least one Legendary achievement in every card type            | Legendary |

---

## Rarity distribution

| Rarity    | Count | Holographic boost |
| --------- | ----- | ----------------- |
| Common    | 10    | +5%               |
| Rare      | 57    | +15%              |
| Epic      | 24    | +25%              |
| Legendary | 9     | +40%              |

Achievement #100 —** ****The Legend** — is the secret capstone. It only unlocks if the user has earned at least one Legendary-tier achievement across all five card types. It's the rarest thing in the whole Wrap, and the one worth putting on a share card.

---

## Data Sources

### Claude Code (primary)

**Location:** `~/.claude/`
**Format:** JSONL per session
**Parse depth:** Full content

**Data extracted:**

- Session timestamps, duration
- Model per request (opus, sonnet, haiku)
- Token counts (input, output, cache read, cache write)
- Tool calls (name, arguments, results)
- User + assistant message content
- File paths edited/created
- Error messages

**Secondary:** settings.json, .mcp.json, CLAUDE.md files, commands/, plugins/

### OpenCode

**Location:** `~/.local/share/opencode/storage/session_diff/`
**Format:** JSON diff files (avoids SQLite dependency)
**Parse depth:** Full content from JSON exports

**Secondary:** `~/.config/opencode/opencode.json`, tool-output/

### Codex

**Location:** `~/.codex/`
**Format:** TBD (best-effort discovery of JSON/JSONL)
**Parse depth:** Best-effort

### Data Merge

**Proportional weighting** by data richness:

```
weight = (fields_available / max_fields) × session_count
```

Prevents shallow data from a barely-used tool from diluting the rich profile from the primary tool.

### Parsing Rules

- **Full content parsing** — reads entire session files
- **Best-effort, no warnings** — malformed files are silently skipped
- **Zero data leaves the machine** (except LLM calls — see below)

---

## LLM Integration

### Purpose

1. Flavor text (witty one-liner per card)
2. Golden prompt summarization (Legends card — safe 1-line summary)

### Configuration

- Uses user's own `ANTHROPIC_API_KEY` (same as Claude Code)
- **Silent by default** — no permission prompt, ~$0.05 total
- `--no-ai` flag disables all LLM calls → template fallback
- No API key found → silent template fallback
- Model: Haiku (cheapest, sufficient for one-liners)

### Call Design

- **5 sequential calls**, one per card
- Sequential to avoid rate limits; if one fails, only that card falls back
- Payload: sanitized metadata only (timestamps, tool names, token counts, model names)
- **NEVER sent:** raw prompts, code content, file paths, URLs, API keys

### Template Fallback (~50 templates per card type)

```
"{total_tokens_abbreviated} tokens consumed. The servers felt it."
"Peak hour: {peak_hour}. The rest of the world sleeps."
```

---

## Rendering

### Engine

**resvg-js** (~10MB) — SVG → PNG. No headless browser needed.

Cards are designed as **native SVG** (not HTML/CSS):

- Gradients: `<linearGradient>`, `<radialGradient>`
- Shadows: `<filter>` + `<feDropShadow>`, `<feGaussianBlur>`
- Glow effects: `<filter>` + blur + composite
- Mini-charts: `<path>` (sparklines), `<rect>` (bar charts)

### Font

**Google Fonts CDN** — Inter (400/600/700) referenced in SVG `<style>` @import.

### Procedural Variation

Same card index = same base art. Per-user uniqueness via SVG filters:

- Hue rotation (hash of user data)
- Saturation/opacity adjustments
- Pattern overlays
- Glow intensity variation

### Output

- 5 PNGs saved to `./loot-drop/`
- 650 x 1050px
- Files: `identity.png`, `specialist.png`, `power.png`, `legends.png`, `temporal.png`

---

## CLI UX

### Technology

**Ink** (React for CLI) — `ink`, `ink-spinner`, `ink-gradient`, `ink-big-text`

### Dramatic Reveal Flow (~60-75 seconds)

| Phase                 | Duration | Content                                       |
| --------------------- | -------- | --------------------------------------------- |
| Agent scan            | 2-3s     | Discover tools + session counts               |
| Personal superlatives | 8-10s    | 6 personal records, one at a time (1.5s gaps) |
| Rule engine           | 5-7s     | Each card scored, tier revealed one by one    |
| Achievements          | 5-7s     | Unlocked badges, locked as "???"              |
| Fetch + render        | 3-5s     | Real progress (S3 + LLM + PNG)                |
| Card reveal           | 15-20s   | Each card with 3-4s pause between             |

### Personal Superlatives (revealed during flow)

- "You coded past midnight... 47 times"
- "Your longest streak: 42 days straight"
- "Estimated tokens burned: 224,000,000"
- "Longest single session: 6h 14m"
- "Most used tool: Edit (3,847 calls)"
- "Favorite model: Opus (71% of your tokens)"

---

## Asset Pipeline

### S3 Storage

**200 base assets:** 100 character illustrations + 100 icons (20 per type)

```
s3://loot-drop-assets/
├── images/{type}/{uuid}.png     # 100 files
├── icons/{type}/{uuid}.png      # 100 files
└── manifest.json                # Maps (type, index) → UUID
```

- Direct S3 access (no CDN for v1)
- Public-read bucket
- UUID filenames prevent enumeration

### Art Style

**Character illustrations** — stylized art matching archetypes:

- Identity: cloaked figures, hero poses, mystical archetypes
- Specialist: tool-wielding characters, craftsmen
- Power: energy beings, elemental forces
- Legends: trophy holders, monument builders
- Temporal: clock-themed figures, cosmic beings

**Quality scales with tier:** Common = flat/minimal → Legendary = premium/detailed

### Generation

- **DALL-E 3** — ~$0.04/image × 200 = **~$8 total**
- Scripts at `scripts/asset-gen/` in the repo
- One-time batch job during development

---

## Non-Functional Requirements

| Requirement   | Value                                           |
| ------------- | ----------------------------------------------- |
| Min sessions  | 10+ across all agents                           |
| Cooldown      | 30 days (soft local lock,`--force` to bypass) |
| Re-generation | Replaces previous cards entirely                |
| Internet      | Required (S3 fetch + optional LLM)              |
| OS            | Mac + Linux only                                |
| Sharing       | Just PNG files — user shares manually          |
| Package size  | ~18MB (Ink + resvg-js + Anthropic SDK)          |

### Performance Targets

| Phase                      | Target          |
| -------------------------- | --------------- |
| Data parse (1000 sessions) | < 10s           |
| Rule engine                | < 1s            |
| S3 fetch (10 files)        | < 5s            |
| LLM calls (5 sequential)   | < 15s           |
| SVG → PNG (5 cards)       | < 5s            |
| **Total compute**    | **< 45s** |
| Dramatic reveal pacing     | ~30s on top     |

---

## Project Structure

Single npm package, modular directories:

```
loot-drop/
├── src/
│   ├── cli/              # Ink terminal UI
│   ├── parsers/          # Claude Code, OpenCode, Codex parsers + merger
│   ├── engine/           # 5 card scorers + achievement evaluator
│   ├── renderer/         # SVG templates, charts, filters, holographic
│   ├── assets/           # S3 fetcher + manifest parser
│   ├── llm/              # Flavor text, summarization, template fallback
│   └── utils/            # Cooldown, pricing table
├── scripts/asset-gen/    # DALL-E generation + S3 upload (dev only)
└── test/
```

---

## Cost

| Item                      | Cost      | Who Pays             |
| ------------------------- | --------- | -------------------- |
| Asset generation (DALL-E) | ~$8       | Developer (one-time) |
| S3 storage                | ~$0.01/mo | Developer            |
| S3 transfer per user      | ~$0.001   | Developer            |
| LLM flavor text per user  | ~$0.05    | User's own API key   |

---

## Out of Scope (v1)

- Windows support
- IDE tool parsing (Cursor, Windsurf, Antigravity, VSCode)
- Web version
- Global leaderboards / percentile rankings
- Series II (new art sets)
- Animated/GIF cards
- Social sharing URLs / upload
- Collection tracking across regenerations
- SQLite parsing (OpenCode uses JSON exports instead)
