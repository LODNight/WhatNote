<script lang="ts">
  import { untrack } from 'svelte';
  import {
    getTodayIso,
    type Recurrence,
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
    createEvent,
    deleteEvent,
    formatEventTimeRange,
    getDefaultClientId,
    getEventDateKey,
    getSavedLoginHint,
    getStoredToken,
    listCalendars,
    listEvents,
    requestGoogleCalendarAccess,
    revokeGoogleAccess,
    saveClientId,
    updateEvent,
    wasEverConnected,
    type GcalCalendarItem,
    type GcalEventItem,
    type GcalTokenState
  } from '../lib/gcal-api';
  import {
    WEEKDAY_LABELS,
    buildMonthGrid,
    clearGcalCaches,
    formatMonthLabel,
    getCachedCalendars,
    getCachedMonthEntry,
    getMonthFetchBounds,
    saveCachedCalendars,
    saveCachedMonthEvents,
    toMonthKey
  } from '../lib/calendar-grid';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  type DetailSelection =
    | null
    | { type: 'day'; dateIso: string }
    | { type: 'event'; dateIso: string; eventId: string }
    | { type: 'task'; dateIso: string; taskId: string };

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

  let calendars = $state<GcalCalendarItem[]>(getCachedCalendars());
  let selectedCalendarId = $state('primary');
  const initialCacheEntry = getCachedMonthEntry('primary', toMonthKey(initY, initM - 1));
  let gcalEvents = $state<GcalEventItem[]>(initialCacheEntry?.events ?? []);
  let lastSyncedAt = $state<number | null>(initialCacheEntry?.syncedAt ?? null);

  // Non-reactive abort handle
  let activeAbort: AbortController | null = null;

  // Unified Create / Edit Modal
  let modalOpen = $state(false);
  let modalKind = $state<'task' | 'event'>('task');

  let editingTaskId = $state<string | null>(null);
  let taskTitle = $state('');
  let taskDate = $state(today);
  let taskRecurrence = $state<Recurrence>('none');
  let taskPriority = $state<TaskPriority>('normal');
  let taskNote = $state('');
  let alsoSyncToGcal = $state(false);

  let editingEventId = $state<string | null>(null);
  let evSummary = $state('');
  let evDate = $state(today);
  let evAllDay = $state(false);
  let evStartTime = $state('09:00');
  let evEndTime = $state('10:00');
  let evLocation = $state('');
  let evDescription = $state('');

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

  const tasksByDate = $derived.by(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      const arr = map.get(t.date);
      if (arr) arr.push(t);
      else map.set(t.date, [t]);
    }
    return map;
  });

  const eventsByDate = $derived.by(() => {
    const map = new Map<string, GcalEventItem[]>();
    for (const ev of gcalEvents) {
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

  async function syncGoogleMonth(
    activeToken: string,
    calId: string,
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
      const needCals = forceCalendarList || untrack(() => calendars.length === 0);
      const [fetchedEvents, fetchedCals] = await Promise.all([
        listEvents(activeToken, calId, minIso, maxIso, controller.signal),
        needCals ? listCalendars(activeToken) : Promise.resolve(null)
      ]);

      if (controller.signal.aborted) return;
      if (fetchedCals) {
        calendars = fetchedCals;
        saveCachedCalendars(fetchedCals);
      }
      gcalEvents = fetchedEvents;
      const saved = saveCachedMonthEvents(calId, key, fetchedEvents);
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

  // Cache-first, fetch-once per (calendarId, monthKey):
  // If already cached locally -> 0 network calls! Only fetch automatically if never cached yet.
  $effect(() => {
    const cal = selectedCalendarId;
    const y = viewYear;
    const m0 = viewMonth0;
    const token = tokenState?.accessToken;
    const key = toMonthKey(y, m0);

    untrack(() => {
      const cached = getCachedMonthEntry(cal, key);
      if (cached) {
        gcalEvents = cached.events;
        lastSyncedAt = cached.syncedAt;
        return;
      }
      gcalEvents = [];
      lastSyncedAt = null;
      if (token) {
        void syncGoogleMonth(token, cal, y, m0, false);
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

  function openDayDetail(dateIso: string) {
    selectedDate = dateIso;
    detail = { type: 'day', dateIso };
  }

  function openEventDetail(dateIso: string, eventId: string, e: MouseEvent) {
    e.stopPropagation();
    selectedDate = dateIso;
    detail = { type: 'event', dateIso, eventId };
  }

  function openTaskDetail(dateIso: string, taskId: string, e: MouseEvent) {
    e.stopPropagation();
    selectedDate = dateIso;
    detail = { type: 'task', dateIso, taskId };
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
    taskTitle = '';
    taskDate = defaultDate;
    taskRecurrence = 'none';
    taskPriority = 'normal';
    taskNote = '';
    alsoSyncToGcal = false;

    editingEventId = null;
    evSummary = '';
    evDate = defaultDate;
    evAllDay = false;
    evStartTime = '09:00';
    evEndTime = '10:00';
    evLocation = '';
    evDescription = '';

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
    taskTitle = task.title;
    taskDate = task.date;
    taskRecurrence = task.recurrence;
    taskPriority = task.priority;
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
    submitting = true;
    try {
      if (editingTaskId) {
        await updateTask(editingTaskId, {
          title: taskTitle,
          date: taskDate,
          recurrence: taskRecurrence,
          priority: taskPriority,
          note: taskNote
        });
        onNotify?.('Đã cập nhật công việc.');
      } else {
        await createTask({
          title: taskTitle,
          date: taskDate,
          recurrence: taskRecurrence,
          priority: taskPriority,
          note: taskNote
        });

        if (alsoSyncToGcal && tokenState?.accessToken) {
          const createdEv = await createEvent(tokenState.accessToken, selectedCalendarId, {
            summary: taskTitle,
            date: taskDate,
            allDay: true,
            description: taskNote
          });
          gcalEvents = [...gcalEvents, createdEv];
          saveCachedMonthEvents(selectedCalendarId, monthKey, gcalEvents);
          onNotify?.('Đã thêm việc và đồng bộ lên Google Calendar.');
        } else {
          onNotify?.('Đã thêm công việc mới.');
        }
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
        const updated = await updateEvent(
          tokenState.accessToken,
          selectedCalendarId,
          editingEventId,
          draft
        );
        gcalEvents = gcalEvents.map((item) => (item.id === updated.id ? updated : item));
        saveCachedMonthEvents(selectedCalendarId, monthKey, gcalEvents);
        onNotify?.('Đã cập nhật sự kiện trên Google Calendar.');
      } else {
        const created = await createEvent(tokenState.accessToken, selectedCalendarId, draft);
        gcalEvents = [...gcalEvents, created];
        saveCachedMonthEvents(selectedCalendarId, monthKey, gcalEvents);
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
    await loadLocalTasks();
    if (res.spawnedNext) {
      onNotify?.(`Đã xong! Tự tạo lịch lặp tiếp theo vào ${res.spawnedNext.date}.`);
    }
  }

  async function handleDeleteTask(task: Task) {
    await softDeleteTask(task.id);
    if (detail?.type === 'task' && detail.taskId === task.id) detail = null;
    await loadLocalTasks();
    onNotify?.(`Đã xóa việc "${task.title}".`);
  }

  async function handleDeleteEvent(ev: GcalEventItem) {
    if (!tokenState?.accessToken) return;
    try {
      await deleteEvent(tokenState.accessToken, selectedCalendarId, ev.id);
      gcalEvents = gcalEvents.filter((item) => item.id !== ev.id);
      saveCachedMonthEvents(selectedCalendarId, monthKey, gcalEvents);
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
      {#if tokenState}
        <div class="sync-bar">
          {#if calendars.length > 1}
            <select
              class="wn-select cal-picker"
              bind:value={selectedCalendarId}
              aria-label="Chọn lịch Google"
            >
              {#each calendars as cal}
                <option value={cal.id}>
                  {cal.primary ? `★ ${cal.summary}` : cal.summary}
                </option>
              {/each}
            </select>
          {/if}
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
              tokenState && syncGoogleMonth(tokenState.accessToken, selectedCalendarId, viewYear, viewMonth0, true)}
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

  <!-- Full-Width Calendar Table by default; Detail Panel slides in beside ONLY when clicked -->
  <div class="calendar-stage" class:with-detail={detail !== null}>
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
            onclick={() => openDayDetail(cell.dateIso)}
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

            <!-- Desktop: Spacious clickable item chips showing full readable titles -->
            <div class="cell-items">
              {#each dayEvs.slice(0, 4) as ev (ev.id)}
                <button
                  type="button"
                  class="cell-item item-gcal-chip"
                  class:active-chip={detail?.type === 'event' && detail.eventId === ev.id}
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
                  class="cell-item item-task-chip"
                  class:done={t.completed}
                  class:active-chip={detail?.type === 'task' && detail.taskId === t.id}
                  onclick={(e) => openTaskDetail(cell.dateIso, t.id, e)}
                  data-testid="calendar-task-chip"
                >
                  <span class="chip-title">{t.title}</span>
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
        <span class="legend-tip">Bấm vào mục hoặc ô ngày bất kỳ để xem chi tiết</span>
      </div>
    </section>

    <!-- On-demand Detail Side Panel (ONLY rendered when user clicks an item or day) -->
    {#if detail}
      <aside class="wn-card detail-panel" data-testid="calendar-detail-panel" aria-label="Chi tiết">
        <div class="panel-head">
          <div>
            <h2>
              {#if detail.type === 'event'}
                Chi tiết sự kiện
              {:else if detail.type === 'task'}
                Chi tiết công việc
              {:else}
                Ngày {detail.dateIso}
              {/if}
            </h2>
            <div class="panel-sub font-mono">{detail.dateIso}</div>
          </div>

          <button
            type="button"
            class="wn-btn wn-btn-sm wn-btn-ghost"
            onclick={closeDetail}
            aria-label="Đóng bảng chi tiết"
            data-testid="btn-close-detail"
          >
            ✕
          </button>
        </div>

        {#if detail.type === 'event' && activeEventDetail}
          <div class="focus-card item-gcal">
            <div class="detail-badges">
              <span class="wn-badge note-sky font-mono">{formatEventTimeRange(activeEventDetail)}</span>
              <span class="wn-badge">Google Calendar</span>
            </div>
            <h3 class="focus-title">{activeEventDetail.summary || '(Không tiêu đề)'}</h3>
            {#if activeEventDetail.location}
              <div class="detail-meta">📍 {activeEventDetail.location}</div>
            {/if}
            {#if activeEventDetail.description}
              <p class="focus-desc">{activeEventDetail.description}</p>
            {/if}

            <div class="focus-actions">
              {#if activeEventDetail.htmlLink}
                <a
                  href={activeEventDetail.htmlLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="wn-btn wn-btn-sm"
                >
                  Mở Google ↗
                </a>
              {/if}
              {#if tokenState}
                <button type="button" class="wn-btn wn-btn-sm" onclick={() => openEditEvent(activeEventDetail)}>
                  Sửa
                </button>
                <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteEvent(activeEventDetail)}>
                  Xóa
                </button>
              {/if}
            </div>
          </div>

          <button
            type="button"
            class="wn-btn wn-btn-sm wn-btn-ghost"
            onclick={() => detail && (detail = { type: 'day', dateIso: detail.dateIso })}
          >
            Xem tất cả mục trong ngày {detail.dateIso} →
          </button>
        {:else if detail.type === 'task' && activeTaskDetail}
          <div class="focus-card" class:done={activeTaskDetail.completed}>
            <label class="task-check">
              <input
                type="checkbox"
                checked={activeTaskDetail.completed}
                onchange={() => handleToggleTask(activeTaskDetail)}
              />
              <span class="focus-title">{activeTaskDetail.title}</span>
            </label>

            <div class="detail-badges">
              <span class="wn-badge note-mint">Ưu tiên: {priorityLabels[activeTaskDetail.priority]}</span>
              {#if activeTaskDetail.recurrence !== 'none'}
                <span class="wn-badge note-yellow">↻ {recurrenceLabels[activeTaskDetail.recurrence]}</span>
              {/if}
            </div>

            {#if activeTaskDetail.note}
              <p class="focus-desc">{activeTaskDetail.note}</p>
            {/if}

            <div class="focus-actions">
              <button type="button" class="wn-btn wn-btn-sm" onclick={() => openEditTask(activeTaskDetail)}>
                Sửa
              </button>
              <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteTask(activeTaskDetail)}>
                Xóa
              </button>
            </div>
          </div>

          <button
            type="button"
            class="wn-btn wn-btn-sm wn-btn-ghost"
            onclick={() => detail && (detail = { type: 'day', dateIso: detail.dateIso })}
          >
            Xem tất cả mục trong ngày {detail.dateIso} →
          </button>
        {:else}
          <!-- Day overview -->
          <div class="day-quick-bar">
            <button
              type="button"
              class="wn-btn wn-btn-primary wn-btn-sm"
              onclick={() => detail && openCreateModal('task', detail.dateIso)}
            >
              + Thêm việc
            </button>
            {#if tokenState}
              <button
                type="button"
                class="wn-btn wn-btn-sm"
                onclick={() => detail && openCreateModal('event', detail.dateIso)}
              >
                + Sự kiện Google
              </button>
            {/if}
          </div>

          <div class="panel-section">
            <h3>Sự kiện Google ({detailDayEvents.length})</h3>
            {#if detailDayEvents.length === 0}
              <div class="mini-empty">Chưa có sự kiện nào trong ngày này.</div>
            {:else}
              <div class="item-stack">
                {#each detailDayEvents as ev (ev.id)}
                  <article class="detail-item item-gcal">
                    <div class="detail-main">
                      <span class="wn-badge note-sky font-mono">{formatEventTimeRange(ev)}</span>
                      <div class="detail-title">{ev.summary || '(Không tiêu đề)'}</div>
                      {#if ev.location}<div class="detail-meta">📍 {ev.location}</div>{/if}
                    </div>
                    {#if tokenState}
                      <div class="detail-actions">
                        <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => openEditEvent(ev)}>Sửa</button>
                        <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteEvent(ev)}>Xóa</button>
                      </div>
                    {/if}
                  </article>
                {/each}
              </div>
            {/if}
          </div>

          <div class="panel-section">
            <h3>Việc WhatNote ({detailDayTasks.length})</h3>
            {#if detailDayTasks.length === 0}
              <div class="mini-empty">Chưa có việc nào trong ngày này.</div>
            {:else}
              <div class="item-stack">
                {#each detailDayTasks as task (task.id)}
                  <article class="detail-item" class:done={task.completed} data-testid="task-row">
                    <label class="task-check">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        onchange={() => handleToggleTask(task)}
                      />
                      <span class="detail-main">
                        <span class="detail-title">{task.title}</span>
                        {#if task.note}<span class="detail-meta">{task.note}</span>{/if}
                      </span>
                    </label>
                    <div class="detail-actions">
                      <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => openEditTask(task)}>Sửa</button>
                      <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteTask(task)}>Xóa</button>
                    </div>
                  </article>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </aside>
    {/if}
  </div>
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
        <label class="wn-label" for="taskNote">Ghi chú</label>
        <textarea
          id="taskNote"
          rows="2"
          class="wn-textarea"
          placeholder="Chi tiết thêm (không bắt buộc)..."
          bind:value={taskNote}
        ></textarea>
      </div>

      {#if !editingTaskId && tokenState}
        <label class="sync-checkbox">
          <input type="checkbox" bind:checked={alsoSyncToGcal} />
          <span>Đồng bộ thêm sự kiện sang Google Calendar</span>
        </label>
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

  /* Full-width calendar table by default; split only when detail panel is open */
  .calendar-stage {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.25rem;
    align-items: start;
  }

  .calendar-stage.with-detail {
    grid-template-columns: minmax(0, 1fr) 360px;
  }

  @media (max-width: 960px) {
    .calendar-stage.with-detail {
      grid-template-columns: 1fr;
    }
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
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    cursor: pointer;
    min-width: 0;
  }

  .day-cell:hover {
    border-color: var(--ink);
    background: var(--paper-card);
  }

  .day-cell.other-month {
    opacity: 0.46;
    background: var(--paper-subtle);
  }

  .day-cell.is-today {
    background: var(--note-yellow);
    border-color: var(--ink);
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
    font-size: 0.86rem;
    font-weight: 700;
    color: var(--ink);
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
  }

  .item-gcal-chip {
    background: var(--note-sky);
    color: #0369A1;
    font-weight: 600;
  }

  .item-task-chip {
    background: var(--note-mint);
    color: var(--success-ink);
    font-weight: 500;
  }

  .item-task-chip.done {
    background: var(--paper-subtle);
    color: var(--ink-faint);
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
    .month-card, .detail-panel {
      padding: 0.75rem;
    }

    .detail-panel {
      position: static;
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

    .detail-item {
      flex-direction: column;
    }

    .detail-actions {
      width: 100%;
      justify-content: flex-end;
      border-top: 1px dashed var(--line);
      padding-top: 0.4rem;
    }

    .field-row {
      grid-template-columns: 1fr;
    }
  }
</style>
