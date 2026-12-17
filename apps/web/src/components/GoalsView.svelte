<script lang="ts">
  import {
    calcGoalProgress,
    getTodayIso,
    shiftIsoDate,
    type Goal,
    type StickyColor
  } from '@whatnote/shared';
  import {
    createGoal,
    listActiveGoals,
    softDeleteGoal,
    updateGoal
  } from '../lib/db';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const today = getTodayIso();
  const colors: Array<{ key: StickyColor; label: string }> = [
    { key: 'yellow', label: 'Vàng chanh' },
    { key: 'mint', label: 'Xanh bạc hà' },
    { key: 'sky', label: 'Xanh trời' },
    { key: 'lavender', label: 'Tím pastel' },
    { key: 'peach', label: 'Cam đào' },
    { key: 'rose', label: 'Hồng phấn' }
  ];

  let goals = $state<Goal[]>([]);
  let selectedDate = $state<string>(today);
  let dateMode = $state<'day' | 'all'>('day');

  // Proportional board zoom (50% .. 160%), persisted in localStorage
  const ZOOM_KEY = 'whatnote_pinboard_zoom';
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 1.6;
  const initialZoom = (() => {
    if (typeof window === 'undefined') return 1;
    const saved = Number(localStorage.getItem(ZOOM_KEY));
    return Number.isFinite(saved) && saved >= MIN_ZOOM && saved <= MAX_ZOOM ? saved : 1;
  })();
  let zoom = $state<number>(initialZoom);

  function setZoom(next: number) {
    const clamped = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next)) * 100) / 100;
    zoom = clamped;
    if (typeof window !== 'undefined') {
      localStorage.setItem(ZOOM_KEY, String(clamped));
    }
  }

  function handleBoardWheel(e: WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom(zoom + delta);
  }

  // Board DOM ref & drag state (60fps live preview without hitting IndexedDB mid-drag)
  let boardEl = $state<HTMLElement | null>(null);
  let dragging = $state<{
    id: string;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    cardW: number;
    cardH: number;
    posX: number;
    posY: number;
    moved: boolean;
  } | null>(null);

  // Create Modal state
  let modalOpen = $state(false);
  let formTitle = $state('');
  let formDescription = $state('');
  let formDate = $state(today);
  let formDeadline = $state('');
  let formColor = $state<StickyColor>('yellow');
  let formStepsText = $state('');
  let formError = $state('');
  let newStepInputs = $state<Record<string, string>>({});

  async function loadGoals() {
    goals = await listActiveGoals();
  }

  $effect(() => {
    void loadGoals();
  });

  const visibleGoals = $derived.by(() => {
    if (dateMode === 'all') return goals;
    return goals.filter((g) => (g.date || g.createdAt.slice(0, 10)) === selectedDate);
  });

  const maxZ = $derived(
    goals.reduce((acc, g) => Math.max(acc, g.zIndex ?? 1), 1)
  );

  function hashSeed(str: string): number {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function getNoteCoords(goal: Goal): { posX: number; posY: number; rotation: number; zIndex: number } {
    if (dragging && dragging.id === goal.id) {
      return {
        posX: dragging.posX,
        posY: dragging.posY,
        rotation: 0,
        zIndex: maxZ + 50
      };
    }
    const seed = hashSeed(goal.id);
    const fallbackX = 4 + (seed % 64);
    const fallbackY = 5 + ((seed >> 4) % 52);
    const fallbackRot = (((seed % 90) - 45) / 10);
    return {
      posX: goal.posX ?? fallbackX,
      posY: goal.posY ?? fallbackY,
      rotation: goal.rotation ?? fallbackRot,
      zIndex: goal.zIndex ?? 1
    };
  }

  function generateRandomPlacement(existing: Goal[]): { posX: number; posY: number; rotation: number } {
    let best = { posX: 8, posY: 8, dist: -1 };
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const posX = Math.round((3 + Math.random() * 68) * 10) / 10;
      const posY = Math.round((4 + Math.random() * 54) * 10) / 10;
      let minDist = 999;
      for (const g of existing) {
        const c = getNoteCoords(g);
        const d = Math.hypot(posX - c.posX, posY - c.posY);
        if (d < minDist) minDist = d;
      }
      if (minDist > best.dist) {
        best = { posX, posY, dist: minDist };
      }
    }
    const rotation = Math.round(((Math.random() * 8) - 4) * 10) / 10;
    return { posX: best.posX, posY: best.posY, rotation };
  }

  function selectDay(dateStr: string) {
    dateMode = 'day';
    selectedDate = dateStr;
  }

  function openCreateModal() {
    formTitle = '';
    formDescription = '';
    formDate = selectedDate;
    formDeadline = '';
    formColor = colors[Math.floor(Math.random() * colors.length)].key;
    formStepsText = '';
    formError = '';
    modalOpen = true;
  }

  function closeModal() {
    modalOpen = false;
    formError = '';
  }

  async function handleCreateGoal(e: SubmitEvent) {
    e.preventDefault();
    formError = '';
    if (!formTitle.trim()) {
      formError = 'Vui lòng nhập tên mục tiêu.';
      return;
    }

    const steps = formStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: `${Date.now()}-${idx}`,
        title,
        done: false
      }));

    const place = generateRandomPlacement(visibleGoals);

    try {
      await createGoal({
        title: formTitle,
        description: formDescription,
        date: formDate || selectedDate,
        deadline: formDeadline || null,
        color: formColor,
        steps,
        posX: place.posX,
        posY: place.posY,
        rotation: place.rotation,
        zIndex: maxZ + 1
      });
      if (formDate && dateMode === 'day') {
        selectedDate = formDate;
      }
      closeModal();
      await loadGoals();
      onNotify?.('Đã dán note mục tiêu lên bảng.');
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Không thể tạo mục tiêu.';
    }
  }

  // --- Drag & Drop (Pointer Events: smooth on both mouse & touch) ---
  function isInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('button, input, textarea, select, label, a'));
  }

  function startDrag(goal: Goal, e: PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isInteractiveTarget(e.target)) return;
    if (!boardEl) return;

    const cardEl = e.currentTarget as HTMLElement;
    const cardRect = cardEl.getBoundingClientRect();
    const boardRect = boardEl.getBoundingClientRect();

    const current = getNoteCoords(goal);
    cardEl.setPointerCapture(e.pointerId);

    dragging = {
      id: goal.id,
      pointerId: e.pointerId,
      offsetX: e.clientX - cardRect.left,
      offsetY: e.clientY - cardRect.top,
      cardW: cardRect.width,
      cardH: cardRect.height,
      posX: ((cardRect.left - boardRect.left) / boardRect.width) * 100 || current.posX,
      posY: ((cardRect.top - boardRect.top) / boardRect.height) * 100 || current.posY,
      moved: false
    };
  }

  function moveDrag(e: PointerEvent) {
    if (!dragging || dragging.pointerId !== e.pointerId || !boardEl) return;
    const boardRect = boardEl.getBoundingClientRect();
    const rawLeft = e.clientX - boardRect.left - dragging.offsetX;
    const rawTop = e.clientY - boardRect.top - dragging.offsetY;

    const maxLeft = Math.max(0, boardRect.width - dragging.cardW);
    const maxTop = Math.max(0, boardRect.height - dragging.cardH);

    const clampedLeft = Math.max(0, Math.min(maxLeft, rawLeft));
    const clampedTop = Math.max(0, Math.min(maxTop, rawTop));

    const posX = Math.round((clampedLeft / boardRect.width) * 1000) / 10;
    const posY = Math.round((clampedTop / boardRect.height) * 1000) / 10;

    dragging = { ...dragging, posX, posY, moved: true };
  }

  async function endDrag(goal: Goal, e: PointerEvent) {
    if (!dragging || dragging.pointerId !== e.pointerId) return;
    const finished = dragging;
    dragging = null;

    const nextZ = maxZ + 1;
    // Optimistically update local array so there is zero snap-back flicker
    goals = goals.map((g) =>
      g.id === goal.id
        ? {
            ...g,
            posX: finished.moved ? finished.posX : g.posX,
            posY: finished.moved ? finished.posY : g.posY,
            zIndex: nextZ
          }
        : g
    );

    await updateGoal(goal.id, {
      posX: finished.moved ? finished.posX : goal.posX,
      posY: finished.moved ? finished.posY : goal.posY,
      zIndex: nextZ
    });
  }

  async function handleShuffleBoard() {
    if (visibleGoals.length === 0) return;
    const placed: Goal[] = [];
    const updates: Array<Promise<Goal>> = [];
    let z = maxZ + 1;

    for (const g of visibleGoals) {
      const p = generateRandomPlacement(placed);
      const next = { ...g, posX: p.posX, posY: p.posY, rotation: p.rotation, zIndex: z++ };
      placed.push(next);
      updates.push(
        updateGoal(g.id, { posX: p.posX, posY: p.posY, rotation: p.rotation, zIndex: next.zIndex })
      );
    }

    await Promise.all(updates);
    await loadGoals();
    onNotify?.('Đã dán ngẫu nhiên lại các note trên bảng.');
  }

  async function handleTidyBoard() {
    if (visibleGoals.length === 0) return;
    const cols = typeof window !== 'undefined' && window.innerWidth <= 760 ? 1 : 3;
    const colWidth = cols === 1 ? 86 : 31;
    const updates: Array<Promise<Goal>> = [];
    let z = maxZ + 1;

    visibleGoals.forEach((g, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const posX = Math.min(72, Math.round((2.5 + col * colWidth) * 10) / 10);
      const posY = Math.min(72, Math.round((4 + row * 38) * 10) / 10);
      updates.push(updateGoal(g.id, { posX, posY, rotation: 0, zIndex: z++ }));
    });

    await Promise.all(updates);
    await loadGoals();
    onNotify?.('Đã xếp gọn các note trên bảng.');
  }

  async function toggleStep(goal: Goal, stepId: string) {
    const nextSteps = goal.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s));
    await updateGoal(goal.id, { steps: nextSteps });
    await loadGoals();
  }

  async function addStep(goal: Goal) {
    const text = (newStepInputs[goal.id] ?? '').trim();
    if (!text) return;
    const nextSteps = [
      ...goal.steps,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: text, done: false }
    ];
    await updateGoal(goal.id, { steps: nextSteps });
    newStepInputs = { ...newStepInputs, [goal.id]: '' };
    await loadGoals();
  }

  async function removeStep(goal: Goal, stepId: string) {
    const nextSteps = goal.steps.filter((s) => s.id !== stepId);
    await updateGoal(goal.id, { steps: nextSteps });
    await loadGoals();
  }

  async function handleDeleteGoal(goal: Goal) {
    await softDeleteGoal(goal.id);
    await loadGoals();
    onNotify?.(`Đã gỡ note "${goal.title}" khỏi bảng.`);
  }
</script>

<div class="board-page">
  <!-- Top Toolbar -->
  <div class="section-bar">
    <div>
      <h1>Bảng dán Mục tiêu</h1>
      <p class="sub">
        Kéo thả tự do từng giấy note bằng tay để sắp xếp kế hoạch ngày {dateMode === 'day' ? selectedDate : '(tất cả ngày)'}.
      </p>
    </div>

    <div class="board-controls">
      <div class="date-nav">
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => selectDay(shiftIsoDate(selectedDate, -1))} aria-label="Ngày trước">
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
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => selectDay(shiftIsoDate(selectedDate, 1))} aria-label="Ngày sau">
          →
        </button>
        <input
          type="date"
          class="wn-input date-input"
          value={selectedDate}
          onchange={(e) => selectDay(e.currentTarget.value)}
          aria-label="Chọn ngày bảng mục tiêu"
        />
        <button
          type="button"
          class="wn-btn wn-btn-sm"
          class:wn-btn-primary={dateMode === 'all'}
          onclick={() => (dateMode = 'all')}
        >
          Tất cả ({goals.length})
        </button>
      </div>

      <div class="board-actions">
        <div class="zoom-controls" role="group" aria-label="Phóng to thu nhỏ bảng">
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() => setZoom(zoom - 0.1)}
            disabled={zoom <= MIN_ZOOM}
            title="Thu nhỏ bảng (Ctrl + Cuộn xuống)"
            data-testid="btn-zoom-out"
          >
            −
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm font-mono zoom-label"
            onclick={() => setZoom(1)}
            title="Đặt lại 100%"
            data-testid="btn-zoom-reset"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() => setZoom(zoom + 0.1)}
            disabled={zoom >= MAX_ZOOM}
            title="Phóng to bảng (Ctrl + Cuộn lên)"
            data-testid="btn-zoom-in"
          >
            +
          </button>
        </div>

        <button
          type="button"
          class="wn-btn wn-btn-sm"
          onclick={handleShuffleBoard}
          disabled={visibleGoals.length === 0}
          title="Dán ngẫu nhiên vị trí các note"
        >
          🎲 Dán ngẫu nhiên
        </button>
        <button
          type="button"
          class="wn-btn wn-btn-sm"
          onclick={handleTidyBoard}
          disabled={visibleGoals.length === 0}
          title="Xếp thẳng hàng gọn gàng"
        >
          ▦ Xếp gọn
        </button>
        <button
          type="button"
          class="wn-btn wn-btn-primary wn-btn-sm"
          onclick={openCreateModal}
          data-testid="btn-open-goal-modal"
        >
          + Dán note mới
        </button>
      </div>
    </div>
  </div>

  <!-- Interactive Corkboard / Pinboard Viewport (outer frame never breaks layout) -->
  <div
    class="pinboard-viewport"
    onwheel={handleBoardWheel}
    data-testid="goals-pinboard-viewport"
  >
    {#if visibleGoals.length === 0}
      <div class="board-empty">
        <div class="empty-pin" aria-hidden="true">📌</div>
        <h2>Bảng ngày {dateMode === 'day' ? selectedDate : ''} đang trống</h2>
        <p>Bấm <strong>+ Dán note mới</strong> để dán mục tiêu lên bảng, rồi kéo thả đặt vào bất kỳ vị trí nào bạn thích!</p>
        <button type="button" class="wn-btn wn-btn-primary" onclick={openCreateModal}>
          + Dán note đầu tiên
        </button>
      </div>
    {:else}
      <div class="pinboard-sizer" style="--zoom: {zoom};">
        <section
          bind:this={boardEl}
          class="pinboard-canvas"
          aria-label="Bảng dán giấy note mục tiêu"
          data-testid="goals-pinboard"
        >
          {#each visibleGoals as goal (goal.id)}
        {@const coords = getNoteCoords(goal)}
        {@const prog = calcGoalProgress(goal)}
        {@const isDragging = dragging?.id === goal.id}
        <article
          class="pinned-note note-{goal.color}"
          class:is-dragging={isDragging}
          style="left: {coords.posX}%; top: {coords.posY}%; z-index: {coords.zIndex}; --rot: {coords.rotation}deg;"
          onpointerdown={(e) => startDrag(goal, e)}
          onpointermove={moveDrag}
          onpointerup={(e) => endDrag(goal, e)}
          onpointercancel={(e) => endDrag(goal, e)}
          data-testid="goal-card"
        >
          <!-- Tactile Washi Tape / Pin Drag Handle -->
          <div class="note-tape" title="Giữ và kéo để di chuyển note">
            <span class="pin-dot" aria-hidden="true"></span>
            <span class="drag-hint">⠿ kéo di chuyển</span>
          </div>

          <div class="goal-head">
            <div class="head-text">
              <h2>{goal.title}</h2>
              <div class="goal-meta font-mono">
                {#if dateMode === 'all' && goal.date}
                  <span>📅 {goal.date}</span>
                {/if}
                {#if goal.deadline}
                  <span>⏰ Hạn: {goal.deadline}</span>
                {/if}
              </div>
            </div>
            <button
              type="button"
              class="note-close-btn"
              title="Gỡ note này"
              onclick={() => handleDeleteGoal(goal)}
            >
              ✕
            </button>
          </div>

          {#if goal.description}
            <p class="goal-desc">{goal.description}</p>
          {/if}

          <div class="progress-wrap">
            <div class="progress-head">
              <span>Tiến độ</span>
              <span class="font-mono" data-testid="goal-progress">
                {prog.done}/{prog.total} ({prog.percent}%)
              </span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width: {prog.percent}%"></div>
            </div>
          </div>

          {#if goal.steps.length > 0}
            <div class="steps-list">
              {#each goal.steps as step (step.id)}
                <div class="step-row" class:done={step.done}>
                  <label class="step-label">
                    <input
                      type="checkbox"
                      checked={step.done}
                      onchange={() => toggleStep(goal, step.id)}
                    />
                    <span>{step.title}</span>
                  </label>
                  <button
                    type="button"
                    class="step-del"
                    title="Xóa bước"
                    onclick={() => removeStep(goal, step.id)}
                  >
                    ×
                  </button>
                </div>
              {/each}
            </div>
          {/if}

          <div class="add-step-row">
            <input
              type="text"
              class="wn-input"
              placeholder="Thêm bước..."
              value={newStepInputs[goal.id] ?? ''}
              oninput={(e) =>
                (newStepInputs = { ...newStepInputs, [goal.id]: e.currentTarget.value })}
              onkeydown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void addStep(goal);
                }
              }}
            />
            <button type="button" class="wn-btn wn-btn-sm" onclick={() => addStep(goal)}>
              +
            </button>
          </div>
        </article>
      {/each}
        </section>
      </div>
    {/if}
  </div>
</div>

<ModalDialog open={modalOpen} title="Dán note mục tiêu mới" onClose={closeModal}>
  <form onsubmit={handleCreateGoal}>
    <div class="field">
      <label class="wn-label" for="goalTitle">Tên mục tiêu</label>
      <input
        id="goalTitle"
        type="text"
        class="wn-input"
        placeholder="Ví dụ: Hoàn thành slide bài giảng JSA18"
        bind:value={formTitle}
        required
      />
    </div>

    <div class="field-row">
      <div class="field">
        <label class="wn-label" for="goalDate">Ngày dán lên bảng</label>
        <input id="goalDate" type="date" class="wn-input" bind:value={formDate} required />
      </div>
      <div class="field">
        <label class="wn-label" for="goalColor">Màu giấy note</label>
        <select id="goalColor" class="wn-select" bind:value={formColor}>
          {#each colors as c}
            <option value={c.key}>{c.label}</option>
          {/each}
        </select>
      </div>
    </div>

    <div class="field-row">
      <div class="field">
        <label class="wn-label" for="goalDeadline">Hạn hoàn thành (tùy chọn)</label>
        <input id="goalDeadline" type="date" class="wn-input" bind:value={formDeadline} />
      </div>
      <div class="field">
        <label class="wn-label" for="goalDesc">Ghi chú ngắn</label>
        <input
          id="goalDesc"
          type="text"
          class="wn-input"
          placeholder="Tiêu chí hoàn thành..."
          bind:value={formDescription}
        />
      </div>
    </div>

    <div class="field">
      <label class="wn-label" for="goalSteps">Các bước thực hiện (mỗi dòng 1 bước)</label>
      <textarea
        id="goalSteps"
        rows="3"
        class="wn-textarea"
        placeholder="Bước 1: Lên dàn ý&#10;Bước 2: Soạn ví dụ mẫu&#10;Bước 3: Chạy thử"
        bind:value={formStepsText}
      ></textarea>
    </div>

    {#if formError}
      <div class="form-error">{formError}</div>
    {/if}

    <div class="form-actions">
      <button type="submit" class="wn-btn wn-btn-primary" data-testid="btn-save-goal">
        📌 Dán lên bảng
      </button>
      <button type="button" class="wn-btn wn-btn-ghost" onclick={closeModal}>Hủy</button>
    </div>
  </form>
</ModalDialog>

<style>
  .board-page {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .section-bar {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.85rem;
    flex-wrap: wrap;
  }

  .section-bar h1 {
    font-size: 2.1rem;
  }

  .sub {
    margin: 0.2rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.9rem;
  }

  .board-controls, .date-nav, .board-actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .date-input {
    width: auto;
    padding: 0.34rem 0.6rem;
  }

  .zoom-controls {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  .zoom-label {
    min-width: 56px;
    text-align: center;
  }

  /* Tactile Corkboard / Pinboard Viewport with Proportional Zoom */
  .pinboard-viewport {
    position: relative;
    width: 100%;
    min-height: 620px;
    height: clamp(620px, 74vh, 840px);
    background-color: #F6F1E7;
    background-image:
      radial-gradient(rgba(120, 95, 65, 0.22) 1.2px, transparent 1.2px),
      linear-gradient(180deg, rgba(255, 255, 255, 0.35), rgba(214, 198, 174, 0.18));
    background-size: 22px 22px, 100% 100%;
    border: 2px solid var(--ink);
    border-radius: var(--radius-sketch);
    box-shadow: inset 0 0 0 6px #E6DAC7, 4px 4px 0px #18181B;
    overflow: auto;
    user-select: none;
  }

  .pinboard-sizer {
    --base-w: 1220px;
    --base-h: 700px;
    position: relative;
    width: calc(var(--base-w) * var(--zoom, 1));
    height: calc(var(--base-h) * var(--zoom, 1));
    min-width: 100%;
    min-height: 100%;
  }

  .pinboard-canvas {
    position: absolute;
    left: 0;
    top: 0;
    width: var(--base-w);
    height: var(--base-h);
    transform: scale(var(--zoom, 1));
    transform-origin: 0 0;
  }

  .board-empty {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 2rem;
    gap: 0.65rem;
    color: var(--ink-secondary);
  }

  .empty-pin {
    font-size: 2.4rem;
  }

  .board-empty h2 {
    font-size: 1.7rem;
  }

  .board-empty p {
    margin: 0 0 0.5rem;
    max-width: 420px;
    font-size: 0.94rem;
  }

  /* Individual Draggable Sticky Note */
  .pinned-note {
    position: absolute;
    width: 268px;
    max-width: calc(100% - 20px);
    padding: 0.65rem 0.95rem 0.9rem;
    border: 1.5px solid var(--ink);
    border-radius: 4px 12px 6px 10px / 10px 4px 12px 6px;
    box-shadow: 3px 5px 0px rgba(24, 24, 27, 0.85), 0 8px 18px rgba(24, 24, 27, 0.12);
    transform: rotate(var(--rot, 0deg));
    cursor: grab;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    touch-action: none;
    transition: box-shadow 140ms ease, transform 140ms ease;
  }

  .pinned-note:hover {
    box-shadow: 5px 7px 0px #18181B, 0 12px 24px rgba(24, 24, 27, 0.16);
  }

  .pinned-note.is-dragging {
    cursor: grabbing;
    transform: rotate(0deg) scale(1.03);
    box-shadow: 8px 12px 0px rgba(24, 24, 27, 0.9), 0 18px 34px rgba(24, 24, 27, 0.24);
    transition: none;
  }

  .note-tape {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    margin: -0.65rem -0.95rem 0.1rem;
    padding: 0.3rem 0.6rem;
    background: rgba(255, 255, 255, 0.45);
    border-bottom: 1px dashed rgba(24, 24, 27, 0.2);
    font-size: 0.7rem;
    color: rgba(24, 24, 27, 0.55);
  }

  .pin-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #DC2626;
    border: 1.5px solid var(--ink);
    box-shadow: 1px 1px 0px var(--ink);
  }

  .drag-hint {
    letter-spacing: 0.02em;
    font-weight: 600;
  }

  .goal-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.4rem;
  }

  .head-text {
    min-width: 0;
    flex: 1;
  }

  .goal-head h2 {
    font-size: 1.38rem;
    line-height: 1.2;
    word-break: break-word;
  }

  .goal-meta {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
    font-size: 0.72rem;
    color: var(--ink-secondary);
    margin-top: 0.2rem;
  }

  .note-close-btn {
    border: 1px solid rgba(24, 24, 27, 0.25);
    background: rgba(255, 255, 255, 0.65);
    color: var(--ink-secondary);
    border-radius: 6px;
    width: 24px;
    height: 24px;
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
    font-size: 0.78rem;
  }

  .note-close-btn:hover {
    background: var(--danger-bg);
    color: var(--danger-ink);
    border-color: var(--danger-ink);
  }

  .goal-desc {
    margin: 0;
    font-size: 0.84rem;
    color: var(--ink-secondary);
    word-break: break-word;
  }

  .progress-head {
    display: flex;
    justify-content: space-between;
    font-size: 0.76rem;
    font-weight: 600;
    margin-bottom: 0.2rem;
  }

  .bar-track {
    height: 8px;
    background: rgba(255, 255, 255, 0.78);
    border: 1.5px solid var(--ink);
    border-radius: 99px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--accent);
    transition: width 180ms ease;
  }

  .steps-list {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    max-height: 150px;
    overflow-y: auto;
  }

  .step-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
    background: rgba(255, 255, 255, 0.72);
    border: 1px solid rgba(24, 24, 27, 0.18);
    border-radius: 6px;
    padding: 0.3rem 0.5rem;
  }

  .step-row.done span {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .step-label {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.82rem;
    cursor: pointer;
    flex: 1;
    min-width: 0;
    word-break: break-word;
  }

  .step-del {
    background: none;
    border: none;
    color: var(--ink-faint);
    font-size: 1rem;
    cursor: pointer;
    padding: 0 0.2rem;
  }

  .step-del:hover {
    color: var(--danger-ink);
  }

  .add-step-row {
    display: flex;
    gap: 0.35rem;
    margin-top: 0.15rem;
  }

  .add-step-row .wn-input {
    padding: 0.3rem 0.5rem;
    font-size: 0.82rem;
    background: rgba(255, 255, 255, 0.85);
  }

  /* Modal form styles */
  .field {
    margin-bottom: 0.75rem;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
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

  @media (max-width: 640px) {
    .pinboard-viewport {
      min-height: 520px;
      height: 70vh;
    }

    .pinned-note {
      width: 230px;
    }

    .field-row {
      grid-template-columns: 1fr;
    }
  }
</style>
