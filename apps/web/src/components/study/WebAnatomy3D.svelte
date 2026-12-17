<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import gsap from 'gsap';
  import { ANATOMY_LAYERS, type AnatomyLayerInfo } from '../../lib/study-data';

  let canvasWrap = $state<HTMLDivElement | null>(null);
  let selectedId = $state<string>('header');
  let explodeAmount = $state<number>(65); // 0..100
  let autoRotate = $state<boolean>(false);
  let webglError = $state<string>('');

  const selectedLayer = $derived<AnatomyLayerInfo>(
    ANATOMY_LAYERS.find((l) => l.id === selectedId) ?? ANATOMY_LAYERS[0]
  );

  // Three.js mutable refs (kept outside $state so Svelte never proxies WebGL objects)
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let rootGroup: THREE.Group | null = null;
  let layerMeshes = new Map<string, { group: THREE.Group; mesh: THREE.Mesh; baseZ: number }>();
  let rafId = 0;

  let targetRotY = -0.38;
  let targetRotX = 0.28;
  let isDragging = false;
  let prevPointerX = 0;
  let prevPointerY = 0;

  function createLabelTexture(title: string, tag: string, accentHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;

    // Soft tinted card surface
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);

    // Accent header strip
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, c.width, 34);

    // Subtle border
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

    // Tag pill text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(tag, 20, 24);

    // Main title
    ctx.fillStyle = '#18181B';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(title, 22, 96);

    // Wireframe skeleton hint bars
    ctx.fillStyle = '#E4E4E7';
    ctx.fillRect(22, 122, 340, 14);
    ctx.fillRect(22, 148, 220, 14);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function applyExplode(percent: number, duration = 0.45) {
    const factor = percent / 100;
    for (const layer of ANATOMY_LAYERS) {
      const entry = layerMeshes.get(layer.id);
      if (!entry) continue;
      const isSelected = layer.id === selectedId;
      // Base webpage sits on z=0; when exploded, layers spread along Z by zLevel
      const spreadZ = layer.id === 'modal'
        ? 0.25 + factor * 2.9
        : (layer.zLevel - 3) * factor * 0.52;
      const highlightBoost = isSelected ? 0.42 : 0;

      gsap.to(entry.group.position, {
        z: spreadZ + highlightBoost,
        duration,
        ease: 'power3.out'
      });

      const targetScale = isSelected ? 1.04 : 1.0;
      gsap.to(entry.group.scale, {
        x: targetScale,
        y: targetScale,
        z: targetScale,
        duration: 0.35,
        ease: 'power2.out'
      });

      const mat = entry.mesh.material as THREE.MeshStandardMaterial[];
      if (Array.isArray(mat) && mat[4]) {
        gsap.to(mat[4], {
          opacity: isSelected ? 1 : 0.88,
          duration: 0.25
        });
      }
    }
  }

  function selectLayer(id: string) {
    selectedId = id;
    applyExplode(explodeAmount, 0.45);
  }

  function setCameraPreset(preset: 'iso' | 'flat' | 'side') {
    autoRotate = false;
    const targets = {
      iso: { rx: 0.28, ry: -0.45 },
      flat: { rx: 0, ry: 0 },
      side: { rx: 0.14, ry: -1.05 }
    }[preset];

    if (rootGroup) {
      const proxy = { rx: targetRotX, ry: targetRotY };
      gsap.to(proxy, {
        rx: targets.rx,
        ry: targets.ry,
        duration: 0.7,
        ease: 'power3.out',
        onUpdate: () => {
          targetRotX = proxy.rx;
          targetRotY = proxy.ry;
        }
      });
    }
  }

  $effect(() => {
    const pct = explodeAmount;
    const _sel = selectedId;
    if (layerMeshes.size > 0) {
      applyExplode(pct, 0.35);
    }
  });

  onMount(() => {
    if (!canvasWrap) return;

    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xfafafa);

      const width = canvasWrap.clientWidth || 640;
      const height = canvasWrap.clientHeight || 420;

      camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.1, 15.4);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      canvasWrap.appendChild(renderer.domElement);

      // Clean studio lighting
      const ambient = new THREE.AmbientLight(0xffffff, 0.85);
      scene.add(ambient);
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.55);
      dirLight.position.set(6, 10, 12);
      scene.add(dirLight);

      rootGroup = new THREE.Group();
      scene.add(rootGroup);

      // Subtle browser frame backplate (the DOM viewport canvas)
      const frameGeo = new THREE.BoxGeometry(8.1, 9.2, 0.12);
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0xf4f4f5,
        roughness: 0.9
      });
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.position.set(0, 0, -0.55);
      const frameEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(frameGeo),
        new THREE.LineBasicMaterial({ color: 0x18181b })
      );
      frameMesh.add(frameEdges);
      rootGroup.add(frameMesh);

      // Create each anatomical webpage layer as a 3D slab
      const raycastTargets: THREE.Object3D[] = [];

      for (const layer of ANATOMY_LAYERS) {
        const g = new THREE.Group();
        g.position.set(layer.x, layer.y, 0);

        const geo = new THREE.BoxGeometry(layer.w, layer.h, 0.18);
        const sideMat = new THREE.MeshStandardMaterial({
          color: layer.hex,
          roughness: 0.45
        });
        const faceTex = createLabelTexture(layer.name, layer.tag, layer.color);
        const frontMat = new THREE.MeshStandardMaterial({
          map: faceTex,
          transparent: true,
          opacity: 0.96,
          roughness: 0.35
        });

        const materials = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
        const mesh = new THREE.Mesh(geo, materials);
        mesh.userData = { layerId: layer.id };

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({ color: 0x18181b })
        );
        mesh.add(edges);
        g.add(mesh);
        rootGroup.add(g);
        raycastTargets.push(mesh);

        layerMeshes.set(layer.id, { group: g, mesh, baseZ: 0 });
      }

      // Initial smooth entrance animation with GSAP
      rootGroup.rotation.set(0.1, -0.9, 0);
      applyExplode(explodeAmount, 0.75);

      // Raycaster for direct 3D click selection
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const domEl = renderer.domElement;
      domEl.style.cursor = 'grab';

      const onPointerDown = (e: PointerEvent) => {
        isDragging = true;
        autoRotate = false;
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
        downX = e.clientX;
        downY = e.clientY;
        domEl.style.cursor = 'grabbing';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - prevPointerX;
        const dy = e.clientY - prevPointerY;
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
        targetRotY += dx * 0.008;
        targetRotX = Math.max(-0.85, Math.min(0.85, targetRotX + dy * 0.008));
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        isDragging = false;
        domEl.style.cursor = 'grab';
        // Treat tiny movement as a click -> raycast select 3D layer
        if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && camera) {
          const rect = domEl.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(raycastTargets, false);
          if (hits.length > 0) {
            const hitId = hits[0].object.userData?.layerId as string | undefined;
            if (hitId) selectLayer(hitId);
          }
        }
      };

      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const ro = new ResizeObserver(() => {
        if (!canvasWrap || !camera || !renderer) return;
        const w = canvasWrap.clientWidth || 640;
        const h = canvasWrap.clientHeight || 420;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(canvasWrap);

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        if (rootGroup) {
          if (autoRotate && !isDragging) {
            targetRotY += 0.005;
          }
          rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.1;
          rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.1;
        }
        if (renderer && scene && camera) {
          renderer.render(scene, camera);
        }
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        layerMeshes.clear();
        renderer?.dispose();
        if (domEl.parentNode) domEl.parentNode.removeChild(domEl);
      };
    } catch (err) {
      webglError = err instanceof Error ? err.message : 'Trình duyệt không hỗ trợ WebGL 3D.';
    }
  });
</script>

<section class="anatomy-wrap">
  <div class="anatomy-toolbar">
    <div class="slider-group">
      <label class="wn-label" for="explodeSlider">
        Tách lớp 3D (z-index): <strong class="font-mono">{explodeAmount}%</strong>
      </label>
      <input
        id="explodeSlider"
        type="range"
        min="0"
        max="100"
        step="1"
        bind:value={explodeAmount}
        data-testid="explode-slider"
      />
    </div>

    <div class="preset-btns">
      <button type="button" class="wn-btn wn-btn-sm" onclick={() => setCameraPreset('flat')}>
        Góc 2D phẳng
      </button>
      <button type="button" class="wn-btn wn-btn-sm" onclick={() => setCameraPreset('iso')}>
        Góc 3D chuẩn
      </button>
      <button type="button" class="wn-btn wn-btn-sm" onclick={() => setCameraPreset('side')}>
        Góc nghiêng sâu
      </button>
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={autoRotate}
        onclick={() => (autoRotate = !autoRotate)}
      >
        {autoRotate ? '⏸ Dừng xoay' : '↻ Tự xoay'}
      </button>
    </div>
  </div>

  <div class="anatomy-grid">
    <!-- Left: Interactive Three.js 3D Canvas -->
    <div class="wn-card stage-card">
      <div class="stage-hint">Kéo chuột trên mô hình để xoay 360° · Bấm trực tiếp vào từng lớp để xem giải thích</div>
      {#if webglError}
        <div class="webgl-fallback">{webglError}</div>
      {:else}
        <div bind:this={canvasWrap} class="three-stage" data-testid="three-anatomy-canvas"></div>
      {/if}

      <div class="layer-pills" role="tablist" aria-label="Các lớp cấu trúc trang web">
        {#each ANATOMY_LAYERS as layer}
          <button
            type="button"
            role="tab"
            aria-selected={selectedId === layer.id}
            class="wn-btn wn-btn-sm"
            class:wn-btn-primary={selectedId === layer.id}
            onclick={() => selectLayer(layer.id)}
            data-testid="layer-btn-{layer.id}"
          >
            <span class="pill-dot" style="background: {layer.color};"></span>
            <span>{layer.name}</span>
          </button>
        {/each}
      </div>
    </div>

    <!-- Right: Layer Deep-Dive Explanation Card -->
    <aside class="wn-card info-card" data-testid="anatomy-layer-detail">
      <div class="info-head">
        <span class="wn-badge font-mono" style="background: {selectedLayer.color}; color: #fff; border-color: #18181B;">
          {selectedLayer.tag}
        </span>
        <span class="wn-badge note-yellow font-mono">Lớp #{selectedLayer.zLevel}</span>
      </div>

      <h2>{selectedLayer.name}</h2>

      <div class="info-block">
        <h3>Vai trò trong cấu trúc Web</h3>
        <p>{selectedLayer.role}</p>
      </div>

      <div class="info-block wn-sticky note-mint rule-box">
        <h3>Quy tắc vàng thiết kế (UX)</h3>
        <p>{selectedLayer.uxRule}</p>
      </div>

      <div class="info-block">
        <h3>Cấu trúc HTML ngữ nghĩa mẫu</h3>
        <pre class="code-box font-mono"><code>{selectedLayer.exampleCode}</code></pre>
      </div>
    </aside>
  </div>
</section>

<style>
  .anatomy-wrap {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .anatomy-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
    background: var(--paper-card);
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    padding: 0.75rem 1rem;
    box-shadow: var(--shadow-ink);
  }

  .slider-group {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .slider-group .wn-label {
    margin: 0;
  }

  .slider-group input[type='range'] {
    width: 170px;
    accent-color: var(--accent);
    cursor: pointer;
  }

  .preset-btns {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .anatomy-grid {
    display: grid;
    grid-template-columns: 1.35fr minmax(300px, 410px);
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 960px) {
    .anatomy-grid {
      grid-template-columns: 1fr;
    }
  }

  .stage-card {
    padding: 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .stage-hint {
    font-size: 0.82rem;
    color: var(--ink-secondary);
    text-align: center;
  }

  .three-stage {
    width: 100%;
    height: 430px;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    overflow: hidden;
    background: #FAFAFA;
  }

  .webgl-fallback {
    padding: 2rem;
    text-align: center;
    color: var(--danger-ink);
    background: var(--danger-bg);
    border-radius: var(--radius-sketch-sm);
  }

  .layer-pills {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
    justify-content: center;
  }

  .pill-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    border: 1px solid #18181B;
    display: inline-block;
  }

  .info-card {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .info-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .info-card h2 {
    font-size: 1.75rem;
  }

  .info-block h3 {
    font-size: 1.15rem;
    margin-bottom: 0.3rem;
  }

  .info-block p {
    margin: 0;
    font-size: 0.92rem;
    color: var(--ink-secondary);
  }

  .rule-box {
    padding: 0.85rem 1rem;
    box-shadow: var(--shadow-ink);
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
</style>
