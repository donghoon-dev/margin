"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  CURATED_READINGS,
  getCuratedReadingMeta,
} from "@/domain/curated-readings";
import { LANGUAGE_LABELS_KO } from "@/domain/schemas";
import { createArticleAction } from "@/server/actions";
import { safe } from "@/lib/safe-action";

export type ExistingCuratedLookup = Record<
  string,
  {
    id: string;
    scoreText: string | null;
  }
>;

export function SampleArticleButtons({
  existingByTitle = {},
}: {
  existingByTitle?: ExistingCuratedLookup;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefer an unread passage per language first; if all passages of a language were opened, keep showing one so every row stays accessible.
  const featuredThree = (["ko", "en", "ja"] as const)
    .map(
      (lang) =>
        CURATED_READINGS.find(
          (item) => item.language === lang && !existingByTitle[item.title],
        ) ?? CURATED_READINGS.find((item) => item.language === lang),
    )
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const visibleItems = expanded ? CURATED_READINGS : featuredThree;

  function handleOpen(id: string) {
    const item = CURATED_READINGS.find((r) => r.id === id);
    if (!item || isPending) return;

    const existing = existingByTitle[item.title];
    if (existing) {
      router.push(`/articles/${existing.id}`);
      return;
    }

    setActiveId(id);
    setError(null);
    startTransition(async () => {
      try {
        const res = await safe(createArticleAction)({
          title: item.title,
          sourceType: item.sourceType,
          sourceLabel: item.sourceLabel,
          language: item.language,
          rawText: item.rawText,
          tags: item.tags,
          examCommentary: item.examCommentary,
          referencePoints: item.referencePoints,
          japaneseStudy: item.japaneseStudy,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push(`/articles/${res.data.articleId}`);
      } catch {
        setError("글을 열지 못했어요. 다시 한 번 눌러 주세요.");
      }
    });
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
          const existing = existingByTitle[item.title];
          const isLoading = isPending && activeId === item.id;
          const badgeText =
            item.sourceType === "exam"
              ? "비문학"
              : LANGUAGE_LABELS_KO[item.language];

          if (existing) {
            return (
              <Link
                key={item.id}
                href={`/articles/${existing.id}`}
                className="group flex w-full items-baseline justify-between gap-3 py-3 text-left transition-colors"
              >
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <span className="w-10 shrink-0 text-[11px] text-muted">
                    {badgeText}
                  </span>
                  <span className="truncate font-serif text-[15px] text-foreground group-hover:text-accent">
                    {item.title}
                  </span>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {existing.scoreText ? `${existing.scoreText} · ` : "읽음 · "}
                  {meta.minutes}분
                </span>
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              disabled={isPending}
              onClick={() => handleOpen(item.id)}
              className="group flex w-full items-baseline justify-between gap-3 py-3 text-left transition-colors disabled:opacity-50"
            >
              <div className="flex min-w-0 items-baseline gap-2.5">
                <span className="w-10 shrink-0 text-[11px] text-muted">
                  {badgeText}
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
