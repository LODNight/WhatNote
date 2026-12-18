<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import gsap from 'gsap';
  import { STUDY_TRACKS, type StudyTrack } from '../../lib/study-roadmap';

  let {
    activeTrackId = null,
    paused = false,
    completedLessons = {},
    onSelectTrack
  }: {
    activeTrackId: string | null;
    paused?: boolean;
    completedLessons: Record<string, boolean>;
    onSelectTrack: (track: StudyTrack) => void;
  } = $props();

  let stageEl = $state<HTMLDivElement | null>(null);
  let scrollProgress = $state(0); // 0..1 down the root tree
  let hoveredTrackId = $state<string | null>(null);
  let projectedNodes = $state<
    Array<{
      track: StudyTrack;
      x: number;
      y: number;
      visible: boolean;
      doneCount: number;
      totalCount: number;
    }>
  >([]);

  const stickyBgByIndex = ['note-yellow', 'note-sky', 'note-mint', 'note-lavender', 'note-peach', 'note-rose'];

  // Three.js mutable refs outside $state
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let treeGroup: THREE.Group | null = null;
  let nodeMeshes = new Map<string, { pin: THREE.Mesh; worldPos: THREE.Vector3 }>();
  let rafId = 0;

  // Camera animation targets (starts at bottom root Chặng 1 and grows UPWARD dynamically across all tracks)
  const camTarget = { x: 0, y: -6.0, z: 13.2, lookX: 0, lookY: -5.6 };
  const trackCount = STUDY_TRACKS.length;
  const maxNodeY = -7.2 + (trackCount - 1) * 2.9;
  const stemTopY = Math.max(9.4, maxNodeY + 2.4);
  const maxCamY = Math.max(6.2, maxNodeY - 1.1);

  function getTrackWorldPos(index0: number, side: 'left' | 'right'): THREE.Vector3 {
    const y = -7.2 + index0 * 2.9;
    const x = side === 'right' ? 2.55 : -2.55;
    const z = index0 % 2 === 0 ? 0.35 : -0.2;
    return new THREE.Vector3(x, y, z);
  }

  function updateCameraForState(trackId: string | null, progress: number) {
    if (trackId) {
      const track = STUDY_TRACKS.find((t) => t.id === trackId);
      if (!track) return;
      const pos = getTrackWorldPos(track.index - 1, track.side);
      // Zoom right into the chosen branch and shift it neatly to the RIGHT edge of screen
      gsap.to(camTarget, {
        x: pos.x - 2.35,
        y: pos.y,
        z: 6.2,
        lookX: pos.x - 2.15,
        lookY: pos.y,
        duration: 0.85,
        ease: 'power3.out',
        overwrite: true
      });
    } else {
      // Overview scroll climbs UPWARD from Chặng 1 (bottom) -> top track
      const yPos = -6.0 + progress * (maxCamY - -6.0);
      gsap.to(camTarget, {
        x: 0,
        y: yPos,
        z: 13.2,
        lookX: 0,
        lookY: yPos + 0.35,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: true
      });
    }
  }

  $effect(() => {
    const tid = activeTrackId;
    const prog = scrollProgress;
    updateCameraForState(tid, prog);
  });

  function handleWheelOnTree(e: WheelEvent) {
    if (activeTrackId) return; // When zoomed in, LessonReel handles wheel
    e.preventDefault();
    // Natural physical direction: scroll UP (deltaY < 0) climbs UP the tree (Chặng 1 -> 6);
    // scroll DOWN (deltaY > 0) moves DOWN toward the roots (Chặng 6 -> 1).
    const next = Math.max(0, Math.min(1, scrollProgress - e.deltaY * 0.00075));
    scrollProgress = next;
  }

  function jumpScrollTo(index0: number) {
    scrollProgress = Math.min(1, Math.max(0, index0 / Math.max(1, STUDY_TRACKS.length - 1)));
  }

  onMount(() => {
    if (!stageEl) return;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfafafa);

    const width = stageEl.clientWidth || 1000;
    const height = stageEl.clientHeight || 620;

    camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(camTarget.x, camTarget.y, camTarget.z);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    stageEl.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 0.6);
    dir.position.set(5, 10, 12);
    scene.add(dir);

    treeGroup = new THREE.Group();
    scene.add(treeGroup);

    // 1. Main Organic Winding Root Stem growing BOTTOM -> TOP
    const stemPoints = [
      new THREE.Vector3(-0.1, -9.8, 0),
      new THREE.Vector3(0.24, -7.2, 0.08),
      new THREE.Vector3(-0.3, -4.0, -0.08),
      new THREE.Vector3(0.38, -0.5, 0.12),
      new THREE.Vector3(-0.32, 2.8, -0.1),
      new THREE.Vector3(0.34, 6.2, 0.14),
      new THREE.Vector3(-0.12, 9.4, 0)
    ];
    if (stemTopY > 9.4) {
      stemPoints.push(new THREE.Vector3(0.18, stemTopY, 0.06));
    }
    const stemCurve = new THREE.CatmullRomCurve3(stemPoints);
    const stemGeo = new THREE.TubeGeometry(stemCurve, Math.max(96, trackCount * 16), 0.11, 10, false);
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.55,
      metalness: 0.08
    });
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    treeGroup.add(stemMesh);

    // 2. Organic Branches sprouting UPWARD + Glowing Track Nodes
    const raycastTargets: THREE.Object3D[] = [];

    for (const track of STUDY_TRACKS) {
      const idx0 = track.index - 1;
      const nodePos = getTrackWorldPos(idx0, track.side);
      // Anchor slightly below the node so each branch sprouts upward organically
      const anchorY = nodePos.y - 0.75;
      const tParam = Math.min(0.94, Math.max(0.06, (anchorY + 9.8) / (stemTopY + 9.8)));
      const stemAnchor = stemCurve.getPointAt(tParam);

      const midX = (stemAnchor.x + nodePos.x) * 0.52;
      const midY = (stemAnchor.y + nodePos.y) * 0.5 + 0.15;
      const branchCurve = new THREE.CatmullRomCurve3([
        stemAnchor,
        new THREE.Vector3(midX, midY, nodePos.z * 0.6),
        nodePos
      ]);
      const branchGeo = new THREE.TubeGeometry(branchCurve, 32, 0.068, 8, false);
      const branchMat = new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        roughness: 0.5
      });
      treeGroup.add(new THREE.Mesh(branchGeo, branchMat));

      // Small crisp 3D push-pin anchor at the branch tip (the sticky note pins directly onto this point)
      const pinGeo = new THREE.SphereGeometry(0.16, 18, 18);
      const pinMat = new THREE.MeshStandardMaterial({
        color: track.hex,
        roughness: 0.35,
        metalness: 0.1
      });
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.copy(nodePos);
      pin.userData = { trackId: track.id };
      treeGroup.add(pin);
      raycastTargets.push(pin);

      nodeMeshes.set(track.id, { pin, worldPos: nodePos });
    }

    // Subtle floating notebook dust particles
    const pCount = 70;
    const pPositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i += 1) {
      pPositions[i * 3] = (Math.random() - 0.5) * 14;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1.5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xa1a1aa, size: 0.09, transparent: true, opacity: 0.55 });
    treeGroup.add(new THREE.Points(pGeo, pMat));

    // Raycast click on 3D orbs
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const domEl = renderer.domElement;

    const onClick = (e: MouseEvent) => {
      if (!camera) return;
      const rect = domEl.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        const tid = hits[0].object.userData?.trackId as string | undefined;
        const found = STUDY_TRACKS.find((t) => t.id === tid);
        if (found) onSelectTrack(found);
      }
    };

    domEl.addEventListener('click', onClick);

    const ro = new ResizeObserver(() => {
      if (!stageEl || !camera || !renderer) return;
      const w = stageEl.clientWidth || 1000;
      const h = stageEl.clientHeight || 620;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(stageEl);

    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (paused || !renderer || !scene || !camera || !stageEl) return;

      const elapsed = clock.getElapsedTime();
      camera.position.set(camTarget.x, camTarget.y, camTarget.z);
      camera.lookAt(camTarget.lookX, camTarget.lookY, 0);

      // Gentle breathing animation on orbs & project 3D coords -> 2D screen labels
      const w = stageEl.clientWidth || 1000;
      const h = stageEl.clientHeight || 620;
      const nextProjected: typeof projectedNodes = [];

      for (const track of STUDY_TRACKS) {
        const entry = nodeMeshes.get(track.id);
        if (!entry) continue;
        const isSelected = activeTrackId === track.id;
        const isHovered = hoveredTrackId === track.id;

        const pulse = isSelected || isHovered ? 1.35 : 1 + Math.sin(elapsed * 2 + track.index) * 0.06;
        entry.pin.scale.setScalar(pulse);

        tmpVec.copy(entry.worldPos).project(camera);
        const sx = (tmpVec.x * 0.5 + 0.5) * w;
        const sy = (-tmpVec.y * 0.5 + 0.5) * h;
        const inView = tmpVec.z < 1 && sx > -120 && sx < w + 120 && sy > -80 && sy < h + 80;

        const doneCount = track.lessons.filter((l) => completedLessons[l.id]).length;
        nextProjected.push({
          track,
          x: Math.round(sx),
          y: Math.round(sy),
          visible: inView,
          doneCount,
          totalCount: track.lessons.length
        });
      }

      projectedNodes = nextProjected;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener('click', onClick);
      nodeMeshes.clear();
      renderer?.dispose();
      if (domEl.parentNode) domEl.parentNode.removeChild(domEl);
    };
  });
</script>

<div
  class="tree-viewport"
  class:is-zoomed={activeTrackId !== null}
  onwheel={handleWheelOnTree}
  data-testid="skill-tree-viewport"
>
  <div bind:this={stageEl} class="tree-canvas" data-testid="skill-tree-canvas"></div>

  <!-- Sticky-Note Cards Pinned Directly Onto Each 3D Branch Tip -->
  {#if !activeTrackId}
    <div class="node-overlay">
      {#each projectedNodes as item (item.track.id)}
        {#if item.visible}
          <button
            type="button"
            class="tree-sticky-note {stickyBgByIndex[(item.track.index - 1) % stickyBgByIndex.length]}"
            style="left: {item.x}px; top: {item.y}px; --node-color: {item.track.color}; --rot: {item.track.side === 'right' ? '1.6deg' : '-1.6deg'};"
            onmouseenter={() => (hoveredTrackId = item.track.id)}
            onmouseleave={() => (hoveredTrackId = null)}
            onclick={() => onSelectTrack(item.track)}
            data-testid="tree-node-{item.track.id}"
          >
            <span class="sticky-pin" style="background: {item.track.color};" aria-hidden="true"></span>
            <div class="node-top">
              <span class="node-pill font-mono" style="background: {item.track.color};">
                Chặng {item.track.index}
              </span>
              <span class="node-prog font-mono">{item.doneCount}/{item.totalCount} bài</span>
            </div>
            <strong>{item.track.title.replace(/^Chặng \d+:\s*/, '')}</strong>
            <span class="node-sub">{item.track.subtitle}</span>
          </button>
        {/if}
      {/each}
    </div>

    <!-- Scroll Guide & Quick Chapter Rail -->
    <div class="tree-scroll-rail" aria-label="Điều hướng nhanh {STUDY_TRACKS.length} chặng">
      <div class="rail-hint">Cuộn lên để leo ngọn cây ↑</div>
      <div class="rail-dots">
        {#each STUDY_TRACKS as track, idx}
          <button
            type="button"
            class="rail-dot"
            style="--dot-c: {track.color};"
            title={track.title}
            onclick={() => jumpScrollTo(idx)}
          >
            {track.index}
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .tree-viewport {
    position: relative;
    width: 100%;
    height: clamp(560px, 76vh, 780px);
    border: 2px solid var(--ink);
    border-radius: var(--radius-sketch);
    box-shadow: var(--shadow-ink-lg);
    overflow: hidden;
    background: #FAFAFA;
  }

  .tree-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .node-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }

  .tree-sticky-note {
    position: absolute;
    pointer-events: auto;
    width: 248px;
    padding: 0.9rem 0.95rem 0.8rem;
    border: 1.5px solid var(--ink);
    border-radius: 4px 12px 6px 10px / 10px 4px 12px 6px;
    box-shadow: 3px 4px 0px #18181B, 0 8px 18px rgba(24, 24, 27, 0.12);
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    transform: translate(-50%, -50%) rotate(var(--rot, 0deg));
    transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
  }

  .tree-sticky-note:hover {
    transform: translate(-50%, -54%) rotate(0deg) scale(1.04);
    border-color: var(--node-color);
    box-shadow: 5px 6px 0px var(--node-color), 0 12px 24px rgba(24, 24, 27, 0.18);
    z-index: 5;
  }

  .sticky-pin {
    position: absolute;
    top: -7px;
    left: 50%;
    transform: translateX(-50%);
    width: 13px;
    height: 13px;
    border-radius: 50%;
    border: 1.5px solid var(--ink);
    box-shadow: 1px 1px 0px var(--ink);
  }

  .node-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
  }

  .node-pill {
    color: #FFFFFF;
    font-size: 0.7rem;
    font-weight: 700;
    padding: 0.1rem 0.48rem;
    border-radius: 99px;
  }

  .node-prog {
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--ink-secondary);
  }

  .tree-sticky-note strong {
    font-family: var(--font-hand);
    font-size: 1.28rem;
    color: var(--ink);
    line-height: 1.18;
  }

  .node-sub {
    font-size: 0.78rem;
    color: var(--ink-secondary);
    line-height: 1.35;
  }

  .tree-scroll-rail {
    position: absolute;
    right: 1rem;
    bottom: 1rem;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.4rem;
    z-index: 10;
  }

  .rail-hint {
    font-size: 0.76rem;
    font-weight: 600;
    background: var(--note-yellow);
    border: 1.5px solid var(--ink);
    padding: 0.25rem 0.6rem;
    border-radius: 99px;
    box-shadow: var(--shadow-ink);
  }

  .rail-dots {
    display: flex;
    gap: 0.3rem;
  }

  .rail-dot {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1.5px solid var(--ink);
    background: #FFFFFF;
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: 0.78rem;
    cursor: pointer;
    box-shadow: 1px 1px 0px #18181B;
  }

  .rail-dot:hover {
    background: var(--dot-c);
    color: #FFFFFF;
  }

  @media (max-width: 760px) {
    .tree-sticky-note {
      width: 175px;
      padding: 0.65rem 0.7rem 0.6rem;
    }
    .tree-sticky-note strong {
      font-size: 1.05rem;
    }
    .node-sub {
      display: none;
    }
  }
</style>
