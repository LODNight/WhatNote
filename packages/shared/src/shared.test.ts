import { describe, expect, it } from 'vitest';
import {
  BackupBundleSchema,
  TransactionSchema,
  calcGoalProgress,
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
});
