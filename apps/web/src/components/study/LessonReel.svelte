<script lang="ts">
  import gsap from 'gsap';
  import type { StudyLesson, StudyTrack } from '../../lib/study-roadmap';
  import { renderInlineCode } from '../../lib/inline-code';

  let {
    track,
    completedLessons = {},
    onOpenLesson,
    onBackToTree
  }: {
    track: StudyTrack;
    completedLessons: Record<string, boolean>;
    onOpenLesson: (lesson: StudyLesson) => void;
    onBackToTree: () => void;
  } = $props();

  const noteColors = ['note-yellow', 'note-sky', 'note-mint', 'note-lavender', 'note-peach', 'note-rose'];
  const trackNoteClass = $derived(noteColors[(track.index - 1) % noteColors.length]);

  let activeIndex = $state(0);
  let centerCardEl = $state<HTMLElement | null>(null);
  let lastWheelTime = 0;

  $effect(() => {
    const _id = track.id;
    activeIndex = 0;
  });

  const activeLesson = $derived(track.lessons[activeIndex] ?? track.lessons[0]);
  const prevLesson = $derived(activeIndex > 0 ? track.lessons[activeIndex - 1] : null);
  const nextLesson = $derived(
    activeIndex < track.lessons.length - 1 ? track.lessons[activeIndex + 1] : null
  );

  function animateReelStep(direction: 1 | -1) {
    if (!centerCardEl) return;
    gsap.fromTo(
      centerCardEl,
      { y: direction * 28, opacity: 0.65, scale: 0.96 },
      { y: 0, opacity: 1, scale: 1, duration: 0.3, ease: 'power3.out', overwrite: true }
    );
  }

  function step(delta: 1 | -1) {
    const next = activeIndex + delta;
    if (next < 0 || next >= track.lessons.length) return;
    activeIndex = next;
    queueMicrotask(() => animateReelStep(delta));
  }

  function handleReelWheel(e: WheelEvent) {
    e.preventDefault();
    const now = Date.now();
    if (now - lastWheelTime < 220) return;
    if (Math.abs(e.deltaY) < 8) return;
    lastWheelTime = now;
    step(e.deltaY > 0 ? 1 : -1);
  }

  $effect(() => {
    if (typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBackToTree();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        step(1);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function handleOverlayClick(e: MouseEvent) {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('.reel-note-center, .reel-note-peek, .reel-topbar')) return;
    onBackToTree();
  }
</script>

<!-- Minimalist Sticky-Note Reel Overlay (click outside any note to close) -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="reel-overlay" onwheel={handleReelWheel} onclick={handleOverlayClick} data-testid="lesson-reel">
  <div class="reel-topbar">
    <button type="button" class="wn-btn wn-btn-sm" onclick={onBackToTree} data-testid="btn-back-to-tree">
      ← Cây Kỹ Năng
    </button>
    <span class="topbar-meta font-mono">
      {track.title} · {activeIndex + 1}/{track.lessons.length}
    </span>
  </div>

  <div class="reel-stage">
    <!-- Top Peeking Sticky Note -->
    <div class="reel-slot">
      {#if prevLesson}
        <button
          type="button"
          class="reel-note-peek {trackNoteClass}"
          onclick={() => step(-1)}
          title="Chuyển lên bài trước: {prevLesson.title}"
          aria-label="Chuyển lên bài trước: Bài {prevLesson.code} {prevLesson.title}"
        >
          <span class="peek-arrow" aria-hidden="true">▲</span>
          <span class="peek-code font-mono">Bài {prevLesson.code}</span>
          <span class="peek-title">{prevLesson.title}</span>
        </button>
      {:else}
        <div class="reel-spacer"></div>
      {/if}
    </div>

    <!-- Center Minimalist Sticky Note -->
    <article
      bind:this={centerCardEl}
      class="reel-note-center {trackNoteClass}"
      data-testid="reel-active-lesson"
    >
      <span class="note-pin" style="background: {track.color};" aria-hidden="true"></span>

      <div class="note-meta-row">
        <span class="note-code font-mono">Bài {activeLesson.code}</span>
        {#if completedLessons[activeLesson.id]}
          <span class="note-status-badge status-done">✓ Đã học</span>
        {:else}
          <span class="note-status-badge status-todo">Chưa học</span>
        {/if}
      </div>

      <h2>{activeLesson.title}</h2>
      <p class="note-summary">{@html renderInlineCode(activeLesson.shortDesc)}</p>

      <ul class="note-points">
        <li><strong>BA:</strong> {@html renderInlineCode(activeLesson.baView)}</li>
        <li><strong>Dev:</strong> {@html renderInlineCode(activeLesson.devView)}</li>
      </ul>

      <div class="note-footer">
        <button
          type="button"
          class="wn-btn wn-btn-primary wn-btn-sm footer-btn"
          onclick={() => onOpenLesson(activeLesson)}
          data-testid="btn-open-lesson-detail"
        >
          Mở bài học →
        </button>

        <div class="note-nav-btns">
          <button
            type="button"
            class="wn-btn wn-btn-sm footer-btn"
            onclick={() => step(-1)}
            disabled={!prevLesson}
            title={prevLesson ? `Chuyển về bài trước: ${prevLesson.title}` : 'Đang ở bài đầu tiên của chặng'}
            aria-label="Chuyển về bài trước"
          >
            ↑ Bài trước
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm footer-btn"
            onclick={() => step(1)}
            disabled={!nextLesson}
            title={nextLesson ? `Chuyển sang bài sau: ${nextLesson.title}` : 'Đang ở bài cuối của chặng'}
            aria-label="Chuyển sang bài sau"
          >
            ↓ Bài sau
          </button>
        </div>
      </div>
    </article>

    <!-- Bottom Peeking Sticky Note -->
    <div class="reel-slot">
      {#if nextLesson}
        <button
          type="button"
          class="reel-note-peek {trackNoteClass}"
          onclick={() => step(1)}
          title="Chuyển xuống bài sau: {nextLesson.title}"
          aria-label="Chuyển xuống bài sau: Bài {nextLesson.code} {nextLesson.title}"
        >
          <span class="peek-arrow" aria-hidden="true">▼</span>
          <span class="peek-code font-mono">Bài {nextLesson.code}</span>
          <span class="peek-title">{nextLesson.title}</span>
        </button>
      {:else}
        <div class="reel-spacer"></div>
      {/if}
    </div>
  </div>
</div>

<style>
  .reel-overlay {
    position: absolute;
    inset: 0;
    z-index: 15;
    padding: 1rem 1.25rem;
    display: flex;
    flex-direction: column;
    background: linear-gradient(90deg, rgba(250, 250, 250, 0.92) 0%, rgba(250, 250, 250, 0.84) 55%, rgba(250, 250, 250, 0.06) 100%);
    pointer-events: auto;
  }

  .reel-topbar {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    flex-wrap: wrap;
    margin-bottom: 0.5rem;
  }

  .topbar-meta {
    font-size: 0.8rem;
    color: var(--ink-secondary);
    font-weight: 600;
  }

  .reel-stage {
    flex: 1;
    width: min(500px, 62%);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.8rem;
    min-height: 0;
  }

  .reel-slot {
    display: flex;
    justify-content: center;
    min-height: 40px;
  }

  .reel-spacer {
    height: 24px;
  }

  .reel-note-peek {
    width: 88%;
    padding: 0.55rem 0.95rem;
    border: 1.5px solid var(--ink);
    border-radius: 4px 10px 6px 8px / 8px 4px 10px 6px;
    box-shadow: 2px 3px 0px #18181B;
    opacity: 0.88;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.55rem;
    text-align: left;
    transition: opacity 150ms ease, transform 150ms ease, box-shadow 150ms ease;
  }

  .reel-note-peek:hover {
    opacity: 1;
    transform: translateY(-2px);
    box-shadow: 4px 5px 0px #18181B;
  }

  .peek-arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #FFFFFF;
    border: 1.5px solid var(--ink);
    color: var(--ink);
    font-size: 0.65rem;
    font-weight: 700;
    flex-shrink: 0;
  }

  .peek-code {
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--ink);
    flex-shrink: 0;
  }

  .peek-title {
    font-family: var(--font-hand);
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .reel-note-center {
    position: relative;
    padding: 1.4rem 1.45rem 1.2rem;
    border: 1.5px solid var(--ink);
    border-radius: 5px 14px 8px 12px / 12px 5px 14px 8px;
    box-shadow: 4px 5px 0px #18181B, 0 12px 26px rgba(24, 24, 27, 0.12);
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }

  .note-pin {
    position: absolute;
    top: -8px;
    left: 50%;
    transform: translateX(-50%);
    width: 15px;
    height: 15px;
    border-radius: 50%;
    border: 1.5px solid var(--ink);
    box-shadow: 1px 1px 0px var(--ink);
  }

  .note-meta-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.78rem;
  }

  .note-code {
    font-weight: 700;
    color: var(--ink);
  }

  .note-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.16rem 0.6rem;
    border-radius: 999px;
    font-size: 0.74rem;
    font-weight: 700;
    border: 1.5px solid var(--ink);
  }

  .note-status-badge.status-todo {
    background: #FFFFFF;
    color: var(--ink);
  }

  .note-status-badge.status-done {
    background: var(--success-bg);
    color: var(--success-ink);
    border-color: var(--success-ink);
  }

  .reel-note-center h2 {
    font-size: 1.7rem;
    line-height: 1.2;
    margin: 0;
    text-wrap: balance;
  }

  .note-summary {
    margin: 0;
    font-size: 0.9rem;
    color: var(--ink-secondary);
    line-height: 1.45;
  }

  .note-points {
    margin: 0.1rem 0 0;
    padding: 0.6rem 0 0 1.1rem;
    border-top: 1px dashed rgba(24, 24, 27, 0.22);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.83rem;
    color: var(--ink);
    line-height: 1.4;
  }

  .note-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-top: 0.35rem;
  }

  .note-nav-btns {
    display: flex;
    gap: 0.35rem;
  }

  @media (max-width: 820px) {
    .reel-overlay {
      background: rgba(250, 250, 250, 0.95);
    }
    .reel-stage {
      width: 100%;
    }
    .footer-btn, .reel-note-peek {
      min-height: 44px;
    }
  }
</style>
