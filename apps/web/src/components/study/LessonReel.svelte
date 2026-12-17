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

  let activeIndex = $state(0);
  let centerCardEl = $state<HTMLElement | null>(null);
  let lastWheelTime = 0;

  $effect(() => {
    // Reset to first lesson whenever switching track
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
      { y: direction * 34, opacity: 0.65, scale: 0.96 },
      { y: 0, opacity: 1, scale: 1, duration: 0.34, ease: 'power3.out', overwrite: true }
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
    if (target.closest('.reel-center-card, .reel-peek, .reel-topbar')) return;
    onBackToTree();
  }
</script>

<!-- Vertical Filmstrip / Reel Overlay positioned on Left/Center while Zoomed 3D Branch sits on the Right -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="reel-overlay" onwheel={handleReelWheel} onclick={handleOverlayClick} data-testid="lesson-reel">
  <div class="reel-topbar">
    <button type="button" class="wn-btn wn-btn-sm" onclick={onBackToTree} data-testid="btn-back-to-tree">
      ← Quay lại Cây Kỹ Năng
    </button>
    <span class="wn-badge font-mono" style="background: {track.color}; color: #fff;">
      {track.title}
    </span>
    <span class="wn-badge note-yellow font-mono">
      Bài {activeIndex + 1}/{track.lessons.length} · Lăn chuột ↑↓
    </span>
  </div>

  <div class="reel-stage">
    <!-- Top Peeking Card (Previous Lesson) -->
    <div class="reel-slot slot-edge">
      {#if prevLesson}
        <button type="button" class="reel-peek" onclick={() => step(-1)}>
          <span class="font-mono peek-code">▲ Bài {prevLesson.code}</span>
          <strong>{prevLesson.title}</strong>
        </button>
      {:else}
        <div class="reel-end-hint">Đầu nhánh {track.index}</div>
      {/if}
    </div>

    <!-- Center Focal Card (Active Lesson) -->
    <article
      bind:this={centerCardEl}
      class="reel-center-card"
      style="--track-color: {track.color};"
      data-testid="reel-active-lesson"
    >
      <div class="center-head">
        <span class="wn-badge font-mono" style="background: {track.color}; color: #fff;">
          Bài {activeLesson.code}
        </span>
        {#if completedLessons[activeLesson.id]}
          <span class="wn-badge wn-badge-local">✓ Đã hoàn thành</span>
        {:else}
          <span class="wn-badge wn-badge-soon">Chưa hoàn thành</span>
        {/if}
      </div>

      <h2>{activeLesson.title}</h2>
      <p class="center-desc">{activeLesson.shortDesc}</p>

      <div class="dual-perspectives">
        <div class="persp-box note-yellow">
          <strong>Góc nhìn BA</strong>
          <p>{activeLesson.baView}</p>
        </div>
        <div class="persp-box note-sky">
          <strong>Góc nhìn Dev</strong>
          <p>{activeLesson.devView}</p>
        </div>
      </div>

      <div class="center-actions">
        <button
          type="button"
          class="wn-btn wn-btn-primary"
          onclick={() => onOpenLesson(activeLesson)}
          data-testid="btn-open-lesson-detail"
        >
          Vào học & Tương tác →
        </button>
        <div class="step-arrows">
          <button type="button" class="wn-btn wn-btn-sm" onclick={() => step(-1)} disabled={!prevLesson} aria-label="Bài trước">
            ↑
          </button>
          <button type="button" class="wn-btn wn-btn-sm" onclick={() => step(1)} disabled={!nextLesson} aria-label="Bài sau">
            ↓
          </button>
        </div>
      </div>
    </article>

    <!-- Bottom Peeking Card (Next Lesson) -->
    <div class="reel-slot slot-edge">
      {#if nextLesson}
        <button type="button" class="reel-peek" onclick={() => step(1)}>
          <span class="font-mono peek-code">▼ Bài {nextLesson.code}</span>
          <strong>{nextLesson.title}</strong>
        </button>
      {:else}
        <div class="reel-end-hint">Hết nhánh {track.index}</div>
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
    background: linear-gradient(90deg, rgba(250, 250, 250, 0.94) 0%, rgba(250, 250, 250, 0.88) 58%, rgba(250, 250, 250, 0.08) 100%);
    pointer-events: auto;
  }

  .reel-topbar {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    flex-wrap: wrap;
    margin-bottom: 0.75rem;
  }

  .reel-stage {
    flex: 1;
    width: min(640px, 68%);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.65rem;
    min-height: 0;
  }

  .reel-slot {
    display: flex;
    justify-content: center;
  }

  .reel-peek {
    width: 86%;
    padding: 0.55rem 0.95rem;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    background: rgba(255, 255, 255, 0.78);
    opacity: 0.68;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    text-align: left;
    transition: opacity 150ms ease, transform 150ms ease;
  }

  .reel-peek:hover {
    opacity: 1;
    transform: scale(1.02);
  }

  .peek-code {
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--ink-secondary);
    flex-shrink: 0;
  }

  .reel-peek strong {
    font-size: 0.88rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .reel-end-hint {
    font-size: 0.78rem;
    color: var(--ink-faint);
    font-style: italic;
    padding: 0.25rem;
  }

  .reel-center-card {
    background: #FFFFFF;
    border: 2px solid var(--ink);
    border-radius: var(--radius-sketch);
    box-shadow: 5px 5px 0px #18181B;
    padding: 1.25rem 1.35rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .center-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .reel-center-card h2 {
    font-size: 1.65rem;
    margin: 0;
  }

  .center-desc {
    margin: 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .dual-perspectives {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
  }

  .persp-box {
    padding: 0.65rem 0.8rem;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    font-size: 0.82rem;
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

  .center-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.2rem;
  }

  .step-arrows {
    display: flex;
    gap: 0.35rem;
  }

  @media (max-width: 820px) {
    .reel-overlay {
      background: rgba(250, 250, 250, 0.96);
    }
    .reel-stage {
      width: 100%;
    }
    .dual-perspectives {
      grid-template-columns: 1fr;
    }
  }
</style>
