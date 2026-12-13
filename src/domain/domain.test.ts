import { describe, expect, it, vi } from "vitest";
import { buildQuoteAnchor, resolveQuoteRange, segmentParagraphHighlights } from "./anchors";
import { CURATED_READINGS, getCuratedReadingMeta } from "./curated-readings";
import {
  appendExampleToBack,
  cardHasExample,
  findMatchingCard,
  formatJapaneseStudyCard,
  naverJaDictSearchUrl,
} from "./japanese-study";
import { safe, STALE_ACTION_ERROR_KO } from "@/lib/safe-action";
import { computeAxisScores } from "./schemas";
import { mapArticleRow } from "@/server/rows";
import { previewIntervalsKo, scheduleCardReview } from "./srs";
import {
  computeStudyStreak,
  readingSpeedPerMinute,
  summarizeReadingSpeed,
  summarizeTrackTrend,
  type ReadingSpeedSample,
} from "./stats";
import {
  countReadingUnits,
  formatDurationKo,
  formatReadingLengthKo,
  deriveTitleFromText,
  detectLanguage,
  estimateReadingMinutes,
  extractContextSentence,
  extractSharedUrlOrText,
  isLikelyUrl,
  splitParagraphs,
} from "./text";

describe("text utilities", () => {
  it("detects Korean, English, and Japanese accurately", () => {
    expect(detectLanguage("성인이 돼서도 독서로 언어 능력은 확실히 는다.")).toBe("ko");
    expect(detectLanguage("Reading builds vocabulary, while writing sharpens thought.")).toBe("en");
    expect(detectLanguage("読書によって語彙力や背景知識は確実に伸びていく。")).toBe("ja");
    expect(detectLanguage("吾輩は猫である。名前はまだ無い。")).toBe("ja");
  });

  it("splits paragraphs cleanly across blank lines and wrapped single newlines", () => {
    const doubleNewline = "첫 번째 문단입니다.\n줄바꿈이 섞여 있습니다.\n\n두 번째 문단입니다.";
    expect(splitParagraphs(doubleNewline)).toEqual([
      "첫 번째 문단입니다. 줄바꿈이 섞여 있습니다.",
      "두 번째 문단입니다.",
    ]);
  });

  it("derives concise fallback title and extracts context sentence", () => {
    const raw = "# 생각하는 힘에 대하여\n\n좋은 글을 읽는 것만으로는 부족하다.";
    expect(deriveTitleFromText(raw)).toBe("생각하는 힘에 대하여");

    const longJapaneseNews =
      "先月、岡山市の小学校の授業で江戸時代の鎖国政策などを取り上げた際、教諭が教科書に載っていた「踏み絵」の写真をコピーして児童に踏ませていたことがわかりました。";
    const derivedJa = deriveTitleFromText(longJapaneseNews);
    expect(derivedJa.length).toBeLessThanOrEqual(28);

    const para =
      "Passive reading feels comfortable. Active writing exposes gaps in understanding. That friction is where growth happens.";
    expect(extractContextSentence(para, "exposes gaps")).toBe(
      "Active writing exposes gaps in understanding.",
    );
  });

  it("identifies standalone URLs, parses Web Share Target payloads, and estimates reading time", () => {
    expect(isLikelyUrl("https://paulgraham.com/read.html")).toBe(true);
    expect(isLikelyUrl("https://example.com/a\n본문이 섞인 텍스트")).toBe(false);
    expect(isLikelyUrl("그냥 한국어 문장입니다.")).toBe(false);

    expect(
      extractSharedUrlOrText({
        text: "흥미로운 칼럼 공유 https://example.com/articles/42",
      }),
    ).toEqual({
      initialInput: "https://example.com/articles/42",
      initialTitle: "흥미로운 칼럼 공유",
    });

    expect(estimateReadingMinutes(["짧은 문단입니다."], "ko")).toBe(1);
    expect(
      estimateReadingMinutes([Array.from({ length: 620 }, () => "word").join(" ")], "en"),
    ).toBe(3);

    expect(CURATED_READINGS.length).toBeGreaterThanOrEqual(6);
    for (const item of CURATED_READINGS) {
      const meta = getCuratedReadingMeta(item);
      expect(meta.paragraphsCount).toBeGreaterThanOrEqual(2);
      expect(meta.minutes).toBeGreaterThanOrEqual(1);
      expect(item.referencePoints.centralThesis.length).toBeGreaterThan(10);
      expect(item.referencePoints.keyPoints.length).toBeGreaterThanOrEqual(2);
      expect(item.referencePoints.modelSummary.length).toBeGreaterThan(20);
      if (item.language === "ja") {
        expect(item.japaneseStudy?.items.length).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("formats JLPT N1 study items into SRS cards and maps jsonb jaStudy safely", () => {
    const kanjiWordCard = formatJapaneseStudyCard({
      category: "word",
      surface: "立脚地",
      reading: "りっきゃくち",
      meaningKo: "입각지, 사상적 기반",
      nuanceKo: "판단의 근본 토대를 뜻하는 N1 한자어예요.",
      exampleJa: "自己本位という立脚地を築く。",
      exampleKo: "자기본위라는 입각지를 구축한다.",
    });
    expect(kanjiWordCard.cardType).toBe("word");
    expect(kanjiWordCard.frontText).toBe("立脚地");
    expect(kanjiWordCard.contextSentence).toBe("自己本位という立脚地を築く。");
    expect(kanjiWordCard.backText).toContain("[읽기: りっきゃくち]");
    expect(kanjiWordCard.backText).toContain("예문 해석: 자기본위라는 입각지를 구축한다.");

    const grammarCard = formatJapaneseStudyCard({
      category: "grammar",
      surface: "〜ば〜ほど",
      reading: "〜ば〜ほど",
      meaningKo: "~하면 할수록",
      nuanceKo: "비례·심화를 나타내는 구문이에요.",
      exampleJa: "読めば読むほど面白い。",
      exampleKo: "읽으면 읽을수록 재미있다.",
    });
    expect(grammarCard.cardType).toBe("expression");
    expect(grammarCard.backText).not.toContain("[읽기:");

    // Verify mapArticleRow handles jaStudy before referencePoints finishes pre-warming
    const jaOnlyArticle = mapArticleRow({
      id: "art-1",
      user_id: "user-1",
      title: "テスト",
      source_type: "paste",
      language: "ja",
      paragraphs: ["テスト段落"],
      tags: [],
      reference_points: {
        jaStudy: {
          items: [
            {
              category: "grammar",
              surface: "〜をもって",
              reading: "〜をもって",
              meaningKo: "~로써",
              nuanceKo: "격식 있는 수단 표현이에요.",
              exampleJa: "書面をもって通知する。",
              exampleKo: "서면으로써 통지한다.",
            },
          ],
        },
      },
      created_at: "2026-12-09T00:00:00Z",
      updated_at: "2026-12-09T00:00:00Z",
    });
    expect(jaOnlyArticle.referencePoints).toBeNull();
    expect(jaOnlyArticle.japaneseStudy?.items).toHaveLength(1);
    expect(jaOnlyArticle.japaneseStudy?.items[0].surface).toBe("〜をもって");
  });
});

describe("quote-anchored highlights", () => {
  it("survives post-OCR typo edits earlier in the same paragraph", () => {
    const original = "오타가 있는 앞문장입니다. 하지만 핵심 주장은 언제나 명확해야 합니다.";
    const target = "핵심 주장은 언제나 명확해야";
    const start = original.indexOf(target);
    const anchor = buildQuoteAnchor(original, start, start + target.length);

    const edited = "깨끗하게 고친 앞문장입니다. 하지만 핵심 주장은 언제나 명확해야 합니다.";
    const resolved = resolveQuoteRange(edited, anchor);
    expect(resolved).not.toBeNull();
    expect(edited.slice(resolved!.start, resolved!.end)).toBe(target);
  });

  it("disambiguates repeated words using prefix and suffix context", () => {
    const para = "좋은 질문은 좋은 답보다 먼저 오며, 결국 좋은 글을 만든다.";
    const lastIdx = para.lastIndexOf("좋은");
    const anchor = buildQuoteAnchor(para, lastIdx, lastIdx + 2);
    const resolved = resolveQuoteRange(para, anchor);
    expect(resolved).toEqual({ start: lastIdx, end: lastIdx + 2 });
  });

  it("segments overlapping highlights without duplicating text", () => {
    const para = "가나다라마바사아자차";
    const segments = segmentParagraphHighlights(para, [
      { id: "a", start: 1, end: 5, kind: "thought" },
      { id: "b", start: 3, end: 8, kind: "counter" },
    ]);
    expect(segments.map((s) => s.text).join("")).toBe(para);
    expect(segments).toEqual([
      { text: "가", highlight: null },
      { text: "나다라마", highlight: { id: "a", kind: "thought" } },
      { text: "바사아", highlight: { id: "b", kind: "counter" } },
      { text: "자차", highlight: null },
    ]);
  });
});

describe("SRS scheduler", () => {
  const now = new Date("2026-12-07T10:00:00.000Z");

  it("schedules new card progressions and lapses deterministically", () => {
    const fresh = { intervalDays: 0, easeFactor: 2.5, reps: 0, lapses: 0 };

    const good1 = scheduleCardReview(fresh, "good", now);
    expect(good1.intervalDays).toBe(1);
    expect(good1.reps).toBe(1);

    const good2 = scheduleCardReview(good1, "good", now);
    expect(good2.intervalDays).toBe(3);
    expect(good2.reps).toBe(2);

    const good3 = scheduleCardReview(good2, "good", now);
    expect(good3.intervalDays).toBe(7.5);
    expect(good3.reps).toBe(3);

    const lapsed = scheduleCardReview(good3, "again", now);
    expect(lapsed.reps).toBe(0);
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.easeFactor).toBe(2.3);

    const previews = previewIntervalsKo(fresh, now);
    expect(previews).toEqual({
      again: "10분",
      hard: "1시간",
      good: "1일",
      easy: "4일",
    });
  });
});

describe("rubric & streak stats", () => {
  it("computes dual-axis comprehension and expression scores", () => {
    expect(
      computeAxisScores({
        coreCoverage: 4,
        accuracy: 5,
        conciseness: 3,
        grammar: 4,
        naturalness: 5,
      }),
    ).toEqual({
      comprehensionScore: 80,
      expressionScore: 90,
    });
  });

  it("computes consecutive daily streaks and separates thesis vs summary trends", () => {
    const streak = computeStudyStreak(
      ["2026-12-01", "2026-12-05", "2026-12-06", "2026-12-07"],
      "2026-12-07",
    );
    expect(streak).toEqual({
      currentStreak: 3,
      longestStreak: 3,
      completedToday: true,
      totalActiveDays: 4,
    });

    const samples = [
      { outputType: "thesis" as const, comprehensionScore: 70, expressionScore: 75, createdAt: "2026-12-05T01:00:00Z" },
      { outputType: "thesis" as const, comprehensionScore: 90, expressionScore: 85, createdAt: "2026-12-07T01:00:00Z" },
      { outputType: "summary" as const, comprehensionScore: 60, expressionScore: 65, createdAt: "2026-12-06T01:00:00Z" },
    ];
    const thesisTrend = summarizeTrackTrend(samples, "thesis");
    expect(thesisTrend.count).toBe(2);
    expect(thesisTrend.avgComprehension).toBe(80);
    expect(thesisTrend.recentDeltaComprehension).toBe(20);

    const summaryTrend = summarizeTrackTrend(samples, "summary");
    expect(summaryTrend.count).toBe(1);
    expect(summaryTrend.avgComprehension).toBe(60);
  });
});

describe("self-timed reading speed", () => {
  it("counts words for English and non-whitespace characters for Korean/Japanese", () => {
    expect(countReadingUnits(["Reading builds   vocabulary.", "Writing sharpens."], "en")).toBe(5);
    expect(countReadingUnits(["읽고 적고", "내 것으로."], "ko")).toBe(9);
    expect(countReadingUnits(["吾輩は猫である。"], "ja")).toBe(8);
    expect(countReadingUnits([""], "ko")).toBe(0);
  });

  it("computes time-weighted speed with a non-overlapping early-vs-recent comparison", () => {
    expect(readingSpeedPerMinute(120, 1000)).toBe(500);
    expect(readingSpeedPerMinute(0, 1000)).toBe(0);

    const en = (seconds: number, units: number, day: number): ReadingSpeedSample => ({
      language: "en",
      seconds,
      units,
      recordedAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
    });
    const samples: ReadingSpeedSample[] = [
      en(300, 600, 3), // 120 wpm
      en(60, 100, 1), // 100 wpm (oldest, inserted out of order)
      en(60, 200, 5), // 200 wpm
      en(60, 300, 7), // 300 wpm (latest)
      { language: "ko", seconds: 60, units: 500, recordedAt: "2026-12-02T00:00:00.000Z" },
    ];

    const summary = summarizeReadingSpeed(samples, "en");
    expect(summary.count).toBe(4);
    expect(summary.series).toEqual([100, 120, 200, 300]);
    expect(summary.totalMinutes).toBe(8);
    expect(summary.avgPerMinute).toBe(150); // 1200 words / 8 min
    expect(summary.earlyPerMinute).toBe(117); // (100 + 600) / 6 min
    expect(summary.recentPerMinute).toBe(250); // (200 + 300) / 2 min
    expect(summary.changePercent).toBe(114);

    const single = summarizeReadingSpeed(samples, "ko");
    expect(single.count).toBe(1);
    expect(single.changePercent).toBeNull();
    expect(summarizeReadingSpeed(samples, "ja").avgPerMinute).toBeNull();
  });

  it("parses valid reading logs from reference_points and drops malformed ones", () => {
    const article = mapArticleRow({
      id: "a1",
      user_id: "u1",
      title: "t",
      source_type: "paste",
      language: "ko",
      paragraphs: ["본문"],
      reference_points: {
        readingLogs: [
          { seconds: 300, units: 1500, recordedAt: "2026-12-13T00:00:00.000Z" },
          { seconds: -1, units: 10, recordedAt: "x" },
          "garbage",
        ],
      },
      created_at: "2026-12-13T00:00:00.000Z",
      updated_at: "2026-12-13T00:00:00.000Z",
    });
    expect(article.readingLogs).toEqual([
      { seconds: 300, units: 1500, recordedAt: "2026-12-13T00:00:00.000Z" },
    ]);
    expect(article.referencePoints).toBeNull();
  });
});

describe("archive labels and dictionary links", () => {
  it("builds Naver dictionary search URLs, dropping grammar placeholders", () => {
    expect(naverJaDictSearchUrl("抵抗")).toBe(
      `https://ja.dict.naver.com/#/search?query=${encodeURIComponent("抵抗")}`,
    );
    expect(naverJaDictSearchUrl("〜ざるを得ない")).toBe(
      `https://ja.dict.naver.com/#/search?query=${encodeURIComponent("ざるを得ない")}`,
    );
    expect(naverJaDictSearchUrl("〜ば〜ほど")).toBe(
      `https://ja.dict.naver.com/#/search?query=${encodeURIComponent("ば ほど")}`,
    );
    expect(naverJaDictSearchUrl("〜")).toBeNull();
  });

  it("formats durations in Korean", () => {
    expect(formatDurationKo(39)).toBe("39초");
    expect(formatDurationKo(279)).toBe("4분 39초");
    expect(formatReadingLengthKo(["日本語の 文章。"], "ja")).toBe("7자");
    expect(formatReadingLengthKo(["one two  three"], "en")).toBe("3단어");
    expect(formatReadingLengthKo(["가".repeat(1234)], "ko")).toBe("1,234자");
    expect(formatDurationKo(300)).toBe("5분");
  });

  it("keeps label, reading logs, and rubric side by side in reference_points", () => {
    const article = mapArticleRow({
      id: "a1",
      user_id: "u1",
      title: "12日、東京・足立区の…",
      source_type: "paste",
      language: "ja",
      paragraphs: ["本文"],
      reference_points: {
        label: { topic: "시사·사회", headlineKo: "도쿄 아다치구 20대 여성 피살 사건" },
        readingLogs: [{ seconds: 279, units: 560, recordedAt: "2026-12-13T00:00:00.000Z" }],
      },
      created_at: "2026-12-13T00:00:00.000Z",
      updated_at: "2026-12-13T00:00:00.000Z",
    });
    expect(article.label).toEqual({ topic: "시사·사회", headlineKo: "도쿄 아다치구 20대 여성 피살 사건" });
    expect(article.readingLogs).toHaveLength(1);

    const invalid = mapArticleRow({
      id: "a2",
      user_id: "u1",
      title: "t",
      source_type: "paste",
      language: "ko",
      paragraphs: ["본문"],
      reference_points: { label: { topic: "없는 분류", headlineKo: "x" } },
      created_at: "2026-12-13T00:00:00.000Z",
      updated_at: "2026-12-13T00:00:00.000Z",
    });
    expect(invalid.label).toBeNull();
  });
});

describe("vocabulary card de-duplication", () => {
  const card = (frontText: string, backText: string, language = "ja") => ({
    language,
    frontText,
    backText,
  });

  it("matches identical fronts and kana/kanji variants but not kanji homophones", () => {
    const deck = [
      card("〜ざるをえない", "하지 않을 수 없다"),
      card("機会", "[읽기: きかい] 기회"),
      card("Resilience", "회복력", "en"),
    ];
    expect(findMatchingCard(deck, "〜ざるを得ない", "ざるをえない", "ja")?.frontText).toBe("〜ざるをえない");
    expect(findMatchingCard(deck, "ざるをえない", null, "ja")?.frontText).toBe("〜ざるをえない");
    expect(findMatchingCard(deck, "きかい", null, "ja")?.frontText).toBe("機会");
    expect(findMatchingCard(deck, "機械", "きかい", "ja")).toBeNull();
    expect(findMatchingCard(deck, " resilience ", null, "en")?.frontText).toBe("Resilience");
    expect(findMatchingCard(deck, "resilience", null, "ja")).toBeNull();
  });

  it("appends a new example once and detects existing examples", () => {
    const back = "[읽기: ざるをえない] 하지 않을 수 없다";
    const next = appendExampleToBack(back, "行かざるを得ない。", "가지 않을 수 없다.");
    expect(next).toContain("＋ 예문: 行かざるを得ない。");
    expect(next).toContain("해석: 가지 않을 수 없다.");
    expect(appendExampleToBack(next!, "行かざるを得ない。", "")).toBeNull();
    expect(appendExampleToBack(back, "あ".repeat(2000), "", 1500)).toBeNull();
    expect(cardHasExample({ backText: next!, contextSentence: "" }, "行かざるを得ない。")).toBe(true);
    expect(cardHasExample({ backText: back, contextSentence: "認めざるを得ない。" }, "認めざるを得ない。")).toBe(true);
    expect(cardHasExample({ backText: back, contextSentence: "" }, "認めざるを得ない。")).toBe(false);
  });
});

describe("safe server action wrapper", () => {
  it("turns a thrown stale-deployment failure into an ok:false result", async () => {
    const failing = safe(async () => {
      throw new Error("Failed to find Server Action");
    });
    const silenced = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(failing()).resolves.toEqual({ ok: false, error: STALE_ACTION_ERROR_KO });
    silenced.mockRestore();
    await expect(safe(async (n: number) => ({ ok: true as const, data: n * 2 }))(21)).resolves.toEqual({
      ok: true,
      data: 42,
    });
  });
});
