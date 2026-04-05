/**
 * Time-aware pricing table for cost estimation.
 * Source: RULING_SPEC §5.3
 */

import type { PriceEntry } from '../types/engine';

export const PRICING_TABLE: PriceEntry[] = [
  // Claude models
  { model: 'claude-opus-4-6',   inputPer1M: 15.00, outputPer1M: 75.00,  from: '2025-09-01' },
  { model: 'claude-sonnet-4-6', inputPer1M: 3.00,  outputPer1M: 15.00,  from: '2025-09-01' },
  { model: 'claude-opus-4',     inputPer1M: 15.00, outputPer1M: 75.00,  from: '2025-05-01' },
  { model: 'claude-sonnet-4',   inputPer1M: 3.00,  outputPer1M: 15.00,  from: '2025-05-01' },
  { model: 'claude-haiku-4-5',  inputPer1M: 0.80,  outputPer1M: 4.00,   from: '2025-04-01' },
  { model: 'claude-3-5-sonnet', inputPer1M: 3.00,  outputPer1M: 15.00,  from: '2024-06-01', until: '2025-05-01' },
  { model: 'claude-3-opus',     inputPer1M: 15.00, outputPer1M: 75.00,  from: '2024-03-01', until: '2025-05-01' },
  { model: 'claude-3-haiku',    inputPer1M: 0.25,  outputPer1M: 1.25,   from: '2024-03-01', until: '2025-04-01' },

  // OpenAI models (for Codex / OpenCode)
  { model: 'gpt-4o',            inputPer1M: 2.50,  outputPer1M: 10.00,  from: '2024-05-01' },
  { model: 'gpt-4-turbo',       inputPer1M: 10.00, outputPer1M: 30.00,  from: '2024-01-01' },
  { model: 'o1',                inputPer1M: 15.00, outputPer1M: 60.00,  from: '2024-12-01' },
  { model: 'o3-mini',           inputPer1M: 1.10,  outputPer1M: 4.40,   from: '2025-01-01' },

  // Fallback (unknown model)
  { model: '_default',          inputPer1M: 3.00,  outputPer1M: 15.00,  from: '2024-01-01' },
];
