import { getTodayIso } from '@whatnote/shared';
import type { GcalCalendarItem, GcalEventItem } from './gcal-api';

export interface CalendarDayCell {
  dateIso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export interface CachedMonthEntry {
  syncedAt: number;
  events: GcalEventItem[];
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

// --- Persistent fetch-once cache for Google Calendar events & calendar list ---
const EVENTS_CACHE_PREFIX = 'whatnote_gcal_events_cache_v2:';
const CALS_CACHE_KEY = 'whatnote_gcal_calendars_cache_v1';

export function getCachedMonthEntry(calendarId: string, monthKey: string): CachedMonthEntry | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${EVENTS_CACHE_PREFIX}${calendarId}:${monthKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedMonthEntry;
    if (!parsed || !Array.isArray(parsed.events)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getCachedMonthEvents(calendarId: string, monthKey: string): GcalEventItem[] {
  return getCachedMonthEntry(calendarId, monthKey)?.events ?? [];
}

export function saveCachedMonthEvents(
  calendarId: string,
  monthKey: string,
  events: GcalEventItem[]
): CachedMonthEntry {
  const entry: CachedMonthEntry = { syncedAt: Date.now(), events };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`${EVENTS_CACHE_PREFIX}${calendarId}:${monthKey}`, JSON.stringify(entry));
    } catch {
      // ignore quota errors
    }
  }
  return entry;
}

export function getCachedCalendars(): GcalCalendarItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CALS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GcalCalendarItem[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedCalendars(cals: GcalCalendarItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CALS_CACHE_KEY, JSON.stringify(cals));
  } catch {
    // ignore quota errors
  }
}

export function clearGcalCaches(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CALS_CACHE_KEY);
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(EVENTS_CACHE_PREFIX) || k.startsWith('whatnote_gcal_events_cache_v1:'))) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}
