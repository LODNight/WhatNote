<script lang="ts">
  import gsap from 'gsap';
  import type { StudyLesson, StudyTrack } from '../../lib/study-roadmap';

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
        <button type="button" class="reel-note-peek {trackNoteClass}" onclick={() => step(-1)}>
          <span class="peek-code font-mono">▲ {prevLesson.code}</span>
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
          <span class="note-status done">✓ Đã hiểu</span>
        {:else}
          <span class="note-status">Chưa học</span>
        {/if}
      </div>

      <h2>{activeLesson.title}</h2>
      <p class="note-summary">{activeLesson.shortDesc}</p>

      <ul class="note-points">
        <li><strong>BA:</strong> {activeLesson.baView}</li>
        <li><strong>Dev:</strong> {activeLesson.devView}</li>
      </ul>

      <div class="note-footer">
        <button
          type="button"
          class="wn-btn wn-btn-primary wn-btn-sm"
          onclick={() => onOpenLesson(activeLesson)}
          data-testid="btn-open-lesson-detail"
        >
          Mở bài học →
        </button>

        <div class="note-nav-btns">
          <button type="button" class="wn-btn wn-btn-sm" onclick={() => step(-1)} disabled={!prevLesson} aria-label="Bài trước">
            ↑
          </button>
          <button type="button" class="wn-btn wn-btn-sm" onclick={() => step(1)} disabled={!nextLesson} aria-label="Bài sau">
            ↓
          </button>
        </div>
      </div>
    </article>

    <!-- Bottom Peeking Sticky Note -->
    <div class="reel-slot">
      {#if nextLesson}
        <button type="button" class="reel-note-peek {trackNoteClass}" onclick={() => step(1)}>
          <span class="peek-code font-mono">▼ {nextLesson.code}</span>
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
    width: 82%;
    padding: 0.5rem 0.9rem;
    border: 1.5px solid var(--ink);
    border-radius: 4px 10px 6px 8px / 8px 4px 10px 6px;
    box-shadow: 2px 2px 0px #18181B;
    opacity: 0.62;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    text-align: left;
    transition: opacity 140ms ease, transform 140ms ease;
  }

  .reel-note-peek:hover {
    opacity: 0.96;
    transform: translateY(-1px);
  }

  .peek-code {
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--ink-secondary);
    flex-shrink: 0;
  }

  .peek-title {
    font-family: var(--font-hand);
    font-size: 1.12rem;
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
    color: var(--ink-secondary);
  }

  .note-status {
    font-weight: 600;
    color: var(--ink-faint);
  }

  .note-status.done {
    color: var(--success-ink);
  }

  .reel-note-center h2 {
    font-size: 1.7rem;
    line-height: 1.18;
    margin: 0;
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
    margin-top: 0.35rem;
  }

  .note-nav-btns {
    display: flex;
    gap: 0.3rem;
  }

  @media (max-width: 820px) {
    .reel-overlay {
      background: rgba(250, 250, 250, 0.95);
    }
    .reel-stage {
      width: 100%;
    }
  }
</style>
