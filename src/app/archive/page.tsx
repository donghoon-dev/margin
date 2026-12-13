import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/server/auth";
import { listArchiveData } from "@/server/data";
import { ArchiveView } from "./archive-view";

export const metadata: Metadata = {
  title: "서재",
};

export default function ArchivePage() {
  return (
    <Suspense fallback={<div className="mt-2 h-56 animate-pulse rounded-2xl bg-surface" />}>
      <ArchiveLoader />
    </Suspense>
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
      readingSpeed={data.readingSpeed}
      userEmail={user.email}
    />
  );
}
