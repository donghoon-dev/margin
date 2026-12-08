import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MagicIngestBox } from "@/components/magic-ingest-box";
import { extractSharedUrlOrText } from "@/domain/text";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = {
  title: "새 글",
};

export default function IngestPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string; text?: string; title?: string }>;
}) {
  return (
    <div className="space-y-6 pt-2">
      <header className="flex items-baseline justify-between">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          새 글
        </h1>
        <Link href="/today" className="text-xs text-muted hover:text-foreground">
          ← 오늘
        </Link>
      </header>
      <Suspense fallback={<div className="h-36 animate-pulse rounded-2xl bg-surface" />}>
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
