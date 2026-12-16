<script lang="ts">
  import { getTodayIso } from '@whatnote/shared';
  import { buildBackupBundle, importBackupBundle } from '../lib/db';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const STORAGE_KEY = 'whatnote_supabase_config';
  let supabaseUrl = $state('');
  let supabaseAnonKey = $state('');
  let fileInputEl = $state<HTMLInputElement | null>(null);
  let swActive = $state(false);

  $effect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        supabaseUrl = parsed.url ?? '';
        supabaseAnonKey = parsed.anonKey ?? '';
      }
    } catch {
      // ignore invalid saved config
    }
    swActive = 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller);
  });

  async function handleExport() {
    const bundle = await buildBackupBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whatnote-personal-backup-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Đã xuất toàn bộ dữ liệu cá nhân ra file JSON.');
  }

  async function handleImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importBackupBundle(JSON.parse(text));
      onNotify?.(
        `Đã khôi phục: ${res.transactions} chi tiêu, ${res.tasks} việc, ${res.goals} mục tiêu.`
      );
    } catch (err) {
      onNotify?.(
        `Lỗi nhập sao lưu: ${err instanceof Error ? err.message : 'File JSON không hợp lệ'}`
      );
    } finally {
      input.value = '';
    }
  }

  function saveSyncConfig(e: SubmitEvent) {
    e.preventDefault();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ url: supabaseUrl.trim(), anonKey: supabaseAnonKey.trim() })
    );
    onNotify?.('Đã lưu cấu hình kết nối Supabase cục bộ trên trình duyệt.');
  }
</script>

<div class="settings-page">
  <h1>Cài đặt, Sao lưu & Đồng bộ</h1>
  <p class="sub">Dữ liệu cá nhân hiện lưu trực tiếp trên thiết bị (IndexedDB) và dùng được khi mất mạng (PWA).</p>

  <div class="settings-grid">
    <section class="wn-card">
      <h2>Sao lưu dữ liệu (JSON)</h2>
      <p class="desc">
        Xuất toàn bộ Chi tiêu, Lịch & Việc và Mục tiêu thành một file JSON duy nhất. Khi nhập lại, hệ thống tự gộp theo thời gian sửa gần nhất mà không tạo trùng lặp.
      </p>
      <div class="btn-row">
        <button type="button" class="wn-btn wn-btn-primary" onclick={handleExport}>
          ↓ Xuất toàn bộ sao lưu
        </button>
        <button type="button" class="wn-btn" onclick={() => fileInputEl?.click()}>
          ↑ Nhập từ file JSON
        </button>
        <input
          bind:this={fileInputEl}
          type="file"
          accept="application/json,.json"
          class="sr-only"
          onchange={handleImport}
        />
      </div>
    </section>

    <section class="wn-card">
      <h2>PWA & Chạy Offline</h2>
      <p class="desc">
        Trạng thái Service Worker:
        <span class="wn-badge {swActive ? 'wn-badge-local' : 'wn-badge-soon'}">
          {swActive ? 'Đang hoạt động (Offline sẵn sàng)' : 'Đang chờ kích hoạt'}
        </span>
      </p>
      <p class="desc">
        Bạn có thể bấm nút <strong>Cài đặt ứng dụng</strong> trên thanh địa chỉ Chrome/Edge hoặc <strong>Thêm vào Màn hình chính</strong> trên điện thoại để mở WhatNote như app.
      </p>
    </section>

    <form class="wn-card sync-card" onsubmit={saveSyncConfig}>
      <div class="sync-head">
        <h2>Đồng bộ Supabase (Tùy chọn)</h2>
        <span class="wn-badge wn-badge-soon">Sẵn sàng kết nối</span>
      </div>
      <p class="desc">
        Tạo project miễn phí trên Supabase, chạy file <code class="font-mono">supabase/schema.sql</code> (đã bật sẵn Row Level Security), rồi điền URL và Anon Key bên dưới. Khóa chỉ lưu trên trình duyệt, không commit lên Git.
      </p>

      <div class="field">
        <label class="wn-label" for="sbUrl">Supabase Project URL</label>
        <input
          id="sbUrl"
          type="url"
          class="wn-input font-mono"
          placeholder="https://your-project.supabase.co"
          bind:value={supabaseUrl}
        />
      </div>

      <div class="field">
        <label class="wn-label" for="sbKey">Supabase Anon Key</label>
        <input
          id="sbKey"
          type="password"
          class="wn-input font-mono"
          placeholder="eyJhbGciOi..."
          bind:value={supabaseAnonKey}
        />
      </div>

      <button type="submit" class="wn-btn wn-btn-sm">Lưu cấu hình kết nối</button>
    </form>
  </div>
</div>

<style>
  .settings-page h1 {
    font-size: 2.1rem;
  }

  .sub {
    margin: 0.25rem 0 1.25rem;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .settings-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem;
  }

  @media (max-width: 720px) {
    .settings-grid {
      grid-template-columns: 1fr;
    }
  }

  .settings-page h2 {
    font-size: 1.4rem;
    margin-bottom: 0.6rem;
  }

  .desc {
    color: var(--ink-secondary);
    font-size: 0.9rem;
    margin: 0 0 0.85rem;
  }

  .btn-row {
    display: flex;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .sync-card {
    grid-column: 1 / -1;
  }

  .sync-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .field {
    margin-bottom: 0.75rem;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }
</style>
