import type { CheckInTracker, DailyCheckIn } from '../types';

export interface CheckInStats {
  todayCheckedIn: boolean;
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  totalMinutes: number;
  weekCheckedDays: number;
  weeklyGoalDays: number;
  weeklyGoalMet: boolean;
}

export interface HeatmapDay {
  dateKey: string;
  level: 0 | 1 | 2 | 3 | 4;
  record?: DailyCheckIn;
  isToday: boolean;
  isFuture: boolean;
}

export interface HeatmapWeek {
  monthLabel: string;
  days: HeatmapDay[];
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parseLocalDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function getLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function shiftLocalDate(dateKey: string, deltaDays: number): string {
  const dt = parseLocalDate(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function getMondayOfWeek(dateKey: string): string {
  const dt = parseLocalDate(dateKey);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon, ...
  const offsetFromMonday = day === 0 ? 6 : day - 1;
  return shiftLocalDate(dateKey, -offsetFromMonday);
}

export function isCheckedIn(record?: DailyCheckIn): boolean {
  if (!record) return false;
  return record.habitIds.length > 0 || record.minutes > 0;
}

export function getCheckInLevel(record?: DailyCheckIn): 0 | 1 | 2 | 3 | 4 {
  if (!isCheckedIn(record) || !record) return 0;
  if (record.habitIds.length >= 4 || record.minutes >= 120) return 4;
  if (record.habitIds.length >= 3 || record.minutes >= 60) return 3;
  if (record.habitIds.length >= 2 || record.minutes >= 30) return 2;
  return 1;
}

export function clampWeeklyGoalDays(days: number): number {
  if (!Number.isFinite(days)) return 5;
  return Math.max(3, Math.min(7, Math.round(days)));
}

export function computeCheckInStats(
  tracker: CheckInTracker,
  todayKey: string = getLocalDateKey()
): CheckInStats {
  const checkedKeys = Object.keys(tracker.records)
    .filter((k) => k <= todayKey && isCheckedIn(tracker.records[k]))
    .sort();

  const checkedSet = new Set(checkedKeys);
  const todayCheckedIn = checkedSet.has(todayKey);

  // Graceful morning streak: if today isn't checked in yet, keep yesterday's streak alive.
  let currentStreak = 0;
  let cursor = todayCheckedIn ? todayKey : shiftLocalDate(todayKey, -1);
  while (checkedSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftLocalDate(cursor, -1);
  }

  let longestStreak = 0;
  let running = 0;
  let prevKey: string | null = null;
  for (const key of checkedKeys) {
    if (prevKey !== null && shiftLocalDate(prevKey, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevKey = key;
  }

  let totalMinutes = 0;
  for (const key of checkedKeys) {
    totalMinutes += Math.max(0, tracker.records[key]?.minutes ?? 0);
  }

  const monday = getMondayOfWeek(todayKey);
  let weekCheckedDays = 0;
  for (let i = 0; i < 7; i += 1) {
    const dayKey = shiftLocalDate(monday, i);
    if (dayKey <= todayKey && checkedSet.has(dayKey)) {
      weekCheckedDays += 1;
    }
  }

  const weeklyGoalDays = clampWeeklyGoalDays(tracker.weeklyGoalDays);

  return {
    todayCheckedIn,
    currentStreak,
    longestStreak,
    totalDays: checkedKeys.length,
    totalMinutes,
    weekCheckedDays,
    weeklyGoalDays,
    weeklyGoalMet: weekCheckedDays >= weeklyGoalDays,
  };
}

export function buildHeatmapWeeks(
  tracker: CheckInTracker,
  numWeeks: number = 12,
  todayKey: string = getLocalDateKey()
): HeatmapWeek[] {
  const safeWeeks = Math.max(1, numWeeks);
  const currentMonday = getMondayOfWeek(todayKey);
  const firstMonday = shiftLocalDate(currentMonday, -(safeWeeks - 1) * 7);

  const weeks: HeatmapWeek[] = [];
  for (let w = 0; w < safeWeeks; w += 1) {
    const weekStart = shiftLocalDate(firstMonday, w * 7);
    const days: HeatmapDay[] = [];
    let monthLabel = '';

    for (let d = 0; d < 7; d += 1) {
      const dateKey = shiftLocalDate(weekStart, d);
      const dt = parseLocalDate(dateKey);
      if (d === 0 && w === 0) {
        monthLabel = `${dt.getMonth() + 1}月`;
      } else if (dt.getDate() === 1) {
        monthLabel = `${dt.getMonth() + 1}月`;
      }

      const record = tracker.records[dateKey];
      const isFuture = dateKey > todayKey;
      days.push({
        dateKey,
        level: isFuture ? 0 : getCheckInLevel(record),
        record,
        isToday: dateKey === todayKey,
        isFuture,
      });
    }

    weeks.push({ monthLabel, days });
  }

  return weeks;
}
