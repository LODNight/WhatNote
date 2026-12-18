<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import {
    buildBasicCodeSnippet,
    describeFovIntuition,
    describeMaterialIntuition,
    estimateDrawCalls,
    estimateGeometryStats,
    type BasicGeometryKind,
    type MaterialKind,
    type RenderModeKind
  } from '../../lib/threejs-lab-math';

  type LabLevel = 'basic' | 'intermediate' | 'advanced';

  let activeLevel = $state<LabLevel>('basic');
  let canvasWrap = $state<HTMLDivElement | null>(null);
  let webglError = $state('');

  // Tab 1: Basic — Scene, Camera, Geometry
  let basicKind = $state<BasicGeometryKind>('box');
  let basicSegments = $state(2);
  let basicWireframe = $state(false);
  let basicFov = $state(48);
  let basicCamZ = $state(5.6);
  let basicLightIntensity = $state(1.15);
  let basicRotSpeed = $state(0.65);

  // Tab 2: Intermediate — PBR Materials & Shadows
  const NOTE_PALETTE = [
    { label: 'Vàng note', hex: '#FDE047' },
    { label: 'Xanh mint', hex: '#86EFAC' },
    { label: 'Xanh trời', hex: '#7DD3FC' },
    { label: 'Tím lavender', hex: '#D8B4FE' },
    { label: 'Cam đào', hex: '#FDBA74' },
    { label: 'Hồng phấn', hex: '#FDA4AF' }
  ];
  let matKind = $state<MaterialKind>('standard');
  let matRoughness = $state(0.45);
  let matMetalness = $state(0.15);
  let matColor = $state('#FDE047');
  let shadowEnabled = $state(true);
  let lightAngleDeg = $state(42);

  // Tab 3: Advanced — GPU Draw Calls, DPR & Raycasting
  let instanceCount = $state(120);
  let renderMode = $state<RenderModeKind>('instanced');
  let dprChoice = $state<0.5 | 1 | 2>(1);
  let pickedInfo = $state<{ index: number; x: string; y: string; z: string } | null>(null);

  // Live GPU Telemetry HUD
  let hudTriangles = $state(0);
  let hudDrawCalls = $state(0);
  let hudFps = $state(60);

  // Derived beginner-friendly explanations
  const geoStats = $derived(estimateGeometryStats(basicKind, basicSegments));
  const fovNote = $derived(describeFovIntuition(basicFov));
  const basicCode = $derived(
    buildBasicCodeSnippet({
      kind: basicKind,
      segments: basicSegments,
      wireframe: basicWireframe,
      fov: basicFov,
      camZ: basicCamZ,
      lightIntensity: basicLightIntensity,
      rotSpeed: basicRotSpeed
    })
  );
  const matNote = $derived(describeMaterialIntuition(matKind, matRoughness, matMetalness));
  const drawCallStats = $derived(estimateDrawCalls(instanceCount, renderMode));

  // Three.js mutable refs kept OUTSIDE $state to avoid Svelte proxy overhead on WebGL objects
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let ambientLight: THREE.AmbientLight | null = null;
  let dirLight: THREE.DirectionalLight | null = null;
  let gridHelper: THREE.GridHelper | null = null;

  let basicGroup: THREE.Group | null = null;
  let basicMesh: THREE.Mesh | null = null;

  let pbrGroup: THREE.Group | null = null;
  let pbrMesh: THREE.Mesh | null = null;
  let pbrFloor: THREE.Mesh | null = null;

  let advGroup: THREE.Group | null = null;
  let advInstanced: THREE.InstancedMesh | null = null;
  let advIndividualGroup: THREE.Group | null = null;
  let advHighlightBox: THREE.LineSegments | null = null;
  let advTransforms: Array<{ pos: THREE.Vector3; rot: THREE.Euler; color: number }> = [];

  let rafId = 0;
  let targetRotY = 0.45;
  let targetRotX = 0.25;
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;

  function disposeMeshResources(obj: THREE.Object3D | null) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else if (child.material) {
          child.material.dispose();
        }
      }
    });
  }

  function clearGroup(group: THREE.Group | null) {
    if (!group) return;
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeMeshResources(child);
    }
  }

  function rebuildBasicMesh() {
    if (!basicGroup) return;
    clearGroup(basicGroup);
    basicMesh = null;

    const seg = Math.max(1, Math.round(basicSegments));
    let geo: THREE.BufferGeometry;
    if (basicKind === 'box') {
      geo = new THREE.BoxGeometry(1.75, 1.75, 1.75, seg, seg, seg);
    } else if (basicKind === 'sphere') {
      geo = new THREE.SphereGeometry(1.18, Math.max(6, seg * 4), Math.max(4, seg * 3));
    } else {
      geo = new THREE.TorusKnotGeometry(0.88, 0.28, Math.max(24, seg * 14), Math.max(6, seg * 2));
    }

    const mat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.42,
      metalness: 0.1,
      wireframe: basicWireframe
    });

    basicMesh = new THREE.Mesh(geo, mat);
    basicGroup.add(basicMesh);
  }

  function rebuildPbrScene() {
    if (!pbrGroup) return;
    clearGroup(pbrGroup);
    pbrMesh = null;
    pbrFloor = null;

    const geo = new THREE.TorusKnotGeometry(0.82, 0.28, 96, 20);
    let mat: THREE.Material;
    if (matKind === 'basic') {
      mat = new THREE.MeshBasicMaterial({ color: matColor });
    } else if (matKind === 'normal') {
      mat = new THREE.MeshNormalMaterial();
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: matColor,
        roughness: matRoughness,
        metalness: matMetalness
      });
    }

    pbrMesh = new THREE.Mesh(geo, mat);
    pbrMesh.position.y = 0.55;
    pbrMesh.castShadow = true;
    pbrGroup.add(pbrMesh);

    const floorGeo = new THREE.PlaneGeometry(9.5, 9.5);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f5,
      roughness: 0.92,
      metalness: 0
    });
    pbrFloor = new THREE.Mesh(floorGeo, floorMat);
    pbrFloor.rotation.x = -Math.PI / 2;
    pbrFloor.position.y = -1.15;
    pbrFloor.receiveShadow = true;
    pbrGroup.add(pbrFloor);
  }

  function rebuildAdvancedScene() {
    if (!advGroup) return;
    clearGroup(advGroup);
    advInstanced = null;
    advIndividualGroup = null;
    advHighlightBox = null;
    pickedInfo = null;

    const count = Math.max(12, Math.round(instanceCount));
    const pastelHexes = [0xfde047, 0x86efac, 0x7dd3fc, 0xd8b4fe, 0xfdba74, 0xfda4af];

    // Deterministic spiral-grid layout so user sees changes predictably
    advTransforms = [];
    const cols = Math.ceil(Math.sqrt(count * 1.4));
    const rows = Math.ceil(count / cols);
    const spacing = cols > 14 ? 0.55 : 0.72;

    for (let i = 0; i < count; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = (col - (cols - 1) / 2) * spacing;
      const y = ((rows - 1) / 2 - row) * spacing * 0.88;
      const z = Math.sin(i * 0.7) * 0.65;
      const rot = new THREE.Euler(
        Math.sin(i * 0.4) * 0.2,
        Math.cos(i * 0.5) * 0.25,
        ((i % 5) - 2) * 0.06
      );
      advTransforms.push({
        pos: new THREE.Vector3(x, y, z),
        rot,
        color: pastelHexes[i % pastelHexes.length]
      });
    }

    const noteGeo = new THREE.BoxGeometry(0.42, 0.42, 0.08);

    if (renderMode === 'instanced') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.5,
        metalness: 0.05
      });
      advInstanced = new THREE.InstancedMesh(noteGeo, mat, count);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();

      for (let i = 0; i < count; i += 1) {
        const t = advTransforms[i];
        dummy.position.copy(t.pos);
        dummy.rotation.copy(t.rot);
        dummy.updateMatrix();
        advInstanced.setMatrixAt(i, dummy.matrix);
        col.setHex(t.color);
        advInstanced.setColorAt(i, col);
      }
      advInstanced.instanceMatrix.needsUpdate = true;
      if (advInstanced.instanceColor) advInstanced.instanceColor.needsUpdate = true;
      advGroup.add(advInstanced);
    } else {
      advIndividualGroup = new THREE.Group();
      for (let i = 0; i < count; i += 1) {
        const t = advTransforms[i];
        const m = new THREE.Mesh(
          noteGeo.clone(),
          new THREE.MeshStandardMaterial({
            color: t.color,
            roughness: 0.5,
            metalness: 0.05
          })
        );
        m.position.copy(t.pos);
        m.rotation.copy(t.rot);
        m.userData = { noteIndex: i };
        advIndividualGroup.add(m);
      }
      noteGeo.dispose();
      advGroup.add(advIndividualGroup);
    }

    const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.5, 0.5, 0.14));
    const hlMat = new THREE.LineBasicMaterial({ color: 0x18181b });
    advHighlightBox = new THREE.LineSegments(hlGeo, hlMat);
    advHighlightBox.visible = false;
    advGroup.add(advHighlightBox);
  }

  function resetCurrentTab() {
    if (activeLevel === 'basic') {
      basicKind = 'box';
      basicSegments = 2;
      basicWireframe = false;
      basicFov = 48;
      basicCamZ = 5.6;
      basicLightIntensity = 1.15;
      basicRotSpeed = 0.65;
    } else if (activeLevel === 'intermediate') {
      matKind = 'standard';
      matRoughness = 0.45;
      matMetalness = 0.15;
      matColor = '#FDE047';
      shadowEnabled = true;
      lightAngleDeg = 42;
    } else {
      instanceCount = 120;
      renderMode = 'instanced';
      dprChoice = 1;
      pickedInfo = null;
    }
    targetRotX = 0.25;
    targetRotY = 0.45;
  }

  // Reactive sync effects
  $effect(() => {
    const level = activeLevel;
    if (!basicGroup || !pbrGroup || !advGroup || !gridHelper || !camera) return;

    basicGroup.visible = level === 'basic';
    pbrGroup.visible = level === 'intermediate';
    advGroup.visible = level === 'advanced';
    gridHelper.visible = level === 'basic';

    if (level === 'advanced') {
      camera.fov = 48;
      camera.position.set(0, 0.2, 8.8);
      camera.updateProjectionMatrix();
    } else if (level === 'intermediate') {
      camera.fov = 45;
      camera.position.set(0, 0.65, 5.8);
      camera.updateProjectionMatrix();
    }
  });

  $effect(() => {
    const _k = basicKind;
    const _s = basicSegments;
    const _w = basicWireframe;
    if (basicGroup) rebuildBasicMesh();
  });

  $effect(() => {
    if (!camera || activeLevel !== 'basic') return;
    camera.fov = basicFov;
    camera.position.set(0, 0.35, basicCamZ);
    camera.updateProjectionMatrix();
  });

  $effect(() => {
    if (!dirLight || !ambientLight) return;
    if (activeLevel === 'basic') {
      dirLight.intensity = basicLightIntensity;
      ambientLight.intensity = Math.max(0.2, basicLightIntensity * 0.65);
      dirLight.position.set(4, 6, 5);
    } else if (activeLevel === 'intermediate') {
      dirLight.intensity = 1.4;
      ambientLight.intensity = 0.45;
      const rad = (lightAngleDeg * Math.PI) / 180;
      dirLight.position.set(Math.cos(rad) * 5.2, 5.4, Math.sin(rad) * 5.2);
    } else {
      dirLight.intensity = 1.05;
      ambientLight.intensity = 0.75;
      dirLight.position.set(4, 7, 6);
    }
  });

  $effect(() => {
    const _mk = matKind;
    const _mr = matRoughness;
    const _mm = matMetalness;
    const _mc = matColor;
    if (pbrGroup) rebuildPbrScene();
  });

  $effect(() => {
    const enabled = shadowEnabled;
    if (!renderer || !dirLight) return;
    renderer.shadowMap.enabled = enabled;
    dirLight.castShadow = enabled;
  });

  $effect(() => {
    const _cnt = instanceCount;
    const _mode = renderMode;
    if (advGroup) rebuildAdvancedScene();
  });

  $effect(() => {
    const dpr = dprChoice;
    if (!renderer || !canvasWrap) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(canvasWrap.clientWidth || 640, canvasWrap.clientHeight || 390, false);
  });

  onMount(() => {
    if (!canvasWrap) return;

    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xfafafa);

      const width = canvasWrap.clientWidth || 640;
      const height = canvasWrap.clientHeight || 390;

      camera = new THREE.PerspectiveCamera(basicFov, width / height, 0.1, 100);
      camera.position.set(0, 0.35, basicCamZ);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      renderer.shadowMap.enabled = shadowEnabled;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      canvasWrap.appendChild(renderer.domElement);

      ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
      scene.add(ambientLight);

      dirLight = new THREE.DirectionalLight(0xffffff, basicLightIntensity);
      dirLight.position.set(4, 6, 5);
      dirLight.castShadow = shadowEnabled;
      dirLight.shadow.mapSize.width = 1024;
      dirLight.shadow.mapSize.height = 1024;
      scene.add(dirLight);

      gridHelper = new THREE.GridHelper(10, 12, 0xd4d4d8, 0xe4e4e7);
      gridHelper.position.y = -1.35;
      scene.add(gridHelper);

      basicGroup = new THREE.Group();
      pbrGroup = new THREE.Group();
      advGroup = new THREE.Group();
      pbrGroup.visible = false;
      advGroup.visible = false;
      scene.add(basicGroup, pbrGroup, advGroup);

      rebuildBasicMesh();
      rebuildPbrScene();
      rebuildAdvancedScene();

      // Drag rotate + Raycaster click for Advanced mode
      const domEl = renderer.domElement;
      domEl.style.cursor = 'grab';
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const onPointerDown = (e: PointerEvent) => {
        isDragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
        downX = e.clientX;
        downY = e.clientY;
        domEl.style.cursor = 'grabbing';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        prevX = e.clientX;
        prevY = e.clientY;
        targetRotY += dx * 0.009;
        targetRotX = Math.max(-0.9, Math.min(0.9, targetRotX + dy * 0.009));
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        isDragging = false;
        domEl.style.cursor = 'grab';

        if (
          activeLevel === 'advanced' &&
          camera &&
          advGroup &&
          Math.hypot(e.clientX - downX, e.clientY - downY) < 6
        ) {
          const rect = domEl.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);

          let hitIndex: number | null = null;
          if (renderMode === 'instanced' && advInstanced) {
            const hits = raycaster.intersectObject(advInstanced, false);
            if (hits.length > 0 && hits[0].instanceId !== undefined) {
              hitIndex = hits[0].instanceId;
            }
          } else if (advIndividualGroup) {
            const hits = raycaster.intersectObjects(advIndividualGroup.children, false);
            if (hits.length > 0) {
              hitIndex = hits[0].object.userData?.noteIndex ?? null;
            }
          }

          if (hitIndex !== null && advTransforms[hitIndex] && advHighlightBox) {
            const t = advTransforms[hitIndex];
            advHighlightBox.position.copy(t.pos);
            advHighlightBox.rotation.copy(t.rot);
            advHighlightBox.visible = true;
            pickedInfo = {
              index: hitIndex + 1,
              x: t.pos.x.toFixed(2),
              y: t.pos.y.toFixed(2),
              z: t.pos.z.toFixed(2)
            };
          }
        }
      };

      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const ro = new ResizeObserver(() => {
        if (!canvasWrap || !camera || !renderer) return;
        const w = canvasWrap.clientWidth || 640;
        const h = canvasWrap.clientHeight || 390;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      ro.observe(canvasWrap);

      let lastTime = performance.now();
      let frameAccum = 0;
      let elapsedAccum = 0;

      const animate = (now: number) => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        frameAccum += 1;
        elapsedAccum += dt;
        if (elapsedAccum >= 0.4) {
          hudFps = Math.max(1, Math.round(frameAccum / elapsedAccum));
          frameAccum = 0;
          elapsedAccum = 0;
        }

        if (activeLevel === 'basic' && basicGroup) {
          if (!isDragging && basicRotSpeed > 0) {
            targetRotY += dt * basicRotSpeed;
          }
          basicGroup.rotation.y += (targetRotY - basicGroup.rotation.y) * 0.14;
          basicGroup.rotation.x += (targetRotX - basicGroup.rotation.x) * 0.14;
        } else if (activeLevel === 'intermediate' && pbrMesh) {
          if (!isDragging) targetRotY += dt * 0.45;
          pbrMesh.rotation.y += (targetRotY - pbrMesh.rotation.y) * 0.12;
          pbrMesh.rotation.x += (targetRotX - pbrMesh.rotation.x) * 0.12;
        } else if (activeLevel === 'advanced' && advGroup) {
          advGroup.rotation.y += (targetRotY * 0.45 - advGroup.rotation.y) * 0.1;
          advGroup.rotation.x += (targetRotX * 0.35 - advGroup.rotation.x) * 0.1;
        }

        if (renderer && scene && camera) {
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          hudTriangles = renderer.info.render.triangles;
          hudDrawCalls = renderer.info.render.calls;
        }
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        clearGroup(basicGroup);
        clearGroup(pbrGroup);
        clearGroup(advGroup);
        gridHelper?.dispose();
        renderer?.dispose();
        if (domEl.parentNode) domEl.parentNode.removeChild(domEl);
      };
    } catch (err) {
      webglError = err instanceof Error ? err.message : 'Trình duyệt không hỗ trợ WebGL 3D.';
    }
  });
</script>

<section class="threejs-lab" data-testid="threejs-playground-lab">
  <!-- Level Switcher Bar -->
  <div class="lab-toolbar">
    <div class="level-tabs" role="tablist" aria-label="Cấp độ thực hành Three.js">
      <button
        type="button"
        role="tab"
        aria-selected={activeLevel === 'basic'}
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={activeLevel === 'basic'}
        onclick={() => (activeLevel = 'basic')}
        data-testid="threejs-tab-basic"
      >
        1. Cơ bản (Scene & Camera)
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeLevel === 'intermediate'}
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={activeLevel === 'intermediate'}
        onclick={() => (activeLevel = 'intermediate')}
        data-testid="threejs-tab-intermediate"
      >
        2. Trung cấp (PBR & Đổ bóng)
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeLevel === 'advanced'}
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={activeLevel === 'advanced'}
        onclick={() => (activeLevel = 'advanced')}
        data-testid="threejs-tab-advanced"
      >
        3. Nâng cao (GPU & Raycaster)
      </button>
    </div>

    <button type="button" class="wn-btn wn-btn-sm" onclick={resetCurrentTab}>
      ↺ Đặt lại mặc định
    </button>
  </div>

  <!-- Main 2-Column Lab Layout: Interactive 3D Viewport + Live Controls -->
  <div class="lab-grid">
    <!-- Left: Live Three.js Viewport with Telemetry HUD -->
    <div class="wn-card viewport-card">
      <div class="hud-strip font-mono" data-testid="threejs-hud">
        <span>Triangles: <strong>{hudTriangles.toLocaleString('vi-VN')}</strong></span>
        <span>Draw Calls: <strong data-testid="hud-draw-calls">{hudDrawCalls}</strong></span>
        <span>FOV: <strong>{activeLevel === 'basic' ? basicFov : activeLevel === 'intermediate' ? 45 : 48}°</strong></span>
        <span>FPS: <strong>{hudFps}</strong></span>
      </div>

      {#if webglError}
        <div class="webgl-fallback">{webglError}</div>
      {:else}
        <div bind:this={canvasWrap} class="three-viewport" data-testid="threejs-lab-canvas"></div>
      {/if}

      <p class="viewport-hint">
        {#if activeLevel === 'advanced'}
          Kéo chuột để nghiêng bảng ghim · <strong>Bấm trực tiếp vào 1 tờ note 3D</strong> để thử Raycaster chọn vật thể.
        {:else}
          Kéo chuột trực tiếp trên khung 3D để xoay góc nhìn · Đổi thông số bên phải để thấy GPU vẽ lại ngay lập tức.
        {/if}
      </p>
    </div>

    <!-- Right: Interactive Sliders + Plain-Vietnamese Live Explanation -->
    <aside class="wn-card controls-card">
      {#if activeLevel === 'basic'}
        <h2>Phim trường 3D (Basic)</h2>

        <div class="control-block">
          <span class="wn-label">Hình khối (Geometry)</span>
          <div class="pill-row">
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={basicKind === 'box'}
              onclick={() => (basicKind = 'box')}
              data-testid="geo-btn-box"
            >
              Hộp Note
            </button>
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={basicKind === 'sphere'}
              onclick={() => (basicKind = 'sphere')}
              data-testid="geo-btn-sphere"
            >
              Quả cầu
            </button>
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={basicKind === 'torusKnot'}
              onclick={() => (basicKind = 'torusKnot')}
              data-testid="geo-btn-torusKnot"
            >
              Nút xoắn
            </button>
          </div>
        </div>

        <label class="slider-row">
          <span>Mật độ lưới (Segments): <strong class="font-mono">{basicSegments}</strong></span>
          <input type="range" min="1" max="8" step="1" bind:value={basicSegments} />
        </label>

        <label class="check-row">
          <input type="checkbox" bind:checked={basicWireframe} data-testid="toggle-wireframe" />
          <span>Hiện khung dây tam giác (Wireframe)</span>
        </label>

        <label class="slider-row">
          <span>Góc ống kính FOV: <strong class="font-mono">{basicFov}°</strong></span>
          <input type="range" min="25" max="95" step="1" bind:value={basicFov} data-testid="slider-fov" />
        </label>

        <label class="slider-row">
          <span>Khoảng cách Camera Z: <strong class="font-mono">{basicCamZ.toFixed(1)}</strong></span>
          <input type="range" min="3.8" max="10.5" step="0.1" bind:value={basicCamZ} />
        </label>

        <label class="slider-row">
          <span>Cường độ đèn: <strong class="font-mono">{basicLightIntensity.toFixed(2)}</strong></span>
          <input type="range" min="0" max="2.5" step="0.05" bind:value={basicLightIntensity} />
        </label>

        <label class="slider-row">
          <span>Tốc độ xoay: <strong class="font-mono">{basicRotSpeed.toFixed(2)}</strong></span>
          <input type="range" min="0" max="2.5" step="0.05" bind:value={basicRotSpeed} />
        </label>

        <div class="wn-sticky note-yellow live-note">
          <p>{geoStats.note}</p>
          <p>{fovNote}</p>
        </div>

        <pre class="code-box font-mono"><code>{basicCode}</code></pre>
      {:else if activeLevel === 'intermediate'}
        <h2>Vật liệu PBR & Đổ bóng</h2>

        <div class="control-block">
          <span class="wn-label">Loại Material</span>
          <div class="pill-row">
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={matKind === 'basic'}
              onclick={() => (matKind = 'basic')}
              data-testid="mat-btn-basic"
            >
              Basic
            </button>
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={matKind === 'standard'}
              onclick={() => (matKind = 'standard')}
              data-testid="mat-btn-standard"
            >
              Standard (PBR)
            </button>
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={matKind === 'normal'}
              onclick={() => (matKind = 'normal')}
              data-testid="mat-btn-normal"
            >
              Normal
            </button>
          </div>
        </div>

        <label class="slider-row" class:dimmed={matKind !== 'standard'}>
          <span>Độ nhám (Roughness): <strong class="font-mono">{matRoughness.toFixed(2)}</strong></span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={matRoughness}
            disabled={matKind !== 'standard'}
          />
        </label>

        <label class="slider-row" class:dimmed={matKind !== 'standard'}>
          <span>Độ kim loại (Metalness): <strong class="font-mono">{matMetalness.toFixed(2)}</strong></span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={matMetalness}
            disabled={matKind !== 'standard'}
          />
        </label>

        <div class="control-block">
          <span class="wn-label">Màu giấy note</span>
          <div class="swatch-row">
            {#each NOTE_PALETTE as sw}
              <button
                type="button"
                class="swatch-dot"
                class:active={matColor === sw.hex}
                style="background: {sw.hex};"
                title={sw.label}
                aria-label={sw.label}
                disabled={matKind === 'normal'}
                onclick={() => (matColor = sw.hex)}
              ></button>
            {/each}
          </div>
        </div>

        <label class="check-row">
          <input type="checkbox" bind:checked={shadowEnabled} />
          <span>Bật đổ bóng thật (ShadowMap)</span>
        </label>

        <label class="slider-row">
          <span>Góc chiếu đèn: <strong class="font-mono">{lightAngleDeg}°</strong></span>
          <input type="range" min="0" max="360" step="5" bind:value={lightAngleDeg} />
        </label>

        <div class="wn-sticky note-sky live-note" data-testid="mat-live-note">
          <p>{matNote}</p>
        </div>
      {:else}
        <h2>Tối ưu GPU & Raycaster</h2>

        <label class="slider-row">
          <span>Số tờ note 3D: <strong class="font-mono">{instanceCount}</strong></span>
          <input
            type="range"
            min="12"
            max="400"
            step="12"
            bind:value={instanceCount}
            data-testid="slider-instance-count"
          />
        </label>

        <div class="control-block">
          <span class="wn-label">Chiến lược vẽ GPU</span>
          <div class="pill-row">
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={renderMode === 'individual'}
              onclick={() => (renderMode = 'individual')}
              data-testid="mode-btn-individual"
            >
              Mesh riêng lẻ
            </button>
            <button
              type="button"
              class="wn-btn wn-btn-sm"
              class:wn-btn-primary={renderMode === 'instanced'}
              onclick={() => (renderMode = 'instanced')}
              data-testid="mode-btn-instanced"
            >
              InstancedMesh (Gom lệnh)
            </button>
          </div>
        </div>

        <div class="control-block">
          <span class="wn-label">Độ nét PixelRatio (DPR)</span>
          <div class="pill-row">
            {#each [0.5, 1, 2] as dpr}
              <button
                type="button"
                class="wn-btn wn-btn-sm font-mono"
                class:wn-btn-primary={dprChoice === dpr}
                onclick={() => (dprChoice = dpr as 0.5 | 1 | 2)}
              >
                {dpr}x
              </button>
            {/each}
          </div>
        </div>

        <div class="wn-sticky note-mint live-note" data-testid="draw-call-summary">
          <p>{drawCallStats.summary}</p>
          <p>
            Áp dụng WhatNote: <code>SkillTree3D</code> dùng <code>Raycaster</code> để bấm vào nút chặng, còn khi render hàng trăm thẻ/hạt thì bắt buộc gom bằng <code>InstancedMesh</code>.
          </p>
        </div>

        {#if pickedInfo}
          <div class="wn-sticky note-lavender live-note">
            <p class="font-mono">
              ✓ Raycaster trúng Note #{pickedInfo.index} · tọa độ ({pickedInfo.x}, {pickedInfo.y}, {pickedInfo.z})
            </p>
          </div>
        {:else}
          <p class="pick-placeholder">Chưa chọn khối nào — hãy bấm trực tiếp vào 1 ô màu trên màn hình 3D bên trái.</p>
        {/if}
      {/if}
    </aside>
  </div>
</section>

<style>
  .threejs-lab {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
    max-width: 100%;
  }

  .lab-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    background: var(--paper-card);
    border: 1.5px solid var(--ink);
    border-radius: var(--radius-sketch-sm);
    padding: 0.7rem 0.95rem;
    box-shadow: var(--shadow-ink);
  }

  .level-tabs,
  .pill-row,
  .swatch-row {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .lab-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(290px, 410px);
    gap: 1.25rem;
    align-items: start;
    min-width: 0;
  }

  @media (max-width: 960px) {
    .lab-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .viewport-card,
  .controls-card {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-width: 0;
    max-width: 100%;
  }

  .hud-strip {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.6rem;
    padding: 0.45rem 0.75rem;
    background: var(--paper-subtle);
    border: 1px solid #D4D4D8;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.78rem;
  }

  .three-viewport {
    width: 100%;
    max-width: 100%;
    height: 390px;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    overflow: hidden;
    background: #FAFAFA;
  }

  :global(.three-viewport canvas) {
    width: 100% !important;
    height: 100% !important;
    display: block;
  }

  @media (max-width: 640px) {
    .three-viewport {
      height: 300px;
    }
  }

  .webgl-fallback {
    padding: 2rem;
    text-align: center;
    background: var(--danger-bg);
    color: var(--danger-ink);
    border-radius: var(--radius-sketch-sm);
  }

  .viewport-hint {
    margin: 0;
    font-size: 0.82rem;
    color: var(--ink-secondary);
    text-align: center;
  }

  .controls-card h2 {
    font-size: 1.55rem;
  }

  .control-block {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .slider-row {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.86rem;
    font-weight: 500;
  }

  .slider-row input[type='range'] {
    width: 100%;
    accent-color: var(--accent);
    cursor: pointer;
  }

  .slider-row.dimmed {
    opacity: 0.48;
  }

  .check-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
  }

  .check-row input[type='checkbox'] {
    width: 17px;
    height: 17px;
    accent-color: var(--accent);
  }

  .swatch-dot {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1.5px solid var(--ink);
    cursor: pointer;
    box-shadow: 1px 1px 0px #18181B;
  }

  .swatch-dot.active {
    outline: 2.5px solid var(--accent);
    outline-offset: 2px;
  }

  .swatch-dot:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .live-note {
    padding: 0.75rem 0.95rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.86rem;
    line-height: 1.5;
  }

  .live-note p {
    margin: 0;
  }

  .pick-placeholder {
    margin: 0;
    font-size: 0.83rem;
    color: var(--ink-secondary);
    font-style: italic;
  }

  .code-box {
    margin: 0;
    padding: 0.75rem 0.85rem;
    background: #18181B;
    color: #F4F4F5;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.76rem;
    line-height: 1.5;
    overflow-x: auto;
    max-width: 100%;
  }
</style>
