<script lang="ts">
  import {
    calcGoalProgress,
    formatTaskTimeRange,
    formatVnd,
    getMonthKey,
    getTodayIso,
    summarizeMonthTransactions,
    type Goal,
    type Task,
    type Transaction
  } from '@whatnote/shared';
  import {
    createTask,
    listActiveGoals,
    listActiveTasks,
    listActiveTransactions,
    toggleTaskCompleted
  } from '../lib/db';
  import {
    formatEventTimeRange,
    getEventDateKey,
    getStoredToken,
    listEvents,
    type GcalEventItem
  } from '../lib/gcal-api';
  import {
    getCachedMonthEntry,
    getMonthFetchBounds,
    saveCachedMonthEvents
  } from '../lib/calendar-grid';

  let {
    onNavigate,
    onNotify
  }: {
    onNavigate: (tab: 'tasks' | 'goals' | 'expenses' | 'settings') => void;
    onNotify?: (msg: string) => void;
  } = $props();

  const today = getTodayIso();
  const currentMonth = getMonthKey(today);

  let tasks = $state<Task[]>([]);
  let goals = $state<Goal[]>([]);
  let transactions = $state<Transaction[]>([]);
  let gcalTodayEvents = $state<GcalEventItem[]>([]);
  let gcalConnected = $state(false);
  let quickTaskTitle = $state('');

  async function loadAll() {
    const [t, g, tx] = await Promise.all([
      listActiveTasks(),
      listActiveGoals(),
      listActiveTransactions()
    ]);
    tasks = t;
    goals = g;
    transactions = tx;

    const cachedEntry = getCachedMonthEntry('__all__', currentMonth);
    const token = getStoredToken();
    gcalConnected = Boolean(token);

    if (cachedEntry) {
      // Cache-first: 0 network calls if this month is already cached!
      gcalTodayEvents = cachedEntry.events.filter((ev) => getEventDateKey(ev) === today);
    } else if (token) {
      try {
        const [y, m] = today.split('-').map(Number);
        const { minIso, maxIso } = getMonthFetchBounds(y, m - 1);
        const monthEvents = await listEvents(token.accessToken, 'primary', minIso, maxIso);
        saveCachedMonthEvents('__all__', currentMonth, monthEvents);
        gcalTodayEvents = monthEvents.filter((ev) => getEventDateKey(ev) === today);
      } catch {
        gcalTodayEvents = [];
      }
    } else {
      gcalTodayEvents = [];
    }
  }

  $effect(() => {
    void loadAll();
  });

  const todayTasks = $derived(
    tasks.filter((t) => t.date === today || (!t.completed && t.date < today))
  );
  const linkedGcalEventIds = $derived(
    new Set(tasks.map((t) => t.gcalEventId).filter((id): id is string => Boolean(id)))
  );
  const visibleGcalTodayEvents = $derived(
    gcalTodayEvents.filter((ev) => !linkedGcalEventIds.has(ev.id))
  );
  const doneTodayCount = $derived(todayTasks.filter((t) => t.completed).length);
  const monthSummary = $derived(summarizeMonthTransactions(transactions, currentMonth));
  const todayExpense = $derived(
    transactions
      .filter((t) => t.date === today && t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0)
  );

  async function handleQuickAddTask(e: SubmitEvent) {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    await createTask({ title: quickTaskTitle, date: today });
    quickTaskTitle = '';
    await loadAll();
    onNotify?.('Đã thêm việc cho hôm nay.');
  }

  async function handleToggle(task: Task) {
    const res = await toggleTaskCompleted(task.id);
    await loadAll();
    if (res.spawnedNext) {
      onNotify?.(`Đã xong! Tạo lịch lặp mới ngày ${res.spawnedNext.date}.`);
    }
  }
</script>

<div class="today-page">
  <section class="today-hero">
    <div>
      <span class="wn-badge note-yellow font-mono">Hôm nay • {today}</span>
      <h1>Tóm tắt ngày mới</h1>
      <p class="sub">Mở trang là thấy ngay việc cần làm, mục tiêu đang chạy và chi tiêu tháng này.</p>
    </div>
  </section>

  <!-- KPI Strip -->
  <section class="kpi-grid">
    <button type="button" class="wn-sticky note-mint interactive kpi-card" onclick={() => onNavigate('tasks')}>
      <div class="kpi-label">Việc hôm nay</div>
      <div class="kpi-val font-mono" data-testid="today-tasks-count">{doneTodayCount}/{todayTasks.length}</div>
      <div class="kpi-foot">Mở Lịch & Việc →</div>
    </button>

    <button type="button" class="wn-sticky note-sky interactive kpi-card" onclick={() => onNavigate('goals')}>
      <div class="kpi-label">Mục tiêu đang chạy</div>
      <div class="kpi-val font-mono" data-testid="today-goals-count">{goals.length}</div>
      <div class="kpi-foot">Mở Mục tiêu →</div>
    </button>

    <button type="button" class="wn-sticky note-peach interactive kpi-card" onclick={() => onNavigate('expenses')}>
      <div class="kpi-label">Chi hôm nay / Tháng {currentMonth}</div>
      <div class="kpi-val font-mono" data-testid="today-expense-val">{formatVnd(todayExpense)}</div>
      <div class="kpi-foot">Tổng chi tháng: {formatVnd(monthSummary.totalExpense)} →</div>
    </button>
  </section>

  <div class="today-grid">
    <!-- Left: Today's Tasks -->
    <section class="wn-card">
      <div class="card-head">
        <h2>Việc cần làm hôm nay</h2>
        <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => onNavigate('tasks')}>
          Xem tất cả →
        </button>
      </div>

      <form class="quick-add" onsubmit={handleQuickAddTask}>
        <input
          type="text"
          class="wn-input"
          placeholder="Thêm nhanh việc cho hôm nay..."
          bind:value={quickTaskTitle}
        />
        <button type="submit" class="wn-btn wn-btn-primary wn-btn-sm">+ Thêm</button>
      </form>

      {#if todayTasks.length === 0}
        <div class="empty-box">Tuyệt vời! Chưa có việc nào tồn đọng cho hôm nay.</div>
      {:else}
        <div class="mini-list">
          {#each todayTasks as task (task.id)}
            {@const taskTimeRange = formatTaskTimeRange(task)}
            <label class="mini-task" class:done={task.completed}>
              <input
                type="checkbox"
                checked={task.completed}
                onchange={() => handleToggle(task)}
              />
              {#if taskTimeRange}
                <span class="wn-badge note-yellow font-mono">{taskTimeRange}</span>
              {/if}
              <span class="mini-task-title">{task.title}</span>
              {#if task.date < today && !task.completed}
                <span class="wn-badge note-rose">Quá hạn {task.date}</span>
              {/if}
            </label>
          {/each}
        </div>
      {/if}
    </section>

    <!-- Right: Google Calendar Today, Goals & Monthly Balance -->
    <div class="right-col">
      <section class="wn-card">
        <div class="card-head">
          <h2>Lịch Google hôm nay</h2>
          <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => onNavigate('tasks')}>
            {gcalConnected ? 'Quản lý lịch →' : 'Kết nối →'}
          </button>
        </div>

        {#if !gcalConnected && visibleGcalTodayEvents.length === 0}
          <div class="empty-box">
            Chưa kết nối Google Calendar. Vào <strong>Lịch &amp; Việc</strong> và bấm <strong>Kết nối Google Calendar</strong> để đồng bộ 2 chiều.
          </div>
        {:else if visibleGcalTodayEvents.length === 0}
          <div class="empty-box">Hôm nay chưa có sự kiện nào khác trên Google Calendar.</div>
        {:else}
          <div class="mini-list">
            {#each visibleGcalTodayEvents as ev (ev.id)}
              <div class="mini-task">
                <span class="wn-badge note-sky font-mono">{formatEventTimeRange(ev)}</span>
                <span class="mini-task-title">{ev.summary || '(Không tiêu đề)'}</span>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="wn-card">
        <div class="card-head">
          <h2>Tiến độ mục tiêu</h2>
          <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => onNavigate('goals')}>
            Chi tiết →
          </button>
        </div>

        {#if goals.length === 0}
          <div class="empty-box">Chưa có mục tiêu nào.</div>
        {:else}
          <div class="goal-mini-list">
            {#each goals.slice(0, 4) as goal (goal.id)}
              {@const prog = calcGoalProgress(goal)}
              <div class="goal-mini-item">
                <div class="goal-mini-top">
                  <strong>{goal.title}</strong>
                  <span class="font-mono">{prog.percent}%</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width: {prog.percent}%"></div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="wn-card">
        <div class="card-head">
          <h2>Số dư tháng {currentMonth}</h2>
          <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => onNavigate('expenses')}>
            Ghi chi tiêu →
          </button>
        </div>
        <div class="balance-rows font-mono">
          <div><span>Thu:</span><strong class="inc">{formatVnd(monthSummary.totalIncome)}</strong></div>
          <div><span>Chi:</span><strong class="exp">{formatVnd(monthSummary.totalExpense)}</strong></div>
          <div class="bal-total"><span>Còn lại:</span><strong>{formatVnd(monthSummary.balance)}</strong></div>
        </div>
      </section>
    </div>
  </div>
</div>

<style>
  .today-hero {
    margin-bottom: 1.25rem;
  }

  .today-hero h1 {
    font-size: 2.2rem;
    margin-top: 0.45rem;
  }

  .sub {
    margin: 0.25rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .kpi-card {
    text-align: left;
    cursor: pointer;
    padding: 1rem 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .kpi-label {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .kpi-val {
    font-size: 1.5rem;
    font-weight: 700;
  }

  .kpi-foot {
    font-size: 0.8rem;
    color: var(--accent);
    font-weight: 600;
    margin-top: 0.2rem;
  }

  .today-grid {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 820px) {
    .today-grid {
      grid-template-columns: 1fr;
    }
  }

  .right-col {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.85rem;
  }

  .card-head h2 {
    font-size: 1.4rem;
  }

  .quick-add {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 0.85rem;
  }

  .empty-box {
    text-align: center;
    padding: 1.5rem 0.75rem;
    color: var(--ink-secondary);
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
    font-size: 0.9rem;
  }

  .mini-list {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .mini-task {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0.75rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    cursor: pointer;
  }

  .mini-task.done .mini-task-title {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .mini-task-title {
    flex: 1;
    font-weight: 500;
  }

  .goal-mini-list {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }

  .goal-mini-top {
    display: flex;
    justify-content: space-between;
    font-size: 0.88rem;
    margin-bottom: 0.25rem;
  }

  .bar-track {
    height: 8px;
    background: var(--paper-subtle);
    border: 1px solid var(--ink);
    border-radius: 99px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--accent);
  }

  .balance-rows {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    font-size: 0.92rem;
  }

  .balance-rows > div {
    display: flex;
    justify-content: space-between;
  }

  .bal-total {
    border-top: 1.5px dashed var(--line-dashed);
    padding-top: 0.45rem;
    margin-top: 0.15rem;
  }

  .inc { color: var(--success-ink); }
  .exp { color: var(--danger-ink); }
</style>
