import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { isMockAIEnabled } from "@/ai";
import { MagicIngestBox } from "@/components/magic-ingest-box";
import { LANGUAGE_LABELS_KO } from "@/domain/schemas";
import { estimateReadingMinutes } from "@/domain/text";
import { getDashboardSnapshot } from "@/server/data";
import {
  SampleArticleButtons,
  type ExistingCuratedLookup,
} from "./sample-article-button";

export const metadata: Metadata = {
  title: "오늘",
};

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayContent />
    </Suspense>
  );
}

async function TodayContent() {
  const snap = await getDashboardSnapshot();
  const mockMode = isMockAIEnabled();
  const ungradedArticle = snap.recentArticles.find((a) => a.outputCount === 0);

  const existingByTitle: ExistingCuratedLookup = {};
  for (const art of snap.recentArticles) {
    const prev = existingByTitle[art.title];
    const scoreText =
      art.latestComprehensionScore !== null && art.latestExpressionScore !== null
        ? `${art.latestComprehensionScore}·${art.latestExpressionScore}`
        : null;
    if (!prev || (!prev.scoreText && scoreText)) {
      existingByTitle[art.title] = {
        id: art.id,
        scoreText,
      };
    }
  }

  return (
    <div className="space-y-8 pt-2">
      {/* Quiet Single-Line Masthead */}
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Margin
        </h1>
        <span className="text-xs text-muted">
          {snap.streak.currentStreak > 0
            ? `${snap.streak.currentStreak}일 연속${snap.streak.completedToday ? " · 오늘 완료" : ""}`
            : snap.streak.completedToday
              ? "오늘 완료"
              : "읽고, 적고, 내 것으로"}
        </span>
      </header>

      {mockMode && (
        <p className="text-xs text-accent">오프라인 Mock AI 모드</p>
      )}

      {/* Single Paper Input Sheet */}
      <MagicIngestBox />

      {/* Actionable Continuation / Due SRS Strip (Hairlines only, zero extra cards) */}
      {(ungradedArticle || snap.dueCardsCount > 0) && (
        <section className="divide-y divide-border/70 border-y border-border/70">
          {ungradedArticle && (
            <Link
              href={`/articles/${ungradedArticle.id}`}
              className="group flex items-baseline justify-between gap-3 py-3.5"
            >
              <div className="flex min-w-0 items-baseline gap-2.5">
                <span className="shrink-0 text-xs font-semibold text-accent">
                  이어 읽기
                </span>
                <span className="truncate font-serif text-[15px] font-bold text-foreground group-hover:text-accent">
                  {ungradedArticle.title}
                </span>
              </div>
              <span className="shrink-0 text-xs text-muted">
                {LANGUAGE_LABELS_KO[ungradedArticle.language]} ·{" "}
                {estimateReadingMinutes(
                  ungradedArticle.paragraphs,
                  ungradedArticle.language,
                )}
                분 →
              </span>
            </Link>
          )}

          {snap.dueCardsCount > 0 && (
            <Link
              href="/review"
              className="group flex items-baseline justify-between gap-3 py-3.5"
            >
              <span className="text-xs font-medium text-foreground group-hover:text-accent">
                오늘 복습할 단어 카드 {snap.dueCardsCount}장
              </span>
              <span className="shrink-0 text-xs font-semibold text-accent">
                복습하기 →
              </span>
            </Link>
          )}
        </section>
      )}

      {/* Calm 3-Row Curated Reading List (Always re-clickable) */}
      <SampleArticleButtons existingByTitle={existingByTitle} />
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="space-y-8 pt-2">
      <div className="h-8 w-32 animate-pulse rounded-lg bg-surface" />
      <div className="h-32 animate-pulse rounded-2xl bg-surface" />
      <div className="h-28 animate-pulse rounded-lg bg-surface/60" />
    </div>
  );
}
