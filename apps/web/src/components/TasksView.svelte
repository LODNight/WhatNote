<script lang="ts">
  import {
    getTodayIso,
    shiftIsoDate,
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
  import { buildGoogleCalendarEventUrl } from '../lib/gcal';
  import GoogleCalendarApiView from './GoogleCalendarApiView.svelte';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const today = getTodayIso();
  let subView = $state<'tasks' | 'gcal'>('tasks');
  let tasks = $state<Task[]>([]);
  let selectedDate = $state<string>(today);
  let dateMode = $state<'day' | 'all'>('day');
  let statusFilter = $state<'all' | 'todo' | 'done'>('all');

  // Dialog + Form
  let modalOpen = $state(false);
  let editingId = $state<string | null>(null);
  let formTitle = $state('');
  let formDate = $state(today);
  let formRecurrence = $state<Recurrence>('none');
  let formPriority = $state<TaskPriority>('normal');
  let formNote = $state('');
  let formError = $state('');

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

  async function loadTasks() {
    tasks = await listActiveTasks();
  }

  $effect(() => {
    void loadTasks();
  });

  const visibleTasks = $derived(
    tasks.filter((t) => {
      if (dateMode === 'day' && t.date !== selectedDate) return false;
      if (statusFilter === 'todo' && t.completed) return false;
      if (statusFilter === 'done' && !t.completed) return false;
      return true;
    })
  );

  const dayStats = $derived.by(() => {
    const dayItems = tasks.filter((t) => (dateMode === 'day' ? t.date === selectedDate : true));
    const done = dayItems.filter((t) => t.completed).length;
    return { done, total: dayItems.length };
  });

  function selectDay(dateStr: string) {
    dateMode = 'day';
    selectedDate = dateStr;
    if (!editingId) formDate = dateStr;
  }

  function resetForm() {
    editingId = null;
    formTitle = '';
    formDate = selectedDate;
    formRecurrence = 'none';
    formPriority = 'normal';
    formNote = '';
    formError = '';
  }

  function openCreateModal() {
    resetForm();
    modalOpen = true;
  }

  function startEdit(task: Task) {
    editingId = task.id;
    formTitle = task.title;
    formDate = task.date;
    formRecurrence = task.recurrence;
    formPriority = task.priority;
    formNote = task.note;
    formError = '';
    modalOpen = true;
  }

  function closeModal() {
    modalOpen = false;
    resetForm();
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    formError = '';
    if (!formTitle.trim()) {
      formError = 'Vui lòng nhập tên công việc.';
      return;
    }
    try {
      if (editingId) {
        await updateTask(editingId, {
          title: formTitle,
          date: formDate,
          recurrence: formRecurrence,
          priority: formPriority,
          note: formNote
        });
        onNotify?.('Đã cập nhật công việc.');
      } else {
        await createTask({
          title: formTitle,
          date: formDate,
          recurrence: formRecurrence,
          priority: formPriority,
          note: formNote
        });
        selectedDate = formDate;
        dateMode = 'day';
        onNotify?.('Đã thêm công việc mới.');
      }
      closeModal();
      await loadTasks();
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Không thể lưu công việc.';
    }
  }

  async function handleToggle(task: Task) {
    const res = await toggleTaskCompleted(task.id);
    await loadTasks();
    if (res.spawnedNext) {
      onNotify?.(`Đã xong! Tự tạo lịch lặp tiếp theo vào ${res.spawnedNext.date}.`);
    } else if (res.task.completed) {
      onNotify?.(`Đã hoàn thành: ${task.title}`);
    }
  }

  async function handleDelete(task: Task) {
    await softDeleteTask(task.id);
    if (editingId === task.id) closeModal();
    await loadTasks();
    onNotify?.(`Đã xóa việc "${task.title}".`);
  }
</script>

<div class="tasks-page">
  <div class="section-bar">
    <div>
      <h1>Lịch & Việc hằng ngày</h1>
      <p class="sub">
        Quản lý việc theo ngày, hỗ trợ lặp lại tự động (ngày / tuần / tháng) & đồng bộ Google Calendar.
      </p>
    </div>

    <div class="date-controls">
      <div class="subview-switch" role="tablist" aria-label="Chế độ xem Lịch và Việc">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'tasks'}
          class="wn-btn wn-btn-sm"
          class:wn-btn-primary={subView === 'tasks'}
          onclick={() => (subView = 'tasks')}
          data-testid="tab-tasks-list"
        >
          Danh sách việc
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'gcal'}
          class="wn-btn wn-btn-sm"
          class:wn-btn-primary={subView === 'gcal'}
          onclick={() => (subView = 'gcal')}
          data-testid="tab-google-calendar"
        >
          📅 Google Calendar
        </button>
      </div>

      {#if subView === 'tasks'}
        <button
          type="button"
          class="wn-btn wn-btn-primary wn-btn-sm"
          onclick={openCreateModal}
          data-testid="btn-open-task-modal"
        >
          + Thêm việc mới
        </button>
      {/if}
    </div>
  </div>

  {#if subView === 'gcal'}
    <GoogleCalendarApiView {onNotify} />
  {:else}
    <section class="wn-card list-card">
      <div class="list-header">
        <div>
          <h2>
            {dateMode === 'day' ? `Việc ngày ${selectedDate}` : 'Tất cả công việc'}
          </h2>
          <span class="sub">Hoàn thành {dayStats.done}/{dayStats.total}</span>
        </div>

        <div class="list-toolbar">
          <div class="date-nav">
            <button type="button" class="wn-btn wn-btn-sm" onclick={() => selectDay(shiftIsoDate(selectedDate, -1))}>
              ←
            </button>
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={dateMode === 'day' && selectedDate === today}
              onclick={() => selectDay(today)}
            >
              Hôm nay
            </button>
            <button type="button" class="wn-btn wn-btn-sm" onclick={() => selectDay(shiftIsoDate(selectedDate, 1))}>
              →
            </button>
            <input
              type="date"
              class="wn-input date-input"
              value={selectedDate}
              onchange={(e) => selectDay(e.currentTarget.value)}
              aria-label="Chọn ngày"
            />
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={dateMode === 'all'}
              onclick={() => (dateMode = 'all')}
            >
              Tất cả ngày
            </button>
          </div>

          <div class="filter-pills">
            <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={statusFilter === 'all'} onclick={() => (statusFilter = 'all')}>Tất cả</button>
            <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={statusFilter === 'todo'} onclick={() => (statusFilter = 'todo')}>Chưa xong</button>
            <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={statusFilter === 'done'} onclick={() => (statusFilter = 'done')}>Đã xong</button>
          </div>
        </div>
      </div>

      {#if visibleTasks.length === 0}
        <div class="empty-box">
          Không có công việc nào phù hợp bộ lọc hiện tại. Bấm <strong>+ Thêm việc mới</strong> để tạo.
        </div>
      {:else}
        <div class="task-list">
          {#each visibleTasks as task (task.id)}
            <article class="task-row" class:done={task.completed} data-testid="task-row">
              <label class="task-check">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onchange={() => handleToggle(task)}
                  aria-label="Đánh dấu hoàn thành {task.title}"
                />
                <span class="task-body">
                  <span class="task-title">{task.title}</span>
                  <span class="task-meta">
                    <span class="font-mono">{task.date}</span>
                    {#if task.priority === 'high'}
                      <span class="wn-badge note-rose">Ưu tiên {priorityLabels[task.priority]}</span>
                    {/if}
                    {#if task.recurrence !== 'none'}
                      <span class="wn-badge note-sky">↻ {recurrenceLabels[task.recurrence]}</span>
                    {/if}
                  </span>
                  {#if task.note}
                    <span class="task-note">{task.note}</span>
                  {/if}
                </span>
              </label>

              <div class="task-actions">
                <a
                  href={buildGoogleCalendarEventUrl(task)}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="wn-btn wn-btn-sm wn-btn-ghost"
                  title="Thêm việc này vào Google Calendar"
                  data-testid="btn-push-gcal"
                >
                  📅 GCal
                </a>
                <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => startEdit(task)}>Sửa</button>
                <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDelete(task)}>Xóa</button>
              </div>
            </article>
          {/each}
        </div>
      {/if}
    </section>
  {/if}
</div>

<ModalDialog
  open={modalOpen}
  title={editingId ? 'Sửa công việc' : 'Thêm việc mới'}
  onClose={closeModal}
>
  <form onsubmit={handleSubmit}>
    <div class="field">
      <label class="wn-label" for="taskTitle">Tên công việc</label>
      <input
        id="taskTitle"
        type="text"
        class="wn-input"
        placeholder="Ví dụ: Soạn bài giảng JSA18..."
        bind:value={formTitle}
        required
      />
    </div>

    <div class="field-row">
      <div class="field">
        <label class="wn-label" for="taskDate">Ngày thực hiện</label>
        <input id="taskDate" type="date" class="wn-input" bind:value={formDate} required />
      </div>
      <div class="field">
        <label class="wn-label" for="taskPriority">Ưu tiên</label>
        <select id="taskPriority" class="wn-select" bind:value={formPriority}>
          <option value="high">Cao</option>
          <option value="normal">Bình thường</option>
          <option value="low">Thấp</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label class="wn-label" for="taskRecurrence">Lặp lại</label>
      <select id="taskRecurrence" class="wn-select" bind:value={formRecurrence}>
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
        bind:value={formNote}
      ></textarea>
    </div>

    {#if formError}
      <div class="form-error">{formError}</div>
    {/if}

    <div class="form-actions">
      <button type="submit" class="wn-btn wn-btn-primary" data-testid="btn-save-task">
        {editingId ? 'Lưu thay đổi' : '+ Thêm việc'}
      </button>
      <button type="button" class="wn-btn wn-btn-ghost" onclick={closeModal}>Hủy</button>
    </div>
  </form>
</ModalDialog>

<style>
  .section-bar {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1.25rem;
  }

  .section-bar h1 {
    font-size: 2.1rem;
  }

  .sub {
    margin: 0.2rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.9rem;
  }

  .date-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .subview-switch {
    display: inline-flex;
    gap: 0.35rem;
  }

  .date-input {
    width: auto;
    padding: 0.35rem 0.6rem;
  }

  .list-card h2 {
    font-size: 1.4rem;
    margin-bottom: 0.1rem;
  }

  .list-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .list-toolbar {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
  }

  .date-nav, .filter-pills {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: wrap;
  }

  .field {
    margin-bottom: 0.75rem;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 0.65rem;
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

  .empty-box {
    text-align: center;
    padding: 2.25rem 1rem;
    color: var(--ink-secondary);
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
  }

  .task-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .task-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.8rem 0.95rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
  }

  .task-row:hover {
    border-color: var(--ink);
  }

  .task-row.done {
    opacity: 0.7;
    background: var(--paper-subtle);
  }

  .task-row.done .task-title {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .task-check {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
    cursor: pointer;
    flex: 1;
  }

  .task-check input[type='checkbox'] {
    width: 18px;
    height: 18px;
    margin-top: 0.18rem;
    accent-color: var(--accent);
    cursor: pointer;
  }

  .task-body {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .task-title {
    font-weight: 600;
    color: var(--ink);
  }

  .task-meta {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
    font-size: 0.8rem;
    color: var(--ink-faint);
  }

  .task-note {
    font-size: 0.86rem;
    color: var(--ink-secondary);
  }

  .task-actions {
    display: flex;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    .list-card {
      padding: 0.95rem;
    }

    .task-row {
      flex-direction: column;
      gap: 0.55rem;
    }

    .task-check {
      width: 100%;
    }

    .task-actions {
      width: 100%;
      justify-content: flex-end;
      border-top: 1px dashed var(--line);
      padding-top: 0.45rem;
    }

    .field-row {
      grid-template-columns: 1fr;
    }
  }
</style>
