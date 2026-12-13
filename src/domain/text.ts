import type { Language } from "./schemas";

const HIRAGANA_KATAKANA_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF]/g;
const HANGUL_RE = /[\uAC00-\uD7A3\u3131-\u318E]/g;
const CJK_IDEOGRAPH_RE = /[\u4E00-\u9FFF]/g;
const LATIN_RE = /[A-Za-z]/g;

/**
 * Deterministic script-based language detector for Korean, English, and Japanese texts.
 */
export function detectLanguage(text: string): Language {
  const sample = text.slice(0, 4000);
  const kanaCount = (sample.match(HIRAGANA_KATAKANA_RE) ?? []).length;
  const hangulCount = (sample.match(HANGUL_RE) ?? []).length;
  const cjkCount = (sample.match(CJK_IDEOGRAPH_RE) ?? []).length;
  const latinCount = (sample.match(LATIN_RE) ?? []).length;

  if (kanaCount >= 2 && kanaCount + cjkCount > hangulCount) {
    return "ja";
  }
  if (hangulCount > 0 && hangulCount * 2 >= latinCount) {
    return "ko";
  }
  if (cjkCount >= 4 && hangulCount === 0 && cjkCount * 2 >= latinCount) {
    return "ja";
  }
  if (latinCount > 0) {
    return "en";
  }
  return "ko";
}

/**
 * Normalizes raw pasted/OCR/extracted article body into clean paragraphs.
 */
export function splitParagraphs(raw: string): string[] {
  const normalized = raw.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const doubleSplit = normalized
    .split(/\n\s*\n+/)
    .map((block) => block.replace(/[ \t]+\n/g, "\n").replace(/\n+/g, " ").replace(/[ \t]{2,}/g, " ").trim())
    .filter(Boolean);

  if (doubleSplit.length > 1) {
    return doubleSplit;
  }

  // Single block with single line breaks (common in copied columns or exam PDFs)
  const singleLines = normalized
    .split(/\n+/)
    .map((l) => l.replace(/[ \t]{2,}/g, " ").trim())
    .filter(Boolean);

  if (singleLines.length <= 1) {
    return singleLines;
  }

  // Group short wrapped lines (<55 chars without terminal punctuation) or keep paragraph lines
  const merged: string[] = [];
  let buffer = "";
  const endsSentence = /[.?!。？！"”」』)\]]$/;

  for (const line of singleLines) {
    if (!buffer) {
      buffer = line;
      continue;
    }
    if (buffer.length >= 60 && endsSentence.test(buffer)) {
      merged.push(buffer);
      buffer = line;
    } else {
      const joiner = /[\u3040-\u30FF\u4E00-\u9FFF]$/.test(buffer) ? "" : " ";
      buffer = `${buffer}${joiner}${line}`;
    }
  }
  if (buffer) merged.push(buffer);
  return merged;
}

/**
 * Derives a concise single-line fallback article title when none is provided explicitly.
 */
export function deriveTitleFromText(raw: string, fallback = "제목 없는 글"): string {
  const firstLine = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/^#+\s*/, "").trim())
    .find(Boolean);

  if (!firstLine) return fallback;

  const firstSentence = firstLine.split(/(?<=[.?!。？！])\s*/)[0]?.trim() || firstLine;
  const hasCjk = /[\uAC00-\uD7A3\u3040-\u30FF\u4E00-\u9FFF]/.test(firstSentence);

  if (hasCjk) {
    const firstClause = firstSentence.split(/[、,·—]/)[0]?.trim() || firstSentence;
    const candidate = firstClause.length >= 6 ? firstClause : firstSentence;
    if (candidate.length <= 28) return candidate;
    return `${candidate.slice(0, 27).trim()}…`;
  }

  if (firstSentence.length <= 50) return firstSentence;
  return `${firstSentence.slice(0, 49).trim()}…`;
}

/**
 * Extracts the sentence surrounding `target` inside `paragraph` for SRS card context.
 */
export function extractContextSentence(paragraph: string, target: string): string {
  const cleanParagraph = paragraph.trim();
  const cleanTarget = target.trim();
  if (!cleanParagraph) return cleanTarget;
  if (!cleanTarget) return cleanParagraph.slice(0, 240);

  const sentences = cleanParagraph
    .split(/(?<=[.?!。？！])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const found = sentences.find((s) => s.toLowerCase().includes(cleanTarget.toLowerCase()));
  const chosen = found ?? cleanParagraph;
  return chosen.length <= 280 ? chosen : `${chosen.slice(0, 277)}…`;
}

/**
 * Checks if a raw single-box input is a standalone HTTP(S) URL rather than article prose.
 */
export function isLikelyUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Extracts the first HTTP(S) URL inside shared mobile text (e.g. "Title https://example.com/post")
 * when the non-URL portion is short metadata rather than a full pasted article.
 */
export function extractSharedUrlOrText(params: {
  url?: string | null;
  text?: string | null;
  title?: string | null;
}): { initialInput: string; initialTitle: string } {
  const cleanUrl = (params.url ?? "").trim();
  const cleanText = (params.text ?? "").trim();
  const cleanTitle = (params.title ?? "").trim();

  if (cleanUrl && isLikelyUrl(cleanUrl)) {
    return { initialInput: cleanUrl, initialTitle: cleanTitle };
  }

  const urlMatch = cleanText.match(/https?:\/\/[^\s]+/);
  if (urlMatch && cleanText.replace(urlMatch[0], "").trim().length < 120) {
    const leftover = cleanText.replace(urlMatch[0], "").trim();
    return {
      initialInput: urlMatch[0],
      initialTitle: cleanTitle || leftover,
    };
  }

  return {
    initialInput: cleanText || cleanUrl,
    initialTitle: cleanTitle,
  };
}

/**
 * Counts reading units used for speed tracking: words for English, non-whitespace characters for Korean/Japanese.
 */
export function countReadingUnits(paragraphs: string[], language: Language): number {
  const full = paragraphs.join(" ").trim();
  if (!full) return 0;
  if (language === "en") return full.split(/\s+/).filter(Boolean).length;
  return full.replace(/\s+/g, "").length;
}

/** Korean label for the per-minute reading unit of a language. */
export function readingUnitLabelKo(language: Language): string {
  return language === "en" ? "단어" : "자";
}

/** Korean length label in the language's reading unit, e.g. `1,234자` or `820단어`. */
export function formatReadingLengthKo(paragraphs: string[], language: Language): string {
  return `${countReadingUnits(paragraphs, language).toLocaleString("ko-KR")}${readingUnitLabelKo(language)}`;
}

/**
 * Estimates reading duration in minutes (minimum 1 minute) for Korean, English, and Japanese passages.
 */
export function estimateReadingMinutes(paragraphs: string[], language: Language): number {
  const units = countReadingUnits(paragraphs, language);
  if (units === 0) return 1;
  const unitsPerMinute = language === "en" ? 200 : language === "ja" ? 450 : 500;
  return Math.max(1, Math.round(units / unitsPerMinute));
}

/** Formats seconds as Korean minutes/seconds, e.g. `4분 39초`. */
export function formatDurationKo(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m === 0) return `${s}초`;
  return s === 0 ? `${m}분` : `${m}분 ${s}초`;
}
