<script lang="ts">
  import { untrack } from 'svelte';
  import {
    formatTaskTimeRange,
    getTodayIso,
    type Recurrence,
    type StickyColor,
    type Task,
    type TaskPriority
  } from '@whatnote/shared';
  import {
    createTask,
    listActiveTasks,
    softDeleteTask,
    toggleTaskCompleted,
    updateTask
  } from '../lib/db';
  import {
    GcalApiError,
    createEvent,
    deleteEvent,
    formatEventTimeRange,
    getDefaultClientId,
    getEventDateKey,
    getSavedLoginHint,
    getStoredToken,
    listAllCalendarsEvents,
    listCalendars,
    requestGoogleCalendarAccess,
    revokeGoogleAccess,
    saveClientId,
    updateEvent,
    updateTaskEvent,
    upsertTaskEvent,
    wasEverConnected,
    type GcalCalendarItem,
    type GcalEventItem,
    type GcalTokenState
  } from '../lib/gcal-api';
  import {
    WEEKDAY_LABELS,
    buildMonthGrid,
    clearGcalCaches,
    enqueuePendingGcalDelete,
    formatMonthLabel,
    getCachedCalendars,
    getCachedMonthEntry,
    getGcalEventColorOverrides,
    getMonthFetchBounds,
    getPendingGcalDeletes,
    removeCachedEventById,
    removePendingGcalDelete,
    saveCachedCalendars,
    saveCachedMonthEvents,
    setGcalEventColorOverride,
    toMonthKey,
    upsertCachedEventForDate
  } from '../lib/calendar-grid';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  type DetailSelection =
    | null
    | { type: 'day'; dateIso: string; x: number; y: number }
    | { type: 'event'; dateIso: string; eventId: string; x: number; y: number }
    | { type: 'task'; dateIso: string; taskId: string; x: number; y: number };

  const today = getTodayIso();
  const [initY, initM] = today.split('-').map(Number);

  // Calendar navigation state
  let viewYear = $state(initY);
  let viewMonth0 = $state(initM - 1);
  let selectedDate = $state(today);
  // Detail side panel is CLOSED by default so the calendar table uses 100% width!
  let detail = $state<DetailSelection>(null);

  // Local tasks (Dexie)
  let tasks = $state<Task[]>([]);

  // Google Calendar OAuth & synced events
  let clientId = $state(getDefaultClientId());
  let showClientModal = $state(false);
  let tokenState = $state<GcalTokenState | null>(getStoredToken());
  let hadPreviousSession = $state(wasEverConnected());
  let savedEmailHint = $state(getSavedLoginHint());
  let connecting = $state(false);
  let syncing = $state(false);
  let syncError = $state('');

  const ALL_CALENDARS_ID = '__all__';
  const ONLY_TASKS_ID = '__tasks_only__';
  const TASK_SYNC_PREF_KEY = 'whatnote_task_sync_gcal_pref';

  function getSavedSyncPref(): boolean {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem(TASK_SYNC_PREF_KEY) !== '0';
    } catch {
      return true;
    }
  }

  function saveSyncPref(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(TASK_SYNC_PREF_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  let calendars = $state<GcalCalendarItem[]>(getCachedCalendars());
  // Default filter = show ALL (all Google Calendars + all WhatNote tasks)
  let selectedFilter = $state<string>(ALL_CALENDARS_ID);
  const initialCacheEntry = getCachedMonthEntry(ALL_CALENDARS_ID, toMonthKey(initY, initM - 1));
  let gcalEvents = $state<GcalEventItem[]>(initialCacheEntry?.events ?? []);
  let lastSyncedAt = $state<number | null>(initialCacheEntry?.syncedAt ?? null);

  // Target calendar when creating a new Google event (defaults to primary writable calendar)
  let createTargetCalendarId = $state<string>('primary');

  // Non-reactive abort handle
  let activeAbort: AbortController | null = null;

  // Unified Create / Edit Modal
  let modalOpen = $state(false);
  let modalKind = $state<'task' | 'event'>('task');

  let editingTaskId = $state<string | null>(null);
  let editingTaskGcalEventId = $state<string | null>(null);
  let editingTaskGcalCalendarId = $state<string | null>(null);
  let editingTaskOriginalDate = $state<string | null>(null);
  let taskTitle = $state('');
  let taskDate = $state(today);
  let taskStartTime = $state('');
  let taskEndTime = $state('');
  let taskRecurrence = $state<Recurrence>('none');
  let taskPriority = $state<TaskPriority>('normal');
  let taskColor = $state<StickyColor | null>(null);
  let taskNote = $state('');
  let alsoSyncToGcal = $state(getSavedSyncPref());

  const taskColorOptions: Array<{ key: StickyColor | null; label: string; bg: string; border: string }> = [
    { key: null, label: 'Mặc định (theo ưu tiên)', bg: 'linear-gradient(135deg, #DCFCE7 50%, #FFE4E6 50%)', border: '#18181B' },
    { key: 'yellow', label: 'Vàng note', bg: '#FEF9C3', border: '#EAB308' },
    { key: 'mint', label: 'Xanh lá', bg: '#DCFCE7', border: '#22C55E' },
    { key: 'sky', label: 'Xanh dương', bg: '#E0F2FE', border: '#0EA5E9' },
    { key: 'lavender', label: 'Tím pastel', bg: '#F3E8FF', border: '#A855F7' },
    { key: 'peach', label: 'Cam đào', bg: '#FFEDD5', border: '#F97316' },
    { key: 'rose', label: 'Hồng phấn', bg: '#FFE4E6', border: '#F43F5E' }
  ];

  let editingEventId = $state<string | null>(null);
  let evSummary = $state('');
  let evDate = $state(today);
  let evAllDay = $state(false);
  let evStartTime = $state('09:00');
  let evEndTime = $state('10:00');
  let evLocation = $state('');
  let evDescription = $state('');
  let evColor = $state<StickyColor | null>(null);

  // Local-only color overrides for Google Calendar events (never pushed to Google)
  let gcalColorOverrides = $state<Record<string, StickyColor>>(getGcalEventColorOverrides());

  function updateGcalEventLocalColor(eventId: string, color: StickyColor | null) {
    gcalColorOverrides = setGcalEventColorOverride(eventId, color);
  }

  let formError = $state('');
  let submitting = $state(false);

  const recurrenceLabels: Record<Recurrence, string> = {
    none: 'Không lặp',
    daily: 'Hằng ngày',
    weekly: 'Hằng tuần',
    monthly: 'Hằng tháng'
  };

  const priorityLabels: Record<TaskPriority, string> = {
    low: 'Thấp',
    normal: 'Bình thường',
    high: 'Cao'
  };

  const monthKey = $derived(toMonthKey(viewYear, viewMonth0));
  const monthLabel = $derived(formatMonthLabel(viewYear, viewMonth0));
  const monthGrid = $derived(buildMonthGrid(viewYear, viewMonth0, today));

  const writableCalendars = $derived(
    calendars.filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer' || c.primary)
  );

  const linkedGcalEventIds = $derived(
    new Set(tasks.map((t) => t.gcalEventId).filter((id): id is string => Boolean(id)))
  );

  const filteredGcalEvents = $derived.by(() => {
    if (selectedFilter === ONLY_TASKS_ID) return [];
    if (selectedFilter === ALL_CALENDARS_ID) {
      return gcalEvents.filter((ev) => !linkedGcalEventIds.has(ev.id));
    }
    return gcalEvents.filter((ev) => (ev._calendarId || 'primary') === selectedFilter);
  });

  const filteredTasks = $derived.by(() => {
    if (selectedFilter === ALL_CALENDARS_ID || selectedFilter === ONLY_TASKS_ID) return tasks;
    // When user explicitly filters to a specific Google Calendar, hide local tasks
    return [];
  });

  const tasksByDate = $derived.by(() => {
    const map = new Map<string, Task[]>();
    for (const t of filteredTasks) {
      const arr = map.get(t.date);
      if (arr) arr.push(t);
      else map.set(t.date, [t]);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
        if (a.startTime) return -1;
        if (b.startTime) return 1;
        return 0;
      });
    }
    return map;
  });

  const eventsByDate = $derived.by(() => {
    const map = new Map<string, GcalEventItem[]>();
    for (const ev of filteredGcalEvents) {
      const key = getEventDateKey(ev);
      if (!key) continue;
      const arr = map.get(key);
      if (arr) arr.push(ev);
      else map.set(key, [ev]);
    }
    return map;
  });

  const activeEventDetail = $derived.by(() => {
    const d = detail;
    if (!d || d.type !== 'event') return null;
    return gcalEvents.find((e) => e.id === d.eventId) ?? null;
  });

  const activeEvCustomColor = $derived(
    activeEventDetail ? (gcalColorOverrides[activeEventDetail.id] ?? null) : null
  );

  const activeTaskDetail = $derived.by(() => {
    const d = detail;
    if (!d || d.type !== 'task') return null;
    return tasks.find((t) => t.id === d.taskId) ?? null;
  });

  const detailDayTasks = $derived(detail ? tasksByDate.get(detail.dateIso) ?? [] : []);
  const detailDayEvents = $derived(detail ? eventsByDate.get(detail.dateIso) ?? [] : []);

  async function loadLocalTasks() {
    tasks = await listActiveTasks();
  }

  async function flushPendingGcalDeletes(accessToken: string): Promise<number> {
    const pending = getPendingGcalDeletes();
    if (pending.length === 0) return 0;

    let deletedCount = 0;
    for (const item of pending) {
      try {
        await deleteEvent(accessToken, item.calendarId, item.eventId);
        removePendingGcalDelete(item.calendarId, item.eventId);
        removeCachedEventById(ALL_CALENDARS_ID, item.eventId);
        gcalEvents = gcalEvents.filter((ev) => ev.id !== item.eventId);
        deletedCount += 1;
      } catch (err) {
        if (err instanceof GcalApiError && (err.status === 404 || err.status === 410)) {
          removePendingGcalDelete(item.calendarId, item.eventId);
          removeCachedEventById(ALL_CALENDARS_ID, item.eventId);
          gcalEvents = gcalEvents.filter((ev) => ev.id !== item.eventId);
          deletedCount += 1;
        } else if (err instanceof GcalApiError && err.status === 401) {
          tokenState = null;
          break;
        }
      }
    }
    return deletedCount;
  }

  async function runWithGcalToken<T>(operation: (accessToken: string) => Promise<T>): Promise<T> {
    if (!tokenState?.accessToken) {
      throw new GcalApiError('Chưa kết nối Google Calendar.', 401);
    }
    try {
      return await operation(tokenState.accessToken);
    } catch (err) {
      if (err instanceof GcalApiError && err.status === 401) {
        tokenState = null;
        const trimmedClientId = clientId.trim();
        if (trimmedClientId && hadPreviousSession) {
          try {
            const refreshed = await requestGoogleCalendarAccess(trimmedClientId, '');
            tokenState = refreshed;
            return await operation(refreshed.accessToken);
          } catch {
            throw err;
          }
        }
      }
      throw err;
    }
  }

  function enrichGcalEvent(ev: GcalEventItem, calId: string): GcalEventItem {
    const cal = calendars.find((c) => c.id === calId) ?? calendars.find((c) => c.primary);
    return {
      ...ev,
      _calendarId: calId,
      _calendarName: cal?.summary || 'Lịch chính',
      _calendarColor: cal?.backgroundColor || '#0B8043',
      _accessRole: cal?.accessRole || 'owner'
    };
  }

  function syncInMemoryGcalEvent(enriched: GcalEventItem, previousDateIso?: string | null) {
    upsertCachedEventForDate(ALL_CALENDARS_ID, enriched, previousDateIso);
    const evDateKey = getEventDateKey(enriched);
    const evMonthKey = evDateKey ? evDateKey.slice(0, 7) : '';
    const existsInCurrent = gcalEvents.some((item) => item.id === enriched.id);
    if (evMonthKey === monthKey) {
      gcalEvents = existsInCurrent
        ? gcalEvents.map((item) => (item.id === enriched.id ? enriched : item))
        : [...gcalEvents, enriched];
    } else if (existsInCurrent) {
      gcalEvents = gcalEvents.filter((item) => item.id !== enriched.id);
    }
  }

  function getCalendarLabelById(calId: string | null): string {
    if (!calId || calId === 'primary') {
      const primary = calendars.find((c) => c.primary);
      return primary ? `★ ${primary.summary}` : 'Lịch chính (Google Calendar)';
    }
    const found = calendars.find((c) => c.id === calId);
    return found ? (found.primary ? `★ ${found.summary}` : found.summary) : calId;
  }

  async function syncGoogleMonth(
    activeToken: string,
    year: number,
    month0: number,
    forceCalendarList = false
  ) {
    if (activeAbort) activeAbort.abort();
    const controller = new AbortController();
    activeAbort = controller;

    const key = toMonthKey(year, month0);
    syncing = true;
    syncError = '';

    try {
      const { minIso, maxIso } = getMonthFetchBounds(year, month0);
      let activeCals = untrack(() => calendars);
      if (forceCalendarList || activeCals.length === 0) {
        activeCals = await listCalendars(activeToken);
        if (controller.signal.aborted) return;
        calendars = activeCals;
        saveCachedCalendars(activeCals);
      }

      const fetchedEvents = await listAllCalendarsEvents(
        activeToken,
        activeCals,
        minIso,
        maxIso,
        controller.signal
      );

      if (controller.signal.aborted) return;
      gcalEvents = fetchedEvents;
      const saved = saveCachedMonthEvents(ALL_CALENDARS_ID, key, fetchedEvents);
      lastSyncedAt = saved.syncedAt;
    } catch (err) {
      if (controller.signal.aborted) return;
      syncError = err instanceof Error ? err.message : 'Không đồng bộ được Google Calendar.';
      if (!getStoredToken()) {
        tokenState = null;
      }
    } finally {
      if (!controller.signal.aborted) {
        syncing = false;
      }
    }
  }

  $effect(() => {
    void loadLocalTasks();
  });

  // Flush any queued offline Google Calendar deletions whenever an active token is present
  $effect(() => {
    const tok = tokenState?.accessToken;
    if (!tok) return;
    untrack(() => {
      void flushPendingGcalDeletes(tok).then((count) => {
        if (count > 0) {
          onNotify?.(`Đã tự động dọn ${count} sự kiện đã xóa trước đó trên Google Calendar.`);
        }
      });
    });
  });

  // Cache-first, fetch-once per month across ALL calendars:
  // If already cached locally -> 0 network calls!
  $effect(() => {
    const y = viewYear;
    const m0 = viewMonth0;
    const token = tokenState?.accessToken;
    const key = toMonthKey(y, m0);

    untrack(() => {
      const cached = getCachedMonthEntry(ALL_CALENDARS_ID, key);
      if (cached) {
        gcalEvents = cached.events;
        lastSyncedAt = cached.syncedAt;
        return;
      }
      gcalEvents = [];
      lastSyncedAt = null;
      if (token) {
        void syncGoogleMonth(token, y, m0, false);
      }
    });

    return () => {
      if (activeAbort) {
        activeAbort.abort();
        activeAbort = null;
      }
    };
  });

  function formatSyncClock(ts: number | null): string {
    if (!ts) return '';
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function shiftMonth(delta: number) {
    const dt = new Date(viewYear, viewMonth0 + delta, 1);
    viewYear = dt.getFullYear();
    viewMonth0 = dt.getMonth();
  }

  function jumpToToday() {
    const [y, m] = today.split('-').map(Number);
    viewYear = y;
    viewMonth0 = m - 1;
    selectedDate = today;
  }

  function formatVietnameseDate(dateIso: string): string {
    const [y, m, d] = dateIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const days = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    return `${days[dt.getDay()]}, ${d} tháng ${m}, ${y}`;
  }

  function computePopoverCoords(el: HTMLElement): { x: number; y: number } {
    if (typeof window === 'undefined') return { x: 24, y: 96 };
    const rect = el.getBoundingClientRect();
    const popW = 360;
    const popH = 290;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let x: number;
    if (rect.left >= popW + 20) {
      x = rect.left - popW - 12;
    } else if (vw - rect.right >= popW + 20) {
      x = rect.right + 12;
    } else {
      x = Math.max(12, Math.min(vw - popW - 12, rect.left));
    }

    const y = Math.max(76, Math.min(vh - popH - 16, rect.top - 12));
    return { x: Math.round(x), y: Math.round(y) };
  }

  $effect(() => {
    if (!detail || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') detail = null;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function openDayDetail(dateIso: string, e: MouseEvent) {
    selectedDate = dateIso;
    const pos = computePopoverCoords(e.currentTarget as HTMLElement);
    detail = { type: 'day', dateIso, ...pos };
  }

  function openEventDetail(dateIso: string, eventId: string, e: MouseEvent) {
    e.stopPropagation();
    selectedDate = dateIso;
    const pos = computePopoverCoords(e.currentTarget as HTMLElement);
    detail = { type: 'event', dateIso, eventId, ...pos };
  }

  function openTaskDetail(dateIso: string, taskId: string, e: MouseEvent) {
    e.stopPropagation();
    selectedDate = dateIso;
    const pos = computePopoverCoords(e.currentTarget as HTMLElement);
    detail = { type: 'task', dateIso, taskId, ...pos };
  }

  function closeDetail() {
    detail = null;
  }

  async function handleConnectGoogle(promptMode?: '' | 'consent') {
    syncError = '';
    const trimmed = clientId.trim();
    if (!trimmed) {
      showClientModal = true;
      return;
    }
    saveClientId(trimmed);
    connecting = true;
    try {
      const nextToken = await requestGoogleCalendarAccess(trimmed, promptMode);
      tokenState = nextToken;
      hadPreviousSession = true;
      savedEmailHint = getSavedLoginHint();
      onNotify?.('Đã kết nối & đồng bộ Google Calendar.');
    } catch (err) {
      syncError = err instanceof Error ? err.message : 'Không thể kết nối Google Calendar.';
    } finally {
      connecting = false;
    }
  }

  function handleDisconnectGoogle() {
    if (tokenState?.accessToken) {
      revokeGoogleAccess(tokenState.accessToken);
    }
    clearGcalCaches();
    tokenState = null;
    hadPreviousSession = false;
    savedEmailHint = '';
    calendars = [];
    gcalEvents = [];
    lastSyncedAt = null;
    if (detail?.type === 'event') detail = null;
    syncError = '';
    onNotify?.('Đã ngắt kết nối và xóa bộ nhớ đệm Google Calendar.');
  }

  // --- Modal Helpers ---
  function resetForms(defaultDate: string) {
    editingTaskId = null;
    editingTaskGcalEventId = null;
    editingTaskGcalCalendarId = null;
    editingTaskOriginalDate = null;
    taskTitle = '';
    taskDate = defaultDate;
    taskStartTime = '';
    taskEndTime = '';
    taskRecurrence = 'none';
    taskPriority = 'normal';
    taskColor = null;
    taskNote = '';
    alsoSyncToGcal = getSavedSyncPref();

    editingEventId = null;
    evSummary = '';
    evDate = defaultDate;
    evAllDay = false;
    evStartTime = '09:00';
    evEndTime = '10:00';
    evLocation = '';
    evDescription = '';
    evColor = null;

    formError = '';
  }

  function openCreateModal(kind: 'task' | 'event' = 'task', dateStr: string = selectedDate) {
    resetForms(dateStr);
    modalKind = kind;
    modalOpen = true;
  }

  function openEditTask(task: Task) {
    resetForms(task.date);
    modalKind = 'task';
    editingTaskId = task.id;
    editingTaskGcalEventId = task.gcalEventId ?? null;
    editingTaskGcalCalendarId = task.gcalCalendarId ?? null;
    editingTaskOriginalDate = task.date;
    alsoSyncToGcal = false;
    taskTitle = task.title;
    taskDate = task.date;
    taskStartTime = task.startTime ?? '';
    taskEndTime = task.endTime ?? '';
    taskRecurrence = task.recurrence;
    taskPriority = task.priority;
    taskColor = task.color ?? null;
    taskNote = task.note;
    modalOpen = true;
  }

  function openEditEvent(ev: GcalEventItem) {
    const dateKey = getEventDateKey(ev) || selectedDate;
    resetForms(dateKey);
    modalKind = 'event';
    editingEventId = ev.id;
    evSummary = ev.summary ?? '';
    evDate = dateKey;
    evLocation = ev.location ?? '';
    evDescription = ev.description ?? '';
    evColor = gcalColorOverrides[ev.id] ?? null;

    if (ev.start?.date) {
      evAllDay = true;
    } else if (ev.start?.dateTime) {
      evAllDay = false;
      const s = new Date(ev.start.dateTime);
      const e = ev.end?.dateTime ? new Date(ev.end.dateTime) : new Date(s.getTime() + 3600_000);
      evStartTime = `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`;
      evEndTime = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`;
    }
    modalOpen = true;
  }

  function closeModal() {
    modalOpen = false;
    formError = '';
  }

  async function handleSaveTask(e: SubmitEvent) {
    e.preventDefault();
    formError = '';
    if (!taskTitle.trim()) {
      formError = 'Vui lòng nhập tên công việc.';
      return;
    }
    const startT = taskStartTime.trim() || null;
    const endT = taskEndTime.trim() || null;
    if (endT && !startT) {
      formError = 'Vui lòng chọn giờ bắt đầu trước.';
      return;
    }
    if (startT && endT && endT <= startT) {
      formError = 'Giờ kết thúc phải sau giờ bắt đầu.';
      return;
    }
    submitting = true;
    try {
      let savedTask: Task;
      const isEditing = Boolean(editingTaskId);

      if (editingTaskId) {
        savedTask = await updateTask(editingTaskId, {
          title: taskTitle,
          date: taskDate,
          startTime: startT,
          endTime: endT,
          recurrence: taskRecurrence,
          priority: taskPriority,
          color: taskColor,
          note: taskNote
        });
      } else {
        savedTask = await createTask({
          title: taskTitle,
          date: taskDate,
          startTime: startT,
          endTime: endT,
          recurrence: taskRecurrence,
          priority: taskPriority,
          color: taskColor,
          note: taskNote
        });
      }

      // Sync 1-way (WhatNote -> Google Calendar) after local IndexedDB save succeeds
      if (isEditing && editingTaskGcalEventId) {
        const linkedCalId = editingTaskGcalCalendarId || 'primary';
        if (tokenState?.accessToken) {
          try {
            const updatedEv = await runWithGcalToken((tok) =>
              updateTaskEvent(tok, linkedCalId, editingTaskGcalEventId!, savedTask)
            );
            const enriched = enrichGcalEvent(updatedEv, linkedCalId);
            syncInMemoryGcalEvent(enriched, editingTaskOriginalDate);
            onNotify?.('Đã cập nhật việc & đồng bộ sang Google Calendar.');
          } catch (gcalErr) {
            if (gcalErr instanceof GcalApiError && (gcalErr.status === 404 || gcalErr.status === 410)) {
              await updateTask(savedTask.id, { gcalEventId: null, gcalCalendarId: null });
              removeCachedEventById(ALL_CALENDARS_ID, editingTaskGcalEventId, editingTaskOriginalDate);
              gcalEvents = gcalEvents.filter((item) => item.id !== editingTaskGcalEventId);
              onNotify?.('Đã lưu trên WhatNote. Sự kiện không còn trên Google Calendar nên đã gỡ liên kết.');
            } else {
              onNotify?.('Đã lưu trên WhatNote, nhưng chưa đồng bộ được Google Calendar (vui lòng kết nối lại).');
            }
          }
        } else {
          onNotify?.('Đã cập nhật trên WhatNote (chưa kết nối Google nên chưa đẩy lên Google Calendar).');
        }
      } else if (alsoSyncToGcal && tokenState?.accessToken) {
        const targetCal =
          calendars.find((c) => c.id === createTargetCalendarId) ?? calendars.find((c) => c.primary);
        const calId = targetCal?.id || 'primary';
        try {
          const createdEv = await runWithGcalToken((tok) => upsertTaskEvent(tok, calId, savedTask));
          await updateTask(savedTask.id, { gcalEventId: createdEv.id, gcalCalendarId: calId });
          const enriched = enrichGcalEvent(createdEv, calId);
          syncInMemoryGcalEvent(enriched);
          onNotify?.(
            isEditing ? 'Đã lưu việc & đẩy lên Google Calendar.' : 'Đã thêm việc & đồng bộ lên Google Calendar.'
          );
        } catch {
          onNotify?.('Đã lưu trên WhatNote, nhưng chưa đồng bộ được Google Calendar (vui lòng kết nối lại).');
        }
      } else {
        onNotify?.(isEditing ? 'Đã cập nhật công việc.' : 'Đã thêm công việc mới.');
      }

      selectedDate = taskDate;
      closeModal();
      await loadLocalTasks();
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Không thể lưu công việc.';
    } finally {
      submitting = false;
    }
  }

  async function handleSaveEvent(e: SubmitEvent) {
    e.preventDefault();
    formError = '';
    if (!tokenState?.accessToken) {
      formError = 'Vui lòng kết nối Google Calendar trước để tạo/sửa sự kiện.';
      return;
    }
    submitting = true;
    try {
      const draft = {
        summary: evSummary,
        date: evDate,
        allDay: evAllDay,
        startTime: evStartTime,
        endTime: evEndTime,
        location: evLocation,
        description: evDescription
      };
      if (editingEventId) {
        const existing = gcalEvents.find((e) => e.id === editingEventId);
        const calId = existing?._calendarId || 'primary';
        const updated = await updateEvent(
          tokenState.accessToken,
          calId,
          editingEventId,
          draft
        );
        const enriched: GcalEventItem = {
          ...updated,
          _calendarId: calId,
          _calendarName: existing?._calendarName,
          _calendarColor: existing?._calendarColor,
          _accessRole: existing?._accessRole
        };
        gcalEvents = gcalEvents.map((item) => (item.id === updated.id ? enriched : item));
        saveCachedMonthEvents(ALL_CALENDARS_ID, monthKey, gcalEvents);
        updateGcalEventLocalColor(updated.id, evColor);
        onNotify?.('Đã cập nhật sự kiện trên Google Calendar.');
      } else {
        const targetCal =
          calendars.find((c) => c.id === createTargetCalendarId) ??
          calendars.find((c) => c.primary);
        const calId = targetCal?.id || 'primary';
        const created = await createEvent(tokenState.accessToken, calId, draft);
        const enriched: GcalEventItem = {
          ...created,
          _calendarId: calId,
          _calendarName: targetCal?.summary || 'Lịch chính',
          _calendarColor: targetCal?.backgroundColor || '#0B8043',
          _accessRole: targetCal?.accessRole || 'owner'
        };
        gcalEvents = [...gcalEvents, enriched];
        saveCachedMonthEvents(ALL_CALENDARS_ID, monthKey, gcalEvents);
        if (evColor) {
          updateGcalEventLocalColor(created.id, evColor);
        }
        onNotify?.('Đã tạo sự kiện & đồng bộ lên Google Calendar.');
      }
      selectedDate = evDate;
      closeModal();
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Không thể lưu sự kiện Google Calendar.';
    } finally {
      submitting = false;
    }
  }

  async function handleToggleTask(task: Task) {
    const res = await toggleTaskCompleted(task.id);
    if (res.spawnedNext && task.gcalEventId && tokenState?.accessToken) {
      const calId = task.gcalCalendarId || 'primary';
      try {
        const createdEv = await runWithGcalToken((tok) =>
          upsertTaskEvent(tok, calId, res.spawnedNext!)
        );
        await updateTask(res.spawnedNext.id, { gcalEventId: createdEv.id, gcalCalendarId: calId });
        const enriched = enrichGcalEvent(createdEv, calId);
        syncInMemoryGcalEvent(enriched);
      } catch {
        // Keep local recurrence even if Google sync fails
      }
    }
    await loadLocalTasks();
    if (res.spawnedNext) {
      onNotify?.(`Đã xong! Tự tạo lịch lặp tiếp theo vào ${res.spawnedNext.date}.`);
    }
  }

  async function handleDeleteTask(task: Task) {
    await softDeleteTask(task.id);
    if (detail?.type === 'task' && detail.taskId === task.id) detail = null;

    if (task.gcalEventId) {
      const calId = task.gcalCalendarId || 'primary';
      removeCachedEventById(ALL_CALENDARS_ID, task.gcalEventId, task.date);
      gcalEvents = gcalEvents.filter((item) => item.id !== task.gcalEventId);

      if (tokenState?.accessToken) {
        try {
          await runWithGcalToken((tok) => deleteEvent(tok, calId, task.gcalEventId!));
          await loadLocalTasks();
          onNotify?.(`Đã xóa việc "${task.title}" trên WhatNote & Google Calendar.`);
          return;
        } catch (err) {
          if (err instanceof GcalApiError && (err.status === 404 || err.status === 410)) {
            await loadLocalTasks();
            onNotify?.(`Đã xóa việc "${task.title}".`);
            return;
          }
          enqueuePendingGcalDelete(calId, task.gcalEventId);
          await loadLocalTasks();
          onNotify?.(`Đã xóa "${task.title}" trên WhatNote; sẽ tự xóa trên Google Calendar khi kết nối lại.`);
          return;
        }
      } else {
        enqueuePendingGcalDelete(calId, task.gcalEventId);
        await loadLocalTasks();
        onNotify?.(`Đã xóa "${task.title}" trên WhatNote; sẽ tự xóa trên Google Calendar khi kết nối lại.`);
        return;
      }
    }

    await loadLocalTasks();
    onNotify?.(`Đã xóa việc "${task.title}".`);
  }

  async function handleDeleteEvent(ev: GcalEventItem) {
    if (!tokenState?.accessToken) return;
    try {
      const calId = ev._calendarId || 'primary';
      await deleteEvent(tokenState.accessToken, calId, ev.id);
      gcalEvents = gcalEvents.filter((item) => item.id !== ev.id);
      saveCachedMonthEvents(ALL_CALENDARS_ID, monthKey, gcalEvents);
      updateGcalEventLocalColor(ev.id, null);
      if (detail?.type === 'event' && detail.eventId === ev.id) detail = null;
      onNotify?.(`Đã xóa sự kiện "${ev.summary || '(Không tiêu đề)'}" trên Google Calendar.`);
    } catch (err) {
      syncError = err instanceof Error ? err.message : 'Không thể xóa sự kiện.';
    }
  }
</script>

<div class="calendar-workspace">
  <!-- Top Workspace Header -->
  <div class="workspace-header">
    <div class="header-left">
      <h1>Lịch & Việc</h1>
      <div class="month-nav">
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => shiftMonth(-1)} aria-label="Tháng trước">
          ←
        </button>
        <span class="month-title font-hand" data-testid="calendar-month-label">{monthLabel}</span>
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => shiftMonth(1)} aria-label="Tháng sau">
          →
        </button>
        <button type="button" class="wn-btn wn-btn-sm" onclick={jumpToToday}>Hôm nay</button>
      </div>
    </div>

    <div class="header-right">
      <select
        class="wn-select cal-picker"
        bind:value={selectedFilter}
        aria-label="Lọc nguồn lịch"
        data-testid="calendar-filter-select"
      >
        <option value={ALL_CALENDARS_ID}>Hiển thị tất cả</option>
        <option value={ONLY_TASKS_ID}>Chỉ việc WhatNote</option>
        {#each calendars as cal}
          <option value={cal.id}>
            {cal.primary ? `★ ${cal.summary}` : cal.summary}
          </option>
        {/each}
      </select>

      {#if tokenState}
        <div class="sync-bar">
          <span class="wn-badge wn-badge-local" title="Chỉ gọi API 1 lần và lưu cache cục bộ; bấm ↻ khi muốn tải mới">
            {syncing
              ? '↻ Đang tải...'
              : lastSyncedAt
                ? `● Google (${formatSyncClock(lastSyncedAt)})`
                : '● Google Calendar'}
          </span>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() =>
              tokenState && syncGoogleMonth(tokenState.accessToken, viewYear, viewMonth0, true)}
            disabled={syncing}
            title="Đồng bộ thủ công từ Google Calendar"
          >
            ↻
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm wn-btn-ghost"
            onclick={handleDisconnectGoogle}
            title="Ngắt kết nối Google Calendar"
          >
            Ngắt
          </button>
        </div>
      {:else}
        <div class="sync-bar">
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() => handleConnectGoogle()}
            disabled={connecting}
            data-testid="btn-connect-gcal"
          >
            {#if connecting}
              Đang kết nối...
            {:else if hadPreviousSession}
              ↻ Tiếp tục Google {savedEmailHint ? `(${savedEmailHint.split('@')[0]})` : ''}
            {:else}
              🔐 Kết nối Google Calendar
            {/if}
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm wn-btn-ghost"
            onclick={() => (showClientModal = true)}
            title="Cấu hình Google Client ID"
          >
            ⚙
          </button>
        </div>
      {/if}

      <button
        type="button"
        class="wn-btn wn-btn-primary wn-btn-sm"
        onclick={() => openCreateModal('task', selectedDate)}
        data-testid="btn-open-create-modal"
      >
        + Thêm mới
      </button>
    </div>
  </div>

  {#if syncError}
    <div class="sync-error-banner">{syncError}</div>
  {/if}

  <!-- Always 100% Full-Width Calendar Table (never shrinks!) -->
  <section class="wn-card month-card" aria-label="Lịch tháng {monthLabel}">
    <div class="weekday-row">
      {#each WEEKDAY_LABELS as dayName}
        <div class="weekday-cell">{dayName}</div>
      {/each}
    </div>

    <div class="days-grid" data-testid="native-calendar-grid">
      {#each monthGrid as cell (cell.dateIso)}
        {@const dayEvs = eventsByDate.get(cell.dateIso) ?? []}
        {@const dayTasks = tasksByDate.get(cell.dateIso) ?? []}
        {@const totalItems = dayEvs.length + dayTasks.length}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="day-cell"
          class:other-month={!cell.inCurrentMonth}
          class:is-today={cell.isToday}
          class:is-selected={detail?.dateIso === cell.dateIso}
          onclick={(e) => openDayDetail(cell.dateIso, e)}
          data-date={cell.dateIso}
        >
          <div class="day-num-row">
            <span class="day-num">{cell.dayNumber}</span>
            <button
              type="button"
              class="cell-quick-add"
              title="Thêm vào ngày {cell.dateIso}"
              onclick={(e) => {
                e.stopPropagation();
                openCreateModal('task', cell.dateIso);
              }}
            >
              +
            </button>
          </div>

          <!-- Desktop: Crisp colored event & task bars -->
          <div class="cell-items">
            {#each dayEvs.slice(0, 4) as ev (ev.id)}
              {@const evCustomColor = gcalColorOverrides[ev.id]}
              <button
                type="button"
                class="cell-item item-gcal-chip {evCustomColor ? `task-color-${evCustomColor}` : ''}"
                class:active-chip={detail?.type === 'event' && detail.eventId === ev.id}
                style="--ev-color: {ev._calendarColor || '#0B8043'};"
                onclick={(e) => openEventDetail(cell.dateIso, ev.id, e)}
                data-testid="calendar-event-chip"
              >
                {#if ev.start?.dateTime}
                  <span class="chip-time font-mono">{formatEventTimeRange(ev).split(' ')[0]}</span>
                {/if}
                <span class="chip-title">{ev.summary || '(Không tiêu đề)'}</span>
              </button>
            {/each}
            {#each dayTasks.slice(0, Math.max(0, 4 - Math.min(3, dayEvs.length))) as t (t.id)}
              <button
                type="button"
                class="cell-item item-task-chip prio-{t.priority} {t.color ? `task-color-${t.color}` : ''}"
                class:done={t.completed}
                class:active-chip={detail?.type === 'task' && detail.taskId === t.id}
                onclick={(e) => openTaskDetail(cell.dateIso, t.id, e)}
                data-testid="calendar-task-chip"
              >
                {#if t.startTime}
                  <span class="chip-time font-mono">{t.startTime}</span>
                {/if}
                <span class="chip-title">{t.title}</span>
                {#if t.gcalEventId}
                  <span class="chip-gcal-dot" title="Đã đồng bộ 1 chiều lên Google Calendar" aria-label="Đã đồng bộ Google Calendar">G</span>
                {/if}
              </button>
            {/each}
            {#if totalItems > 4}
              <span class="cell-more">+{totalItems - 4} mục khác</span>
            {/if}
          </div>

          <!-- Mobile: Compact colored dots (zero overflow) -->
          {#if totalItems > 0}
            <div class="cell-dots" aria-hidden="true">
              {#if dayEvs.length > 0}<span class="dot dot-gcal"></span>{/if}
              {#if dayTasks.some((t) => !t.completed)}<span class="dot dot-task"></span>{/if}
              {#if dayTasks.some((t) => t.completed)}<span class="dot dot-done"></span>{/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>

    <div class="calendar-legend">
      <span><i class="legend-dot dot-gcal"></i> Sự kiện Google Calendar</span>
      <span><i class="legend-dot dot-task"></i> Việc WhatNote</span>
      <span><i class="legend-dot dot-done"></i> Đã xong</span>
      <span class="legend-tip">Bấm vào sự kiện hoặc ô ngày để mở thẻ chi tiết nổi</span>
    </div>
  </section>

  <!-- Floating Anchored Popover Card (Google Calendar style!) -->
  {#if detail}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="popover-backdrop" onclick={closeDetail}></div>
    <div
      class="gcal-popover"
      style="--pop-x: {detail.x}px; --pop-y: {detail.y}px; --pop-ev-color: {activeEventDetail?._calendarColor || '#0B8043'};"
      data-testid="calendar-detail-panel"
      role="dialog"
      aria-label="Chi tiết"
    >
      <!-- Top Action Bar -->
      <div
        class="pop-header {detail.type === 'event'
          ? activeEvCustomColor
            ? `pop-banner-gcal pop-banner-pastel task-color-${activeEvCustomColor}`
            : 'pop-banner-gcal'
          : detail.type === 'task'
            ? activeTaskDetail?.color
              ? `pop-banner-task pop-banner-pastel task-color-${activeTaskDetail.color}`
              : 'pop-banner-task'
            : 'pop-banner-day'}"
      >
        <div class="pop-header-actions">
          {#if detail.type === 'event' && activeEventDetail}
            {#if tokenState && (activeEventDetail._accessRole === 'owner' || activeEventDetail._accessRole === 'writer' || !activeEventDetail._accessRole)}
              <button
                type="button"
                class="pop-icon-btn"
                title="Sửa sự kiện"
                onclick={() => {
                  const ev = activeEventDetail;
                  closeDetail();
                  if (ev) openEditEvent(ev);
                }}
              >
                ✎
              </button>
              <button
                type="button"
                class="pop-icon-btn"
                title="Xóa sự kiện"
                onclick={() => activeEventDetail && handleDeleteEvent(activeEventDetail)}
              >
                🗑
              </button>
            {/if}
            {#if activeEventDetail.htmlLink}
              <a
                href={activeEventDetail.htmlLink}
                target="_blank"
                rel="noopener noreferrer"
                class="pop-icon-btn"
                title="Mở trên Google Calendar"
              >
                ↗
              </a>
            {/if}
          {:else if detail.type === 'task' && activeTaskDetail}
            <button
              type="button"
              class="pop-icon-btn"
              title="Sửa công việc"
              onclick={() => {
                const t = activeTaskDetail;
                closeDetail();
                if (t) openEditTask(t);
              }}
            >
              ✎
            </button>
            <button
              type="button"
              class="pop-icon-btn"
              title="Xóa công việc"
              onclick={() => activeTaskDetail && handleDeleteTask(activeTaskDetail)}
            >
              🗑
            </button>
          {/if}
          <button
            type="button"
            class="pop-icon-btn"
            onclick={closeDetail}
            aria-label="Đóng thẻ chi tiết"
            data-testid="btn-close-detail"
          >
            ✕
          </button>
        </div>
      </div>

      <div class="pop-body">
        {#if detail.type === 'event' && activeEventDetail}
          <div class="pop-title-row">
            <span class="pop-swatch swatch-gcal"></span>
            <div>
              <h3 class="pop-title">{activeEventDetail.summary || '(Không tiêu đề)'}</h3>
              <div class="pop-subtitle">
                {formatVietnameseDate(detail.dateIso)} · {formatEventTimeRange(activeEventDetail)}
              </div>
            </div>
          </div>

          {#if activeEventDetail.description}
            <div class="pop-info-row">
              <span class="pop-info-icon" aria-hidden="true">≡</span>
              <div class="pop-info-text">{activeEventDetail.description}</div>
            </div>
          {/if}

          {#if activeEventDetail.location}
            <div class="pop-info-row">
              <span class="pop-info-icon" aria-hidden="true">📍</span>
              <div class="pop-info-text">{activeEventDetail.location}</div>
            </div>
          {/if}

          <div class="pop-info-row">
            <span class="pop-info-icon" aria-hidden="true">📅</span>
            <div class="pop-info-text">
              {activeEventDetail._calendarName || 'Google Calendar'}
            </div>
          </div>

          <div class="pop-info-row">
            <span class="pop-info-icon" aria-hidden="true">🎨</span>
            <div class="pop-info-text">
              <div class="color-swatch-row compact-swatches" role="radiogroup" aria-label="Đổi màu thẻ trên WhatNote">
                {#each taskColorOptions as opt}
                  {@const isSelected = (gcalColorOverrides[activeEventDetail.id] ?? null) === opt.key}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    class="color-swatch-btn color-swatch-sm"
                    class:selected={isSelected}
                    style="--sw-bg: {opt.key === null ? (activeEventDetail._calendarColor || '#0B8043') : opt.bg}; --sw-border: {opt.key === null ? '#18181B' : opt.border};"
                    title={opt.key === null ? 'Mặc định theo lịch Google' : opt.label}
                    aria-label={opt.key === null ? 'Mặc định theo lịch Google' : opt.label}
                    onclick={() => activeEventDetail && updateGcalEventLocalColor(activeEventDetail.id, opt.key)}
                  >
                    {#if isSelected}✓{/if}
                  </button>
                {/each}
              </div>
              <div class="gcal-sync-hint" style="margin-top: 0.2rem;">
                Màu hiển thị riêng trên WhatNote (không đổi màu bên Google).
              </div>
            </div>
          </div>

          <div class="pop-footer-link">
            <button
              type="button"
              class="wn-btn wn-btn-sm wn-btn-ghost"
              onclick={() => detail && (detail = { ...detail, type: 'day' })}
            >
              Xem tất cả mục trong ngày →
            </button>
          </div>
        {:else if detail.type === 'task' && activeTaskDetail}
          {@const taskTimeRange = formatTaskTimeRange(activeTaskDetail)}
          <div class="pop-title-row">
            <input
              type="checkbox"
              class="pop-task-check"
              checked={activeTaskDetail.completed}
              onchange={() => activeTaskDetail && handleToggleTask(activeTaskDetail)}
              aria-label="Hoàn thành công việc"
            />
            <div>
              <h3 class="pop-title" class:done-text={activeTaskDetail.completed}>
                {activeTaskDetail.title}
              </h3>
              <div class="pop-subtitle">
                {formatVietnameseDate(detail.dateIso)}{#if taskTimeRange} · <span class="font-mono">{taskTimeRange}</span>{/if}
              </div>
            </div>
          </div>

          {#if activeTaskDetail.note}
            <div class="pop-info-row">
              <span class="pop-info-icon" aria-hidden="true">≡</span>
              <div class="pop-info-text">{activeTaskDetail.note}</div>
            </div>
          {/if}

          <div class="pop-info-row">
            <span class="pop-info-icon" aria-hidden="true">⚑</span>
            <div class="pop-info-text">
              Ưu tiên: {priorityLabels[activeTaskDetail.priority]}
              {#if activeTaskDetail.recurrence !== 'none'}
                · Lặp: {recurrenceLabels[activeTaskDetail.recurrence]}
              {/if}
            </div>
          </div>

          <div class="pop-info-row">
            <span class="pop-info-icon" aria-hidden="true">✓</span>
            <div class="pop-info-text">
              {#if activeTaskDetail.gcalEventId}
                Việc WhatNote · <span class="wn-badge note-sky">GCal (1 chiều)</span>
              {:else}
                Việc cá nhân WhatNote
              {/if}
            </div>
          </div>

          <div class="pop-footer-link">
            <button
              type="button"
              class="wn-btn wn-btn-sm wn-btn-ghost"
              onclick={() => detail && (detail = { ...detail, type: 'day' })}
            >
              Xem tất cả mục trong ngày →
            </button>
          </div>
        {:else}
          <!-- Day overview popover -->
          <div class="pop-title-row">
            <span class="pop-swatch swatch-day"></span>
            <div>
              <h3 class="pop-title">{formatVietnameseDate(detail.dateIso)}</h3>
              <div class="pop-subtitle">
                {detailDayEvents.length} sự kiện Google · {detailDayTasks.length} việc WhatNote
              </div>
            </div>
          </div>

          <div class="day-quick-bar">
            <button
              type="button"
              class="wn-btn wn-btn-primary wn-btn-sm"
              onclick={() => {
                const d = detail?.dateIso ?? selectedDate;
                closeDetail();
                openCreateModal('task', d);
              }}
            >
              + Thêm việc
            </button>
            {#if tokenState}
              <button
                type="button"
                class="wn-btn wn-btn-sm"
                onclick={() => {
                  const d = detail?.dateIso ?? selectedDate;
                  closeDetail();
                  openCreateModal('event', d);
                }}
              >
                + Sự kiện Google
              </button>
            {/if}
          </div>

          {#if detailDayEvents.length === 0 && detailDayTasks.length === 0}
            <div class="mini-empty">Chưa có lịch hay việc nào trong ngày này.</div>
          {:else}
            <div class="item-stack">
              {#each detailDayEvents as ev (ev.id)}
                <button
                  type="button"
                  class="pop-list-item item-gcal"
                  onclick={() =>
                    detail &&
                    (detail = { type: 'event', dateIso: detail.dateIso, eventId: ev.id, x: detail.x, y: detail.y })}
                >
                  <span class="wn-badge note-sky font-mono">{formatEventTimeRange(ev)}</span>
                  <span class="pop-list-title">{ev.summary || '(Không tiêu đề)'}</span>
                </button>
              {/each}
              {#each detailDayTasks as task (task.id)}
                {@const taskTimeRange = formatTaskTimeRange(task)}
                <button
                  type="button"
                  class="pop-list-item"
                  class:done={task.completed}
                  onclick={() =>
                    detail &&
                    (detail = { type: 'task', dateIso: detail.dateIso, taskId: task.id, x: detail.x, y: detail.y })}
                >
                  <span class="wn-badge note-mint">{task.completed ? '✓' : '○'}</span>
                  {#if taskTimeRange}
                    <span class="wn-badge note-yellow font-mono">{taskTimeRange}</span>
                  {/if}
                  <span class="pop-list-title">{task.title}</span>
                </button>
              {/each}
            </div>
          {/if}
        {/if}
      </div>
    </div>
  {/if}
</div>

<!-- Unified Create / Edit Modal Dialog -->
<ModalDialog
  open={modalOpen}
  title={editingTaskId
    ? 'Sửa công việc'
    : editingEventId
      ? 'Sửa sự kiện Google Calendar'
      : 'Thêm vào lịch'}
  onClose={closeModal}
>
  {#if !editingTaskId && !editingEventId}
    <div class="modal-kind-switch" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={modalKind === 'task'}
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={modalKind === 'task'}
        onclick={() => {
          modalKind = 'task';
          formError = '';
        }}
      >
        ✓ Việc WhatNote
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={modalKind === 'event'}
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={modalKind === 'event'}
        onclick={() => {
          modalKind = 'event';
          formError = '';
        }}
      >
        📅 Sự kiện Google Calendar
      </button>
    </div>
  {/if}

  {#if modalKind === 'task'}
    <form onsubmit={handleSaveTask}>
      <div class="field">
        <label class="wn-label" for="taskTitle">Tên công việc</label>
        <input
          id="taskTitle"
          type="text"
          class="wn-input"
          placeholder="Ví dụ: Soạn bài giảng JSA18..."
          bind:value={taskTitle}
          required
        />
      </div>

      <div class="field-row">
        <div class="field">
          <label class="wn-label" for="taskDate">Ngày thực hiện</label>
          <input id="taskDate" type="date" class="wn-input" bind:value={taskDate} required />
        </div>
        <div class="field">
          <label class="wn-label" for="taskPriority">Ưu tiên</label>
          <select id="taskPriority" class="wn-select" bind:value={taskPriority}>
            <option value="high">Cao</option>
            <option value="normal">Bình thường</option>
            <option value="low">Thấp</option>
          </select>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="wn-label" for="taskStartTime">Giờ bắt đầu (tùy chọn)</label>
          <input
            id="taskStartTime"
            type="time"
            class="wn-input font-mono"
            bind:value={taskStartTime}
            data-testid="input-task-start-time"
          />
        </div>
        <div class="field">
          <label class="wn-label" for="taskEndTime">Giờ kết thúc (tùy chọn)</label>
          <input
            id="taskEndTime"
            type="time"
            class="wn-input font-mono"
            bind:value={taskEndTime}
            data-testid="input-task-end-time"
          />
        </div>
      </div>

      <div class="field">
        <label class="wn-label" for="taskRecurrence">Lặp lại</label>
        <select id="taskRecurrence" class="wn-select" bind:value={taskRecurrence}>
          <option value="none">Không lặp</option>
          <option value="daily">Hằng ngày</option>
          <option value="weekly">Hằng tuần</option>
          <option value="monthly">Hằng tháng</option>
        </select>
      </div>

      <div class="field">
        <span class="wn-label">Màu thẻ trên lịch</span>
        <div class="color-swatch-row" role="radiogroup" aria-label="Chọn màu thẻ việc">
          {#each taskColorOptions as opt}
            <button
              type="button"
              role="radio"
              aria-checked={taskColor === opt.key}
              class="color-swatch-btn"
              class:selected={taskColor === opt.key}
              style="--sw-bg: {opt.bg}; --sw-border: {opt.border};"
              title={opt.label}
              aria-label={opt.label}
              onclick={() => (taskColor = opt.key)}
            >
              {#if taskColor === opt.key}✓{/if}
            </button>
          {/each}
        </div>
        <div class="gcal-sync-hint" style="margin-top: 0.25rem;">
          Chỉ đổi màu hiển thị trong WhatNote, không ảnh hưởng màu bên Google Calendar.
        </div>
      </div>

      <div class="field">
        <label class="wn-label" for="taskNote">Ghi chú</label>
        <textarea
          id="taskNote"
          rows="2"
          class="wn-textarea"
          placeholder="Chi tiết thêm (không bắt buộc)..."
          bind:value={taskNote}
        ></textarea>
      </div>

      {#if tokenState}
        {#if editingTaskId && editingTaskGcalEventId}
          <div class="gcal-link-box">
            <div class="gcal-link-title">
              📅 Đang liên kết Google Calendar: <strong>{getCalendarLabelById(editingTaskGcalCalendarId)}</strong>
            </div>
            <div class="gcal-sync-hint">
              Đồng bộ 1 chiều (WhatNote → Google): lưu hoặc xóa ở đây sẽ tự cập nhật Google Calendar; tick hoàn thành chỉ lưu ở WhatNote.
            </div>
          </div>
        {:else}
          <div class="gcal-sync-block">
            <label class="sync-checkbox">
              <input
                type="checkbox"
                bind:checked={alsoSyncToGcal}
                onchange={() => {
                  if (!editingTaskId) saveSyncPref(alsoSyncToGcal);
                }}
              />
              <span>{editingTaskId ? 'Đẩy thêm lên Google Calendar' : 'Đồng bộ lên Google Calendar'}</span>
            </label>
            {#if alsoSyncToGcal}
              <div class="gcal-sync-hint">
                Ghi chú cũng sẽ được đẩy sang Google Calendar (đồng bộ 1 chiều WhatNote → Google).
              </div>
              {#if writableCalendars.length > 1}
                <div class="field" style="margin-top: 0.45rem;">
                  <label class="wn-label" for="taskTargetCal">Lịch Google đích</label>
                  <select id="taskTargetCal" class="wn-select" bind:value={createTargetCalendarId}>
                    {#each writableCalendars as cal}
                      <option value={cal.id}>{cal.primary ? `★ ${cal.summary}` : cal.summary}</option>
                    {/each}
                  </select>
                </div>
              {/if}
            {/if}
          </div>
        {/if}
      {:else}
        <div class="gcal-reconnect-row">
          <span class="gcal-sync-hint">
            {editingTaskGcalEventId
              ? 'Phiên Google đã hết hạn — kết nối lại để đẩy thay đổi sang Google Calendar.'
              : 'Chưa kết nối Google Calendar (việc vẫn sẽ lưu an toàn trên WhatNote).'}
          </span>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() => handleConnectGoogle(hadPreviousSession ? '' : undefined)}
            disabled={connecting}
          >
            {connecting ? 'Đang kết nối...' : hadPreviousSession ? '↻ Kết nối lại Google' : '🔐 Kết nối Google'}
          </button>
        </div>
      {/if}

      {#if formError}
        <div class="form-error">{formError}</div>
      {/if}

      <div class="form-actions">
        <button type="submit" class="wn-btn wn-btn-primary" disabled={submitting} data-testid="btn-save-task">
          {submitting ? 'Đang lưu...' : editingTaskId ? 'Lưu thay đổi' : '+ Lưu việc'}
        </button>
        <button type="button" class="wn-btn wn-btn-ghost" onclick={closeModal}>Hủy</button>
      </div>
    </form>
  {:else if !tokenState}
    <div class="connect-prompt">
      <p>Bạn cần kết nối Google Calendar để tạo sự kiện đồng bộ 2 chiều ngay trên lịch này.</p>
      <button
        type="button"
        class="wn-btn wn-btn-primary"
        onclick={() => handleConnectGoogle()}
        disabled={connecting}
      >
        {connecting ? 'Đang kết nối...' : '🔐 Kết nối Google Calendar ngay'}
      </button>
    </div>
  {:else}
    <form onsubmit={handleSaveEvent}>
      {#if !editingEventId && writableCalendars.length > 1}
        <div class="field">
          <label class="wn-label" for="targetCalSelect">Lưu vào lịch Google</label>
          <select id="targetCalSelect" class="wn-select" bind:value={createTargetCalendarId}>
            {#each writableCalendars as cal}
              <option value={cal.id}>{cal.primary ? `★ ${cal.summary}` : cal.summary}</option>
            {/each}
          </select>
        </div>
      {/if}

      <div class="field">
        <label class="wn-label" for="evSummary">Tên sự kiện</label>
        <input
          id="evSummary"
          type="text"
          class="wn-input"
          placeholder="Ví dụ: Dạy lớp JSA18, Họp phụ huynh..."
          bind:value={evSummary}
          required
        />
      </div>

      <div class="field-row">
        <div class="field">
          <label class="wn-label" for="evDate">Ngày</label>
          <input id="evDate" type="date" class="wn-input" bind:value={evDate} required />
        </div>
        <div class="field check-field">
          <label class="sync-checkbox">
            <input type="checkbox" bind:checked={evAllDay} />
            <span>Cả ngày</span>
          </label>
        </div>
      </div>

      {#if !evAllDay}
        <div class="field-row">
          <div class="field">
            <label class="wn-label" for="evStart">Bắt đầu</label>
            <input id="evStart" type="time" class="wn-input font-mono" bind:value={evStartTime} required />
          </div>
          <div class="field">
            <label class="wn-label" for="evEnd">Kết thúc</label>
            <input id="evEnd" type="time" class="wn-input font-mono" bind:value={evEndTime} required />
          </div>
        </div>
      {/if}

      <div class="field">
        <label class="wn-label" for="evLocation">Địa điểm / Link Meet</label>
        <input id="evLocation" type="text" class="wn-input" placeholder="Phòng học hoặc link họp..." bind:value={evLocation} />
      </div>

      <div class="field">
        <label class="wn-label" for="evDesc">Mô tả</label>
        <textarea id="evDesc" rows="2" class="wn-textarea" placeholder="Ghi chú sự kiện..." bind:value={evDescription}></textarea>
      </div>

      <div class="field">
        <span class="wn-label">Màu thẻ trên WhatNote</span>
        <div class="color-swatch-row" role="radiogroup" aria-label="Chọn màu thẻ sự kiện trên WhatNote">
          {#each taskColorOptions as opt}
            <button
              type="button"
              role="radio"
              aria-checked={evColor === opt.key}
              class="color-swatch-btn"
              class:selected={evColor === opt.key}
              style="--sw-bg: {opt.bg}; --sw-border: {opt.border};"
              title={opt.key === null ? 'Mặc định theo lịch Google' : opt.label}
              aria-label={opt.key === null ? 'Mặc định theo lịch Google' : opt.label}
              onclick={() => (evColor = opt.key)}
            >
              {#if evColor === opt.key}✓{/if}
            </button>
          {/each}
        </div>
        <div class="gcal-sync-hint" style="margin-top: 0.25rem;">
          Chỉ đổi màu hiển thị trong WhatNote, không ảnh hưởng màu bên Google Calendar.
        </div>
      </div>

      {#if formError}
        <div class="form-error">{formError}</div>
      {/if}

      <div class="form-actions">
        <button type="submit" class="wn-btn wn-btn-primary" disabled={submitting} data-testid="btn-save-event">
          {submitting ? 'Đang đồng bộ...' : editingEventId ? 'Cập nhật Google' : '+ Tạo & Đồng bộ Google'}
        </button>
        <button type="button" class="wn-btn wn-btn-ghost" onclick={closeModal}>Hủy</button>
      </div>
    </form>
  {/if}
</ModalDialog>

<!-- Google Client ID Config Modal -->
<ModalDialog open={showClientModal} title="Cấu hình Google Calendar OAuth" onClose={() => (showClientModal = false)}>
  <div class="field">
    <label class="wn-label" for="cfgClientId">Google OAuth Client ID (Web application)</label>
    <input
      id="cfgClientId"
      type="text"
      class="wn-input font-mono"
      placeholder="xxxxxxxx.apps.googleusercontent.com"
      bind:value={clientId}
    />
  </div>
  <p class="panel-sub" style="margin-bottom: 1rem;">
    Client ID được lưu cục bộ trên trình duyệt. Đảm bảo email Gmail của bạn đã được thêm vào <strong>Test users</strong> trên Google Cloud Console.
  </p>
  <div class="form-actions">
    <button
      type="button"
      class="wn-btn wn-btn-primary"
      onclick={() => {
        saveClientId(clientId);
        showClientModal = false;
        onNotify?.('Đã lưu Google Client ID.');
      }}
    >
      Lưu Client ID
    </button>
    <button type="button" class="wn-btn wn-btn-ghost" onclick={() => (showClientModal = false)}>
      Đóng
    </button>
  </div>
</ModalDialog>

<style>
  .calendar-workspace {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .workspace-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .header-left, .header-right, .month-nav, .sync-bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .header-left h1 {
    font-size: 2rem;
    margin-right: 0.35rem;
  }

  .month-title {
    font-size: 1.35rem;
    font-weight: 700;
    min-width: 130px;
    text-align: center;
  }

  .cal-picker {
    width: auto;
    max-width: 190px;
    padding: 0.32rem 0.6rem;
    font-size: 0.84rem;
  }

  .sync-error-banner {
    color: var(--danger-ink);
    background: var(--danger-bg);
    border: 1.5px solid var(--danger-border);
    padding: 0.6rem 0.85rem;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.88rem;
  }

  /* Floating Google Calendar-style Popover Card */
  .popover-backdrop {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: transparent;
  }

  .gcal-popover {
    position: fixed;
    left: var(--pop-x);
    top: var(--pop-y);
    width: 360px;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 96px);
    z-index: 70;
    background: var(--paper-card);
    border: 1.5px solid var(--ink);
    border-radius: 18px;
    box-shadow: 0 14px 36px rgba(24, 24, 27, 0.2), 3px 3px 0px #18181B;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .pop-header {
    padding: 0.7rem 0.85rem;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    border-bottom: 1.5px solid var(--ink);
  }

  .pop-banner-gcal {
    background: var(--pop-ev-color, #0B8043);
  }

  .pop-banner-task {
    background: linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%);
  }

  .pop-banner-day {
    background: var(--note-yellow);
  }

  .pop-header-actions {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .pop-icon-btn {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.25);
    background: rgba(24, 24, 27, 0.32);
    color: #FFFFFF;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.92rem;
    cursor: pointer;
    padding: 0;
  }

  .pop-banner-day .pop-icon-btn,
  .pop-banner-pastel .pop-icon-btn {
    background: rgba(255, 255, 255, 0.85);
    color: var(--ink);
    border-color: var(--ink);
  }

  .pop-icon-btn:hover {
    background: rgba(24, 24, 27, 0.62);
  }

  .pop-banner-day .pop-icon-btn:hover,
  .pop-banner-pastel .pop-icon-btn:hover {
    background: #FFFFFF;
  }

  .pop-body {
    padding: 1.05rem 1.15rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    overflow-y: auto;
  }

  .pop-title-row {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .pop-swatch {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    margin-top: 0.3rem;
    flex-shrink: 0;
    border: 1px solid var(--ink);
  }

  .swatch-gcal { background: var(--pop-ev-color, #0B8043); }
  .swatch-day { background: var(--note-yellow); }

  .pop-task-check {
    width: 18px;
    height: 18px;
    margin-top: 0.25rem;
    accent-color: var(--accent);
    flex-shrink: 0;
    cursor: pointer;
  }

  .pop-title {
    font-family: var(--font-body);
    font-size: 1.12rem;
    font-weight: 700;
    line-height: 1.3;
    margin: 0;
    color: var(--ink);
    word-break: break-word;
  }

  .pop-title.done-text {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .pop-subtitle {
    font-size: 0.84rem;
    color: var(--ink-secondary);
    margin-top: 0.2rem;
  }

  .pop-info-row {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    font-size: 0.88rem;
    color: var(--ink);
  }

  .pop-info-icon {
    width: 18px;
    text-align: center;
    color: var(--ink-secondary);
    flex-shrink: 0;
    font-size: 0.95rem;
  }

  .pop-info-text {
    flex: 1;
    min-width: 0;
    white-space: pre-wrap;
    word-break: break-word;
    line-height: 1.45;
  }

  .pop-footer-link {
    border-top: 1px dashed var(--line-dashed);
    padding-top: 0.5rem;
    display: flex;
    justify-content: flex-end;
  }

  .pop-list-item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    width: 100%;
    text-align: left;
    padding: 0.55rem 0.7rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    cursor: pointer;
  }

  .pop-list-item:hover {
    border-color: var(--ink);
  }

  .pop-list-item.item-gcal {
    background: #F0F9FF;
    border-color: #7DD3FC;
  }

  .pop-list-item.done .pop-list-title {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .pop-list-title {
    font-size: 0.88rem;
    font-weight: 600;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .day-quick-bar {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .mini-empty {
    font-size: 0.84rem;
    color: var(--ink-secondary);
    padding: 0.75rem;
    text-align: center;
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
  }

  .item-stack {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .month-card {
    padding: 1rem;
    min-width: 0;
  }

  .weekday-row {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.4rem;
    margin-bottom: 0.45rem;
  }

  .weekday-cell {
    text-align: center;
    font-weight: 700;
    font-size: 0.85rem;
    color: var(--ink-secondary);
    padding: 0.25rem 0;
  }

  .days-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.4rem;
    contain: layout style;
  }

  .day-cell {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.3rem;
    min-height: 118px;
    padding: 0.45rem;
    border: 1.5px solid #CBD5E1;
    border-radius: var(--radius-sketch-sm);
    background: #FFFFFF;
    cursor: pointer;
    min-width: 0;
  }

  .day-cell:hover {
    border-color: var(--ink);
    background: #FFFFFF;
  }

  .day-cell.other-month {
    opacity: 0.65;
    background: #F4F4F5;
    border-color: #E4E4E7;
  }

  .day-cell.other-month .day-num {
    color: #A1A1AA;
    font-weight: 500;
    font-size: 0.82rem;
  }

  .day-cell.is-today {
    background: var(--note-yellow);
    border: 2px solid var(--ink);
  }

  .day-cell.is-selected {
    border: 2px solid var(--accent);
    box-shadow: 2px 2px 0px var(--accent);
  }

  .day-num-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .day-num {
    font-family: var(--font-mono);
    font-size: 0.96rem;
    font-weight: 800;
    color: #09090B;
  }

  .cell-quick-add {
    opacity: 0;
    border: 1px solid var(--line-dashed);
    background: var(--paper-card);
    color: var(--ink-secondary);
    border-radius: 5px;
    width: 20px;
    height: 20px;
    line-height: 1;
    padding: 0;
    cursor: pointer;
    font-weight: 700;
    font-size: 0.82rem;
  }

  .day-cell:hover .cell-quick-add {
    opacity: 1;
  }

  .cell-quick-add:hover {
    border-color: var(--ink);
    color: var(--ink);
  }

  .cell-items {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }

  .cell-item {
    display: flex;
    align-items: flex-start;
    gap: 0.3rem;
    width: 100%;
    text-align: left;
    font-size: 0.78rem;
    line-height: 1.3;
    padding: 0.22rem 0.4rem;
    border-radius: 6px;
    border: 1px solid rgba(24, 24, 27, 0.28);
    cursor: pointer;
    min-width: 0;
  }

  .cell-item:hover {
    border-color: var(--ink);
  }

  .cell-item.active-chip {
    border: 1.5px solid var(--accent);
    box-shadow: 1px 1px 0px var(--accent);
  }

  .chip-time {
    font-size: 0.7rem;
    opacity: 0.85;
    flex-shrink: 0;
  }

  .chip-title {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
    flex: 1;
    min-width: 0;
  }

  .chip-gcal-dot {
    flex-shrink: 0;
    font-family: var(--font-mono);
    font-size: 0.62rem;
    font-weight: 800;
    line-height: 1;
    padding: 0.12rem 0.24rem;
    border-radius: 4px;
    background: #E0F2FE;
    color: #0369A1;
    border: 1px solid #7DD3FC;
    margin-top: 0.08rem;
  }

  .gcal-sync-block,
  .gcal-link-box,
  .gcal-reconnect-row {
    margin: 0.55rem 0 0.75rem;
    padding: 0.6rem 0.75rem;
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
  }

  .gcal-link-title {
    font-size: 0.84rem;
    color: var(--ink);
    margin-bottom: 0.2rem;
  }

  .gcal-sync-hint {
    font-size: 0.78rem;
    color: var(--ink-secondary);
    line-height: 1.4;
  }

  .gcal-reconnect-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .item-gcal-chip {
    background: var(--ev-color, #0B8043);
    color: #FFFFFF;
    font-weight: 600;
    border-color: rgba(24, 24, 27, 0.25);
  }

  .item-task-chip {
    background: var(--note-mint);
    color: #14532D;
    font-weight: 600;
    border-color: #4ADE80;
  }

  .item-task-chip.prio-high {
    background: var(--note-rose);
    color: #9F1239;
    border-color: #FB7185;
  }

  .item-task-chip.prio-low {
    background: var(--note-lavender);
    color: #581C87;
    border-color: #C084FC;
  }

  .item-task-chip.task-color-yellow,
  .item-gcal-chip.task-color-yellow,
  .pop-banner-pastel.task-color-yellow {
    background: var(--note-yellow);
    color: #854D0E;
    border-color: #EAB308;
  }

  .item-task-chip.task-color-mint,
  .item-gcal-chip.task-color-mint,
  .pop-banner-pastel.task-color-mint {
    background: var(--note-mint);
    color: #14532D;
    border-color: #4ADE80;
  }

  .item-task-chip.task-color-sky,
  .item-gcal-chip.task-color-sky,
  .pop-banner-pastel.task-color-sky {
    background: var(--note-sky);
    color: #0C4A6E;
    border-color: #38BDF8;
  }

  .item-task-chip.task-color-lavender,
  .item-gcal-chip.task-color-lavender,
  .pop-banner-pastel.task-color-lavender {
    background: var(--note-lavender);
    color: #581C87;
    border-color: #C084FC;
  }

  .item-task-chip.task-color-peach,
  .item-gcal-chip.task-color-peach,
  .pop-banner-pastel.task-color-peach {
    background: var(--note-peach);
    color: #9A3412;
    border-color: #FB923C;
  }

  .item-task-chip.task-color-rose,
  .item-gcal-chip.task-color-rose,
  .pop-banner-pastel.task-color-rose {
    background: var(--note-rose);
    color: #9F1239;
    border-color: #FB7185;
  }

  .pop-banner-pastel {
    border-bottom: 1.5px solid var(--ink);
  }

  .color-swatch-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
    margin-top: 0.2rem;
  }

  .compact-swatches {
    margin-top: 0;
    gap: 0.35rem;
  }

  .color-swatch-btn {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--sw-bg);
    border: 2px solid var(--sw-border);
    color: var(--ink);
    font-size: 0.8rem;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
    transition: transform 120ms ease, box-shadow 120ms ease;
  }

  .color-swatch-sm {
    width: 22px;
    height: 22px;
    font-size: 0.7rem;
  }

  .color-swatch-btn:hover {
    transform: translateY(-1px);
  }

  .color-swatch-btn.selected {
    border-color: var(--ink);
    box-shadow: 2px 2px 0px #18181B;
    transform: scale(1.06);
  }

  .item-task-chip.done {
    background: var(--paper-subtle);
    color: var(--ink-faint);
    border-color: var(--line-dashed);
    text-decoration: line-through;
  }

  .cell-more {
    font-size: 0.72rem;
    color: var(--ink-faint);
    padding-left: 0.2rem;
  }

  .cell-dots {
    display: none;
  }

  .dot, .legend-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    border: 1px solid var(--ink);
  }

  .dot-gcal { background: #38BDF8; }
  .dot-task { background: #4ADE80; }
  .dot-done { background: #A1A1AA; }

  .calendar-legend {
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
    margin-top: 0.85rem;
    padding-top: 0.65rem;
    border-top: 1px dashed var(--line-dashed);
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }

  .calendar-legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }

  .legend-tip {
    margin-left: auto;
    color: var(--ink-faint);
    font-style: italic;
  }

  /* On-demand Detail Side Panel */
  .detail-panel {
    display: flex;
    flex-direction: column;
    gap: 0.95rem;
    padding: 1.1rem;
    position: sticky;
    top: 80px;
  }

  .panel-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.6rem;
    border-bottom: 1.5px dashed var(--line-dashed);
    padding-bottom: 0.7rem;
  }

  .panel-head h2 {
    font-size: 1.45rem;
  }

  .panel-sub {
    font-size: 0.82rem;
    color: var(--ink-secondary);
    margin-top: 0.15rem;
  }

  .focus-card {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    padding: 0.9rem;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
  }

  .focus-card.item-gcal {
    background: #F0F9FF;
  }

  .focus-card.done .focus-title {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .focus-title {
    font-size: 1.1rem;
    font-weight: 700;
    margin: 0;
    word-break: break-word;
  }

  .focus-desc {
    margin: 0;
    font-size: 0.88rem;
    color: var(--ink-secondary);
    white-space: pre-wrap;
    word-break: break-word;
  }

  .focus-actions, .day-quick-bar {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
    padding-top: 0.35rem;
  }

  .panel-section {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .panel-section h3 {
    font-size: 1.1rem;
  }

  .mini-empty {
    font-size: 0.84rem;
    color: var(--ink-secondary);
    padding: 0.7rem;
    text-align: center;
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
  }

  .item-stack {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .detail-item {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.6rem 0.7rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
  }

  .detail-item.item-gcal {
    background: #F0F9FF;
    border-color: #7DD3FC;
  }

  .detail-item.done {
    opacity: 0.65;
  }

  .detail-item.done .detail-title {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .task-check {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    cursor: pointer;
    flex: 1;
    min-width: 0;
  }

  .task-check input[type='checkbox'] {
    width: 17px;
    height: 17px;
    margin-top: 0.15rem;
    accent-color: var(--accent);
    flex-shrink: 0;
  }

  .detail-main {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-width: 0;
    flex: 1;
  }

  .detail-title {
    font-weight: 600;
    font-size: 0.9rem;
    word-break: break-word;
  }

  .detail-badges {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
  }

  .detail-meta {
    font-size: 0.82rem;
    color: var(--ink-secondary);
    word-break: break-word;
  }

  .detail-actions {
    display: flex;
    gap: 0.25rem;
    flex-shrink: 0;
  }

  /* Modal form styles */
  .modal-kind-switch {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .field {
    margin-bottom: 0.75rem;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
    align-items: end;
  }

  .check-field {
    display: flex;
    align-items: center;
    padding-bottom: 0.45rem;
  }

  .sync-checkbox {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    margin-bottom: 0.75rem;
  }

  .form-error {
    color: var(--danger-ink);
    background: var(--danger-bg);
    border: 1px solid var(--danger-border);
    padding: 0.5rem 0.7rem;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.85rem;
    margin-bottom: 0.75rem;
  }

  .form-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
    margin-top: 0.25rem;
  }

  .connect-prompt {
    text-align: center;
    padding: 1rem 0.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.85rem;
  }

  .connect-prompt p {
    margin: 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  @media (max-width: 640px) {
    .month-card {
      padding: 0.75rem;
    }

    .popover-backdrop {
      background: rgba(24, 24, 27, 0.35);
    }

    .gcal-popover {
      left: 50% !important;
      top: 50% !important;
      transform: translate(-50%, -50%);
      width: calc(100vw - 28px);
    }

    .days-grid, .weekday-row {
      gap: 0.22rem;
    }

    .day-cell {
      min-height: 54px;
      padding: 0.28rem;
      align-items: center;
      justify-content: space-between;
    }

    .day-num-row {
      width: 100%;
      justify-content: center;
    }

    .cell-quick-add, .cell-items, .legend-tip {
      display: none;
    }

    .cell-dots {
      display: flex;
      gap: 3px;
      justify-content: center;
    }

    .field-row {
      grid-template-columns: 1fr;
    }
  }
</style>
