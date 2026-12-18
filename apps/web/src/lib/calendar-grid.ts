import { getTodayIso, type StickyColor } from '@whatnote/shared';
import { getEventDateKey, type GcalCalendarItem, type GcalEventItem } from './gcal-api';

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
const PENDING_DELETES_KEY = 'whatnote_gcal_pending_deletes_v1';
const GCAL_EVENT_COLORS_KEY = 'whatnote_gcal_event_colors_v1';

export interface PendingGcalDelete {
  calendarId: string;
  eventId: string;
  queuedAt: number;
}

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

/**
 * Updates/inserts an event into the cached month entry matching the event's own date (YYYY-MM).
 * Only mutates month caches that already exist so unvisited months still fetch completely on demand.
 * If the event moved from a different month, removes it from the previous month's cache as well.
 */
export function upsertCachedEventForDate(
  calendarScope: string,
  event: GcalEventItem,
  previousDateIso?: string | null
): void {
  const newDate = getEventDateKey(event);
  const newMonthKey = newDate ? newDate.slice(0, 7) : '';
  const prevMonthKey = previousDateIso ? previousDateIso.slice(0, 7) : '';

  if (prevMonthKey && prevMonthKey !== newMonthKey) {
    const prevEntry = getCachedMonthEntry(calendarScope, prevMonthKey);
    if (prevEntry) {
      saveCachedMonthEvents(
        calendarScope,
        prevMonthKey,
        prevEntry.events.filter((e) => e.id !== event.id)
      );
    }
  }

  if (!newMonthKey) return;
  const targetEntry = getCachedMonthEntry(calendarScope, newMonthKey);
  if (!targetEntry) return;

  const exists = targetEntry.events.some((e) => e.id === event.id);
  const nextEvents = exists
    ? targetEntry.events.map((e) => (e.id === event.id ? event : e))
    : [...targetEntry.events, event];
  saveCachedMonthEvents(calendarScope, newMonthKey, nextEvents);
}

/**
 * Removes an event by ID from the relevant cached month entry (or all cached months if dateIso is omitted).
 */
export function removeCachedEventById(
  calendarScope: string,
  eventId: string,
  dateIso?: string | null
): void {
  if (dateIso) {
    const mk = dateIso.slice(0, 7);
    const entry = getCachedMonthEntry(calendarScope, mk);
    if (entry) {
      saveCachedMonthEvents(
        calendarScope,
        mk,
        entry.events.filter((e) => e.id !== eventId)
      );
    }
    return;
  }

  if (typeof window === 'undefined') return;
  const prefix = `${EVENTS_CACHE_PREFIX}${calendarScope}:`;
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(prefix)) continue;
    const mk = k.slice(prefix.length);
    const entry = getCachedMonthEntry(calendarScope, mk);
    if (entry && entry.events.some((e) => e.id === eventId)) {
      saveCachedMonthEvents(
        calendarScope,
        mk,
        entry.events.filter((e) => e.id !== eventId)
      );
    }
  }
}

export function getPendingGcalDeletes(): PendingGcalDelete[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PENDING_DELETES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingGcalDelete[]) : [];
  } catch {
    return [];
  }
}

export function enqueuePendingGcalDelete(
  calendarId: string,
  eventId: string
): PendingGcalDelete[] {
  // Always re-read latest queue before writing to minimize cross-tab overwrite risk
  const current = getPendingGcalDeletes();
  if (current.some((item) => item.calendarId === calendarId && item.eventId === eventId)) {
    return current;
  }
  const next: PendingGcalDelete[] = [
    ...current,
    { calendarId, eventId, queuedAt: Date.now() }
  ];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PENDING_DELETES_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function removePendingGcalDelete(
  calendarId: string,
  eventId: string
): PendingGcalDelete[] {
  // Re-read latest queue before writing so concurrent tabs don't clobber new entries
  const current = getPendingGcalDeletes();
  const next = current.filter(
    (item) => !(item.calendarId === calendarId && item.eventId === eventId)
  );
  if (typeof window !== 'undefined') {
    try {
      if (next.length === 0) {
        localStorage.removeItem(PENDING_DELETES_KEY);
      } else {
        localStorage.setItem(PENDING_DELETES_KEY, JSON.stringify(next));
      }
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function getGcalEventColorOverrides(): Record<string, StickyColor> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(GCAL_EVENT_COLORS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StickyColor>)
      : {};
  } catch {
    return {};
  }
}

export function setGcalEventColorOverride(
  eventId: string,
  color: StickyColor | null
): Record<string, StickyColor> {
  const current = getGcalEventColorOverrides();
  const next: Record<string, StickyColor> = { ...current };
  if (color) {
    next[eventId] = color;
  } else {
    delete next[eventId];
  }
  if (typeof window !== 'undefined') {
    try {
      if (Object.keys(next).length === 0) {
        localStorage.removeItem(GCAL_EVENT_COLORS_KEY);
      } else {
        localStorage.setItem(GCAL_EVENT_COLORS_KEY, JSON.stringify(next));
      }
    } catch {
      // ignore quota errors
    }
  }
  return next;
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
