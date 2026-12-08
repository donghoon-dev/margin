"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CURATED_READINGS,
  getCuratedReadingMeta,
} from "@/domain/curated-readings";
import { createArticleAction } from "@/server/actions";

export function SampleArticleButtons({
  existingTitles = [],
}: {
  existingTitles?: string[];
}) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const existingSet = new Set(existingTitles);
  const unreadFirst = [
    ...CURATED_READINGS.filter((item) => !existingSet.has(item.title)),
    ...CURATED_READINGS.filter((item) => existingSet.has(item.title)),
  ];

  async function handleOpen(id: string) {
    const item = CURATED_READINGS.find((r) => r.id === id);
    if (!item) return;

    setLoadingId(id);
    setError(null);
    const res = await createArticleAction({
      title: item.title,
      sourceType: item.sourceType,
      sourceLabel: item.sourceLabel,
      language: item.language,
      rawText: item.rawText,
      tags: item.tags,
      examCommentary: item.examCommentary,
    });
    if (!res.ok) {
      setError(res.error);
      setLoadingId(null);
      return;
    }
    router.push(`/articles/${res.data.articleId}`);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif text-base font-bold text-foreground">
          오늘의 추천 지문
        </h2>
        <span className="text-[11px] text-muted">원탭으로 바로 읽기</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {unreadFirst.map((item) => {
          const meta = getCuratedReadingMeta(item);
          const alreadyAdded = existingSet.has(item.title);
          const isLoading = loadingId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={loadingId !== null}
              onClick={() => handleOpen(item.id)}
              className="group flex flex-col items-start rounded-2xl border border-border bg-surface p-3.5 text-left transition-colors hover:border-accent/50 disabled:opacity-60"
            >
              <div className="flex w-full items-center justify-between gap-2 text-[11px] text-muted">
                <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold text-foreground">
                  {item.badge}
                </span>
                <span>
                  {isLoading
                    ? "여는 중…"
                    : alreadyAdded
                      ? `다시 읽기 · 약 ${meta.minutes}분`
                      : `약 ${meta.minutes}분`}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-1 font-serif text-sm font-bold text-foreground group-hover:text-accent">
                {item.title}
              </p>
            </button>
          );
        })}
      </div>

      {error && <p className="text-xs text-bad">{error}</p>}
    </div>
  );
}
