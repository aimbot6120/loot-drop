/**
 * LLM Flavor Text Generation — SPEC §LLM Integration
 * Generates witty one-liners via Haiku, falls back to templates.
 */

import type { CardAssignment, CardType } from '../types/cards.js';
import type { UserProfile } from '../types/profile.js';
import { getTemplateFallback } from './templates.js';
import { abbreviateTokens, formatHour, formatDuration } from '../utils/formatting.js';

const TONE_GUIDELINES: Record<CardType, string> = {
  identity: 'Sassy and self-aware, like a dating profile written by someone who knows they\'re cracked. Mix mystical vibes with dev humor.',
  specialist: 'Cocky and playful. Like a D&D character bragging at the tavern. Puns welcome. Make it sound absurdly impressive.',
  power: 'Flex energy. Raw intimidation mixed with self-deprecating humor about API bills. Think villain monologue meets expense report.',
  legends: 'Dramatic understatement or absurd overstatement. Like a war story told at 2am. The kind of line people screenshot.',
  temporal: 'Deadpan observational comedy about weird coding hours. Think "my therapist would have thoughts about this schedule."',
};

function buildPrompt(card: CardAssignment, profile: UserProfile): string {
  const stats: string[] = [];

  switch (card.cardType) {
    case 'identity':
      stats.push(`Archetype: ${card.archetype ?? 'Unknown'}`);
      stats.push(`Streak: ${profile.longestStreak} days`);
      stats.push(`Active days: ${profile.activeDays}`);
      break;
    case 'specialist':
      stats.push(`Primary class: ${profile.primaryClass}`);
      stats.push(`MCPs: ${profile.mcpServerCount}`);
      stats.push(`Tool calls: ${profile.toolCallTotal}`);
      break;
    case 'power':
      stats.push(`Total tokens: ${abbreviateTokens(profile.totalTokens)}`);
      stats.push(`Cost: $${Math.round(profile.estimatedTotalCost)}`);
      stats.push(`Cache hit rate: ${Math.round(profile.cacheHitRate * 100)}%`);
      break;
    case 'legends':
      stats.push(`Longest session: ${formatDuration(profile.longestSessionDuration)}`);
      stats.push(`Total sessions: ${profile.totalSessions}`);
      stats.push(`Max session tokens: ${abbreviateTokens(profile.maxSessionTokens)}`);
      break;
    case 'temporal':
      stats.push(`Peak hour: ${formatHour(profile.peakHour)}`);
      stats.push(`Late night sessions: ${profile.lateNightSessions}`);
      stats.push(`Active days: ${profile.activeDays}/${profile.periodDays}`);
      break;
  }

  return [
    `Write a single witty, sassy one-liner (max 80 chars) for a collectible trading card.`,
    `Card type: ${card.cardType}. Title: "${card.title}". Tier: ${card.tier}.`,
    `Stats: ${stats.join(', ')}.`,
    `Tone: ${TONE_GUIDELINES[card.cardType]}`,
    `Be specific to the stats — reference actual numbers when funny. No generic motivational quotes.`,
    `Make it the kind of line someone would screenshot and share on Twitter.`,
    `Output ONLY the one-liner. No quotes, no prefix, no "Here's", no explanation.`,
  ].join('\n');
}

export async function generateFlavorText(
  cards: CardAssignment[],
  profile: UserProfile,
  noAi: boolean = false,
): Promise<void> {
  // If --no-ai or no API key, use templates
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (noAi || !apiKey) {
    for (const card of cards) {
      card.flavorText = getTemplateFallback(card.cardType, profile, card);
    }
    return;
  }

  // Dynamic import to avoid requiring the SDK when not used
  let Anthropic: any;
  try {
    const sdk = await import('@anthropic-ai/sdk');
    Anthropic = sdk.default;
  } catch {
    for (const card of cards) {
      card.flavorText = getTemplateFallback(card.cardType, profile, card);
    }
    return;
  }

  const client = new Anthropic({ apiKey });

  // Sequential calls to avoid rate limits
  for (const card of cards) {
    try {
      const response = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 100,
        messages: [
          { role: 'user', content: buildPrompt(card, profile) },
        ],
      });

      const text = response.content[0]?.type === 'text' ? response.content[0].text : '';
      card.flavorText = text.trim().replace(/^["']|["']$/g, '').slice(0, 100);
    } catch {
      // Silent fallback
      card.flavorText = getTemplateFallback(card.cardType, profile, card);
    }
  }
}
