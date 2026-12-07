"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  LANGUAGE_LABELS_KO,
  type Language,
  type SourceType,
} from "@/domain/schemas";
import { detectLanguage } from "@/domain/text";
import { downscaleImageForOcr } from "@/lib/downscale-image";
import {
  createArticleAction,
  extractOcrAction,
  extractUrlAction,
} from "@/server/actions";

const TABS: { id: SourceType; label: string; desc: string }[] = [
  { id: "url", label: "웹 링크", desc: "칼럼·블로그 주소에서 본문만 깔끔하게 가져와요." },
  { id: "paste", label: "직접 입력", desc: "복사한 뉴스레터나 원문을 그대로 붙여넣어요." },
  { id: "ocr", label: "사진 OCR", desc: "책 페이지·스크린샷에서 글자만 뽑고 원본 사진은 남기지 않아요." },
  { id: "exam", label: "기출 지문", desc: "수능·LEET 지문과 정답 해설을 채점 기준점으로 함께 등록해요." },
];

export function IngestForm() {
  const router = useRouter();
  const [mode, setMode] = useState<SourceType>("url");
  const [urlInput, setUrlInput] = useState("");
  const [ocrHint, setOcrHint] = useState("");
  const [title, setTitle] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [language, setLanguage] = useState<Language>("ko");
  const [langTouched, setLangTouched] = useState(false);
  const [tagsInput, setTagsInput] = useState("");
  const [examCommentary, setExamCommentary] = useState("");

  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleTextChange(nextText: string) {
    setRawText(nextText);
    if (!langTouched && nextText.trim().length >= 8) {
      setLanguage(detectLanguage(nextText));
    }
  }

  async function handleUrlExtract() {
    if (!urlInput.trim()) {
      setError("가져올 웹 주소를 입력해 주세요.");
      return;
    }
    setExtracting(true);
    setError(null);
    setNotice(null);
    const res = await extractUrlAction(urlInput);
    setExtracting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setTitle(res.data.title);
    setSourceLabel(res.data.sourceLabel);
    setSourceUrl(res.data.sourceUrl);
    setRawText(res.data.paragraphs.join("\n\n"));
    setLanguage(res.data.language);
    setLangTouched(false);
    setNotice(`본문 ${res.data.paragraphs.length}개 문단을 추출했어요. 필요하면 다듬은 뒤 저장해 주세요.`);
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExtracting(true);
    setError(null);
    setNotice(null);
    try {
      const scaled = await downscaleImageForOcr(file);
      const res = await extractOcrAction({
        mimeType: scaled.mimeType,
        base64: scaled.base64,
        hint: ocrHint,
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setTitle((prev) => prev.trim() || res.data.title);
        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${res.data.text}` : res.data.text));
        setLanguage(res.data.language);
        setLangTouched(false);
        setNotice("사진에서 텍스트를 추출했고 원본 이미지는 즉시 폐기했어요. 오타가 있다면 아래에서 수정할 수 있어요.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "이미지를 처리하지 못했어요.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rawText.trim()) {
      setError("본문 텍스트를 입력하거나 추출해 주세요.");
      return;
    }
    setSaving(true);
    setError(null);
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const res = await createArticleAction({
      title,
      sourceType: mode,
      sourceUrl: mode === "url" ? sourceUrl || urlInput : null,
      sourceLabel,
      language,
      rawText,
      tags,
      examCommentary: mode === "exam" ? examCommentary : undefined,
    });

    if (!res.ok) {
      setError(res.error);
      setSaving(false);
      return;
    }
    router.push(`/articles/${res.data.articleId}`);
  }

  const activeTab = TABS.find((t) => t.id === mode)!;

  return (
    <div className="space-y-5">
      {/* Mode Selector */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setError(null);
              setNotice(null);
            }}
            className={`min-h-10 rounded-xl text-xs font-semibold transition-colors ${
              mode === tab.id
                ? "bg-foreground text-background"
                : "text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-muted">{activeTab.desc}</p>

      {/* URL Extraction Helper */}
      {mode === "url" && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <label htmlFor="url-input" className="block text-xs font-semibold text-foreground">
            웹 칼럼 · 글 주소
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="url-input"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              className="min-h-11 flex-1 rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
            <button
              type="button"
              onClick={handleUrlExtract}
              disabled={extracting}
              className="min-h-11 shrink-0 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-foreground disabled:opacity-60"
            >
              {extracting ? "추출 중…" : "본문 가져오기"}
            </button>
          </div>
        </div>
      )}

      {/* Ephemeral OCR Helper */}
      {mode === "ocr" && (
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div>
            <label htmlFor="ocr-hint" className="block text-xs font-semibold text-foreground">
              출처 메모 (선택)
            </label>
            <input
              id="ocr-hint"
              type="text"
              value={ocrHint}
              onChange={(e) => setOcrHint(e.target.value)}
              placeholder="예: 일본어 소설 42쪽, 경제 칼럼 캡처"
              className="mt-1.5 min-h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>

          <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-dashed border-accent/60 bg-accent/5 px-4 text-xs font-semibold text-accent transition-colors hover:bg-accent/10">
            <span>{extracting ? "글자와 언어를 읽는 중…" : "사진 촬영 또는 스크린샷 선택하기 (여러 장 이어 붙이기 가능)"}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoPick}
              disabled={extracting}
              className="sr-only"
            />
          </label>
        </div>
      )}

      {notice && (
        <p role="status" className="rounded-xl bg-good/10 px-4 py-3 text-xs leading-relaxed text-good">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-xs leading-relaxed text-bad">
          {error}
        </p>
      )}

      {/* Main Article Form */}
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-surface p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="article-title" className="block text-xs font-semibold text-foreground">
              제목 (비워 두면 첫 문장으로 자동 생성)
            </label>
            <input
              id="article-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="글 제목"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-foreground">읽는 언어</span>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-border bg-background p-1">
              {(["ko", "en", "ja"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setLanguage(lang);
                    setLangTouched(true);
                  }}
                  className={`min-h-8.5 rounded-lg text-xs font-semibold transition-colors ${
                    language === lang
                      ? "bg-foreground text-background"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {LANGUAGE_LABELS_KO[lang]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="article-body" className="block text-xs font-semibold text-foreground">
            본문 텍스트
          </label>
          <textarea
            id="article-body"
            rows={10}
            value={rawText}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="여기에 글을 붙여넣거나 위에서 링크·사진으로 추출해 주세요. 빈 줄을 기준으로 문단이 나뉘어요."
            className="mt-1.5 w-full rounded-xl border border-border bg-background p-3.5 font-serif text-sm leading-relaxed text-foreground placeholder:font-sans placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
        </div>

        {mode === "exam" && (
          <div>
            <label htmlFor="exam-commentary" className="block text-xs font-semibold text-foreground">
              공식 정답 · 해설 핵심 포인트 (채점 기준점)
            </label>
            <textarea
              id="exam-commentary"
              rows={4}
              value={examCommentary}
              onChange={(e) => setExamCommentary(e.target.value)}
              placeholder="평가원·LEET 공식 해설의 핵심 요지를 적어 두면 AI가 임의 추정 대신 이 해설을 절대 기준으로 삼아 채점해요."
              className="mt-1.5 w-full rounded-xl border border-border bg-background p-3.5 text-sm leading-relaxed text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="source-label" className="block text-xs font-semibold text-foreground">
              출처 표시 (선택)
            </label>
            <input
              id="source-label"
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="예: 2026 수능 독서, Paul Graham, 青空文庫"
              className="mt-1.5 min-h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="tags-input" className="block text-xs font-semibold text-foreground">
              태그 (쉼표로 구분, 선택)
            </label>
            <input
              id="tags-input"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="예: 철학, 경제, N1독해"
              className="mt-1.5 min-h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || extracting}
          className="flex min-h-12 w-full items-center justify-center rounded-xl bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {saving ? "저장하고 리더 여는 중…" : "저장하고 읽기 시작하기"}
        </button>
      </form>
    </div>
  );
}
