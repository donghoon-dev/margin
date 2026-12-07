import "server-only";
import type { Language } from "@/domain/schemas";
import { deriveTitleFromText, detectLanguage, splitParagraphs } from "@/domain/text";

export interface ExtractedUrlArticle {
  title: string;
  sourceLabel: string;
  sourceUrl: string;
  language: Language;
  paragraphs: string[];
}

const PRIVATE_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|0\.0\.0\.0|\[::1\])$/i;

export function validatePublicHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("올바른 웹 주소(https://...)를 입력해 주세요.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("http 또는 https 주소만 가져올 수 있어요.");
  }
  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOST_RE.test(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("내부 네트워크 주소는 가져올 수 없어요.");
  }
  return parsed;
}

const NAMED_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&lsquo;": "‘",
  "&rsquo;": "’",
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(nbsp|amp|lt|gt|quot|#39|apos|mdash|ndash|hellip|ldquo|rdquo|lsquo|rsquo);/gi, (m) => {
      return NAMED_ENTITIES[m.toLowerCase()] ?? m;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s+/g, "\n")
      .trim(),
  );
}

function extractMetaTitle(html: string): string | null {
  const ogMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  if (ogMatch?.[1]) return decodeHtmlEntities(ogMatch[1].trim());

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match?.[1]) {
    const h1 = stripTags(h1Match[1]);
    if (h1.length >= 2 && h1.length <= 140) return h1;
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    const t = stripTags(titleMatch[1]).split(/\s+[|\-—·]\s+/)[0]?.trim();
    if (t) return t;
  }
  return null;
}

export function extractArticleFromHtml(html: string, sourceUrl: string): ExtractedUrlArticle {
  const url = new URL(sourceUrl);
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|iframe|form|nav|footer|header|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");

  const containerMatch =
    cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ??
    cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);

  const scope = containerMatch?.[1] ?? cleaned;

  const blockMatches = [...scope.matchAll(/<(p|blockquote|h2|h3|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)];
  let paragraphs = blockMatches
    .map(([, tag, inner]) => {
      const text = stripTags(inner);
      if (!text) return "";
      const minLen = tag.toLowerCase().startsWith("h") ? 4 : 24;
      return text.length >= minLen ? text : "";
    })
    .filter(Boolean);

  // Deduplicate adjacent identical blocks
  paragraphs = paragraphs.filter((p, idx) => idx === 0 || p !== paragraphs[idx - 1]);

  if (paragraphs.length === 0) {
    const fallbackText = stripTags(
      scope.replace(/<\/(div|section|p|blockquote|h1|h2|h3)>/gi, "\n\n"),
    );
    paragraphs = splitParagraphs(fallbackText).filter((p) => p.length >= 20);
  }

  if (paragraphs.length === 0) {
    throw new Error("웹페이지에서 본문 텍스트를 추출하지 못했어요. 본문을 직접 복사해 붙여넣어 주세요.");
  }

  const joined = paragraphs.join("\n\n");
  const title = (extractMetaTitle(html) ?? deriveTitleFromText(joined)).slice(0, 120);
  const language = detectLanguage(joined);

  return {
    title,
    sourceLabel: url.hostname.replace(/^www\./, ""),
    sourceUrl: url.toString(),
    language,
    paragraphs: paragraphs.slice(0, 80),
  };
}

export async function fetchAndExtractUrl(rawUrl: string): Promise<ExtractedUrlArticle> {
  const url = validatePublicHttpUrl(rawUrl);
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; MarginReader/1.0)",
        accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch {
    throw new Error("웹페이지에 연결하지 못했어요. 주소를 확인하거나 직접 붙여넣기를 이용해 주세요.");
  }

  if (!res.ok) {
    throw new Error(`웹페이지를 불러오지 못했어요 (HTTP ${res.status}). 직접 붙여넣기를 이용해 주세요.`);
  }

  const html = await res.text();
  return extractArticleFromHtml(html, url.toString());
}
