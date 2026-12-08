"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  buildQuoteAnchor,
  resolveQuoteRange,
  segmentParagraphHighlights,
  type QuoteAnchor,
} from "@/domain/anchors";
import {
  ANNOTATION_KIND_LABELS_KO,
  CARD_TYPE_LABELS_KO,
  LANGUAGE_LABELS_KO,
  LANGUAGE_SHORT,
  OUTPUT_TYPE_LABELS_KO,
  SOURCE_TYPE_LABELS_KO,
  type Annotation,
  type AnnotationKind,
  type Article,
  type Language,
  type OutputType,
  type OutputWithFeedback,
  type SrsCard,
} from "@/domain/schemas";
import { estimateReadingMinutes, extractContextSentence } from "@/domain/text";
import {
  addAnnotationAction,
  deleteAnnotationAction,
  deleteArticleAction,
  deleteCardAction,
  quickCreateVocabCardAction,
  submitOutputAndGradeAction,
  updateParagraphAction,
} from "@/server/actions";

const HIGHLIGHT_CLASSES: Record<AnnotationKind, string> = {
  thought:
    "bg-amber-500/20 decoration-amber-600/60 underline decoration-2 underline-offset-4 rounded-xs px-0.5",
  question:
    "bg-sky-500/20 decoration-sky-600/60 underline decoration-2 underline-offset-4 rounded-xs px-0.5",
  counter:
    "bg-rose-500/20 decoration-rose-600/60 underline decoration-2 underline-offset-4 rounded-xs px-0.5",
};

const NOTE_BADGE_CLASSES: Record<AnnotationKind, string> = {
  thought: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  question: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  counter: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
};

const DRAFT_CHANGE_EVENT = "margin:draft-change";

function getDraftStorageKey(articleId: string, outputType: OutputType, lang: Language): string {
  return `margin:draft:v1:${articleId}:${outputType}:${lang}`;
}

function subscribeDraftStore(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(DRAFT_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(DRAFT_CHANGE_EVENT, onStoreChange);
  };
}

function readDraftFromStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function ReaderWorkspace({
  initialArticle,
  initialAnnotations,
  initialOutputs,
  initialCards,
}: {
  initialArticle: Article;
  initialAnnotations: Annotation[];
  initialOutputs: OutputWithFeedback[];
  initialCards: SrsCard[];
}) {
  const router = useRouter();
  const paragraphRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const feedbackRef = useRef<HTMLElement | null>(null);

  const [article, setArticle] = useState(initialArticle);
  const [annotations, setAnnotations] = useState(initialAnnotations);
  const [outputs, setOutputs] = useState(initialOutputs);
  const [cards, setCards] = useState(initialCards);

  // Quiet top menu & paragraph edit mode
  const [menuOpen, setMenuOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editingParaIdx, setEditingParaIdx] = useState<number | null>(null);
  const [editingParaText, setEditingParaText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteArticle, setConfirmDeleteArticle] = useState(false);

  // Drag/selection pill & minimal inline note composer
  const [selection, setSelection] = useState<{
    paragraphIndex: number;
    anchor: QuoteAnchor;
  } | null>(null);
  const [noteComposer, setNoteComposer] = useState<{
    paragraphIndex: number;
    anchor: QuoteAnchor;
    kind: AnnotationKind;
    note: string;
  } | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [savingVocab, setSavingVocab] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // 1-tap card toast state
  const [cardToast, setCardToast] = useState<{
    cardId: string;
    term: string;
    meaning: string;
  } | null>(null);

  // Focused writing sheet & local draft auto-save
  const [sheetOpen, setSheetOpen] = useState(false);
  const [outputType, setOutputType] = useState<OutputType>("thesis");
  const [outputLanguage, setOutputLanguage] = useState<Language>(initialArticle.language);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const draftKey = getDraftStorageKey(article.id, outputType, outputLanguage);
  const outputContent = useSyncExternalStore(
    subscribeDraftStore,
    () => readDraftFromStorage(draftKey),
    () => "",
  );
  const hasSavedDraft = outputContent.trim().length > 0;

  const readingMinutes = estimateReadingMinutes(article.paragraphs, article.language);
  const latestOutput = outputs[0] ?? null;

  // Support mobile handle-drag text selection reliably via debounced selectionchange
  useEffect(() => {
    if (editMode) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    function syncSelection() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const selectedRaw = sel.toString().trim();
      if (!selectedRaw || selectedRaw.length > 320) return;
      const anchorNode = sel.anchorNode;
      if (!anchorNode) return;

      const pIdx = paragraphRefs.current.findIndex((el) => el?.contains(anchorNode));
      if (pIdx < 0) return;

      const paragraph = article.paragraphs[pIdx] ?? "";
      const idx = paragraph.indexOf(selectedRaw);
      const anchor: QuoteAnchor =
        idx >= 0
          ? buildQuoteAnchor(paragraph, idx, idx + selectedRaw.length)
          : { quoteText: selectedRaw, prefixText: "", suffixText: "" };

      setInlineError(null);
      setSelection({ paragraphIndex: pIdx, anchor });
    }

    function onSelectionChange() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(syncSelection, 180);
    }

    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("selectionchange", onSelectionChange);
    };
  }, [article.paragraphs, editMode]);

  // Auto-dismiss vocab toast after 6 seconds
  useEffect(() => {
    if (!cardToast) return;
    const t = setTimeout(() => setCardToast(null), 6000);
    return () => clearTimeout(t);
  }, [cardToast]);

  function updateDraftContent(next: string, targetKey = draftKey) {
    try {
      if (next.length > 0) {
        window.localStorage.setItem(targetKey, next);
      } else {
        window.localStorage.removeItem(targetKey);
      }
      window.dispatchEvent(new Event(DRAFT_CHANGE_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }

  function clearSavedDraft(type: OutputType, lang: Language) {
    try {
      window.localStorage.removeItem(getDraftStorageKey(article.id, type, lang));
      window.dispatchEvent(new Event(DRAFT_CHANGE_EVENT));
    } catch {
      // Ignore
    }
  }

  async function handleOneTapVocabSave() {
    if (!selection || savingVocab) return;
    const { paragraphIndex, anchor } = selection;
    const paragraph = article.paragraphs[paragraphIndex] ?? "";
    const term = anchor.quoteText.trim();
    if (!term) return;

    setSavingVocab(true);
    setInlineError(null);
    const res = await quickCreateVocabCardAction({
      articleId: article.id,
      term,
      contextSentence: extractContextSentence(paragraph, term),
      articleLanguage: article.language,
    });
    setSavingVocab(false);

    if (!res.ok) {
      setInlineError(res.error);
      return;
    }

    setCards((prev) => [res.data.card, ...prev]);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
    setCardToast({
      cardId: res.data.card.id,
      term: res.data.card.frontText,
      meaning: res.data.meaningPreview,
    });
  }

  async function handleUndoToastCard() {
    if (!cardToast) return;
    const targetId = cardToast.cardId;
    setCardToast(null);
    const res = await deleteCardAction(targetId);
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== targetId));
    }
  }

  function handleOpenNoteFromSelection() {
    if (!selection) return;
    setNoteComposer({
      paragraphIndex: selection.paragraphIndex,
      anchor: selection.anchor,
      kind: "thought",
      note: "",
    });
    setSelection(null);
    setInlineError(null);
    window.getSelection()?.removeAllRanges();
  }

  async function handleSaveNote() {
    if (!noteComposer) return;
    setSavingNote(true);
    setInlineError(null);
    const res = await addAnnotationAction({
      articleId: article.id,
      paragraphIndex: noteComposer.paragraphIndex,
      quoteText: noteComposer.anchor.quoteText,
      prefixText: noteComposer.anchor.prefixText,
      suffixText: noteComposer.anchor.suffixText,
      kind: noteComposer.kind,
      note: noteComposer.note,
    });
    setSavingNote(false);
    if (!res.ok) {
      setInlineError(res.error);
      return;
    }
    setAnnotations((prev) => [...prev, res.data]);
    setNoteComposer(null);
  }

  async function handleDeleteNote(annotationId: string) {
    const res = await deleteAnnotationAction({ annotationId, articleId: article.id });
    if (res.ok) {
      setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
    }
  }

  async function handleSaveParagraphEdit() {
    if (editingParaIdx === null) return;
    setSavingEdit(true);
    setInlineError(null);
    const res = await updateParagraphAction({
      articleId: article.id,
      paragraphIndex: editingParaIdx,
      text: editingParaText,
    });
    setSavingEdit(false);
    if (!res.ok) {
      setInlineError(res.error);
      return;
    }
    setArticle((prev) => ({ ...prev, paragraphs: res.data.paragraphs }));
    setEditingParaIdx(null);
  }

  async function handleGradeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGrading(true);
    setGradeError(null);
    const submittedType = outputType;
    const submittedLang = outputLanguage;

    const res = await submitOutputAndGradeAction({
      articleId: article.id,
      outputType: submittedType,
      outputLanguage: submittedLang,
      content: outputContent,
    });
    setGrading(false);
    if (!res.ok) {
      setGradeError(res.error);
      return;
    }

    setOutputs((prev) => [res.data, ...prev]);
    clearSavedDraft(submittedType, submittedLang);
    setSheetOpen(false);
    router.refresh();
    setTimeout(() => {
      feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  async function handleDeleteArticle() {
    const res = await deleteArticleAction(article.id);
    if (res.ok) {
      router.push("/today");
    }
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between text-xs text-muted">
        <Link href="/today" className="py-1 font-medium hover:text-foreground">
          ← 오늘
        </Link>

        <div className="relative flex items-center gap-2">
          {editMode && (
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                setEditingParaIdx(null);
              }}
              className="rounded-lg bg-foreground px-2.5 py-1 font-semibold text-background"
            >
              오타 다듬기 완료
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setConfirmDeleteArticle(false);
            }}
            aria-label="글 관리 메뉴"
            className="rounded-lg border border-border bg-surface px-2.5 py-1 font-medium text-muted hover:text-foreground"
          >
            ⋯ 관리
          </button>

          {menuOpen && (
            <div className="absolute top-9 right-0 z-30 w-48 rounded-xl border border-border bg-surface p-1.5 shadow-lg space-y-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setEditMode((v) => !v);
                  setEditingParaIdx(null);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left font-medium text-foreground hover:bg-surface-subtle"
              >
                {editMode ? "오타 다듬기 끄기" : "본문 오타 다듬기"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNoteComposer({
                    paragraphIndex: 0,
                    anchor: { quoteText: "", prefixText: "", suffixText: "" },
                    kind: "thought",
                    note: "",
                  });
                  setMenuOpen(false);
                }}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left font-medium text-foreground hover:bg-surface-subtle"
              >
                글 전체 여백 메모 추가
              </button>
              {!confirmDeleteArticle ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteArticle(true)}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left font-medium text-bad hover:bg-bad/10"
                >
                  이 글 삭제하기
                </button>
              ) : (
                <div className="flex items-center justify-between rounded-lg bg-bad/10 px-2.5 py-1.5">
                  <span className="font-semibold text-bad">삭제할까요?</span>
                  <button
                    type="button"
                    onClick={handleDeleteArticle}
                    className="rounded-md bg-bad px-2 py-1 font-semibold text-white"
                  >
                    확인
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 1-Tap AI Card Saved Toast */}
      {cardToast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-accent/35 bg-surface px-4 py-3 text-xs shadow-sm"
        >
          <div className="min-w-0">
            <span className="font-semibold text-accent">단어장 저장 · </span>
            <span className="font-serif font-bold text-foreground">{cardToast.term}</span>
            <span className="ml-1.5 text-muted">— {cardToast.meaning}</span>
          </div>
          <button
            type="button"
            onClick={handleUndoToastCard}
            className="shrink-0 font-semibold text-muted underline underline-offset-4 hover:text-bad"
          >
            실행 취소
          </button>
        </div>
      )}

      {/* Clean Editorial Header */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-foreground">
            {LANGUAGE_SHORT[article.language]} · {LANGUAGE_LABELS_KO[article.language]}
          </span>
          <span>
            약 {readingMinutes}분 · {article.paragraphs.length}문단
          </span>
          {(article.sourceLabel || article.sourceType !== "paste") && (
            <span>· {article.sourceLabel || SOURCE_TYPE_LABELS_KO[article.sourceType]}</span>
          )}
          {article.sourceUrl && (
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline underline-offset-4"
            >
              원문 ↗
            </a>
          )}
        </div>

        <h1 className="font-serif text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-[28px]">
          {article.title}
        </h1>

        {annotations.length === 0 && cards.length === 0 && !editMode && (
          <p className="text-xs text-muted">
            문장이나 낯선 단어를 드래그하면 여백 메모와 AI 단어장을 원탭으로 남길 수 있어요.
          </p>
        )}
        {editMode && (
          <p className="rounded-xl bg-accent/10 px-3.5 py-2 text-xs font-medium text-accent">
            다듬을 문단을 눌러 오타를 수정해 주세요. 기존 밑줄·메모 위치는 그대로 유지돼요.
          </p>
        )}
      </header>

      {/* Pure Book-Like Reader */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div className="space-y-6 border-l-2 border-accent/30 pl-4 sm:pl-6">
          {article.paragraphs.map((para, pIdx) => {
            const paraAnnotations = annotations.filter((a) => a.paragraphIndex === pIdx);
            const spans = paraAnnotations
              .map((a) => {
                if (!a.quoteText) return null;
                const resolved = resolveQuoteRange(para, {
                  quoteText: a.quoteText,
                  prefixText: a.prefixText,
                  suffixText: a.suffixText,
                });
                return resolved ? { id: a.id, kind: a.kind, ...resolved } : null;
              })
              .filter((s): s is NonNullable<typeof s> => s !== null);

            const segments = segmentParagraphHighlights(para, spans);
            const selectedHere = selection?.paragraphIndex === pIdx ? selection : null;
            const composingNoteHere = noteComposer?.paragraphIndex === pIdx ? noteComposer : null;
            const editingHere = editMode && editingParaIdx === pIdx;

            return (
              <div key={pIdx} className="space-y-2.5">
                {editingHere ? (
                  <div className="space-y-2 rounded-xl border border-accent/40 bg-background p-3">
                    <textarea
                      rows={4}
                      value={editingParaText}
                      onChange={(e) => setEditingParaText(e.target.value)}
                      className="w-full rounded-lg border border-border bg-surface p-2.5 font-serif text-sm leading-relaxed text-foreground focus:border-accent focus:outline-none"
                    />
                    <div className="flex justify-end gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setEditingParaIdx(null)}
                        className="min-h-8 rounded-lg px-3 text-muted"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={handleSaveParagraphEdit}
                        className="min-h-8 rounded-lg bg-foreground px-3.5 font-semibold text-background disabled:opacity-60"
                      >
                        {savingEdit ? "저장 중…" : "문단 저장"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p
                    ref={(el) => {
                      paragraphRefs.current[pIdx] = el;
                    }}
                    onClick={() => {
                      if (editMode) {
                        setEditingParaIdx(pIdx);
                        setEditingParaText(para);
                      }
                    }}
                    className={`font-serif text-[16.5px] leading-[1.92] text-foreground selection:bg-accent/20 ${
                      editMode
                        ? "cursor-pointer rounded-lg p-1.5 -m-1.5 transition-colors hover:bg-accent/10"
                        : ""
                    }`}
                  >
                    {segments.map((seg, sIdx) =>
                      seg.highlight ? (
                        <mark
                          key={sIdx}
                          className={`bg-transparent text-foreground ${HIGHLIGHT_CLASSES[seg.highlight.kind]}`}
                        >
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={sIdx}>{seg.text}</span>
                      ),
                    )}
                  </p>
                )}

                {/* Compact Selection Action Pill (only visible when user drags text here) */}
                {selectedHere && !composingNoteHere && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-background px-3 py-2 text-xs shadow-xs">
                    <span className="max-w-[46%] truncate font-serif text-muted">
                      “{selectedHere.anchor.quoteText}”
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleOpenNoteFromSelection}
                        className="min-h-8 rounded-lg border border-border bg-surface px-2.5 font-semibold text-foreground hover:border-accent/50"
                      >
                        여백 메모
                      </button>
                      <button
                        type="button"
                        disabled={savingVocab}
                        onClick={handleOneTapVocabSave}
                        className="min-h-8 rounded-lg bg-accent px-2.5 font-semibold text-accent-foreground disabled:opacity-60"
                      >
                        {savingVocab ? "AI 뜻 저장 중…" : "AI 단어장"}
                      </button>
                      <button
                        type="button"
                        aria-label="선택 닫기"
                        onClick={() => {
                          setSelection(null);
                          window.getSelection()?.removeAllRanges();
                        }}
                        className="min-h-8 px-1.5 text-muted hover:text-foreground"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}

                {/* Minimal Inline Margin Note Composer */}
                {composingNoteHere && (
                  <div className="space-y-2.5 rounded-xl border border-accent/40 bg-background p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        {(["thought", "question", "counter"] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setNoteComposer({ ...composingNoteHere, kind: k })}
                            className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                              composingNoteHere.kind === k
                                ? "bg-foreground text-background"
                                : "bg-surface text-muted"
                            }`}
                          >
                            {ANNOTATION_KIND_LABELS_KO[k]}
                          </button>
                        ))}
                      </div>
                      {composingNoteHere.anchor.quoteText && (
                        <span className="max-w-[45%] truncate font-serif text-muted">
                          “{composingNoteHere.anchor.quoteText}”
                        </span>
                      )}
                    </div>

                    <textarea
                      rows={2}
                      autoFocus
                      value={composingNoteHere.note}
                      onChange={(e) =>
                        setNoteComposer({ ...composingNoteHere, note: e.target.value })
                      }
                      placeholder="떠오른 생각, 의문, 혹은 반론을 짧게 남겨 두세요."
                      className="w-full rounded-lg border border-border bg-surface p-2.5 text-xs leading-relaxed text-foreground focus:border-accent focus:outline-none"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setNoteComposer(null)}
                        className="min-h-8 rounded-lg px-2.5 text-muted"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        disabled={savingNote}
                        onClick={handleSaveNote}
                        className="min-h-8 rounded-lg bg-accent px-3.5 font-semibold text-accent-foreground disabled:opacity-60"
                      >
                        {savingNote ? "저장 중…" : "메모 남기기"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Saved Margin Notes */}
                {paraAnnotations.length > 0 && (
                  <div className="space-y-1.5 pt-0.5">
                    {paraAnnotations.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl border border-border/80 bg-background/75 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${NOTE_BADGE_CLASSES[ann.kind]}`}
                            >
                              {ANNOTATION_KIND_LABELS_KO[ann.kind]}
                            </span>
                            {ann.quoteText && (
                              <span className="truncate font-serif text-muted">
                                “{ann.quoteText}”
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(ann.id)}
                            className="shrink-0 text-[11px] text-muted hover:text-bad"
                          >
                            삭제
                          </button>
                        </div>
                        <p className="mt-1 leading-relaxed text-foreground">{ann.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {inlineError && <p className="mt-4 text-xs text-bad">{inlineError}</p>}
      </section>

      {/* Quiet Collapsible Vocab Drawer */}
      {cards.length > 0 && (
        <details className="rounded-2xl border border-border bg-surface px-5 py-3.5 text-xs">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-foreground">
            <span>이 글에서 담은 단어 카드 ({cards.length}장)</span>
            <span className="text-accent">펼쳐보기</span>
          </summary>
          <ul className="mt-3 divide-y divide-border">
            {cards.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="space-y-0.5">
                  <p className="font-serif text-sm font-bold text-foreground">{c.frontText}</p>
                  <p className="whitespace-pre-line text-muted">{c.backText}</p>
                </div>
                <span className="shrink-0 rounded-md bg-surface-subtle px-1.5 py-0.5 text-[11px] text-muted">
                  {CARD_TYPE_LABELS_KO[c.cardType]}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 pt-2 border-t border-border text-right">
            <Link href="/review" className="font-semibold text-accent underline underline-offset-4">
              복습 덱으로 이동 →
            </Link>
          </div>
        </details>
      )}

      {/* Streamlined Feedback Card (Shown only after at least one submission) */}
      {latestOutput && (
        <section
          ref={feedbackRef}
          className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-foreground px-2 py-0.5 font-semibold text-background">
                {OUTPUT_TYPE_LABELS_KO[latestOutput.outputType]}
              </span>
              <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-foreground">
                {LANGUAGE_SHORT[article.language]} → {LANGUAGE_SHORT[latestOutput.outputLanguage]}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const retryKey = getDraftStorageKey(
                  article.id,
                  latestOutput.outputType,
                  latestOutput.outputLanguage,
                );
                setOutputType(latestOutput.outputType);
                setOutputLanguage(latestOutput.outputLanguage);
                updateDraftContent(latestOutput.content, retryKey);
                setSheetOpen(true);
              }}
              className="font-semibold text-accent underline underline-offset-4"
            >
              이 문장 다듬어 다시 채점받기
            </button>
          </div>

          <blockquote className="rounded-xl bg-background p-3.5 text-sm leading-relaxed text-foreground">
            {latestOutput.content}
          </blockquote>

          {latestOutput.feedback && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-xs text-muted">내용 이해</p>
                  <p className="mt-0.5 font-serif text-2xl font-bold text-foreground">
                    {latestOutput.feedback.comprehensionScore}
                    <span className="ml-0.5 text-xs font-normal text-muted">/ 100</span>
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-xs text-muted">
                    언어 표현 ({LANGUAGE_LABELS_KO[latestOutput.outputLanguage]})
                  </p>
                  <p className="mt-0.5 font-serif text-2xl font-bold text-foreground">
                    {latestOutput.feedback.expressionScore}
                    <span className="ml-0.5 text-xs font-normal text-muted">/ 100</span>
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-foreground">
                {latestOutput.feedback.coachingKo}
              </p>

              {latestOutput.feedback.rewrites[0] && (
                <div className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-muted">자연스러운 표현 제안</p>
                  <p className="text-muted line-through">
                    {latestOutput.feedback.rewrites[0].original}
                  </p>
                  <p className="font-semibold text-good">
                    → {latestOutput.feedback.rewrites[0].improved}
                  </p>
                  <p className="text-muted">{latestOutput.feedback.rewrites[0].reasonKo}</p>
                </div>
              )}

              {/* Progressive Disclosure for Full Rubric, Missed Points, Previous Tries & Reference Summary */}
              <details className="rounded-xl border border-border bg-background px-4 py-3 text-xs">
                <summary className="cursor-pointer font-semibold text-muted hover:text-foreground">
                  세부 채점표 · 놓친 포인트 · 기준 요약 보기
                </summary>
                <div className="mt-3 space-y-3 pt-2 border-t border-border">
                  <p className="text-muted">
                    세부 점수: 핵심 {latestOutput.feedback.rubricBreakdown.coreCoverage}/5 · 정확성{" "}
                    {latestOutput.feedback.rubricBreakdown.accuracy}/5 · 간결성{" "}
                    {latestOutput.feedback.rubricBreakdown.conciseness}/5 · 문법{" "}
                    {latestOutput.feedback.rubricBreakdown.grammar}/5 · 자연스러움{" "}
                    {latestOutput.feedback.rubricBreakdown.naturalness}/5
                  </p>

                  {latestOutput.feedback.strengthsKo.length > 0 && (
                    <div>
                      <p className="font-semibold text-good">잘 짚은 점</p>
                      <ul className="mt-1 list-disc pl-4 space-y-1 text-foreground">
                        {latestOutput.feedback.strengthsKo.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {latestOutput.feedback.missedPointsKo.length > 0 && (
                    <div>
                      <p className="font-semibold text-accent">보완하면 좋을 핵심</p>
                      <ul className="mt-1 list-disc pl-4 space-y-1 text-foreground">
                        {latestOutput.feedback.missedPointsKo.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {latestOutput.feedback.rewrites.slice(1).map((rw, idx) => (
                    <div key={idx} className="rounded-lg bg-surface p-2.5 space-y-1">
                      <p className="text-muted line-through">{rw.original}</p>
                      <p className="font-semibold text-good">→ {rw.improved}</p>
                      <p className="text-muted">{rw.reasonKo}</p>
                    </div>
                  ))}

                  {article.referencePoints && (
                    <div className="rounded-lg bg-surface p-3 space-y-1.5 text-muted leading-relaxed">
                      <p>
                        <strong className="text-foreground">중심 주장: </strong>
                        {article.referencePoints.centralThesis}
                      </p>
                      <p>
                        <strong className="text-foreground">기준 요약: </strong>
                        {article.referencePoints.modelSummary}
                      </p>
                    </div>
                  )}

                  {outputs.length > 1 && (
                    <div className="space-y-2 pt-1">
                      <p className="font-semibold text-foreground">
                        이전 제출 기록 ({outputs.length - 1}회)
                      </p>
                      {outputs.slice(1).map((prevOut) => (
                        <div key={prevOut.id} className="rounded-lg bg-surface p-2.5 space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-muted">
                            <span>
                              {OUTPUT_TYPE_LABELS_KO[prevOut.outputType]} (
                              {LANGUAGE_SHORT[prevOut.outputLanguage]})
                            </span>
                            {prevOut.feedback && (
                              <span>
                                이해 {prevOut.feedback.comprehensionScore} · 표현{" "}
                                {prevOut.feedback.expressionScore}
                              </span>
                            )}
                          </div>
                          <p className="text-foreground">{prevOut.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            </>
          )}
        </section>
      )}

      {/* Sticky Single-Action Writing Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 text-xs text-muted">
            {latestOutput?.feedback ? (
              <span>
                이해 <strong className="text-foreground">{latestOutput.feedback.comprehensionScore}</strong> · 표현{" "}
                <strong className="text-foreground">{latestOutput.feedback.expressionScore}</strong>
              </span>
            ) : hasSavedDraft ? (
              <span className="text-accent font-medium">작성 중인 초안이 저장되어 있어요</span>
            ) : (
              <span className="truncate">다 읽었다면 한 줄로 핵심을 남겨 보세요</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            {latestOutput ? "다시 쓰기 · 요약 확장" : "한 줄 핵심 적기"}
          </button>
        </div>
      </div>

      {/* Focused Writing Bottom Sheet */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !grading) setSheetOpen(false);
          }}
        >
          <div className="w-full max-w-2xl rounded-t-3xl border border-border bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg font-bold text-foreground">
                  내 언어로 정리하기
                </h2>
                <p className="text-[11px] text-muted">
                  {hasSavedDraft ? "초안 자동 저장됨" : "원문을 보지 않고 떠오르는 핵심을 적어 보세요"}
                </p>
              </div>
              <button
                type="button"
                disabled={grading}
                onClick={() => setSheetOpen(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-muted hover:text-foreground"
              >
                닫기
              </button>
            </div>

            <form onSubmit={handleGradeSubmit} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="inline-flex rounded-xl border border-border bg-background p-1">
                  {(["thesis", "summary"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setOutputType(t)}
                      className={`min-h-8 rounded-lg px-3 font-semibold transition-colors ${
                        outputType === t
                          ? "bg-foreground text-background"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {OUTPUT_TYPE_LABELS_KO[t]}
                    </button>
                  ))}
                </div>

                <div className="inline-flex rounded-xl border border-border bg-background p-1">
                  {(["ko", "en", "ja"] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setOutputLanguage(lang)}
                      className={`min-h-8 rounded-lg px-2.5 font-semibold transition-colors ${
                        outputLanguage === lang
                          ? "bg-accent text-accent-foreground"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {LANGUAGE_LABELS_KO[lang]}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={outputType === "thesis" ? 3 : 6}
                autoFocus
                value={outputContent}
                onChange={(e) => updateDraftContent(e.target.value)}
                placeholder={
                  outputType === "thesis"
                    ? `${LANGUAGE_LABELS_KO[outputLanguage]}로 이 글의 핵심 주장을 한 문장으로 적어 보세요.`
                    : `${LANGUAGE_LABELS_KO[outputLanguage]}로 중심 주장과 핵심 논거를 3~5문장으로 요약해 보세요.`
                }
                className="w-full rounded-xl border border-border bg-background p-3.5 text-sm leading-relaxed text-foreground placeholder:text-muted/65 focus:border-accent focus:outline-none"
              />

              {gradeError && (
                <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-2.5 text-xs text-bad">
                  {gradeError}
                </p>
              )}

              <button
                type="submit"
                disabled={grading}
                className="flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {grading ? "채점하는 중…" : "제출하고 AI 피드백 받기"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
