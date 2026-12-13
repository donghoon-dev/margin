import type {
  AnnotationKind,
  ArticleLabel,
  GradingResult,
  JapaneseStudy,
  Language,
  OutputType,
  ReferencePoints,
} from "@/domain/schemas";

export type AIErrorCode =
  | "config"
  | "invalid_input"
  | "invalid_output"
  | "rate_limited"
  | "bad_request"
  | "upstream";

export class AIError extends Error {
  constructor(
    public readonly code: AIErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AIError";
  }
}

export function toKoreanAIErrorMessage(err: unknown): string {
  if (err instanceof AIError) {
    switch (err.code) {
      case "rate_limited":
        return "AI 요청이 잠시 몰렸어요. 몇 초 뒤 다시 시도해 주세요.";
      case "config":
        return "AI 키 설정을 확인해 주세요.";
      case "invalid_input":
        return err.message;
      case "invalid_output":
        return "AI 응답 형식이 고르지 않았어요. 다시 한 번 눌러 주세요.";
      default:
        return "AI 서버와 통신하지 못했어요. 잠시 후 다시 시도해 주세요.";
    }
  }
  return "처리 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
}

export interface AIImage {
  mimeType: string;
  base64: string;
}

export interface OcrExtraction {
  title: string;
  text: string;
  language: Language;
}

export interface ExtractOcrInput {
  image: AIImage;
  hint?: string;
}

export interface ExtractReferenceInput {
  title: string;
  language: Language;
  paragraphs: readonly string[];
}

export interface MarginNoteDigest {
  kind: AnnotationKind;
  quoteText: string;
  note: string;
}

export interface GradeOutputInput {
  articleTitle: string;
  articleLanguage: Language;
  paragraphs: readonly string[];
  referencePoints: ReferencePoints;
  annotations: readonly MarginNoteDigest[];
  outputType: OutputType;
  outputLanguage: Language;
  content: string;
}

export type GradeWithReferenceInput = Omit<GradeOutputInput, "referencePoints">;

export interface CombinedGradingOutput {
  referencePoints: ReferencePoints;
  grading: GradingResult;
}

export interface ExplainVocabInput {
  term: string;
  contextSentence: string;
  articleLanguage: Language;
}

export interface VocabExplanation {
  meaningKo: string;
  nuanceKo: string;
}

export interface AnalyzeJapaneseStudyInput {
  title: string;
  paragraphs: readonly string[];
}

export interface LabelArticleInput {
  id: string;
  title: string;
  language: Language;
  excerpt: string;
}

export interface LabeledArticle extends ArticleLabel {
  id: string;
}

export interface MarginAIProvider {
  readonly name: string;
  extractOcrText(input: ExtractOcrInput): Promise<OcrExtraction>;
  extractReferencePoints(input: ExtractReferenceInput): Promise<ReferencePoints>;
  gradeOutput(input: GradeOutputInput): Promise<GradingResult>;
  gradeOutputWithReference(input: GradeWithReferenceInput): Promise<CombinedGradingOutput>;
  explainVocabulary(input: ExplainVocabInput): Promise<VocabExplanation>;
  analyzeJapaneseStudy(input: AnalyzeJapaneseStudyInput): Promise<JapaneseStudy>;
  /** Classifies several articles in one call; unknown or invalid entries are dropped. */
  labelArticles(inputs: readonly LabelArticleInput[]): Promise<LabeledArticle[]>;
}
