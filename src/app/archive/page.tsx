import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/server/auth";
import { listArchiveData } from "@/server/data";
import { ArchiveView } from "./archive-view";

export const metadata: Metadata = {
  title: "생각 기록",
};

export default function ArchivePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Archive"
        title="생각 아카이브"
        description="무엇을 읽고 어떻게 생각하고 표현했는지 모두 남고 검색돼요."
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
        <ArchiveLoader />
      </Suspense>
    </div>
  );
}

async function ArchiveLoader() {
  const [user, data] = await Promise.all([requireUser(), listArchiveData()]);
  return (
    <ArchiveView
      articles={data.articles}
      annotations={data.annotations}
      thesisTrend={data.thesisTrend}
      summaryTrend={data.summaryTrend}
      userEmail={user.email}
    />
  );
}
