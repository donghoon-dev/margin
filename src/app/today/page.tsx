import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { isMockAIEnabled } from "@/ai";
import { PageHeader } from "@/components/page-header";
import { LANGUAGE_SHORT, SOURCE_TYPE_LABELS_KO } from "@/domain/schemas";
import { getDashboardSnapshot } from "@/server/data";
import { SampleArticleButtons } from "./sample-article-button";

export const metadata: Metadata = {
  title: "오늘의 학습",
};

export default function TodayPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Margin"
        title="읽고, 적고, 내 것으로"
        description="바쁜 날엔 읽고 한 줄 핵심만 적어도 오늘의 흐름이 이어져요."
      />
      <Suspense fallback={<TodaySkeleton />}>
        <TodayContent />
      </Suspense>
    </div>
  );
}

async function TodayContent() {
  const snap = await getDashboardSnapshot();
  const mockMode = isMockAIEnabled();
  const ungradedArticle = snap.recentArticles.find((a) => a.outputCount === 0);

  return (
    <div className="space-y-6">
      {mockMode && (
        <div className="rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-xs text-foreground">
          현재 오프라인 Mock AI 모드로 동작 중이에요. `.env.local`에 `GEMINI_API_KEY`가 설정되면 실제 Gemini 채점과 OCR이 실행돼요.
        </div>
      )}

      {/* Streak & Primary Actions */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted">연속 학습</p>
            <p className="mt-0.5 font-serif text-2xl font-bold text-foreground">
              {snap.streak.currentStreak}일째
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              snap.streak.completedToday
                ? "bg-good/15 text-good"
                : "bg-surface-subtle text-muted"
            }`}
          >
            {snap.streak.completedToday ? "오늘 학습 완료" : "오늘 학습 전"}
          </span>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <Link
            href={ungradedArticle ? `/articles/${ungradedArticle.id}` : "/ingest"}
            className="flex min-h-12 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            {ungradedArticle ? "읽던 글 이어서 요약하기" : "새 글 읽고 요약하기"}
          </Link>
          <Link
            href="/review"
            className="flex min-h-12 items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:border-foreground/30"
          >
            오늘의 복습 {snap.dueCardsCount > 0 ? `(${snap.dueCardsCount}장)` : "· 완료"}
          </Link>
        </div>

        {ungradedArticle && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted">
            <span className="truncate">읽던 글: {ungradedArticle.title}</span>
            <Link href="/ingest" className="shrink-0 font-medium text-accent underline underline-offset-4">
              다른 새 글 넣기
            </Link>
          </div>
        )}
      </section>

      {/* Dual-Track Score Summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs font-medium text-muted">한 줄 핵심 ({snap.thesisTrend.count}회)</p>
          <div className="mt-2 flex items-baseline gap-3">
            <div>
              <span className="text-[11px] text-muted">이해 </span>
              <span className="font-serif text-lg font-bold">
                {snap.thesisTrend.avgComprehension ?? "—"}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted">표현 </span>
              <span className="font-serif text-lg font-bold">
                {snap.thesisTrend.avgExpression ?? "—"}
              </span>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs font-medium text-muted">전체 요약 ({snap.summaryTrend.count}회)</p>
          <div className="mt-2 flex items-baseline gap-3">
            <div>
              <span className="text-[11px] text-muted">이해 </span>
              <span className="font-serif text-lg font-bold">
                {snap.summaryTrend.avgComprehension ?? "—"}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted">표현 </span>
              <span className="font-serif text-lg font-bold">
                {snap.summaryTrend.avgExpression ?? "—"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Articles */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-foreground">최근 담은 글</h2>
          {snap.recentArticles.length > 0 && (
            <Link href="/archive" className="text-xs font-medium text-muted hover:text-foreground">
              전체 기록 보기 →
            </Link>
          )}
        </div>

        {snap.recentArticles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-6">
            <p className="font-serif text-base font-bold text-foreground">아직 담아 둔 글이 없어요</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              칼럼 링크나 뉴스레터 텍스트, 책 페이지 사진을 넣어 첫 여백 메모와 한 줄 요약을 남겨 보세요.
            </p>
            <SampleArticleButtons />
          </div>
        ) : (
          <ul className="space-y-2.5">
            {snap.recentArticles.slice(0, 8).map((art) => (
              <li key={art.id}>
                <Link
                  href={`/articles/${art.id}`}
                  className="block rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent/50"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold text-foreground">
                        {LANGUAGE_SHORT[art.language]}
                      </span>
                      <span>{art.sourceLabel || SOURCE_TYPE_LABELS_KO[art.sourceType]}</span>
                    </div>
                    {art.latestComprehensionScore !== null ? (
                      <span className="font-medium text-good">
                        이해 {art.latestComprehensionScore} · 표현 {art.latestExpressionScore}
                      </span>
                    ) : (
                      <span className="font-medium text-accent">요약 대기</span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-serif text-base font-bold text-foreground">
                    {art.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                    {art.paragraphs[0]}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3 text-[11px] text-muted">
                    <span>여백 메모 {art.annotationCount}개</span>
                    <span>·</span>
                    <span>제출 {art.outputCount}회</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-20 animate-pulse rounded-2xl bg-surface" />
        <div className="h-20 animate-pulse rounded-2xl bg-surface" />
      </div>
      <div className="h-32 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
