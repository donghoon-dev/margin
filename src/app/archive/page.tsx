import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/server/auth";
import { listArchiveData } from "@/server/data";
import { ArchiveView } from "./archive-view";

export const metadata: Metadata = {
  title: "서재",
};

export default function ArchivePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Library"
        title="내 서재"
        description="읽은 글, 여백에 남긴 생각, 이해·표현 점수 추이가 한곳에 쌓여요."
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
