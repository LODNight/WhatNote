import { z } from 'zod';

// --- Common schemas ---
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có dạng YYYY-MM-DD');
export const IsoTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có dạng HH:MM');
export const IsoDateTimeSchema = z.string().min(10);
export const StickyColorSchema = z.enum(['yellow', 'mint', 'sky', 'lavender', 'peach', 'rose']);
export type StickyColor = z.infer<typeof StickyColorSchema>;

export const BaseRecordSchema = z.object({
  id: z.string().uuid(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  deletedAt: IsoDateTimeSchema.nullable()
});

// --- Phase 1: Expenses / Transactions (VND integer) ---
export const TransactionTypeSchema = z.enum(['expense', 'income']);
export type TransactionType = z.infer<typeof TransactionTypeSchema>;

export const EXPENSE_CATEGORIES = [
  'Ăn uống',
  'Di chuyển',
  'Nhà cửa & Hóa đơn',
  'Học tập & Công việc',
  'Mua sắm',
  'Giải trí',
  'Sức khỏe',
  'Khác'
] as const;

export const INCOME_CATEGORIES = [
  'Lương / Giảng dạy',
  'Freelance',
  'Thưởng',
  'Đầu tư',
  'Khác'
] as const;

export const TransactionSchema = BaseRecordSchema.extend({
  type: TransactionTypeSchema,
  amount: z.number().int('Số tiền phải là số nguyên VND').positive('Số tiền phải lớn hơn 0'),
  category: z.string().trim().min(1, 'Vui lòng chọn danh mục').max(60),
  date: IsoDateSchema,
  note: z.string().trim().max(240).default('')
});
export type Transaction = z.infer<typeof TransactionSchema>;

// --- Phase 2: Tasks & Recurrence ---
export const RecurrenceSchema = z.enum(['none', 'daily', 'weekly', 'monthly']);
export type Recurrence = z.infer<typeof RecurrenceSchema>;

export const TaskPrioritySchema = z.enum(['low', 'normal', 'high']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const TaskSchema = BaseRecordSchema.extend({
  title: z.string().trim().min(1, 'Tên công việc không được để trống').max(200),
  date: IsoDateSchema,
  startTime: IsoTimeSchema.nullable().optional().default(null),
  endTime: IsoTimeSchema.nullable().optional().default(null),
  gcalEventId: z.string().min(1).nullable().optional().default(null),
  gcalCalendarId: z.string().min(1).nullable().optional().default(null),
  completed: z.boolean().default(false),
  completedAt: IsoDateTimeSchema.nullable().default(null),
  recurrence: RecurrenceSchema.default('none'),
  priority: TaskPrioritySchema.default('normal'),
  color: StickyColorSchema.nullable().optional().default(null),
  note: z.string().trim().max(400).default('')
});
export type Task = z.infer<typeof TaskSchema>;

// --- Phase 2: Goals & Steps ---
export const GoalStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  done: z.boolean().default(false)
});
export type GoalStep = z.infer<typeof GoalStepSchema>;

export const GoalSchema = BaseRecordSchema.extend({
  title: z.string().trim().min(1, 'Tên mục tiêu không được để trống').max(200),
  description: z.string().trim().max(500).default(''),
  date: IsoDateSchema.nullable().optional().default(null),
  deadline: IsoDateSchema.nullable().default(null),
  color: StickyColorSchema.default('yellow'),
  steps: z.array(GoalStepSchema).default([]),
  posX: z.number().min(0).max(100).optional(),
  posY: z.number().min(0).max(100).optional(),
  rotation: z.number().min(-12).max(12).optional(),
  zIndex: z.number().int().min(1).optional()
});
export type Goal = z.infer<typeof GoalSchema>;

// --- Backup Bundle ---
export const BackupBundleSchema = z.object({
  version: z.literal(1),
  app: z.literal('whatnote-personal'),
  exportedAt: IsoDateTimeSchema,
  transactions: z.array(TransactionSchema).default([]),
  tasks: z.array(TaskSchema).default([]),
  goals: z.array(GoalSchema).default([])
});
export type BackupBundle = z.infer<typeof BackupBundleSchema>;

// --- Pure Helpers ---
export function getTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateIso: string): string {
  return dateIso.slice(0, 7);
}

export function shiftIsoDate(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getTodayIso(dt);
}

export function nextRecurrenceDate(dateIso: string, recurrence: Recurrence): string | null {
  if (recurrence === 'none') return null;
  const [y, m, d] = dateIso.split('-').map(Number);
  if (recurrence === 'daily') return getTodayIso(new Date(y, m - 1, d + 1));
  if (recurrence === 'weekly') return getTodayIso(new Date(y, m - 1, d + 7));
  if (recurrence === 'monthly') {
    const targetMonth = m; // 0-indexed next month = m
    const lastDayNextMonth = new Date(y, targetMonth + 1, 0).getDate();
    const clampedDay = Math.min(d, lastDayNextMonth);
    return getTodayIso(new Date(y, targetMonth, clampedDay));
  }
  return null;
}

export function formatTaskTimeRange(task: Pick<Task, 'startTime' | 'endTime'>): string {
  if (!task.startTime) return '';
  return task.endTime ? `${task.startTime} – ${task.endTime}` : task.startTime;
}

export function formatVnd(amount: number): string {
  const rounded = Math.round(amount);
  return new Intl.NumberFormat('vi-VN').format(rounded) + ' ₫';
}

export interface MonthlyExpenseSummary {
  month: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  count: number;
  expenseByCategory: Array<{ category: string; amount: number; percent: number }>;
}

export function summarizeMonthTransactions(
  transactions: Transaction[],
  monthKey: string
): MonthlyExpenseSummary {
  const active = transactions.filter(
    (t) => t.deletedAt === null && getMonthKey(t.date) === monthKey
  );
  let totalIncome = 0;
  let totalExpense = 0;
  const categoryMap = new Map<string, number>();

  for (const item of active) {
    if (item.type === 'income') {
      totalIncome += item.amount;
    } else {
      totalExpense += item.amount;
      categoryMap.set(item.category, (categoryMap.get(item.category) ?? 0) + item.amount);
    }
  }

  const expenseByCategory = Array.from(categoryMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percent: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    month: monthKey,
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    count: active.length,
    expenseByCategory
  };
}

export function calcGoalProgress(goal: Pick<Goal, 'steps'>): {
  done: number;
  total: number;
  percent: number;
} {
  const total = goal.steps.length;
  if (total === 0) return { done: 0, total: 0, percent: 0 };
  const done = goal.steps.filter((s) => s.done).length;
  return { done, total, percent: Math.round((done / total) * 100) };
}
