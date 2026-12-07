"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  type CardType,
  type Language,
  type OutputType,
  type OutputWithFeedback,
  type SrsCard,
} from "@/domain/schemas";
import { extractContextSentence } from "@/domain/text";
import {
  addAnnotationAction,
  createCardAction,
  deleteAnnotationAction,
  deleteArticleAction,
  explainVocabAction,
  submitOutputAndGradeAction,
  updateParagraphAction,
} from "@/server/actions";

const HIGHLIGHT_CLASSES: Record<AnnotationKind, string> = {
  thought: "bg-amber-500/20 decoration-amber-600/60 underline decoration-2 underline-offset-4 rounded-xs px-0.5",
  question: "bg-sky-500/20 decoration-sky-600/60 underline decoration-2 underline-offset-4 rounded-xs px-0.5",
  counter: "bg-rose-500/20 decoration-rose-600/60 underline decoration-2 underline-offset-4 rounded-xs px-0.5",
};

const NOTE_BADGE_CLASSES: Record<AnnotationKind, string> = {
  thought: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  question: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  counter: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
};

type ComposerState =
  | {
      mode: "note";
      paragraphIndex: number;
      anchor: QuoteAnchor;
      kind: AnnotationKind;
      note: string;
    }
  | {
      mode: "card";
      paragraphIndex: number;
      cardType: CardType;
      frontText: string;
      backText: string;
      contextSentence: string;
    }
  | {
      mode: "edit";
      paragraphIndex: number;
      text: string;
    };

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
  const [article, setArticle] = useState(initialArticle);
  const [annotations, setAnnotations] = useState(initialAnnotations);
  const [outputs, setOutputs] = useState(initialOutputs);
  const [cards, setCards] = useState(initialCards);

  const [composer, setComposer] = useState<ComposerState | null>(null);
  const [composerPending, setComposerPending] = useState(false);
  const [explainingVocab, setExplainingVocab] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Output grading studio state
  const [outputType, setOutputType] = useState<OutputType>("thesis");
  const [outputLanguage, setOutputLanguage] = useState<Language>(initialArticle.language);
  const [outputContent, setOutputContent] = useState("");
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const [confirmDeleteArticle, setConfirmDeleteArticle] = useState(false);

  function handleParagraphSelection(paragraphIndex: number, containerEl: HTMLElement) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const selectedRaw = sel.toString().trim();
    if (!selectedRaw || selectedRaw.length > 320) return;
    if (!sel.anchorNode || !containerEl.contains(sel.anchorNode)) return;

    const paragraph = article.paragraphs[paragraphIndex] ?? "";
    const idx = paragraph.indexOf(selectedRaw);
    const anchor: QuoteAnchor =
      idx >= 0
        ? buildQuoteAnchor(paragraph, idx, idx + selectedRaw.length)
        : { quoteText: selectedRaw, prefixText: "", suffixText: "" };

    setComposerError(null);
    setComposer({
      mode: "note",
      paragraphIndex,
      anchor,
      kind: "thought",
      note: "",
    });
  }

  function openManualNote(paragraphIndex: number) {
    setComposerError(null);
    setComposer({
      mode: "note",
      paragraphIndex,
      anchor: { quoteText: "", prefixText: "", suffixText: "" },
      kind: "thought",
      note: "",
    });
  }

  function openCardComposer(paragraphIndex: number, prefilledTerm = "") {
    const paragraph = article.paragraphs[paragraphIndex] ?? "";
    const cleanTerm = prefilledTerm.trim();
    setComposerError(null);
    setComposer({
      mode: "card",
      paragraphIndex,
      cardType: cleanTerm.includes(" ") ? "expression" : "word",
      frontText: cleanTerm,
      backText: "",
      contextSentence: extractContextSentence(paragraph, cleanTerm),
    });
  }

  async function handleSaveNote() {
    if (!composer || composer.mode !== "note") return;
    setComposerPending(true);
    setComposerError(null);
    const res = await addAnnotationAction({
      articleId: article.id,
      paragraphIndex: composer.paragraphIndex,
      quoteText: composer.anchor.quoteText,
      prefixText: composer.anchor.prefixText,
      suffixText: composer.anchor.suffixText,
      kind: composer.kind,
      note: composer.note,
    });
    setComposerPending(false);
    if (!res.ok) {
      setComposerError(res.error);
      return;
    }
    setAnnotations((prev) => [...prev, res.data]);
    setComposer(null);
  }

  async function handleDeleteNote(annotationId: string) {
    const res = await deleteAnnotationAction({ annotationId, articleId: article.id });
    if (res.ok) {
      setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
    }
  }

  async function handleAutoExplainVocab() {
    if (!composer || composer.mode !== "card") return;
    if (!composer.frontText.trim()) {
      setComposerError("먼저 뜻을 찾을 단어나 표현을 입력해 주세요.");
      return;
    }
    setExplainingVocab(true);
    setComposerError(null);
    const res = await explainVocabAction({
      term: composer.frontText.trim(),
      contextSentence: composer.contextSentence,
      articleLanguage: article.language,
    });
    setExplainingVocab(false);
    if (!res.ok) {
      setComposerError(res.error);
      return;
    }
    setComposer({
      ...composer,
      backText: `${res.data.meaningKo}\n(${res.data.nuanceKo})`,
    });
  }

  async function handleSaveCard() {
    if (!composer || composer.mode !== "card") return;
    setComposerPending(true);
    setComposerError(null);
    const res = await createCardAction({
      articleId: article.id,
      cardType: composer.cardType,
      language: article.language,
      frontText: composer.frontText,
      backText: composer.backText,
      contextSentence: composer.contextSentence,
    });
    setComposerPending(false);
    if (!res.ok) {
      setComposerError(res.error);
      return;
    }
    setCards((prev) => [res.data, ...prev]);
    setComposer(null);
  }

  async function handleSaveParagraphEdit() {
    if (!composer || composer.mode !== "edit") return;
    setComposerPending(true);
    setComposerError(null);
    const res = await updateParagraphAction({
      articleId: article.id,
      paragraphIndex: composer.paragraphIndex,
      text: composer.text,
    });
    setComposerPending(false);
    if (!res.ok) {
      setComposerError(res.error);
      return;
    }
    setArticle((prev) => ({ ...prev, paragraphs: res.data.paragraphs }));
    setComposer(null);
  }

  async function handleGradeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGrading(true);
    setGradeError(null);
    const res = await submitOutputAndGradeAction({
      articleId: article.id,
      outputType,
      outputLanguage,
      content: outputContent,
    });
    setGrading(false);
    if (!res.ok) {
      setGradeError(res.error);
      return;
    }
    setOutputs((prev) => [res.data, ...prev]);
    setOutputContent("");
    router.refresh();
  }

  async function handleDeleteArticle() {
    const res = await deleteArticleAction(article.id);
    if (res.ok) {
      router.push("/today");
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between text-xs text-muted">
        <Link href="/today" className="font-medium hover:text-foreground">
          ← 오늘의 학습
        </Link>
        {!confirmDeleteArticle ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteArticle(true)}
            className="text-muted hover:text-bad"
          >
            글 삭제
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-bad">정말 삭제할까요?</span>
            <button
              type="button"
              onClick={handleDeleteArticle}
              className="rounded-lg bg-bad px-2.5 py-1 font-semibold text-white"
            >
              삭제
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteArticle(false)}
              className="rounded-lg border border-border px-2 py-1"
            >
              취소
            </button>
          </div>
        )}
      </div>

      {/* Article Header */}
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-foreground">
            {LANGUAGE_SHORT[article.language]} · {LANGUAGE_LABELS_KO[article.language]}
          </span>
          <span>{article.sourceLabel || SOURCE_TYPE_LABELS_KO[article.sourceType]}</span>
          {article.sourceUrl && (
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline underline-offset-4"
            >
              원문 링크 ↗
            </a>
          )}
        </div>
        <h1 className="font-serif text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-3xl">
          {article.title}
        </h1>
        {article.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {article.tags.map((t) => (
              <span
                key={t}
                className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-muted"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
        <p className="text-xs text-muted">
          구절을 드래그하거나 문단 아래 버튼으로 여백 메모와 복습 카드를 바로 남길 수 있어요.
        </p>
      </header>

      {/* Editorial Reader with Terracotta Margin Rule */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div className="space-y-7 border-l-2 border-accent/35 pl-4 sm:pl-6">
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
            const activeHere = composer?.paragraphIndex === pIdx ? composer : null;

            return (
              <div key={pIdx} className="group space-y-2.5">
                <div className="flex items-baseline justify-between text-[11px] text-muted/80">
                  <span className="font-mono">¶{pIdx + 1}</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openManualNote(pIdx)}
                      className="hover:text-accent"
                    >
                      + 여백 메모
                    </button>
                    <button
                      type="button"
                      onClick={() => openCardComposer(pIdx)}
                      className="hover:text-accent"
                    >
                      + 단어 카드
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerError(null);
                        setComposer({ mode: "edit", paragraphIndex: pIdx, text: para });
                      }}
                      className="hover:text-foreground"
                    >
                      오타 수정
                    </button>
                  </div>
                </div>

                <p
                  onMouseUp={(e) => handleParagraphSelection(pIdx, e.currentTarget)}
                  onTouchEnd={(e) => handleParagraphSelection(pIdx, e.currentTarget)}
                  className="font-serif text-[16.5px] leading-[1.9] text-foreground selection:bg-accent/20"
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

                {/* Saved Margin Notes for this Paragraph */}
                {paraAnnotations.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {paraAnnotations.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl border border-border bg-background/80 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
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
                        <p className="mt-1.5 leading-relaxed text-foreground">{ann.note}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Composer for Note / SRS Card / Paragraph Typo Edit */}
                {activeHere && (
                  <div className="rounded-xl border border-accent/40 bg-background p-3.5 space-y-3">
                    {activeHere.mode === "note" && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex gap-1.5">
                            {(["thought", "question", "counter"] as const).map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setComposer({ ...activeHere, kind: k })}
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                  activeHere.kind === k
                                    ? "bg-foreground text-background"
                                    : "bg-surface text-muted"
                                }`}
                              >
                                {ANNOTATION_KIND_LABELS_KO[k]}
                              </button>
                            ))}
                          </div>
                          {activeHere.anchor.quoteText && (
                            <button
                              type="button"
                              onClick={() =>
                                openCardComposer(pIdx, activeHere.anchor.quoteText)
                              }
                              className="text-xs font-semibold text-accent underline underline-offset-4"
                            >
                              단어 카드로 전환 →
                            </button>
                          )}
                        </div>

                        {activeHere.anchor.quoteText && (
                          <p className="rounded-lg bg-surface px-3 py-1.5 font-serif text-xs text-muted">
                            선택 구절: “{activeHere.anchor.quoteText}”
                          </p>
                        )}

                        <textarea
                          rows={2}
                          value={activeHere.note}
                          onChange={(e) => setComposer({ ...activeHere, note: e.target.value })}
                          placeholder="이 대목에서 떠오른 생각, 의문, 혹은 저자에 대한 반론을 적어 보세요."
                          className="w-full rounded-xl border border-border bg-surface p-2.5 text-xs leading-relaxed text-foreground focus:border-accent focus:outline-none"
                        />

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setComposer(null)}
                            className="min-h-9 rounded-lg px-3 text-xs text-muted"
                          >
                            닫기
                          </button>
                          <button
                            type="button"
                            disabled={composerPending}
                            onClick={handleSaveNote}
                            className="min-h-9 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-foreground disabled:opacity-60"
                          >
                            {composerPending ? "저장 중…" : "여백 메모 저장"}
                          </button>
                        </div>
                      </>
                    )}

                    {activeHere.mode === "card" && (
                      <>
                        <div className="flex items-center justify-between">
                          <div className="flex gap-1.5">
                            {(["word", "expression"] as const).map((ct) => (
                              <button
                                key={ct}
                                type="button"
                                onClick={() => setComposer({ ...activeHere, cardType: ct })}
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                  activeHere.cardType === ct
                                    ? "bg-foreground text-background"
                                    : "bg-surface text-muted"
                                }`}
                              >
                                {CARD_TYPE_LABELS_KO[ct]} 카드
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={explainingVocab}
                            onClick={handleAutoExplainVocab}
                            className="text-xs font-semibold text-accent underline underline-offset-4 disabled:opacity-60"
                          >
                            {explainingVocab ? "뜻 찾는 중…" : "AI로 뜻 자동 채우기"}
                          </button>
                        </div>

                        <input
                          type="text"
                          value={activeHere.frontText}
                          onChange={(e) => {
                            const nextTerm = e.target.value;
                            setComposer({
                              ...activeHere,
                              frontText: nextTerm,
                              contextSentence: extractContextSentence(para, nextTerm),
                            });
                          }}
                          placeholder="저장할 단어 또는 표현 (앞면)"
                          className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground focus:border-accent focus:outline-none"
                        />

                        <textarea
                          rows={2}
                          value={activeHere.backText}
                          onChange={(e) => setComposer({ ...activeHere, backText: e.target.value })}
                          placeholder="한국어 뜻, 읽기(후리가나), 어감 메모 (뒷면)"
                          className="w-full rounded-xl border border-border bg-surface p-2.5 text-xs leading-relaxed text-foreground focus:border-accent focus:outline-none"
                        />

                        <p className="text-[11px] text-muted">
                          문맥 문장: {activeHere.contextSentence}
                        </p>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setComposer(null)}
                            className="min-h-9 rounded-lg px-3 text-xs text-muted"
                          >
                            닫기
                          </button>
                          <button
                            type="button"
                            disabled={composerPending}
                            onClick={handleSaveCard}
                            className="min-h-9 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-foreground disabled:opacity-60"
                          >
                            {composerPending ? "저장 중…" : "복습 덱에 추가"}
                          </button>
                        </div>
                      </>
                    )}

                    {activeHere.mode === "edit" && (
                      <>
                        <p className="text-xs font-semibold text-foreground">
                          문단 오타 다듬기 (기존 하이라이트 위치는 구절 기준으로 유지돼요)
                        </p>
                        <textarea
                          rows={4}
                          value={activeHere.text}
                          onChange={(e) => setComposer({ ...activeHere, text: e.target.value })}
                          className="w-full rounded-xl border border-border bg-surface p-2.5 font-serif text-xs leading-relaxed text-foreground focus:border-accent focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setComposer(null)}
                            className="min-h-9 rounded-lg px-3 text-xs text-muted"
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            disabled={composerPending}
                            onClick={handleSaveParagraphEdit}
                            className="min-h-9 rounded-lg bg-foreground px-3.5 text-xs font-semibold text-background disabled:opacity-60"
                          >
                            {composerPending ? "저장 중…" : "문단 저장"}
                          </button>
                        </div>
                      </>
                    )}

                    {composerError && <p className="text-xs text-bad">{composerError}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved SRS Cards for this Article */}
      {cards.length > 0 && (
        <section className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base font-bold">이 글에서 뽑은 복습 카드 ({cards.length}장)</h2>
            <Link href="/review" className="text-xs font-semibold text-accent underline underline-offset-4">
              복습하러 가기 →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-border text-xs">
            {cards.map((c) => (
              <li key={c.id} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <span className="font-semibold text-foreground">{c.frontText}</span>
                  <span className="ml-2 text-muted">{c.backText}</span>
                </div>
                <span className="shrink-0 rounded-md bg-surface-subtle px-1.5 py-0.5 text-[11px] text-muted">
                  {CARD_TYPE_LABELS_KO[c.cardType]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Output & AI Grading Studio */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Output & Feedback</p>
          <h2 className="mt-1 font-serif text-xl font-bold text-foreground">
            내 언어로 요약하고 채점받기
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            읽은 언어({LANGUAGE_LABELS_KO[article.language]})와 다른 언어로 요약하면 진짜 이해했는지와 작문 표현력을 동시에 점검할 수 있어요.
          </p>
        </div>

        <form onSubmit={handleGradeSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-foreground">출력 트랙</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
                {(["thesis", "summary"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOutputType(t)}
                    className={`min-h-9 rounded-lg text-xs font-semibold transition-colors ${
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

            <div>
              <span className="block text-xs font-semibold text-foreground">쓰는 언어</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-border bg-background p-1">
                {(["ko", "en", "ja"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setOutputLanguage(lang)}
                    className={`min-h-9 rounded-lg text-xs font-semibold transition-colors ${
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
          </div>

          <textarea
            rows={outputType === "thesis" ? 3 : 6}
            value={outputContent}
            onChange={(e) => setOutputContent(e.target.value)}
            placeholder={
              outputType === "thesis"
                ? `${LANGUAGE_LABELS_KO[outputLanguage]}로 이 글의 가장 핵심적인 주장을 한 문장(최대 두 문장)으로 압축해 적어 보세요.`
                : `${LANGUAGE_LABELS_KO[outputLanguage]}로 중심 주장과 핵심 논거가 드러나도록 3~5문장으로 요약해 보세요.`
            }
            className="w-full rounded-xl border border-border bg-background p-3.5 text-sm leading-relaxed text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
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
            {grading ? "루브릭 기준으로 채점하는 중…" : "제출하고 AI 채점 받기"}
          </button>
        </form>
      </section>

      {/* Graded Attempts History */}
      {outputs.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-lg font-bold text-foreground">
            채점 기록 ({outputs.length}회)
          </h2>

          {outputs.map((out, idx) => {
            const fb = out.feedback;
            return (
              <article
                key={out.id}
                className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-foreground px-2 py-0.5 font-semibold text-background">
                      {OUTPUT_TYPE_LABELS_KO[out.outputType]}
                    </span>
                    <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-foreground">
                      {LANGUAGE_SHORT[article.language]} → {LANGUAGE_SHORT[out.outputLanguage]}
                    </span>
                    {idx === 0 && (
                      <span className="font-semibold text-accent">최근 제출</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOutputType(out.outputType);
                      setOutputLanguage(out.outputLanguage);
                      setOutputContent(out.content);
                      window.scrollTo({ top: document.body.scrollHeight / 2, behavior: "smooth" });
                    }}
                    className="font-semibold text-accent underline underline-offset-4"
                  >
                    이 답안 다듬어 다시 제출하기
                  </button>
                </div>

                <blockquote className="rounded-xl bg-background p-3.5 text-sm leading-relaxed text-foreground">
                  {out.content}
                </blockquote>

                {fb && (
                  <>
                    {/* Dual Axis Score Cards */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-border bg-background p-3.5">
                        <p className="text-xs font-medium text-muted">내용 이해</p>
                        <p className="mt-1 font-serif text-2xl font-bold text-foreground">
                          {fb.comprehensionScore}
                          <span className="ml-0.5 text-xs font-normal text-muted">/ 100</span>
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted">
                          핵심 {fb.rubricBreakdown.coreCoverage}/5 · 정확성 {fb.rubricBreakdown.accuracy}/5 · 간결성 {fb.rubricBreakdown.conciseness}/5
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background p-3.5">
                        <p className="text-xs font-medium text-muted">
                          언어 표현 ({LANGUAGE_LABELS_KO[out.outputLanguage]})
                        </p>
                        <p className="mt-1 font-serif text-2xl font-bold text-foreground">
                          {fb.expressionScore}
                          <span className="ml-0.5 text-xs font-normal text-muted">/ 100</span>
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted">
                          문법 {fb.rubricBreakdown.grammar}/5 · 자연스러움 {fb.rubricBreakdown.naturalness}/5
                        </p>
                      </div>
                    </div>

                    {/* Coach Summary */}
                    <p className="text-sm leading-relaxed text-foreground">{fb.coachingKo}</p>

                    {/* Strengths & Missed Points */}
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      {fb.strengthsKo.length > 0 && (
                        <div className="rounded-xl bg-good/10 p-3.5 space-y-1.5">
                          <p className="font-semibold text-good">잘 짚은 점</p>
                          <ul className="list-disc pl-4 space-y-1 text-foreground">
                            {fb.strengthsKo.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {fb.missedPointsKo.length > 0 && (
                        <div className="rounded-xl bg-accent/10 p-3.5 space-y-1.5">
                          <p className="font-semibold text-accent">보완하면 좋을 핵심</p>
                          <ul className="list-disc pl-4 space-y-1 text-foreground">
                            {fb.missedPointsKo.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Natural Rewrites */}
                    {fb.rewrites.length > 0 && (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-foreground">
                          표현 다듬기 제안 ({LANGUAGE_LABELS_KO[out.outputLanguage]})
                        </p>
                        {fb.rewrites.map((rw, rIdx) => (
                          <div
                            key={rIdx}
                            className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-1.5"
                          >
                            <p className="text-muted line-through">{rw.original}</p>
                            <p className="font-semibold text-good">→ {rw.improved}</p>
                            <p className="text-muted">{rw.reasonKo}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}

          {/* Reference Rubric Drawer — only revealed AFTER at least one attempt */}
          {article.referencePoints && (
            <details className="rounded-2xl border border-border bg-surface p-5 text-xs">
              <summary className="cursor-pointer font-semibold text-foreground">
                채점 기준점(핵심 포인트 · 기준 요약) 확인하기
              </summary>
              <div className="mt-3 space-y-2.5 text-muted leading-relaxed">
                <p>
                  <strong className="text-foreground">중심 주장: </strong>
                  {article.referencePoints.centralThesis}
                </p>
                <div>
                  <strong className="text-foreground">핵심 논거:</strong>
                  <ul className="mt-1 list-disc pl-4 space-y-1">
                    {article.referencePoints.keyPoints.map((kp, i) => (
                      <li key={i}>{kp}</li>
                    ))}
                  </ul>
                </div>
                <p>
                  <strong className="text-foreground">기준 요약: </strong>
                  {article.referencePoints.modelSummary}
                </p>
              </div>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
