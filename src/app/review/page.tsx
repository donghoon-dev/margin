import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { listDueAndAllCards } from "@/server/data";
import { ReviewDeck } from "./review-deck";

export const metadata: Metadata = {
  title: "오늘의 복습",
};

export default function ReviewPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Spaced Repetition"
        title="단어 · 표현 복습"
        description="원문 문맥과 함께 기억 간격을 넓혀 가요."
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
        <ReviewLoader />
      </Suspense>
    </div>
  );
}

async function ReviewLoader() {
  const { dueCards, allCards } = await listDueAndAllCards();
  return <ReviewDeck initialDueCards={dueCards} initialAllCards={allCards} />;
}
