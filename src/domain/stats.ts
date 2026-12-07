import type { OutputType } from "./schemas";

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
