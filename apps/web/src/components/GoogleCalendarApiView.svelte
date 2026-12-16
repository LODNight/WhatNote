<script lang="ts">
  import { getTodayIso, shiftIsoDate } from '@whatnote/shared';
  import {
    createEvent,
    deleteEvent,
    formatEventTimeRange,
    getDefaultClientId,
    getEventDateKey,
    getSavedLoginHint,
    getStoredToken,
    listCalendars,
    listEvents,
    requestGoogleCalendarAccess,
    revokeGoogleAccess,
    saveClientId,
    updateEvent,
    wasEverConnected,
    type GcalCalendarItem,
    type GcalEventItem,
    type GcalTokenState
  } from '../lib/gcal-api';
  import GoogleCalendarEmbed from './GoogleCalendarEmbed.svelte';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const today = getTodayIso();
  let mode = $state<'api' | 'embed'>('api');

  let clientId = $state(getDefaultClientId());
  let showClientConfig = $state(!getDefaultClientId());
  let tokenState = $state<GcalTokenState | null>(getStoredToken());
  let hadPreviousSession = $state(wasEverConnected());
  let savedEmailHint = $state(getSavedLoginHint());
  let connecting = $state(false);
  let loading = $state(false);
  let apiError = $state('');

  let calendars = $state<GcalCalendarItem[]>([]);
  let selectedCalendarId = $state('primary');
  let rangeMode = $state<'today' | 'week' | 'month'>('week');
  let events = $state<GcalEventItem[]>([]);

  // Dialog + Event form state
  let modalOpen = $state(false);
  let editingEventId = $state<string | null>(null);
  let formSummary = $state('');
  let formDate = $state(today);
  let formAllDay = $state(false);
  let formStartTime = $state('09:00');
  let formEndTime = $state('10:00');
  let formLocation = $state('');
  let formDescription = $state('');
  let savingEvent = $state(false);

  function computeRange(kind: 'today' | 'week' | 'month'): { minIso: string; maxIso: string } {
    const startDay = today;
    let endDay = shiftIsoDate(today, 1);
    if (kind === 'week') endDay = shiftIsoDate(today, 7);
    if (kind === 'month') endDay = shiftIsoDate(today, 30);
    return {
      minIso: `${startDay}T00:00:00+07:00`,
      maxIso: `${endDay}T23:59:59+07:00`
    };
  }

  async function loadCalendarsAndEvents(activeToken: string) {
    loading = true;
    apiError = '';
    try {
      const cals = await listCalendars(activeToken);
      calendars = cals;
      if (
        cals.length > 0 &&
        selectedCalendarId !== 'primary' &&
        !cals.some((c) => c.id === selectedCalendarId)
      ) {
        selectedCalendarId = cals.find((c) => c.primary)?.id ?? cals[0].id;
      }
      const { minIso, maxIso } = computeRange(rangeMode);
      events = await listEvents(activeToken, selectedCalendarId, minIso, maxIso);
    } catch (err) {
      apiError = err instanceof Error ? err.message : 'Không tải được dữ liệu Google Calendar.';
      if (!getStoredToken()) {
        tokenState = null;
      }
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    const t = tokenState?.accessToken;
    const _cal = selectedCalendarId;
    const _range = rangeMode;
    if (t) {
      void loadCalendarsAndEvents(t);
    }
  });

  async function handleConnect(promptMode?: '' | 'consent') {
    apiError = '';
    const trimmed = clientId.trim();
    if (!trimmed) {
      apiError = 'Vui lòng nhập Google OAuth Client ID trước khi kết nối.';
      showClientConfig = true;
      return;
    }
    saveClientId(trimmed);
    connecting = true;
    try {
      const nextToken = await requestGoogleCalendarAccess(trimmed, promptMode);
      tokenState = nextToken;
      hadPreviousSession = true;
      savedEmailHint = getSavedLoginHint();
      showClientConfig = false;
      onNotify?.('Đã kết nối Google Calendar (phiên được lưu trên trình duyệt).');
    } catch (err) {
      apiError = err instanceof Error ? err.message : 'Không thể kết nối Google Calendar.';
    } finally {
      connecting = false;
    }
  }

  function handleDisconnect() {
    if (tokenState?.accessToken) {
      revokeGoogleAccess(tokenState.accessToken);
    }
    tokenState = null;
    hadPreviousSession = false;
    savedEmailHint = '';
    calendars = [];
    events = [];
    apiError = '';
    onNotify?.('Đã ngắt kết nối Google Calendar.');
  }

  function resetForm() {
    editingEventId = null;
    formSummary = '';
    formDate = today;
    formAllDay = false;
    formStartTime = '09:00';
    formEndTime = '10:00';
    formLocation = '';
    formDescription = '';
  }

  function openCreateModal() {
    resetForm();
    modalOpen = true;
  }

  function closeModal() {
    modalOpen = false;
    resetForm();
  }

  function startEditEvent(ev: GcalEventItem) {
    editingEventId = ev.id;
    formSummary = ev.summary ?? '';
    formDate = getEventDateKey(ev) || today;
    formLocation = ev.location ?? '';
    formDescription = ev.description ?? '';

    if (ev.start?.date) {
      formAllDay = true;
    } else if (ev.start?.dateTime) {
      formAllDay = false;
      const s = new Date(ev.start.dateTime);
      const e = ev.end?.dateTime ? new Date(ev.end.dateTime) : new Date(s.getTime() + 3600_000);
      formStartTime = `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`;
      formEndTime = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`;
    }
    modalOpen = true;
  }

  async function handleSaveEvent(e: SubmitEvent) {
    e.preventDefault();
    if (!tokenState?.accessToken) return;
    apiError = '';
    savingEvent = true;
    try {
      const draft = {
        summary: formSummary,
        date: formDate,
        allDay: formAllDay,
        startTime: formStartTime,
        endTime: formEndTime,
        location: formLocation,
        description: formDescription
      };
      if (editingEventId) {
        await updateEvent(tokenState.accessToken, selectedCalendarId, editingEventId, draft);
        onNotify?.('Đã cập nhật sự kiện trên Google Calendar.');
      } else {
        await createEvent(tokenState.accessToken, selectedCalendarId, draft);
        onNotify?.('Đã tạo sự kiện mới lên Google Calendar.');
      }
      closeModal();
      await loadCalendarsAndEvents(tokenState.accessToken);
    } catch (err) {
      apiError = err instanceof Error ? err.message : 'Không thể lưu sự kiện.';
    } finally {
      savingEvent = false;
    }
  }

  async function handleDeleteEvent(ev: GcalEventItem) {
    if (!tokenState?.accessToken) return;
    apiError = '';
    try {
      await deleteEvent(tokenState.accessToken, selectedCalendarId, ev.id);
      if (editingEventId === ev.id) closeModal();
      await loadCalendarsAndEvents(tokenState.accessToken);
      onNotify?.(`Đã xóa sự kiện "${ev.summary || '(Không tiêu đề)'}" trên Google Calendar.`);
    } catch (err) {
      apiError = err instanceof Error ? err.message : 'Không thể xóa sự kiện.';
    }
  }
</script>

<div class="gcal-api-wrap">
  <div class="mode-switcher">
    <div class="mode-pills">
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={mode === 'api'}
        onclick={() => (mode = 'api')}
        data-testid="gcal-mode-api"
      >
        🔐 Đồng bộ 2 chiều (OAuth API)
      </button>
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={mode === 'embed'}
        onclick={() => (mode = 'embed')}
        data-testid="gcal-mode-embed"
      >
        🖼️ Nhúng lịch (Iframe)
      </button>
    </div>

    {#if mode === 'api' && tokenState}
      <div class="conn-actions">
        <span class="wn-badge wn-badge-local">Đã kết nối (Toàn quyền)</span>
        <button
          type="button"
          class="wn-btn wn-btn-primary wn-btn-sm"
          onclick={openCreateModal}
          data-testid="btn-open-gcal-event-modal"
        >
          + Tạo sự kiện
        </button>
        <button
          type="button"
          class="wn-btn wn-btn-sm"
          onclick={() => tokenState && loadCalendarsAndEvents(tokenState.accessToken)}
          disabled={loading}
        >
          ↻ Làm mới
        </button>
        <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={handleDisconnect}>
          Ngắt kết nối
        </button>
      </div>
    {/if}
  </div>

  {#if mode === 'embed'}
    <GoogleCalendarEmbed {onNotify} />
  {:else if !tokenState}
    <section class="wn-card connect-card">
      <div class="connect-top">
        <div class="connect-copy">
          <h2>Kết nối Google Calendar (Toàn quyền 2 chiều)</h2>
          <p class="sub">
            Đọc tất cả lịch riêng tư và tạo, sửa, xóa sự kiện trực tiếp từ WhatNote. Dữ liệu đồng bộ thẳng với Google Calendar của bạn.
          </p>
        </div>
        <span class="wn-badge note-yellow badge-nowrap">OAuth 2.0</span>
      </div>

      {#if apiError}
        <div class="form-error">{apiError}</div>
      {/if}

      <div class="connect-cta-row">
        <button
          type="button"
          class="wn-btn wn-btn-primary"
          onclick={() => handleConnect()}
          disabled={connecting}
          data-testid="btn-connect-gcal"
        >
          {#if connecting}
            Đang kết nối Google...
          {:else if hadPreviousSession}
            ↻ Tiếp tục phiên {savedEmailHint ? `(${savedEmailHint})` : 'Google Calendar'}
          {:else}
            🔐 Đăng nhập & Cấp quyền Google Calendar
          {/if}
        </button>

        {#if hadPreviousSession}
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            onclick={() => handleConnect('consent')}
            disabled={connecting}
          >
            Đổi tài khoản
          </button>
        {/if}

        <button
          type="button"
          class="wn-btn wn-btn-sm wn-btn-ghost"
          onclick={() => (showClientConfig = !showClientConfig)}
        >
          {showClientConfig ? 'Ẩn Client ID' : 'Cấu hình Client ID'}
        </button>
      </div>

      {#if showClientConfig}
        <div class="client-box">
          <label class="wn-label" for="gcalClientId">Google OAuth Client ID (Web application)</label>
          <div class="client-row">
            <input
              id="gcalClientId"
              type="text"
              class="wn-input font-mono"
              placeholder="xxxxxxxx.apps.googleusercontent.com"
              bind:value={clientId}
            />
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              onclick={() => {
                saveClientId(clientId);
                onNotify?.('Đã lưu Google Client ID.');
              }}
            >
              Lưu ID
            </button>
          </div>
          <p class="hint">
            Client ID đã được gắn sẵn từ cấu hình máy bạn. Khi bấm đăng nhập, Google có thể hiện cảnh báo "Google hasn't verified this app" (vì đang ở chế độ Testing cá nhân) → bấm <strong>Advanced → Go to WhatNote (unsafe)</strong> để cấp quyền.
          </p>
        </div>
      {/if}
    </section>
  {:else}
    {#if apiError}
      <div class="form-error">{apiError}</div>
    {/if}

    <section class="wn-card list-card">
      <div class="list-header">
        <div class="list-title-row">
          <h2>Sự kiện Google Calendar</h2>
          {#if calendars.length > 0}
            <select class="wn-select cal-select-inline" bind:value={selectedCalendarId} aria-label="Chọn lịch Google">
              {#each calendars as cal}
                <option value={cal.id}>
                  {cal.primary ? `★ ${cal.summary} (Chính)` : cal.summary}
                </option>
              {/each}
            </select>
          {/if}
        </div>

        <div class="range-pills">
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={rangeMode === 'today'}
            onclick={() => (rangeMode = 'today')}
          >
            Hôm nay
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={rangeMode === 'week'}
            onclick={() => (rangeMode = 'week')}
          >
            7 ngày tới
          </button>
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={rangeMode === 'month'}
            onclick={() => (rangeMode = 'month')}
          >
            30 ngày tới
          </button>
        </div>
      </div>

      {#if loading}
        <div class="empty-box">Đang tải sự kiện từ Google Calendar...</div>
      {:else if events.length === 0}
        <div class="empty-box">
          Không có sự kiện nào trong khoảng thời gian này. Bấm <strong>+ Tạo sự kiện</strong> để thêm mới.
        </div>
      {:else}
        <div class="events-list">
          {#each events as ev (ev.id)}
            <article class="event-row">
              <div class="event-main">
                <div class="event-top">
                  <span class="wn-badge note-sky font-mono">{getEventDateKey(ev)}</span>
                  <span class="wn-badge note-yellow font-mono">{formatEventTimeRange(ev)}</span>
                </div>
                <div class="event-title">{ev.summary || '(Không tiêu đề)'}</div>
                {#if ev.location}
                  <div class="event-meta">📍 {ev.location}</div>
                {/if}
                {#if ev.description}
                  <div class="event-desc">{ev.description}</div>
                {/if}
              </div>

              <div class="event-actions">
                {#if ev.htmlLink}
                  <a
                    href={ev.htmlLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="wn-btn wn-btn-sm wn-btn-ghost"
                    title="Mở trên Google Calendar"
                  >
                    ↗
                  </a>
                {/if}
                <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => startEditEvent(ev)}>
                  Sửa
                </button>
                <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDeleteEvent(ev)}>
                  Xóa
                </button>
              </div>
            </article>
          {/each}
        </div>
      {/if}
    </section>
  {/if}
</div>

<ModalDialog
  open={modalOpen}
  title={editingEventId ? 'Sửa sự kiện Google' : 'Tạo sự kiện Google Calendar'}
  onClose={closeModal}
>
  <form onsubmit={handleSaveEvent}>
    {#if calendars.length > 0}
      <div class="field">
        <label class="wn-label" for="calSelect">Chọn lịch</label>
        <select id="calSelect" class="wn-select" bind:value={selectedCalendarId}>
          {#each calendars as cal}
            <option value={cal.id}>
              {cal.primary ? `★ ${cal.summary} (Chính)` : cal.summary}
            </option>
          {/each}
        </select>
      </div>
    {/if}

    <div class="field">
      <label class="wn-label" for="evSummary">Tên sự kiện</label>
      <input
        id="evSummary"
        type="text"
        class="wn-input"
        placeholder="Ví dụ: Dạy lớp JSA18, Họp phụ huynh..."
        bind:value={formSummary}
        required
      />
    </div>

    <div class="field-row">
      <div class="field">
        <label class="wn-label" for="evDate">Ngày</label>
        <input id="evDate" type="date" class="wn-input" bind:value={formDate} required />
      </div>
      <div class="field check-field">
        <label class="allday-check">
          <input type="checkbox" bind:checked={formAllDay} />
          <span>Cả ngày</span>
        </label>
      </div>
    </div>

    {#if !formAllDay}
      <div class="field-row">
        <div class="field">
          <label class="wn-label" for="evStart">Bắt đầu</label>
          <input id="evStart" type="time" class="wn-input font-mono" bind:value={formStartTime} required />
        </div>
        <div class="field">
          <label class="wn-label" for="evEnd">Kết thúc</label>
          <input id="evEnd" type="time" class="wn-input font-mono" bind:value={formEndTime} required />
        </div>
      </div>
    {/if}

    <div class="field">
      <label class="wn-label" for="evLocation">Địa điểm / Link Meet</label>
      <input
        id="evLocation"
        type="text"
        class="wn-input"
        placeholder="Phòng học hoặc link họp..."
        bind:value={formLocation}
      />
    </div>

    <div class="field">
      <label class="wn-label" for="evDesc">Mô tả</label>
      <textarea
        id="evDesc"
        rows="2"
        class="wn-textarea"
        placeholder="Ghi chú cho sự kiện..."
        bind:value={formDescription}
      ></textarea>
    </div>

    <div class="form-actions">
      <button type="submit" class="wn-btn wn-btn-primary" disabled={savingEvent}>
        {savingEvent ? 'Đang lưu...' : editingEventId ? 'Lưu lên Google' : '+ Tạo sự kiện'}
      </button>
      <button type="button" class="wn-btn wn-btn-ghost" onclick={closeModal}>Hủy</button>
    </div>
  </form>
</ModalDialog>

<style>
  .gcal-api-wrap {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .mode-switcher {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .mode-pills, .conn-actions, .range-pills {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .connect-card {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .connect-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .connect-copy {
    flex: 1;
    min-width: 0;
  }

  .badge-nowrap {
    white-space: nowrap;
    flex-shrink: 0;
  }

  .connect-top h2 {
    font-size: 1.55rem;
  }

  .sub {
    margin: 0.25rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.9rem;
  }

  .connect-cta-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .client-box {
    border-top: 1.5px dashed var(--line-dashed);
    padding-top: 0.9rem;
  }

  .client-row {
    display: flex;
    gap: 0.5rem;
  }

  .hint {
    margin: 0.5rem 0 0;
    font-size: 0.84rem;
    color: var(--ink-secondary);
  }

  .form-error {
    color: var(--danger-ink);
    background: var(--danger-bg);
    border: 1px solid var(--danger-border);
    padding: 0.55rem 0.75rem;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.86rem;
  }

  .list-card h2 {
    font-size: 1.4rem;
    margin-bottom: 0;
  }

  .list-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .list-title-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .cal-select-inline {
    width: auto;
    min-width: 210px;
    padding: 0.35rem 0.65rem;
    font-size: 0.86rem;
  }

  .field {
    margin-bottom: 0.75rem;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
    align-items: end;
  }

  .check-field {
    display: flex;
    align-items: center;
    padding-bottom: 0.45rem;
  }

  .allday-check {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 600;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .form-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
    margin-top: 0.25rem;
  }

  .empty-box {
    text-align: center;
    padding: 2rem 1rem;
    color: var(--ink-secondary);
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
  }

  .events-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .event-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.8rem 0.95rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
  }

  .event-row:hover {
    border-color: var(--ink);
  }

  .event-top {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
    margin-bottom: 0.3rem;
  }

  .event-title {
    font-weight: 700;
    color: var(--ink);
  }

  .event-meta, .event-desc {
    font-size: 0.85rem;
    color: var(--ink-secondary);
    margin-top: 0.2rem;
  }

  .event-actions {
    display: flex;
    gap: 0.3rem;
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    .connect-card, .list-card {
      padding: 0.95rem;
    }

    .connect-cta-row .wn-btn-primary {
      width: 100%;
    }

    .client-row {
      flex-direction: column;
    }

    .list-title-row {
      width: 100%;
    }

    .cal-select-inline {
      width: 100%;
      min-width: 0;
      max-width: 100%;
    }

    .event-row {
      flex-direction: column;
      gap: 0.6rem;
    }

    .event-main {
      width: 100%;
      min-width: 0;
      word-break: break-word;
    }

    .event-actions {
      width: 100%;
      justify-content: flex-end;
      border-top: 1px dashed var(--line);
      padding-top: 0.45rem;
    }

    .field-row {
      grid-template-columns: 1fr;
    }
  }
</style>
