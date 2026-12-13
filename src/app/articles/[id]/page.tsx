import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getArticleDetail } from "@/server/data";
import { ReaderWorkspace } from "./reader-workspace";

export const metadata: Metadata = {
  title: "읽기 · 여백 · 요약",
};

export default function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" />}>
      <ArticleLoader params={params} />
    </Suspense>
  );
}

async function ArticleLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = await getArticleDetail(id);
  if (!bundle) notFound();

  return (
    <ReaderWorkspace
      initialArticle={bundle.article}
      initialAnnotations={bundle.annotations}
      initialOutputs={bundle.outputs}
      initialCards={bundle.cards}
      initialLibraryCards={bundle.libraryCards}
    />
  );
}
