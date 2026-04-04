# Card Visual Spec — Loot Drop

Detailed breakdown of every visual element on the card, from top to bottom.

Reference images: `sample_images/1.png` through `sample_images/6.png`

---

## Card Dimensions & Frame

```text
┌──────────────────────────────────────────┐
│                                          │
│   650px wide × 1050px tall               │
│   Aspect ratio: ~1:1.615 (golden ratio)  │
│   Matches standard trading card          │
│   proportions (2.5" × 3.5")             │
│                                          │
└──────────────────────────────────────────┘
```

**Outer frame:**

- Rounded rectangle with large corner radius (~24px)
- Double-border effect: thin bright outer stroke (1-2px) + inner card body
- Outer glow: card-type color with gaussian blur (~20px spread), creates the "floating card" look against dark backgrounds
- Background: deep dark color specific to card type (near-black with color tint)

**Inner padding:** ~24px from frame edge on all sides

---

## Anatomy — Top to Bottom

The card has **10 distinct zones** stacked vertically. Here is every zone, its purpose, its data source, and its styling:

```text
┌──────────────────────────────────────────┐
│  ZONE 1: Header Bar                      │  ~80px
│──────────────────────────────────────────│
│  ZONE 2: Image Frame                     │
│                                          │  ~320px
│                                          │
│──────────────────────────────────────────│
│  ZONE 3: Icon + Progress Bar Row         │  ~40px
│──────────────────────────────────────────│
│  ZONE 4: Stat Line                       │  ~30px
│──────────────────────────────────────────│
│  ZONE 5: Section Label                   │  ~30px
│──────────────────────────────────────────│
│  ZONE 6: Ability Row 1                   │  ~80px
│──────────────────────────────────────────│
│  ZONE 7: Ability Row 2                   │  ~80px
│──────────────────────────────────────────│
│  ZONE 8: Triple Stat Columns             │  ~80px
│──────────────────────────────────────────│
│  ZONE 9: Flavor Text                     │  ~30px
│──────────────────────────────────────────│
│  ZONE 10: Card Number / Series           │  ~20px
└──────────────────────────────────────────┘
```

---

## Zone 1: Header Bar

```text
┌──────────────────────────────────────────┐
│  CARD_TYPE                   ★★★★☆      │
│  Card Title                  Rarity      │
└──────────────────────────────────────────┘
```

**Height:** ~80px
**Layout:** Two rows, full width

### Row 1 — Type Label + Star Rating

| Element | Position | Style | Data Source |
|---------|----------|-------|-------------|
| Card type label | Top-left | ALL CAPS, small font (~12px), semi-bold, letter-spacing 2px, card-type accent color | Static per type: "IDENTITY", "SPECIALIST", "POWER", "LEGEND", "TEMPORAL" |
| Star rating | Top-right | 5 star glyphs (★/☆), card-type accent color, ~16px | Derived from card index. Index 1-4 = 1 star, 5-8 = 2 stars, 9-12 = 3 stars, 13-16 = 4 stars, 17-20 = 5 stars |

### Row 2 — Card Title + Rarity Badge

| Element | Position | Style | Data Source |
|---------|----------|-------|-------------|
| Card title | Left-aligned | Large bold font (~28px), white or light accent color, max 2 lines | Rule engine output. The archetype/class/power name. E.g., "The Midnight Architect", "Token Emperor" |
| Rarity badge | Right-aligned, vertically centered with title | Regular font (~14px), accent color, no background box | Rarity tier: "Common", "Rare", "Epic", "Legendary", or "Holographic" |

**Visual details:**
- Title is the largest text on the card — this is the hero text
- On Legendary/Holographic cards, the title may have a subtle text-shadow glow
- Rarity badge text matches the accent color (e.g., gold text on Specialist Legendary)

---

## Zone 2: Image Frame

```text
┌──────────────────────────────────────────┐
│ ┌──────────────────────────────────────┐ │
│ │                                      │ │
│ │                                      │ │
│ │        Character Illustration        │ │
│ │            (from S3)                 │ │
│ │                                      │ │
│ │                                      │ │
│ │                                      │ │
│ │                                      │ │
│ │                                      │ │
│ └──────────────────────────────────────┘ │
└──────────────────────────────────────────┘
```

**Height:** ~320px (largest zone — roughly 30% of the card)
**Layout:** Centered illustration inside a bordered frame

### The Frame

| Property | Value |
|----------|-------|
| Shape | Rounded rectangle, inset ~12px from card edges |
| Border | 1-2px stroke in muted card-type color (darker than accent) |
| Background | Slightly lighter than card background (e.g., card bg #1a0a2e → frame bg #2a1a3e) |
| Corner radius | ~16px |

### The Illustration

| Property | Value |
|----------|-------|
| Source | Pre-generated DALL-E image fetched from S3, base64-embedded into SVG |
| Positioning | Centered horizontally and vertically within the frame |
| Sizing | Contain (fit within frame, maintain aspect ratio, no crop) |
| Filter | Procedural per-user SVG hue rotation + saturation shift applied here |

**What this image shows per card type:**

| Card Type | Illustration Subject |
|-----------|---------------------|
| Identity | Character avatar — cloaked figure, hero silhouette, mystical archetype. Centered portrait style. |
| Specialist | Tool-wielding character — craftsman, class warrior, or symbolic figure holding tools of the trade. |
| Power | Energy being — elemental force, power surge visualization, abstract force entity. |
| Legends | Trophy/monument scene — heroic moment, podium, epic achievement visualization. |
| Temporal | Clock/cosmic figure — time traveler, astral clock, celestial timekeeper. |

**Quality scales with rarity:**
- Common (index 1-8): Simple flat art, 1-2 colors, minimal shading, icon-like
- Rare (index 9-14): More detail, 3-4 colors, some depth/shading
- Epic (index 15-18): Complex illustration, dynamic pose, multiple colors, particle effects
- Legendary (index 19-20): Premium detailed art, dramatic lighting, rich composition, highest fidelity

---

## Zone 3: Icon + Progress Bar Row

```text
│  [■■■]  ██████████░░░░░░░░░░            │
```

**Height:** ~40px
**Layout:** Horizontal — icon on the left, progress bar to its right

### Card Icon

| Property | Value |
|----------|-------|
| Size | ~36×36px square |
| Position | Left-aligned, vertically centered in the row |
| Source | Separate small icon asset from S3 (distinct from the main illustration) |
| Shape | Square with small corner radius (~6px) |
| Border | Optional thin accent-colored border |
| Purpose | A small emblematic badge representing the specific card variant. Think of it like a team logo on a sports card. |

**What the icon shows per card type:**

| Card Type | Icon Subject |
|-----------|-------------|
| Identity | House/faction crest — shield, sigil, emblem |
| Specialist | Class tool — wrench, magnifying glass, blueprint, broom, test tube |
| Power | Energy symbol — lightning bolt, fire, crystal, atom |
| Legends | Trophy symbol — cup, medal, laurel, scroll |
| Temporal | Time symbol — clock face, hourglass, sundial, moon phase |

### Progress Bar (Tier Progress)

| Property | Value |
|----------|-------|
| Position | To the right of the icon, stretching ~60% of card width |
| Height | ~8px, rounded ends (pill shape) |
| Track | Muted dark color (barely visible against card bg) |
| Fill | Card-type accent color, solid fill, left-to-right |
| Fill % | Represents progress within current rarity tier toward next tier |

**How fill % is calculated:**

```text
If score = 72 and Epic tier = 66-85:
  progress = (72 - 66) / (85 - 66) = 31.6%

If score = 95 and Legendary tier = 86-100:
  progress = (95 - 86) / (100 - 86) = 64.3%
```

**Purpose:** Shows the user how close they are to the next rarity tier. A nearly-full bar on an Epic card says "you're almost Legendary." Motivates re-generation after 30 days.

---

## Zone 4: Stat Line

```text
│  HP: 9000                 Loot Drop '26  │
```

**Height:** ~30px
**Layout:** Two elements, left-aligned and right-aligned

### Primary Stat (Left)

| Property | Value |
|----------|-------|
| Format | `STAT_ABBREV: VALUE` |
| Font | Semi-bold, medium size (~14px), white |
| Stat abbreviation color | Slightly muted/gray |

**Stat per card type:**

| Card Type | Stat | What It Represents | Example |
|-----------|------|-------------------|---------|
| Identity | HP | Composite health/power level. Higher = more active overall identity. Derived from the identity composite score × 100. | HP: 9000 |
| Specialist | INT | Intelligence/skill composite. Reflects breadth and depth of specialization. | INT: 10 |
| Power | ATK | Attack power = total output tokens (what Claude generated for you), abbreviated. Represents offensive power. | ATK: ∞ |
| Legends | DEF | Defense/resilience = longest streak or session durability metric. Represents endurance. | DEF: MAX |
| Temporal | SPD | Speed = temporal consistency score. How sharp and reliable your time patterns are. | SPD: 99 |

**Why RPG stat abbreviations?** Connects to the gaming/trading card fantasy. Each card type maps to a classic RPG stat, reinforcing the "character sheet" feel. The stat is a single-number summary of your strength in that dimension.

### Brand Label (Right)

| Property | Value |
|----------|-------|
| Text | "Loot Drop '26" (or applicable year) |
| Font | Regular, small (~12px), muted accent color |
| Purpose | Branding + timestamp. Identifies when this card set was generated. |

---

## Zone 5: Section Label

```text
│  Abilities                               │
│  ─────── (thin separator line)           │
```

**Height:** ~30px
**Layout:** Left-aligned text with a subtle horizontal rule below

| Property | Value |
|----------|-------|
| Text | "Abilities" |
| Font | Regular, small (~13px), muted/dim accent color |
| Separator | Thin horizontal line (~1px), very low opacity accent color, stretches full width |

**Purpose:** Visual divider between the "stats/identity" upper half and the "details/abilities" lower half. Mirrors the "Abilities" section on a Pokemon card or MTG card text box.

---

## Zone 6: Ability Row 1

```text
│ ┌──────────────────────────────────────┐ │
│ │ ▌ MCP master                         │ │
│ │   github · postgres · figma + 11 more│ │
│ └──────────────────────────────────────┘ │
```

**Height:** ~80px
**Layout:** Full-width card/box with a left accent border

### The Ability Card

| Property | Value |
|----------|-------|
| Shape | Rounded rectangle, full width (inset ~16px from card edges) |
| Background | Semi-transparent card-type color (~15-20% opacity). Lighter than card bg but still dark. |
| Corner radius | ~12px |
| Left accent bar | 3-4px wide vertical bar on the left edge, solid accent color. Serves as a visual "bullet point." |
| Padding | ~16px internal |

### Row 1 inside the ability card: Ability Title

| Property | Value |
|----------|-------|
| Font | Bold, ~16px, white |
| Content | The primary ability/trait name |
| Purpose | A catchy, named label for this user's standout behavior |

**Ability title per card type:**

| Card Type | Ability 1 Example | What It Means |
|-----------|-------------------|---------------|
| Identity | "Midnight Surge" | Dominant time-of-day behavior that defines the archetype |
| Specialist | "MCP master" | The user's most notable tool/integration accomplishment |
| Power | "Cache Whisperer" | Efficiency-related achievement (best power-axis trait) |
| Legends | "Marathon Session" | The user's most impressive single-session record |
| Temporal | "Night owl" | Primary temporal persona trait |

### Row 2 inside the ability card: Ability Detail / Sub-tag

| Property | Value |
|----------|-------|
| Font | Regular, ~13px, muted accent color (not white — lower contrast than title) |
| Content | Supporting stat or detail that explains the ability |
| Purpose | The evidence / data point behind the ability name |

**Ability detail examples:**

| Card Type | Detail Example | Data Source |
|-----------|---------------|-------------|
| Identity | "Active days 11pm–3am: 47" | Count of sessions started between 11pm-3am |
| Specialist | "github · postgres · figma + 11 more" | List of configured MCPs, truncated with "+ N more" |
| Power | "68% cache hit rate achieved" | cache_read_tokens / total_input_tokens |
| Legends | "Longest: 6h 14m, 41K tokens" | Duration and token count of longest session |
| Temporal | "47 late-night sessions logged" | Count of sessions after 11pm |

---

## Zone 7: Ability Row 2

Identical structure to Zone 6 — another full-width ability card, stacked below the first.

```text
│ ┌──────────────────────────────────────┐ │
│ │ ▌ Streak Mastery                     │ │
│ │   42-day unbroken coding run         │ │
│ └──────────────────────────────────────┘ │
```

**Spacing:** ~12px gap between Ability Row 1 and Ability Row 2

**Ability 2 per card type:**

| Card Type | Ability 2 Title | Ability 2 Detail | What It Captures |
|-----------|----------------|------------------|------------------|
| Identity | "Streak Mastery" | "42-day unbroken coding run" | Secondary defining trait — longest streak, model loyalty, etc. |
| Specialist | "Model hopper" | "All 5 Claude models used" | Secondary specialization signal — model usage pattern |
| Power | "Opus devotee" | "claude-opus-4: 71% of tokens" | Model mastery dimension — which model dominates |
| Legends | "Best Output" | "Rewrote entire auth system solo" | LLM-summarized description of highest-output session |
| Temporal | "Monday warrior" | "Most active day: Monday" | Secondary temporal trait — peak weekday |

**How abilities are selected:** The rule engine picks the top 2 most distinctive traits for each card type. "Distinctive" means furthest from average / most extreme. If a user's late-night count is 3x the expected average, that becomes an ability. Generic/average behaviors are never promoted to abilities.

---

## Zone 8: Triple Stat Columns

```text
│ ┌───────────┬───────────┬────────────┐  │
│ │  LABEL    │  LABEL    │  LABEL     │  │
│ │  value    │  value    │  value     │  │
│ └───────────┴───────────┴────────────┘  │
```

**Height:** ~80px
**Layout:** Three equal-width columns in a single row, separated by thin vertical dividers

### The Column Container

| Property | Value |
|----------|-------|
| Shape | Rounded rectangle, full width (same inset as ability rows) |
| Background | Semi-transparent (~10% white or accent), very subtle. Lighter than card bg. |
| Corner radius | ~12px |
| Internal dividers | Thin vertical lines (~1px, low opacity) separating the 3 columns |

### Each Column

| Property | Value |
|----------|-------|
| Width | Exactly 1/3 of the container |
| Alignment | Center-aligned (both label and value) |
| Label | ALL CAPS, small font (~10px), muted color, letter-spacing 1px |
| Value | Bold, large font (~22px), white or bright accent |

### Column content per card type

| Card Type | Col 1 Label | Col 1 Value | Col 2 Label | Col 2 Value | Col 3 Label | Col 3 Value |
|-----------|-------------|-------------|-------------|-------------|-------------|-------------|
| Identity | ARCHETYPE | "Architect" | HOUSE | "Night Tower" | LEVEL | "87" |
| Specialist | MCPS | "14" | TOOLS | "847 calls" | MODELS | "5" |
| Power | INPUT | "89.4M" | OUTPUT | "134.6M" | COST | "$482" |
| Legends | SESSIONS | "1,847" | LONGEST | "6h 14m" | TOP PROMPT | "2,400 tkn" |
| Temporal | PEAK HOUR | "11pm" | ACTIVE DAYS | "142" | STREAK | "42 days" |

**Purpose:** Quick-scan numeric highlights. These are the "baseball card stats" — the numbers someone sees first when comparing cards. Designed for instant readability and bragging rights.

**Value formatting rules:**
- Large numbers abbreviated: 89,400,000 → "89.4M", 2400 → "2,400", 134600000 → "134.6M"
- Durations: "6h 14m" (always hours + minutes)
- Currency: "$482" (no cents, rounded)
- Counts: comma-separated ("1,847")
- Time: "11pm" (12-hour, no minutes unless non-zero)

---

## Zone 9: Flavor Text

```text
│  "Conjures entire systems from a single │
│   prompt at 2am."                        │
```

**Height:** ~30px (single line, may wrap to 2 lines for long text)
**Layout:** Center-aligned, full width

| Property | Value |
|----------|-------|
| Font | Italic, small (~12px), muted accent color |
| Wrapping | Wrapped in double-quotes. Always italic. |
| Max length | ~80 characters |
| Source | LLM-generated (Claude Haiku) or template fallback |

**Purpose:** The "flavor text" from MTG / the Pokedex entry. A witty, personalized one-liner that captures the user's essence for this card type. This is the emotional payoff — the line users screenshot and share.

**Tone guidelines for LLM prompt:**
- Funny, geeky, specific to their stats (not generic)
- References actual numbers when impactful ("224M tokens", "2am", "42 days")
- Short punchy sentences, not flowery prose
- Can be self-deprecating, dramatic, or boastful — match the card type energy

**Examples per card type:**

| Card Type | Flavor Text Example | Tone |
|-----------|-------------------|------|
| Identity | "Conjures entire systems from a single prompt at 2am." | Mystical, dramatic |
| Specialist | "14 MCPs. 8 models. One unstoppable dev." | Boastful, punchy |
| Power | "224M tokens consumed. The servers felt it." | Raw, intimidating |
| Legends | "One session. 6 hours. 41,000 tokens. Worth it." | Reflective, epic |
| Temporal | "Peak hour: 11pm. The rest of the world sleeps." | Atmospheric, cool |

---

## Zone 10: Card Number / Series

```text
│         #3 / 4 Epic — Loot Drop Series I │
```

**Height:** ~20px
**Layout:** Center-aligned, full width

| Property | Value |
|----------|-------|
| Font | Regular, very small (~10px), muted/dim color (lowest contrast text on the card) |
| Format | `#X / Y TIER — Loot Drop Series I` |

**Breakdown:**

| Part | Example | Meaning |
|------|---------|---------|
| `#X` | `#3` | This card's position within its rarity tier for this type |
| `/ Y` | `/ 4` | Total number of cards in this rarity tier for this type |
| `TIER` | `Epic` | The rarity tier name |
| `—` | `—` | Em-dash separator |
| `Loot Drop Series I` | Static | Brand name + series label |

**Example readings:**
- `#1 / 2 Legendary — Loot Drop Series I` = "This is the 1st of only 2 Legendary cards for this type"
- `#5 / 8 Common — Loot Drop Series I` = "This is the 5th of 8 Common cards"
- `#2 / 4 Epic — Loot Drop Series I` = "2nd of 4 Epic cards"

**Purpose:** Collectibility. The small print at the bottom of every trading card. Low-contrast because it's metadata, not primary content. But for card collectors, this is what makes each card identifiable and unique.

---

## Color Themes

Each card type has a complete color palette. All 5 share the same structural layout but differ entirely in color.

### Palette Definition

| Token | Identity | Specialist | Power | Legends | Temporal |
|-------|----------|------------|-------|---------|----------|
| `--accent` | #8b5cf6 (purple) | #f59e0b (gold) | #06b6d4 (cyan) | #ef4444 (crimson) | #6366f1 (indigo) |
| `--accent-muted` | #6d40d4 | #d48a09 | #0597b5 | #cc3333 | #4f51d9 |
| `--bg` | #1a0a2e | #1a1000 | #0a1a2e | #1a0a0a | #0a0a1a |
| `--bg-lighter` | #2a1a3e | #2a2010 | #1a2a3e | #2a1a1a | #1a1a2a |
| `--text-primary` | #ffffff | #ffffff | #ffffff | #ffffff | #ffffff |
| `--text-secondary` | #c4b5fd | #fcd34d | #67e8f9 | #fca5a5 | #a5b4fc |
| `--text-muted` | #7c6aaf | #a08030 | #3d8a9a | #8a4040 | #5558a0 |
| `--glow` | rgba(139,92,246,0.4) | rgba(245,158,11,0.4) | rgba(6,182,212,0.4) | rgba(239,68,68,0.4) | rgba(99,102,241,0.4) |

### Where Each Token Is Used

| Token | Applied To |
|-------|-----------|
| `--accent` | Star rating, progress bar fill, left accent bar on abilities, card type label, stat abbreviation |
| `--accent-muted` | Image frame border, section separator, ability card background (at 15% opacity) |
| `--bg` | Card body background |
| `--bg-lighter` | Image frame background, ability card background, triple-stat container background |
| `--text-primary` | Card title, ability titles, stat values (the big numbers) |
| `--text-secondary` | Ability details, sub-tags, rarity badge text, flavor text |
| `--text-muted` | Card type label, "Abilities" section label, card number, brand label |
| `--glow` | Outer card glow (gaussian blur), optional text-shadow on Legendary titles |

---

## Holographic Treatment

When a card is flagged as holographic (achievement-based), the following SVG filters are applied ON TOP of the normal card render:

### Visual Effects

| Effect | Implementation | Intensity |
|--------|---------------|-----------|
| Rainbow gradient overlay | Diagonal `<linearGradient>` cycling through spectrum colors, applied at 10-15% opacity via `<rect>` overlay with `mix-blend-mode: color` | Subtle — shouldn't obscure card content |
| Enhanced outer glow | Same glow filter as normal but with 2x blur radius and 1.5x opacity | Noticeably brighter edge glow |
| Shimmer band | A thin diagonal band of white/light with high opacity, positioned at a fixed angle across the card | Static in PNG. Suggests "holographic catch-the-light" effect. |
| Rarity badge override | Rarity text replaced with "Holographic" regardless of actual tier | The tier is still communicated via the card number (e.g., "#1 / 2 Legendary") |

### Holographic SVG Filter (conceptual)

```svg
<filter id="holographic">
  <!-- Rainbow overlay -->
  <feFlood flood-color="url(#rainbow-gradient)" flood-opacity="0.12" result="rainbow"/>
  <feComposite in="rainbow" in2="SourceGraphic" operator="over"/>

  <!-- Enhanced glow -->
  <feGaussianBlur in="SourceAlpha" stdDeviation="40" result="bigBlur"/>
  <feFlood flood-color="var(--accent)" flood-opacity="0.6" result="glowColor"/>
  <feComposite in="glowColor" in2="bigBlur" operator="in" result="glow"/>

  <!-- Shimmer band -->
  <!-- Diagonal white band via rotated rect, clipped to card -->
</filter>
```

---

## Typography Scale

All text uses **Inter** via Google Fonts CDN.

| Element | Weight | Size | Tracking | Case |
|---------|--------|------|----------|------|
| Card title | 700 (Bold) | 28px | 0 | Title Case |
| Ability title | 700 (Bold) | 16px | 0 | Sentence case |
| Stat value (big numbers) | 700 (Bold) | 22px | 0 | As-is |
| Stat label | 600 (Semi-bold) | 14px | 0 | As-is (e.g., "HP: 9000") |
| Stat column value | 700 (Bold) | 22px | 0 | As-is |
| Card type label | 600 (Semi-bold) | 12px | 2px | ALL CAPS |
| Column label | 600 (Semi-bold) | 10px | 1px | ALL CAPS |
| Rarity badge | 400 (Regular) | 14px | 0 | Title Case |
| Ability detail | 400 (Regular) | 13px | 0 | Sentence case |
| Section label ("Abilities") | 400 (Regular) | 13px | 0 | Title Case |
| Flavor text | 400 Italic | 12px | 0 | Sentence case, in quotes |
| Brand label | 400 (Regular) | 12px | 0 | Title Case |
| Card number | 400 (Regular) | 10px | 0 | As-is |

---

## Spacing System

Consistent spacing throughout all cards:

| Space | Value | Used Between |
|-------|-------|-------------|
| Card padding | 24px | Card frame edge → content on all sides |
| Zone gap (standard) | 12px | Between most zones |
| Zone gap (large) | 20px | Between Image Frame and Icon/Progress row |
| Ability gap | 12px | Between Ability Row 1 and Ability Row 2 |
| Ability internal padding | 16px | Inside each ability card |
| Column container padding | 12px | Inside the triple-stat container |
| Title → subtitle gap | 4px | Between card type label and card title |
| Ability title → detail gap | 4px | Between bold title and muted detail text |
| Flavor → card number gap | 8px | Between flavor text and card number line |

---

## Per-Type Visual Differences

While all cards share the same 10-zone layout, each type has unique visual characteristics beyond color:

### Identity Card

- Image frame may have a subtle inner glow effect (mystical aura around the character)
- The "HOUSE" column in Zone 8 uses a custom fantasy name (e.g., "Night Tower", "Storm Keep") — not trademarked IP
- Star rating tends to be high (5 stars for Legendary identity cards)

### Specialist Card

- Ability Row 1 often contains a list of items separated by middot (·): "github · postgres · figma + 11 more"
- The MCPS column value is a simple integer, TOOLS is "N calls", MODELS is a simple integer

### Power Card

- Numbers are the hero — the triple-stat columns have the most impactful large numbers (89.4M, 134.6M, $482)
- Stat values in Zone 8 often use abbreviated units: M (millions), K (thousands), $ (dollars)
- The ATK stat line may show extreme values like "ATK: ∞" for very high output

### Legends Card

- Ability Row 2's detail line contains LLM-summarized text (not raw data): "Rewrote entire auth system solo"
- The card has a more narrative feel — abilities read like stories, not stats
- Image frame may contain pagination dots (● ● ●) below the illustration suggesting multiple "legends"

### Temporal Card

- **Unique:** Contains real mini-charts in SVG within or near the image frame area
  - Small analog clock visualization (as seen in sample_images/3.png)
  - Or: 7-day bar distribution chart + month-over-month sparkline
- The mini-charts are rendered as SVG `<path>` and `<rect>` elements with the card's accent color
- The image frame is used for the clock/chart visualization rather than a character illustration (or the chart is overlaid)

---

## Responsive Considerations

Cards are **fixed size** (650×1050px). No responsive behavior — they are static PNG exports.

However, the SVG template should be authored at this exact size with no viewport scaling, ensuring pixel-perfect output from resvg-js.

For sharing on social media:
- 650×1050 works well for Instagram stories (1080×1920 — card is smaller but fits)
- Works on Twitter/X as an image post
- Works on Discord and Slack as file attachments
- For OG preview contexts, the card is tall — the top 40% (header + image) is the most recognizable portion

---

## SVG Implementation Notes

### Gradients

Card background uses a radial gradient from the center:

```svg
<radialGradient id="card-bg" cx="50%" cy="30%">
  <stop offset="0%" stop-color="var(--bg-lighter)" />
  <stop offset="100%" stop-color="var(--bg)" />
</radialGradient>
```

### Outer Glow

```svg
<filter id="card-glow">
  <feGaussianBlur in="SourceAlpha" stdDeviation="20" />
  <feFlood flood-color="var(--accent)" flood-opacity="0.4" />
  <feComposite in2="blur" operator="in" />
  <feMerge>
    <feMergeNode />
    <feMergeNode in="SourceGraphic" />
  </feMerge>
</filter>
```

### Text Rendering

All text is rendered as `<text>` elements (not `<foreignObject>` — resvg-js handles native SVG text well). Font is loaded via `<style>` block:

```svg
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&amp;display=swap');
</style>
```

### Image Embedding

S3 images are fetched, converted to base64, and embedded inline:

```svg
<image
  x="36" y="100" width="578" height="300"
  href="data:image/png;base64,{BASE64_DATA}"
  preserveAspectRatio="xMidYMid meet"
/>
```

This ensures the PNG output is self-contained (no external references at render time, except the font CDN which resvg-js fetches during rendering).
