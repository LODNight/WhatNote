import { getTodayIso } from '@whatnote/shared';
import type { GcalEventItem } from './gcal-api';

export interface CalendarDayCell {
  dateIso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export function toMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(year: number, monthIndex0: number): string {
  return `Tháng ${monthIndex0 + 1}, ${year}`;
}

/**
 * Builds a Monday-first calendar grid (35 or 42 cells) for the given year & 0-indexed month.
 */
export function buildMonthGrid(
  year: number,
  monthIndex0: number,
  todayIso: string = getTodayIso()
): CalendarDayCell[] {
  const firstOfMonth = new Date(year, monthIndex0, 1);
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dt = new Date(year, monthIndex0, 1 - startWeekday + i);
    const dateIso = getTodayIso(dt);
    cells.push({
      dateIso,
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex0 && dt.getFullYear() === year,
      isToday: dateIso === todayIso
    });
  }
  return cells;
}

export function getMonthFetchBounds(
  year: number,
  monthIndex0: number
): { minIso: string; maxIso: string } {
  const grid = buildMonthGrid(year, monthIndex0);
  const first = grid[0].dateIso;
  const last = grid[grid.length - 1].dateIso;
  return {
    minIso: `${first}T00:00:00+07:00`,
    maxIso: `${last}T23:59:59+07:00`
  };
}

// --- Instant local cache for Google Calendar events per (calendarId, monthKey) ---
const CACHE_PREFIX = 'whatnote_gcal_events_cache_v1:';

export function getCachedMonthEvents(calendarId: string, monthKey: string): GcalEventItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${calendarId}:${monthKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GcalEventItem[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedMonthEvents(
  calendarId: string,
  monthKey: string,
  events: GcalEventItem[]
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${CACHE_PREFIX}${calendarId}:${monthKey}`, JSON.stringify(events));
  } catch {
    // ignore quota errors
  }
}
