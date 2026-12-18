import Dexie, { type EntityTable } from 'dexie';
import {
  BackupBundleSchema,
  GoalSchema,
  TaskSchema,
  TransactionSchema,
  nextRecurrenceDate,
  type BackupBundle,
  type Goal,
  type GoalStep,
  type Recurrence,
  type StickyColor,
  type Task,
  type TaskPriority,
  type Transaction,
  type TransactionType
} from '@whatnote/shared';

class WhatNotePersonalDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  goals!: EntityTable<Goal, 'id'>;

  constructor() {
    super('whatnote_personal_v1');
    this.version(1).stores({
      transactions: 'id, date, type, category, updatedAt, deletedAt',
      tasks: 'id, date, completed, recurrence, updatedAt, deletedAt',
      goals: 'id, deadline, updatedAt, deletedAt'
    });
  }
}

export const db = new WhatNotePersonalDB();

function nowIso(): string {
  return new Date().toISOString();
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ---------------- Transactions ----------------

export async function listActiveTransactions(): Promise<Transaction[]> {
  const all = await db.transactions.toArray();
  return all
    .filter((t) => t.deletedAt === null)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  category: string;
  date: string;
  note?: string;
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  const ts = nowIso();
  const parsed = TransactionSchema.parse({
    id: makeUuid(),
    type: input.type,
    amount: Math.round(Number(input.amount)),
    category: input.category.trim(),
    date: input.date,
    note: (input.note ?? '').trim(),
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null
  });
  await db.transactions.add(parsed);
  return parsed;
}

export async function updateTransaction(
  id: string,
  patch: Partial<TransactionInput>
): Promise<Transaction> {
  const existing = await db.transactions.get(id);
  if (!existing || existing.deletedAt !== null) {
    throw new Error('Không tìm thấy khoản thu/chi này.');
  }
  const updated = TransactionSchema.parse({
    ...existing,
    ...patch,
    amount: patch.amount !== undefined ? Math.round(Number(patch.amount)) : existing.amount,
    note: patch.note !== undefined ? patch.note.trim() : existing.note,
    updatedAt: nowIso()
  });
  await db.transactions.put(updated);
  return updated;
}

export async function softDeleteTransaction(id: string): Promise<void> {
  const existing = await db.transactions.get(id);
  if (!existing) return;
  const ts = nowIso();
  await db.transactions.put({ ...existing, deletedAt: ts, updatedAt: ts });
}

// ---------------- Tasks ----------------

export async function listActiveTasks(): Promise<Task[]> {
  const all = await db.tasks.toArray();
  return all
    .filter((t) => t.deletedAt === null)
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const prioRank: Record<TaskPriority, number> = { high: 0, normal: 1, low: 2 };
      if (prioRank[a.priority] !== prioRank[b.priority]) {
        return prioRank[a.priority] - prioRank[b.priority];
      }
      return a.date.localeCompare(b.date) || b.createdAt.localeCompare(a.createdAt);
    });
}

export interface TaskInput {
  title: string;
  date: string;
  startTime?: string | null;
  endTime?: string | null;
  gcalEventId?: string | null;
  gcalCalendarId?: string | null;
  recurrence?: Recurrence;
  priority?: TaskPriority;
  color?: StickyColor | null;
  note?: string;
}

export async function createTask(input: TaskInput): Promise<Task> {
  const ts = nowIso();
  const startTime = input.startTime?.trim() || null;
  const endTime = input.endTime?.trim() || null;
  const gcalEventId = input.gcalEventId?.trim() || null;
  const gcalCalendarId = input.gcalCalendarId?.trim() || null;
  const parsed = TaskSchema.parse({
    id: makeUuid(),
    title: input.title.trim(),
    date: input.date,
    startTime,
    endTime,
    gcalEventId,
    gcalCalendarId,
    completed: false,
    completedAt: null,
    recurrence: input.recurrence ?? 'none',
    priority: input.priority ?? 'normal',
    color: input.color ?? null,
    note: (input.note ?? '').trim(),
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null
  });
  await db.tasks.add(parsed);
  return parsed;
}

export async function updateTask(
  id: string,
  patch: Partial<TaskInput & { completed: boolean }>
): Promise<Task> {
  const existing = await db.tasks.get(id);
  if (!existing || existing.deletedAt !== null) {
    throw new Error('Không tìm thấy công việc này.');
  }
  const ts = nowIso();
  const nextCompleted = patch.completed !== undefined ? patch.completed : existing.completed;
  const updated = TaskSchema.parse({
    ...existing,
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    startTime: patch.startTime !== undefined ? patch.startTime?.trim() || null : (existing.startTime ?? null),
    endTime: patch.endTime !== undefined ? patch.endTime?.trim() || null : (existing.endTime ?? null),
    gcalEventId:
      patch.gcalEventId !== undefined ? patch.gcalEventId?.trim() || null : (existing.gcalEventId ?? null),
    gcalCalendarId:
      patch.gcalCalendarId !== undefined
        ? patch.gcalCalendarId?.trim() || null
        : (existing.gcalCalendarId ?? null),
    color: patch.color !== undefined ? (patch.color ?? null) : (existing.color ?? null),
    note: patch.note !== undefined ? patch.note.trim() : existing.note,
    completed: nextCompleted,
    completedAt: nextCompleted ? existing.completedAt ?? ts : null,
    updatedAt: ts
  });
  await db.tasks.put(updated);
  return updated;
}

export async function toggleTaskCompleted(id: string): Promise<{ task: Task; spawnedNext?: Task }> {
  const existing = await db.tasks.get(id);
  if (!existing || existing.deletedAt !== null) {
    throw new Error('Không tìm thấy công việc này.');
  }
  const willComplete = !existing.completed;
  const updated = await updateTask(id, { completed: willComplete });

  let spawnedNext: Task | undefined;
  if (willComplete && existing.recurrence !== 'none') {
    const nextDate = nextRecurrenceDate(existing.date, existing.recurrence);
    if (nextDate) {
      const active = await listActiveTasks();
      const duplicate = active.find(
        (t) =>
          t.title === existing.title &&
          t.date === nextDate &&
          t.recurrence === existing.recurrence &&
          !t.completed
      );
      if (!duplicate) {
        spawnedNext = await createTask({
          title: existing.title,
          date: nextDate,
          startTime: existing.startTime ?? null,
          endTime: existing.endTime ?? null,
          gcalEventId: null,
          gcalCalendarId: null,
          recurrence: existing.recurrence,
          priority: existing.priority,
          color: existing.color ?? null,
          note: existing.note
        });
      }
    }
  }

  return { task: updated, spawnedNext };
}

export async function softDeleteTask(id: string): Promise<void> {
  const existing = await db.tasks.get(id);
  if (!existing) return;
  const ts = nowIso();
  await db.tasks.put({ ...existing, deletedAt: ts, updatedAt: ts });
}

// ---------------- Goals ----------------

export async function listActiveGoals(): Promise<Goal[]> {
  const all = await db.goals.toArray();
  return all
    .filter((g) => g.deletedAt === null)
    .sort((a, b) => {
      if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
      if (a.deadline) return -1;
      if (b.deadline) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export interface GoalInput {
  title: string;
  description?: string;
  date?: string | null;
  deadline?: string | null;
  color?: StickyColor;
  steps?: GoalStep[];
  posX?: number;
  posY?: number;
  rotation?: number;
  zIndex?: number;
}

export async function createGoal(input: GoalInput): Promise<Goal> {
  const ts = nowIso();
  const parsed = GoalSchema.parse({
    id: makeUuid(),
    title: input.title.trim(),
    description: (input.description ?? '').trim(),
    date: input.date ? input.date : null,
    deadline: input.deadline ? input.deadline : null,
    color: input.color ?? 'yellow',
    steps: input.steps ?? [],
    posX: input.posX,
    posY: input.posY,
    rotation: input.rotation,
    zIndex: input.zIndex,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null
  });
  await db.goals.add(parsed);
  return parsed;
}

export async function updateGoal(id: string, patch: Partial<GoalInput>): Promise<Goal> {
  const existing = await db.goals.get(id);
  if (!existing || existing.deletedAt !== null) {
    throw new Error('Không tìm thấy mục tiêu này.');
  }
  const updated = GoalSchema.parse({
    ...existing,
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    description: patch.description !== undefined ? patch.description.trim() : existing.description,
    date: patch.date !== undefined ? (patch.date || null) : (existing.date ?? null),
    deadline: patch.deadline !== undefined ? (patch.deadline || null) : existing.deadline,
    updatedAt: nowIso()
  });
  await db.goals.put(updated);
  return updated;
}

export async function softDeleteGoal(id: string): Promise<void> {
  const existing = await db.goals.get(id);
  if (!existing) return;
  const ts = nowIso();
  await db.goals.put({ ...existing, deletedAt: ts, updatedAt: ts });
}

// ---------------- Backup Export & Import ----------------

export async function buildBackupBundle(): Promise<BackupBundle> {
  const [transactions, tasks, goals] = await Promise.all([
    db.transactions.toArray(),
    db.tasks.toArray(),
    db.goals.toArray()
  ]);

  return BackupBundleSchema.parse({
    version: 1,
    app: 'whatnote-personal',
    exportedAt: nowIso(),
    transactions,
    tasks,
    goals
  });
}

export async function importBackupBundle(rawJson: unknown): Promise<{
  transactions: number;
  tasks: number;
  goals: number;
}> {
  const bundle = BackupBundleSchema.parse(rawJson);

  let txCount = 0;
  let taskCount = 0;
  let goalCount = 0;

  await db.transaction('rw', db.transactions, db.tasks, db.goals, async () => {
    for (const item of bundle.transactions) {
      const existing = await db.transactions.get(item.id);
      if (!existing || item.updatedAt >= existing.updatedAt) {
        await db.transactions.put(item);
        txCount += 1;
      }
    }
    for (const item of bundle.tasks) {
      const existing = await db.tasks.get(item.id);
      if (!existing || item.updatedAt >= existing.updatedAt) {
        await db.tasks.put(item);
        taskCount += 1;
      }
    }
    for (const item of bundle.goals) {
      const existing = await db.goals.get(item.id);
      if (!existing || item.updatedAt >= existing.updatedAt) {
        await db.goals.put(item);
        goalCount += 1;
      }
    }
  });

  return { transactions: txCount, tasks: taskCount, goals: goalCount };
}
