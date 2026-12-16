<script lang="ts">
  import {
    calcGoalProgress,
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

  const colors: Array<{ key: StickyColor; label: string }> = [
    { key: 'yellow', label: 'Vàng' },
    { key: 'mint', label: 'Xanh lá' },
    { key: 'sky', label: 'Xanh dương' },
    { key: 'lavender', label: 'Tím' },
    { key: 'peach', label: 'Cam đào' },
    { key: 'rose', label: 'Hồng' }
  ];

  let goals = $state<Goal[]>([]);
  let modalOpen = $state(false);
  let formTitle = $state('');
  let formDescription = $state('');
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

  function openCreateModal() {
    formTitle = '';
    formDescription = '';
    formDeadline = '';
    formColor = 'yellow';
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

    try {
      await createGoal({
        title: formTitle,
        description: formDescription,
        deadline: formDeadline || null,
        color: formColor,
        steps
      });
      closeModal();
      await loadGoals();
      onNotify?.('Đã tạo mục tiêu mới.');
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Không thể tạo mục tiêu.';
    }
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
    onNotify?.(`Đã xóa mục tiêu "${goal.title}".`);
  }
</script>

<div class="goals-page">
  <div class="section-bar">
    <div>
      <h1>Mục tiêu cá nhân</h1>
      <p class="sub">Đặt hạn hoàn thành, chia thành từng bước nhỏ và theo dõi tiến độ trực quan.</p>
    </div>

    <button
      type="button"
      class="wn-btn wn-btn-primary wn-btn-sm"
      onclick={openCreateModal}
      data-testid="btn-open-goal-modal"
    >
      + Tạo mục tiêu mới
    </button>
  </div>

  <section class="goals-grid" aria-label="Danh sách mục tiêu">
    {#if goals.length === 0}
      <div class="wn-card empty-box">
        Chưa có mục tiêu nào. Bấm <strong>+ Tạo mục tiêu mới</strong> để tạo giấy note mục tiêu đầu tiên!
      </div>
    {:else}
      {#each goals as goal (goal.id)}
        {@const prog = calcGoalProgress(goal)}
        <article class="wn-sticky note-{goal.color} goal-card" data-testid="goal-card">
          <div class="goal-head">
            <div>
              <h2>{goal.title}</h2>
              {#if goal.deadline}
                <div class="goal-deadline font-mono">Hạn: {goal.deadline}</div>
              {/if}
            </div>
            <button
              type="button"
              class="wn-btn wn-btn-sm wn-btn-danger"
              onclick={() => handleDeleteGoal(goal)}
            >
              Xóa
            </button>
          </div>

          {#if goal.description}
            <p class="goal-desc">{goal.description}</p>
          {/if}

          <div class="progress-wrap">
            <div class="progress-head">
              <span>Tiến độ</span>
              <span class="font-mono" data-testid="goal-progress">
                {prog.done}/{prog.total} bước ({prog.percent}%)
              </span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width: {prog.percent}%"></div>
            </div>
          </div>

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

          <div class="add-step-row">
            <input
              type="text"
              class="wn-input"
              placeholder="Thêm bước mới..."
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
              + Bước
            </button>
          </div>
        </article>
      {/each}
    {/if}
  </section>
</div>

<ModalDialog open={modalOpen} title="Tạo mục tiêu mới" onClose={closeModal}>
  <form onsubmit={handleCreateGoal}>
    <div class="field">
      <label class="wn-label" for="goalTitle">Tên mục tiêu</label>
      <input
        id="goalTitle"
        type="text"
        class="wn-input"
        placeholder="Ví dụ: Hoàn thành WhatNote v1"
        bind:value={formTitle}
        required
      />
    </div>

    <div class="field-row">
      <div class="field">
        <label class="wn-label" for="goalDeadline">Hạn hoàn thành</label>
        <input id="goalDeadline" type="date" class="wn-input" bind:value={formDeadline} />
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

    <div class="field">
      <label class="wn-label" for="goalDesc">Mô tả ngắn</label>
      <input
        id="goalDesc"
        type="text"
        class="wn-input"
        placeholder="Lý do hoặc tiêu chí hoàn thành..."
        bind:value={formDescription}
      />
    </div>

    <div class="field">
      <label class="wn-label" for="goalSteps">Các bước thực hiện (mỗi dòng 1 bước)</label>
      <textarea
        id="goalSteps"
        rows="3"
        class="wn-textarea"
        placeholder="Bước 1: Dựng khung dự án&#10;Bước 2: Hoàn thiện Chi tiêu&#10;Bước 3: Đưa lên Cloudflare Pages"
        bind:value={formStepsText}
      ></textarea>
    </div>

    {#if formError}
      <div class="form-error">{formError}</div>
    {/if}

    <div class="form-actions">
      <button type="submit" class="wn-btn wn-btn-primary" data-testid="btn-save-goal">
        + Tạo mục tiêu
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
    font-size: 0.92rem;
  }

  .field {
    margin-bottom: 0.75rem;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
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

  .goals-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.25rem;
  }

  .empty-box {
    text-align: center;
    padding: 2.25rem 1rem;
    color: var(--ink-secondary);
  }

  .goal-card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.2rem;
  }

  .goal-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .goal-head h2 {
    font-size: 1.45rem;
  }

  .goal-deadline {
    font-size: 0.78rem;
    color: var(--ink-secondary);
    margin-top: 0.2rem;
  }

  .goal-desc {
    margin: 0;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .progress-head {
    display: flex;
    justify-content: space-between;
    font-size: 0.82rem;
    font-weight: 600;
    margin-bottom: 0.25rem;
  }

  .bar-track {
    height: 10px;
    background: rgba(255, 255, 255, 0.75);
    border: 1.5px solid var(--ink);
    border-radius: 99px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--accent);
    transition: width 200ms ease;
  }

  .steps-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .step-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    background: rgba(255, 255, 255, 0.7);
    border: 1px solid rgba(24, 24, 27, 0.2);
    border-radius: var(--radius-sketch-sm);
    padding: 0.4rem 0.6rem;
  }

  .step-row.done span {
    text-decoration: line-through;
    color: var(--ink-faint);
  }

  .step-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.88rem;
    cursor: pointer;
    flex: 1;
  }

  .step-del {
    background: none;
    border: none;
    color: var(--ink-faint);
    font-size: 1.1rem;
    cursor: pointer;
    padding: 0 0.25rem;
  }

  .step-del:hover {
    color: var(--danger-ink);
  }

  .add-step-row {
    display: flex;
    gap: 0.4rem;
    margin-top: auto;
  }

  .add-step-row .wn-input {
    padding: 0.38rem 0.6rem;
    font-size: 0.85rem;
  }
</style>
