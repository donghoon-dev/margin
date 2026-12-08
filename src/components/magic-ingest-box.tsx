"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  LANGUAGE_LABELS_KO,
  type Language,
  type SourceType,
} from "@/domain/schemas";
import { isLikelyUrl } from "@/domain/text";
import { downscaleImageForOcr } from "@/lib/downscale-image";
import { extractOcrAction, magicIngestAction } from "@/server/actions";

export function MagicIngestBox({
  initialInput = "",
  initialTitle = "",
  compact = false,
}: {
  initialInput?: string;
  initialTitle?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [rawInput, setRawInput] = useState(initialInput);
  const [title, setTitle] = useState(initialTitle);
  const [langOverride, setLangOverride] = useState<"auto" | Language>("auto");
  const [sourceLabel, setSourceLabel] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [examCommentary, setExamCommentary] = useState("");
  const [sourceTypeHint, setSourceTypeHint] = useState<SourceType>("paste");
  const [showOptions, setShowOptions] = useState(false);

  const [scanningOcr, setScanningOcr] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const urlDetected = isLikelyUrl(rawInput);

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScanningOcr(true);
    setError(null);
    setNotice(null);
    try {
      const scaled = await downscaleImageForOcr(file);
      const res = await extractOcrAction({
        mimeType: scaled.mimeType,
        base64: scaled.base64,
        hint: sourceLabel || undefined,
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setTitle((prev) => prev.trim() || res.data.title);
        setRawInput((prev) =>
          prev.trim() && !isLikelyUrl(prev)
            ? `${prev.trim()}\n\n${res.data.text}`
            : res.data.text,
        );
        setSourceTypeHint("ocr");
        setNotice("사진에서 글자만 추출하고 이미지는 폐기했어요. 바로 읽기를 누르거나 다음 페이지를 이어 찍을 수 있어요.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "사진을 읽지 못했어요.");
    } finally {
      setScanningOcr(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rawInput.trim()) {
      setError("웹 링크나 읽을 글을 붙여넣거나 사진을 선택해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const res = await magicIngestAction({
      rawInput,
      title: title.trim() || undefined,
      language: langOverride === "auto" ? undefined : langOverride,
      sourceLabel: sourceLabel.trim() || undefined,
      tags,
      examCommentary: examCommentary.trim() || undefined,
      sourceTypeHint,
    });

    if (!res.ok) {
      setError(res.error);
      setSubmitting(false);
      return;
    }

    router.push(`/articles/${res.data.articleId}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="magic-ingest-input" className="text-xs font-semibold text-foreground">
          새 글 시작하기
        </label>
        {urlDetected && (
          <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            웹 링크 자동 추출
          </span>
        )}
      </div>

      <textarea
        id="magic-ingest-input"
        rows={compact && !rawInput ? 3 : 5}
        value={rawInput}
        onChange={(e) => {
          setRawInput(e.target.value);
          if (error) setError(null);
        }}
        placeholder="웹 칼럼 주소(https://...)나 읽을 본문을 그대로 붙여넣어 주세요. 제목과 언어는 자동으로 감지돼요."
        className="w-full rounded-xl border border-border bg-background p-3.5 text-sm leading-relaxed text-foreground placeholder:text-muted/65 focus:border-accent focus:outline-none"
      />

      {notice && (
        <p role="status" className="rounded-xl bg-good/10 px-3.5 py-2.5 text-xs leading-relaxed text-good">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-2.5 text-xs leading-relaxed text-bad">
          {error}
        </p>
      )}

      {showOptions && (
        <div className="space-y-3 rounded-xl border border-border bg-background p-3.5 text-xs">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="opt-title" className="font-medium text-muted">
                제목 지정 (선택)
              </label>
              <input
                id="opt-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="비워 두면 자동 생성"
                className="mt-1 min-h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <span className="font-medium text-muted">읽는 언어</span>
              <div className="mt-1 grid grid-cols-4 gap-1 rounded-lg border border-border bg-surface p-0.5">
                {(["auto", "ko", "en", "ja"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLangOverride(l)}
                    className={`min-h-8 rounded-md text-[11px] font-semibold transition-colors ${
                      langOverride === l
                        ? "bg-foreground text-background"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {l === "auto" ? "자동" : LANGUAGE_LABELS_KO[l]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="opt-source" className="font-medium text-muted">
                출처 메모 (선택)
              </label>
              <input
                id="opt-source"
                type="text"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="예: Paul Graham, 2026 수능 독서"
                className="mt-1 min-h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="opt-tags" className="font-medium text-muted">
                태그 (쉼표로 구분)
              </label>
              <input
                id="opt-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="예: 에세이, 경제"
                className="mt-1 min-h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="opt-exam" className="font-medium text-muted">
              기출 공식 해설 · 채점 기준점 (수능·LEET 지문일 때만 선택 입력)
            </label>
            <textarea
              id="opt-exam"
              rows={2}
              value={examCommentary}
              onChange={(e) => setExamCommentary(e.target.value)}
              placeholder="공식 정답 해설 요지를 넣어 두면 AI가 이 기준에 맞춰 엄격히 채점해요."
              className="mt-1 w-full rounded-lg border border-border bg-surface p-2.5 text-xs leading-relaxed text-foreground focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-accent/50">
            <span>{scanningOcr ? "사진 읽는 중…" : "사진 · 책 스캔"}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoPick}
              disabled={scanningOcr || submitting}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            className="min-h-10 rounded-xl px-2.5 text-xs font-medium text-muted hover:text-foreground"
          >
            {showOptions ? "옵션 접기" : "세부 옵션"}
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting || scanningOcr}
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-accent px-5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {submitting
            ? urlDetected
              ? "본문 가져오는 중…"
              : "리더 여는 중…"
            : "바로 읽기 →"}
        </button>
      </div>
    </form>
  );
}
