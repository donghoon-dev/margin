"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Language, ReadingLog } from "@/domain/schemas";
import { readingSpeedPerMinute } from "@/domain/stats";
import { readingUnitLabelKo } from "@/domain/text";
import { recordReadingTimeAction } from "@/server/actions";

/**
 * Optional, user-started reading stopwatch (ADR 0007). Never starts on its own.
 * State lives in localStorage so a mobile tab reload does not lose a running timer.
 */

const TIMER_CHANGE_EVENT = "margin:reading-timer-change";

interface TimerState {
  accumulatedMs: number;
  startedAt: number | null;
}

function getTimerKey(articleId: string): string {
  return `margin:reading-timer:v1:${articleId}`;
}

function subscribeTimerStore(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(TIMER_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(TIMER_CHANGE_EVENT, onStoreChange);
  };
}

function readRawTimer(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function parseTimer(raw: string): TimerState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    if (typeof parsed.accumulatedMs !== "number") return null;
    return {
      accumulatedMs: parsed.accumulatedMs,
      startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : null,
    };
  } catch {
    return null;
  }
}

function writeTimer(key: string, next: TimerState | null) {
  try {
    if (next) window.localStorage.setItem(key, JSON.stringify(next));
    else window.localStorage.removeItem(key);
  } catch {
    // Storage unavailable (private mode): timer still works until the next store read.
  }
  window.dispatchEvent(new Event(TIMER_CHANGE_EVENT));
}

function formatClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatDurationKo(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m === 0) return `${s}초`;
  return s === 0 ? `${m}분` : `${m}분 ${s}초`;
}

export function ReadingTimer({
  articleId,
  language,
  readingLogs,
  onRecorded,
}: {
  articleId: string;
  language: Language;
  readingLogs: ReadingLog[];
  onRecorded: (logs: ReadingLog[]) => void;
}) {
  const key = getTimerKey(articleId);
  const raw = useSyncExternalStore(
    subscribeTimerStore,
    () => readRawTimer(key),
    () => "",
  );
  const timer = parseTimer(raw);
  const running = timer?.startedAt !== null && timer !== null;

  const [now, setNow] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [justSaved, setJustSaved] = useState<ReadingLog | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const elapsedMs = timer
    ? timer.accumulatedMs + (timer.startedAt !== null ? Math.max(0, now - timer.startedAt) : 0)
    : 0;
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const unitLabel = readingUnitLabelKo(language);

  function handleStart() {
    const t = Date.now();
    setNow(t);
    setError(null);
    setJustSaved(null);
    setConfirmDiscard(false);
    writeTimer(key, { accumulatedMs: 0, startedAt: t });
  }

  function handlePauseResume() {
    if (!timer) return;
    const t = Date.now();
    setNow(t);
    if (timer.startedAt !== null) {
      writeTimer(key, { accumulatedMs: timer.accumulatedMs + (t - timer.startedAt), startedAt: null });
    } else {
      writeTimer(key, { accumulatedMs: timer.accumulatedMs, startedAt: t });
    }
  }

  function handleDiscard() {
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    setError(null);
    writeTimer(key, null);
  }

  async function handleFinish() {
    if (!timer || saving) return;
    const t = Date.now();
    const totalMs =
      timer.accumulatedMs + (timer.startedAt !== null ? Math.max(0, t - timer.startedAt) : 0);
    // Freeze the clock while saving so the displayed time matches what is recorded.
    writeTimer(key, { accumulatedMs: totalMs, startedAt: null });
    setSaving(true);
    setError(null);
    const res = await recordReadingTimeAction({ articleId, seconds: Math.round(totalMs / 1000) });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    writeTimer(key, null);
    setJustSaved(res.data[res.data.length - 1] ?? null);
    onRecorded(res.data);
  }

  const lastLog = justSaved ?? readingLogs[readingLogs.length - 1] ?? null;

  return (
    <>
      {/* Inline header trigger / summary */}
      {timer ? (
        <span className="tabular-nums text-accent">
          {running ? "재는 중" : "멈춤"} {formatClock(elapsedSec)}
        </span>
      ) : (
        <>
          <button
            type="button"
            onClick={handleStart}
            className="font-semibold text-accent hover:underline underline-offset-4"
          >
            시간 재기
          </button>
          {lastLog && (
            <span className="tabular-nums">
              {justSaved ? "방금" : "지난번"} {formatDurationKo(lastLog.seconds)} · 분당{" "}
              {readingSpeedPerMinute(lastLog.seconds, lastLog.units).toLocaleString("ko-KR")}
              {unitLabel}
              {readingLogs.length > 1 ? ` · ${readingLogs.length}회` : ""}
            </span>
          )}
        </>
      )}

      {/* Fixed floating stopwatch while a timer exists */}
      {timer && (
        <div
          role="timer"
          aria-live="off"
          className="fixed top-3 right-3 z-30 flex items-center gap-2.5 rounded-full border border-border bg-surface/95 py-1.5 pr-2 pl-3.5 text-xs shadow-md backdrop-blur"
        >
          <span
            className={`font-mono text-sm tabular-nums ${running ? "text-foreground" : "text-muted"}`}
          >
            {formatClock(elapsedSec)}
          </span>
          {error ? (
            <span className="max-w-40 truncate text-bad" title={error}>
              {error}
            </span>
          ) : null}
          <button
            type="button"
            onClick={handlePauseResume}
            disabled={saving}
            className="rounded-full px-2 py-1 text-muted hover:text-foreground disabled:opacity-50"
          >
            {running ? "멈춤" : "계속"}
          </button>
          <button
            type="button"
            onClick={() => void handleFinish()}
            disabled={saving}
            className="rounded-full bg-foreground px-2.5 py-1 font-semibold text-background disabled:opacity-50"
          >
            {saving ? "저장 중…" : "다 읽음"}
          </button>
          <button
            type="button"
            onClick={handleDiscard}
            disabled={saving}
            aria-label="기록 버리기"
            className={`rounded-full px-1.5 py-1 ${confirmDiscard ? "font-semibold text-bad" : "text-muted hover:text-bad"}`}
          >
            {confirmDiscard ? "버릴까요?" : "✕"}
          </button>
        </div>
      )}
    </>
  );
}
