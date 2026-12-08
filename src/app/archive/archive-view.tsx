"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ANNOTATION_KIND_LABELS_KO,
  LANGUAGE_LABELS_KO,
  LANGUAGE_SHORT,
  SOURCE_TYPE_LABELS_KO,
  type Annotation,
  type Language,
} from "@/domain/schemas";
import type { TrackTrendSummary } from "@/domain/stats";
import { estimateReadingMinutes } from "@/domain/text";
import type { ArticleSummaryItem } from "@/server/data";

export function ArchiveView({
  articles,
  annotations,
  thesisTrend,
  summaryTrend,
  userEmail,
}: {
  articles: ArticleSummaryItem[];
  annotations: (Annotation & { articleTitle: string })[];
  thesisTrend: TrackTrendSummary;
  summaryTrend: TrackTrendSummary;
  userEmail: string | null;
}) {
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState<"all" | Language>("all");
  const [view, setView] = useState<"articles" | "notes">("articles");

  const q = query.trim().toLowerCase();

  const filteredArticles = articles.filter((a) => {
    if (langFilter !== "all" && a.language !== langFilter) return false;
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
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

  return (
    <div className="space-y-6">
      {/* Longitudinal Score Trends */}
      <section className="grid grid-cols-2 gap-3">
        <TrendCard title="한 줄 핵심 추이" trend={thesisTrend} />
        <TrendCard title="전체 요약 추이" trend={summaryTrend} />
      </section>

      {/* Search & Filters */}
      <section className="space-y-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="제목, 본문 구절, 태그, 내가 남긴 여백 메모 검색"
          className="min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setView("articles")}
              className={`min-h-8.5 rounded-lg px-3 text-xs font-semibold ${
                view === "articles" ? "bg-foreground text-background" : "bg-surface text-muted"
              }`}
            >
              읽은 글 ({filteredArticles.length})
            </button>
            <button
              type="button"
              onClick={() => setView("notes")}
              className={`min-h-8.5 rounded-lg px-3 text-xs font-semibold ${
                view === "notes" ? "bg-foreground text-background" : "bg-surface text-muted"
              }`}
            >
              여백 메모 ({filteredNotes.length})
            </button>
          </div>

          {view === "articles" && (
            <div className="flex gap-1">
              {(["all", "ko", "en", "ja"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLangFilter(l)}
                  className={`min-h-8 rounded-lg px-2.5 text-xs font-medium ${
                    langFilter === l
                      ? "bg-accent/15 text-accent font-semibold"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {l === "all" ? "전체" : LANGUAGE_LABELS_KO[l]}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Results List */}
      {view === "articles" ? (
        filteredArticles.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
            조건에 맞는 글이 없어요.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {filteredArticles.map((art) => (
              <li key={art.id}>
                <Link
                  href={`/articles/${art.id}`}
                  className="block rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent/50"
                >
                  <div className="flex items-center justify-between text-xs text-muted">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold text-foreground">
                        {LANGUAGE_SHORT[art.language]}
                      </span>
                      <span>약 {estimateReadingMinutes(art.paragraphs, art.language)}분</span>
                      <span>· {art.sourceLabel || SOURCE_TYPE_LABELS_KO[art.sourceType]}</span>
                    </div>
                    {art.latestComprehensionScore !== null ? (
                      <span className="font-medium text-good">
                        이해 {art.latestComprehensionScore} · 표현 {art.latestExpressionScore}
                      </span>
                    ) : (
                      <span>미채점</span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-serif text-base font-bold text-foreground">
                    {art.title}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span>여백 메모 {art.annotationCount}개</span>
                    <span>·</span>
                    <span>요약 제출 {art.outputCount}회</span>
                    {art.tags.map((t) => (
                      <span key={t} className="rounded-full bg-surface-subtle px-2 py-0.5">
                        #{t}
                      </span>
                    ))}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : filteredNotes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
          남겨 둔 여백 메모가 없어요.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {filteredNotes.map((n) => (
            <li key={n.id}>
              <Link
                href={`/articles/${n.articleId}`}
                className="block rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent/50 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-semibold text-accent">
                    {ANNOTATION_KIND_LABELS_KO[n.kind]}
                  </span>
                  <span className="truncate max-w-[65%]">{n.articleTitle}</span>
                </div>
                {n.quoteText && (
                  <p className="font-serif text-xs text-muted">“{n.quoteText}”</p>
                )}
                <p className="text-sm leading-relaxed text-foreground">{n.note}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* Account Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted">
        <div className="space-x-3">
          {userEmail && <span>{userEmail}</span>}
          <Link href="/privacy" className="underline underline-offset-4">
            개인정보 처리방침
          </Link>
          <Link href="/changelog" className="underline underline-offset-4">
            버전 노트
          </Link>
        </div>
        <form action="/auth/sign-out" method="post">
          <button
            type="submit"
            className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium text-foreground hover:border-bad/50 hover:text-bad"
          >
            로그아웃
          </button>
        </form>
      </footer>
    </div>
  );
}

function TrendCard({ title, trend }: { title: string; trend: TrackTrendSummary }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 space-y-1.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted">{title}</p>
        <span className="text-[11px] text-muted">{trend.count}회</span>
      </div>
      <div className="flex items-baseline gap-3">
        <div>
          <span className="text-[11px] text-muted">이해 </span>
          <span className="font-serif text-xl font-bold text-foreground">
            {trend.avgComprehension ?? "—"}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-muted">표현 </span>
          <span className="font-serif text-xl font-bold text-foreground">
            {trend.avgExpression ?? "—"}
          </span>
        </div>
      </div>
      {trend.recentDeltaComprehension !== null && (
        <p
          className={`text-[11px] font-medium ${
            trend.recentDeltaComprehension >= 0 ? "text-good" : "text-muted"
          }`}
        >
          최근 이해도 {trend.recentDeltaComprehension >= 0 ? `+${trend.recentDeltaComprehension}` : trend.recentDeltaComprehension}점
        </p>
      )}
    </div>
  );
}
