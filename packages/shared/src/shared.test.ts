import { describe, expect, it } from 'vitest';
import {
  BackupBundleSchema,
  TaskSchema,
  TransactionSchema,
  calcGoalProgress,
  formatTaskTimeRange,
  formatVnd,
  nextRecurrenceDate,
  summarizeMonthTransactions,
  type Transaction
} from './index.js';

describe('@whatnote/shared', () => {
  it('validates VND integer transactions and rejects decimals or negative numbers', () => {
    const valid = TransactionSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      type: 'expense',
      amount: 45000,
      category: 'Ăn uống',
      date: '2026-12-16',
      note: 'Cơm trưa',
      createdAt: '2026-12-16T05:00:00.000Z',
      updatedAt: '2026-12-16T05:00:00.000Z',
      deletedAt: null
    });
    expect(valid.success).toBe(true);

    const decimal = TransactionSchema.safeParse({
      ...valid.data,
      amount: 45.5
    });
    expect(decimal.success).toBe(false);

    const negative = TransactionSchema.safeParse({
      ...valid.data,
      amount: -1000
    });
    expect(negative.success).toBe(false);
  });

  it('summarizes monthly transactions while ignoring soft-deleted items', () => {
    const items: Transaction[] = [
      {
        id: '550e8400-e29b-41d4-a716-446655440001',
        type: 'income',
        amount: 10000000,
        category: 'Lương / Giảng dạy',
        date: '2026-12-01',
        note: '',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        deletedAt: null
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440002',
        type: 'expense',
        amount: 300000,
        category: 'Ăn uống',
        date: '2026-12-05',
        note: '',
        createdAt: '2026-12-05T00:00:00.000Z',
        updatedAt: '2026-12-05T00:00:00.000Z',
        deletedAt: null
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440003',
        type: 'expense',
        amount: 700000,
        category: 'Nhà cửa & Hóa đơn',
        date: '2026-12-10',
        note: '',
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
        deletedAt: null
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440004',
        type: 'expense',
        amount: 999999,
        category: 'Mua sắm',
        date: '2026-12-12',
        note: 'Đã xóa',
        createdAt: '2026-12-12T00:00:00.000Z',
        updatedAt: '2026-12-12T00:00:00.000Z',
        deletedAt: '2026-12-13T00:00:00.000Z'
      }
    ];

    const summary = summarizeMonthTransactions(items, '2026-12');
    expect(summary.totalIncome).toBe(10000000);
    expect(summary.totalExpense).toBe(1000000);
    expect(summary.balance).toBe(9000000);
    expect(summary.count).toBe(3);
    expect(summary.expenseByCategory[0]).toEqual({
      category: 'Nhà cửa & Hóa đơn',
      amount: 700000,
      percent: 70
    });
  });

  it('computes recurrence dates including month-end clamping', () => {
    expect(nextRecurrenceDate('2026-12-16', 'none')).toBeNull();
    expect(nextRecurrenceDate('2026-12-16', 'daily')).toBe('2026-12-17');
    expect(nextRecurrenceDate('2026-12-16', 'weekly')).toBe('2026-12-23');
    expect(nextRecurrenceDate('2026-01-31', 'monthly')).toBe('2026-02-28');
  });

  it('calculates goal progress accurately', () => {
    expect(calcGoalProgress({ steps: [] })).toEqual({ done: 0, total: 0, percent: 0 });
    expect(
      calcGoalProgress({
        steps: [
          { id: '1', title: 'A', done: true },
          { id: '2', title: 'B', done: false },
          { id: '3', title: 'C', done: true }
        ]
      })
    ).toEqual({ done: 2, total: 3, percent: 67 });
  });

  it('formats VND cleanly and validates backup bundle schema', () => {
    expect(formatVnd(125000)).toContain('125');
    expect(formatVnd(125000)).toContain('₫');

    const bundle = BackupBundleSchema.safeParse({
      version: 1,
      app: 'whatnote-personal',
      exportedAt: '2026-12-16T06:00:00.000Z',
      transactions: [],
      tasks: [],
      goals: []
    });
    expect(bundle.success).toBe(true);
  });

  it('validates optional task startTime/endTime and formats task time ranges', () => {
    const baseTask = {
      id: '550e8400-e29b-41d4-a716-446655440010',
      title: 'Dạy lớp JSA18',
      date: '2026-12-18',
      createdAt: '2026-12-18T05:00:00.000Z',
      updatedAt: '2026-12-18T05:00:00.000Z',
      deletedAt: null
    };

    const withoutTime = TaskSchema.parse(baseTask);
    expect(withoutTime.startTime).toBeNull();
    expect(withoutTime.endTime).toBeNull();
    expect(formatTaskTimeRange(withoutTime)).toBe('');

    const withTime = TaskSchema.parse({
      ...baseTask,
      startTime: '19:00',
      endTime: '21:00'
    });
    expect(withTime.startTime).toBe('19:00');
    expect(withTime.endTime).toBe('21:00');
    expect(formatTaskTimeRange(withTime)).toBe('19:00 – 21:00');
    expect(formatTaskTimeRange({ startTime: '08:30', endTime: null })).toBe('08:30');

    const invalidTime = TaskSchema.safeParse({ ...baseTask, startTime: '25:99' });
    expect(invalidTime.success).toBe(false);

    // Backwards-compatible default for Google Calendar link & color fields
    expect(withoutTime.gcalEventId).toBeNull();
    expect(withoutTime.gcalCalendarId).toBeNull();
    expect(withoutTime.color).toBeNull();

    const linkedTask = TaskSchema.parse({
      ...baseTask,
      color: 'peach',
      gcalEventId: 'a0550e8400e29b41d4a716446655440010',
      gcalCalendarId: 'primary'
    });
    expect(linkedTask.color).toBe('peach');
    expect(linkedTask.gcalEventId).toBe('a0550e8400e29b41d4a716446655440010');
    expect(linkedTask.gcalCalendarId).toBe('primary');

    const invalidColor = TaskSchema.safeParse({ ...baseTask, color: 'neon-green' });
    expect(invalidColor.success).toBe(false);
  });
});
