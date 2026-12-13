import { z } from "zod";
import {
  ARTICLE_TOPICS,
  ArticleLabelSchema,
  computeAxisScores,
  GradingResultSchema,
  JapaneseStudyCategorySchema,
  JapaneseStudySchema,
  LanguageSchema,
  ReferencePointsSchema,
  RewriteSuggestionSchema,
  RubricBreakdownSchema,
  type GradingResult,
  type JapaneseStudy,
  type ReferencePoints,
} from "@/domain/schemas";
import { deriveTitleFromText, detectLanguage } from "@/domain/text";
import {
  AIError,
  type CombinedGradingOutput,
  type OcrExtraction,
  type VocabExplanation,
} from "./provider";

export const ocrExtractionJsonSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    text: { type: "string" },
    language: { type: "string", enum: ["ko", "en", "ja"] },
  },
  required: ["title", "text", "language"],
};

export const referencePointsJsonSchema = {
  type: "object",
  properties: {
    centralThesis: { type: "string" },
    keyPoints: {
      type: "array",
      items: { type: "string" },
    },
    modelSummary: { type: "string" },
  },
  required: ["centralThesis", "keyPoints", "modelSummary"],
};

export const gradingResultJsonSchema = {
  type: "object",
  properties: {
    rubricBreakdown: {
      type: "object",
      properties: {
        coreCoverage: { type: "integer" },
        accuracy: { type: "integer" },
        conciseness: { type: "integer" },
        grammar: { type: "integer" },
        naturalness: { type: "integer" },
      },
      required: ["coreCoverage", "accuracy", "conciseness", "grammar", "naturalness"],
    },
    strengthsKo: { type: "array", items: { type: "string" } },
    missedPointsKo: { type: "array", items: { type: "string" } },
    rewrites: {
      type: "array",
      items: {
        type: "object",
        properties: {
          original: { type: "string" },
          improved: { type: "string" },
          reasonKo: { type: "string" },
        },
        required: ["original", "improved", "reasonKo"],
      },
    },
    coachingKo: { type: "string" },
  },
  required: ["rubricBreakdown", "strengthsKo", "missedPointsKo", "rewrites", "coachingKo"],
};

export const gradingWithReferenceJsonSchema = {
  type: "object",
  properties: {
    referencePoints: referencePointsJsonSchema,
    ...gradingResultJsonSchema.properties,
  },
  required: ["referencePoints", ...gradingResultJsonSchema.required],
};

export const vocabExplanationJsonSchema = {
  type: "object",
  properties: {
    meaningKo: { type: "string" },
    nuanceKo: { type: "string" },
  },
  required: ["meaningKo", "nuanceKo"],
};

export const japaneseStudyJsonSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          category: { type: "string", enum: ["grammar", "expression", "word"] },
          surface: { type: "string" },
          reading: { type: "string" },
          meaningKo: { type: "string" },
          nuanceKo: { type: "string" },
          exampleJa: { type: "string" },
          exampleKo: { type: "string" },
        },
        required: [
          "category",
          "surface",
          "reading",
          "meaningKo",
          "nuanceKo",
          "exampleJa",
          "exampleKo",
        ],
      },
    },
  },
  required: ["items"],
};

function parseRawJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new AIError("invalid_output", "Failed to parse JSON from model output");
  }
}

function clampRubricScore(n: unknown): number {
  const num = typeof n === "number" ? Math.round(n) : Number(n);
  if (!Number.isFinite(num)) return 3;
  return Math.max(1, Math.min(5, num));
}

export function parseOcrExtraction(raw: string): OcrExtraction {
  const json = parseRawJson(raw);
  const schema = z.object({
    title: z.string().optional(),
    text: z.string().min(1),
    language: LanguageSchema.optional(),
  });
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new AIError("invalid_output", "OCR output failed validation");
  }
  const text = parsed.data.text.trim();
  if (!text) {
    throw new AIError("invalid_output", "이미지에서 읽을 수 있는 글자를 찾지 못했어요.");
  }
  const language = parsed.data.language ?? detectLanguage(text);
  const title = parsed.data.title?.trim() || deriveTitleFromText(text);
  return {
    title: title.slice(0, 120),
    text,
    language,
  };
}

function parseReferencePointsObject(json: unknown): ReferencePoints {
  const schema = z.object({
    centralThesis: z.string().min(1),
    keyPoints: z.array(z.string().min(1)).min(1),
    modelSummary: z.string().min(1),
  });
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new AIError("invalid_output", "Reference points failed schema validation");
  }
  const normalized = {
    centralThesis: parsed.data.centralThesis.trim().slice(0, 600),
    keyPoints: parsed.data.keyPoints
      .map((p) => p.trim().slice(0, 400))
      .filter(Boolean)
      .slice(0, 6),
    modelSummary: parsed.data.modelSummary.trim().slice(0, 1500),
    origin: "ai" as const,
  };
  const checked = ReferencePointsSchema.safeParse(normalized);
  if (!checked.success) {
    throw new AIError("invalid_output", "Normalized reference points invalid");
  }
  return checked.data;
}

export function parseReferencePoints(raw: string): ReferencePoints {
  return parseReferencePointsObject(parseRawJson(raw));
}

function parseGradingResultObject(json: Record<string, unknown>): GradingResult {
  const rbRaw = (json.rubricBreakdown ?? {}) as Record<string, unknown>;
  const rubricBreakdown = RubricBreakdownSchema.parse({
    coreCoverage: clampRubricScore(rbRaw.coreCoverage),
    accuracy: clampRubricScore(rbRaw.accuracy),
    conciseness: clampRubricScore(rbRaw.conciseness),
    grammar: clampRubricScore(rbRaw.grammar),
    naturalness: clampRubricScore(rbRaw.naturalness),
  });

  const { comprehensionScore, expressionScore } = computeAxisScores(rubricBreakdown);

  const strengthsKo = Array.isArray(json.strengthsKo)
    ? json.strengthsKo
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 300))
        .slice(0, 4)
    : [];

  const missedPointsKo = Array.isArray(json.missedPointsKo)
    ? json.missedPointsKo
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 300))
        .slice(0, 5)
    : [];

  const rewrites = Array.isArray(json.rewrites)
    ? json.rewrites
        .map((r) => {
          if (!r || typeof r !== "object") return null;
          const obj = r as Record<string, unknown>;
          const candidate = {
            original: typeof obj.original === "string" ? obj.original.trim().slice(0, 600) : "",
            improved: typeof obj.improved === "string" ? obj.improved.trim().slice(0, 600) : "",
            reasonKo: typeof obj.reasonKo === "string" ? obj.reasonKo.trim().slice(0, 400) : "",
          };
          const ok = RewriteSuggestionSchema.safeParse(candidate);
          return ok.success ? ok.data : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 4)
    : [];

  const coachingKo =
    typeof json.coachingKo === "string" && json.coachingKo.trim()
      ? json.coachingKo.trim().slice(0, 1000)
      : "핵심 주장을 잘 짚어 주셨어요. 누락된 포인트를 확인해 한 번 더 다듬어 보세요.";

  return GradingResultSchema.parse({
    comprehensionScore,
    expressionScore,
    rubricBreakdown,
    strengthsKo,
    missedPointsKo,
    rewrites,
    coachingKo,
  });
}

export function parseGradingResult(raw: string): GradingResult {
  const json = parseRawJson(raw) as Record<string, unknown>;
  if (!json || typeof json !== "object") {
    throw new AIError("invalid_output", "Grading output is not an object");
  }
  return parseGradingResultObject(json);
}

export function parseGradingWithReference(raw: string): CombinedGradingOutput {
  const json = parseRawJson(raw) as Record<string, unknown>;
  if (!json || typeof json !== "object") {
    throw new AIError("invalid_output", "Combined grading output is not an object");
  }
  return {
    referencePoints: parseReferencePointsObject(json.referencePoints),
    grading: parseGradingResultObject(json),
  };
}

export function parseVocabExplanation(raw: string): VocabExplanation {
  const json = parseRawJson(raw);
  const schema = z.object({
    meaningKo: z.string().min(1),
    nuanceKo: z.string().min(1),
  });
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new AIError("invalid_output", "Vocabulary explanation failed validation");
  }
  return {
    meaningKo: parsed.data.meaningKo.trim().slice(0, 240),
    nuanceKo: parsed.data.nuanceKo.trim().slice(0, 320),
  };
}

export function parseJapaneseStudy(raw: string): JapaneseStudy {
  const json = parseRawJson(raw) as Record<string, unknown>;
  if (!json || typeof json !== "object" || !Array.isArray(json.items)) {
    throw new AIError("invalid_output", "Japanese study output is invalid");
  }

  const seen = new Set<string>();
  const items = json.items
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const surface = typeof obj.surface === "string" ? obj.surface.trim().slice(0, 120) : "";
      const meaningKo =
        typeof obj.meaningKo === "string" ? obj.meaningKo.trim().slice(0, 200) : "";
      const nuanceKo =
        typeof obj.nuanceKo === "string" ? obj.nuanceKo.trim().slice(0, 320) : "";
      const exampleJa =
        typeof obj.exampleJa === "string" ? obj.exampleJa.trim().slice(0, 400) : "";
      const exampleKo =
        typeof obj.exampleKo === "string" ? obj.exampleKo.trim().slice(0, 400) : "";
      if (!surface || !meaningKo || !exampleJa || seen.has(surface)) return null;
      seen.add(surface);

      return {
        category: JapaneseStudyCategorySchema.catch("word").parse(obj.category),
        surface,
        reading: typeof obj.reading === "string" ? obj.reading.trim().slice(0, 120) : "",
        meaningKo,
        nuanceKo: nuanceKo || "상급 독해 지문에서 자주 쓰이는 핵심 표현이에요.",
        exampleJa,
        exampleKo: exampleKo || meaningKo,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 12);

  const checked = JapaneseStudySchema.safeParse({ items });
  if (!checked.success) {
    throw new AIError("invalid_output", "Japanese study items failed validation");
  }
  return checked.data;
}

export const articleLabelsJsonSchema = {
  type: "object",
  properties: {
    labels: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          topic: { type: "string", enum: [...ARTICLE_TOPICS] },
          headlineKo: { type: "string" },
        },
        required: ["id", "topic", "headlineKo"],
      },
    },
  },
  required: ["labels"],
};

export function parseArticleLabels(
  raw: string,
  knownIds: ReadonlySet<string>,
): { id: string; topic: (typeof ARTICLE_TOPICS)[number]; headlineKo: string }[] {
  const json = parseRawJson(raw) as Record<string, unknown> | null;
  if (!json || typeof json !== "object" || !Array.isArray(json.labels)) {
    throw new AIError("invalid_output", "Article label output is invalid");
  }
  const out: { id: string; topic: (typeof ARTICLE_TOPICS)[number]; headlineKo: string }[] = [];
  for (const entry of json.labels) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    if (!knownIds.has(id)) continue;
    const checked = ArticleLabelSchema.safeParse({
      topic: obj.topic,
      headlineKo: typeof obj.headlineKo === "string" ? obj.headlineKo.trim().slice(0, 60) : "",
    });
    if (checked.success) out.push({ id, ...checked.data });
  }
  return out;
}
