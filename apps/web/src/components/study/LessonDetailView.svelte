<script lang="ts">
  import type { StudyLesson, StudyTrack } from '../../lib/study-roadmap';
  import { renderInlineCode } from '../../lib/inline-code';
  import WebAnatomy3D from './WebAnatomy3D.svelte';
  import LayoutPatternsLab from './LayoutPatternsLab.svelte';
  import BaDiagramStudio from './BaDiagramStudio.svelte';

  let {
    track,
    lesson,
    isCompleted = false,
    noteText = '',
    hasNext = false,
    onToggleComplete,
    onSaveNote,
    onBackToReel,
    onBackToTree,
    onNextLesson
  }: {
    track: StudyTrack;
    lesson: StudyLesson;
    isCompleted: boolean;
    noteText: string;
    hasNext: boolean;
    onToggleComplete: () => void;
    onSaveNote: (val: string) => void;
    onBackToReel: () => void;
    onBackToTree: () => void;
    onNextLesson: () => void;
  } = $props();

  let draftNote = $state('');
  let pickedQuiz = $state<number | undefined>(undefined);

  $effect(() => {
    draftNote = noteText;
    pickedQuiz = undefined;
  });
</script>

<div class="lesson-detail" data-testid="lesson-detail-view">
  <div class="detail-topbar">
    <div class="nav-left">
      <button type="button" class="wn-btn wn-btn-sm" onclick={onBackToReel} data-testid="btn-back-to-reel">
        ← Về cuộn băng
      </button>
      <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={onBackToTree}>
        Cây Kỹ Năng
      </button>
    </div>

    <div class="nav-right">
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={isCompleted}
        onclick={onToggleComplete}
        data-testid="btn-toggle-lesson-done"
      >
        {isCompleted ? '✓ Đã hiểu bài này' : 'Đánh dấu đã hiểu'}
      </button>
      {#if hasNext}
        <button type="button" class="wn-btn wn-btn-sm wn-btn-primary" onclick={onNextLesson}>
          Bài tiếp theo →
        </button>
      {/if}
    </div>
  </div>

  <!-- Lesson Header Card -->
  <section class="wn-card hero-card">
    <div class="hero-content">
      <div class="badges-row">
        <span class="wn-badge font-mono" style="background: {track.color}; color: #fff;">
          Bài {lesson.code}
        </span>
        <span class="wn-badge">{track.title}</span>
      </div>
      <h1>{lesson.title}</h1>
      <p class="hero-sub">{@html renderInlineCode(lesson.shortDesc)}</p>

      <div class="persp-grid">
        <div class="persp-box note-yellow">
          <strong>Góc nhìn BA (Nghiệp vụ & Thiết kế)</strong>
          <p>{@html renderInlineCode(lesson.baView)}</p>
        </div>
        <div class="persp-box note-sky">
          <strong>Góc nhìn Dev (Kỹ thuật & Code)</strong>
          <p>{@html renderInlineCode(lesson.devView)}</p>
        </div>
        <div class="persp-box note-mint">
          <strong>Ví dụ thật ngay trong WhatNote</strong>
          <p>{@html renderInlineCode(lesson.whatnoteExample)}</p>
        </div>
      </div>
    </div>

    {#if lesson.illustration}
      <figure class="hero-figure">
        <img
          src={lesson.illustration}
          alt="Minh họa {lesson.title}"
          loading="lazy"
        />
      </figure>
    {/if}
  </section>

  <!-- Interactive Lab / 3D / Diagram Module for this Lesson -->
  {#if lesson.interactiveKind === 'web-anatomy-3d'}
    <WebAnatomy3D />
  {:else if lesson.interactiveKind === 'lab-box-flex'}
    <LayoutPatternsLab initialTab="box-model" />
  {:else if lesson.interactiveKind === 'lab-grid-scan'}
    <LayoutPatternsLab initialTab="grid-patterns" />
  {:else if lesson.interactiveKind === 'lab-resp-hier'}
    <LayoutPatternsLab initialTab="responsive" />
  {:else if lesson.interactiveKind === 'ba-userflow'}
    <BaDiagramStudio initialMode="userflow" />
  {:else if lesson.interactiveKind === 'ba-erd'}
    <BaDiagramStudio initialMode="erd" />
  {:else if lesson.interactiveKind === 'be-oauth' || lesson.interactiveKind === 'net-http'}
    <BaDiagramStudio initialMode="oauth" />
  {/if}

  <!-- Bottom Grid: Key Takeaways + Mini Quiz + Personal Feynman Note -->
  <div class="bottom-grid">
    <div class="left-stack">
      <section class="wn-card">
        <h2>Điểm cốt lõi cần nhớ</h2>
        <ul class="takeaway-list">
          {#each lesson.keyTakeaways as pt}
            <li>{@html renderInlineCode(pt)}</li>
          {/each}
        </ul>
      </section>

      <section class="wn-card">
        <h2>Kiểm tra nhanh (1 câu chốt kiến thức)</h2>
        <p class="q-text"><strong>{@html renderInlineCode(lesson.quiz.question)}</strong></p>
        <div class="q-opts">
          {#each lesson.quiz.options as opt, idx}
            <button
              type="button"
              class="opt-btn"
              class:correct={pickedQuiz !== undefined && idx === lesson.quiz.correctIndex}
              class:wrong={pickedQuiz === idx && idx !== lesson.quiz.correctIndex}
              onclick={() => (pickedQuiz = idx)}
            >
              {@html renderInlineCode(opt)}
            </button>
          {/each}
        </div>
        {#if pickedQuiz !== undefined}
          <div class="q-explain" class:is-ok={pickedQuiz === lesson.quiz.correctIndex}>
            {pickedQuiz === lesson.quiz.correctIndex ? '✓ Chính xác! ' : '✗ Chưa đúng — '}
            {@html renderInlineCode(lesson.quiz.explanation)}
          </div>
        {/if}
      </section>
    </div>

    <aside class="wn-card note-panel">
      <h2>Ghi chú riêng cho Bài {lesson.code}</h2>
      <p class="hero-sub">Viết lại bằng lời của bạn để ghi nhớ sâu hơn.</p>
      <textarea
        rows="8"
        class="wn-textarea"
        placeholder="Ghi lại ý bạn tâm đắc hoặc câu hỏi cần tìm hiểu thêm..."
        bind:value={draftNote}
      ></textarea>
      <button
        type="button"
        class="wn-btn wn-btn-primary wn-btn-sm"
        onclick={() => onSaveNote(draftNote)}
      >
        Lưu ghi chú bài {lesson.code}
      </button>
    </aside>
  </div>
</div>

<style>
  .lesson-detail {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
  }

  .detail-topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .nav-left, .nav-right, .badges-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .hero-card {
    display: grid;
    grid-template-columns: 1.45fr minmax(240px, 340px);
    gap: 1.25rem;
    align-items: center;
  }

  .hero-card:not(:has(.hero-figure)) {
    grid-template-columns: 1fr;
  }

  @media (max-width: 900px) {
    .hero-card {
      grid-template-columns: 1fr;
    }
  }

  .hero-content h1 {
    font-size: clamp(1.75rem, 3vw, 2.3rem);
    margin: 0.45rem 0 0.35rem;
    text-wrap: balance;
  }

  .hero-sub {
    margin: 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .persp-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 0.65rem;
    margin-top: 0.9rem;
  }

  .persp-box {
    padding: 0.7rem 0.85rem;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    font-size: 0.84rem;
  }

  .persp-box strong {
    display: block;
    margin-bottom: 0.2rem;
  }

  .persp-box p {
    margin: 0;
    color: var(--ink-secondary);
    line-height: 1.4;
  }

  .hero-figure {
    margin: 0;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    overflow: hidden;
    box-shadow: var(--shadow-ink);
    background: #FAFAFA;
  }

  .hero-figure img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }

  .bottom-grid {
    display: grid;
    grid-template-columns: 1.35fr minmax(280px, 380px);
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 860px) {
    .bottom-grid {
      grid-template-columns: 1fr;
    }
  }

  .left-stack {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .lesson-detail h2 {
    font-size: 1.4rem;
    margin-bottom: 0.6rem;
  }

  .takeaway-list {
    margin: 0;
    padding-left: 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.92rem;
  }

  .q-text {
    margin: 0 0 0.65rem;
    font-size: 0.92rem;
  }

  .q-opts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.45rem;
  }

  @media (max-width: 640px) {
    .q-opts {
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
    font-size: 0.86rem;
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
    margin-top: 0.65rem;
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

  .note-panel {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
</style>
