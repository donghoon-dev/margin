export type SrsRating = "again" | "hard" | "good" | "easy";

export const SRS_RATING_LABELS_KO: Record<SrsRating, string> = {
  again: "다시",
  hard: "어려움",
  good: "알맞음",
  easy: "쉬움",
};

export interface SrsScheduleState {
  intervalDays: number;
  easeFactor: number;
  reps: number;
  lapses: number;
  dueAt: string;
  lastReviewedAt: string | null;
}

const MIN_EASE = 1.3;
const TEN_MINUTES_DAYS = 10 / (60 * 24);
const ONE_HOUR_DAYS = 1 / 24;

function roundInterval(days: number): number {
  if (days < 1) return Number(days.toFixed(4));
  return Math.max(1, Math.round(days * 10) / 10);
}

/**
 * Pure Anki-inspired SM-2 scheduler supporting intra-day learning steps and long-term intervals.
 */
export function scheduleCardReview(
  state: Pick<SrsScheduleState, "intervalDays" | "easeFactor" | "reps" | "lapses">,
  rating: SrsRating,
  now: Date = new Date(),
): SrsScheduleState {
  let ease = Math.max(MIN_EASE, state.easeFactor || 2.5);
  let reps = Math.max(0, state.reps || 0);
  let lapses = Math.max(0, state.lapses || 0);
  const prevInterval = Math.max(0, state.intervalDays || 0);

  let nextIntervalDays: number;

  if (rating === "again") {
    nextIntervalDays = TEN_MINUTES_DAYS;
    ease = Math.max(MIN_EASE, Number((ease - 0.2).toFixed(2)));
    if (reps > 0) lapses += 1;
    reps = 0;
  } else if (rating === "hard") {
    if (reps === 0) {
      nextIntervalDays = ONE_HOUR_DAYS;
    } else if (reps === 1) {
      nextIntervalDays = 1;
    } else {
      nextIntervalDays = Math.max(1, roundInterval(prevInterval * 1.2));
    }
    ease = Math.max(MIN_EASE, Number((ease - 0.15).toFixed(2)));
    reps += 1;
  } else if (rating === "good") {
    if (reps === 0) {
      nextIntervalDays = 1;
    } else if (reps === 1) {
      nextIntervalDays = 3;
    } else {
      nextIntervalDays = Math.max(1, roundInterval(prevInterval * ease));
    }
    reps += 1;
  } else {
    // easy
    if (reps === 0) {
      nextIntervalDays = 4;
    } else if (reps === 1) {
      nextIntervalDays = 7;
    } else {
      nextIntervalDays = Math.max(2, roundInterval(prevInterval * ease * 1.3));
    }
    ease = Number((ease + 0.15).toFixed(2));
    reps += 1;
  }

  const dueMs = now.getTime() + nextIntervalDays * 24 * 60 * 60 * 1000;

  return {
    intervalDays: nextIntervalDays,
    easeFactor: ease,
    reps,
    lapses,
    dueAt: new Date(dueMs).toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

export function formatIntervalKo(days: number): string {
  const minutes = Math.round(days * 24 * 60);
  if (minutes < 60) return `${Math.max(1, minutes)}분`;
  const hours = Math.round(days * 24);
  if (hours < 24) return `${hours}시간`;
  const roundedDays = Math.round(days);
  if (roundedDays < 30) return `${roundedDays}일`;
  const months = Math.round((days / 30) * 10) / 10;
  return `${months}개월`;
}

export function previewIntervalsKo(
  state: Pick<SrsScheduleState, "intervalDays" | "easeFactor" | "reps" | "lapses">,
  now: Date = new Date(),
): Record<SrsRating, string> {
  return {
    again: formatIntervalKo(scheduleCardReview(state, "again", now).intervalDays),
    hard: formatIntervalKo(scheduleCardReview(state, "hard", now).intervalDays),
    good: formatIntervalKo(scheduleCardReview(state, "good", now).intervalDays),
    easy: formatIntervalKo(scheduleCardReview(state, "easy", now).intervalDays),
  };
}
