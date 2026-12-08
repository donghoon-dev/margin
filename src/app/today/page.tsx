import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { isMockAIEnabled } from "@/ai";
import { MagicIngestBox } from "@/components/magic-ingest-box";
import { LANGUAGE_SHORT } from "@/domain/schemas";
import { estimateReadingMinutes } from "@/domain/text";
import { getDashboardSnapshot } from "@/server/data";
import { SampleArticleButtons } from "./sample-article-button";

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

  return (
    <div className="space-y-6">
      {/* Compact Editorial Header with Inline Streak Badge */}
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Margin
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-foreground">
            읽고, 적고, 내 것으로
          </h1>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
            snap.streak.completedToday
              ? "bg-good/15 text-good"
              : "border border-border bg-surface text-muted"
          }`}
        >
          {snap.streak.currentStreak > 0
            ? `연속 ${snap.streak.currentStreak}일째${snap.streak.completedToday ? " · 완료" : ""}`
            : snap.streak.completedToday
              ? "오늘 학습 완료"
              : "오늘 한 줄부터"}
        </span>
      </header>

      {mockMode && (
        <div className="rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-xs text-foreground">
          현재 오프라인 Mock AI 모드로 동작 중이에요.
        </div>
      )}

      {/* 1. Continue Unfinished Reading (Shown first only when an ungraded article exists) */}
      {ungradedArticle && (
        <section className="rounded-2xl border border-accent/35 bg-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <span className="font-semibold text-accent">읽던 글 이어하기</span>
            <span>
              {LANGUAGE_SHORT[ungradedArticle.language]} · 약{" "}
              {estimateReadingMinutes(ungradedArticle.paragraphs, ungradedArticle.language)}분
            </span>
          </div>
          <h2 className="mt-1 font-serif text-lg font-bold text-foreground">
            {ungradedArticle.title}
          </h2>
          <p className="mt-1 line-clamp-1 text-xs text-muted">
            {ungradedArticle.paragraphs[0]}
          </p>
          <div className="mt-3.5">
            <Link
              href={`/articles/${ungradedArticle.id}`}
              className="flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
            >
              이어 읽고 한 줄 핵심 적기 →
            </Link>
          </div>
        </section>
      )}

      {/* 2. Due SRS Review Bar (Prominent when due > 0, quiet 1-liner otherwise) */}
      {snap.dueCardsCount > 0 ? (
        <Link
          href="/review"
          className="flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-accent/50"
        >
          <div className="text-xs">
            <span className="font-semibold text-foreground">
              오늘 복습할 카드 {snap.dueCardsCount}장
            </span>
            <span className="ml-2 text-muted">짧게 확인하고 기억을 굳혀 두세요</span>
          </div>
          <span className="shrink-0 text-xs font-semibold text-accent">복습 시작 →</span>
        </Link>
      ) : (
        snap.totalCardsCount > 0 && (
          <div className="flex items-center justify-between px-1 text-xs text-muted">
            <span>오늘 복습할 카드를 모두 마쳤어요 (전체 {snap.totalCardsCount}장)</span>
            <Link href="/review" className="font-medium hover:text-foreground">
              단어장 보기 →
            </Link>
          </div>
        )
      )}

      {/* 3. Unified Single-Box Magic Ingest right on Today */}
      <MagicIngestBox compact />

      {/* 4. One-Tap Curated Reading Shelf */}
      <section>
        <SampleArticleButtons
          existingTitles={snap.recentArticles.map((a) => a.title)}
        />
      </section>

      {/* 5. Compact Recent Articles */}
      {snap.recentArticles.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base font-bold text-foreground">최근 읽은 글</h2>
            <Link href="/archive" className="text-xs font-medium text-muted hover:text-foreground">
              서재 전체 보기 →
            </Link>
          </div>

          <ul className="space-y-2">
            {snap.recentArticles.slice(0, 4).map((art) => (
              <li key={art.id}>
                <Link
                  href={`/articles/${art.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-accent/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-muted">
                      <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold text-foreground">
                        {LANGUAGE_SHORT[art.language]}
                      </span>
                      <span>
                        약 {estimateReadingMinutes(art.paragraphs, art.language)}분
                      </span>
                      {art.annotationCount > 0 && (
                        <span>· 메모 {art.annotationCount}</span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate font-serif text-sm font-bold text-foreground">
                      {art.title}
                    </h3>
                  </div>

                  <div className="shrink-0 text-right text-xs">
                    {art.latestComprehensionScore !== null ? (
                      <span className="font-semibold text-good">
                        {art.latestComprehensionScore} · {art.latestExpressionScore}
                      </span>
                    ) : (
                      <span className="font-medium text-accent">읽는 중</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-14 animate-pulse rounded-2xl bg-surface" />
      <div className="h-44 animate-pulse rounded-2xl bg-surface" />
      <div className="h-36 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
