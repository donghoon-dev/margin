"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getAIProvider, toKoreanAIErrorMessage } from "@/ai";
import { CURATED_READINGS } from "@/domain/curated-readings";
import {
  appendExampleToBack,
  findMatchingCard,
  formatJapaneseStudyCard,
} from "@/domain/japanese-study";
import {
  AnnotationKindSchema,
  CardTypeSchema,
  JapaneseStudyItemSchema,
  JapaneseStudySchema,
  LanguageSchema,
  OutputTypeSchema,
  ReferencePointsSchema,
  SourceTypeSchema,
  type Annotation,
  type AnnotationKind,
  type CardType,
  type JapaneseStudy,
  type JapaneseStudyItem,
  type Language,
  type OutputType,
  type OutputWithFeedback,
  type ReadingLog,
  type ReferencePoints,
  type SourceType,
  type SrsCard,
} from "@/domain/schemas";
import { scheduleCardReview, type SrsRating } from "@/domain/srs";
import { toSeoulDateString } from "@/domain/stats";
import {
  countReadingUnits,
  deriveTitleFromText,
  detectLanguage,
  isLikelyUrl,
  splitParagraphs,
} from "@/domain/text";
import { fetchAndExtractUrl, type ExtractedUrlArticle } from "@/lib/extract-url";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "./auth";
import {
  mapAnnotationRow,
  mapArticleRow,
  mapCardRow,
  mapFeedbackRow,
} from "./rows";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export async function extractUrlAction(rawUrl: string): Promise<ActionResult<ExtractedUrlArticle>> {
  await requireUser();
  try {
    const extracted = await fetchAndExtractUrl(rawUrl);
    return { ok: true, data: extracted };
  } catch (err) {
    const message = err instanceof Error ? err.message : "웹페이지를 가져오지 못했어요.";
    return { ok: false, error: message };
  }
}

export async function extractOcrAction(input: {
  mimeType: string;
  base64: string;
  hint?: string;
}): Promise<ActionResult<{ title: string; text: string; language: Language }>> {
  await requireUser();
  if (!input.base64 || input.base64.length > 1_600_000) {
    return { ok: false, error: "이미지 크기가 너무 크거나 비어 있어요." };
  }
  try {
    const ai = getAIProvider();
    const extracted = await ai.extractOcrText({
      image: { mimeType: input.mimeType || "image/jpeg", base64: input.base64 },
      hint: input.hint,
    });
    return { ok: true, data: extracted };
  } catch (err) {
    return { ok: false, error: toKoreanAIErrorMessage(err) };
  }
}

function toRawObject(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

export async function createArticleAction(input: {
  title?: string;
  sourceType: SourceType;
  sourceUrl?: string | null;
  sourceLabel?: string | null;
  language?: Language;
  rawText: string;
  tags?: string[];
  examCommentary?: string;
  referencePoints?: ReferencePoints | null;
  japaneseStudy?: JapaneseStudy | null;
}): Promise<ActionResult<{ articleId: string }>> {
  const user = await requireUser();
  const paragraphs = splitParagraphs(input.rawText);
  if (paragraphs.length === 0) {
    return { ok: false, error: "본문 내용을 입력해 주세요." };
  }

  const sourceType = SourceTypeSchema.catch("paste").parse(input.sourceType);
  const language = input.language
    ? LanguageSchema.catch("ko").parse(input.language)
    : detectLanguage(input.rawText);
  const title = (input.title?.trim() || deriveTitleFromText(input.rawText)).slice(0, 160);
  const tags = (input.tags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);

  let referencePoints: ReferencePoints | null = null;
  if (input.referencePoints) {
    const parsedRef = ReferencePointsSchema.safeParse(input.referencePoints);
    if (parsedRef.success) {
      referencePoints = parsedRef.data;
    }
  } else if (sourceType === "exam" && input.examCommentary?.trim()) {
    const lines = splitParagraphs(input.examCommentary.trim());
    referencePoints = {
      centralThesis: lines[0].slice(0, 600),
      keyPoints: lines.slice(0, 5).map((l) => l.slice(0, 400)),
      modelSummary: input.examCommentary.trim().slice(0, 1500),
      origin: "exam",
    };
  }

  let japaneseStudy: JapaneseStudy | null = null;
  if (input.japaneseStudy) {
    const parsedJa = JapaneseStudySchema.safeParse(input.japaneseStudy);
    if (parsedJa.success) {
      japaneseStudy = parsedJa.data;
    }
  }

  const initialReferenceJson =
    referencePoints || japaneseStudy
      ? {
          ...(referencePoints ?? {}),
          ...(japaneseStudy ? { jaStudy: japaneseStudy } : {}),
        }
      : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("articles")
    .insert({
      user_id: user.id,
      title,
      source_type: sourceType,
      source_url: input.sourceUrl?.trim() || null,
      source_label: input.sourceLabel?.trim() || null,
      language,
      paragraphs,
      tags,
      reference_points: initialReferenceJson,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createArticleAction]", error?.message);
    return { ok: false, error: "글을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  const articleId = String(data.id);

  // Pre-warm reference_points in the background while the user is reading so grading takes 1 fast LLM call.
  if (!referencePoints) {
    after(async () => {
      try {
        const ai = getAIProvider();
        const extractedRef = await ai.extractReferencePoints({
          title,
          language,
          paragraphs,
        });
        const { data: current } = await supabase
          .from("articles")
          .select("reference_points")
          .eq("id", articleId)
          .maybeSingle();
        const existingObj = toRawObject(current?.reference_points);
        if (!ReferencePointsSchema.safeParse(existingObj).success) {
          await supabase
            .from("articles")
            .update({
              reference_points: { ...existingObj, ...extractedRef },
              updated_at: new Date().toISOString(),
            })
            .eq("id", articleId);
        }
      } catch (err) {
        console.warn("[after:prewarmReferencePoints]", err instanceof Error ? err.message : err);
      }
      // Runs after the pre-warm write so the two read-modify-write merges never interleave.
      await labelNewArticle(supabase, articleId);
    });
  } else {
    after(() => labelNewArticle(supabase, articleId));
  }

  revalidatePath("/today");
  revalidatePath("/archive");
  return { ok: true, data: { articleId } };
}

export async function magicIngestAction(input: {
  rawInput: string;
  title?: string;
  language?: Language;
  sourceLabel?: string;
  tags?: string[];
  examCommentary?: string;
  sourceTypeHint?: SourceType;
}): Promise<ActionResult<{ articleId: string }>> {
  await requireUser();
  const trimmed = input.rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: "웹 링크나 읽을 글을 붙여넣어 주세요." };
  }

  if (isLikelyUrl(trimmed)) {
    try {
      const extracted = await fetchAndExtractUrl(trimmed);
      return createArticleAction({
        title: input.title?.trim() || extracted.title,
        sourceType: "url",
        sourceUrl: extracted.sourceUrl,
        sourceLabel: input.sourceLabel?.trim() || extracted.sourceLabel,
        language: input.language ?? extracted.language,
        rawText: extracted.paragraphs.join("\n\n"),
        tags: input.tags,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "웹페이지를 가져오지 못했어요.";
      return { ok: false, error: message };
    }
  }

  const hasExamCommentary = Boolean(input.examCommentary?.trim());
  return createArticleAction({
    title: input.title,
    sourceType: hasExamCommentary ? "exam" : (input.sourceTypeHint ?? "paste"),
    sourceLabel: input.sourceLabel,
    language: input.language,
    rawText: trimmed,
    tags: input.tags,
    examCommentary: input.examCommentary,
  });
}

export async function updateParagraphAction(input: {
  articleId: string;
  paragraphIndex: number;
  text: string;
}): Promise<ActionResult<{ paragraphs: string[] }>> {
  await requireUser();
  const clean = input.text.trim();
  if (!clean) {
    return { ok: false, error: "문단 내용은 비워 둘 수 없어요." };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("articles")
    .select("paragraphs")
    .eq("id", input.articleId)
    .single();

  if (fetchErr || !existing) {
    return { ok: false, error: "글을 찾지 못했어요." };
  }

  const paragraphs = Array.isArray(existing.paragraphs)
    ? existing.paragraphs.filter((p): p is string => typeof p === "string")
    : [];

  if (input.paragraphIndex < 0 || input.paragraphIndex >= paragraphs.length) {
    return { ok: false, error: "유효하지 않은 문단 번호예요." };
  }

  const updated = [...paragraphs];
  updated[input.paragraphIndex] = clean;

  const { error } = await supabase
    .from("articles")
    .update({ paragraphs: updated, updated_at: new Date().toISOString() })
    .eq("id", input.articleId);

  if (error) {
    return { ok: false, error: "문단 수정 내용을 저장하지 못했어요." };
  }

  revalidatePath(`/articles/${input.articleId}`);
  return { ok: true, data: { paragraphs: updated } };
}

export async function deleteArticleAction(articleId: string): Promise<ActionResult<null>> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("articles").delete().eq("id", articleId);
  if (error) {
    return { ok: false, error: "글을 삭제하지 못했어요." };
  }
  revalidatePath("/today");
  revalidatePath("/archive");
  return { ok: true, data: null };
}

export async function addAnnotationAction(input: {
  articleId: string;
  paragraphIndex: number;
  quoteText: string;
  prefixText: string;
  suffixText: string;
  kind: AnnotationKind;
  note: string;
}): Promise<ActionResult<Annotation>> {
  const user = await requireUser();
  const note = input.note.trim();
  if (!note) {
    return { ok: false, error: "여백에 남길 생각을 입력해 주세요." };
  }
  const kind = AnnotationKindSchema.catch("thought").parse(input.kind);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("annotations")
    .insert({
      user_id: user.id,
      article_id: input.articleId,
      paragraph_index: Math.max(0, Math.floor(input.paragraphIndex)),
      quote_text: input.quoteText.slice(0, 1000),
      prefix_text: input.prefixText.slice(0, 80),
      suffix_text: input.suffixText.slice(0, 80),
      kind,
      note: note.slice(0, 2000),
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[addAnnotationAction]", error?.message);
    return { ok: false, error: "여백 메모를 저장하지 못했어요." };
  }

  revalidatePath(`/articles/${input.articleId}`);
  revalidatePath("/archive");
  return { ok: true, data: mapAnnotationRow(data) };
}

export async function deleteAnnotationAction(input: {
  annotationId: string;
  articleId: string;
}): Promise<ActionResult<null>> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("annotations").delete().eq("id", input.annotationId);
  if (error) {
    return { ok: false, error: "메모를 삭제하지 못했어요." };
  }
  revalidatePath(`/articles/${input.articleId}`);
  revalidatePath("/archive");
  return { ok: true, data: null };
}

export async function explainVocabAction(input: {
  term: string;
  contextSentence: string;
  articleLanguage: Language;
}): Promise<ActionResult<{ meaningKo: string; nuanceKo: string }>> {
  await requireUser();
  try {
    const ai = getAIProvider();
    const res = await ai.explainVocabulary(input);
    return { ok: true, data: res };
  } catch (err) {
    return { ok: false, error: toKoreanAIErrorMessage(err) };
  }
}

export async function createCardAction(input: {
  articleId: string | null;
  cardType: CardType;
  language: Language;
  frontText: string;
  backText: string;
  contextSentence?: string;
}): Promise<ActionResult<SrsCard>> {
  const user = await requireUser();
  const front = input.frontText.trim();
  const back = input.backText.trim();
  if (!front || !back) {
    return { ok: false, error: "앞면(단어/표현)과 뒷면(뜻/메모)을 모두 입력해 주세요." };
  }

  const cardType = CardTypeSchema.catch("word").parse(input.cardType);
  const language = LanguageSchema.catch("ko").parse(input.language);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cards")
    .insert({
      user_id: user.id,
      article_id: input.articleId,
      card_type: cardType,
      language,
      front_text: front.slice(0, 300),
      back_text: back.slice(0, 1500),
      context_sentence: (input.contextSentence ?? "").trim().slice(0, 600),
      due_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[createCardAction]", error?.message);
    return { ok: false, error: "복습 카드를 저장하지 못했어요." };
  }

  if (input.articleId) revalidatePath(`/articles/${input.articleId}`);
  revalidatePath("/review");
  revalidatePath("/today");
  return { ok: true, data: mapCardRow(data) };
}

export async function quickCreateVocabCardAction(input: {
  articleId: string;
  term: string;
  contextSentence: string;
  articleLanguage: Language;
}): Promise<ActionResult<{ card: SrsCard; meaningPreview: string; alreadyExisted: boolean }>> {
  await requireUser();
  const cleanTerm = input.term.trim();
  if (!cleanTerm) {
    return { ok: false, error: "저장할 단어나 표현을 선택해 주세요." };
  }
  if (cleanTerm.length > 140) {
    return { ok: false, error: "단어나 표현은 한 구절 이내로 짧게 선택해 주세요." };
  }

  // Skip the AI call entirely when the same word is already in the deck (any article).
  const supabase = await createClient();
  const { data: sameLangRows } = await supabase
    .from("cards")
    .select("*")
    .eq("language", input.articleLanguage)
    .limit(2000);
  const existing = findMatchingCard(
    (sameLangRows ?? []).map(mapCardRow),
    cleanTerm,
    null,
    input.articleLanguage,
  );
  if (existing) {
    return {
      ok: true,
      data: { card: existing, meaningPreview: "이미 단어장에 있어요", alreadyExisted: true },
    };
  }

  try {
    const ai = getAIProvider();
    const explained = await ai.explainVocabulary({
      term: cleanTerm,
      contextSentence: input.contextSentence,
      articleLanguage: input.articleLanguage,
    });
    const backText = `${explained.meaningKo}\n(${explained.nuanceKo})`;
    const cardType: CardType =
      cleanTerm.includes(" ") || cleanTerm.length > 16 ? "expression" : "word";

    const created = await createCardAction({
      articleId: input.articleId,
      cardType,
      language: input.articleLanguage,
      frontText: cleanTerm,
      backText,
      contextSentence: input.contextSentence,
    });

    if (!created.ok) {
      return created;
    }

    return {
      ok: true,
      data: {
        card: created.data,
        meaningPreview: explained.meaningKo,
        alreadyExisted: false,
      },
    };
  } catch (err) {
    return { ok: false, error: toKoreanAIErrorMessage(err) };
  }
}

/**
 * Adds this article's example sentence to an existing card (same word met in a new context).
 */
export async function appendExampleToCardAction(input: {
  cardId: string;
  exampleJa: string;
  exampleKo: string;
}): Promise<ActionResult<SrsCard>> {
  await requireUser();
  const supabase = await createClient();
  const { data: row, error: fetchErr } = await supabase
    .from("cards")
    .select("*")
    .eq("id", input.cardId)
    .single();
  if (fetchErr || !row) return { ok: false, error: "카드를 찾지 못했어요." };

  const card = mapCardRow(row);
  const nextBack = appendExampleToBack(
    card.backText,
    input.exampleJa.slice(0, 400),
    input.exampleKo.slice(0, 400),
  );
  if (nextBack === null) {
    return card.backText.includes(input.exampleJa.trim())
      ? { ok: true, data: card }
      : { ok: false, error: "카드 뒷면이 가득 차서 예문을 더 담을 수 없어요." };
  }

  const { data, error } = await supabase
    .from("cards")
    .update({ back_text: nextBack })
    .eq("id", card.id)
    .select("*")
    .single();
  if (error || !data) return { ok: false, error: "예문을 저장하지 못했어요." };

  revalidatePath("/review");
  return { ok: true, data: mapCardRow(data) };
}

export async function reviewCardAction(input: {
  cardId: string;
  rating: SrsRating;
}): Promise<ActionResult<SrsCard>> {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: row, error: fetchErr } = await supabase
    .from("cards")
    .select("*")
    .eq("id", input.cardId)
    .single();

  if (fetchErr || !row) {
    return { ok: false, error: "카드를 찾지 못했어요." };
  }

  const current = mapCardRow(row);
  const next = scheduleCardReview(current, input.rating, new Date());

  const [updateRes] = await Promise.all([
    supabase
      .from("cards")
      .update({
        interval_days: next.intervalDays,
        ease_factor: next.easeFactor,
        reps: next.reps,
        lapses: next.lapses,
        due_at: next.dueAt,
        last_reviewed_at: next.lastReviewedAt,
      })
      .eq("id", input.cardId)
      .select("*, articles(title)")
      .single(),
    supabase.from("sessions").insert({
      user_id: user.id,
      local_date: toSeoulDateString(),
      article_id: current.articleId,
      activity_kind: "srs_review",
      completed_steps: ["review"],
    }),
  ]);

  if (updateRes.error || !updateRes.data) {
    return { ok: false, error: "복습 결과를 저장하지 못했어요." };
  }

  revalidatePath("/review");
  revalidatePath("/today");
  return { ok: true, data: mapCardRow(updateRes.data) };
}

export async function deleteCardAction(cardId: string): Promise<ActionResult<null>> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("cards").delete().eq("id", cardId);
  if (error) {
    return { ok: false, error: "카드를 삭제하지 못했어요." };
  }
  revalidatePath("/review");
  revalidatePath("/today");
  return { ok: true, data: null };
}

export async function submitOutputAndGradeAction(input: {
  articleId: string;
  outputType: OutputType;
  outputLanguage?: Language;
  content: string;
}): Promise<
  ActionResult<{
    output: OutputWithFeedback;
    referencePoints: ReferencePoints;
  }>
> {
  const user = await requireUser();
  const content = input.content.trim();
  if (content.length < 5) {
    return { ok: false, error: "최소 한 문장 이상 요약이나 핵심 주장을 작성해 주세요." };
  }

  const outputType = OutputTypeSchema.catch("thesis").parse(input.outputType);
  const outputLanguage = LanguageSchema.catch("ko").parse(input.outputLanguage ?? "ko");

  const supabase = await createClient();
  const [articleRes, annotationsRes] = await Promise.all([
    supabase.from("articles").select("*").eq("id", input.articleId).single(),
    supabase
      .from("annotations")
      .select("*")
      .eq("article_id", input.articleId)
      .order("paragraph_index", { ascending: true }),
  ]);

  if (articleRes.error || !articleRes.data) {
    return { ok: false, error: "원문 글을 찾지 못했어요." };
  }

  const article = mapArticleRow(articleRes.data);
  const annotations = (annotationsRes.data ?? []).map(mapAnnotationRow);
  const annotationDigest = annotations.map((a) => ({
    kind: a.kind,
    quoteText: a.quoteText,
    note: a.note,
  }));

  try {
    const ai = getAIProvider();

    // Always execute at most ONE Gemini round-trip on the critical path:
    // - If reference_points was pre-populated or pre-warmed via after(), call gradeOutput directly.
    // - Otherwise extract reference_points + grade in a single combined LLM request and cache it.
    let referencePoints = article.referencePoints;
    let shouldPersistReference = false;
    let graded;

    if (referencePoints) {
      graded = await ai.gradeOutput({
        articleTitle: article.title,
        articleLanguage: article.language,
        paragraphs: article.paragraphs,
        referencePoints,
        annotations: annotationDigest,
        outputType,
        outputLanguage,
        content,
      });
    } else {
      const combined = await ai.gradeOutputWithReference({
        articleTitle: article.title,
        articleLanguage: article.language,
        paragraphs: article.paragraphs,
        annotations: annotationDigest,
        outputType,
        outputLanguage,
        content,
      });
      referencePoints = combined.referencePoints;
      graded = combined.grading;
      shouldPersistReference = true;
    }

    const [outRes] = await Promise.all([
      supabase
        .from("outputs")
        .insert({
          user_id: user.id,
          article_id: article.id,
          output_type: outputType,
          output_language: outputLanguage,
          content: content.slice(0, 6000),
        })
        .select("*")
        .single(),
      shouldPersistReference
        ? supabase
            .from("articles")
            .update({
              reference_points: {
                ...toRawObject(articleRes.data.reference_points),
                ...referencePoints,
              },
              updated_at: new Date().toISOString(),
            })
            .eq("id", article.id)
        : Promise.resolve(null),
    ]);

    if (outRes.error || !outRes.data) {
      return { ok: false, error: "작성한 답안을 저장하지 못했어요." };
    }
    const outRow = outRes.data;

    const [fbRes] = await Promise.all([
      supabase
        .from("feedbacks")
        .insert({
          user_id: user.id,
          output_id: outRow.id,
          comprehension_score: graded.comprehensionScore,
          expression_score: graded.expressionScore,
          rubric_breakdown: graded.rubricBreakdown,
          strengths_ko: graded.strengthsKo,
          missed_points_ko: graded.missedPointsKo,
          rewrites: graded.rewrites,
          coaching_ko: graded.coachingKo,
          model_version: ai.name,
        })
        .select("*")
        .single(),
      supabase.from("sessions").insert({
        user_id: user.id,
        local_date: toSeoulDateString(),
        article_id: article.id,
        activity_kind: "read_grade",
        completed_steps: ["read", outputType, "feedback"],
      }),
    ]);

    if (fbRes.error || !fbRes.data) {
      return { ok: false, error: "채점 피드백을 저장하지 못했어요." };
    }

    revalidatePath(`/articles/${article.id}`);
    revalidatePath("/today");
    revalidatePath("/archive");

    return {
      ok: true,
      data: {
        output: {
          id: String(outRow.id),
          userId: user.id,
          articleId: article.id,
          outputType,
          outputLanguage,
          content,
          createdAt: String(outRow.created_at),
          feedback: mapFeedbackRow(fbRes.data),
        },
        referencePoints,
      },
    };
  } catch (err) {
    console.error("[submitOutputAndGradeAction]", err);
    return { ok: false, error: toKoreanAIErrorMessage(err) };
  }
}

const LABEL_BATCH_SIZE = 12;
const LABEL_EXCERPT_CHARS = 400;

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Labels the given article rows with an AI topic + Korean headline in one call and merges the
 * result into `reference_points.label` (ADR 0008). Existing keys are always preserved.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function labelArticleRows(supabase: ServerSupabase, rows: Record<string, any>[]): Promise<number> {
  const articles = rows.map((row) => ({ row, article: mapArticleRow(row) }));
  if (articles.length === 0) return 0;

  const labels = await getAIProvider().labelArticles(
    articles.map(({ article }) => ({
      id: article.id,
      title: article.title,
      language: article.language,
      excerpt: article.paragraphs.join(" ").slice(0, LABEL_EXCERPT_CHARS),
    })),
  );

  let saved = 0;
  for (const { id, topic, headlineKo } of labels) {
    // Re-read right before writing so concurrent writers (timer, N1 analysis) are not overwritten.
    const { data: current } = await supabase
      .from("articles")
      .select("reference_points")
      .eq("id", id)
      .maybeSingle();
    if (!current) continue;
    const { error } = await supabase
      .from("articles")
      .update({
        reference_points: { ...toRawObject(current.reference_points), label: { topic, headlineKo } },
      })
      .eq("id", id);
    if (!error) saved += 1;
  }
  return saved;
}

/** Labels a just-created article for the archive (topic + Korean headline); never throws. */
async function labelNewArticle(supabase: ServerSupabase, articleId: string): Promise<void> {
  try {
    const { data: row } = await supabase.from("articles").select("*").eq("id", articleId).maybeSingle();
    if (row) await labelArticleRows(supabase, [row]);
  } catch (err) {
    console.warn("[after:labelArticle]", err instanceof Error ? err.message : err);
  }
}

/**
 * Backfills archive labels for up to one batch of unlabeled articles. Called from `/archive`.
 */
export async function labelUnlabeledArticlesAction(): Promise<ActionResult<{ labeled: number }>> {
  await requireUser();
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return { ok: false, error: "글 목록을 불러오지 못했어요." };

  const unlabeled = (rows ?? [])
    .filter((row) => !mapArticleRow(row).label)
    .slice(0, LABEL_BATCH_SIZE);
  if (unlabeled.length === 0) return { ok: true, data: { labeled: 0 } };

  try {
    const labeled = await labelArticleRows(supabase, unlabeled);
    if (labeled > 0) revalidatePath("/archive");
    return { ok: true, data: { labeled } };
  } catch (err) {
    console.error("[labelUnlabeledArticlesAction]", err);
    return { ok: false, error: toKoreanAIErrorMessage(err) };
  }
}

const MAX_READING_LOGS_PER_ARTICLE = 50;

/**
 * Records one self-timed reading of an article (ADR 0007). Units are counted server-side from the
 * current paragraphs and frozen into the log so later typo edits never rewrite past speeds.
 */
export async function recordReadingTimeAction(input: {
  articleId: string;
  seconds: number;
}): Promise<ActionResult<ReadingLog[]>> {
  await requireUser();
  const seconds = Math.round(Number(input.seconds));
  if (!Number.isFinite(seconds) || seconds < 5) {
    return { ok: false, error: "5초 이상 읽은 기록만 남길 수 있어요." };
  }
  if (seconds > 6 * 60 * 60) {
    return { ok: false, error: "6시간을 넘는 기록은 남길 수 없어요. 타이머를 다시 시작해 주세요." };
  }

  const supabase = await createClient();
  const { data: row, error: fetchErr } = await supabase
    .from("articles")
    .select("*")
    .eq("id", input.articleId)
    .single();

  if (fetchErr || !row) {
    return { ok: false, error: "원문 글을 찾지 못했어요." };
  }

  const article = mapArticleRow(row);
  const units = countReadingUnits(article.paragraphs, article.language);
  if (units <= 0) {
    return { ok: false, error: "본문이 비어 있어 기록할 수 없어요." };
  }

  const nextLogs: ReadingLog[] = [
    ...(article.readingLogs ?? []),
    { seconds, units, recordedAt: new Date().toISOString() },
  ].slice(-MAX_READING_LOGS_PER_ARTICLE);

  const { error: updateErr } = await supabase
    .from("articles")
    .update({
      reference_points: { ...toRawObject(row.reference_points), readingLogs: nextLogs },
      updated_at: new Date().toISOString(),
    })
    .eq("id", article.id);

  if (updateErr) {
    return { ok: false, error: "읽은 시간을 저장하지 못했어요." };
  }

  revalidatePath(`/articles/${article.id}`);
  revalidatePath("/archive");
  return { ok: true, data: nextLogs };
}

export async function analyzeJapaneseArticleAction(input: {
  articleId: string;
  force?: boolean;
}): Promise<ActionResult<JapaneseStudy>> {
  await requireUser();
  const supabase = await createClient();

  const { data: row, error: fetchErr } = await supabase
    .from("articles")
    .select("*")
    .eq("id", input.articleId)
    .single();

  if (fetchErr || !row) {
    return { ok: false, error: "원문 글을 찾지 못했어요." };
  }

  const article = mapArticleRow(row);
  if (article.language !== "ja") {
    return { ok: false, error: "일본어 글에서만 N1 문법·표현 분석을 사용할 수 있어요." };
  }

  if (!input.force && article.japaneseStudy) {
    return { ok: true, data: article.japaneseStudy };
  }

  const existingObj = toRawObject(row.reference_points);
  const curatedMatch = !input.force
    ? CURATED_READINGS.find((c) => c.language === "ja" && c.title === article.title && c.japaneseStudy)
    : undefined;

  try {
    const study = curatedMatch?.japaneseStudy
      ? curatedMatch.japaneseStudy
      : await getAIProvider().analyzeJapaneseStudy({
          title: article.title,
          paragraphs: article.paragraphs,
        });

    await supabase
      .from("articles")
      .update({
        reference_points: {
          ...existingObj,
          jaStudy: study,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", article.id);

    revalidatePath(`/articles/${article.id}`);
    return { ok: true, data: study };
  } catch (err) {
    console.error("[analyzeJapaneseArticleAction]", err);
    return { ok: false, error: toKoreanAIErrorMessage(err) };
  }
}

export async function saveJapaneseStudyCardsAction(input: {
  articleId: string;
  items: JapaneseStudyItem[];
}): Promise<ActionResult<{ addedCards: SrsCard[]; skippedCount: number }>> {
  const user = await requireUser();
  const validItems = (input.items ?? [])
    .map((item) => JapaneseStudyItemSchema.safeParse(item))
    .filter((r) => r.success)
    .map((r) => r.data)
    .slice(0, 12);

  if (validItems.length === 0) {
    return { ok: false, error: "단어장에 추가할 항목이 없어요." };
  }

  const supabase = await createClient();
  const { data: existingRows } = await supabase
    .from("cards")
    .select("front_text, back_text")
    .eq("language", "ja");

  const known = (existingRows ?? []).map((r) => ({
    language: "ja",
    frontText: String(r.front_text ?? ""),
    backText: String(r.back_text ?? ""),
  }));

  const dueIso = new Date().toISOString();
  const toInsert = [];
  let skippedCount = 0;

  for (const item of validItems) {
    const draft = formatJapaneseStudyCard(item);
    if (!draft.frontText || findMatchingCard(known, draft.frontText, item.reading, "ja")) {
      skippedCount += 1;
      continue;
    }
    known.push({ language: "ja", frontText: draft.frontText, backText: draft.backText });
    toInsert.push({
      user_id: user.id,
      article_id: input.articleId,
      card_type: draft.cardType,
      language: draft.language,
      front_text: draft.frontText,
      back_text: draft.backText,
      context_sentence: draft.contextSentence,
      due_at: dueIso,
    });
  }

  if (toInsert.length === 0) {
    return { ok: true, data: { addedCards: [], skippedCount } };
  }

  const { data, error } = await supabase
    .from("cards")
    .insert(toInsert)
    .select("*");

  if (error || !data) {
    console.error("[saveJapaneseStudyCardsAction]", error?.message);
    return { ok: false, error: "단어장에 카드를 저장하지 못했어요." };
  }

  revalidatePath(`/articles/${input.articleId}`);
  revalidatePath("/review");
  revalidatePath("/today");
  return {
    ok: true,
    data: {
      addedCards: data.map(mapCardRow),
      skippedCount,
    },
  };
}
