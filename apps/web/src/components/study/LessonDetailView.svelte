<script lang="ts">
  import type { StudyLesson, StudyTrack } from '../../lib/study-roadmap';
  import { renderInlineCode } from '../../lib/inline-code';
  import WebAnatomy3D from './WebAnatomy3D.svelte';
  import LayoutPatternsLab from './LayoutPatternsLab.svelte';
  import BaDiagramStudio from './BaDiagramStudio.svelte';
  import ThreeJsPlaygroundLab from './ThreeJsPlaygroundLab.svelte';
  import DeepDiveLessonSections from './DeepDiveLessonSections.svelte';
  import ModalDialog from '../ModalDialog.svelte';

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

  type PerspectiveKey = 'ba' | 'dev' | 'example';
  let activePersp = $state<PerspectiveKey>('ba');
  let noteDrawerOpen = $state(false);
  let draftNote = $state('');
  let pickedQuiz = $state<number | undefined>(undefined);

  $effect(() => {
    const _id = lesson.id;
    draftNote = noteText;
    pickedQuiz = undefined;
    activePersp = 'ba';
  });

  const hasSavedNote = $derived(Boolean(noteText.trim()));

  const perspMeta: Record<
    PerspectiveKey,
    { label: string; bgClass: string; content: string }
  > = $derived({
    ba: {
      label: 'Góc nhìn BA',
      bgClass: 'note-yellow',
      content: lesson.baView
    },
    dev: {
      label: 'Góc nhìn Dev',
      bgClass: 'note-sky',
      content: lesson.devView
    },
    example: {
      label: 'Ví dụ WhatNote',
      bgClass: 'note-mint',
      content: lesson.whatnoteExample
    }
  });
</script>

<div class="lesson-detail" data-testid="lesson-detail-view">
  <!-- Clean Top Navigation Bar with 1 Primary CTA -->
  <div class="detail-topbar">
    <div class="nav-left">
      <button type="button" class="soft-btn" onclick={onBackToReel} data-testid="btn-back-to-reel">
        ← Về cuộn băng
      </button>
      <button type="button" class="soft-btn" onclick={onBackToTree}>
        Cây Kỹ Năng
      </button>
    </div>

    <div class="nav-right">
      <button
        type="button"
        class="soft-btn"
        onclick={() => (noteDrawerOpen = true)}
        data-testid="btn-open-note-drawer"
      >
        ✎ Ghi chú
        {#if hasSavedNote}
          <span class="note-dot" aria-label="Đã có ghi chú"></span>
        {/if}
      </button>

      <button
        type="button"
        class="soft-btn"
        class:done-btn={isCompleted}
        onclick={onToggleComplete}
        data-testid="btn-toggle-lesson-done"
      >
        {isCompleted ? '✓ Đã hiểu' : 'Đánh dấu đã hiểu'}
      </button>

      {#if hasNext}
        <button type="button" class="wn-btn wn-btn-sm wn-btn-primary" onclick={onNextLesson}>
          Bài tiếp theo →
        </button>
      {/if}
    </div>
  </div>

  <!-- Hero Section: Clean Header + Tabbed Single Perspective (Zero clutter) -->
  <section class="calm-card hero-card">
    <div class="hero-content">
      <div class="badges-row">
        <span class="lesson-code-pill font-mono" style="background: {track.color};">
          Bài {lesson.code}
        </span>
        <span class="track-label">{track.title}</span>
      </div>

      <h1>{lesson.title}</h1>
      <p class="hero-sub">{@html renderInlineCode(lesson.shortDesc)}</p>

      <!-- Tabbed Perspectives: only 1 colored note open at a time -->
      <div class="persp-widget">
        <div class="persp-tabs" role="tablist" aria-label="Góc nhìn bài học">
          <button
            type="button"
            role="tab"
            aria-selected={activePersp === 'ba'}
            class="persp-tab"
            class:active={activePersp === 'ba'}
            onclick={() => (activePersp = 'ba')}
            data-testid="persp-tab-ba"
          >
            <span class="tab-dot dot-ba"></span>
            Góc nhìn BA
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePersp === 'dev'}
            class="persp-tab"
            class:active={activePersp === 'dev'}
            onclick={() => (activePersp = 'dev')}
            data-testid="persp-tab-dev"
          >
            <span class="tab-dot dot-dev"></span>
            Góc nhìn Dev
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePersp === 'example'}
            class="persp-tab"
            class:active={activePersp === 'example'}
            onclick={() => (activePersp = 'example')}
            data-testid="persp-tab-example"
          >
            <span class="tab-dot dot-ex"></span>
            Ví dụ WhatNote
          </button>
        </div>

        <div class="persp-panel {perspMeta[activePersp].bgClass}" data-testid="persp-active-panel">
          <p>{@html renderInlineCode(perspMeta[activePersp].content)}</p>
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
  {:else if lesson.interactiveKind === 'lab-threejs'}
    <ThreeJsPlaygroundLab />
  {/if}

  {#if lesson.deepDive}
    <DeepDiveLessonSections deepDive={lesson.deepDive} accentColor={track.color} />
  {/if}

  <!-- Clean Full-Width Reading Stack (Key Takeaways + Quick Quiz) -->
  <div class="reading-stack">
    <section class="calm-card">
      <h2>Điểm cốt lõi cần nhớ</h2>
      <ul class="takeaway-list">
        {#each lesson.keyTakeaways as pt}
          <li>{@html renderInlineCode(pt)}</li>
        {/each}
      </ul>
    </section>

    <section class="calm-card">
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
</div>

<!-- On-Demand Personal Note Modal/Drawer (keeps main reading screen airy) -->
<ModalDialog
  open={noteDrawerOpen}
  title="Ghi chú riêng cho Bài {lesson.code}"
  onClose={() => (noteDrawerOpen = false)}
>
  <p class="drawer-sub">Viết lại bằng lời của bạn (kỹ thuật Feynman) để nhớ lâu hơn.</p>
  <textarea
    rows="8"
    class="wn-textarea"
    placeholder="Ghi lại ý bạn tâm đắc hoặc câu hỏi cần tìm hiểu thêm..."
    bind:value={draftNote}
  ></textarea>
  <div class="drawer-actions">
    <button
      type="button"
      class="wn-btn wn-btn-primary wn-btn-sm"
      onclick={() => {
        onSaveNote(draftNote);
        noteDrawerOpen = false;
      }}
    >
      Lưu ghi chú
    </button>
    <button type="button" class="soft-btn" onclick={() => (noteDrawerOpen = false)}>
      Đóng
    </button>
  </div>
</ModalDialog>

<style>
  .lesson-detail {
    display: flex;
    flex-direction: column;
    gap: 1.55rem;
  }

  .detail-topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .nav-left, .nav-right, .badges-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  /* Soft secondary buttons: thin border, zero hard shadow so Primary CTA stands out */
  .soft-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.4rem 0.8rem;
    border-radius: var(--radius-sketch-sm);
    border: 1px solid #D4D4D8;
    background: #FFFFFF;
    color: var(--ink);
    font-size: 0.84rem;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }

  .soft-btn:hover {
    border-color: var(--ink);
    background: var(--paper-subtle);
  }

  .soft-btn.done-btn {
    background: var(--success-bg);
    border-color: var(--success-ink);
    color: var(--success-ink);
  }

  .note-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }

  /* Calm Cards: clean subtle ink border without noisy heavy shadows everywhere */
  .calm-card {
    background: var(--paper-card);
    border: 1.5px solid #D4D4D8;
    border-radius: var(--radius-sketch);
    padding: 1.45rem 1.6rem;
  }

  .hero-card {
    border-color: var(--ink);
    box-shadow: var(--shadow-ink);
    display: grid;
    grid-template-columns: 1.45fr minmax(240px, 340px);
    gap: 1.5rem;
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

  .lesson-code-pill {
    color: #FFFFFF;
    font-size: 0.76rem;
    font-weight: 700;
    padding: 0.16rem 0.6rem;
    border-radius: 99px;
  }

  .track-label {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .hero-content h1 {
    font-size: clamp(1.85rem, 3.2vw, 2.4rem);
    margin: 0.55rem 0 0.4rem;
    text-wrap: balance;
  }

  .hero-sub {
    margin: 0;
    color: var(--ink-secondary);
    font-size: 0.95rem;
    line-height: 1.65;
  }

  /* Single Tabbed Perspective Widget */
  .persp-widget {
    margin-top: 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .persp-tabs {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .persp-tab {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.36rem 0.8rem;
    border-radius: 99px;
    border: 1px solid #D4D4D8;
    background: #FFFFFF;
    color: var(--ink-secondary);
    font-size: 0.84rem;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
  }

  .persp-tab:hover {
    border-color: var(--ink);
    color: var(--ink);
  }

  .persp-tab.active {
    border-color: var(--ink);
    background: var(--ink);
    color: #FFFFFF;
  }

  .tab-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    border: 1px solid rgba(24, 24, 27, 0.35);
  }

  .dot-ba { background: #FDE047; }
  .dot-dev { background: #7DD3FC; }
  .dot-ex { background: #86EFAC; }

  .persp-panel {
    padding: 1rem 1.2rem;
    border: 1px solid rgba(24, 24, 27, 0.22);
    border-radius: var(--radius-sketch-sm);
  }

  .persp-panel p {
    margin: 0;
    font-size: 0.94rem;
    color: var(--ink);
    line-height: 1.65;
  }

  .hero-figure {
    margin: 0;
    border: 1px solid #D4D4D8;
    border-radius: var(--radius-sketch-sm);
    overflow: hidden;
    background: #FAFAFA;
  }

  .hero-figure img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }

  .reading-stack {
    display: grid;
    grid-template-columns: 1fr 1.15fr;
    gap: 1.35rem;
    align-items: start;
  }

  @media (max-width: 860px) {
    .reading-stack {
      grid-template-columns: 1fr;
    }
  }

  .lesson-detail h2 {
    font-size: 1.45rem;
    margin-bottom: 0.75rem;
  }

  .takeaway-list {
    margin: 0;
    padding-left: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    font-size: 0.94rem;
    line-height: 1.6;
  }

  .q-text {
    margin: 0 0 0.85rem;
    font-size: 0.95rem;
    line-height: 1.55;
  }

  .q-opts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.55rem;
  }

  @media (max-width: 640px) {
    .q-opts {
      grid-template-columns: 1fr;
    }
  }

  .opt-btn {
    text-align: left;
    padding: 0.65rem 0.85rem;
    border: 1px solid #D4D4D8;
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    cursor: pointer;
    font-size: 0.88rem;
    line-height: 1.45;
    transition: border-color 140ms ease, background 140ms ease;
  }

  .opt-btn:hover {
    border-color: var(--ink);
    background: #FFFFFF;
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
    margin-top: 0.8rem;
    font-size: 0.88rem;
    line-height: 1.55;
    padding: 0.65rem 0.85rem;
    border-radius: 8px;
    background: var(--warning-bg);
    color: var(--warning-ink);
  }

  .q-explain.is-ok {
    background: var(--success-bg);
    color: var(--success-ink);
  }

  .drawer-sub {
    margin: 0 0 0.75rem;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .drawer-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 0.85rem;
  }
</style>
