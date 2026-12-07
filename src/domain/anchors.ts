import type { AnnotationKind } from "./schemas";

const CONTEXT_LEN = 24;

export interface QuoteAnchor {
  quoteText: string;
  prefixText: string;
  suffixText: string;
}

export interface TextRange {
  start: number;
  end: number;
}

export interface HighlightSpan extends TextRange {
  id: string;
  kind: AnnotationKind;
}

export interface ParagraphSegment {
  text: string;
  highlight: { id: string; kind: AnnotationKind } | null;
}

export function buildQuoteAnchor(paragraph: string, start: number, end: number): QuoteAnchor {
  const safeStart = Math.max(0, Math.min(paragraph.length, Math.min(start, end)));
  const safeEnd = Math.max(safeStart, Math.min(paragraph.length, Math.max(start, end)));
  return {
    quoteText: paragraph.slice(safeStart, safeEnd),
    prefixText: paragraph.slice(Math.max(0, safeStart - CONTEXT_LEN), safeStart),
    suffixText: paragraph.slice(safeEnd, Math.min(paragraph.length, safeEnd + CONTEXT_LEN)),
  };
}

function commonSuffixLength(a: string, b: string): number {
  let i = 0;
  const max = Math.min(a.length, b.length);
  while (i < max && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}

function commonPrefixLength(a: string, b: string): number {
  let i = 0;
  const max = Math.min(a.length, b.length);
  while (i < max && a[i] === b[i]) i++;
  return i;
}

/**
 * Resolves a W3C-style TextQuoteSelector anchor inside `paragraph`.
 * Remains resilient when earlier/later typos in the paragraph are edited.
 */
export function resolveQuoteRange(paragraph: string, anchor: QuoteAnchor): TextRange | null {
  const quote = anchor.quoteText;
  if (!quote || !paragraph) return null;

  const candidates: number[] = [];
  let idx = paragraph.indexOf(quote);
  while (idx !== -1) {
    candidates.push(idx);
    idx = paragraph.indexOf(quote, idx + 1);
  }

  if (candidates.length === 0) {
    const trimmed = quote.trim();
    if (!trimmed) return null;
    const fallbackIdx = paragraph.indexOf(trimmed);
    if (fallbackIdx === -1) return null;
    return { start: fallbackIdx, end: fallbackIdx + trimmed.length };
  }

  if (candidates.length === 1) {
    return { start: candidates[0], end: candidates[0] + quote.length };
  }

  let bestStart = candidates[0];
  let bestScore = -1;

  for (const start of candidates) {
    const end = start + quote.length;
    const before = paragraph.slice(Math.max(0, start - CONTEXT_LEN), start);
    const after = paragraph.slice(end, Math.min(paragraph.length, end + CONTEXT_LEN));
    const score =
      commonSuffixLength(before, anchor.prefixText) * 2 +
      commonPrefixLength(after, anchor.suffixText) * 2;
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
  }

  return { start: bestStart, end: bestStart + quote.length };
}

/**
 * Splits a paragraph into contiguous highlighted and plain segments without nested overlap errors.
 */
export function segmentParagraphHighlights(
  paragraph: string,
  spans: readonly HighlightSpan[],
): ParagraphSegment[] {
  if (!paragraph) return [];
  const valid = spans
    .map((s) => ({
      ...s,
      start: Math.max(0, Math.min(paragraph.length, s.start)),
      end: Math.max(0, Math.min(paragraph.length, s.end)),
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  if (valid.length === 0) {
    return [{ text: paragraph, highlight: null }];
  }

  const segments: ParagraphSegment[] = [];
  let cursor = 0;

  for (const span of valid) {
    if (span.start >= paragraph.length) break;
    const effectiveStart = Math.max(cursor, span.start);
    if (span.end <= effectiveStart) continue;

    if (effectiveStart > cursor) {
      segments.push({
        text: paragraph.slice(cursor, effectiveStart),
        highlight: null,
      });
    }
    segments.push({
      text: paragraph.slice(effectiveStart, span.end),
      highlight: { id: span.id, kind: span.kind },
    });
    cursor = span.end;
  }

  if (cursor < paragraph.length) {
    segments.push({ text: paragraph.slice(cursor), highlight: null });
  }

  return segments;
}
