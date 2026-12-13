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
  JAPANESE_STUDY_CATEGORY_LABELS_KO,
  LANGUAGE_LABELS_KO,
  OUTPUT_TYPE_LABELS_KO,
  type Annotation,
  type AnnotationKind,
  type Article,
  type JapaneseStudy,
  type JapaneseStudyCategory,
  type JapaneseStudyItem,
  type OutputType,
  type OutputWithFeedback,
  type SrsCard,
} from "@/domain/schemas";
import { naverJaDictSearchUrl } from "@/domain/japanese-study";
import { estimateReadingMinutes, extractContextSentence } from "@/domain/text";
import {
  addAnnotationAction,
  analyzeJapaneseArticleAction,
  deleteAnnotationAction,
  deleteArticleAction,
  deleteCardAction,
  quickCreateVocabCardAction,
  saveJapaneseStudyCardsAction,
  submitOutputAndGradeAction,
  updateParagraphAction,
} from "@/server/actions";
import { ReadingTimer } from "./reading-timer";

const HIGHLIGHT_CLASSES: Record<AnnotationKind, string> = {
  thought:
    "bg-amber-500/18 decoration-amber-600/55 underline decoration-1 underline-offset-4 rounded-xs",
  question:
    "bg-sky-500/18 decoration-sky-600/55 underline decoration-1 underline-offset-4 rounded-xs",
  counter:
    "bg-rose-500/18 decoration-rose-600/55 underline decoration-1 underline-offset-4 rounded-xs",
};

const DRAFT_CHANGE_EVENT = "margin:draft-change";

const GRADING_STEPS_KO = [
  "원문의 핵심 논지와 대조하고 있어요…",
  "내용 이해와 문장 표현을 채점하고 있어요…",
  "더 명료한 한국어 다듬기 문장을 고르고 있어요…",
] as const;

function getDraftStorageKey(articleId: string, outputType: OutputType): string {
  return `margin:draft:v1:${articleId}:${outputType}:ko`;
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
  const jaStudyRef = useRef<HTMLElement | null>(null);

  const [article, setArticle] = useState(initialArticle);
  const [annotations, setAnnotations] = useState(initialAnnotations);
  const [outputs, setOutputs] = useState(initialOutputs);
  const [cards, setCards] = useState(initialCards);

  // Quiet top menu & paragraph typo edit mode
  const [menuOpen, setMenuOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editingParaIdx, setEditingParaIdx] = useState<number | null>(null);
  const [editingParaText, setEditingParaText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteArticle, setConfirmDeleteArticle] = useState(false);

  // Selection floating pill & inline margin note input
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

  // Collapsible drawers (explicit state so labels toggle accurately)
  const [showCards, setShowCards] = useState(false);
  const [showRubricDetails, setShowRubricDetails] = useState(false);

  // JLPT N1 study note state (Japanese articles only)
  const [japaneseStudy, setJapaneseStudy] = useState<JapaneseStudy | null>(
    initialArticle.japaneseStudy ?? null,
  );
  const [showJaStudy, setShowJaStudy] = useState(false);
  const [analyzingJa, setAnalyzingJa] = useState(false);
  const [jaFilter, setJaFilter] = useState<"all" | JapaneseStudyCategory>("all");
  const [jaError, setJaError] = useState<string | null>(null);
  const [savingStudyKey, setSavingStudyKey] = useState<string | null>(null);
  const [savingAllStudy, setSavingAllStudy] = useState(false);

  // Fixed floating toast (zero layout shift)
  const [cardToast, setCardToast] = useState<{
    cardId: string | null;
    term: string;
    meaning: string;
  } | null>(null);

  // Focused Korean-only writing sheet, draft auto-save, and immediate inline grading progress
  const [sheetOpen, setSheetOpen] = useState(false);
  const [outputType, setOutputType] = useState<OutputType>("thesis");
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<{
    outputType: OutputType;
    content: string;
  } | null>(null);
  const [failedSubmission, setFailedSubmission] = useState<{
    outputType: OutputType;
    content: string;
    error: string;
  } | null>(null);
  const [gradingStepIdx, setGradingStepIdx] = useState(0);

  const draftKey = getDraftStorageKey(article.id, outputType);
  const outputContent = useSyncExternalStore(
    subscribeDraftStore,
    () => readDraftFromStorage(draftKey),
    () => "",
  );
  const hasSavedDraft = outputContent.trim().length > 0;

  const readingMinutes = estimateReadingMinutes(article.paragraphs, article.language);
  const latestOutput = outputs[0] ?? null;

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

  useEffect(() => {
    if (!cardToast) return;
    const t = setTimeout(() => setCardToast(null), 5500);
    return () => clearTimeout(t);
  }, [cardToast]);

  useEffect(() => {
    if (!grading) return;
    const interval = setInterval(() => {
      setGradingStepIdx((prev) => Math.min(prev + 1, GRADING_STEPS_KO.length - 1));
    }, 2200);
    return () => clearInterval(interval);
  }, [grading]);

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

  function clearSavedDraft(type: OutputType) {
    try {
      window.localStorage.removeItem(getDraftStorageKey(article.id, type));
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
    if (!cardToast || !cardToast.cardId) return;
    const targetId = cardToast.cardId;
    setCardToast(null);
    const res = await deleteCardAction(targetId);
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== targetId));
    }
  }

  async function handleAnalyzeJapanese(opts?: { scroll?: boolean; force?: boolean }) {
    if (article.language !== "ja" || analyzingJa) return;
    setJaError(null);
    setShowJaStudy(true);

    if (opts?.scroll) {
      setTimeout(() => {
        jaStudyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }

    if (japaneseStudy && !opts?.force) {
      return;
    }

    setAnalyzingJa(true);
    const res = await analyzeJapaneseArticleAction({
      articleId: article.id,
      force: opts?.force,
    });
    setAnalyzingJa(false);

    if (!res.ok) {
      setJaError(res.error);
      return;
    }
    setJapaneseStudy(res.data);
    setJaFilter("all");
  }

  async function handleAddSingleStudyItem(item: JapaneseStudyItem) {
    if (savingStudyKey || savingAllStudy) return;
    setSavingStudyKey(item.surface);
    setJaError(null);
    const res = await saveJapaneseStudyCardsAction({
      articleId: article.id,
      items: [item],
    });
    setSavingStudyKey(null);

    if (!res.ok) {
      setJaError(res.error);
      return;
    }

    const added = res.data.addedCards[0];
    if (added) {
      setCards((prev) => [added, ...prev]);
      setCardToast({
        cardId: added.id,
        term: added.frontText,
        meaning: item.meaningKo,
      });
    }
  }

  async function handleAddAllUnsavedStudyItems(unsaved: JapaneseStudyItem[]) {
    if (unsaved.length === 0 || savingAllStudy || savingStudyKey) return;
    setSavingAllStudy(true);
    setJaError(null);
    const res = await saveJapaneseStudyCardsAction({
      articleId: article.id,
      items: unsaved,
    });
    setSavingAllStudy(false);

    if (!res.ok) {
      setJaError(res.error);
      return;
    }

    if (res.data.addedCards.length > 0) {
      setCards((prev) => [...res.data.addedCards, ...prev]);
      setCardToast({
        cardId: null,
        term: `N1 표현 ${res.data.addedCards.length}개`,
        meaning: "예문과 함께 단어장에 담았어요",
      });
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

  async function runGrading(submittedType: OutputType, submittedContent: string) {
    setGrading(true);
    setGradingStepIdx(0);
    setGradeError(null);
    setFailedSubmission(null);
    setPendingSubmission({
      outputType: submittedType,
      content: submittedContent,
    });
    setSheetOpen(false);

    setTimeout(() => {
      feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);

    const res = await submitOutputAndGradeAction({
      articleId: article.id,
      outputType: submittedType,
      outputLanguage: "ko",
      content: submittedContent,
    });

    setGrading(false);
    setPendingSubmission(null);

    if (!res.ok) {
      setFailedSubmission({
        outputType: submittedType,
        content: submittedContent,
        error: res.error,
      });
      return;
    }

    setOutputs((prev) => [res.data.output, ...prev]);
    setArticle((prev) => ({ ...prev, referencePoints: res.data.referencePoints }));
    clearSavedDraft(submittedType);
    setShowRubricDetails(false);
    router.refresh();
  }

  async function handleGradeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = outputContent.trim();
    if (trimmed.length < 5) {
      setGradeError("최소 한 문장 이상 핵심 주장이나 요약을 적어 주세요.");
      return;
    }
    await runGrading(outputType, trimmed);
  }

  async function handleDeleteArticle() {
    const res = await deleteArticleAction(article.id);
    if (res.ok) {
      router.push("/today");
    }
  }

  const fb = latestOutput?.feedback ?? null;
  const topRewrite = fb?.rewrites[0] ?? null;
  const showRewriteLine =
    Boolean(topRewrite) &&
    topRewrite!.improved.trim() !== (latestOutput?.content ?? "").trim();

  const savedCardFronts = new Set(cards.map((c) => c.frontText.trim()));
  const unsavedJaItems = (japaneseStudy?.items ?? []).filter(
    (it) => !savedCardFronts.has(it.surface.trim()),
  );
  const filteredJaItems = (japaneseStudy?.items ?? []).filter(
    (it) => jaFilter === "all" || it.category === jaFilter,
  );

  return (
    <div className="space-y-8 pb-28">
      {/* Fixed Floating Vocab Toast (Zero layout shift) */}
      {cardToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-full border border-border bg-surface px-4 py-2.5 text-xs shadow-lg"
        >
          <div className="min-w-0 truncate">
            <span className="font-serif font-bold text-foreground">{cardToast.term}</span>
            <span className="ml-1.5 text-muted">{cardToast.meaning}</span>
          </div>
          {cardToast.cardId ? (
            <button
              type="button"
              onClick={handleUndoToastCard}
              className="shrink-0 text-muted underline underline-offset-4 hover:text-bad"
            >
              취소
            </button>
          ) : (
            <Link
              href="/review"
              className="shrink-0 font-semibold text-accent underline underline-offset-4"
            >
              복습 →
            </Link>
          )}
        </div>
      )}

      {/* Quiet Top Bar */}
      <div className="flex items-center justify-between text-xs text-muted">
        <Link href="/today" className="py-1 hover:text-foreground">
          ← 오늘
        </Link>

        <div className="relative flex items-center gap-3">
          {editMode && (
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                setEditingParaIdx(null);
              }}
              className="font-semibold text-accent"
            >
              다듬기 완료
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setConfirmDeleteArticle(false);
            }}
            aria-label="더보기 메뉴"
            className="px-1.5 py-1 text-base leading-none text-muted hover:text-foreground"
          >
            ⋯
          </button>

          {menuOpen && (
            <div className="absolute top-8 right-0 z-30 w-44 rounded-xl border border-border bg-surface p-1.5 shadow-lg space-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setEditMode((v) => !v);
                  setEditingParaIdx(null);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left text-foreground hover:bg-surface-subtle"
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
                className="flex w-full items-center rounded-lg px-3 py-2 text-left text-foreground hover:bg-surface-subtle"
              >
                여백 메모 추가
              </button>
              {!confirmDeleteArticle ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteArticle(true)}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-bad hover:bg-bad/10"
                >
                  글 삭제
                </button>
              ) : (
                <div className="flex items-center justify-between rounded-lg bg-bad/10 px-2.5 py-1.5">
                  <span className="font-semibold text-bad">삭제할까요?</span>
                  <button
                    type="button"
                    onClick={handleDeleteArticle}
                    className="rounded-md bg-bad px-2 py-1 font-semibold text-white"
                  >
                    삭제
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Editorial Header Directly on Paper */}
      <header className="space-y-2 border-b border-border/70 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span>{LANGUAGE_LABELS_KO[article.language]}</span>
            <span>·</span>
            <span>약 {readingMinutes}분</span>
            <span>·</span>
            <ReadingTimer
              articleId={article.id}
              language={article.language}
              readingLogs={article.readingLogs ?? []}
              onRecorded={(logs) => setArticle((prev) => ({ ...prev, readingLogs: logs }))}
            />
            {article.sourceLabel && (
              <>
                <span>·</span>
                <span>{article.sourceLabel}</span>
              </>
            )}
            {article.sourceUrl && (
              <>
                <span>·</span>
                <a
                  href={article.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent underline underline-offset-4"
                >
                  원문 ↗
                </a>
              </>
            )}
          </div>

          {article.language === "ja" && (
            <button
              type="button"
              onClick={() => void handleAnalyzeJapanese({ scroll: true })}
              className="shrink-0 font-semibold text-accent hover:underline underline-offset-4"
            >
              {analyzingJa ? "N1 분석 중…" : "N1 문법·표현 분석 ↓"}
            </button>
          )}
        </div>

        <h1
          lang={article.language}
          className="font-serif text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-[28px]">
          {article.title}
        </h1>

        {editMode && (
          <p className="pt-1 text-xs text-accent">
            수정할 문단을 눌러 오타를 다듬어 주세요.
          </p>
        )}
      </header>

      {/* Unboxed Book Typography Directly on Paper Canvas */}
      <article lang={article.language} className="space-y-6">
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
          const composingNoteHere = noteComposer?.paragraphIndex === pIdx ? noteComposer : null;
          const editingHere = editMode && editingParaIdx === pIdx;

          return (
            <div key={pIdx} className="space-y-3">
              {editingHere ? (
                <div className="space-y-2 rounded-xl border border-border bg-surface p-3">
                  <textarea
                    rows={4}
                    value={editingParaText}
                    onChange={(e) => setEditingParaText(e.target.value)}
                    className="w-full resize-none bg-transparent font-serif text-base leading-relaxed text-foreground focus:outline-none sm:text-sm"
                  />
                  <div className="flex justify-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditingParaIdx(null)}
                      className="px-2.5 py-1 text-muted"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={handleSaveParagraphEdit}
                      className="rounded-lg bg-foreground px-3 py-1 font-semibold text-background disabled:opacity-50"
                    >
                      {savingEdit ? "저장 중…" : "저장"}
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
                  className={`font-serif text-[17px] leading-[1.96] text-foreground selection:bg-accent/20 ${
                    editMode
                      ? "cursor-pointer rounded-lg p-1.5 -m-1.5 transition-colors hover:bg-surface"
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

              {/* Minimal Margin Note Composer (16px on mobile to prevent iOS auto-zoom) */}
              {composingNoteHere && (
                <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {(["thought", "question", "counter"] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setNoteComposer({ ...composingNoteHere, kind: k })}
                          className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                            composingNoteHere.kind === k
                              ? "bg-foreground text-background"
                              : "text-muted hover:text-foreground"
                          }`}
                        >
                          {ANNOTATION_KIND_LABELS_KO[k]}
                        </button>
                      ))}
                    </div>
                    {composingNoteHere.anchor.quoteText && (
                      <span className="max-w-[48%] truncate font-serif text-muted">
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
                    placeholder="떠오른 생각이나 의문, 반론을 적어 보세요"
                    className="w-full resize-none bg-transparent text-base leading-relaxed text-foreground focus:outline-none sm:text-xs"
                  />

                  <div className="flex justify-end gap-2 border-t border-border/60 pt-2">
                    <button
                      type="button"
                      onClick={() => setNoteComposer(null)}
                      className="px-2 py-1 text-muted"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={savingNote}
                      onClick={handleSaveNote}
                      className="rounded-lg bg-foreground px-3 py-1 font-semibold text-background disabled:opacity-50"
                    >
                      {savingNote ? "저장 중…" : "저장"}
                    </button>
                  </div>
                </div>
              )}

              {/* Quiet Left-Bordered Margin Notes (No full boxes) */}
              {paraAnnotations.length > 0 && (
                <div className="space-y-2 pl-1">
                  {paraAnnotations.map((ann) => (
                    <div
                      key={ann.id}
                      className="border-l-2 border-accent/45 pl-3 text-xs leading-relaxed"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-[11px] text-muted">
                        <span className="truncate">
                          <strong className="font-semibold text-accent">
                            {ANNOTATION_KIND_LABELS_KO[ann.kind]}
                          </strong>
                          {ann.quoteText ? ` · “${ann.quoteText}”` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(ann.id)}
                          className="shrink-0 hover:text-bad"
                        >
                          삭제
                        </button>
                      </div>
                      <p className="mt-0.5 text-foreground">{ann.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {inlineError && <p className="text-xs text-bad">{inlineError}</p>}
      </article>

      {/* JLPT N1 Grammar, Expressions & Vocabulary Study Section (Japanese articles only) */}
      {article.language === "ja" && (
        <section
          ref={jaStudyRef}
          className="border-t border-border/70 pt-4 text-xs"
        >
          {!showJaStudy && !analyzingJa ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void handleAnalyzeJapanese()}
                className="font-medium text-foreground hover:text-accent"
              >
                {japaneseStudy
                  ? `JLPT N1 문법 · 표현 · 어휘 ${japaneseStudy.items.length}개 · 보기`
                  : "JLPT N1 문법 · 상용 표현 · 어휘 분석하기"}
              </button>
              <button
                type="button"
                onClick={() => void handleAnalyzeJapanese()}
                className="shrink-0 font-semibold text-accent hover:underline underline-offset-4"
              >
                {japaneseStudy ? "펼치기" : "분석하기 →"}
              </button>
            </div>
          ) : analyzingJa ? (
            <div role="status" aria-live="polite" className="space-y-3 py-1">
              <div className="flex items-center gap-2 font-medium text-accent">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
                <span>JLPT N1 수준 핵심 문법과 상용 표현·어휘를 정리하고 있어요…</span>
              </div>
              <div className="space-y-2">
                <div className="h-3 w-4/5 animate-pulse rounded bg-border/70" />
                <div className="h-3 w-3/5 animate-pulse rounded bg-border/50" />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-foreground">
                    JLPT N1 문법 · 표현 · 어휘
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowJaStudy(false)}
                    className="text-muted hover:text-foreground"
                  >
                    접기
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeJapanese({ force: true })}
                    className="text-muted hover:text-foreground"
                  >
                    다시 분석
                  </button>
                </div>

                {japaneseStudy &&
                  (unsavedJaItems.length > 0 ? (
                    <button
                      type="button"
                      disabled={savingAllStudy || Boolean(savingStudyKey)}
                      onClick={() => void handleAddAllUnsavedStudyItems(unsavedJaItems)}
                      className="font-semibold text-accent underline underline-offset-4 disabled:opacity-50"
                    >
                      {savingAllStudy
                        ? "단어장에 담는 중…"
                        : `미저장 ${unsavedJaItems.length}개 모두 담기`}
                    </button>
                  ) : (
                    <span className="text-muted">모두 단어장에 담김 ✓</span>
                  ))}
              </div>

              {jaError && <p className="text-bad">{jaError}</p>}

              {japaneseStudy && (
                <>
                  <div className="flex flex-wrap items-center gap-3.5 border-b border-border/60 pb-2.5">
                    {(["all", "grammar", "expression", "word"] as const).map((cat) => {
                      const count =
                        cat === "all"
                          ? japaneseStudy.items.length
                          : japaneseStudy.items.filter((i) => i.category === cat).length;
                      if (cat !== "all" && count === 0) return null;
                      const label =
                        cat === "all" ? "전체" : JAPANESE_STUDY_CATEGORY_LABELS_KO[cat];
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setJaFilter(cat)}
                          className={
                            jaFilter === cat
                              ? "font-semibold text-foreground underline underline-offset-6"
                              : "text-muted hover:text-foreground"
                          }
                        >
                          {label} {count}
                        </button>
                      );
                    })}
                  </div>

                  <ul className="divide-y divide-border/60">
                    {filteredJaItems.map((item) => {
                      const alreadySaved = savedCardFronts.has(item.surface.trim());
                      const isSavingThis = savingStudyKey === item.surface;
                      const showReading =
                        Boolean(item.reading) && item.reading.trim() !== item.surface.trim();
                      const dictUrl = naverJaDictSearchUrl(item.surface);

                      return (
                        <li key={item.surface} className="space-y-1.5 py-3.5">
                          <div className="flex items-baseline justify-between gap-3">
                            <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                              <span className="shrink-0 text-[11px] font-semibold text-accent">
                                {JAPANESE_STUDY_CATEGORY_LABELS_KO[item.category]}
                              </span>
                              <span
                                lang="ja"
                                className="font-serif text-base font-bold text-foreground"
                              >
                                {item.surface}
                              </span>
                              {showReading && (
                                <span lang="ja" className="text-xs text-muted">
                                  {item.reading}
                                </span>
                              )}
                              {dictUrl && (
                                <a
                                  href={dictUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-muted underline underline-offset-4 hover:text-accent"
                                >
                                  사전 ↗
                                </a>
                              )}
                            </div>

                            {alreadySaved ? (
                              <span className="shrink-0 text-[11px] text-muted">담김 ✓</span>
                            ) : (
                              <button
                                type="button"
                                disabled={isSavingThis || savingAllStudy}
                                onClick={() => void handleAddSingleStudyItem(item)}
                                className="shrink-0 font-semibold text-accent hover:underline underline-offset-4 disabled:opacity-50"
                              >
                                {isSavingThis ? "저장 중…" : "+ 단어장"}
                              </button>
                            )}
                          </div>

                          <p className="font-medium text-foreground">{item.meaningKo}</p>
                          <p className="leading-relaxed text-muted">{item.nuanceKo}</p>

                          <div className="mt-1 space-y-0.5 border-l-2 border-border pl-3">
                            <p className="font-serif leading-relaxed text-foreground">
                              {item.exampleJa}
                            </p>
                            <p className="text-[11px] leading-relaxed text-muted">
                              {item.exampleKo}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* Quiet Hairline Vocab List (Reactive toggle label, zero heavy box) */}
      {cards.length > 0 && (
        <section className="border-t border-border/70 pt-4 text-xs">
          <div className="flex items-center justify-between text-muted">
            <button
              type="button"
              onClick={() => setShowCards((v) => !v)}
              className="font-medium text-foreground hover:text-accent"
            >
              담은 단어 {cards.length}개 · {showCards ? "접기" : "보기"}
            </button>
            <Link href="/review" className="hover:text-foreground">
              복습하러 가기 →
            </Link>
          </div>

          {showCards && (
            <ul className="mt-3 divide-y divide-border/60">
              {cards.map((c) => (
                <li key={c.id} className="py-2.5">
                  <p className="font-serif text-sm font-bold text-foreground">{c.frontText}</p>
                  <p className="mt-0.5 whitespace-pre-line text-muted">{c.backText}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Immediate Inline Grading Progress / Error / Completed Feedback Section */}
      {(pendingSubmission || failedSubmission || latestOutput) && (
        <section
          ref={feedbackRef}
          className="space-y-5 border-t border-border pt-7"
        >
          {pendingSubmission ? (
            <div role="status" aria-live="polite" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-accent">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
                  <span>{GRADING_STEPS_KO[gradingStepIdx]}</span>
                </div>
                <span className="text-xs text-muted">
                  {OUTPUT_TYPE_LABELS_KO[pendingSubmission.outputType]}
                </span>
              </div>

              <div className="space-y-2 border-l-2 border-accent/45 pl-4">
                <p className="text-sm leading-relaxed text-foreground">
                  {pendingSubmission.content}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <div className="h-3 w-3/4 animate-pulse rounded bg-border/70" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-border/50" />
              </div>
            </div>
          ) : failedSubmission ? (
            <div className="space-y-4">
              <div className="space-y-2 border-l-2 border-bad/50 pl-4">
                <p className="text-sm leading-relaxed text-foreground">
                  {failedSubmission.content}
                </p>
                <p className="text-xs text-bad">{failedSubmission.error}</p>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    runGrading(failedSubmission.outputType, failedSubmission.content)
                  }
                  className="font-semibold text-accent underline underline-offset-4"
                >
                  다시 채점하기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOutputType(failedSubmission.outputType);
                    setFailedSubmission(null);
                    setSheetOpen(true);
                  }}
                  className="text-muted hover:text-foreground"
                >
                  문장 수정하기
                </button>
              </div>
            </div>
          ) : latestOutput ? (
            <>
              {/* Single Score & Action Header */}
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-4">
                  {fb && (
                    <>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs text-muted">이해</span>
                        <span className="font-serif text-2xl font-bold text-foreground">
                          {fb.comprehensionScore}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs text-muted">표현</span>
                        <span className="font-serif text-2xl font-bold text-foreground">
                          {fb.expressionScore}
                        </span>
                      </div>
                    </>
                  )}
                  <span className="text-xs text-muted">
                    {OUTPUT_TYPE_LABELS_KO[latestOutput.outputType]}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const retryKey = getDraftStorageKey(
                        article.id,
                        latestOutput.outputType,
                      );
                      setOutputType(latestOutput.outputType);
                      updateDraftContent(latestOutput.content, retryKey);
                      setSheetOpen(true);
                    }}
                    className="font-semibold text-accent hover:underline underline-offset-4"
                  >
                    다듬어 다시 쓰기
                  </button>
                  {latestOutput.outputType === "thesis" && (
                    <button
                      type="button"
                      onClick={() => {
                        setOutputType("summary");
                        setSheetOpen(true);
                      }}
                      className="text-muted hover:text-foreground"
                    >
                      전체 요약 쓰기
                    </button>
                  )}
                </div>
              </div>

              {/* Unified User Sentence + Single Natural Polish (Zero duplicate strikethrough) */}
              <div className="space-y-2 border-l-2 border-foreground/25 pl-4">
                <p className="text-sm leading-relaxed text-foreground">
                  {latestOutput.content}
                </p>
                {showRewriteLine && topRewrite && (
                  <div className="space-y-0.5 pt-1 text-xs">
                    <p className="font-medium text-good">→ {topRewrite.improved}</p>
                    <p className="text-muted">{topRewrite.reasonKo}</p>
                  </div>
                )}
              </div>

              {/* Clean Prose Coaching */}
              {fb && (
                <>
                  <p className="text-sm leading-relaxed text-muted">{fb.coachingKo}</p>

                  {/* Quiet Text Toggle for Rubric & Reference Summary */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowRubricDetails((v) => !v)}
                      className="text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground"
                    >
                      {showRubricDetails
                        ? "세부 분석 접기"
                        : "세부 항목 · 놓친 포인트 · 기준 요약 보기"}
                    </button>

                    {showRubricDetails && (
                      <div className="mt-4 space-y-3 border-t border-border/60 pt-4 text-xs leading-relaxed text-muted">
                        <p>
                          핵심 반영 {fb.rubricBreakdown.coreCoverage}/5 · 정확성{" "}
                          {fb.rubricBreakdown.accuracy}/5 · 간결성{" "}
                          {fb.rubricBreakdown.conciseness}/5 · 문법{" "}
                          {fb.rubricBreakdown.grammar}/5 · 자연스러움{" "}
                          {fb.rubricBreakdown.naturalness}/5
                        </p>

                        {fb.missedPointsKo.length > 0 && (
                          <div>
                            <p className="font-semibold text-foreground">보완할 포인트</p>
                            <ul className="mt-1 list-disc space-y-1 pl-4">
                              {fb.missedPointsKo.map((m, i) => (
                                <li key={i}>{m}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {fb.strengthsKo.length > 0 && (
                          <div>
                            <p className="font-semibold text-foreground">잘 짚은 점</p>
                            <ul className="mt-1 list-disc space-y-1 pl-4">
                              {fb.strengthsKo.map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {article.referencePoints && (
                          <div className="space-y-1.5 border-t border-border/60 pt-3">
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
                          <div className="space-y-2 border-t border-border/60 pt-3">
                            <p className="font-semibold text-foreground">
                              이전 제출 ({outputs.length - 1}회)
                            </p>
                            {outputs.slice(1).map((prevOut) => (
                              <p key={prevOut.id}>
                                <span className="text-foreground">
                                  [{OUTPUT_TYPE_LABELS_KO[prevOut.outputType]}
                                  {prevOut.feedback
                                    ? ` ${prevOut.feedback.comprehensionScore}/${prevOut.feedback.expressionScore}`
                                    : ""}
                                  ]
                                </span>{" "}
                                {prevOut.content}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          ) : null}
        </section>
      )}

      {/* Floating Selection Pill (Fixed near bottom, zero layout shift) */}
      {selection && !noteComposer && (
        <div className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
          <div className="flex max-w-md items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-xs shadow-xl">
            <span className="max-w-36 truncate font-serif text-muted">
              “{selection.anchor.quoteText}”
            </span>
            <button
              type="button"
              onClick={handleOpenNoteFromSelection}
              className="rounded-full px-2.5 py-1 font-semibold text-foreground hover:bg-surface-subtle"
            >
              여백 메모
            </button>
            <button
              type="button"
              disabled={savingVocab}
              onClick={handleOneTapVocabSave}
              className="rounded-full bg-foreground px-3 py-1 font-semibold text-background disabled:opacity-50"
            >
              {savingVocab ? "저장 중…" : "AI 단어장"}
            </button>
            <button
              type="button"
              aria-label="선택 닫기"
              onClick={() => {
                setSelection(null);
                window.getSelection()?.removeAllRanges();
              }}
              className="px-1 text-muted hover:text-foreground"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Minimal Floating Writing Pill (Hidden while grading or after first graded attempt) */}
      {!latestOutput && !pendingSubmission && !failedSubmission && !selection && !sheetOpen && (
        <div className="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="rounded-full bg-foreground px-5 py-2.5 text-xs font-semibold text-background shadow-lg transition-opacity hover:opacity-90"
          >
            {hasSavedDraft ? "한 줄 핵심 이어 쓰기 →" : "한 줄 핵심 적기"}
          </button>
        </div>
      )}

      {/* Focused Korean-Only Writing Bottom Sheet (text-base prevents mobile zoom) */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !grading) setSheetOpen(false);
          }}
        >
          <div className="w-full max-w-xl rounded-t-3xl border border-border bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="font-serif text-lg font-bold text-foreground">
                  내 말로 정리하기
                </h2>
                <div className="flex gap-1 rounded-lg bg-background p-0.5 text-xs">
                  {(["thesis", "summary"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setOutputType(t);
                        setGradeError(null);
                      }}
                      className={`min-h-7 rounded-md px-2.5 font-medium transition-colors ${
                        outputType === t
                          ? "bg-foreground text-background"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {OUTPUT_TYPE_LABELS_KO[t]}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={grading}
                onClick={() => setSheetOpen(false)}
                className="text-xs text-muted hover:text-foreground"
              >
                닫기
              </button>
            </div>

            <form onSubmit={handleGradeSubmit} className="space-y-3.5">
              <textarea
                rows={outputType === "thesis" ? 3 : 6}
                autoFocus
                value={outputContent}
                onChange={(e) => {
                  updateDraftContent(e.target.value);
                  if (gradeError) setGradeError(null);
                }}
                placeholder={
                  outputType === "thesis"
                    ? "이 글의 핵심 주장을 내 말로 한 문장 적어 보세요."
                    : "중심 주장과 핵심 근거를 3~5문장으로 요약해 보세요."
                }
                className="w-full resize-none rounded-xl border border-border bg-background p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none sm:text-sm"
              />

              {gradeError && <p className="text-xs text-bad">{gradeError}</p>}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-muted">
                  {hasSavedDraft ? "초안 자동 저장됨" : ""}
                </span>
                <button
                  type="submit"
                  disabled={grading}
                  className="rounded-xl bg-foreground px-5 py-2.5 text-xs font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  채점받기 →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
