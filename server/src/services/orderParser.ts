import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { ParsedOrderItem, Student } from '../../../shared/types.js';
import { store } from '../store/state.js';

const ParsedSchema = z.object({
  item: z.string().min(1),
  quantity: z.number().int().min(1).max(10).default(1),
  modifiers: z.array(z.string()).default([]),
  dietaryTags: z.array(z.string()).default([]),
  maxPrice: z.number().positive().nullable().default(null),
  confidence: z.number().min(0).max(1).default(0.88),
});

function getAnthropicClient(): Anthropic | null {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  return new Anthropic({ apiKey: key });
}

function parseHinglishFallback(rawText: string, student: Student): z.infer<typeof ParsedSchema> {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Quantity extraction ("2x", "do", "ek", "2 ")
  let quantity = 1;
  const qtyMatch = lower.match(/\b(\d+)\s*x?\b/);
  if (qtyMatch) {
    quantity = Math.min(10, Math.max(1, Number(qtyMatch[1])));
  } else if (/\bdo\b|\btwo\b/.test(lower)) {
    quantity = 2;
  } else if (/\bteen\b|\bthree\b/.test(lower)) {
    quantity = 3;
  }

  // Max price extraction ("under 150", "below ₹120", "<150", "150 ke andar")
  let maxPrice: number | null = null;
  const priceMatch = lower.match(/(?:under|below|max|<=|<|upto)\s*₹?\s*(\d{2,4})|(\d{2,4})\s*(?:ke andar|tak)/);
  if (priceMatch) {
    maxPrice = Number(priceMatch[1] || priceMatch[2]);
  }

  // Modifiers (English + Hinglish)
  const modifiers: string[] = [];
  if (/kam teekha|less spicy|mild|no chilli|kam mirchi/.test(lower)) modifiers.push('less spicy');
  if (/zyada teekha|extra spicy|teekha|spicy/.test(lower) && !modifiers.includes('less spicy')) {
    modifiers.push('extra spicy');
  }
  if (/extra cheese|cheese burst/.test(lower)) modifiers.push('extra cheese');
  if (/no mayo|bina mayo/.test(lower)) modifiers.push('no mayo');
  if (/no onion|bina pyaz|jain/.test(lower)) modifiers.push('no onion / no garlic');
  if (/extra raita/.test(lower)) modifiers.push('extra raita');
  if (/crispy|kadak/.test(lower)) modifiers.push('extra crispy');
  if (/less oil|kam tel/.test(lower)) modifiers.push('less oil');
  if (/coke|thumbs up|pepsi|cold drink/.test(lower)) modifiers.push('+ cold drink');

  // Dietary tags
  const dietaryTags: string[] = [];
  if (/jain|bina pyaz|no onion/.test(lower)) {
    dietaryTags.push('Veg', 'Jain');
  } else if (/chicken|mutton|keema|fish|prawn/.test(lower)) {
    dietaryTags.push('Non-Veg');
  } else if (/egg|anda|bhurji/.test(lower)) {
    dietaryTags.push('Egg');
  } else if (/paneer|veg|aloo|maggi|dosa|masala|dal|rajma/.test(lower)) {
    dietaryTags.push('Veg');
  } else {
    dietaryTags.push(student.dietary);
  }

  // Clean dish name
  let cleaned = text
    .replace(/\b(\d+)\s*x?\b/gi, '')
    .replace(/\b(ek|do|teen|bhai|yaar|please|pls|plz|chahiye|bhej|do|dedo|order)\b/gi, '')
    .replace(/(?:under|below|max|<=|<|upto)\s*₹?\s*\d{2,4}/gi, '')
    .replace(/\d{2,4}\s*(?:ke andar|tak)/gi, '')
    .replace(/kam teekha|less spicy|zyada teekha|extra spicy|extra cheese|no mayo|bina pyaz|no onion|extra raita|less oil/gi, '')
    .replace(/[,+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Map common Hinglish terms
  cleaned = cleaned
    .replace(/\banda\b/gi, 'Egg')
    .replace(/\bmakhani\b/gi, 'Butter')
    .replace(/\bchowmein\b/gi, 'Hakka Noodles');

  if (!cleaned || cleaned.length < 3) {
    cleaned = student.lastOrder.item;
  }

  // Title-case dish name
  const item = cleaned
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

  const confidence = text.length > 5 && !/something|anything|kuch bhi/i.test(lower) ? 0.91 : 0.74;

  return {
    item,
    quantity,
    modifiers,
    dietaryTags,
    maxPrice,
    confidence,
  };
}

export async function parseOrderWithAgent(params: {
  huddleId: string;
  student: Student;
  rawText: string;
  budgetPerPerson: number;
  onTokenChunk?: (partialText: string) => void;
}): Promise<ParsedOrderItem> {
  const { huddleId, student, rawText, budgetPerPerson, onTokenChunk } = params;
  const startedAt = Date.now();
  const lower = rawText.trim().toLowerCase();

  // Handle "same as last time" / "wahi purana" directly via saved preference
  if (/same as last time|same as usual|wahi purana|repeat last|as last time/.test(lower)) {
    const pref = student.lastOrder;
    const parsed: ParsedOrderItem = {
      id: `ord_${crypto.randomUUID().slice(0, 8)}`,
      studentId: student.id,
      person: student.name,
      rawText,
      item: pref.item,
      quantity: pref.quantity,
      modifiers: pref.modifiers,
      dietaryTags: pref.dietaryTags,
      maxPrice: budgetPerPerson,
      confidence: 0.98,
      confidenceLabel: 'SAVED_PREF',
      parserSource: 'saved-pref',
      unitPrice: pref.approxPrice,
      overBudget: pref.approxPrice * pref.quantity > budgetPerPerson,
      isAvailable: true,
    };
    store.appendMcpLog({
      id: `mcp_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      server: 'llm',
      toolName: 'resolve_saved_preference',
      mode: 'DEMO',
      inputSummary: `${student.name}: "${rawText}"`,
      latencyMs: Date.now() - startedAt + 18,
      status: 'OK',
      requestPreview: { studentId: student.id, rawText },
      responsePreview: parsed,
    });
    return parsed;
  }

  const client = getAnthropicClient();
  if (client) {
    const systemPrompt = `You parse Indian college student group food orders (English and Hinglish) into strict JSON.
Return ONLY valid JSON matching:
{"item": string, "quantity": number, "modifiers": string[], "dietaryTags": string[], "maxPrice": number | null, "confidence": number}
Translate Hinglish modifiers cleanly (e.g. "kam teekha" -> "less spicy", "bina pyaz" -> "no onion / Jain", "ek" -> quantity 1, "do" -> quantity 2).
Student dietary profile default: ${student.dietary}. Huddle budget: ₹${budgetPerPerson}.`;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        let fullText = '';
        const stream = client.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 240,
          temperature: 0,
          system: systemPrompt,
          messages: [{ role: 'user', content: `Student (${student.name}): "${rawText}"` }],
        });

        for await (const event of stream) {
          if (
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta'
          ) {
            fullText += event.delta.text;
            onTokenChunk?.(fullText);
          }
        }

        const jsonMatch = fullText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error('No JSON object found in model output');
        const validated = ParsedSchema.parse(JSON.parse(jsonMatch[0]));
        const approxUnit = estimateQuickPrice(validated.item);
        const result: ParsedOrderItem = {
          id: `ord_${crypto.randomUUID().slice(0, 8)}`,
          studentId: student.id,
          person: student.name,
          rawText,
          item: validated.item,
          quantity: validated.quantity,
          modifiers: validated.modifiers,
          dietaryTags: validated.dietaryTags,
          maxPrice: validated.maxPrice,
          confidence: validated.confidence,
          confidenceLabel: validated.confidence >= 0.85 ? 'HIGH' : 'MEDIUM',
          parserSource: 'claude-sonnet-4-6',
          unitPrice: approxUnit,
          overBudget: approxUnit * validated.quantity > budgetPerPerson,
          isAvailable: true,
        };
        store.appendMcpLog({
          id: `mcp_${crypto.randomUUID().slice(0, 8)}`,
          timestamp: new Date().toISOString(),
          server: 'llm',
          toolName: 'claude-sonnet-4-6:parse_order',
          mode: 'LIVE',
          inputSummary: `${student.name}: "${rawText}" (attempt ${attempt})`,
          latencyMs: Date.now() - startedAt,
          status: 'OK',
          requestPreview: { huddleId, rawText },
          responsePreview: result,
        });
        return result;
      } catch (err) {
        if (attempt === 2) {
          const msg = err instanceof Error ? err.message : String(err);
          store.appendMcpLog({
            id: `mcp_${crypto.randomUUID().slice(0, 8)}`,
            timestamp: new Date().toISOString(),
            server: 'llm',
            toolName: 'claude-sonnet-4-6:parse_order',
            mode: 'FALLBACK',
            inputSummary: `${student.name}: "${rawText}"`,
            latencyMs: Date.now() - startedAt,
            status: 'FALLBACK',
            note: `Anthropic parse failed (${msg}), used Hinglish deterministic fallback`,
          });
        }
      }
    }
  }

  // Deterministic streaming simulation when ANTHROPIC_API_KEY is absent
  const parsed = parseHinglishFallback(rawText, student);
  if (onTokenChunk) {
    const preview = JSON.stringify({ item: parsed.item, qty: parsed.quantity, modifiers: parsed.modifiers });
    onTokenChunk(preview.slice(0, Math.ceil(preview.length / 2)));
    await new Promise((r) => setTimeout(r, 90));
    onTokenChunk(preview);
  }
  const approxUnit = estimateQuickPrice(parsed.item);
  const result: ParsedOrderItem = {
    id: `ord_${crypto.randomUUID().slice(0, 8)}`,
    studentId: student.id,
    person: student.name,
    rawText,
    item: parsed.item,
    quantity: parsed.quantity,
    modifiers: parsed.modifiers,
    dietaryTags: parsed.dietaryTags,
    maxPrice: parsed.maxPrice,
    confidence: parsed.confidence,
    confidenceLabel: parsed.confidence >= 0.85 ? 'HIGH' : 'MEDIUM',
    parserSource: 'hinglish-fallback',
    unitPrice: approxUnit,
    overBudget: approxUnit * parsed.quantity > budgetPerPerson,
    isAvailable: true,
  };
  store.appendMcpLog({
    id: `mcp_${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    server: 'llm',
    toolName: 'order_parser_hinglish',
    mode: 'DEMO',
    inputSummary: `${student.name}: "${rawText}"`,
    latencyMs: Math.max(25, Date.now() - startedAt),
    status: 'OK',
    note: client ? 'Fallback after retry' : 'No ANTHROPIC_API_KEY in .env; running local Hinglish parser',
    requestPreview: { huddleId, rawText },
    responsePreview: result,
  });
  return result;
}

function estimateQuickPrice(itemName: string): number {
  const low = itemName.toLowerCase();
  if (low.includes('biryani')) return 149;
  if (low.includes('butter chicken')) return 139;
  if (low.includes('paneer')) return 129;
  if (low.includes('noodles') || low.includes('hakka')) return 119;
  if (low.includes('egg')) return 109;
  if (low.includes('maggi')) return 89;
  if (low.includes('burger')) return 99;
  if (low.includes('coke') || low.includes('thumbs')) return 40;
  return 125;
}
