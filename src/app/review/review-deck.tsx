"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CARD_TYPE_LABELS_KO,
  LANGUAGE_LABELS_KO,
  LANGUAGE_SHORT,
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

  // Quick manual add state
  const [adding, setAdding] = useState(false);
  const [frontText, setFrontText] = useState("");
  const [backText, setBackText] = useState("");
  const [contextSentence, setContextSentence] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const [cardType, setCardType] = useState<CardType>("word");
  const [error, setError] = useState<string | null>(null);

  const currentCard = queue[0] ?? null;

  async function handleRate(rating: SrsRating) {
    if (!currentCard || submitting) return;
    setSubmitting(true);
    const res = await reviewCardAction({ cardId: currentCard.id, rating });
    setSubmitting(false);
    setRevealed(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    const updated = res.data;
    setAllCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));

    if (rating === "again") {
      // Re-queue at end of today's deck for immediate reinforcement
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
    const res = await createCardAction({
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
    const res = await deleteCardAction(cardId);
    if (res.ok) {
      setAllCards((prev) => prev.filter((c) => c.id !== cardId));
      setQueue((prev) => prev.filter((c) => c.id !== cardId));
    }
  }

  const previews = currentCard ? previewIntervalsKo(currentCard) : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setTab("session")}
            className={`min-h-9 rounded-lg px-3.5 text-xs font-semibold ${
              tab === "session" ? "bg-foreground text-background" : "text-muted"
            }`}
          >
            오늘 복습 ({queue.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("manage")}
            className={`min-h-9 rounded-lg px-3.5 text-xs font-semibold ${
              tab === "manage" ? "bg-foreground text-background" : "text-muted"
            }`}
          >
            전체 카드 ({allCards.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="min-h-9 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-foreground hover:border-accent/50"
        >
          {adding ? "닫기" : "+ 카드 직접 추가"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-bad/10 px-4 py-2.5 text-xs text-bad">
          {error}
        </p>
      )}

      {adding && (
        <form
          onSubmit={handleManualAdd}
          className="rounded-2xl border border-border bg-surface p-5 space-y-3"
        >
          <div className="flex gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="min-h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
            >
              {(["ko", "en", "ja"] as const).map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_LABELS_KO[l]}
                </option>
              ))}
            </select>
            <select
              value={cardType}
              onChange={(e) => setCardType(e.target.value as CardType)}
              className="min-h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
            >
              {(["word", "expression", "concept"] as const).map((ct) => (
                <option key={ct} value={ct}>
                  {CARD_TYPE_LABELS_KO[ct]}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={frontText}
            onChange={(e) => setFrontText(e.target.value)}
            placeholder="앞면: 단어 · 표현 · 핵심 개념"
            className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
          />
          <textarea
            rows={2}
            value={backText}
            onChange={(e) => setBackText(e.target.value)}
            placeholder="뒷면: 뜻 · 어감 · 내 말로 정리한 설명"
            className="w-full rounded-xl border border-border bg-background p-3 text-sm"
          />
          <input
            type="text"
            value={contextSentence}
            onChange={(e) => setContextSentence(e.target.value)}
            placeholder="문맥 예문 (선택)"
            className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-xs"
          />
          <button
            type="submit"
            className="min-h-11 w-full rounded-xl bg-accent text-xs font-semibold text-accent-foreground"
          >
            복습 카드 추가하기
          </button>
        </form>
      )}

      {tab === "session" ? (
        currentCard ? (
          <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-muted">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-foreground">
                  {LANGUAGE_SHORT[currentCard.language]}
                </span>
                <span>{CARD_TYPE_LABELS_KO[currentCard.cardType]}</span>
              </div>
              <span>남은 카드 {queue.length}장</span>
            </div>

            <div className="py-4 text-center space-y-4">
              <p className="font-serif text-3xl font-bold text-foreground">
                {currentCard.frontText}
              </p>
              {currentCard.contextSentence && (
                <p className="mx-auto max-w-md rounded-xl bg-background px-4 py-3 font-serif text-sm leading-relaxed text-muted">
                  “{currentCard.contextSentence}”
                </p>
              )}
              {currentCard.articleId && currentCard.articleTitle && (
                <p className="text-xs text-muted">
                  출처:{" "}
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
                className="flex min-h-12 w-full items-center justify-center rounded-xl bg-foreground text-sm font-semibold text-background"
              >
                뜻 확인하기
              </button>
            ) : (
              <div className="space-y-5 border-t border-border pt-5">
                <div className="rounded-xl bg-background p-4 text-center">
                  <p className="whitespace-pre-line text-base leading-relaxed font-medium text-foreground">
                    {currentCard.backText}
                  </p>
                </div>

                {previews && (
                  <div className="grid grid-cols-4 gap-2">
                    {(["again", "hard", "good", "easy"] as const).map((rating) => (
                      <button
                        key={rating}
                        type="button"
                        disabled={submitting}
                        onClick={() => handleRate(rating)}
                        className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          rating === "again"
                            ? "border-bad/30 bg-bad/10 text-bad"
                            : rating === "good"
                              ? "border-good/30 bg-good/10 text-good"
                              : "border-border bg-background text-foreground"
                        }`}
                      >
                        <span>{SRS_RATING_LABELS_KO[rating]}</span>
                        <span className="mt-0.5 text-[11px] font-normal opacity-80">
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
          <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-3">
            <p className="font-serif text-xl font-bold text-foreground">
              {completedCount > 0
                ? `오늘 복습 ${completedCount}장을 모두 마쳤어요`
                : "지금 복습할 카드가 없어요"}
            </p>
            <p className="text-sm text-muted">
              글을 읽다가 낯선 단어나 마음에 드는 표현을 만나면 리더에서 바로 카드로 담아 두세요.
            </p>
            <div className="pt-2">
              <Link
                href="/today"
                className="inline-flex min-h-11 items-center rounded-xl bg-foreground px-5 text-xs font-semibold text-background"
              >
                오늘의 읽기로 돌아가기
              </Link>
            </div>
          </div>
        )
      ) : allCards.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
          아직 저장된 카드가 없어요.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {allCards.map((card) => (
            <li
              key={card.id}
              className="rounded-2xl border border-border bg-surface p-4 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold text-foreground">
                    {LANGUAGE_SHORT[card.language]}
                  </span>
                  <span className="text-muted">{CARD_TYPE_LABELS_KO[card.cardType]}</span>
                  <span className="text-muted">
                    · 간격 {card.reps === 0 ? "새 카드" : formatIntervalKo(card.intervalDays)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(card.id)}
                  className="text-muted hover:text-bad"
                >
                  삭제
                </button>
              </div>
              <p className="font-serif text-base font-bold text-foreground">{card.frontText}</p>
              <p className="whitespace-pre-line text-muted">{card.backText}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
