<script lang="ts">
  import {
    clearGcalEmbedUrl,
    getSavedGcalEmbedUrl,
    normalizeGoogleCalendarEmbedUrl,
    saveGcalEmbedUrl,
    withGcalViewMode,
    type GcalViewMode
  } from '../lib/gcal';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const initialUrl = getSavedGcalEmbedUrl();
  const initialIsMobile =
    typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

  let savedUrl = $state(initialUrl);
  let inputRaw = $state(initialUrl);
  let editing = $state(!initialUrl);
  let isMobile = $state(initialIsMobile);
  let userPickedMode = $state(false);
  let viewMode = $state<GcalViewMode>(initialIsMobile ? 'AGENDA' : 'MONTH');
  let errorMsg = $state('');

  $effect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => {
      isMobile = e.matches;
      if (!userPickedMode) {
        viewMode = e.matches ? 'AGENDA' : 'MONTH';
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  });

  function setViewMode(next: GcalViewMode) {
    userPickedMode = true;
    viewMode = next;
  }

  const iframeSrc = $derived(savedUrl ? withGcalViewMode(savedUrl, viewMode) : '');

  function handleSave(e: SubmitEvent) {
    e.preventDefault();
    errorMsg = '';
    const normalized = normalizeGoogleCalendarEmbedUrl(inputRaw);
    if (!normalized) {
      errorMsg =
        'Link chưa hợp lệ. Hãy dán mã <iframe>, link https://calendar.google.com/calendar/embed?..., hoặc email Gmail của lịch.';
      return;
    }
    savedUrl = normalized;
    inputRaw = normalized;
    saveGcalEmbedUrl(normalized);
    editing = false;
    onNotify?.('Đã liên kết Google Calendar.');
  }

  function handleDisconnect() {
    clearGcalEmbedUrl();
    savedUrl = '';
    inputRaw = '';
    editing = true;
    errorMsg = '';
    onNotify?.('Đã gỡ liên kết Google Calendar.');
  }
</script>

<section class="wn-card gcal-card">
  <div class="gcal-head">
    <div>
      <h2>Google Calendar</h2>
      <p class="sub">
        Nhúng trực tiếp lịch Google vào WhatNote (miễn phí, không cần API key).
      </p>
    </div>

    {#if savedUrl && !editing}
      <div class="gcal-toolbar">
        <div class="mode-group" role="group" aria-label="Chế độ xem lịch">
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={viewMode === 'MONTH'}
            onclick={() => setViewMode('MONTH')}
          >
            Tháng
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={viewMode === 'WEEK'}
            onclick={() => setViewMode('WEEK')}
          >
            Tuần
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={viewMode === 'AGENDA'}
            onclick={() => setViewMode('AGENDA')}
          >
            Lịch trình
          </button>
        </div>

        <a
          href="https://calendar.google.com/"
          target="_blank"
          rel="noopener noreferrer"
          class="wn-btn wn-btn-sm"
        >
          Mở Google Calendar ↗
        </a>
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => (editing = true)}>
          Đổi link
        </button>
      </div>
    {/if}
  </div>

  {#if editing || !savedUrl}
    <form class="gcal-form" onsubmit={handleSave}>
      <div class="field">
        <label class="wn-label" for="gcalInput">
          Dán mã nhúng (&lt;iframe&gt;), link Embed, hoặc địa chỉ Gmail / Calendar ID
        </label>
        <textarea
          id="gcalInput"
          rows="3"
          class="wn-textarea font-mono"
          placeholder="Ví dụ: tenban@gmail.com hoặc https://calendar.google.com/calendar/embed?src=..."
          bind:value={inputRaw}
          required
        ></textarea>
      </div>

      {#if errorMsg}
        <div class="form-error">{errorMsg}</div>
      {/if}

      <div class="form-actions">
        <button type="submit" class="wn-btn wn-btn-primary" data-testid="btn-save-gcal">
          Lưu & Hiển thị lịch
        </button>
        {#if savedUrl}
          <button type="button" class="wn-btn wn-btn-ghost" onclick={() => (editing = false)}>
            Hủy
          </button>
          <button type="button" class="wn-btn wn-btn-danger" onclick={handleDisconnect}>
            Gỡ liên kết
          </button>
        {/if}
      </div>

      <div class="guide-box wn-sticky note-sky">
        <strong>Cách lấy link nhúng từ Google Calendar (30 giây):</strong>
        <ol>
          <li>Mở <strong>calendar.google.com</strong> trên máy tính → bấm <strong>Cài đặt (⚙)</strong> → chọn lịch của bạn ở cột trái.</li>
          <li>Kéo xuống mục <strong>Tích hợp lịch (Integrate calendar)</strong> → copy toàn bộ ô <strong>Mã nhúng (Embed code)</strong> hoặc chỉ cần gõ thẳng email Gmail của bạn vào ô trên.</li>
          <li>
            <em>Lưu ý:</em> Lịch riêng tư chỉ hiển thị trên trình duyệt đã đăng nhập đúng tài khoản Google đó (nếu không đăng nhập, Google sẽ yêu cầu bật quyền xem công khai hoặc đăng nhập).
          </li>
        </ol>
      </div>
    </form>
  {:else}
    {#if isMobile && viewMode !== 'AGENDA'}
      <div class="mobile-tip">
        Mẹo: Trên màn hình nhỏ, chế độ <strong>Lịch trình</strong> hiển thị vừa khung điện thoại nhất.
      </div>
    {/if}
    <div class="iframe-wrap">
      <iframe
        title="Google Calendar"
        src={iframeSrc}
        class="gcal-iframe"
        frameborder="0"
        scrolling="auto"
        referrerpolicy="no-referrer-when-downgrade"
      ></iframe>
    </div>
  {/if}
</section>

<style>
  .gcal-card {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .gcal-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .gcal-head h2 {
    font-size: 1.55rem;
  }

  .sub {
    margin: 0.2rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.9rem;
  }

  .gcal-toolbar {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .mode-group {
    display: inline-flex;
    gap: 0.3rem;
  }

  .gcal-form {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .field {
    margin: 0;
  }

  .form-error {
    color: var(--danger-ink);
    background: var(--danger-bg);
    border: 1px solid var(--danger-border);
    padding: 0.55rem 0.75rem;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.85rem;
  }

  .form-actions {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .guide-box {
    padding: 1rem 1.2rem;
    font-size: 0.88rem;
  }

  .guide-box ol {
    margin: 0.5rem 0 0;
    padding-left: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .mobile-tip {
    font-size: 0.82rem;
    color: var(--ink-secondary);
    background: var(--note-yellow);
    border: 1px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    padding: 0.45rem 0.7rem;
  }

  .iframe-wrap {
    width: 100%;
    max-width: 100%;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    background: #FFFFFF;
  }

  .gcal-iframe {
    display: block;
    width: 100%;
    height: min(72vh, 620px);
    min-height: 440px;
    border: 0;
  }

  @media (max-width: 640px) {
    .gcal-card {
      padding: 0.9rem;
    }

    .gcal-head {
      align-items: flex-start;
    }

    .gcal-iframe {
      height: 68vh;
      min-height: 420px;
    }
  }
</style>
