import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MagicIngestBox } from "@/components/magic-ingest-box";
import { PageHeader } from "@/components/page-header";
import { extractSharedUrlOrText } from "@/domain/text";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = {
  title: "새 글 담기",
};

export default function IngestPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string; text?: string; title?: string }>;
}) {
  return (
    <div>
      <div className="mb-3">
        <Link href="/today" className="text-xs font-medium text-muted hover:text-foreground">
          ← 오늘의 학습으로
        </Link>
      </div>
      <PageHeader
        eyebrow="Margin"
        title="새 글 시작하기"
        description="링크나 본문을 붙여넣거나 책 페이지를 찍으면 바로 읽기가 시작돼요."
      />
      <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-surface" />}>
        <IngestProtected searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function IngestProtected({
  searchParams,
}: {
  searchParams: Promise<{ url?: string; text?: string; title?: string }>;
}) {
  const [, sp] = await Promise.all([requireUser(), searchParams]);
  const shared = extractSharedUrlOrText(sp);
  return (
    <MagicIngestBox
      initialInput={shared.initialInput}
      initialTitle={shared.initialTitle}
    />
  );
}
