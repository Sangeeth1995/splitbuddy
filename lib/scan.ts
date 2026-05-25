import Anthropic from '@anthropic-ai/sdk';

export type ScannedBill = {
  title: string;
  category: string | null;
  currency: string | null;
  items: { name: string; price: number; qty: number }[];
  tax: number;
  tip: number;
  fees: number;
  total: number | null;
  notes: string | null;
};

const SYSTEM_PROMPT = `You extract structured data from receipt/bill photos. Return ONLY a JSON object matching this exact schema, no prose, no markdown fences:

{
  "title": string,            // short title, e.g. "Trader Joe's groceries", "Olive Garden dinner"
  "category": string | null,  // one of: groceries, dining, utilities, entertainment, transport, household, travel, other
  "currency": string | null,  // ISO 4217 code if detectable
  "items": [
    { "name": string, "price": number, "qty": number }
  ],
  "tax": number,              // total tax in same currency, 0 if none
  "tip": number,              // tip if shown, 0 if none
  "fees": number,             // service fees, delivery, etc., 0 if none
  "total": number | null,     // grand total if shown
  "notes": string | null      // anything notable (date, store, etc.) in <120 chars
}

CRITICAL RULES FOR ITEM NAMES:
- Read EVERY line item on the receipt. Each printed product line = one item entry.
- "name" must be the actual product label as printed on the receipt — preserve it verbatim.
  - If the receipt prints "BAN ORG 2LB", use "BAN ORG 2LB" — do NOT rewrite as "Bananas".
  - If the receipt prints "Margherita Pizza (Large)", use "Margherita Pizza (Large)".
  - Capitalize cleanly (Title Case is fine if the receipt is ALL CAPS and hard to read).
- NEVER return a generic name like "Item", "Item 1", "Product", or an empty string.
  - If you genuinely cannot read the line, use the visible characters + "?" e.g. "BAN ?".

OTHER RULES:
- "price" is the LINE TOTAL (qty * unit price), not unit price.
- If quantity isn't printed, qty = 1.
- Skip subtotals, discounts, taxes, tips, and grand total lines from "items" — those go in their own fields.
- If the image clearly isn't a receipt, return items: [] and explain in notes.
- Numbers must be numeric (not strings), at most 2 decimal places.

EXAMPLE OUTPUT (for a Trader Joe's grocery receipt):
{
  "title": "Trader Joe's run",
  "category": "groceries",
  "currency": "USD",
  "items": [
    { "name": "Organic Bananas 2lb", "price": 1.99, "qty": 1 },
    { "name": "Almond Butter Crunchy", "price": 7.99, "qty": 2 },
    { "name": "Sourdough Loaf", "price": 3.49, "qty": 1 }
  ],
  "tax": 0,
  "tip": 0,
  "fees": 0,
  "total": 21.46,
  "notes": "Trader Joe's #123 — Apr 14"
}`;

export async function scanReceipt(imageBase64: string, mediaType: string): Promise<ScannedBill> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not configured');

  const client = new Anthropic({ apiKey });
  let resp;
  try {
    resp = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
                data: imageBase64,
              },
            },
            { type: 'text', text: 'Extract the bill data as JSON per the schema.' },
          ],
        },
      ],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/could not process image/i.test(msg)) {
      throw new Error(
        "Anthropic couldn't read that image. Try a clearer photo, or use JPG/PNG (not HEIC).",
      );
    }
    throw e;
  }

  const text = resp.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');

  // Strip fences if Claude wraps it anyway
  const cleaned = text
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: ScannedBill;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Try to grab the first {...} block as fallback
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Could not parse Claude response as JSON');
    parsed = JSON.parse(match[0]);
  }

  // Coerce / normalize
  parsed.items = (parsed.items ?? []).map((it) => ({
    name: String(it.name ?? '').trim() || 'Item',
    price: Number(it.price) || 0,
    qty: Number(it.qty) || 1,
  }));
  parsed.tax = Number(parsed.tax) || 0;
  parsed.tip = Number(parsed.tip) || 0;
  parsed.fees = Number(parsed.fees) || 0;
  parsed.total = parsed.total != null ? Number(parsed.total) : null;
  parsed.title = parsed.title || 'Scanned receipt';
  parsed.category = parsed.category || null;
  parsed.currency = parsed.currency || null;
  parsed.notes = parsed.notes || null;
  return parsed;
}
