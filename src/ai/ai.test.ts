import { afterEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider } from "./gemini";
import { getAIProvider } from "./index";
import { MockProvider } from "./mock";
import { parseGradingResult, parseOcrExtraction } from "./output";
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
        new Response(JSON.stringify({ error: { message: "still overloaded" } }), { status: 503 }),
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
    expect(fetchMock).toHaveBeenCalledTimes(3);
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
