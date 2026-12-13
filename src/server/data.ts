import "server-only";
import type {
  Annotation,
  Article,
  OutputWithFeedback,
  SrsCard,
} from "@/domain/schemas";
import {
  computeStudyStreak,
  summarizeReadingSpeed,
  summarizeTrackTrend,
  toSeoulDateString,
  type GradedSample,
  type ReadingSpeedSample,
  type ReadingSpeedSummary,
  type StreakSummary,
  type TrackTrendSummary,
} from "@/domain/stats";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "./auth";
import {
  mapAnnotationRow,
  mapArticleRow,
  mapCardRow,
  mapOutputWithFeedbackRow,
} from "./rows";

export interface ArticleSummaryItem extends Article {
  annotationCount: number;
  outputCount: number;
  latestComprehensionScore: number | null;
  latestExpressionScore: number | null;
}

export interface DashboardSnapshot {
  streak: StreakSummary;
  dueCardsCount: number;
  totalCardsCount: number;
  recentArticles: ArticleSummaryItem[];
  thesisTrend: TrackTrendSummary;
  summaryTrend: TrackTrendSummary;
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  await requireUser();
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [articlesRes, outputsRes, sessionsRes, dueCardsRes, totalCardsRes] = await Promise.all([
    supabase
      .from("articles")
      .select("*, annotations(count)")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("outputs")
      .select("*, feedbacks(*)")
      .order("created_at", { ascending: false })
      .limit(80),
    supabase
      .from("sessions")
      .select("local_date")
      .order("local_date", { ascending: false })
      .limit(180),
    supabase
      .from("cards")
      .select("id", { count: "exact", head: true })
      .lte("due_at", nowIso),
    supabase
      .from("cards")
      .select("id", { count: "exact", head: true }),
  ]);

  const outputs = (outputsRes.data ?? []).map(mapOutputWithFeedbackRow);
  const outputsByArticle = new Map<string, OutputWithFeedback[]>();
  const gradedSamples: GradedSample[] = [];

  for (const out of outputs) {
    const arr = outputsByArticle.get(out.articleId) ?? [];
    arr.push(out);
    outputsByArticle.set(out.articleId, arr);

    if (out.feedback) {
      gradedSamples.push({
        outputType: out.outputType,
        comprehensionScore: out.feedback.comprehensionScore,
        expressionScore: out.feedback.expressionScore,
        createdAt: out.createdAt,
      });
    }
  }

  const recentArticles: ArticleSummaryItem[] = (articlesRes.data ?? []).map((row) => {
    const base = mapArticleRow(row);
    const annArr = Array.isArray(row.annotations) ? row.annotations : [];
    const annotationCount = Number(annArr[0]?.count ?? 0);
    const artOutputs = outputsByArticle.get(base.id) ?? [];
    const latestWithFb = artOutputs.find((o) => o.feedback !== null);
    return {
      ...base,
      annotationCount,
      outputCount: artOutputs.length,
      latestComprehensionScore: latestWithFb?.feedback?.comprehensionScore ?? null,
      latestExpressionScore: latestWithFb?.feedback?.expressionScore ?? null,
    };
  });

  const sessionDates = (sessionsRes.data ?? []).map((r) => String(r.local_date));
  const streak = computeStudyStreak(sessionDates, toSeoulDateString());

  return {
    streak,
    dueCardsCount: dueCardsRes.count ?? 0,
    totalCardsCount: totalCardsRes.count ?? 0,
    recentArticles,
    thesisTrend: summarizeTrackTrend(gradedSamples, "thesis"),
    summaryTrend: summarizeTrackTrend(gradedSamples, "summary"),
  };
}

export interface ArticleDetailBundle {
  article: Article;
  annotations: Annotation[];
  outputs: OutputWithFeedback[];
  cards: SrsCard[];
  /** All cards in the article's language (Japanese only), for cross-article duplicate checks. */
  libraryCards: SrsCard[];
}

export async function getArticleDetail(articleId: string): Promise<ArticleDetailBundle | null> {
  await requireUser();
  const supabase = await createClient();

  const [articleRes, annotationsRes, outputsRes, cardsRes] = await Promise.all([
    supabase.from("articles").select("*").eq("id", articleId).maybeSingle(),
    supabase
      .from("annotations")
      .select("*")
      .eq("article_id", articleId)
      .order("paragraph_index", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("outputs")
      .select("*, feedbacks(*)")
      .eq("article_id", articleId)
      .order("created_at", { ascending: false }),
    supabase
      .from("cards")
      .select("*")
      .eq("article_id", articleId)
      .order("created_at", { ascending: false }),
  ]);

  if (!articleRes.data) return null;
  const article = mapArticleRow(articleRes.data);

  let libraryCards: SrsCard[] = [];
  if (article.language === "ja") {
    const { data: libRows } = await supabase
      .from("cards")
      .select("*")
      .eq("language", "ja")
      .order("created_at", { ascending: false })
      .limit(2000);
    libraryCards = (libRows ?? []).map(mapCardRow);
  }

  return {
    article,
    annotations: (annotationsRes.data ?? []).map(mapAnnotationRow),
    outputs: (outputsRes.data ?? []).map(mapOutputWithFeedbackRow),
    cards: (cardsRes.data ?? []).map(mapCardRow),
    libraryCards,
  };
}

export async function listDueAndAllCards(): Promise<{
  dueCards: SrsCard[];
  allCards: SrsCard[];
}> {
  await requireUser();
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const { data } = await supabase
    .from("cards")
    .select("*, articles(title)")
    .order("due_at", { ascending: true })
    .limit(200);

  const allCards = (data ?? []).map(mapCardRow);
  const dueCards = allCards.filter((c) => c.dueAt <= nowIso);
  return { dueCards, allCards };
}

export async function listArchiveData(): Promise<{
  articles: ArticleSummaryItem[];
  annotations: (Annotation & { articleTitle: string })[];
  thesisTrend: TrackTrendSummary;
  summaryTrend: TrackTrendSummary;
  readingSpeed: ReadingSpeedSummary[];
}> {
  await requireUser();
  const supabase = await createClient();

  const [articlesRes, annotationsRes, outputsRes] = await Promise.all([
    supabase
      .from("articles")
      .select("*, annotations(count)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("annotations")
      .select("*, articles(title)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("outputs")
      .select("*, feedbacks(*)")
      .order("created_at", { ascending: false })
      .limit(150),
  ]);

  const outputs = (outputsRes.data ?? []).map(mapOutputWithFeedbackRow);
  const outputsByArticle = new Map<string, OutputWithFeedback[]>();
  const gradedSamples: GradedSample[] = [];

  for (const out of outputs) {
    const arr = outputsByArticle.get(out.articleId) ?? [];
    arr.push(out);
    outputsByArticle.set(out.articleId, arr);
    if (out.feedback) {
      gradedSamples.push({
        outputType: out.outputType,
        comprehensionScore: out.feedback.comprehensionScore,
        expressionScore: out.feedback.expressionScore,
        createdAt: out.createdAt,
      });
    }
  }

  const articles: ArticleSummaryItem[] = (articlesRes.data ?? []).map((row) => {
    const base = mapArticleRow(row);
    const annArr = Array.isArray(row.annotations) ? row.annotations : [];
    const artOutputs = outputsByArticle.get(base.id) ?? [];
    const latestWithFb = artOutputs.find((o) => o.feedback !== null);
    return {
      ...base,
      annotationCount: Number(annArr[0]?.count ?? 0),
      outputCount: artOutputs.length,
      latestComprehensionScore: latestWithFb?.feedback?.comprehensionScore ?? null,
      latestExpressionScore: latestWithFb?.feedback?.expressionScore ?? null,
    };
  });

  const speedSamples: ReadingSpeedSample[] = articles.flatMap((a) =>
    (a.readingLogs ?? []).map((log) => ({
      language: a.language,
      seconds: log.seconds,
      units: log.units,
      recordedAt: log.recordedAt,
    })),
  );
  const readingSpeed = (["ko", "en", "ja"] as const)
    .map((lang) => summarizeReadingSpeed(speedSamples, lang))
    .filter((s) => s.count > 0);

  const annotations = (annotationsRes.data ?? []).map((row) => {
    const base = mapAnnotationRow(row);
    const artObj =
      row.articles && typeof row.articles === "object" && !Array.isArray(row.articles)
        ? (row.articles as { title?: string })
        : null;
    return {
      ...base,
      articleTitle: typeof artObj?.title === "string" ? artObj.title : "제목 없는 글",
    };
  });

  return {
    articles,
    annotations,
    thesisTrend: summarizeTrackTrend(gradedSamples, "thesis"),
    summaryTrend: summarizeTrackTrend(gradedSamples, "summary"),
    readingSpeed,
  };
}
