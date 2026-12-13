"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ANNOTATION_KIND_LABELS_KO,
  LANGUAGE_LABELS_KO,
  type Annotation,
  type Language,
} from "@/domain/schemas";
import type { ReadingSpeedSummary, TrackTrendSummary } from "@/domain/stats";
import { estimateReadingMinutes, formatDurationKo, formatReadingLengthKo, readingUnitLabelKo } from "@/domain/text";
import { labelUnlabeledArticlesAction } from "@/server/actions";
import { safe } from "@/lib/safe-action";
import type { ArticleSummaryItem } from "@/server/data";

export function ArchiveView({
  articles,
  annotations,
  thesisTrend,
  summaryTrend,
  readingSpeed,
  userEmail,
}: {
  articles: ArticleSummaryItem[];
  annotations: (Annotation & { articleTitle: string })[];
  thesisTrend: TrackTrendSummary;
  summaryTrend: TrackTrendSummary;
  readingSpeed: ReadingSpeedSummary[];
  userEmail: string | null;
}) {
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState<"all" | Language>("all");
  const [view, setView] = useState<"articles" | "notes">("articles");
  const router = useRouter();
  const labelingRef = useRef(false);
  const hasUnlabeled = articles.some((a) => !a.label);

  // Backfill topic + Korean headline labels once per visit (one AI call per 12 articles).
  useEffect(() => {
    if (!hasUnlabeled || labelingRef.current) return;
    labelingRef.current = true;
    void safe(labelUnlabeledArticlesAction)().then((res) => {
      if (res.ok && res.data.labeled > 0) router.refresh();
    });
  }, [hasUnlabeled, router]);

  const q = query.trim().toLowerCase();
  const distinctLangs = new Set(articles.map((a) => a.language));

  const filteredArticles = articles.filter((a) => {
    if (langFilter !== "all" && a.language !== langFilter) return false;
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      (a.label?.headlineKo.toLowerCase().includes(q) ?? false) ||
      (a.label?.topic.includes(q) ?? false) ||
      a.tags.some((t) => t.toLowerCase().includes(q)) ||
      a.paragraphs.some((p) => p.toLowerCase().includes(q))
    );
  });

  const filteredNotes = annotations.filter((n) => {
    if (!q) return true;
    return (
      n.note.toLowerCase().includes(q) ||
      n.quoteText.toLowerCase().includes(q) ||
      n.articleTitle.toLowerCase().includes(q)
    );
  });

  const hasAnyGrades = thesisTrend.count > 0 || summaryTrend.count > 0;

  return (
    <div className="space-y-7 pt-2">
      {/* Quiet Single-Line Masthead + Inline Score Summary */}
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          서재
        </h1>

        {hasAnyGrades && (
          <div className="flex items-center gap-3 text-xs text-muted">
            {thesisTrend.count > 0 && (
              <span>
                한 줄 평균 이해{" "}
                <strong className="font-semibold text-foreground">{thesisTrend.avgComprehension}</strong>
                {" · "}표현{" "}
                <strong className="font-semibold text-foreground">{thesisTrend.avgExpression}</strong>
              </span>
            )}
            {summaryTrend.count > 0 && (
              <span>
                요약 평균 이해{" "}
                <strong className="font-semibold text-foreground">{summaryTrend.avgComprehension}</strong>
                {" · "}표현{" "}
                <strong className="font-semibold text-foreground">{summaryTrend.avgExpression}</strong>
              </span>
            )}
          </div>
        )}
      </header>

      {readingSpeed.length > 0 && <ReadingSpeedSection summaries={readingSpeed} />}

      {/* Borderless Hairline Search & Minimal Text Tabs */}
      <section className="space-y-3">
        {(articles.length > 2 || annotations.length > 2 || query) && (
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="제목, 본문, 여백 메모 검색"
            className="w-full border-b border-border bg-transparent pb-2 text-base text-foreground placeholder:text-muted/60 focus:border-foreground focus:outline-none sm:text-sm"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setView("articles")}
              className={
                view === "articles"
                  ? "font-semibold text-foreground underline underline-offset-6"
                  : "text-muted hover:text-foreground"
              }
            >
              읽은 글 {filteredArticles.length}
            </button>
            <button
              type="button"
              onClick={() => setView("notes")}
              className={
                view === "notes"
                  ? "font-semibold text-foreground underline underline-offset-6"
                  : "text-muted hover:text-foreground"
              }
            >
              여백 메모 {filteredNotes.length}
            </button>
          </div>

          {view === "articles" && distinctLangs.size > 1 && (
            <div className="flex items-center gap-2.5">
              {(["all", "ko", "en", "ja"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLangFilter(l)}
                  className={
                    langFilter === l
                      ? "font-semibold text-accent"
                      : "text-muted hover:text-foreground"
                  }
                >
                  {l === "all" ? "전체" : LANGUAGE_LABELS_KO[l]}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Clean Hairline List (Zero Stacked Card Boxes) */}
      {view === "articles" ? (
        filteredArticles.length === 0 ? (
          <p className="py-12 text-center text-xs text-muted">읽은 글이 없어요.</p>
        ) : (
          <ul className="divide-y divide-border/70 border-y border-border/70">
            {filteredArticles.map((art) => (
              <li key={art.id}>
                <Link
                  href={`/articles/${art.id}`}
                  className="group flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <h2
                      lang={art.language}
                      className="truncate font-serif text-[15.5px] font-bold text-foreground group-hover:text-accent"
                    >
                      {art.title}
                    </h2>
                    {art.label && art.language !== "ko" && (
                      <p className="truncate text-[13px] text-foreground/80">{art.label.headlineKo}</p>
                    )}
                    <p className="text-[11px] text-muted">
                      {art.label && (
                        <span className="font-semibold text-accent">{art.label.topic} · </span>
                      )}
                      {LANGUAGE_LABELS_KO[art.language]} · {formatReadingLengthKo(art.paragraphs, art.language)} · {readingTimeLabel(art)}
                      {art.annotationCount > 0 ? ` · 메모 ${art.annotationCount}` : ""}
                    </p>
                  </div>

                  {art.latestComprehensionScore !== null ? (
                    <div className="shrink-0 space-y-0.5 text-right text-[11px] text-muted tabular-nums">
                      <p>
                        이해{" "}
                        <span className={`text-sm font-semibold ${scoreTone(art.latestComprehensionScore)}`}>
                          {art.latestComprehensionScore}
                        </span>
                      </p>
                      <p>
                        표현{" "}
                        <span className={`text-sm font-semibold ${scoreTone(art.latestExpressionScore)}`}>
                          {art.latestExpressionScore}
                        </span>
                      </p>
                    </div>
                  ) : (
                    <span className="shrink-0 text-xs text-muted">읽는 중</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : filteredNotes.length === 0 ? (
        <p className="py-12 text-center text-xs text-muted">남겨 둔 여백 메모가 없어요.</p>
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/70">
          {filteredNotes.map((n) => (
            <li key={n.id}>
              <Link
                href={`/articles/${n.articleId}`}
                className="group block py-3.5 space-y-1"
              >
                <div className="flex items-baseline justify-between gap-3 text-[11px] text-muted">
                  <span className="font-semibold text-accent">
                    {ANNOTATION_KIND_LABELS_KO[n.kind]}
                  </span>
                  <span className="truncate">{n.articleTitle}</span>
                </div>
                {n.quoteText && (
                  <p className="truncate font-serif text-xs text-muted">“{n.quoteText}”</p>
                )}
                <p className="text-sm leading-relaxed text-foreground group-hover:text-accent">
                  {n.note}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* Minimal Account Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 text-[11px] text-muted">
        <div className="flex flex-wrap items-center gap-3">
          {userEmail && <span>{userEmail}</span>}
          <Link href="/privacy" className="hover:text-foreground">
            개인정보
          </Link>
          <Link href="/changelog" className="hover:text-foreground">
            버전 노트
          </Link>
        </div>
        <form action="/auth/sign-out" method="post">
          <button type="submit" className="hover:text-bad">
            로그아웃
          </button>
        </form>
      </footer>
    </div>
  );
}

/** Last self-timed reading if any, otherwise the estimate. */
function readingTimeLabel(art: ArticleSummaryItem): string {
  const logs = art.readingLogs ?? [];
  const last = logs[logs.length - 1];
  if (last) return `읽은 시간 ${formatDurationKo(last.seconds)}`;
  return `약 ${estimateReadingMinutes(art.paragraphs, art.language)}분`;
}

function scoreTone(score: number | null): string {
  if (score === null) return "text-muted";
  if (score >= 80) return "text-good";
  if (score < 50) return "text-bad";
  return "text-foreground";
}

const SPARK_MAX_POINTS = 16;

function ReadingSpeedSection({ summaries }: { summaries: ReadingSpeedSummary[] }) {
  return (
    <section className="space-y-2.5">
      <h2 className="text-xs font-semibold text-muted">읽기 속도</h2>
      <ul className="divide-y divide-border/70 border-y border-border/70">
        {summaries.map((s) => {
          const unit = readingUnitLabelKo(s.language);
          const points = s.series.slice(-SPARK_MAX_POINTS);
          const peak = Math.max(...points, 1);
          return (
            <li key={s.language} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm text-foreground">
                  <span className="font-semibold">{LANGUAGE_LABELS_KO[s.language]}</span>{" "}
                  <span className="tabular-nums">
                    분당 {s.avgPerMinute?.toLocaleString("ko-KR")}
                    {unit}
                  </span>
                </p>
                <p className="text-[11px] text-muted tabular-nums">
                  {s.count}회 · 총 {s.totalMinutes}분
                  {s.changePercent !== null && s.earlyPerMinute !== null && s.recentPerMinute !== null && (
                    <>
                      {" "}
                      · 처음 {s.earlyPerMinute.toLocaleString("ko-KR")} → 최근{" "}
                      {s.recentPerMinute.toLocaleString("ko-KR")}{" "}
                      <span className={s.changePercent >= 0 ? "text-good" : "text-bad"}>
                        ({s.changePercent >= 0 ? "+" : ""}
                        {s.changePercent}%)
                      </span>
                    </>
                  )}
                </p>
              </div>

              {points.length > 1 && (
                <div className="flex h-7 shrink-0 items-end gap-0.5" aria-hidden>
                  {points.map((v, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-t-xs ${i === points.length - 1 ? "bg-accent" : "bg-muted/40"}`}
                      style={{ height: `${Math.max(12, Math.round((v / peak) * 100))}%` }}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
