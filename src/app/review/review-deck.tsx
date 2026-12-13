"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LANGUAGE_LABELS_KO,
  type CardType,
  type Language,
  type SrsCard,
} from "@/domain/schemas";
import {
  formatIntervalKo,
  previewIntervalsKo,
  SRS_RATING_LABELS_KO,
  type SrsRating,
} from "@/domain/srs";
import {
  createCardAction,
  deleteCardAction,
  reviewCardAction,
} from "@/server/actions";
import { safe } from "@/lib/safe-action";

export function ReviewDeck({
  initialDueCards,
  initialAllCards,
}: {
  initialDueCards: SrsCard[];
  initialAllCards: SrsCard[];
}) {
  const [tab, setTab] = useState<"session" | "manage">("session");
  const [queue, setQueue] = useState(initialDueCards);
  const [allCards, setAllCards] = useState(initialAllCards);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  const [adding, setAdding] = useState(false);
  const [frontText, setFrontText] = useState("");
  const [backText, setBackText] = useState("");
  const [contextSentence, setContextSentence] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const [error, setError] = useState<string | null>(null);

  const currentCard = queue[0] ?? null;

  async function handleRate(rating: SrsRating) {
    if (!currentCard || submitting) return;
    setSubmitting(true);
    const res = await safe(reviewCardAction)({ cardId: currentCard.id, rating });
    setSubmitting(false);
    setRevealed(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    const updated = res.data;
    setAllCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));

    if (rating === "again") {
      setQueue((prev) => [...prev.slice(1), updated]);
    } else {
      setQueue((prev) => prev.slice(1));
      setCompletedCount((c) => c + 1);
    }
  }

  useEffect(() => {
    if (tab !== "session" || !currentCard) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
        return;
      }
      if (revealed) {
        const map: Record<string, SrsRating> = {
          "1": "again",
          "2": "hard",
          "3": "good",
          "4": "easy",
        };
        const r = map[e.key];
        if (r) {
          e.preventDefault();
          void handleRate(r);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cardType: CardType = frontText.trim().includes(" ") ? "expression" : "word";
    const res = await safe(createCardAction)({
      articleId: null,
      cardType,
      language,
      frontText,
      backText,
      contextSentence,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setAllCards((prev) => [res.data, ...prev]);
    setQueue((prev) => [...prev, res.data]);
    setFrontText("");
    setBackText("");
    setContextSentence("");
    setAdding(false);
  }

  async function handleDelete(cardId: string) {
    const res = await safe(deleteCardAction)(cardId);
    if (res.ok) {
      setAllCards((prev) => prev.filter((c) => c.id !== cardId));
      setQueue((prev) => prev.filter((c) => c.id !== cardId));
    }
  }

  const previews = currentCard ? previewIntervalsKo(currentCard) : null;

  return (
    <div className="space-y-7 pt-2">
      {/* Quiet Single-Line Masthead */}
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          복습
        </h1>

        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => setTab("session")}
            className={
              tab === "session"
                ? "font-semibold text-foreground underline underline-offset-6"
                : "text-muted hover:text-foreground"
            }
          >
            오늘 {queue.length}
          </button>
          <button
            type="button"
            onClick={() => setTab("manage")}
            className={
              tab === "manage"
                ? "font-semibold text-foreground underline underline-offset-6"
                : "text-muted hover:text-foreground"
            }
          >
            전체 {allCards.length}
          </button>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="text-muted hover:text-foreground"
          >
            {adding ? "닫기" : "+ 추가"}
          </button>
        </div>
      </header>

      {error && <p className="text-xs text-bad">{error}</p>}

      {adding && (
        <form
          onSubmit={handleManualAdd}
          className="rounded-2xl border border-border bg-surface p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">새 단어 · 표현 추가</span>
            <div className="flex gap-1">
              {(["en", "ja", "ko"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLanguage(l)}
                  className={`rounded-md px-2 py-0.5 font-medium ${
                    language === l
                      ? "bg-foreground text-background"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {LANGUAGE_LABELS_KO[l]}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            value={frontText}
            onChange={(e) => setFrontText(e.target.value)}
            placeholder="단어 또는 표현"
            className="min-h-9 w-full border-b border-border bg-transparent text-base text-foreground focus:border-foreground focus:outline-none sm:text-sm"
          />
          <input
            type="text"
            value={backText}
            onChange={(e) => setBackText(e.target.value)}
            placeholder="뜻 · 읽기 · 어감 메모"
            className="min-h-9 w-full border-b border-border bg-transparent text-base text-foreground focus:border-foreground focus:outline-none sm:text-sm"
          />
          <input
            type="text"
            value={contextSentence}
            onChange={(e) => setContextSentence(e.target.value)}
            placeholder="문맥 예문 (선택)"
            className="min-h-9 w-full border-b border-border/60 bg-transparent text-base text-foreground focus:border-foreground focus:outline-none sm:text-xs"
          />
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="rounded-lg bg-foreground px-4 py-1.5 font-semibold text-background"
            >
              추가
            </button>
          </div>
        </form>
      )}

      {tab === "session" ? (
        currentCard ? (
          <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>{LANGUAGE_LABELS_KO[currentCard.language]}</span>
              <span>{queue.length}장 남음</span>
            </div>

            <div className="py-5 text-center space-y-3">
              <p className="font-serif text-3xl font-bold text-foreground">
                {currentCard.frontText}
              </p>
              {currentCard.contextSentence && (
                <p className="mx-auto max-w-md font-serif text-sm leading-relaxed text-muted">
                  “{currentCard.contextSentence}”
                </p>
              )}
              {currentCard.articleId && currentCard.articleTitle && (
                <p className="pt-1 text-xs text-muted">
                  <Link
                    href={`/articles/${currentCard.articleId}`}
                    className="underline underline-offset-4 hover:text-foreground"
                  >
                    {currentCard.articleTitle}
                  </Link>
                </p>
              )}
            </div>

            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="flex min-h-11 w-full items-center justify-center rounded-xl bg-foreground text-xs font-semibold text-background"
              >
                뜻 확인
              </button>
            ) : (
              <div className="space-y-5 border-t border-border/70 pt-5">
                <p className="whitespace-pre-line text-center text-sm leading-relaxed text-foreground">
                  {currentCard.backText}
                </p>

                {previews && (
                  <div className="grid grid-cols-4 gap-2">
                    {(["again", "hard", "good", "easy"] as const).map((rating) => (
                      <button
                        key={rating}
                        type="button"
                        disabled={submitting}
                        onClick={() => handleRate(rating)}
                        className={`flex min-h-13 flex-col items-center justify-center rounded-xl border px-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                          rating === "again"
                            ? "border-bad/30 text-bad hover:bg-bad/5"
                            : rating === "good"
                              ? "border-good/30 text-good hover:bg-good/5"
                              : "border-border text-foreground hover:bg-background"
                        }`}
                      >
                        <span>{SRS_RATING_LABELS_KO[rating]}</span>
                        <span className="mt-0.5 text-[11px] font-normal text-muted">
                          {previews[rating]}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="py-16 text-center space-y-3">
            <p className="font-serif text-lg font-bold text-foreground">
              {completedCount > 0
                ? `오늘 복습 ${completedCount}장을 마쳤어요`
                : "지금 복습할 단어가 없어요"}
            </p>
            <p className="text-xs text-muted">
              글을 읽다가 남기고 싶은 단어를 드래그해 추가해 보세요.
            </p>
            <div className="pt-2">
              <Link
                href="/today"
                className="text-xs font-semibold text-accent underline underline-offset-4"
              >
                오늘 화면으로 →
              </Link>
            </div>
          </div>
        )
      ) : allCards.length === 0 ? (
        <p className="py-16 text-center text-xs text-muted">저장된 카드가 없어요.</p>
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/70">
          {allCards.map((card) => (
            <li key={card.id} className="py-3.5 text-xs space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-serif text-base font-bold text-foreground">
                  {card.frontText}
                </p>
                <div className="flex shrink-0 items-center gap-3 text-[11px] text-muted">
                  <span>
                    {LANGUAGE_LABELS_KO[card.language]} ·{" "}
                    {card.reps === 0 ? "새 카드" : formatIntervalKo(card.intervalDays)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(card.id)}
                    className="hover:text-bad"
                  >
                    삭제
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-line text-muted">{card.backText}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
