import { afterEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider } from "./gemini";
import { getAIProvider } from "./index";
import { MockProvider } from "./mock";
import {
  parseArticleLabels,
  parseGradingResult,
  parseGradingWithReference,
  parseJapaneseStudy,
  parseOcrExtraction,
} from "./output";
import { extractArticleFromHtml, validatePublicHttpUrl } from "@/lib/extract-url";

describe("AI output parsers & MockProvider", () => {
  it("parses grading JSON and computes deterministic axis scores", () => {
    const raw = JSON.stringify({
      rubricBreakdown: {
        coreCoverage: 5,
        accuracy: 4,
        conciseness: 3,
        grammar: 5,
        naturalness: 4,
      },
      strengthsKo: ["핵심 논지를 정확히 잡았어요."],
      missedPointsKo: ["세부 전제 하나가 빠졌어요."],
      rewrites: [
        {
          original: "Reading is good.",
          improved: "Deep reading steadily expands crystallized intelligence.",
          reasonKo: "주어를 구체화하면 논지가 선명해져요.",
        },
      ],
      coachingKo: "전체적으로 탄탄한 요약이에요.",
    });

    const parsed = parseGradingResult(raw);
    expect(parsed.comprehensionScore).toBe(80);
    expect(parsed.expressionScore).toBe(90);
    expect(parsed.rewrites).toHaveLength(1);
  });

  it("parses combined single-call reference + grading JSON", () => {
    const raw = JSON.stringify({
      referencePoints: {
        centralThesis: "능동적 쓰기가 독서를 사고력으로 바꾼다.",
        keyPoints: ["유창성 착각 극복", "내 언어로 재구성"],
        modelSummary: "눈으로만 읽지 않고 내 말로 적을 때 이해의 빈틈이 드러난다.",
      },
      rubricBreakdown: {
        coreCoverage: 5,
        accuracy: 5,
        conciseness: 4,
        grammar: 5,
        naturalness: 5,
      },
      strengthsKo: ["중심 주장을 정확히 짚었어요."],
      missedPointsKo: [],
      rewrites: [
        {
          original: "쓰기가 중요하다.",
          improved: "읽은 내용을 내 말로 적어 보아야 독서가 진짜 사고력이 된다.",
          reasonKo: "인과 관계를 분명히 드러냈어요.",
        },
      ],
      coachingKo: "핵심 논지를 아주 간결하게 정리해 주셨어요.",
    });

    const combined = parseGradingWithReference(raw);
    expect(combined.referencePoints.origin).toBe("ai");
    expect(combined.referencePoints.keyPoints).toHaveLength(2);
    expect(combined.grading.comprehensionScore).toBe(93);
    expect(combined.grading.expressionScore).toBe(100);
  });

  it("extracts OCR text and falls back to automatic language detection", () => {
    const parsed = parseOcrExtraction(
      JSON.stringify({
        title: "",
        text: "読書だけでは論理力は伸びにくい。自分の言葉で書くことが重要だ。",
      }),
    );
    expect(parsed.language).toBe("ja");
    expect(parsed.title).toContain("読書だけでは");
  });

  it("runs MockProvider end-to-end offline", async () => {
    const provider = getAIProvider({ NODE_ENV: "development", AI_PROVIDER: "mock" });
    expect(provider).toBeInstanceOf(MockProvider);

    const ref = await provider.extractReferencePoints({
      title: "읽기와 쓰기",
      language: "ko",
      paragraphs: ["읽기는 입력이고 쓰기는 출력이다."],
    });
    const grade = await provider.gradeOutput({
      articleTitle: "읽기와 쓰기",
      articleLanguage: "ko",
      paragraphs: ["읽기는 입력이고 쓰기는 출력이다."],
      referencePoints: ref,
      annotations: [],
      outputType: "thesis",
      outputLanguage: "en",
      content: "Reading is input while writing is active output.",
    });
    expect(grade.comprehensionScore).toBeGreaterThan(0);
    expect(grade.rewrites[0].improved).toContain("Reading");

    const jaStudy = await provider.analyzeJapaneseStudy({
      title: "読書術",
      paragraphs: ["優れた書き手の論理展開が自然であればあるほど錯覚しやすい。"],
    });
    expect(jaStudy.items.length).toBeGreaterThanOrEqual(3);
  });

  it("parses and deduplicates JLPT N1 study items", () => {
    const parsed = parseJapaneseStudy(
      JSON.stringify({
        items: [
          {
            category: "grammar",
            surface: "〜をもって",
            reading: "〜をもって",
            meaningKo: "~로써",
            nuanceKo: "수단·방식을 격식 있게 나타내요.",
            exampleJa: "本日をもって閉店いたします。",
            exampleKo: "오늘로써 폐점합니다.",
          },
          {
            category: "grammar",
            surface: "〜をもって",
            reading: "〜をもって",
            meaningKo: "중복 항목",
            nuanceKo: "중복 제거 확인용",
            exampleJa: "本日をもって閉店いたします。",
            exampleKo: "오늘로써 폐점합니다.",
          },
        ],
      }),
    );
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].category).toBe("grammar");
  });
});

describe("GeminiProvider resilience", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("falls back to secondary model when primary returns 503", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "overloaded" } }), { status: 503 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        meaningKo: "여백 메모",
                        nuanceKo: "책 귀퉁이에 남기는 짧은 주석을 뜻해요.",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const gemini = new GeminiProvider("fake-key", ["model-a", "model-b"]);
    const res = await gemini.explainVocabulary({
      term: "marginalia",
      contextSentence: "Readers left marginalia across the pages.",
      articleLanguage: "en",
    });

    expect(res.meaningKo).toBe("여백 메모");
    expect(gemini.name).toBe("gemini:model-b");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("executes gradeOutputWithReference in a single HTTP request", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      referencePoints: {
                        centralThesis: "습관의 자동화가 고차원적 사고를 해방한다.",
                        keyPoints: ["신경계의 자동화", "예외 없는 반복"],
                        modelSummary: "일상을 습관에 맡겨야 정신 에너지를 본질적 일에 쓸 수 있다.",
                      },
                      rubricBreakdown: {
                        coreCoverage: 5,
                        accuracy: 5,
                        conciseness: 5,
                        grammar: 5,
                        naturalness: 5,
                      },
                      strengthsKo: ["원문 핵심을 한국어로 명료하게 옮겼어요."],
                      missedPointsKo: [],
                      rewrites: [],
                      coachingKo: "번역투 없이 깔끔한 한 줄 요약이에요.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const gemini = new GeminiProvider("fake-key", ["model-fast"]);
    const res = await gemini.gradeOutputWithReference({
      articleTitle: "Habit",
      articleLanguage: "en",
      paragraphs: ["Make our nervous system our ally instead of our enemy."],
      annotations: [],
      outputType: "thesis",
      outputLanguage: "ko",
      content: "일상을 습관으로 자동화해야 중요한 사고에 집중할 수 있다.",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.referencePoints.centralThesis).toContain("습관");
    expect(res.grading.comprehensionScore).toBe(100);
  });
});

describe("URL extractor & SSRF guard", () => {
  it("blocks localhost and private network URLs", () => {
    expect(() => validatePublicHttpUrl("http://localhost:3000/secret")).toThrow();
    expect(() => validatePublicHttpUrl("http://192.168.0.1/admin")).toThrow();
    expect(validatePublicHttpUrl("https://example.com/essay").hostname).toBe("example.com");
  });

  it("extracts article paragraphs and metadata while ignoring nav/script noise", () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Why Writing Sharpens Reading" />
        </head>
        <body>
          <nav><p>Menu item that should be ignored completely by the extractor.</p></nav>
          <article>
            <p>Passive reading creates an illusion of competence unless tested by active recall.</p>
            <p>Summarizing an argument in a second language separates comprehension from fluency.</p>
          </article>
        </body>
      </html>
    `;
    const extracted = extractArticleFromHtml(html, "https://essays.example.com/post-1");
    expect(extracted.title).toBe("Why Writing Sharpens Reading");
    expect(extracted.sourceLabel).toBe("essays.example.com");
    expect(extracted.language).toBe("en");
    expect(extracted.paragraphs).toHaveLength(2);
  });
});

describe("article label parsing", () => {
  it("keeps only known ids with a valid topic and trims headlines", () => {
    const raw = JSON.stringify({
      labels: [
        { id: "a1", topic: "경제", headlineKo: "  불완전 계약과 기본 규칙  " },
        { id: "zz", topic: "경제", headlineKo: "모르는 글" },
        { id: "a2", topic: "연예", headlineKo: "잘못된 분류" },
      ],
    });
    expect(parseArticleLabels(raw, new Set(["a1", "a2"]))).toEqual([
      { id: "a1", topic: "경제", headlineKo: "불완전 계약과 기본 규칙" },
    ]);
  });
});
