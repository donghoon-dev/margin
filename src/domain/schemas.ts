import { z } from "zod";

export const LanguageSchema = z.enum(["ko", "en", "ja"]);
export type Language = z.infer<typeof LanguageSchema>;

export const LANGUAGE_LABELS_KO: Record<Language, string> = {
  ko: "한국어",
  en: "영어",
  ja: "일본어",
};

export const LANGUAGE_SHORT: Record<Language, string> = {
  ko: "KO",
  en: "EN",
  ja: "JA",
};

export const SourceTypeSchema = z.enum(["url", "paste", "ocr", "exam"]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const SOURCE_TYPE_LABELS_KO: Record<SourceType, string> = {
  url: "웹 링크",
  paste: "직접 입력",
  ocr: "사진 OCR",
  exam: "기출 지문",
};

export const AnnotationKindSchema = z.enum(["thought", "question", "counter"]);
export type AnnotationKind = z.infer<typeof AnnotationKindSchema>;

export const ANNOTATION_KIND_LABELS_KO: Record<AnnotationKind, string> = {
  thought: "생각",
  question: "의문",
  counter: "반론",
};

export const OutputTypeSchema = z.enum(["thesis", "summary"]);
export type OutputType = z.infer<typeof OutputTypeSchema>;

export const OUTPUT_TYPE_LABELS_KO: Record<OutputType, string> = {
  thesis: "한 줄 핵심",
  summary: "전체 요약",
};

export const CardTypeSchema = z.enum(["word", "expression", "concept"]);
export type CardType = z.infer<typeof CardTypeSchema>;

export const CARD_TYPE_LABELS_KO: Record<CardType, string> = {
  word: "단어",
  expression: "표현",
  concept: "개념",
};

export const ReferencePointsSchema = z.object({
  centralThesis: z.string().min(1).max(600),
  keyPoints: z.array(z.string().min(1).max(400)).min(1).max(6),
  modelSummary: z.string().min(1).max(1500),
  origin: z.enum(["ai", "exam"]).default("ai"),
});
export type ReferencePoints = z.infer<typeof ReferencePointsSchema>;

export const JapaneseStudyCategorySchema = z.enum(["grammar", "expression", "word"]);
export type JapaneseStudyCategory = z.infer<typeof JapaneseStudyCategorySchema>;

export const JAPANESE_STUDY_CATEGORY_LABELS_KO: Record<JapaneseStudyCategory, string> = {
  grammar: "문법",
  expression: "표현",
  word: "어휘",
};

export const JapaneseStudyItemSchema = z.object({
  category: JapaneseStudyCategorySchema,
  surface: z.string().min(1).max(120),
  reading: z.string().max(120).default(""),
  meaningKo: z.string().min(1).max(200),
  nuanceKo: z.string().min(1).max(320),
  exampleJa: z.string().min(1).max(400),
  exampleKo: z.string().min(1).max(400),
});
export type JapaneseStudyItem = z.infer<typeof JapaneseStudyItemSchema>;

export const JapaneseStudySchema = z.object({
  items: z.array(JapaneseStudyItemSchema).min(1).max(12),
});
export type JapaneseStudy = z.infer<typeof JapaneseStudySchema>;

export const ARTICLE_TOPICS = [
  "시사·사회",
  "정치",
  "경제",
  "국제",
  "과학·기술",
  "환경",
  "문화·예술",
  "인문·철학",
  "역사",
  "교육",
  "언어·글쓰기",
  "생활·건강",
  "스포츠",
  "기타",
] as const;
export const ArticleTopicSchema = z.enum(ARTICLE_TOPICS);
export type ArticleTopic = z.infer<typeof ArticleTopicSchema>;

/** AI-assigned archive label stored in `articles.reference_points.label` (ADR 0008). */
export const ArticleLabelSchema = z.object({
  topic: ArticleTopicSchema,
  headlineKo: z.string().min(1).max(60),
});
export type ArticleLabel = z.infer<typeof ArticleLabelSchema>;

/** One self-timed reading of an article, stored in `articles.reference_points.readingLogs` (ADR 0007). */
export const ReadingLogSchema = z.object({
  seconds: z.number().int().min(1).max(6 * 60 * 60),
  /** Words for `en`, non-whitespace characters for `ko`/`ja`, frozen at record time. */
  units: z.number().int().min(1),
  recordedAt: z.string().min(1),
});
export type ReadingLog = z.infer<typeof ReadingLogSchema>;

export const RubricScoreSchema = z.number().int().min(1).max(5);

export const RubricBreakdownSchema = z.object({
  coreCoverage: RubricScoreSchema,
  accuracy: RubricScoreSchema,
  conciseness: RubricScoreSchema,
  grammar: RubricScoreSchema,
  naturalness: RubricScoreSchema,
});
export type RubricBreakdown = z.infer<typeof RubricBreakdownSchema>;

export const RewriteSuggestionSchema = z.object({
  original: z.string().min(1).max(600),
  improved: z.string().min(1).max(600),
  reasonKo: z.string().min(1).max(400),
});
export type RewriteSuggestion = z.infer<typeof RewriteSuggestionSchema>;

export const GradingResultSchema = z.object({
  comprehensionScore: z.number().int().min(0).max(100),
  expressionScore: z.number().int().min(0).max(100),
  rubricBreakdown: RubricBreakdownSchema,
  strengthsKo: z.array(z.string().min(1).max(300)).max(4),
  missedPointsKo: z.array(z.string().min(1).max(300)).max(5),
  rewrites: z.array(RewriteSuggestionSchema).max(4),
  coachingKo: z.string().min(1).max(1000),
});
export type GradingResult = z.infer<typeof GradingResultSchema>;

export function computeAxisScores(b: RubricBreakdown): {
  comprehensionScore: number;
  expressionScore: number;
} {
  const compAvg = (b.coreCoverage + b.accuracy + b.conciseness) / 3;
  const exprAvg = (b.grammar + b.naturalness) / 2;
  return {
    comprehensionScore: Math.round((compAvg / 5) * 100),
    expressionScore: Math.round((exprAvg / 5) * 100),
  };
}

export interface Article {
  id: string;
  userId: string;
  title: string;
  sourceType: SourceType;
  sourceUrl: string | null;
  sourceLabel: string | null;
  language: Language;
  paragraphs: string[];
  tags: string[];
  referencePoints: ReferencePoints | null;
  japaneseStudy?: JapaneseStudy | null;
  readingLogs?: ReadingLog[];
  label?: ArticleLabel | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Annotation {
  id: string;
  userId: string;
  articleId: string;
  paragraphIndex: number;
  quoteText: string;
  prefixText: string;
  suffixText: string;
  kind: AnnotationKind;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackRecord {
  id: string;
  userId: string;
  outputId: string;
  comprehensionScore: number;
  expressionScore: number;
  rubricBreakdown: RubricBreakdown;
  strengthsKo: string[];
  missedPointsKo: string[];
  rewrites: RewriteSuggestion[];
  coachingKo: string;
  modelVersion: string;
  createdAt: string;
}

export interface OutputWithFeedback {
  id: string;
  userId: string;
  articleId: string;
  outputType: OutputType;
  outputLanguage: Language;
  content: string;
  createdAt: string;
  feedback: FeedbackRecord | null;
}

export interface SrsCard {
  id: string;
  userId: string;
  articleId: string | null;
  articleTitle?: string | null;
  cardType: CardType;
  language: Language;
  frontText: string;
  backText: string;
  contextSentence: string;
  dueAt: string;
  intervalDays: number;
  easeFactor: number;
  reps: number;
  lapses: number;
  lastReviewedAt: string | null;
  createdAt: string;
}
