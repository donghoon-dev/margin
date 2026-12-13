import {
  AnnotationKindSchema,
  ArticleLabelSchema,
  CardTypeSchema,
  JapaneseStudySchema,
  LanguageSchema,
  OutputTypeSchema,
  ReadingLogSchema,
  ReferencePointsSchema,
  RewriteSuggestionSchema,
  RubricBreakdownSchema,
  SourceTypeSchema,
  type Annotation,
  type Article,
  type FeedbackRecord,
  type OutputWithFeedback,
  type SrsCard,
} from "@/domain/schemas";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapArticleRow(row: Record<string, any>): Article {
  const rawParagraphs = Array.isArray(row.paragraphs) ? row.paragraphs : [];
  const paragraphs = rawParagraphs.filter((p): p is string => typeof p === "string");
  const rawRef =
    row.reference_points && typeof row.reference_points === "object" && !Array.isArray(row.reference_points)
      ? (row.reference_points as Record<string, unknown>)
      : null;
  const refParsed = rawRef ? ReferencePointsSchema.safeParse(rawRef) : null;
  const jaStudyParsed =
    rawRef && rawRef.jaStudy ? JapaneseStudySchema.safeParse(rawRef.jaStudy) : null;
  const labelParsed = rawRef?.label ? ArticleLabelSchema.safeParse(rawRef.label) : null;
  const readingLogs = Array.isArray(rawRef?.readingLogs)
    ? rawRef.readingLogs
        .map((l) => ReadingLogSchema.safeParse(l))
        .filter((l) => l.success)
        .map((l) => l.data)
    : [];

  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    sourceType: SourceTypeSchema.catch("paste").parse(row.source_type),
    sourceUrl: typeof row.source_url === "string" ? row.source_url : null,
    sourceLabel: typeof row.source_label === "string" ? row.source_label : null,
    language: LanguageSchema.catch("ko").parse(row.language),
    paragraphs,
    tags: Array.isArray(row.tags) ? row.tags.filter((t): t is string => typeof t === "string") : [],
    referencePoints: refParsed?.success ? refParsed.data : null,
    japaneseStudy: jaStudyParsed?.success ? jaStudyParsed.data : null,
    readingLogs,
    label: labelParsed?.success ? labelParsed.data : null,
    archivedAt: typeof row.archived_at === "string" ? row.archived_at : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapAnnotationRow(row: Record<string, any>): Annotation {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    articleId: String(row.article_id),
    paragraphIndex: Number(row.paragraph_index ?? 0),
    quoteText: String(row.quote_text ?? ""),
    prefixText: String(row.prefix_text ?? ""),
    suffixText: String(row.suffix_text ?? ""),
    kind: AnnotationKindSchema.catch("thought").parse(row.kind),
    note: String(row.note ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapFeedbackRow(row: Record<string, any>): FeedbackRecord {
  const rb = RubricBreakdownSchema.catch({
    coreCoverage: 3,
    accuracy: 3,
    conciseness: 3,
    grammar: 3,
    naturalness: 3,
  }).parse(row.rubric_breakdown);

  const rewrites = Array.isArray(row.rewrites)
    ? row.rewrites
        .map((r) => RewriteSuggestionSchema.safeParse(r))
        .filter((r) => r.success)
        .map((r) => r.data)
    : [];

  return {
    id: String(row.id),
    userId: String(row.user_id),
    outputId: String(row.output_id),
    comprehensionScore: Number(row.comprehension_score ?? 0),
    expressionScore: Number(row.expression_score ?? 0),
    rubricBreakdown: rb,
    strengthsKo: Array.isArray(row.strengths_ko)
      ? row.strengths_ko.filter((s): s is string => typeof s === "string")
      : [],
    missedPointsKo: Array.isArray(row.missed_points_ko)
      ? row.missed_points_ko.filter((s): s is string => typeof s === "string")
      : [],
    rewrites,
    coachingKo: String(row.coaching_ko ?? ""),
    modelVersion: String(row.model_version ?? "unknown"),
    createdAt: String(row.created_at),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapOutputWithFeedbackRow(row: Record<string, any>): OutputWithFeedback {
  const rawFb = Array.isArray(row.feedbacks)
    ? row.feedbacks[0]
    : row.feedbacks && typeof row.feedbacks === "object"
      ? row.feedbacks
      : null;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    articleId: String(row.article_id),
    outputType: OutputTypeSchema.catch("thesis").parse(row.output_type),
    outputLanguage: LanguageSchema.catch("ko").parse(row.output_language),
    content: String(row.content ?? ""),
    createdAt: String(row.created_at),
    feedback: rawFb ? mapFeedbackRow(rawFb) : null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapCardRow(row: Record<string, any>): SrsCard {
  const articleObj =
    row.articles && typeof row.articles === "object" && !Array.isArray(row.articles)
      ? (row.articles as { title?: string })
      : null;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    articleId: typeof row.article_id === "string" ? row.article_id : null,
    articleTitle: typeof articleObj?.title === "string" ? articleObj.title : null,
    cardType: CardTypeSchema.catch("word").parse(row.card_type),
    language: LanguageSchema.catch("ko").parse(row.language),
    frontText: String(row.front_text ?? ""),
    backText: String(row.back_text ?? ""),
    contextSentence: String(row.context_sentence ?? ""),
    dueAt: String(row.due_at),
    intervalDays: Number(row.interval_days ?? 0),
    easeFactor: Number(row.ease_factor ?? 2.5),
    reps: Number(row.reps ?? 0),
    lapses: Number(row.lapses ?? 0),
    lastReviewedAt: typeof row.last_reviewed_at === "string" ? row.last_reviewed_at : null,
    createdAt: String(row.created_at),
  };
}
