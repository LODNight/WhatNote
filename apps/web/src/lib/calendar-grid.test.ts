import { describe, expect, it } from 'vitest';
import { buildMonthGrid, formatMonthLabel, getMonthFetchBounds, toMonthKey } from './calendar-grid';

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
