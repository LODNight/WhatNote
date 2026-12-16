<script lang="ts">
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
    formatMonthLabel,
    getCachedMonthEvents,
    getMonthFetchBounds,
    saveCachedMonthEvents,
    toMonthKey
  } from '../lib/calendar-grid';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const today = getTodayIso();
  const [initY, initM] = today.split('-').map(Number);

  // Calendar navigation state
  let viewYear = $state(initY);
  let viewMonth0 = $state(initM - 1); // 0-indexed
  let selectedDate = $state(today);
  let panelScope = $state<'day' | 'all-tasks'>('day');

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

  let calendars = $state<GcalCalendarItem[]>([]);
  let selectedCalendarId = $state('primary');
  let gcalEvents = $state<GcalEventItem[]>(
    getCachedMonthEvents('primary', toMonthKey(initY, initM - 1))
  );

  // Unified Create / Edit Modal
  let modalOpen = $state(false);
  let modalKind = $state<'task' | 'event'>('task');

  // Task form state
  let editingTaskId = $state<string | null>(null);
  let taskTitle = $state('');
  let taskDate = $state(today);
  let taskRecurrence = $state<Recurrence>('none');
  let taskPriority = $state<TaskPriority>('normal');
  let taskNote = $state('');
  let alsoSyncToGcal = $state(false);

  // Event form state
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

  const monthKey = $derived(toMonthKey(viewYear, viewMonth0));
  const monthLabel = $derived(formatMonthLabel(viewYear, viewMonth0));
  const monthGrid = $derived(buildMonthGrid(viewYear, viewMonth0, today));

  // Group tasks and Google events by YYYY-MM-DD for O(1) cell rendering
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

  const selectedDayTasks = $derived(tasksByDate.get(selectedDate) ?? []);
  const selectedDayEvents = $derived(eventsByDate.get(selectedDate) ?? []);

  async function loadLocalTasks() {
    tasks = await listActiveTasks();
  }

  async function syncGoogleMonth(activeToken: string, silent = false) {
    const currentCal = selectedCalendarId;
    const currentKey = toMonthKey(viewYear, viewMonth0);
    // Show cached events immediately while refreshing
    const cached = getCachedMonthEvents(currentCal, currentKey);
    if (cached.length > 0 && gcalEvents.length === 0) {
      gcalEvents = cached;
    }

    syncing = true;
    syncError = '';
    try {
      if (calendars.length === 0) {
        calendars = await listCalendars(activeToken);
      }
      const { minIso, maxIso } = getMonthFetchBounds(viewYear, viewMonth0);
      const fetched = await listEvents(activeToken, currentCal, minIso, maxIso);
      gcalEvents = fetched;
      saveCachedMonthEvents(currentCal, currentKey, fetched);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không đồng bộ được Google Calendar.';
      if (!silent) syncError = msg;
      if (!getStoredToken()) {
        tokenState = null;
      }
    } finally {
      syncing = false;
    }
  }

  $effect(() => {
    void loadLocalTasks();
  });

  // Load cached events immediately when switching month/calendar, then sync if connected
  $effect(() => {
    const cal = selectedCalendarId;
    const key = monthKey;
    gcalEvents = getCachedMonthEvents(cal, key);
    const t = tokenState?.accessToken;
    if (t) {
      void syncGoogleMonth(t, false);
    }
  });

  // Silent background refresh when returning to the tab
  $effect(() => {
    if (typeof document === 'undefined') return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        const fresh = getStoredToken();
        tokenState = fresh;
        if (fresh?.accessToken) {
          void syncGoogleMonth(fresh.accessToken, true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });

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
    panelScope = 'day';
  }

  function selectDateCell(dateIso: string) {
    selectedDate = dateIso;
    panelScope = 'day';
    const [y, m] = dateIso.split('-').map(Number);
    if (y !== viewYear || m - 1 !== viewMonth0) {
      viewYear = y;
      viewMonth0 = m - 1;
    }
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
    tokenState = null;
    hadPreviousSession = false;
    savedEmailHint = '';
    calendars = [];
    gcalEvents = [];
    syncError = '';
    onNotify?.('Đã ngắt kết nối Google Calendar.');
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
      // Background refresh to keep server ordering exact
      void syncGoogleMonth(tokenState.accessToken, true);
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
    await loadLocalTasks();
    onNotify?.(`Đã xóa việc "${task.title}".`);
  }

  async function handleDeleteEvent(ev: GcalEventItem) {
    if (!tokenState?.accessToken) return;
    try {
      await deleteEvent(tokenState.accessToken, selectedCalendarId, ev.id);
      gcalEvents = gcalEvents.filter((item) => item.id !== ev.id);
      saveCachedMonthEvents(selectedCalendarId, monthKey, gcalEvents);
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
          <span class="wn-badge wn-badge-local" title="Đồng bộ 2 chiều Google Calendar">
            {syncing ? '↻ Đang đồng bộ...' : '● Google Calendar'}
          </span>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() => tokenState && syncGoogleMonth(tokenState.accessToken)}
            disabled={syncing}
            title="Đồng bộ ngay"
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

  <!-- Main Split: Native Month Calendar + Selected Day Detail -->
  <div class="calendar-main-grid">
    <!-- Native Month Calendar Grid -->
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
          <button
            type="button"
            class="day-cell"
            class:other-month={!cell.inCurrentMonth}
            class:is-today={cell.isToday}
            class:is-selected={selectedDate === cell.dateIso}
            onclick={() => selectDateCell(cell.dateIso)}
            data-date={cell.dateIso}
          >
            <span class="day-num-row">
              <span class="day-num">{cell.dayNumber}</span>
              {#if totalItems > 0}
                <span class="day-count-mobile">{totalItems}</span>
              {/if}
            </span>

            <!-- Desktop: Compact Event & Task Pills -->
            <div class="cell-pills">
              {#each dayEvs.slice(0, 2) as ev (ev.id)}
                <span class="cell-pill pill-gcal" title={ev.summary || '(Sự kiện)'}>
                  {ev.summary || '(Sự kiện)'}
                </span>
              {/each}
              {#each dayTasks.slice(0, Math.max(0, 3 - Math.min(2, dayEvs.length))) as t (t.id)}
                <span class="cell-pill pill-task" class:done={t.completed} title={t.title}>
                  {t.title}
                </span>
              {/each}
              {#if totalItems > 3}
                <span class="cell-more">+{totalItems - 3} nữa</span>
              {/if}
            </div>

            <!-- Mobile: Crisp Colored Dots (zero text overflow) -->
            {#if totalItems > 0}
              <div class="cell-dots" aria-hidden="true">
                {#if dayEvs.length > 0}<span class="dot dot-gcal"></span>{/if}
                {#if dayTasks.some((t) => !t.completed)}<span class="dot dot-task"></span>{/if}
                {#if dayTasks.some((t) => t.completed)}<span class="dot dot-done"></span>{/if}
              </div>
            {/if}
          </button>
        {/each}
      </div>

      <div class="calendar-legend">
        <span><i class="legend-dot dot-gcal"></i> Sự kiện Google Calendar</span>
        <span><i class="legend-dot dot-task"></i> Việc WhatNote</span>
        <span><i class="legend-dot dot-done"></i> Đã xong</span>
      </div>
    </section>

    <!-- Selected Day Detail Panel -->
    <aside class="wn-card day-panel" aria-label="Chi tiết ngày {selectedDate}">
      <div class="panel-head">
        <div>
          <h2>{panelScope === 'day' ? `Ngày ${selectedDate}` : 'Tất cả việc WhatNote'}</h2>
          <div class="panel-sub">
            {#if panelScope === 'day'}
              {selectedDayEvents.length} sự kiện Google · {selectedDayTasks.length} việc cần làm
            {:else}
              Tổng {tasks.length} công việc
            {/if}
          </div>
        </div>

        <div class="panel-switch">
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={panelScope === 'day'}
            onclick={() => (panelScope = 'day')}
          >
            Trong ngày
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={panelScope === 'all-tasks'}
            onclick={() => (panelScope = 'all-tasks')}
          >
            Tất cả việc
          </button>
        </div>
      </div>

      {#if panelScope === 'day'}
        <!-- Google Calendar Events for Selected Day -->
        <div class="panel-section">
          <div class="sub-head">
            <h3>Sự kiện Google Calendar</h3>
            {#if tokenState}
              <button
                type="button"
                class="wn-btn wn-btn-sm wn-btn-ghost"
                onclick={() => openCreateModal('event', selectedDate)}
                data-testid="btn-add-event-day"
              >
                + Sự kiện
              </button>
            {/if}
          </div>

          {#if selectedDayEvents.length === 0}
            <div class="mini-empty">
              {#if tokenState}
                Chưa có sự kiện Google nào trong ngày này.
              {:else}
                Kết nối Google Calendar ở góc trên để hiện & đồng bộ sự kiện 2 chiều.
              {/if}
            </div>
          {:else}
            <div class="item-stack">
              {#each selectedDayEvents as ev (ev.id)}
                <article class="detail-item item-gcal" data-testid="gcal-event-item">
                  <div class="detail-main">
                    <div class="detail-badges">
                      <span class="wn-badge note-sky font-mono">{formatEventTimeRange(ev)}</span>
                    </div>
                    <div class="detail-title">{ev.summary || '(Không tiêu đề)'}</div>
                    {#if ev.location}
                      <div class="detail-meta">📍 {ev.location}</div>
                    {/if}
                    {#if ev.description}
                      <div class="detail-meta">{ev.description}</div>
                    {/if}
                  </div>
                  {#if tokenState}
                    <div class="detail-actions">
                      <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => openEditEvent(ev)}>
                        Sửa
                      </button>
                      <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteEvent(ev)}>
                        Xóa
                      </button>
                    </div>
                  {/if}
                </article>
              {/each}
            </div>
          {/if}
        </div>

        <!-- WhatNote Tasks for Selected Day -->
        <div class="panel-section">
          <div class="sub-head">
            <h3>Việc cần làm</h3>
            <button
              type="button"
              class="wn-btn wn-btn-sm wn-btn-ghost"
              onclick={() => openCreateModal('task', selectedDate)}
              data-testid="btn-add-task-day"
            >
              + Việc
            </button>
          </div>

          {#if selectedDayTasks.length === 0}
            <div class="mini-empty">Chưa có công việc nào trong ngày {selectedDate}.</div>
          {:else}
            <div class="item-stack">
              {#each selectedDayTasks as task (task.id)}
                <article class="detail-item" class:done={task.completed} data-testid="task-row">
                  <label class="task-check">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onchange={() => handleToggleTask(task)}
                    />
                    <span class="detail-main">
                      <span class="detail-title">{task.title}</span>
                      <span class="detail-badges">
                        {#if task.priority === 'high'}
                          <span class="wn-badge note-rose">Ưu tiên cao</span>
                        {/if}
                        {#if task.recurrence !== 'none'}
                          <span class="wn-badge note-yellow">↻ {recurrenceLabels[task.recurrence]}</span>
                        {/if}
                      </span>
                      {#if task.note}
                        <span class="detail-meta">{task.note}</span>
                      {/if}
                    </span>
                  </label>
                  <div class="detail-actions">
                    <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => openEditTask(task)}>
                      Sửa
                    </button>
                    <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteTask(task)}>
                      Xóa
                    </button>
                  </div>
                </article>
              {/each}
            </div>
          {/if}
        </div>
      {:else}
        <!-- All Tasks View -->
        {#if tasks.length === 0}
          <div class="mini-empty">Chưa có công việc nào.</div>
        {:else}
          <div class="item-stack">
            {#each tasks as task (task.id)}
              <article class="detail-item" class:done={task.completed} data-testid="task-row">
                <label class="task-check">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onchange={() => handleToggleTask(task)}
                  />
                  <span class="detail-main">
                    <span class="detail-title">{task.title}</span>
                    <span class="detail-badges">
                      <span class="wn-badge font-mono">{task.date}</span>
                      {#if task.recurrence !== 'none'}
                        <span class="wn-badge note-yellow">↻ {recurrenceLabels[task.recurrence]}</span>
                      {/if}
                    </span>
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
      {/if}
    </aside>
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

  .calendar-main-grid {
    display: grid;
    grid-template-columns: 1.55fr minmax(300px, 390px);
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 960px) {
    .calendar-main-grid {
      grid-template-columns: 1fr;
    }
  }

  /* Native Month Grid */
  .month-card {
    padding: 1rem;
  }

  .weekday-row {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.35rem;
    margin-bottom: 0.45rem;
  }

  .weekday-cell {
    text-align: center;
    font-weight: 700;
    font-size: 0.82rem;
    color: var(--ink-secondary);
    padding: 0.25rem 0;
  }

  .days-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.35rem;
  }

  .day-cell {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.22rem;
    min-height: 92px;
    padding: 0.4rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    text-align: left;
    cursor: pointer;
    overflow: hidden;
    transition: border-color var(--ease), background var(--ease), transform var(--ease);
  }

  .day-cell:hover {
    border-color: var(--ink);
    background: var(--paper-card);
  }

  .day-cell.other-month {
    opacity: 0.48;
    background: var(--paper-subtle);
  }

  .day-cell.is-today {
    background: var(--note-yellow);
    border-color: var(--ink);
  }

  .day-cell.is-selected {
    border: 2px solid var(--accent);
    box-shadow: 2px 2px 0px var(--accent);
    background: var(--paper-card);
  }

  .day-cell.is-today.is-selected {
    background: var(--note-yellow);
  }

  .day-num-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .day-num {
    font-family: var(--font-mono);
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--ink);
  }

  .day-count-mobile {
    display: none;
  }

  .cell-pills {
    display: flex;
    flex-direction: column;
    gap: 0.18rem;
    min-width: 0;
  }

  .cell-pill {
    display: block;
    font-size: 0.72rem;
    line-height: 1.25;
    padding: 0.1rem 0.32rem;
    border-radius: 5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    border: 1px solid rgba(24, 24, 27, 0.25);
  }

  .pill-gcal {
    background: var(--note-sky);
    color: #0369A1;
    font-weight: 600;
  }

  .pill-task {
    background: var(--note-mint);
    color: var(--success-ink);
  }

  .pill-task.done {
    background: var(--paper-subtle);
    color: var(--ink-faint);
    text-decoration: line-through;
  }

  .cell-more {
    font-size: 0.68rem;
    color: var(--ink-faint);
    padding-left: 0.15rem;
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
    margin-top: 0.8rem;
    padding-top: 0.65rem;
    border-top: 1px dashed var(--line-dashed);
    font-size: 0.78rem;
    color: var(--ink-secondary);
  }

  .calendar-legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }

  /* Day Detail Panel */
  .day-panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.1rem;
  }

  .panel-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.6rem;
    flex-wrap: wrap;
    border-bottom: 1.5px dashed var(--line-dashed);
    padding-bottom: 0.75rem;
  }

  .panel-head h2 {
    font-size: 1.45rem;
  }

  .panel-sub {
    font-size: 0.84rem;
    color: var(--ink-secondary);
    margin-top: 0.15rem;
  }

  .panel-switch {
    display: flex;
    gap: 0.3rem;
  }

  .panel-section {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .sub-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .sub-head h3 {
    font-size: 1.15rem;
  }

  .mini-empty {
    font-size: 0.85rem;
    color: var(--ink-secondary);
    padding: 0.8rem;
    text-align: center;
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
  }

  .item-stack {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .detail-item {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.65rem 0.75rem;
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
    gap: 0.55rem;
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
    font-size: 0.92rem;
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

  /* Mobile compact calendar (<= 640px): crisp square cells with dots, zero overflow */
  @media (max-width: 640px) {
    .month-card, .day-panel {
      padding: 0.75rem;
    }

    .days-grid, .weekday-row {
      gap: 0.22rem;
    }

    .day-cell {
      min-height: 52px;
      padding: 0.28rem;
      align-items: center;
      justify-content: space-between;
    }

    .day-num-row {
      width: 100%;
      justify-content: center;
    }

    .cell-pills {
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
