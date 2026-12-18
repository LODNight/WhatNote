<script lang="ts">
  import gsap from 'gsap';

  type DiagramMode = 'userflow' | 'erd' | 'oauth';

  let { initialMode = 'userflow' }: { initialMode?: DiagramMode } = $props();
  let mode = $state<DiagramMode>('userflow');

  $effect(() => {
    mode = initialMode;
  });

  interface DiagramNode {
    id: string;
    label: string;
    sub: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fill: string;
    baNote: string;
    devFile: string;
  }

  interface DiagramEdge {
    from: string;
    to: string;
    label: string;
    dashed?: boolean;
  }

  const USERFLOW_NODES: DiagramNode[] = [
    {
      id: 'user',
      label: 'Người dùng (Actor)',
      sub: 'Máy tính / Điện thoại',
      x: 20,
      y: 135,
      w: 150,
      h: 72,
      fill: '#FEF9C3',
      baNote: 'Tác nhân khởi phát mọi luồng: Giáo viên quản lý lớp, Cá nhân ghi chi tiêu/lịch, Người học vào Study.',
      devFile: 'Browser (Desktop 1280px / Mobile 390px)'
    },
    {
      id: 'launcher',
      label: 'Launcher (/)',
      sub: 'Bảng chọn 3 khu vực',
      x: 215,
      y: 135,
      w: 150,
      h: 72,
      fill: '#FFFFFF',
      baNote: 'Điểm vào duy nhất, kiểm tra môi trường (máy tính hay web tĩnh) để mở đúng nhánh khả dụng.',
      devFile: 'apps/web/src/App.svelte + env.ts'
    },
    {
      id: 'class',
      label: 'Lớp học (Local)',
      sub: '/class.html · 127.0.0.1',
      x: 425,
      y: 24,
      w: 175,
      h: 72,
      fill: '#FFE4E6',
      baNote: 'Chỉ chạy trên máy tính vì cần chạy git clone/pull, Python PyQt và đọc thư mục cục bộ.',
      devFile: 'legacy/server.js + legacy/public/class.html'
    },
    {
      id: 'personal',
      label: 'Cá nhân (/personal)',
      sub: 'Hôm nay · Lịch · Mục tiêu · Chi',
      x: 425,
      y: 135,
      w: 175,
      h: 72,
      fill: '#DCFCE7',
      baNote: 'Hoạt động offline-first trên cả web lẫn điện thoại (PWA), lưu ngay trên máy.',
      devFile: 'apps/web/src/lib/db.ts (Dexie IndexedDB)'
    },
    {
      id: 'study',
      label: 'Học tập (/study)',
      sub: 'Skill Tree 3D · Lab · Quiz',
      x: 425,
      y: 246,
      w: 175,
      h: 72,
      fill: '#E0F2FE',
      baNote: 'Module học độc lập, tải tách gói (lazy load) để không ảnh hưởng tốc độ phần Cá nhân.',
      devFile: 'apps/web/src/components/study/StudyView.svelte'
    },
    {
      id: 'gcal',
      label: 'Google Calendar API',
      sub: 'OAuth 2.0 · Cache-First',
      x: 660,
      y: 135,
      w: 165,
      h: 72,
      fill: '#F3E8FF',
      baNote: 'Đồng bộ 2 chiều sự kiện lịch; chỉ gọi 1 lần/tháng và lưu cache để đạt hiệu suất tối đa.',
      devFile: 'apps/web/src/lib/gcal-api.ts'
    }
  ];

  const USERFLOW_EDGES: DiagramEdge[] = [
    { from: 'user', to: 'launcher', label: 'Mở web' },
    { from: 'launcher', to: 'class', label: 'Local PC' },
    { from: 'launcher', to: 'personal', label: 'Web/PWA' },
    { from: 'launcher', to: 'study', label: 'Lazy Load' },
    { from: 'personal', to: 'gcal', label: 'OAuth 2 chiều', dashed: true }
  ];

  const ERD_TABLES = [
    {
      id: 'wn_transactions',
      name: 'wn_transactions (Chi tiêu)',
      color: '#FFEDD5',
      fields: [
        'PK id: uuid',
        'type: expense | income',
        'amount: int (VND nguyên)',
        'category: text',
        'date: YYYY-MM-DD',
        'updatedAt / deletedAt'
      ],
      baNote: 'Lưu từng khoản thu/chi; số tiền là số nguyên VND, hỗ trợ xóa mềm để đồng bộ Supabase.'
    },
    {
      id: 'wn_tasks',
      name: 'wn_tasks (Việc hằng ngày)',
      color: '#DCFCE7',
      fields: [
        'PK id: uuid',
        'title: text',
        'date: YYYY-MM-DD',
        'recurrence: none|daily|weekly|monthly',
        'priority: low|normal|high',
        'completed: boolean'
      ],
      baNote: 'Gắn với Lịch tháng; khi hoàn thành việc lặp sẽ tự sinh bản ghi mới cho chu kỳ tiếp theo.'
    },
    {
      id: 'wn_goals',
      name: 'wn_goals (Bảng Mục tiêu)',
      color: '#FEF9C3',
      fields: [
        'PK id: uuid',
        'title, color, date, deadline',
        'posX, posY, rotation, zIndex',
        '1 ── N  steps: GoalStep[]',
        'updatedAt / deletedAt'
      ],
      baNote: 'Mỗi mục tiêu chứa danh sách bước con (1–N) và lưu tọa độ kéo thả trên bảng dán note.'
    }
  ];

  const OAUTH_STEPS = [
    {
      step: 1,
      from: 'Người dùng',
      to: 'WhatNote Web',
      text: 'Bấm "Kết nối Google Calendar" để khởi tạo luồng xin quyền.',
      devHint: 'Gọi requestGoogleCalendarAccess(clientId) trong gcal-api.ts.'
    },
    {
      step: 2,
      from: 'WhatNote Web',
      to: 'Google Auth',
      text: 'Gửi OAuth Client ID và phạm vi quyền (scope .../auth/calendar).',
      devHint: 'Dùng Google Identity Services (initTokenClient) — không cần Client Secret trên trình duyệt.'
    },
    {
      step: 3,
      from: 'Google Auth',
      to: 'Người dùng',
      text: 'Google hiện cửa sổ chọn tài khoản & kiểm tra email có nằm trong Test Users.',
      devHint: 'Nếu chưa thêm email vào Audience → Test Users sẽ nhận lỗi 403 access_denied.'
    },
    {
      step: 4,
      from: 'Google Auth',
      to: 'WhatNote Web',
      text: 'Trả về Access Token có hạn dùng 1 giờ và lưu vào localStorage.',
      devHint: 'Không bao giờ lộ mật khẩu Gmail; người dùng có thể thu hồi token bất cứ lúc nào.'
    },
    {
      step: 5,
      from: 'WhatNote Web',
      to: 'Calendar API v3',
      text: 'Gửi header Authorization: Bearer <token> để lấy toàn bộ lịch & lưu Cache.',
      devHint: 'Chế độ Cache-First chỉ gọi API 1 lần/tháng, chuyển tháng/reload đọc từ localStorage (0ms).'
    }
  ];

  let selectedNodeId = $state<string>('launcher');
  let activeOauthStep = $state<number>(1);
  let packetEl = $state<HTMLDivElement | null>(null);

  const selectedNode = $derived(
    USERFLOW_NODES.find((n) => n.id === selectedNodeId) ?? USERFLOW_NODES[1]
  );

  function edgeAnchor(id: string): { x: number; y: number } {
    const n = USERFLOW_NODES.find((item) => item.id === id);
    if (!n) return { x: 0, y: 0 };
    return { x: n.x + n.w / 2, y: n.y + n.h / 2 };
  }

  function stepOauth(next: number) {
    activeOauthStep = next;
    if (packetEl) {
      gsap.fromTo(
        packetEl,
        { x: -18, opacity: 0.3 },
        { x: 0, opacity: 1, duration: 0.35, ease: 'power2.out', overwrite: true }
      );
    }
  }
</script>

<section class="diagram-studio wn-card">
  <div class="studio-head">
    <div>
      <h2>BA System Diagram Studio (Từ mã nguồn thật của WhatNote)</h2>
      <p class="sub">
        Áp dụng project skill <code class="font-mono">system-diagram-visualizer</code> — bấm vào từng khối để xem đồng thời góc nhìn BA &amp; file code Dev.
      </p>
    </div>

    <div class="studio-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'userflow'}
        class="studio-pill"
        class:active={mode === 'userflow'}
        onclick={() => (mode = 'userflow')}
        data-testid="diag-tab-userflow"
      >
        User Flow & Kiến trúc
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'erd'}
        class="studio-pill"
        class:active={mode === 'erd'}
        onclick={() => (mode = 'erd')}
        data-testid="diag-tab-erd"
      >
        Sơ đồ Bảng (ERD)
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'oauth'}
        class="studio-pill"
        class:active={mode === 'oauth'}
        onclick={() => (mode = 'oauth')}
        data-testid="diag-tab-oauth"
      >
        Luồng OAuth 2.0
      </button>
    </div>
  </div>

  {#if mode === 'userflow'}
    <div class="uf-wrap">
      <svg class="uf-svg" viewBox="0 0 850 345" role="img" aria-label="Sơ đồ User Flow và kiến trúc WhatNote">
        <defs>
          <marker id="arrow-ink" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#18181B" />
          </marker>
        </defs>

        <!-- Edges -->
        {#each USERFLOW_EDGES as edge}
          {@const a = edgeAnchor(edge.from)}
          {@const b = edgeAnchor(edge.to)}
          {@const isLit = selectedNodeId === edge.from || selectedNodeId === edge.to}
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={isLit ? '#2563EB' : '#71717A'}
            stroke-width={isLit ? 2.8 : 1.8}
            stroke-dasharray={edge.dashed ? '6 4' : undefined}
            marker-end="url(#arrow-ink)"
          />
          <text
            x={(a.x + b.x) / 2}
            y={(a.y + b.y) / 2 - 6}
            text-anchor="middle"
            class="edge-label"
          >
            {edge.label}
          </text>
        {/each}

        <!-- Clickable Nodes -->
        {#each USERFLOW_NODES as node}
          {@const isSelected = selectedNodeId === node.id}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <g
            class="svg-node"
            onclick={() => (selectedNodeId = node.id)}
            data-testid="diag-node-{node.id}"
          >
            <rect
              x={node.x + 3}
              y={node.y + 3}
              width={node.w}
              height={node.h}
              rx="10"
              fill="#18181B"
              opacity={isSelected ? 0.95 : 0.25}
            />
            <rect
              x={node.x}
              y={node.y}
              width={node.w}
              height={node.h}
              rx="10"
              fill={node.fill}
              stroke={isSelected ? '#2563EB' : '#18181B'}
              stroke-width={isSelected ? 2.6 : 1.6}
            />
            <text x={node.x + node.w / 2} y={node.y + 30} text-anchor="middle" class="node-title">
              {node.label}
            </text>
            <text x={node.x + node.w / 2} y={node.y + 52} text-anchor="middle" class="node-sub">
              {node.sub}
            </text>
          </g>
        {/each}
      </svg>

      <div class="node-inspector wn-sticky note-yellow" data-testid="diag-node-inspector">
        <div class="insp-row">
          <strong>Khối đang chọn: {selectedNode.label}</strong>
          <span class="wn-badge font-mono">{selectedNode.devFile}</span>
        </div>
        <p>{selectedNode.baNote}</p>
      </div>
    </div>

  {:else if mode === 'erd'}
    <div class="erd-grid">
      {#each ERD_TABLES as tbl}
        <article class="erd-card" style="background: {tbl.color};">
          <h3>{tbl.name}</h3>
          <ul class="erd-fields font-mono">
            {#each tbl.fields as f}
              <li>{f}</li>
            {/each}
          </ul>
          <p class="erd-note">{tbl.baNote}</p>
        </article>
      {/each}
    </div>

  {:else}
    <div class="oauth-flow">
      <div class="oauth-steps-bar">
        {#each OAUTH_STEPS as item}
          <button
            type="button"
            class="studio-pill"
            class:active={activeOauthStep === item.step}
            onclick={() => stepOauth(item.step)}
          >
            Bước {item.step}
          </button>
        {/each}
      </div>

      {#each OAUTH_STEPS.filter((s) => s.step === activeOauthStep) as cur}
        <div bind:this={packetEl} class="oauth-stage note-sky">
          <div class="oauth-route font-mono">
            <span class="wn-badge">{cur.from}</span>
            <span>──────▶</span>
            <span class="wn-badge note-yellow">{cur.to}</span>
          </div>
          <p class="oauth-msg"><strong>Bước {cur.step}:</strong> {cur.text}</p>
          <p class="oauth-dev"><strong>Góc nhìn Dev:</strong> {cur.devHint}</p>
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  .diagram-studio {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
    border: 1.5px solid #D4D4D8;
    box-shadow: none;
    padding: 1.4rem 1.55rem;
  }

  .studio-pill {
    padding: 0.36rem 0.8rem;
    border-radius: 99px;
    border: 1px solid #D4D4D8;
    background: #FFFFFF;
    color: var(--ink-secondary);
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
  }

  .studio-pill:hover {
    border-color: var(--ink);
    color: var(--ink);
  }

  .studio-pill.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #FFFFFF;
  }

  .studio-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .studio-head h2 {
    font-size: 1.5rem;
  }

  .sub {
    margin: 0.2rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.88rem;
  }

  .studio-tabs {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .uf-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .uf-svg {
    width: 100%;
    height: auto;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: #FAFAFA;
  }

  .svg-node {
    cursor: pointer;
  }

  .node-title {
    font-size: 13px;
    font-weight: 700;
    fill: #18181B;
  }

  .node-sub {
    font-size: 10.5px;
    fill: #52525B;
  }

  .edge-label {
    font-size: 10.5px;
    font-weight: 600;
    fill: #52525B;
  }

  .node-inspector {
    padding: 0.85rem 1rem;
    box-shadow: var(--shadow-ink);
  }

  .insp-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-bottom: 0.35rem;
  }

  .node-inspector p {
    margin: 0;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .erd-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1rem;
  }

  .erd-card {
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    box-shadow: var(--shadow-ink);
    padding: 0.95rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .erd-card h3 {
    font-size: 1.2rem;
    border-bottom: 1.5px dashed rgba(24, 24, 27, 0.25);
    padding-bottom: 0.35rem;
  }

  .erd-fields {
    margin: 0;
    padding-left: 1.1rem;
    font-size: 0.78rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .erd-note {
    margin: 0;
    font-size: 0.84rem;
    color: var(--ink-secondary);
  }

  .oauth-flow {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .oauth-steps-bar {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .oauth-stage {
    padding: 1rem 1.2rem;
    border: 1px solid rgba(24, 24, 27, 0.22);
    border-radius: var(--radius-sketch-sm);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .oauth-route {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
    font-weight: 700;
  }

  .oauth-msg {
    margin: 0;
    font-size: 0.95rem;
    line-height: 1.55;
  }

  .oauth-dev {
    margin: 0;
    font-size: 0.85rem;
    color: var(--ink-secondary);
    line-height: 1.5;
  }
</style>
