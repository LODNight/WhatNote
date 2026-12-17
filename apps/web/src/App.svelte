<script lang="ts">
  import { isLocalMachine, getClassHubUrl, getAdminHubUrl } from './lib/env';
  import ExpensesView from './components/ExpensesView.svelte';
  import TasksView from './components/TasksView.svelte';
  import GoalsView from './components/GoalsView.svelte';
  import TodayView from './components/TodayView.svelte';
  import SettingsView from './components/SettingsView.svelte';

  type PersonalTab = 'hub' | 'today' | 'tasks' | 'goals' | 'expenses' | 'settings';
  type Route =
    | { area: 'launcher' }
    | { area: 'personal'; tab: PersonalTab }
    | { area: 'study' };

  const localAvailable = isLocalMachine();

  function parseRoute(pathname: string): Route {
    if (pathname.startsWith('/study')) return { area: 'study' };
    if (!pathname.startsWith('/personal')) return { area: 'launcher' };
    if (pathname.startsWith('/personal/today')) return { area: 'personal', tab: 'today' };
    if (pathname.startsWith('/personal/tasks')) return { area: 'personal', tab: 'tasks' };
    if (pathname.startsWith('/personal/goals')) return { area: 'personal', tab: 'goals' };
    if (pathname.startsWith('/personal/expenses')) return { area: 'personal', tab: 'expenses' };
    if (pathname.startsWith('/personal/settings')) return { area: 'personal', tab: 'settings' };
    return { area: 'personal', tab: 'hub' };
  }

  let route = $state<Route>(
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : { area: 'launcher' }
  );

  let toastMsg = $state<string>('');
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function notify(msg: string) {
    toastMsg = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMsg = '';
    }, 3200);
  }

  function navigate(next: Route) {
    route = next;
    let targetPath = '/';
    if (next.area === 'study') {
      targetPath = '/study';
    } else if (next.area === 'personal') {
      targetPath = next.tab === 'hub' ? '/personal' : `/personal/${next.tab}`;
    }
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }

  $effect(() => {
    const onPop = () => {
      route = parseRoute(window.location.pathname);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  });

  $effect(() => {
    if (typeof document === 'undefined') return;
    if (route.area === 'launcher') {
      document.title = 'WhatNote — Chọn khu vực';
      return;
    }
    if (route.area === 'study') {
      document.title = 'Study — Học thiết kế & Bố cục Web | WhatNote';
      return;
    }
    const titles: Record<PersonalTab, string> = {
      hub: 'Cá nhân — WhatNote',
      today: 'Hôm nay — WhatNote Cá nhân',
      tasks: 'Lịch & Việc — WhatNote Cá nhân',
      goals: 'Mục tiêu — WhatNote Cá nhân',
      expenses: 'Chi tiêu — WhatNote Cá nhân',
      settings: 'Cài đặt & Sao lưu — WhatNote'
    };
    document.title = titles[route.tab];
  });

  const personalModules: Array<{
    key: Exclude<PersonalTab, 'hub' | 'settings'>;
    title: string;
    desc: string;
    color: string;
  }> = [
    { key: 'today', title: 'Hôm nay', desc: 'Gom việc hôm nay, chi tiêu nhanh và tiến độ mục tiêu trong 1 màn hình.', color: 'note-yellow' },
    { key: 'tasks', title: 'Lịch & Việc', desc: 'Việc theo ngày, ưu tiên và tự động tạo lịch lặp ngày / tuần / tháng.', color: 'note-mint' },
    { key: 'goals', title: 'Mục tiêu', desc: 'Đặt hạn hoàn thành, chia các bước nhỏ và thanh tiến độ tự tính.', color: 'note-sky' },
    { key: 'expenses', title: 'Chi tiêu', desc: 'Ghi thu chi VND, phân loại, thống kê tháng & xuất/nhập JSON.', color: 'note-peach' }
  ];

  const navTabs: Array<{ key: PersonalTab; label: string }> = [
    { key: 'hub', label: 'Nhóm cá nhân' },
    { key: 'today', label: 'Hôm nay' },
    { key: 'tasks', label: 'Lịch & Việc' },
    { key: 'goals', label: 'Mục tiêu' },
    { key: 'expenses', label: 'Chi tiêu' },
    { key: 'settings', label: 'Sao lưu & Sync' }
  ];
</script>

<header class="wn-navbar">
  <div class="wn-nav-inner">
    <button type="button" class="wn-brand" onclick={() => navigate({ area: 'launcher' })}>
      <span class="wn-brand-mark" aria-hidden="true">✎</span>
      <span>WhatNote</span>
    </button>

    {#if route.area === 'personal'}
      <nav class="personal-nav" aria-label="Điều hướng cá nhân">
        {#each navTabs as tab}
          <button
            type="button"
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={route.tab === tab.key}
            onclick={() => navigate({ area: 'personal', tab: tab.key })}
          >
            {tab.label}
          </button>
        {/each}
      </nav>
    {/if}

    <div class="nav-actions">
      {#if route.area === 'personal' || route.area === 'study'}
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => navigate({ area: 'launcher' })}>
          ← Về Bảng Chọn
        </button>
      {:else if localAvailable}
        <a href={getAdminHubUrl()} class="wn-btn wn-btn-sm">
          Quản trị Lớp học
        </a>
      {/if}
    </div>
  </div>
</header>

{#if route.area === 'launcher'}
  <main class="wn-container launcher-wrap">
    <section class="launcher-hero">
      <span class="wn-badge note-yellow">Sổ tay WhatNote</span>
      <h1>Hôm nay bạn muốn vào đâu?</h1>
      <p class="hero-sub">
        Chọn khu vực làm việc bên dưới. Bạn có thể chuyển qua lại bất kỳ lúc nào.
      </p>
    </section>

    <section class="launcher-grid" aria-label="Bảng chọn khu vực">
      {#if localAvailable}
        <a href={getClassHubUrl()} class="wn-sticky note-rose interactive launcher-card" data-testid="card-class">
          <div class="card-top">
            <span class="card-icon" aria-hidden="true">📚</span>
            <span class="wn-badge wn-badge-local">Đang chạy trên máy</span>
          </div>
          <h2>Lớp học (WhatNote)</h2>
          <p>
            Quản lý lớp học viên, clone/pull GitHub, Live Preview bài web, xem code, Canva và chạy app PyQt.
          </p>
          <div class="card-cta">Mở trang lớp học →</div>
        </a>
      {:else}
        <div class="wn-sticky note-rose launcher-card disabled-card" data-testid="card-class-disabled">
          <div class="card-top">
            <span class="card-icon" aria-hidden="true">📚</span>
            <span class="wn-badge wn-badge-muted">Chỉ dùng trên máy tính</span>
          </div>
          <h2>Lớp học (WhatNote)</h2>
          <p>
            Khu vực này cần server chạy cục bộ trên máy tính (git, python, đọc ghi thư mục).
          </p>
          <div class="card-cta muted">Không khả dụng trên thiết bị này</div>
        </div>
      {/if}

      <button
        type="button"
        class="wn-sticky note-yellow interactive launcher-card btn-reset"
        onclick={() => navigate({ area: 'personal', tab: 'hub' })}
        data-testid="card-personal"
      >
        <div class="card-top">
          <span class="card-icon" aria-hidden="true">🗓️</span>
          <span class="wn-badge wn-badge-local">Web & Điện thoại (PWA)</span>
        </div>
        <h2>Cá nhân</h2>
        <p>
          Nhóm riêng cho cuộc sống hằng ngày: Hôm nay, Lịch & việc, Mục tiêu và Chi tiêu cá nhân.
        </p>
        <div class="card-cta">Mở khu vực cá nhân →</div>
      </button>

      <button
        type="button"
        class="wn-sticky note-sky interactive launcher-card btn-reset"
        onclick={() => navigate({ area: 'study' })}
        data-testid="card-study"
      >
        <div class="card-top">
          <span class="card-icon" aria-hidden="true">🧊</span>
          <span class="wn-badge note-mint">Three.js & GSAP</span>
        </div>
        <h2>Học tập (Study)</h2>
        <p>
          Không gian học kiến thức Web trực quan: giải phẫu 3D cấu trúc trang web, phòng Lab bố cục tương tác & ghi chú.
        </p>
        <div class="card-cta">Vào góc học tập →</div>
      </button>
    </section>
  </main>
{:else if route.area === 'study'}
  <main class="wn-container wn-container-wide">
    {#await import('./components/study/StudyView.svelte')}
      <div class="wn-card" style="text-align: center; padding: 2.5rem;">
        Đang tải không gian học tập 3D &amp; GSAP...
      </div>
    {:then mod}
      <mod.default onNotify={notify} />
    {/await}
  </main>
{:else if route.tab === 'today'}
  <main class="wn-container">
    <TodayView
      onNavigate={(tab) => navigate({ area: 'personal', tab })}
      onNotify={notify}
    />
  </main>
{:else if route.tab === 'tasks'}
  <main class="wn-container wn-container-wide">
    <TasksView onNotify={notify} />
  </main>
{:else if route.tab === 'goals'}
  <main class="wn-container wn-container-wide">
    <GoalsView onNotify={notify} />
  </main>
{:else if route.tab === 'expenses'}
  <main class="wn-container">
    <ExpensesView onNotify={notify} />
  </main>
{:else if route.tab === 'settings'}
  <main class="wn-container">
    <SettingsView onNotify={notify} />
  </main>
{:else}
  <main class="wn-container">
    <section class="personal-header">
      <div>
        <h1>Khu vực Cá nhân</h1>
        <p class="hero-sub">Các module cá nhân được gom riêng tại đây, chạy offline và lưu ngay trên thiết bị.</p>
      </div>
      <div class="header-actions">
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => navigate({ area: 'personal', tab: 'settings' })}>
          ⚙ Sao lưu & Đồng bộ
        </button>
        <button type="button" class="wn-btn wn-btn-sm" onclick={() => navigate({ area: 'launcher' })}>
          ← Đổi khu vực
        </button>
      </div>
    </section>

    <section class="module-grid">
      {#each personalModules as mod}
        <button
          type="button"
          class="wn-sticky {mod.color} interactive module-card btn-reset"
          onclick={() => navigate({ area: 'personal', tab: mod.key })}
          data-testid="mod-{mod.key}"
        >
          <div class="card-top">
            <h2>{mod.title}</h2>
            <span class="wn-badge wn-badge-local">Sẵn sàng</span>
          </div>
          <p>{mod.desc}</p>
          <div class="card-cta">Mở {mod.title} →</div>
        </button>
      {/each}
    </section>
  </main>
{/if}

{#if toastMsg}
  <div class="wn-toast" role="status" aria-live="polite">{toastMsg}</div>
{/if}

<style>
  .personal-nav {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  @media (max-width: 640px) {
    .personal-nav {
      order: 3;
      width: 100%;
      flex-wrap: nowrap;
      overflow-x: auto;
      padding-bottom: 0.25rem;
      scrollbar-width: none;
    }
    .personal-nav::-webkit-scrollbar {
      display: none;
    }
  }

  .launcher-wrap {
    max-width: 1080px;
    padding-top: 2.5rem;
  }

  .launcher-hero {
    text-align: center;
    margin-bottom: 2.25rem;
  }

  .launcher-hero h1 {
    font-size: clamp(2.1rem, 4vw, 2.9rem);
    margin-top: 0.75rem;
    margin-bottom: 0.5rem;
  }

  .hero-sub {
    color: var(--ink-secondary);
    margin: 0;
  }

  .launcher-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
  }

  .launcher-card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    text-align: left;
    min-height: 230px;
  }

  .btn-reset {
    cursor: pointer;
    width: 100%;
    text-align: left;
  }

  .disabled-card {
    opacity: 0.72;
    cursor: not-allowed;
  }

  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .card-icon {
    font-size: 1.8rem;
    line-height: 1;
  }

  .launcher-card h2 {
    font-size: 1.7rem;
  }

  .launcher-card p {
    margin: 0;
    color: var(--ink-secondary);
    flex: 1;
  }

  .card-cta {
    font-weight: 700;
    color: var(--accent);
    margin-top: 0.5rem;
  }

  .card-cta.muted {
    color: var(--ink-faint);
  }

  .personal-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1.5rem;
  }

  .personal-header h1 {
    font-size: 2.2rem;
  }

  .header-actions {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .module-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1.25rem;
  }

  .module-card {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .module-card h2 {
    font-size: 1.45rem;
  }

  .module-card p {
    margin: 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
    flex: 1;
  }
</style>
