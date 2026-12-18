<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    open = false,
    title = '',
    onClose,
    children
  }: {
    open: boolean;
    title: string;
    onClose: () => void;
    children: Snippet;
  } = $props();

  let pointerDownOnBackdrop = false;

  $effect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="wn-modal-backdrop"
    onpointerdown={(e) => {
      pointerDownOnBackdrop = e.target === e.currentTarget;
    }}
    onclick={(e) => {
      if (pointerDownOnBackdrop && e.target === e.currentTarget) {
        onClose();
      }
      pointerDownOnBackdrop = false;
    }}
  >
    <div class="wn-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div class="wn-modal-head">
        <h2>{title}</h2>
        <button
          type="button"
          class="wn-btn wn-btn-sm wn-btn-ghost close-btn"
          onclick={onClose}
          aria-label="Đóng hộp thoại"
        >
          ✕
        </button>
      </div>
      <div class="wn-modal-body">
        {@render children()}
      </div>
    </div>
  </div>
{/if}

<style>
  .wn-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 80;
    background: rgba(24, 24, 27, 0.48);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }

  .wn-modal {
    width: 100%;
    max-width: 500px;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    background: var(--paper-card);
    border: 2px solid var(--ink);
    border-radius: var(--radius-sketch);
    box-shadow: 6px 6px 0px #18181B;
    overflow: hidden;
  }

  .wn-modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.95rem 1.2rem;
    border-bottom: 1.5px solid var(--ink);
    background: var(--note-yellow);
  }

  .wn-modal-head h2 {
    font-size: 1.5rem;
    margin: 0;
  }

  .close-btn {
    padding: 0.25rem 0.55rem;
    font-size: 1rem;
  }

  .wn-modal-body {
    padding: 1.15rem 1.2rem 1.25rem;
    overflow-y: auto;
  }
</style>
