import "server-only";
import {
  articleLabelsJsonSchema,
  gradingResultJsonSchema,
  gradingWithReferenceJsonSchema,
  japaneseStudyJsonSchema,
  ocrExtractionJsonSchema,
  parseArticleLabels,
  parseGradingResult,
  parseGradingWithReference,
  parseJapaneseStudy,
  parseOcrExtraction,
  parseReferencePoints,
  parseVocabExplanation,
  referencePointsJsonSchema,
  vocabExplanationJsonSchema,
} from "./output";
import {
  analyzeJapaneseStudyPrompt,
  explainVocabPrompt,
  extractReferencePrompt,
  gradeOutputPrompt,
  gradeWithReferencePrompt,
  labelArticlesPrompt,
  ocrPrompt,
} from "./prompts";
import {
  AIError,
  type AIImage,
  type AnalyzeJapaneseStudyInput,
  type ExplainVocabInput,
  type ExtractOcrInput,
  type ExtractReferenceInput,
  type LabelArticleInput,
  type GradeOutputInput,
  type GradeWithReferenceInput,
  type MarginAIProvider,
} from "./provider";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const TIMEOUT_MS = 12_000;
const RETRY_SAME_MODEL = new Set([429]);
const RETRY_DELAY_MS = 600;
const FALL_THROUGH = new Set([0, 404, 429, 500, 503, 504]);

interface GeminiUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  totalTokenCount?: number;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: GeminiUsageMetadata;
  error?: { message?: string; status?: string };
}

export class GeminiProvider implements MarginAIProvider {
  private lastModel: string | undefined;

  constructor(
    private readonly apiKey: string,
    private readonly models: readonly string[],
  ) {
    if (models.length === 0) throw new AIError("config", "No Gemini model configured");
  }

  get name(): string {
    return `gemini:${this.lastModel ?? this.models[0]}`;
  }

  async extractOcrText({ image, hint }: ExtractOcrInput) {
    const { system, user } = ocrPrompt(hint);
    const text = await this.generate(system, user, image, ocrExtractionJsonSchema);
    return parseOcrExtraction(text);
  }

  async extractReferencePoints(input: ExtractReferenceInput) {
    if (input.paragraphs.length === 0) {
      throw new AIError("invalid_input", "원문이 비어 있어요.");
    }
    const { system, user } = extractReferencePrompt(input);
    const text = await this.generate(system, user, undefined, referencePointsJsonSchema);
    return parseReferencePoints(text);
  }

  async gradeOutput(input: GradeOutputInput) {
    if (!input.content.trim()) {
      throw new AIError("invalid_input", "요약 내용을 입력해 주세요.");
    }
    const { system, user } = gradeOutputPrompt(input);
    const text = await this.generate(system, user, undefined, gradingResultJsonSchema);
    return parseGradingResult(text);
  }

  async gradeOutputWithReference(input: GradeWithReferenceInput) {
    if (!input.content.trim()) {
      throw new AIError("invalid_input", "요약 내용을 입력해 주세요.");
    }
    const { system, user } = gradeWithReferencePrompt(input);
    const text = await this.generate(system, user, undefined, gradingWithReferenceJsonSchema);
    return parseGradingWithReference(text);
  }

  async explainVocabulary(input: ExplainVocabInput) {
    if (!input.term.trim()) {
      throw new AIError("invalid_input", "단어나 표현을 입력해 주세요.");
    }
    const { system, user } = explainVocabPrompt(input);
    const text = await this.generate(system, user, undefined, vocabExplanationJsonSchema);
    return parseVocabExplanation(text);
  }

  async analyzeJapaneseStudy(input: AnalyzeJapaneseStudyInput) {
    if (input.paragraphs.length === 0) {
      throw new AIError("invalid_input", "분석할 일본어 본문이 비어 있어요.");
    }
    const { system, user } = analyzeJapaneseStudyPrompt(input);
    const text = await this.generate(system, user, undefined, japaneseStudyJsonSchema);
    return parseJapaneseStudy(text);
  }

  async labelArticles(inputs: readonly LabelArticleInput[]) {
    if (inputs.length === 0) return [];
    const { system, user } = labelArticlesPrompt(inputs);
    const text = await this.generate(system, user, undefined, articleLabelsJsonSchema);
    return parseArticleLabels(text, new Set(inputs.map((i) => i.id)));
  }

  private async generate(
    system: string,
    user: string,
    image: AIImage | undefined,
    jsonSchema: Record<string, unknown>,
  ): Promise<string> {
    const parts = image
      ? [{ inlineData: { mimeType: image.mimeType, data: image.base64 } }, { text: user }]
      : [{ text: user }];
    const payload = JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema,
      },
    });

    let last = { status: 0, message: "no attempt" };
    for (const model of this.models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await this.call(model, payload);
        if (r.ok) {
          this.lastModel = model;
          if (model !== this.models[0]) console.warn(`[gemini] fell back to ${model}`);
          if (r.body.usageMetadata) {
            const u = r.body.usageMetadata;
            console.info(
              `[gemini] usage model=${model} prompt=${u.promptTokenCount ?? 0} output=${u.candidatesTokenCount ?? 0} thinking=${u.thoughtsTokenCount ?? 0} total=${u.totalTokenCount ?? 0}`,
            );
          }
          return extractText(r.body);
        }
        last = r;
        if (!(attempt === 0 && RETRY_SAME_MODEL.has(r.status))) break;
        await new Promise((res) => setTimeout(res, RETRY_DELAY_MS));
      }
      if (!FALL_THROUGH.has(last.status)) break;
    }

    const code =
      last.status === 429
        ? "rate_limited"
        : last.status === 400 || last.status === 403
          ? "bad_request"
          : "upstream";
    throw new AIError(code, `Gemini ${last.status || "network"}: ${last.message}`);
  }

  private async call(
    model: string,
    payload: string,
  ): Promise<{ ok: true; body: GeminiResponse } | { ok: false; status: number; message: string }> {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
        body: payload,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "fetch failed";
      return { ok: false, status: 0, message: `${model}: ${message}` };
    }
    const body = (await res.json().catch(() => ({}))) as GeminiResponse;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: `${model}: ${body.error?.message ?? res.statusText}`,
      };
    }
    return { ok: true, body };
  }
}

function extractText(body: GeminiResponse): string {
  if (body.promptFeedback?.blockReason) {
    throw new AIError("upstream", `Gemini blocked the request (${body.promptFeedback.blockReason})`);
  }
  const candidate = body.candidates?.[0];
  const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) {
    throw new AIError(
      "invalid_output",
      `Gemini returned no content (finishReason: ${candidate?.finishReason ?? "unknown"})`,
    );
  }
  return text;
}
