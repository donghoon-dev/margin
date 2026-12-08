import type { Metadata } from "next";
import { Suspense } from "react";
import { listDueAndAllCards } from "@/server/data";
import { ReviewDeck } from "./review-deck";

export const metadata: Metadata = {
  title: "복습",
};

export default function ReviewPage() {
  return (
    <Suspense fallback={<div className="mt-2 h-56 animate-pulse rounded-2xl bg-surface" />}>
      <ReviewLoader />
    </Suspense>
  );
}

async function ReviewLoader() {
  const { dueCards, allCards } = await listDueAndAllCards();
  return <ReviewDeck initialDueCards={dueCards} initialAllCards={allCards} />;
}
