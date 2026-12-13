import type { CardType, JapaneseStudyItem } from "./schemas";

export interface FormattedStudyCardDraft {
  cardType: CardType;
  language: "ja";
  frontText: string;
  backText: string;
  contextSentence: string;
}

export function formatJapaneseStudyCard(item: JapaneseStudyItem): FormattedStudyCardDraft {
  const surface = item.surface.trim().slice(0, 300);
  const reading = item.reading.trim();
  const showReading = Boolean(reading) && reading !== surface;

  const headline = showReading
    ? `[읽기: ${reading}] ${item.meaningKo.trim()}`
    : item.meaningKo.trim();

  const lines = [
    headline,
    item.nuanceKo.trim(),
    item.exampleKo.trim() ? `예문 해석: ${item.exampleKo.trim()}` : "",
  ].filter(Boolean);

  return {
    cardType: item.category === "word" ? "word" : "expression",
    language: "ja",
    frontText: surface,
    backText: lines.join("\n").slice(0, 1500),
    contextSentence: item.exampleJa.trim().slice(0, 600),
  };
}

/**
 * Builds a Naver Japanese-Korean dictionary search URL for a study item.
 * Entry pages use opaque internal ids, so we link to the search results instead.
 * Grammar placeholders (〜/～) are dropped so patterns like `〜ざるを得ない` still match.
 */
export function naverJaDictSearchUrl(surface: string): string | null {
  const query = surface
    .replace(/[〜～~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!query) return null;
  return `https://ja.dict.naver.com/#/search?query=${encodeURIComponent(query)}`;
}

/** Normalizes a card front or reading for duplicate detection (width, case, 〜 placeholders, spaces). */
export function normalizeCardKey(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[〜～~]/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

/** Reads the `[읽기: …]` hiragana reading stored at the start of Japanese card backs. */
export function extractCardReading(backText: string): string | null {
  const m = backText.match(/\[읽기:\s*([^\]]+)\]/);
  return m ? m[1].trim() : null;
}

export interface DedupeCardLike {
  language: string;
  frontText: string;
  backText: string;
}

/**
 * Finds an existing card that is the same word/pattern. Matches identical fronts, or one card's
 * front against the other's reading (`〜ざるを得ない` vs `〜ざるをえない`). Reading-to-reading is
 * deliberately not matched so kanji homophones (機会/機械) stay separate cards.
 */
export function findMatchingCard<T extends DedupeCardLike>(
  cards: readonly T[],
  front: string,
  reading: string | null,
  language: string,
): T | null {
  const f = normalizeCardKey(front);
  if (!f) return null;
  const r = reading ? normalizeCardKey(reading) : "";
  for (const card of cards) {
    if (card.language !== language) continue;
    const cf = normalizeCardKey(card.frontText);
    if (cf === f || (r && cf === r)) return card;
    const cr = extractCardReading(card.backText);
    if (cr && normalizeCardKey(cr) === f) return card;
  }
  return null;
}

/** True when the card already carries this example sentence (front context or appended back). */
export function cardHasExample(card: { backText: string; contextSentence: string }, exampleJa: string): boolean {
  const ex = exampleJa.trim();
  if (!ex) return true;
  return card.contextSentence.includes(ex) || card.backText.includes(ex);
}

/** Appends another context example to a card back, or returns null if it is already there / too long. */
export function appendExampleToBack(
  backText: string,
  exampleJa: string,
  exampleKo: string,
  maxLength = 1500,
): string | null {
  const ex = exampleJa.trim();
  if (!ex || backText.includes(ex)) return null;
  const block = [`＋ 예문: ${ex}`, exampleKo.trim() ? `  해석: ${exampleKo.trim()}` : ""]
    .filter(Boolean)
    .join("\n");
  const next = `${backText.trim()}\n\n${block}`;
  return next.length <= maxLength ? next : null;
}
