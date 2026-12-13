import type { Language, OutputType } from "./schemas";

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  completedToday: boolean;
  totalActiveDays: number;
}

function addDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

/**
 * Formats a Date in `Asia/Seoul` as `YYYY-MM-DD` for consistent Korean daily streak tracking.
 */
export function toSeoulDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function computeStudyStreak(
  localDates: readonly string[],
  todayLocalDate: string = toSeoulDateString(),
): StreakSummary {
  const uniqueSorted = [...new Set(localDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, longestStreak: 0, completedToday: false, totalActiveDays: 0 };
  }

  const daySet = new Set(uniqueSorted);
  const completedToday = daySet.has(todayLocalDate);
  const yesterday = addDays(todayLocalDate, -1);

  let currentStreak = 0;
  let cursor: string | null = completedToday
    ? todayLocalDate
    : daySet.has(yesterday)
      ? yesterday
      : null;

  while (cursor && daySet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (addDays(uniqueSorted[i - 1], 1) === uniqueSorted[i]) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    completedToday,
    totalActiveDays: uniqueSorted.length,
  };
}

export interface GradedSample {
  outputType: OutputType;
  comprehensionScore: number;
  expressionScore: number;
  createdAt: string;
}

export interface TrackTrendSummary {
  count: number;
  avgComprehension: number | null;
  avgExpression: number | null;
  recentDeltaComprehension: number | null;
}

export function summarizeTrackTrend(
  samples: readonly GradedSample[],
  track: OutputType,
): TrackTrendSummary {
  const filtered = samples
    .filter((s) => s.outputType === track)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (filtered.length === 0) {
    return {
      count: 0,
      avgComprehension: null,
      avgExpression: null,
      recentDeltaComprehension: null,
    };
  }

  const avgComprehension = Math.round(
    filtered.reduce((acc, s) => acc + s.comprehensionScore, 0) / filtered.length,
  );
  const avgExpression = Math.round(
    filtered.reduce((acc, s) => acc + s.expressionScore, 0) / filtered.length,
  );

  let recentDeltaComprehension: number | null = null;
  if (filtered.length >= 2) {
    const latest = filtered[filtered.length - 1].comprehensionScore;
    const prevSlice = filtered.slice(Math.max(0, filtered.length - 4), filtered.length - 1);
    const prevAvg = prevSlice.reduce((a, s) => a + s.comprehensionScore, 0) / prevSlice.length;
    recentDeltaComprehension = Math.round(latest - prevAvg);
  }

  return {
    count: filtered.length,
    avgComprehension,
    avgExpression,
    recentDeltaComprehension,
  };
}

export interface ReadingSpeedSample {
  language: Language;
  seconds: number;
  units: number;
  recordedAt: string;
}

export interface ReadingSpeedSummary {
  language: Language;
  count: number;
  totalMinutes: number;
  /** Total units / total minutes across all samples (time-weighted). */
  avgPerMinute: number | null;
  /** Time-weighted speed of the earliest `window` samples. */
  earlyPerMinute: number | null;
  /** Time-weighted speed of the latest `window` samples. */
  recentPerMinute: number | null;
  /** Percent change from early to recent window, null until there are at least 2 samples. */
  changePercent: number | null;
  /** Chronological per-session speeds (oldest first) for sparklines or later analysis. */
  series: number[];
}

/** Units read per minute for one timed session. */
export function readingSpeedPerMinute(seconds: number, units: number): number {
  if (seconds <= 0) return 0;
  return Math.round(units / (seconds / 60));
}

function weightedSpeed(samples: readonly ReadingSpeedSample[]): number | null {
  const seconds = samples.reduce((a, s) => a + s.seconds, 0);
  if (seconds <= 0) return null;
  const units = samples.reduce((a, s) => a + s.units, 0);
  return readingSpeedPerMinute(seconds, units);
}

/**
 * Summarizes self-timed reading speed for one language: overall average plus an
 * early-vs-recent comparison (up to 3 sessions per window, never overlapping).
 */
export function summarizeReadingSpeed(
  samples: readonly ReadingSpeedSample[],
  language: Language,
): ReadingSpeedSummary {
  const sorted = samples
    .filter((s) => s.language === language && s.seconds > 0 && s.units > 0)
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));

  const totalSeconds = sorted.reduce((a, s) => a + s.seconds, 0);
  const window = Math.min(3, Math.floor(sorted.length / 2));
  const earlyPerMinute = window > 0 ? weightedSpeed(sorted.slice(0, window)) : null;
  const recentPerMinute = window > 0 ? weightedSpeed(sorted.slice(-window)) : null;
  const changePercent =
    earlyPerMinute && recentPerMinute !== null
      ? Math.round(((recentPerMinute - earlyPerMinute) / earlyPerMinute) * 100)
      : null;

  return {
    language,
    count: sorted.length,
    totalMinutes: Math.round(totalSeconds / 60),
    avgPerMinute: weightedSpeed(sorted),
    earlyPerMinute,
    recentPerMinute,
    changePercent,
    series: sorted.map((s) => readingSpeedPerMinute(s.seconds, s.units)),
  };
}
