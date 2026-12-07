import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/server/auth";
import { IngestForm } from "./ingest-form";

export const metadata: Metadata = {
  title: "새 글 담기",
};

export default function IngestPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Ingest"
        title="새 글 담기"
        description="내가 고른 좋은 글을 읽기와 사고·작문 훈련으로 바꿔요."
      />
      <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-surface" />}>
        <IngestProtected />
      </Suspense>
    </div>
  );
}

async function IngestProtected() {
  await requireUser();
  return <IngestForm />;
}
