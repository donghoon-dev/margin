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
import { safe } from "@/lib/safe-action";

export function MagicIngestBox({
  initialInput = "",
  initialTitle = "",
}: {
  initialInput?: string;
  initialTitle?: string;
}) {
  const router = useRouter();
  const [rawInput, setRawInput] = useState(initialInput);
  const [title, setTitle] = useState(initialTitle);
  const [langOverride, setLangOverride] = useState<"auto" | Language>("auto");
  const [sourceLabel, setSourceLabel] = useState("");
  const [examCommentary, setExamCommentary] = useState("");
  const [sourceTypeHint, setSourceTypeHint] = useState<SourceType>("paste");
  const [showOptions, setShowOptions] = useState(false);

  const [scanningOcr, setScanningOcr] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasText = rawInput.trim().length > 0;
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
      const res = await safe(extractOcrAction)({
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
        setNotice("글자를 추출했어요. 바로 읽기를 누르거나 다음 페이지를 이어 찍을 수 있어요.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "사진을 읽지 못했어요.");
    } finally {
      setScanningOcr(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hasText) {
      setError("링크나 읽을 글을 붙여넣거나 사진을 선택해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);
    const res = await safe(magicIngestAction)({
      rawInput,
      title: title.trim() || undefined,
      language: langOverride === "auto" ? undefined : langOverride,
      sourceLabel: sourceLabel.trim() || undefined,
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
      className="rounded-2xl border border-border bg-surface px-4 pt-3.5 pb-3 transition-colors focus-within:border-foreground/30"
    >
      <textarea
        id="magic-ingest-input"
        aria-label="웹 링크 또는 읽을 본문 입력"
        rows={hasText && !urlDetected ? 5 : 3}
        value={rawInput}
        onChange={(e) => {
          setRawInput(e.target.value);
          if (error) setError(null);
        }}
        placeholder="링크(https://...)나 읽을 글을 붙여넣어 주세요"
        className="w-full resize-none bg-transparent text-base leading-relaxed text-foreground placeholder:text-muted/60 focus:outline-none sm:text-sm"
      />

      {notice && <p className="mt-1 text-xs text-good">{notice}</p>}
      {error && <p className="mt-1 text-xs text-bad">{error}</p>}

      {showOptions && (
        <div className="mt-3 space-y-2.5 border-t border-border/70 pt-3 text-xs">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목 직접 지정 (선택)"
              className="min-h-9 rounded-lg border border-border bg-background px-2.5 text-base text-foreground focus:outline-none sm:min-h-8.5 sm:text-xs"
            />
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-background p-0.5">
              {(["auto", "ko", "en", "ja"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLangOverride(l)}
                  className={`min-h-7.5 rounded-md text-[11px] font-medium ${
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

          <input
            type="text"
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.target.value)}
            placeholder="출처 메모 (선택 · 예: 2026 수능 독서, Paul Graham)"
            className="min-h-9 w-full rounded-lg border border-border bg-background px-2.5 text-base text-foreground focus:outline-none sm:min-h-8.5 sm:text-xs"
          />

          <textarea
            rows={2}
            value={examCommentary}
            onChange={(e) => setExamCommentary(e.target.value)}
            placeholder="기출 공식 해설 요지 (선택 · 입력 시 이 기준으로 채점)"
            className="w-full resize-none rounded-lg border border-border bg-background p-2.5 text-base leading-relaxed text-foreground focus:outline-none sm:text-xs"
          />
        </div>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
        <div className="flex items-center gap-3 text-muted">
          <label className="cursor-pointer font-medium hover:text-foreground">
            <span>{scanningOcr ? "스캔 중…" : "사진 스캔"}</span>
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
            className="hover:text-foreground"
          >
            {showOptions ? "옵션 닫기" : "옵션"}
          </button>

          {urlDetected && <span className="text-accent">링크 자동 추출</span>}
        </div>

        <button
          type="submit"
          disabled={submitting || scanningOcr || !hasText}
          className="rounded-lg bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-30"
        >
          {submitting
            ? urlDetected
              ? "추출 중…"
              : "여는 중…"
            : "읽기 →"}
        </button>
      </div>
    </form>
  );
}
