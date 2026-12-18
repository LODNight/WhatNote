<script lang="ts">
  import type { StudyDeepDive } from '../../lib/study-roadmap';
  import { renderInlineCode } from '../../lib/inline-code';

  let {
    deepDive,
    accentColor = '#0D9488'
  }: {
    deepDive: StudyDeepDive;
    accentColor?: string;
  } = $props();

  let activeStageIdx = $state(0);
  const currentStage = $derived(deepDive.stages[activeStageIdx] ?? deepDive.stages[0]);
</script>

<section class="deep-dive-stack" data-testid="deep-dive-sections">
  <!-- 1. NotebookLM Link + 7-Topic Progress Strip -->
  <div class="wn-card nlm-strip">
    <div class="nlm-head">
      <div>
        <span class="wn-badge note-lavender">Liên kết NotebookLM & Lộ trình 7 công nghệ</span>
        <p class="nlm-note">{@html renderInlineCode(deepDive.notebookLmNote)}</p>
      </div>
      {#if deepDive.notebookLmUrl}
        <a
          href={deepDive.notebookLmUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="wn-btn wn-btn-sm wn-btn-primary"
          data-testid="btn-open-notebooklm"
        >
          Mở NotebookLM ↗
        </a>
      {/if}
    </div>

    <div class="roadmap-pills" aria-label="Tiến độ 7 công nghệ nghiên cứu">
      {#each deepDive.roadmapPreview as item, idx}
        <span class="rm-pill font-mono" class:is-ready={idx === 0} style={idx === 0 ? `border-color: ${accentColor};` : ''}>
          {idx === 0 ? '✓ ' : ''}{item}
        </span>
      {/each}
    </div>
  </div>

  <!-- 2. Progressive Learning Tabs (Basic -> Intermediate -> Advanced) -->
  {#if currentStage}
    <section class="wn-card stage-card">
      <div class="stage-header">
        <div>
          <h2>Kiến thức trọng tâm (Từ Cơ bản đến Nâng cao)</h2>
          <p class="stage-sub">Chọn từng bậc để đọc gọn mà không bị ngợp — có ví dụ đời thường đi kèm.</p>
        </div>

        <div class="stage-tabs" role="tablist" aria-label="Cấp độ kiến thức">
          {#each deepDive.stages as st, idx}
            <button
              type="button"
              role="tab"
              aria-selected={activeStageIdx === idx}
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={activeStageIdx === idx}
              onclick={() => (activeStageIdx = idx)}
              data-testid="stage-tab-{st.level}"
            >
              {st.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="wn-sticky note-yellow analogy-note">
        <strong>Ví dụ dễ hiểu ({currentStage.badge}):</strong>
        <span>{@html renderInlineCode(currentStage.analogy)}</span>
      </div>

      <p class="stage-summary">{@html renderInlineCode(currentStage.summary)}</p>

      <div class="concepts-grid">
        {#each currentStage.concepts as item}
          <article class="concept-tile">
            <div class="concept-top">
              <strong>{item.term}</strong>
              {#if item.codeHint}
                <code class="font-mono hint-pill">{item.codeHint}</code>
              {/if}
            </div>
            <p>{@html renderInlineCode(item.meaning)}</p>
          </article>
        {/each}
      </div>
    </section>
  {/if}

  <!-- 3. Applied Directly in WhatNote -->
  <section class="wn-card">
    <h2>Áp dụng thực tế ngay trong dự án WhatNote</h2>
    <div class="app-grid">
      {#each deepDive.projectApplications as app}
        <article class="app-tile">
          <span class="wn-badge note-sky font-mono">{app.file}</span>
          <h3>{app.area}</h3>
          <p>{@html renderInlineCode(app.howUsed)}</p>
        </article>
      {/each}
    </div>
  </section>

  <!-- 4. Honest Community Evaluation: Pros, Cons & Verdict -->
  <section class="wn-card">
    <h2>Đánh giá thực tế từ cộng đồng (Ưu & Nhược)</h2>
    <div class="review-grid">
      <div class="wn-sticky note-mint review-col">
        <h3>✓ Ưu điểm</h3>
        <ul>
          {#each deepDive.review.pros as pro}
            <li>{@html renderInlineCode(pro)}</li>
          {/each}
        </ul>
      </div>

      <div class="wn-sticky note-rose review-col">
        <h3>✕ Nhược điểm & Rủi ro</h3>
        <ul>
          {#each deepDive.review.cons as con}
            <li>{@html renderInlineCode(con)}</li>
          {/each}
        </ul>
      </div>
    </div>

    <div class="verdict-strip">
      <p><strong>Khi nào nên dùng:</strong> {@html renderInlineCode(deepDive.review.whenToUse)}</p>
      <p><strong>Khi nào nên tránh / cân nhắc:</strong> {@html renderInlineCode(deepDive.review.whenToAvoid)}</p>
      <p class="verdict-line">{@html renderInlineCode(deepDive.review.verdict)}</p>
    </div>
  </section>
</section>

<style>
  .deep-dive-stack {
    display: flex;
    flex-direction: column;
    gap: 1.35rem;
  }

  .nlm-strip {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .nlm-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.9rem;
    flex-wrap: wrap;
  }

  .nlm-note {
    margin: 0.45rem 0 0;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .roadmap-pills {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .rm-pill {
    font-size: 0.75rem;
    padding: 0.2rem 0.55rem;
    border-radius: 99px;
    border: 1px solid #D4D4D8;
    background: var(--paper-subtle);
    color: var(--ink-secondary);
  }

  .rm-pill.is-ready {
    background: var(--note-mint);
    color: var(--ink);
    font-weight: 700;
  }

  .stage-card {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .stage-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 0.85rem;
    flex-wrap: wrap;
  }

  .deep-dive-stack h2 {
    font-size: 1.45rem;
    margin: 0 0 0.3rem;
  }

  .stage-sub {
    margin: 0;
    font-size: 0.86rem;
    color: var(--ink-secondary);
  }

  .stage-tabs {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .analogy-note {
    padding: 0.75rem 1rem;
    font-size: 0.9rem;
    line-height: 1.55;
  }

  .stage-summary {
    margin: 0;
    font-size: 0.92rem;
    color: var(--ink);
    line-height: 1.6;
  }

  .concepts-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: 0.75rem;
  }

  .concept-tile,
  .app-tile {
    padding: 0.85rem 0.95rem;
    border: 1px solid #D4D4D8;
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .concept-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .hint-pill {
    font-size: 0.72rem;
    padding: 0.08rem 0.4rem;
    background: #FFFFFF;
    border: 1px solid #D4D4D8;
    border-radius: 5px;
    color: var(--ink-secondary);
  }

  .concept-tile p,
  .app-tile p {
    margin: 0;
    font-size: 0.86rem;
    color: var(--ink-secondary);
    line-height: 1.5;
  }

  .app-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: 0.85rem;
    margin-top: 0.6rem;
  }

  .app-tile h3 {
    font-size: 1.15rem;
    margin-top: 0.15rem;
  }

  .review-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-top: 0.6rem;
  }

  @media (max-width: 760px) {
    .review-grid {
      grid-template-columns: 1fr;
    }
  }

  .review-col {
    padding: 0.9rem 1.05rem;
  }

  .review-col h3 {
    font-size: 1.2rem;
    margin-bottom: 0.45rem;
  }

  .review-col ul {
    margin: 0;
    padding-left: 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.88rem;
    line-height: 1.5;
  }

  .verdict-strip {
    margin-top: 0.9rem;
    padding: 0.75rem 0.95rem;
    background: var(--paper-subtle);
    border: 1px solid #D4D4D8;
    border-radius: var(--radius-sketch-sm);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.87rem;
  }

  .verdict-strip p {
    margin: 0;
  }

  .verdict-line {
    color: var(--ink);
    font-weight: 600;
  }
</style>
