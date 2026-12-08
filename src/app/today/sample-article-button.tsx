"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CURATED_READINGS,
  getCuratedReadingMeta,
} from "@/domain/curated-readings";
import { LANGUAGE_LABELS_KO } from "@/domain/schemas";
import { createArticleAction } from "@/server/actions";

export function SampleArticleButtons({
  existingTitles = [],
}: {
  existingTitles?: string[];
}) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingSet = new Set(existingTitles);

  // Pick 1 unread passage per language (ko, en, ja) for a calm 3-row default view
  const unread = CURATED_READINGS.filter((item) => !existingSet.has(item.title));
  const pool = unread.length >= 3 ? unread : CURATED_READINGS;
  const featuredThree = (["ko", "en", "ja"] as const)
    .map((lang) => pool.find((item) => item.language === lang))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const visibleItems = expanded ? CURATED_READINGS : featuredThree;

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
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-muted">
        <span>추천 읽을거리</span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="hover:text-foreground"
        >
          {expanded ? "접기" : `전체 ${CURATED_READINGS.length}편`}
        </button>
      </div>

      <div className="divide-y divide-border/70 border-y border-border/70">
        {visibleItems.map((item) => {
          const meta = getCuratedReadingMeta(item);
          const isLoading = loadingId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={loadingId !== null}
              onClick={() => handleOpen(item.id)}
              className="group flex w-full items-baseline justify-between gap-3 py-3 text-left transition-colors disabled:opacity-50"
            >
              <div className="flex min-w-0 items-baseline gap-2.5">
                <span className="w-10 shrink-0 text-[11px] text-muted">
                  {item.sourceType === "exam"
                    ? "비문학"
                    : LANGUAGE_LABELS_KO[item.language]}
                </span>
                <span className="truncate font-serif text-[15px] text-foreground group-hover:text-accent">
                  {item.title}
                </span>
              </div>
              <span className="shrink-0 text-xs text-muted">
                {isLoading ? "여는 중…" : `${meta.minutes}분`}
              </span>
            </button>
          );
        })}
      </div>

      {error && <p className="mt-2 text-xs text-bad">{error}</p>}
    </div>
  );
}
