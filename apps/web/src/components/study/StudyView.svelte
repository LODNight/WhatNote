<script lang="ts">
  import WebAnatomy3D from './WebAnatomy3D.svelte';
  import LayoutPatternsLab from './LayoutPatternsLab.svelte';
  import { LAYOUT_QUIZ } from '../../lib/study-data';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  type StudySection = 'anatomy' | 'layouts' | 'quiz';
  let activeSection = $state<StudySection>('anatomy');

  const PROGRESS_KEY = 'whatnote_study_web_layout_v1';

  interface StudyProgressState {
    completed: Record<StudySection, boolean>;
    notes: string;
  }

  const initialProgress = ((): StudyProgressState => {
    if (typeof window === 'undefined') {
      return { completed: { anatomy: false, layouts: false, quiz: false }, notes: '' };
    }
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) return JSON.parse(raw) as StudyProgressState;
    } catch {
      // ignore
    }
    return { completed: { anatomy: false, layouts: false, quiz: false }, notes: '' };
  })();

  let completed = $state<Record<StudySection, boolean>>(initialProgress.completed);
  let studyNotes = $state<string>(initialProgress.notes);
  let quizAnswers = $state<Record<string, number>>({});

  const completedCount = $derived(
    Object.values(completed).filter(Boolean).length
  );
  const progressPercent = $derived(Math.round((completedCount / 3) * 100));

  function persistProgress() {
    if (typeof window === 'undefined') return;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ completed, notes: studyNotes }));
  }

  function toggleComplete(sec: StudySection) {
    completed = { ...completed, [sec]: !completed[sec] };
    persistProgress();
    onNotify?.(completed[sec] ? 'Đã đánh dấu hoàn thành phần này!' : 'Đã bỏ đánh dấu hoàn thành.');
  }

  function saveNotes() {
    persistProgress();
    onNotify?.('Đã lưu ghi chú học tập.');
  }

  function pickAnswer(qId: string, idx: number) {
    quizAnswers = { ...quizAnswers, [qId]: idx };
  }

  const quizScore = $derived(
    LAYOUT_QUIZ.filter((q) => quizAnswers[q.id] === q.correctIndex).length
  );
</script>

<div class="study-page">
  <section class="study-hero">
    <div class="hero-left">
      <span class="wn-badge note-sky">Nhánh Study · Kiến thức Web</span>
      <h1>Cấu trúc thiết kế & Bố cục Trang Web</h1>
      <p class="sub">
        Trực quan hóa 3D bằng Three.js, tương tác mượt với GSAP và thực hành từng quy tắc bố cục từ cơ bản đến nâng cao.
      </p>
    </div>

    <div class="wn-sticky note-yellow progress-box">
      <div class="prog-head">
        <span>Tiến độ chuyên đề</span>
        <strong class="font-mono">{completedCount}/3 ({progressPercent}%)</strong>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: {progressPercent}%"></div>
      </div>
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={completed[activeSection]}
        onclick={() => toggleComplete(activeSection)}
      >
        {completed[activeSection] ? '✓ Đã hiểu phần này' : 'Đánh dấu đã hiểu phần này'}
      </button>
    </div>
  </section>

  <!-- Study Section Navigation -->
  <nav class="study-tabs" aria-label="Các phần bài học">
    <button
      type="button"
      class="wn-btn"
      class:wn-btn-primary={activeSection === 'anatomy'}
      onclick={() => (activeSection = 'anatomy')}
      data-testid="study-tab-anatomy"
    >
      <span>🧊 1. Giải phẫu 3D Trang Web</span>
      {#if completed.anatomy}<span class="done-tick">✓</span>{/if}
    </button>
    <button
      type="button"
      class="wn-btn"
      class:wn-btn-primary={activeSection === 'layouts'}
      onclick={() => (activeSection = 'layouts')}
      data-testid="study-tab-layouts"
    >
      <span>📐 2. Phòng Lab Bố cục (GSAP)</span>
      {#if completed.layouts}<span class="done-tick">✓</span>{/if}
    </button>
    <button
      type="button"
      class="wn-btn"
      class:wn-btn-primary={activeSection === 'quiz'}
      onclick={() => (activeSection = 'quiz')}
      data-testid="study-tab-quiz"
    >
      <span>📝 3. Trắc nghiệm & Ghi chú</span>
      {#if completed.quiz}<span class="done-tick">✓</span>{/if}
    </button>
  </nav>

  {#if activeSection === 'anatomy'}
    <WebAnatomy3D />
  {:else if activeSection === 'layouts'}
    <LayoutPatternsLab />
  {:else}
    <div class="quiz-notes-grid">
      <section class="wn-card quiz-card">
        <div class="quiz-head">
          <h2>Kiểm tra nhanh kiến thức bố cục</h2>
          <span class="wn-badge note-mint font-mono">Đúng {quizScore}/{LAYOUT_QUIZ.length}</span>
        </div>

        <div class="quiz-list">
          {#each LAYOUT_QUIZ as q, qIdx (q.id)}
            {@const picked = quizAnswers[q.id]}
            <div class="quiz-item">
              <div class="q-title"><strong>Câu {qIdx + 1}:</strong> {q.question}</div>
              <div class="q-options">
                {#each q.options as opt, oIdx}
                  <button
                    type="button"
                    class="opt-btn"
                    class:picked={picked === oIdx}
                    class:correct={picked !== undefined && oIdx === q.correctIndex}
                    class:wrong={picked === oIdx && oIdx !== q.correctIndex}
                    onclick={() => pickAnswer(q.id, oIdx)}
                  >
                    {opt}
                  </button>
                {/each}
              </div>
              {#if picked !== undefined}
                <div class="q-explain" class:is-ok={picked === q.correctIndex}>
                  {picked === q.correctIndex ? '✓ Chính xác! ' : '✗ Chưa đúng — '}
                  {q.explanation}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </section>

      <aside class="wn-card notes-card">
        <h2>Ghi chú cá nhân (Kỹ thuật Feynman)</h2>
        <p class="sub">Tự tóm tắt lại bằng lời của bạn để nhớ lâu hơn (lưu tự động trên trình duyệt).</p>
        <textarea
          rows="10"
          class="wn-textarea"
          placeholder="Ví dụ:&#10;- Flexbox dùng cho 1 chiều, Grid dùng cho 2 chiều&#10;- Z-pattern cho Landing page, F-pattern cho bài đọc..."
          bind:value={studyNotes}
        ></textarea>
        <button type="button" class="wn-btn wn-btn-primary wn-btn-sm" onclick={saveNotes}>
          Lưu ghi chú
        </button>
      </aside>
    </div>
  {/if}
</div>

<style>
  .study-page {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .study-hero {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.25rem;
    flex-wrap: wrap;
  }

  .hero-left {
    flex: 1;
    min-width: 280px;
  }

  .hero-left h1 {
    font-size: clamp(1.9rem, 3.2vw, 2.5rem);
    margin-top: 0.45rem;
  }

  .sub {
    margin: 0.3rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .progress-box {
    min-width: 260px;
    padding: 0.95rem 1.1rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .prog-head {
    display: flex;
    justify-content: space-between;
    font-size: 0.86rem;
  }

  .bar-track {
    height: 10px;
    background: #FFFFFF;
    border: 1.5px solid var(--ink);
    border-radius: 99px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--accent);
    transition: width 220ms ease;
  }

  .study-tabs {
    display: flex;
    gap: 0.55rem;
    flex-wrap: wrap;
  }

  .done-tick {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--success-bg);
    color: var(--success-ink);
    border: 1px solid var(--success-ink);
    font-size: 0.72rem;
  }

  .quiz-notes-grid {
    display: grid;
    grid-template-columns: 1.35fr minmax(280px, 380px);
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 860px) {
    .quiz-notes-grid {
      grid-template-columns: 1fr;
    }
  }

  .quiz-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .quiz-card h2, .notes-card h2 {
    font-size: 1.5rem;
    margin: 0;
  }

  .quiz-list {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .quiz-item {
    padding: 0.9rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .q-options {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.45rem;
  }

  @media (max-width: 640px) {
    .q-options {
      grid-template-columns: 1fr;
    }
  }

  .opt-btn {
    text-align: left;
    padding: 0.5rem 0.75rem;
    border: 1.5px solid var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
    background: #FFFFFF;
    cursor: pointer;
    font-size: 0.88rem;
  }

  .opt-btn:hover {
    border-color: var(--ink);
  }

  .opt-btn.correct {
    background: var(--success-bg);
    border-color: var(--success-ink);
    color: var(--success-ink);
    font-weight: 600;
  }

  .opt-btn.wrong {
    background: var(--danger-bg);
    border-color: var(--danger-ink);
    color: var(--danger-ink);
  }

  .q-explain {
    font-size: 0.85rem;
    padding: 0.5rem 0.7rem;
    border-radius: 6px;
    background: var(--warning-bg);
    color: var(--warning-ink);
  }

  .q-explain.is-ok {
    background: var(--success-bg);
    color: var(--success-ink);
  }

  .notes-card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
</style>
