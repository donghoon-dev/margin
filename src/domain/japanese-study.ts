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
