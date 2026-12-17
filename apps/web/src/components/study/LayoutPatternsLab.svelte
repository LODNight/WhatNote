<script lang="ts">
  import gsap from 'gsap';

  type LabTab = 'box-model' | 'flexbox' | 'grid-patterns' | 'responsive' | 'hierarchy';
  let { initialTab = 'box-model' }: { initialTab?: LabTab } = $props();
  let activeLab = $state<LabTab>('box-model');

  $effect(() => {
    activeLab = initialTab;
  });

  // 1. Box Model state
  let bmMargin = $state(24);
  let bmBorder = $state(4);
  let bmPadding = $state(24);
  let bmBoxSizing = $state<'border-box' | 'content-box'>('border-box');

  // 2. Flexbox state
  let flexDir = $state<'row' | 'column'>('row');
  let flexJustify = $state<'flex-start' | 'center' | 'space-between' | 'space-around'>('space-between');
  let flexAlign = $state<'stretch' | 'flex-start' | 'center' | 'flex-end'>('center');
  let flexGap = $state(12);
  let flexStageEl = $state<HTMLDivElement | null>(null);

  function animateFlexPulse() {
    if (!flexStageEl) return;
    const cards = flexStageEl.querySelectorAll('.flex-demo-item');
    gsap.fromTo(
      cards,
      { scale: 0.92, y: 6 },
      { scale: 1, y: 0, duration: 0.32, stagger: 0.04, ease: 'back.out(1.6)', overwrite: true }
    );
  }

  $effect(() => {
    const _d = flexDir;
    const _j = flexJustify;
    const _a = flexAlign;
    const _g = flexGap;
    if (activeLab === 'flexbox') {
      queueMicrotask(animateFlexPulse);
    }
  });

  // 3. Grid & Eye-Scanning Patterns state
  type PatternKind = 'holy-grail' | 'bento' | 'z-pattern' | 'f-pattern';
  let pattern = $state<PatternKind>('bento');
  let eyePathEl = $state<SVGPathElement | null>(null);

  function animateEyeScan() {
    if (!eyePathEl) return;
    const len = eyePathEl.getTotalLength();
    gsap.fromTo(
      eyePathEl,
      { strokeDasharray: len, strokeDashoffset: len },
      { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut', overwrite: true }
    );
  }

  $effect(() => {
    const p = pattern;
    if (activeLab === 'grid-patterns' && (p === 'z-pattern' || p === 'f-pattern')) {
      queueMicrotask(animateEyeScan);
    }
  });

  // 4. Responsive Simulator state
  type DeviceKind = 'desktop' | 'tablet' | 'mobile';
  let device = $state<DeviceKind>('desktop');
  let respFrameEl = $state<HTMLDivElement | null>(null);

  function selectDevice(next: DeviceKind) {
    device = next;
    if (!respFrameEl) return;
    const targetW = next === 'desktop' ? '100%' : next === 'tablet' ? '72%' : '330px';
    gsap.to(respFrameEl, {
      width: targetW,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: true
    });
  }

  // 5. Visual Hierarchy state
  let useScale = $state(true);
  let useSpacing = $state(true);
  let useContrast = $state(true);

  const labTabs: Array<{ key: LabTab; label: string }> = [
    { key: 'box-model', label: '1. Box Model' },
    { key: 'flexbox', label: '2. Flexbox (1 chiều)' },
    { key: 'grid-patterns', label: '3. Grid & Mắt đọc Z/F' },
    { key: 'responsive', label: '4. Responsive' },
    { key: 'hierarchy', label: '5. Phân cấp thị giác' }
  ];
</script>

<div class="lab-wrap">
  <div class="lab-tabs" role="tablist" aria-label="Phòng Lab bố cục Web">
    {#each labTabs as tab}
      <button
        type="button"
        role="tab"
        aria-selected={activeLab === tab.key}
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={activeLab === tab.key}
        onclick={() => (activeLab = tab.key)}
        data-testid="lab-tab-{tab.key}"
      >
        {tab.label}
      </button>
    {/each}
  </div>

  {#if activeLab === 'box-model'}
    <div class="lab-grid">
      <div class="wn-card controls-card">
        <h2>CSS Box Model</h2>
        <p class="desc">Mọi phần tử trên trang web đều là một <strong>chiếc hộp chữ nhật</strong> gồm 4 lớp từ ngoài vào trong.</p>

        <div class="slider-row">
          <label class="wn-label" for="slMargin">Margin (ngoài viền): <strong class="font-mono">{bmMargin}px</strong></label>
          <input id="slMargin" type="range" min="0" max="48" bind:value={bmMargin} />
        </div>
        <div class="slider-row">
          <label class="wn-label" for="slBorder">Border (đường viền): <strong class="font-mono">{bmBorder}px</strong></label>
          <input id="slBorder" type="range" min="1" max="14" bind:value={bmBorder} />
        </div>
        <div class="slider-row">
          <label class="wn-label" for="slPadding">Padding (khoảng thở trong): <strong class="font-mono">{bmPadding}px</strong></label>
          <input id="slPadding" type="range" min="0" max="48" bind:value={bmPadding} />
        </div>

        <div class="btn-row">
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={bmBoxSizing === 'border-box'} onclick={() => (bmBoxSizing = 'border-box')}>
            border-box (Khuyên dùng)
          </button>
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={bmBoxSizing === 'content-box'} onclick={() => (bmBoxSizing = 'content-box')}>
            content-box
          </button>
        </div>

        <pre class="code-box font-mono"><code>{`.card {\n  box-sizing: ${bmBoxSizing};\n  margin: ${bmMargin}px;\n  border: ${bmBorder}px solid #18181B;\n  padding: ${bmPadding}px;\n}`}</code></pre>
      </div>

      <div class="wn-card preview-card bm-stage">
        <div class="bm-margin-zone" style="padding: {bmMargin}px;">
          <span class="zone-tag tag-margin font-mono">margin: {bmMargin}px</span>
          <div class="bm-border-zone" style="border-width: {bmBorder}px; padding: {bmPadding}px;">
            <span class="zone-tag tag-padding font-mono">padding: {bmPadding}px</span>
            <div class="bm-content-zone">
              <strong>Content (Nội dung)</strong>
              <span class="font-mono">width: 240px</span>
            </div>
          </div>
        </div>
      </div>
    </div>

  {:else if activeLab === 'flexbox'}
    <div class="lab-grid">
      <div class="wn-card controls-card">
        <h2>Flexbox (Bố cục 1 chiều)</h2>
        <p class="desc">Dùng để xếp và căn chỉnh các phần tử trên <strong>1 hàng ngang</strong> hoặc <strong>1 cột dọc</strong> (navbar, thanh nút, thẻ ngắn).</p>

        <div class="ctrl-block">
          <span class="wn-label">flex-direction (Trục chính)</span>
          <div class="btn-row">
            <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={flexDir === 'row'} onclick={() => (flexDir = 'row')}>row (Ngang)</button>
            <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={flexDir === 'column'} onclick={() => (flexDir = 'column')}>column (Dọc)</button>
          </div>
        </div>

        <div class="ctrl-block">
          <span class="wn-label">justify-content (Căn theo trục chính)</span>
          <div class="btn-row">
            {#each ['flex-start', 'center', 'space-between', 'space-around'] as val}
              <button
                type="button"
                class="wn-btn wn-btn-sm"
                class:wn-btn-primary={flexJustify === val}
                onclick={() => (flexJustify = val as typeof flexJustify)}
              >
                {val}
              </button>
            {/each}
          </div>
        </div>

        <div class="ctrl-block">
          <span class="wn-label">align-items (Căn theo trục phụ)</span>
          <div class="btn-row">
            {#each ['stretch', 'flex-start', 'center', 'flex-end'] as val}
              <button
                type="button"
                class="wn-btn wn-btn-sm"
                class:wn-btn-primary={flexAlign === val}
                onclick={() => (flexAlign = val as typeof flexAlign)}
              >
                {val}
              </button>
            {/each}
          </div>
        </div>

        <div class="slider-row">
          <label class="wn-label" for="slGap">gap: <strong class="font-mono">{flexGap}px</strong></label>
          <input id="slGap" type="range" min="0" max="36" bind:value={flexGap} />
        </div>
      </div>

      <div class="wn-card preview-card">
        <div
          bind:this={flexStageEl}
          class="flex-stage"
          style="flex-direction: {flexDir}; justify-content: {flexJustify}; align-items: {flexAlign}; gap: {flexGap}px;"
        >
          <div class="flex-demo-item note-yellow">Item 1</div>
          <div class="flex-demo-item note-mint tall">Item 2<br /><small>Cao hơn</small></div>
          <div class="flex-demo-item note-sky">Item 3</div>
        </div>
        <pre class="code-box font-mono" style="margin-top: 0.85rem;"><code>{`.container {\n  display: flex;\n  flex-direction: ${flexDir};\n  justify-content: ${flexJustify};\n  align-items: ${flexAlign};\n  gap: ${flexGap}px;\n}`}</code></pre>
      </div>
    </div>

  {:else if activeLab === 'grid-patterns'}
    <div class="wn-card">
      <div class="pattern-head">
        <div>
          <h2>Mẫu bố cục kinh điển & Đường quét mắt (Z / F Pattern)</h2>
          <p class="desc">Chọn từng mẫu bên dưới để xem cấu trúc thực tế và hướng mắt người dùng quét trang web.</p>
        </div>
        <div class="btn-row">
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={pattern === 'bento'} onclick={() => (pattern = 'bento')}>Bento Grid</button>
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={pattern === 'holy-grail'} onclick={() => (pattern = 'holy-grail')}>Holy Grail</button>
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={pattern === 'z-pattern'} onclick={() => (pattern = 'z-pattern')}>Z-Pattern (Landing)</button>
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={pattern === 'f-pattern'} onclick={() => (pattern = 'f-pattern')}>F-Pattern (Bài viết)</button>
        </div>
      </div>

      {#if pattern === 'bento'}
        <div class="bento-demo">
          <div class="mock-box note-yellow b-hero"><strong>Hero Feature (2×2)</strong><span>Tâm điểm thị giác lớn nhất</span></div>
          <div class="mock-box note-mint"><strong>KPI 1</strong><span>Số liệu nhanh</span></div>
          <div class="mock-box note-sky"><strong>KPI 2</strong><span>Biểu đồ nhỏ</span></div>
          <div class="mock-box note-peach b-wide"><strong>Banner ngang (2×1)</strong><span>Thông tin phụ trợ</span></div>
        </div>
        <p class="pattern-note"><strong>Bento Grid:</strong> lấy cảm hứng từ hộp cơm Nhật — dùng <code>grid-column: span 2</code> / <code>grid-row: span 2</code> để tạo nhịp điệu to–nhỏ sinh động (rất phổ biến trên Apple, Linear, Dashboard hiện đại).</p>
      {:else if pattern === 'holy-grail'}
        <div class="holygrail-demo">
          <div class="mock-box note-sky hg-head">Header (100%)</div>
          <div class="mock-box note-lavender hg-nav">Sidebar trái (220px)</div>
          <div class="mock-box note-yellow hg-main">Main Content (1fr — tự giãn)</div>
          <div class="mock-box note-peach hg-aside">Phụ lục phải (200px)</div>
          <div class="mock-box note-mint hg-foot">Footer (100%)</div>
        </div>
        <p class="pattern-note"><strong>Holy Grail Layout:</strong> bố cục kinh điển cho ứng dụng quản trị, tài liệu học tập (chính trang Admin & Study của WhatNote đang dùng biến thể của mẫu này).</p>
      {:else if pattern === 'z-pattern'}
        <div class="scan-stage">
          <div class="scan-mock z-mock">
            <div class="scan-bar"><span class="mock-pill note-yellow">1. Logo</span><span class="mock-pill note-sky">2. Menu / Login</span></div>
            <div class="scan-hero"><strong>3. Ảnh sản phẩm & Tiêu đề lớn ở giữa</strong></div>
            <div class="scan-bar"><span class="mock-pill">Lợi ích chính</span><span class="mock-pill note-mint">4. Nút CTA chính →</span></div>
          </div>
          <svg class="scan-svg" viewBox="0 0 600 260" preserveAspectRatio="none" aria-hidden="true">
            <path bind:this={eyePathEl} d="M 50 42 L 540 42 L 70 215 L 540 215" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
        <p class="pattern-note"><strong>Z-Pattern:</strong> mắt quét ngang trên (Logo → Menu), kéo chéo xuống góc dưới trái, rồi chốt ở nút <strong>CTA góc dưới phải</strong>. Lý tưởng cho Landing Page ít chữ.</p>
      {:else}
        <div class="scan-stage">
          <div class="scan-mock f-mock">
            <div class="f-row note-yellow"><strong>1. Tiêu đề bài viết (đọc hết hàng đầu)</strong></div>
            <div class="f-row note-sky" style="width: 72%;"><strong>2. Tiêu đề phụ / đoạn mở đầu (đọc ngắn hơn)</strong></div>
            <div class="f-row" style="width: 45%;">3. Quét dọc lề trái tìm từ khóa...</div>
            <div class="f-row" style="width: 45%;">4. Danh sách bullet & ảnh minh họa</div>
          </div>
          <svg class="scan-svg" viewBox="0 0 600 260" preserveAspectRatio="none" aria-hidden="true">
            <path bind:this={eyePathEl} d="M 18 42 L 540 42 M 18 104 L 410 104 M 18 42 L 18 238" fill="none" stroke="#2563EB" stroke-width="5" stroke-linecap="round" />
          </svg>
        </div>
        <p class="pattern-note"><strong>F-Pattern:</strong> trên trang nhiều chữ (Blog, Tin tức, Kết quả tìm kiếm), người đọc hiếm khi đọc từng từ — hãy đặt ý quan trọng nhất ở <strong>2 dòng đầu</strong> và <strong>đầu mỗi đoạn bên trái</strong>.</p>
      {/if}
    </div>

  {:else if activeLab === 'responsive'}
    <div class="wn-card">
      <div class="pattern-head">
        <div>
          <h2>Mô phỏng Responsive Breakpoints (GSAP Morph)</h2>
          <p class="desc">Bấm chuyển thiết bị để xem cùng một trang web tự co giãn bố cục mượt mà theo chiều rộng màn hình.</p>
        </div>
        <div class="btn-row">
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={device === 'desktop'} onclick={() => selectDevice('desktop')} data-testid="btn-resp-desktop">🖥️ Desktop (≥1024px)</button>
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={device === 'tablet'} onclick={() => selectDevice('tablet')} data-testid="btn-resp-tablet">📱 Tablet (768px)</button>
          <button type="button" class="wn-btn wn-btn-sm" class:wn-btn-primary={device === 'mobile'} onclick={() => selectDevice('mobile')} data-testid="btn-resp-mobile">📲 Mobile (390px)</button>
        </div>
      </div>

      <div class="resp-outer">
        <div bind:this={respFrameEl} class="resp-frame device-{device}">
          <div class="resp-nav">
            <strong>WhatNote</strong>
            {#if device === 'mobile'}
              <span class="wn-badge">☰ Menu</span>
            {:else}
              <span class="resp-links">Trang chủ · Học tập · Liên hệ</span>
            {/if}
          </div>
          <div class="resp-body">
            {#if device === 'desktop'}
              <div class="resp-side note-lavender">Sidebar</div>
            {/if}
            <div class="resp-cards">
              <div class="resp-card note-yellow">Thẻ 1</div>
              <div class="resp-card note-mint">Thẻ 2</div>
              <div class="resp-card note-sky">Thẻ 3</div>
            </div>
          </div>
        </div>
      </div>
    </div>

  {:else}
    <div class="lab-grid">
      <div class="wn-card controls-card">
        <h2>3 Trụ cột Phân cấp thị giác</h2>
        <p class="desc">Thử tắt từng yếu tố bên dưới để thấy ngay vì sao một giao diện trông "nghiệp dư" hay "chuyên nghiệp".</p>

        <label class="toggle-line">
          <input type="checkbox" bind:checked={useScale} />
          <span><strong>Tỷ lệ chữ (Typography Scale):</strong> Tiêu đề to rõ, chữ phụ nhỏ gọn</span>
        </label>
        <label class="toggle-line">
          <input type="checkbox" bind:checked={useSpacing} />
          <span><strong>Khoảng trắng (8px Rhythm):</strong> Tạo khoảng thở giữa các nhóm thông tin</span>
        </label>
        <label class="toggle-line">
          <input type="checkbox" bind:checked={useContrast} />
          <span><strong>Độ tương phản & Điểm nhấn:</strong> 1 màu nút CTA nổi bật duy nhất</span>
        </label>
      </div>

      <div class="wn-card preview-card">
        <article
          class="hier-card"
          class:h-scale={useScale}
          class:h-space={useSpacing}
          class:h-contrast={useContrast}
        >
          <span class="hier-kicker">KHÓA HỌC WEB THỰC CHIẾN</span>
          <h3 class="hier-title">Làm chủ bố cục giao diện trong 7 ngày</h3>
          <p class="hier-body">Hiểu rõ Box Model, Flexbox, CSS Grid và cách sắp đặt khoảng trắng giúp mọi trang web bạn làm đều gọn gàng, dễ đọc.</p>
          <div class="hier-actions">
            <button type="button" class="hier-cta">Bắt đầu học ngay</button>
            <button type="button" class="hier-sec">Xem giáo trình</button>
          </div>
        </article>
      </div>
    </div>
  {/if}
</div>

<style>
  .lab-wrap {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .lab-tabs {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .lab-grid {
    display: grid;
    grid-template-columns: minmax(290px, 390px) 1fr;
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 860px) {
    .lab-grid {
      grid-template-columns: 1fr;
    }
  }

  .controls-card {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .controls-card h2, .pattern-head h2 {
    font-size: 1.55rem;
  }

  .desc {
    margin: 0;
    font-size: 0.9rem;
    color: var(--ink-secondary);
  }

  .slider-row {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .slider-row input[type='range'] {
    width: 100%;
    accent-color: var(--accent);
  }

  .ctrl-block {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .btn-row {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .code-box {
    margin: 0;
    padding: 0.75rem 0.9rem;
    background: #18181B;
    color: #F4F4F5;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.8rem;
    line-height: 1.5;
    overflow-x: auto;
  }

  /* Box Model Demo */
  .bm-stage {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 320px;
    background: var(--paper-subtle);
  }

  .bm-margin-zone {
    position: relative;
    background: #FFEDD5;
    border: 2px dashed #EA580C;
    border-radius: 10px;
    transition: padding 120ms ease;
  }

  .bm-border-zone {
    position: relative;
    background: #DCFCE7;
    border-style: solid;
    border-color: #18181B;
    border-radius: 8px;
    transition: padding 120ms ease, border-width 120ms ease;
  }

  .bm-content-zone {
    width: 220px;
    max-width: 100%;
    padding: 1.25rem;
    background: #DBEAFE;
    border: 1.5px solid #2563EB;
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    text-align: center;
  }

  .zone-tag {
    position: absolute;
    top: 3px;
    left: 6px;
    font-size: 0.68rem;
    font-weight: 700;
  }

  .tag-margin { color: #C2410C; }
  .tag-padding { color: #15803D; }

  /* Flexbox Demo */
  .flex-stage {
    display: flex;
    min-height: 250px;
    padding: 1rem;
    border: 2px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper-subtle);
  }

  .flex-demo-item {
    padding: 0.85rem 1.2rem;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    box-shadow: var(--shadow-ink);
    font-weight: 700;
    text-align: center;
  }

  .flex-demo-item.tall {
    padding-top: 1.45rem;
    padding-bottom: 1.45rem;
  }

  /* Grid & Scan Patterns */
  .pattern-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .bento-demo {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-auto-rows: 92px;
    gap: 0.75rem;
  }

  .b-hero {
    grid-column: span 2;
    grid-row: span 2;
  }

  .b-wide {
    grid-column: span 2;
  }

  .holygrail-demo {
    display: grid;
    grid-template-columns: 160px 1fr 150px;
    grid-template-rows: 52px 170px 52px;
    gap: 0.65rem;
  }

  .hg-head, .hg-foot { grid-column: 1 / -1; }

  .mock-box {
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    font-size: 0.88rem;
    gap: 0.2rem;
  }

  .scan-stage {
    position: relative;
    height: 260px;
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
    overflow: hidden;
    padding: 1.25rem;
  }

  .scan-mock {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .scan-bar {
    display: flex;
    justify-content: space-between;
  }

  .mock-pill {
    padding: 0.45rem 0.9rem;
    border: 1.5px solid var(--ink);
    border-radius: 8px;
    font-weight: 600;
    font-size: 0.86rem;
    background: #FFFFFF;
  }

  .scan-hero {
    text-align: center;
    padding: 1.2rem;
    border: 1.5px dashed var(--line-dashed);
    border-radius: 8px;
  }

  .f-mock {
    gap: 0.6rem;
    justify-content: flex-start;
    padding-left: 1.5rem;
  }

  .f-row {
    padding: 0.6rem 0.9rem;
    border: 1.5px solid var(--ink);
    border-radius: 8px;
    font-size: 0.88rem;
    background: #FFFFFF;
  }

  .scan-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .pattern-note {
    margin: 0.9rem 0 0;
    font-size: 0.9rem;
    color: var(--ink-secondary);
  }

  /* Responsive Simulator */
  .resp-outer {
    display: flex;
    justify-content: center;
    background: var(--paper-subtle);
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
    padding: 1.25rem;
    overflow-x: auto;
  }

  .resp-frame {
    width: 100%;
    border: 2px solid var(--ink);
    border-radius: 12px;
    background: #FFFFFF;
    box-shadow: var(--shadow-ink-lg);
    overflow: hidden;
  }

  .resp-nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.65rem 1rem;
    border-bottom: 1.5px solid var(--ink);
    background: var(--paper);
    font-size: 0.88rem;
  }

  .resp-body {
    display: flex;
    gap: 0.75rem;
    padding: 0.9rem;
  }

  .resp-side {
    width: 130px;
    flex-shrink: 0;
    border: 1.5px solid var(--ink);
    border-radius: 8px;
    padding: 0.8rem;
    font-weight: 700;
    text-align: center;
  }

  .resp-cards {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.65rem;
  }

  .device-tablet .resp-cards {
    grid-template-columns: repeat(2, 1fr);
  }

  .device-mobile .resp-cards {
    grid-template-columns: 1fr;
  }

  .resp-card {
    border: 1.5px solid var(--ink);
    border-radius: 8px;
    padding: 1.4rem 0.8rem;
    text-align: center;
    font-weight: 700;
  }

  /* Visual Hierarchy Demo */
  .toggle-line {
    display: flex;
    align-items: flex-start;
    gap: 0.55rem;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .hier-card {
    border: 1px solid #D4D4D8;
    border-radius: 8px;
    background: #FFFFFF;
    padding: 6px;
    transition: all 220ms ease;
  }

  .hier-card.h-space {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .hier-kicker {
    font-size: 0.9rem;
    color: #52525B;
  }

  .hier-card.h-scale .hier-kicker {
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--accent);
  }

  .hier-title {
    font-family: var(--font-body);
    font-size: 0.95rem;
    font-weight: 500;
    margin: 0;
  }

  .hier-card.h-scale .hier-title {
    font-family: var(--font-hand);
    font-size: 1.85rem;
    font-weight: 700;
  }

  .hier-body {
    font-size: 0.92rem;
    color: #18181B;
    margin: 0;
  }

  .hier-card.h-contrast .hier-body {
    color: var(--ink-secondary);
  }

  .hier-actions {
    display: flex;
    gap: 0.5rem;
  }

  .hier-cta, .hier-sec {
    padding: 0.45rem 0.9rem;
    border: 1px solid #A1A1AA;
    background: #F4F4F5;
    color: #52525B;
    border-radius: 6px;
    cursor: pointer;
  }

  .hier-card.h-contrast .hier-cta {
    background: var(--accent);
    color: #FFFFFF;
    border: 1.5px solid var(--ink);
    box-shadow: var(--shadow-ink);
    font-weight: 700;
  }

  .hier-card.h-contrast .hier-sec {
    background: #FFFFFF;
    color: var(--ink);
    border: 1.5px solid var(--ink);
  }

  @media (max-width: 640px) {
    .bento-demo, .holygrail-demo {
      grid-template-columns: 1fr;
      grid-template-rows: auto;
    }
    .b-hero, .b-wide {
      grid-column: span 1;
      grid-row: span 1;
    }
  }
</style>
