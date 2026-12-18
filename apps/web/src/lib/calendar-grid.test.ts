import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  enqueuePendingGcalDelete,
  formatMonthLabel,
  getCachedMonthEntry,
  getGcalEventColorOverrides,
  getMonthFetchBounds,
  getPendingGcalDeletes,
  removePendingGcalDelete,
  saveCachedMonthEvents,
  setGcalEventColorOverride,
  toMonthKey,
  upsertCachedEventForDate
} from './calendar-grid';

describe('Native calendar grid helpers', () => {
  it('builds a Monday-first month grid with correct today marker', () => {
    // Dec 2026: Dec 1 is Tuesday -> Monday-first grid starts on 2026-11-30
    const grid = buildMonthGrid(2026, 11, '2026-12-16');
    expect(grid.length).toBe(35);
    expect(grid[0].dateIso).toBe('2026-11-30');
    expect(grid[0].inCurrentMonth).toBe(false);
    expect(grid[1].dateIso).toBe('2026-12-01');
    expect(grid[1].inCurrentMonth).toBe(true);

    const todayCell = grid.find((c) => c.dateIso === '2026-12-16');
    expect(todayCell?.isToday).toBe(true);
    expect(grid.filter((c) => c.isToday)).toHaveLength(1);
  });

  it('computes fetch bounds spanning first to last visible grid cell', () => {
    const bounds = getMonthFetchBounds(2026, 11);
    expect(bounds.minIso).toBe('2026-11-30T00:00:00+07:00');
    expect(bounds.maxIso).toBe('2027-01-03T23:59:59+07:00');
    expect(toMonthKey(2026, 11)).toBe('2026-12');
    expect(formatMonthLabel(2026, 11)).toBe('Tháng 12, 2026');
  });
});

describe('Month cache cross-month updates & pendingGcalDeletes queue', () => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, v);
    }
  };

  beforeEach(() => {
    store.clear();
    (globalThis as unknown as { window?: unknown; localStorage?: Storage }).window = globalThis;
    (globalThis as unknown as { localStorage?: Storage }).localStorage = mockStorage;
  });

  afterEach(() => {
    store.clear();
  });

  it('updates target month cache and removes from previous month when moving across months', () => {
    saveCachedMonthEvents('__all__', '2026-12', [
      { id: 'ev-1', summary: 'Sự kiện cũ', start: { date: '2026-12-28' } }
    ]);
    saveCachedMonthEvents('__all__', '2027-01', []);

    upsertCachedEventForDate(
      '__all__',
      { id: 'ev-1', summary: 'Sự kiện dời tháng', start: { date: '2027-01-05' } },
      '2026-12-28'
    );

    expect(getCachedMonthEntry('__all__', '2026-12')?.events).toHaveLength(0);
    expect(getCachedMonthEntry('__all__', '2027-01')?.events).toHaveLength(1);
    expect(getCachedMonthEntry('__all__', '2027-01')?.events[0].summary).toBe('Sự kiện dời tháng');

    // Uncached month remains uncached so navigating there still fetches full month from Google
    upsertCachedEventForDate('__all__', {
      id: 'ev-2',
      summary: 'Tháng chưa cache',
      start: { date: '2027-03-10' }
    });
    expect(getCachedMonthEntry('__all__', '2027-03')).toBeNull();
  });

  it('deduplicates and safely removes entries in pendingGcalDeletes queue', () => {
    enqueuePendingGcalDelete('primary', 'a0event1');
    enqueuePendingGcalDelete('primary', 'a0event1');
    enqueuePendingGcalDelete('work@group.calendar.google.com', 'a0event2');

    expect(getPendingGcalDeletes()).toHaveLength(2);

    removePendingGcalDelete('primary', 'a0event1');
    const remaining = getPendingGcalDeletes();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].eventId).toBe('a0event2');

    removePendingGcalDelete('work@group.calendar.google.com', 'a0event2');
    expect(getPendingGcalDeletes()).toHaveLength(0);
  });

  it('stores, updates, and clears local-only color overrides for Google Calendar events', () => {
    expect(getGcalEventColorOverrides()).toEqual({});

    setGcalEventColorOverride('gcal-ev-1', 'sky');
    setGcalEventColorOverride('gcal-ev-2', 'peach');
    expect(getGcalEventColorOverrides()).toEqual({
      'gcal-ev-1': 'sky',
      'gcal-ev-2': 'peach'
    });

    setGcalEventColorOverride('gcal-ev-1', null);
    expect(getGcalEventColorOverrides()).toEqual({ 'gcal-ev-2': 'peach' });

    setGcalEventColorOverride('gcal-ev-2', null);
    expect(getGcalEventColorOverrides()).toEqual({});
  });
});
