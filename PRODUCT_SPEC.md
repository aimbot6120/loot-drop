# Loot Drop — Product Research Document

> *Collectible trading cards for your AI coding life.*

**Package:** `npx loot-drop`
**Tagline:** "Your AI coding stats, dropped as loot."
**Version:** v1 Spec
**Date:** April 2026

---

## 1. Product Vision

Loot Drop is a CLI tool that generates 5 personalized collectible trading cards based on a developer's usage of CLI-based AI coding agents (Claude Code, OpenCode, Codex). It parses local session data, scores usage patterns through a rule engine, and renders beautiful PNG trading cards with pre-generated character artwork — like Spotify Wrapped meets Pokémon cards for developers.

### Core Loop

```
Developer installs → npx loot-drop
    → Parses local AI agent data (sessions, configs, conversations)
    → Rule engine scores 5 card types independently
    → Fetches matching card artwork from S3
    → Renders 5 personalized PNG cards with real stats
    → Dramatic 1-2 minute CLI reveal experience
    → 5 PNG files saved locally for sharing
```

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     BUILD-TIME PIPELINE                      │
│  (runs once during development, not at user runtime)         │
│                                                              │
│  scripts/asset-gen/                                          │
│  ├── DALL-E 3 API → 100 character illustrations (20/type)   │
│  ├── DALL-E 3 API → 100 card icons (20/type)                │
│  ├── Procedural SVG variation engine                         │
│  └── Upload to S3 bucket (public, UUID filenames)            │
└─────────────────────────────────────────────────────────────┘
                              │
                    S3 (200 base assets)
                              │
┌─────────────────────────────────────────────────────────────┐
│                     RUNTIME PIPELINE                         │
│  (runs on user's machine via npx)                            │
│                                                              │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐                │
│  │  Claude   │   │ OpenCode │   │  Codex   │                │
│  │  Code     │   │  JSON    │   │  Parser  │                │
│  │  Parser   │   │  Parser  │   │          │                │
│  └────┬──────┘   └────┬─────┘   └────┬─────┘                │
│       └───────────┬────┘              │                      │
│                   ▼                   │                      │
│         ┌─────────────────┐          │                      │
│         │  Unified Data   │◄─────────┘                      │
│         │  Merger          │                                 │
│         │  (proportional   │                                 │
│         │   weighting)     │                                 │
│         └────────┬─────────┘                                │
│                  ▼                                            │
│         ┌─────────────────┐                                 │
│         │  Rule Engine     │                                 │
│         │  (5 independent  │                                 │
│         │   scorers)       │                                 │
│         └────────┬─────────┘                                │
│                  ▼                                            │
│         Card indices (1-20 per type)                         │
│         + Achievement flags                                  │
│                  │                                            │
│      ┌───────────┼───────────┐                              │
│      ▼           ▼           ▼                              │
│  ┌────────┐ ┌────────┐ ┌──────────┐                        │
│  │ S3     │ │ SVG    │ │ LLM Call │                        │
│  │ Fetch  │ │ Card   │ │ (flavor  │                        │
│  │ (art + │ │ Render │ │  text,   │                        │
│  │  icon) │ │ Engine │ │  summary)│                        │
│  └───┬────┘ └───┬────┘ └────┬─────┘                        │
│      └──────────┼────────────┘                              │
│                 ▼                                             │
│         ┌─────────────────┐                                 │
│         │  resvg-js        │                                 │
│         │  SVG → PNG       │                                 │
│         └────────┬─────────┘                                │
│                  ▼                                            │
│         5 PNG files saved to ./loot-drop/                    │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Card Types

### 3.1 Identity Card — "Who you are"

**Theme:** Dark purple (see sample_images/6.png)
**Inspired by:** Fantasy/sci-fi archetypes, hero alignments

**What it captures:** The user's overall persona derived from the full dataset — use-case mix, time patterns, tool affinity, streak behavior, and model usage — distilled into a single archetype.

**Archetype assignment:** The rule engine maps dominant traits to archetypes using genre-inspired names (no trademarked IP). Example: A user who codes late at night, favors debugging, runs long sessions, and uses Opus heavily → "The Midnight Architect" (Dark Scholar archetype). A user who churns features fast, short sharp sessions → "The Velocity Caster" (Storm Mage archetype).

**Card face elements:**

- Card type label: "IDENTITY"
- Archetype name (e.g., "The Midnight Architect")
- Rarity badge (Common / Rare / Epic / Legendary)
- Star rating (1-5 stars based on index)
- Character illustration (from S3)
- Card icon (from S3)
- XP/tier progress bar
- Stat: HP (composite power level)
- Brand label: "Loot Drop Series I"
- **Abilities section (2 full-width rows):**
  - Row 1: Title + sub-tag (e.g., "Midnight Surge" / "Active days 11pm–3am: 47")
  - Row 2: Title + sub-tag (e.g., "Streak Mastery" / "42-day unbroken coding run")
- **3 stat columns (1/3 width each):**
  - ARCHETYPE (e.g., "Architect")
  - HOUSE (e.g., "Night Tower")
  - LEVEL (e.g., "87")
- **Bottom line remark:** AI-generated flavor text (e.g., *"Conjures entire systems from a single prompt at 2am."*)
- **Card number:** `#3 / 4 Epic — Loot Drop Series I`

**Scoring formula inputs:**

- Streak length (consecutive active days)
- Total active days
- Unique tools/MCPs configured
- Session diversity (time patterns, model variety)
- Total usage volume

**Rarity tiers:** Common → Rare → Epic → Legendary (composite of above)

---

### 3.2 Specialist Card — "What you do"

**Theme:** Dark gold/amber (see sample_images/1.png)
**Inspired by:** D&D class cards, RPG job boards

**What it captures:** The breakdown of what the user actually uses AI coding for — classified into five use-case buckets with percentages and a dominant class title.

**Five specializations (hardcoded heuristic classification):**

| Class                | Heuristic Signals                                                                  |
| -------------------- | ---------------------------------------------------------------------------------- |
| **Architect**  | Write/Edit tool dominant, new files created, feature-building keywords             |
| **Debugger**   | Bash heavy, repeated short sessions, error/fix keywords, stack traces              |
| **Strategist** | Long user messages, low tool calls, high output tokens, planning keywords          |
| **Janitor**    | Edit dominant, repetitive short sessions, refactor/cleanup keywords                |
| **Tester**     | Test file patterns (*.test.*, *.spec.*), coverage keywords, assertion patterns |



### Architect

*Builds worlds from nothing*

| Name                          | Subclass flavour                          |
| ----------------------------- | ----------------------------------------- |
| **The Runewright**      | Inscribes systems into existence          |
| **The Artificer**       | Crafts living, breathing constructs       |
| **The Worldforger**     | Shapes entire realms from raw materials   |
| **The Codex Weaver**    | Threads logic into tapestries of function |
| **The Grand Architect** | Classic. Earned. Undeniable.              |
| **The Vaultbuilder**    | Lays foundations others build upon        |
| **The Spellwright**     | Turns intention into structure            |
| **The Dungeon Maker**   | Literal D&D energy — builds the maze     |

---

### Debugger

*Hunts what others fear*

| Name                         | Subclass flavour                           |
| ---------------------------- | ------------------------------------------ |
| **The Witch Hunter**   | Tracks curses through dark logs            |
| **The Inquisitor**     | Interrogates every line until it confesses |
| **The Ghoststalker**   | Finds bugs that shouldn't exist            |
| **The Blood Tracker**  | Follows the stack trace like a trail       |
| **The Exorcist**       | Drives out corruption from the codebase    |
| **The Hex Breaker**    | Specialist in cursed legacy code           |
| **The Dungeon Delver** | Goes deepest into the stack                |
| **The Bane**           | Named after the thing that destroys bugs   |

---

### Strategist

*Thinks before swinging*

| Name                       | Subclass flavour                       |
| -------------------------- | -------------------------------------- |
| **The Oracle**       | Sees outcomes before they happen       |
| **The Sage**         | Pure knowledge, minimal action         |
| **The War Counsel**  | Advises before every battle            |
| **The Lorekeeper**   | Holds all context, all history         |
| **The Grand Vizier** | Whispers the right answer to power     |
| **The Tactician**    | Plans the campaign, not just the fight |
| **The Seer**         | Long messages, long vision             |
| **The Chronicler**   | Documents, plans, then acts            |

---

### Janitor

*The thankless hero*

| Name                        | Subclass flavour                           |
| --------------------------- | ------------------------------------------ |
| **The Purifier**      | Cleanses code of all corruption            |
| **The Tidecaller**    | Commands the chaos into order              |
| **The Groundskeeper** | Keeps the estate immaculate                |
| **The Dustwalker**    | Lives in the parts nobody else touches     |
| **The Reclaimant**    | Recovers what was lost to entropy          |
| **The Warden**        | Enforces standards nobody else enforces    |
| **The Scourge**       | Hunts dead code, unused imports, tech debt |
| **The Mender**        | Quiet, consistent, indispensable           |

---

### Tester

*The last line of defence*

| Name                         | Subclass flavour                               |
| ---------------------------- | ---------------------------------------------- |
| **The Sentinel**       | Nothing ships without their blessing           |
| **The Arbiter**        | Pass or fail — no in between                  |
| **The Truthseeker**    | Asserts reality against expectation            |
| **The Proving Ground** | Every claim must be verified                   |
| **The Wardkeeper**     | Guards the boundary between working and broken |
| **The Vanguard**       | Tests before the battle begins                 |
| **The Doubter**        | Healthy skepticism as a superpower             |
| **The Crucible**       | Everything gets tested in fire                 |



A user gets a **primary class + secondary class** (e.g., "Architect / Debugger").

**Card face elements:**

- Card type label: "SPECIALIST"
- Class title (e.g., "The Wardkeeper")
- Rarity badge
- Character illustration (class-themed)
- Card icon
- XP/tier progress bar
- Stat: INT (intelligence/skill composite)
- **Abilities section (2 rows):**
  - Row 1: Primary ability (e.g., "MCP master" / "github · postgres · figma + 11 more")
  - Row 2: Secondary ability (e.g., "Model hopper" / "All 5 Claude models used")
- **3 stat columns:**
  - MCPS (count)
  - TOOLS (total calls)
  - MODELS (unique count)
- **Bottom remark + card number**

**Scoring formula inputs:**

- Dominant specialization percentage
- Breadth of specialization (how evenly spread)
- Tool call diversity
- Number of unique MCPs
- Session pattern consistency

---

### 3.3 Power Card — "How hard you hit"

**Theme:** Dark cyan/teal (see sample_images/5.png)
**Inspired by:** Pokémon HP bars, MTG power/toughness

**What it captures:** Four power dimensions combined — raw scale, efficiency, model mastery, and composite strength.

**The four power axes (data model):**

| Axis               | What it measures         | Key metrics                                                                      |
| ------------------ | ------------------------ | -------------------------------------------------------------------------------- |
| **Mass**     | Raw volume               | Total tokens (input+output), USD burned, messages sent, edits made               |
| **Velocity** | Speed & efficiency       | Cache hit rate, avg session length, tokens-per-minute, fastest session           |
| **Mastery**  | Model intelligence       | Model diversity, appropriate model selection (Opus for complex, Haiku for speed) |
| **Force**    | Composite score (1-1000) | Weighted formula across all three axes. THE number on the card.                  |

**Power tier badges:** Bronze / Silver / Gold / Platinum / Obsidian

**Card face elements (simpler presentation of 4D data):**

- Card type label: "POWER"
- Power title (e.g., "Token Emperor")
- Rarity badge (or "Holographic" variant)
- Energy/power illustration
- Card icon
- XP/tier progress bar
- Stat: ATK (output tokens as attack power)
- **Abilities section (2 rows):**
  - Row 1: Primary power trait (e.g., "Cache Whisperer" / "68% cache hit rate achieved")
  - Row 2: Model mastery (e.g., "Opus devotee" / "claude-opus-4: 71% of tokens")
- **3 stat columns:**
  - INPUT (total input tokens, abbreviated)
  - OUTPUT (total output tokens, abbreviated)
  - COST (estimated USD, time-aware pricing)
- **Bottom remark + card number**

**Cost estimation:**

- Time-aware pricing table mapping model + date → $/token
- Maintained for: Claude models (all versions), GPT-4/4o/o1 (Codex), other models encountered
- Best-effort: if model pricing is unknown, estimate based on closest known model class

**Scoring formula inputs:**

- Total tokens consumed
- Estimated cost
- Cache hit ratio
- Model diversity score
- Token efficiency (output/input ratio)

---

### 3.4 Legends Card — "Your hall of fame"

**Theme:** Deep red/crimson (see sample_images/4.png)
**Inspired by:** Sports hall-of-fame plaques, achievement trophy cases

**What it captures:** Four legend pillars — war stories, milestones, rare feats, and the career arc.

**The four legend pillars (data model):**

| Pillar                | What it captures                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| **War Stories** | Marathon session (longest), Magnum Opus (most output), Golden Prompt (most impactful single message) |
| **Milestones**  | First session, first MCP, first late-night session, streak records                                   |
| **Rare Feats**  | Top 1% behaviors: 10+ MCPs, 50+ day streak, 100K+ token single session, all models used              |
| **The Arc**     | Month 1 vs Month 6 comparison. Growth trajectory.                                                    |

**Card face elements (simpler presentation):**

- Card type label: "LEGEND"
- Legend title (e.g., "The War Chronicler")
- Rarity badge
- Trophy/monument illustration
- Card icon
- XP/tier progress bar
- Stat: DEF (defensive power / resilience metric)
- **Abilities section (2 rows):**
  - Row 1: Marathon stat (e.g., "Marathon Session" / "Longest: 6h 14m, 41K tokens")
  - Row 2: Best output (e.g., "Best Output" / LLM-summarized description of what was built)
- **3 stat columns:**
  - SESSIONS (total count)
  - LONGEST (duration of marathon)
  - TOP PROMPT (output tokens generated by best prompt)
- **Bottom remark:** AI-generated narrative flavor text
- **Card number**

**Golden Prompt handling:**

- Do NOT show raw prompt text (privacy risk — may contain project names, URLs, credentials)
- Use LLM to generate a 1-line summary: "Asked Claude to refactor an auth system" instead of the raw text
- The LLM summarization call is part of the 5 sequential flavor text calls

**Scoring formula inputs:**

- Marathon session duration and token count
- Best single-session output
- Number of "legendary threshold" sessions (top 1% by token count)
- Streak records
- Usage growth trajectory (month-over-month)

---

### 3.5 Temporal Card — "Your time fingerprint"

**Theme:** Dark navy/indigo (see sample_images/3.png)
**Inspired by:** Astronomy charts, biorhythm cards

**What it captures:** Four temporal layers — persona, full pattern, heatmap, and seasons.

**The four temporal layers (data model):**

| Layer                  | What it captures                                                                                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Persona**      | Single evocative title: "The Insomniac", "Morning Sprinter", "Stealth Coder", "Saturday Architect", "Always On" |
| **Full Pattern** | Peak hour, peak weekday, active days out of 180, streak, late night count, 7-day distribution                   |
| **Heatmap**      | GitHub-style 6-month calendar (intensity = sessions + tokens per day)                                           |
| **Seasons**      | Month-over-month sparkline. AI-generated one-line observation per notable spike                                 |

**Card face elements (simpler presentation with real mini-charts):**

- Card type label: "TEMPORAL"
- Temporal identity title (e.g., "The Night Owl")
- Rarity badge
- Clock/cosmic illustration
- Card icon
- XP/tier progress bar
- Stat: SPD (speed/temporal score)
- **Real mini-charts rendered in SVG:**
  - 7-day distribution bar chart (small, inline)
  - Month-over-month sparkline (if space permits)
- **Abilities section (2 rows):**
  - Row 1: Primary temporal trait (e.g., "Night owl" / "47 late-night sessions logged")
  - Row 2: Secondary trait (e.g., "Monday warrior" / "Most active day: Monday")
- **3 stat columns:**
  - PEAK HOUR (e.g., "11pm")
  - ACTIVE DAYS (e.g., "142")
  - STREAK (e.g., "42 days")
- **Bottom remark + card number**

**Scoring formula inputs:**

- Consistency of time patterns (sharper peak = more interesting)
- Streak length
- Active days count
- Late night session count
- Weekend vs weekday distribution extremity

---

## 4. Rarity System

### 4.1 Tiers

| Tier      | Index Range | Cards per Type | Total (5 types) | Art Quality                           |
| --------- | ----------- | -------------- | --------------- | ------------------------------------- |
| Common    | 1–8        | 8              | 40              | Simple flat icons, minimal detail     |
| Rare      | 9–14       | 6              | 30              | More detail, richer colors            |
| Epic      | 15–18      | 4              | 20              | Complex illustrations, effects        |
| Legendary | 19–20      | 2              | 10              | Premium detailed art, maximum quality |

**Total: 100 cards (20 per type)**

### 4.2 Holographic Variant

Holographic is NOT a rarity tier — it's a visual treatment that can apply to ANY tier.

**Trigger:** Achievement-based. Each unlocked achievement increases holographic probability for that card type.

**Visual treatment:** Programmatic SVG filter applied during rendering — rainbow gradient overlay, shimmer effect, enhanced glow. Applied on top of the base card art via SVG filter elements.

### 4.3 Scoring Independence

Each card type has its own independent composite scoring formula. A user could get:

- Identity: Legendary (strong archetype signals, long streaks)
- Specialist: Common (evenly spread, no dominant class)
- Power: Epic (high tokens but poor cache efficiency)
- Legends: Rare (no standout marathon sessions)
- Temporal: Legendary (extremely consistent late-night pattern)

### 4.4 Card Numbering

Format: `#3 / 4 Epic — Loot Drop Series I`

- `#3` = this card's position within the tier for this type (3rd Epic card)
- `/ 4` = total cards in this tier for this type
- `Epic` = the rarity tier name
- `Loot Drop Series I` = brand + series label (series is flavor text only, no v2 planned)

### 4.5 Tier Progress Bar

The XP bar below the card image shows **progress within the current rarity tier toward the next one**.

Example: If the user's Power card scored 16 (Epic tier is 15-18), and they're at 40% through the Epic range, the bar is 40% filled. This motivates regeneration next month.

---

## 5. Achievement System (Holographic Triggers)

### 5.1 Design

- **20+ achievements** defined
- **Visible to the user** during the dramatic reveal as unlockable badges
- Each achievement increases the holographic probability for the most relevant card type
- Achievements are shown as a list: unlocked achievements show name + criteria, locked ones show name + "???"

### 5.2 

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

## 6. Data Sources

### 6.1 Supported CLI Agents

| Tool                  | Data Location                                     | Format                              | Parse Depth          |
| --------------------- | ------------------------------------------------- | ----------------------------------- | -------------------- |
| **Claude Code** | `~/.claude/`                                    | JSONL per session                   | Full content parsing |
| **OpenCode**    | `~/.local/share/opencode/storage/session_diff/` | JSON diff files                     | Full content parsing |
| **Codex**       | `~/.codex/`                                     | TBD (research needed at build time) | Best-effort          |

### 6.2 Claude Code Data Structure

**Primary data:** `~/.claude/projects/` — JSONL session files

Each session file contains:

- Timestamps (start, end, per-message)
- Model used per request (opus, sonnet, haiku)
- Token counts (input, output, cache read, cache write)
- Tool calls (tool name, arguments, results)
- User messages (full content)
- Assistant messages (full content)
- File paths edited/created
- Error messages and stack traces

**Secondary data:**

- `~/.claude/settings.json` — user preferences, model config
- `~/.claude/projects/*/CLAUDE.md` — project context files
- `~/.claude/.mcp.json` or project-level `.mcp.json` — MCP server configs
- `~/.claude/commands/` — custom commands
- `~/.claude/plugins/` — installed plugins and skills

### 6.3 OpenCode Data Structure

**Primary data:** `~/.local/share/opencode/storage/session_diff/` — JSON diff files

These contain session-level data without requiring SQLite parsing:

- Session metadata
- Tool outputs and diffs
- Message content

**Secondary data:**

- `~/.config/opencode/opencode.json` — global config
- `~/.local/share/opencode/tool-output/` — truncated tool outputs

### 6.4 Codex Data Structure

**Primary data:** `~/.codex/` — format TBD (relatively new tool, schema may evolve)

Parse strategy: best-effort discovery of JSON/JSONL files in the data directory.

### 6.5 Data Merge Strategy

**Proportional weighting:** Each tool's contribution to the composite score is weighted by data richness.

```
Weight = (data_fields_available / max_possible_fields) × session_count

Example:
  Claude Code: 15/15 fields × 847 sessions = weight 847
  OpenCode: 8/15 fields × 120 sessions = weight 64
  Codex: 5/15 fields × 30 sessions = weight 10

  Normalized: Claude 92%, OpenCode 7%, Codex 1%
```

This prevents shallow data from a barely-used tool from diluting the rich profile built by the primary tool.

### 6.6 Parsing Behavior

- **Full content parsing:** Read entire session files including conversation content
- **Best-effort, no warnings:** If a file fails to parse, skip silently. No error output.
- **Privacy:** All parsing happens locally. Zero user data is transmitted (except the LLM flavor text call — see §9).

---

## 7. Rule Engine

### 7.1 Architecture

The rule engine is a pure function: `UserData → CardAssignments`

```typescript
interface CardAssignment {
  cardType: 'identity' | 'specialist' | 'power' | 'legends' | 'temporal';
  index: number;        // 1-20
  tier: 'common' | 'rare' | 'epic' | 'legendary';
  holographic: boolean;
  score: number;        // raw composite score
  keyFactors: string[]; // 1-2 explanations for rarity (shown on card)
  achievements: Achievement[];
}
```

### 7.2 Scoring Formulas

Each card type has an independent composite score normalized to 0–100, then mapped to index 1–20.

**Index mapping:**

- Score 0–40 → Common (index 1–8, linearly distributed)
- Score 41–65 → Rare (index 9–14)
- Score 66–85 → Epic (index 15–18)
- Score 86–100 → Legendary (index 19–20)

#### Identity Score (I'll design, user will review)

```
identity_score = (
  streak_score × 0.25 +
  active_days_score × 0.20 +
  tool_diversity_score × 0.15 +
  session_diversity_score × 0.15 +
  model_variety_score × 0.10 +
  total_volume_score × 0.15
)
```

Each sub-score is normalized 0–100 based on reasonable percentile bands.

#### Specialist Score

```
specialist_score = (
  dominant_class_clarity × 0.30 +     // how clearly one class dominates
  tool_call_diversity × 0.20 +
  mcp_count_score × 0.20 +
  session_pattern_consistency × 0.15 +
  total_classified_sessions × 0.15
)
```

#### Power Score

```
power_score = (
  total_tokens_score × 0.25 +
  estimated_cost_score × 0.20 +
  cache_efficiency_score × 0.15 +
  model_mastery_score × 0.15 +
  output_ratio_score × 0.10 +
  edit_count_score × 0.15
)
```

#### Legends Score

```
legends_score = (
  marathon_duration_score × 0.25 +
  best_session_output_score × 0.20 +
  legendary_session_count × 0.20 +  // sessions in top 1%
  growth_trajectory_score × 0.15 +
  milestone_diversity_score × 0.20
)
```

#### Temporal Score

```
temporal_score = (
  pattern_sharpness × 0.25 +   // how distinct the time pattern is
  streak_length × 0.20 +
  active_days × 0.20 +
  late_night_count × 0.15 +
  weekend_weekday_extremity × 0.10 +
  consistency_score × 0.10
)
```

### 7.3 Summary Explanation

Each card shows 1-2 key factors that drove the rarity assignment:

- "Legendary because: 42-day streak + 14 MCPs configured"
- "Epic: 89.4M input tokens + 68% cache hit rate"

These are generated by the rule engine by selecting the top 2 scoring factors.

### 7.4 Specialist Classification Heuristics

Session classification into the 5 buckets uses hardcoded heuristics (no LLM):

```
For each session:
  tool_calls = extract tool call names and counts
  file_patterns = extract file paths from tool arguments
  keywords = extract keywords from user messages
  duration = session end - session start
  message_ratio = user_message_tokens / assistant_output_tokens

  IF test file patterns (*.test.*, *.spec.*) OR coverage keywords → Tester
  IF Edit dominant + refactor/cleanup keywords + short sessions → Janitor
  IF Bash heavy + error/fix keywords + repeated short sessions → Debugger
  IF long user messages + low tool calls + planning keywords → Strategist
  IF Write/Edit dominant + new files + feature keywords → Architect
  ELSE → Architect (default)
```

---

## 8. Asset Pipeline

### 8.1 Overview

| Asset Type              | Count         | Source   | Location |
| ----------------------- | ------------- | -------- | -------- |
| Character illustrations | 100 (20/type) | DALL-E 3 | S3       |
| Card icons              | 100 (20/type) | DALL-E 3 | S3       |
| **Total**         | **200** |          |          |

**Estimated cost:** 200 images × $0.04/image = **~$8**

### 8.2 Art Style

**Character illustrations:** Stylized character art (silhouettes, avatars, hero poses) matching the card archetype and type.

| Card Type  | Art Direction                                              |
| ---------- | ---------------------------------------------------------- |
| Identity   | Cloaked figures, hero poses, mystical archetypes           |
| Specialist | Tool-wielding characters, craftsmen, class warriors        |
| Power      | Energy beings, elemental forces, power manifestations      |
| Legends    | Trophy holders, monument builders, epic scene moments      |
| Temporal   | Clock-themed figures, cosmic time travelers, astral beings |

**Quality tiers:**

- Common (1–8): Simple flat style, minimal detail, 1-2 colors
- Rare (9–14): More detail, richer color palette, some shading
- Epic (15–18): Complex illustrations, dynamic poses, effects
- Legendary (19–20): Premium detailed art, maximum quality, dramatic composition

### 8.3 Procedural SVG Variation

Since only 20 base images exist per type, two users with the same card index would get the same art. To add visual uniqueness:

**Per-user SVG filter variations applied at render time:**

- Hue rotation (based on hash of user data)
- Opacity/saturation adjustments
- Pattern overlays (subtle geometric patterns)
- Color channel remapping
- Glow intensity variation

This ensures that even if two users get card #14 Epic Identity, their cards look visually distinct.

### 8.4 S3 Asset Structure

```
s3://loot-drop-assets/
├── images/
│   ├── identity/
│   │   ├── {uuid-1}.png    # index 1 (Common)
│   │   ├── {uuid-2}.png    # index 2 (Common)
│   │   └── ...              # 20 total
│   ├── specialist/
│   ├── power/
│   ├── legends/
│   └── temporal/
├── icons/
│   ├── identity/
│   │   ├── {uuid-1}.png
│   │   └── ...
│   ├── specialist/
│   ├── power/
│   ├── legends/
│   └── temporal/
└── manifest.json            # Maps index → UUID filename per type
```

**UUID filenames:** Prevent enumeration/guessing. The `manifest.json` maps `(type, index) → uuid`. The CLI fetches the manifest first, then the specific assets.

**S3 configuration:** Direct S3 access (no CloudFront CDN for v1). Public-read bucket.

### 8.5 Generation Scripts

Located at `scripts/asset-gen/` in the same repo:

```
scripts/asset-gen/
├── generate-images.ts       # DALL-E 3 batch generation
├── generate-icons.ts        # DALL-E 3 icon generation
├── upload-to-s3.ts          # Upload + manifest generation
├── prompts/                 # Prompt templates per type/tier
│   ├── identity.ts
│   ├── specialist.ts
│   ├── power.ts
│   ├── legends.ts
│   └── temporal.ts
└── README.md                # Instructions for running the pipeline
```

---

## 9. LLM Integration

### 9.1 Purpose

Two uses of LLM at runtime:

1. **Flavor text generation** — witty bottom-line remark for each card
2. **Golden prompt summarization** — 1-line safe summary of the user's best prompt (Legends card)

### 9.2 API Configuration

- Uses the user's **own Claude API key** (reads `ANTHROPIC_API_KEY` from environment, same as Claude Code uses)
- **Silent by default** — no permission prompt. Cost is ~$0.05 total for 5 calls.
- **Opt-out:** `--no-ai` flag skips all LLM calls. Falls back to template-based flavor text.
- If no API key is found, silently falls back to templates (no error).

### 9.3 Call Design

**5 sequential calls**, one per card type. Sequential (not parallel) to:

- Avoid rate limiting
- Allow each card's context to be isolated
- If one fails, only that card falls back to template

**Per-call payload:** Sanitized session metadata only:

- Timestamps, durations
- Tool names and call counts
- Model names and token counts
- File type patterns (not full paths)
- Session count and aggregate stats
- **NEVER:** raw prompts, code content, file paths, URLs, API keys

**Model:** Use the cheapest available Claude model (Haiku) for flavor text. Not worth Opus for one-liners.

### 9.4 Prompt Template (example for Identity card)

```
You are writing a witty one-liner for a collectible trading card about a developer's AI coding habits.

Card type: Identity
Archetype: "The Midnight Architect"
Key stats:
- Peak coding hour: 2am
- 42-day streak
- Primary tool: Claude Code
- 847 total sessions
- Favorite model: Opus (71% of tokens)

Write a single witty, geeky sentence (max 80 chars) for the bottom of the card. Be funny and specific to their stats. Don't be generic.
```

### 9.5 Template Fallback

When LLM is unavailable or --no-ai is set, use pre-written templates with variable slots:

```
"On a {peak_weekday} at {peak_hour}, anything is possible."
"{total_sessions} sessions. {streak} day streak. {archetype_adjective}."
"{total_tokens_abbreviated} tokens consumed. The servers felt it."
```

~50 templates per card type, randomly selected.

---

## 10. SVG Rendering

### 10.1 Engine

**resvg-js** (~10MB) for SVG → PNG conversion.

Cards are designed as **native SVG** (not HTML/CSS converted to SVG). This means:

- Gradients via `<linearGradient>`, `<radialGradient>`
- Shadows via `<filter>` with `<feDropShadow>`, `<feGaussianBlur>`
- Glow effects via `<filter>` with `<feGaussianBlur>` + composite
- All visual effects the sample images show are achievable in native SVG

### 10.2 Card Template Structure

Each card type has an SVG template with parameterized slots:

```svg
<svg width="650" height="1050" xmlns="http://www.w3.org/2000/svg">
  <!-- Background with gradient -->
  <defs>
    <linearGradient id="bg">...</linearGradient>
    <filter id="glow">...</filter>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
    </style>
  </defs>

  <!-- Card frame with border glow -->
  <rect ... fill="url(#bg)" filter="url(#glow)" />

  <!-- Card type label -->
  <text>{CARD_TYPE}</text>

  <!-- Card title -->
  <text>{TITLE}</text>

  <!-- Rarity badge -->
  <text>{RARITY}</text>

  <!-- Star rating -->
  <!-- ... SVG star elements ... -->

  <!-- Image section (S3 asset embedded as base64 or linked) -->
  <image href="{IMAGE_DATA}" />

  <!-- Icon -->
  <image href="{ICON_DATA}" />

  <!-- XP bar -->
  <rect width="{PROGRESS}%" ... />

  <!-- Stats, abilities, columns, remark, card number -->
  <!-- ... parameterized text elements ... -->

  <!-- Mini-charts (Temporal card) -->
  <!-- SVG path elements for sparklines, bar charts -->

  <!-- Procedural variation filter -->
  <filter id="user-variation">
    <feColorMatrix type="hueRotate" values="{HUE_ANGLE}" />
  </filter>
</svg>
```

### 10.3 Font Strategy

**Google Fonts CDN** referenced in SVG `<style>` block.

Primary font: **Inter** (clean, modern, widely available)

- Headings: Inter 700
- Body: Inter 400
- Stats: Inter 600

The font is fetched at render time (requires internet — which is already required for S3 asset fetching).

### 10.4 Mini-Charts (Temporal Card)

Rendered as SVG `<path>` and `<rect>` elements:

**7-day distribution bar chart:**

```svg
<!-- 7 bars, heights proportional to sessions per weekday -->
<rect x="10" y="{100 - height}" width="12" height="{height}" fill="#8b5cf6" />
<!-- ... 6 more bars ... -->
```

**Month-over-month sparkline:**

```svg
<path d="M0,{y1} L30,{y2} L60,{y3} L90,{y4} L120,{y5} L150,{y6}"
      stroke="#8b5cf6" fill="none" stroke-width="2" />
```

### 10.5 Output

- 5 PNG files saved to `./loot-drop/` in the current directory
- Resolution: 650×1050px (standard trading card proportion)
- File naming: `identity.png`, `specialist.png`, `power.png`, `legends.png`, `temporal.png`

---

## 11. CLI UX Flow

### 11.1 Technology

**Ink** (React for CLIs) for the terminal UI.

Dependencies:

- `ink` — React-based terminal rendering
- `ink-spinner` — loading spinners
- `ink-gradient` — gradient text
- `ink-big-text` — large ASCII text for reveals

### 11.2 Full Flow (1-2 minutes)

```
$ npx loot-drop

╔═══════════════════════════════════════╗
║          🎮  LOOT DROP  🎮           ║
║    Your AI coding stats, as loot.     ║
╚═══════════════════════════════════════╝

⣾ Scanning for AI coding agents...

  ✓ Claude Code — 847 sessions found
  ✓ OpenCode — 120 sessions found
  ✗ Codex — not installed

⣾ Parsing session data...

  ✓ 967 sessions parsed across 2 tools
  ✓ 6 months of activity (Oct 2025 – Apr 2026)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  ⚡ PERSONAL SUPERLATIVES ⚡

  🌙 You coded past midnight... 47 times
  🔥 Your longest streak: 42 days straight
  💰 Estimated tokens burned: 224,000,000
  🏆 Longest single session: 6h 14m
  🛠️  Most used tool: Edit (3,847 calls)
  🧠 Favorite model: Opus (71% of your tokens)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⣾ Running rule engine...

  ⣾ Scoring Identity...    → Legendary (#19/20)
  ⣾ Scoring Specialist...  → Epic (#16/20)
  ⣾ Scoring Power...       → Epic (#17/20)
  ⣾ Scoring Legends...     → Rare (#12/20)
  ⣾ Scoring Temporal...    → Legendary (#20/20) ✨ HOLOGRAPHIC

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  🏅 ACHIEVEMENTS UNLOCKED (7/22)

  ✓ Night Stalker — 30+ late-night sessions
  ✓ Streak Lord — 30+ day streak
  ✓ The Centurion — 100+ sessions
  ✓ Tool Hoarder — 500+ tool calls
  ✓ Big Spender — $200+ estimated cost
  ✓ Opus Loyalist — 80%+ Opus tokens
  ✓ Multi-Tool — Used 2+ CLI agents
  ○ Marathon Runner — ???
  ○ Cache Master — ???
  ... (15 more locked)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⣾ Fetching card assets from the vault...
⣾ Generating flavor text...
⣾ Rendering your cards...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  🃏 YOUR LOOT DROP 🃏

  Card 1/5: IDENTITY — "The Midnight Architect"
            Legendary · #1/2 Legendary
            "Conjures entire systems from a single prompt at 2am."

  Card 2/5: SPECIALIST — "The Tool Collector"
            Epic · #2/4 Epic
            "14 MCPs. 8 models. One unstoppable dev."

  Card 3/5: POWER — "Token Emperor"
            Epic · #3/4 Epic
            "224M tokens consumed. The servers felt it."

  Card 4/5: LEGENDS — "The War Chronicler"
            Rare · #4/6 Rare
            "One session. 6 hours. 41,000 tokens. Worth it."

  Card 5/5: TEMPORAL — "The Night Owl" ✨ HOLOGRAPHIC
            Legendary · #1/2 Legendary
            "Peak hour: 11pm. The rest of the world sleeps."

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  ✅ 5 cards saved to ./loot-drop/
     • identity.png
     • specialist.png
     • power.png
     • legends.png
     • temporal.png (✨ holographic)

  Next loot drop available in 30 days.
```

### 11.3 Pacing

| Phase              | Duration          | What's shown                                              |
| ------------------ | ----------------- | --------------------------------------------------------- |
| Scanning           | 2-3s              | Agent discovery + session counts                          |
| Superlatives       | 8-10s             | 6 personal records, revealed one at a time with 1.5s gaps |
| Scoring            | 5-7s              | Each card type scored one at a time with dramatic reveals |
| Achievements       | 5-7s              | Unlocked badges scrolled, locked ones shown as "???"      |
| Fetching/Rendering | 3-5s              | Real progress (S3 fetch + LLM calls + PNG render)         |
| Card Reveal        | 15-20s            | Each card revealed with 3-4s pause between                |
| **Total**    | **~60-75s** |                                                           |

### 11.4 Error States

- **No API key found:** Skip LLM calls silently, use template flavor text
- **S3 unreachable:** Error: "Internet required to fetch card assets. Try again when connected."
- **< 10 sessions:** "Not enough data for a loot drop yet. Come back after 10+ sessions across your AI coding tools."
- **30-day cooldown active:** "Your next loot drop is available in X days. Previous cards are in ./loot-drop/"

---

## 12. Technical Stack

### 12.1 Runtime Dependencies

| Package                      | Purpose                   | Size            |
| ---------------------------- | ------------------------- | --------------- |
| `ink` + `ink-*`          | Terminal UI (React CLI)   | ~5MB            |
| `@resvg/resvg-js`          | SVG → PNG rendering      | ~10MB           |
| `@anthropic-ai/sdk`        | LLM calls for flavor text | ~2MB            |
| `undici` or `node-fetch` | S3 asset fetching         | ~1MB            |
| **Total**              |                           | **~18MB** |

No native compilation required. No SQLite dependency (OpenCode uses JSON exports, not the DB).

### 12.2 Project Structure

```
loot-drop/
├── package.json
├── tsconfig.json
├── PRODUCT_SPEC.md          # This document
├── src/
│   ├── index.ts             # Entry point
│   ├── cli/                 # Ink-based terminal UI
│   │   ├── App.tsx          # Main Ink app
│   │   ├── components/      # Reveal screens, spinners, card displays
│   │   └── hooks/           # CLI state management
│   ├── parsers/             # Data source parsers
│   │   ├── types.ts         # Unified data interfaces
│   │   ├── claude-code.ts   # Claude Code JSONL parser
│   │   ├── opencode.ts      # OpenCode JSON parser
│   │   ├── codex.ts         # Codex parser (best-effort)
│   │   └── merger.ts        # Proportional weighting merge
│   ├── engine/              # Rule engine
│   │   ├── types.ts         # Scoring interfaces
│   │   ├── identity.ts      # Identity card scorer
│   │   ├── specialist.ts    # Specialist card scorer + heuristic classifier
│   │   ├── power.ts         # Power card scorer + pricing table
│   │   ├── legends.ts       # Legends card scorer
│   │   ├── temporal.ts      # Temporal card scorer
│   │   └── achievements.ts  # Achievement evaluator
│   ├── renderer/            # SVG card rendering
│   │   ├── templates/       # SVG templates per card type
│   │   ├── charts.ts        # Mini-chart SVG generators (sparklines, bars)
│   │   ├── filters.ts       # Procedural variation SVG filters
│   │   ├── render.ts        # Template + data → SVG → PNG
│   │   └── holographic.ts   # Holographic filter overlay
│   ├── assets/              # S3 asset fetcher
│   │   ├── fetch.ts         # Download images + icons
│   │   └── manifest.ts      # Parse S3 manifest.json
│   ├── llm/                 # LLM integration
│   │   ├── flavor.ts        # Flavor text generation
│   │   ├── summarize.ts     # Golden prompt summarization
│   │   └── templates.ts     # Fallback template library
│   └── utils/
│       ├── cooldown.ts      # 30-day soft lock
│       └── pricing.ts       # Time-aware model pricing table
├── scripts/
│   └── asset-gen/           # Build-time asset generation
│       ├── generate-images.ts
│       ├── generate-icons.ts
│       ├── upload-to-s3.ts
│       └── prompts/
└── test/                    # Tests
```

### 12.3 Distribution

- **Package name:** `loot-drop` (npm)
- **Invocation:** `npx loot-drop`
- **Node.js:** Required (v18+)
- **OS:** Mac + Linux only (v1)
- **Internet:** Required (S3 assets + optional LLM)

---

## 13. Non-Functional Requirements

### 13.1 Privacy

| Rule                                 | Detail                                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Zero data transmission**     | All parsing and scoring is local. No telemetry.                                                                                                   |
| **Exception: LLM flavor text** | Sends sanitized metadata (timestamps, tool names, token counts) to Claude API using user's own key. Never raw prompts, code, file paths, or URLs. |
| **Opt-out:**                   | `--no-ai` flag disables all LLM calls. Fully offline except S3 fetch.                                                                           |
| **No API key = no problem**    | If `ANTHROPIC_API_KEY` is not set, template-based flavor text is used silently.                                                                 |

### 13.2 Performance

| Metric                          | Target                                                       |
| ------------------------------- | ------------------------------------------------------------ |
| Full data parse (1000 sessions) | < 10 seconds                                                 |
| Rule engine scoring             | < 1 second                                                   |
| S3 asset fetch (10 files)       | < 5 seconds                                                  |
| LLM calls (5 sequential)        | < 15 seconds                                                 |
| SVG → PNG render (5 cards)     | < 5 seconds                                                  |
| **Total wall time**       | **< 45 seconds** (plus ~30s of dramatic reveal pacing) |

### 13.3 Cooldown

- 30-day soft local lock
- Stored as a timestamp in `~/.loot-drop/last-generation.json`
- Easily bypassable (delete the file) — by design, not a security boundary
- `--force` flag to bypass cooldown if desired

### 13.4 Minimum Threshold

- Requires **10+ sessions** across all detected CLI agents combined
- If < 10 sessions: friendly message, no card generation, no error

### 13.5 Re-generation

- Each generation **replaces the previous cards entirely**
- Old PNGs in `./loot-drop/` are overwritten
- No archive, no collection tracking (v1)

---

## 14. Color Themes per Card Type

| Card Type  | Primary Color       | Background              | Border/Glow     | Text                 |
| ---------- | ------------------- | ----------------------- | --------------- | -------------------- |
| Identity   | Purple `#8b5cf6`  | Dark purple `#1a0a2e` | Purple glow     | Light purple / white |
| Specialist | Gold `#f59e0b`    | Dark amber `#1a1000`  | Gold glow       | Amber / cream        |
| Power      | Cyan `#06b6d4`    | Dark teal `#0a1a2e`   | Cyan glow       | Light cyan / white   |
| Legends    | Crimson `#ef4444` | Dark red `#1a0a0a`    | Red/orange glow | Orange / cream       |
| Temporal   | Indigo `#6366f1`  | Dark navy `#0a0a1a`   | Indigo glow     | Light indigo / white |

---

## 15. Open Questions / Future Considerations

These are explicitly out of scope for v1 but worth noting:

1. **Web version:** A web app where users can upload their data and see cards in browser. The `single package, modular` architecture allows the engine to be extracted.
2. **Global leaderboards:** Opt-in anonymous stats for percentile rankings ("Top 5% of all loot-drop users").
3. **Series II:** New card art each calendar half-year. Currently "Series I" is just flavor text.
4. **Additional CLI agents:** As new AI coding CLIs emerge (Aider, Continue, etc.), add parsers.
5. **Animated cards:** GIF/WebM versions of holographic cards with shimmer animations.
6. **Social sharing integration:** `--share` flag to upload cards and generate a shareable URL.
7. **Windows support:** Cross-platform path resolution and testing.
8. **Collection mode:** Track cards across regenerations, build a collection over time.

---

## 16. Cost Summary

| Item                          | Cost         | Frequency                  |
| ----------------------------- | ------------ | -------------------------- |
| DALL-E 3 asset generation     | ~$8          | One-time                   |
| S3 storage (200 small images) | ~$0.01/month | Ongoing                    |
| S3 transfer (per user)        | ~$0.001/user | Per generation             |
| LLM flavor text (per user)    | ~$0.05/user  | Per generation (user pays) |

**Total infrastructure cost:** Effectively free at scale. Users pay their own LLM costs.

---

*End of Product Spec — Loot Drop v1*
