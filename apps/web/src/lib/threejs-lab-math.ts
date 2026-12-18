export type BasicGeometryKind = 'box' | 'sphere' | 'torusKnot';
export type MaterialKind = 'basic' | 'standard' | 'normal';
export type RenderModeKind = 'individual' | 'instanced';

export interface BasicSnippetParams {
  kind: BasicGeometryKind;
  segments: number;
  wireframe: boolean;
  fov: number;
  camZ: number;
  lightIntensity: number;
  rotSpeed: number;
}

/**
 * Estimates vertex-triangle count for the interactive Three.js basic geometry presets
 * and returns a beginner-friendly Vietnamese explanation.
 */
export function estimateGeometryStats(
  kind: BasicGeometryKind,
  segments: number
): { triangles: number; note: string } {
  const seg = Math.max(1, Math.round(segments));

  if (kind === 'box') {
    const triangles = 12 * seg * seg;
    return {
      triangles,
      note: `Hình hộp 6 mặt × ${seg}×${seg} ô × 2 tam giác/ô = ${triangles.toLocaleString('vi-VN')} tam giác.`
    };
  }

  if (kind === 'sphere') {
    const widthSeg = Math.max(6, seg * 4);
    const heightSeg = Math.max(4, seg * 3);
    // SphereGeometry has (heightSeg - 2) quad rings + 2 polar cap triangle rings
    const triangles = widthSeg * 2 + (heightSeg - 2) * widthSeg * 2;
    return {
      triangles,
      note: `Quả cầu (${widthSeg}×${heightSeg} lưới): tăng segments giúp viền tròn mượt hơn nhưng số tam giác tăng theo bình phương.`
    };
  }

  const tubular = Math.max(24, seg * 14);
  const radial = Math.max(6, seg * 2);
  const triangles = tubular * radial * 2;
  return {
    triangles,
    note: `Nút xoắn phức tạp (${tubular}×${radial} lưới): minh họa lý do mô hình chi tiết cao cần giữ segments vừa đủ.`
  };
}

/**
 * Explains how camera Field of View (FOV) affects perspective distortion in plain Vietnamese.
 */
export function describeFovIntuition(fov: number): string {
  if (fov < 35) {
    return `FOV ${fov}° (Ống kính Tele): thu hẹp góc nhìn, vật thể ít méo phối cảnh — hay dùng khi dựng showcase sản phẩm.`;
  }
  if (fov <= 58) {
    return `FOV ${fov}° (Góc nhìn tự nhiên): gần tương đương mắt người/máy ảnh 35–50mm, cân bằng tốt giữa chiều sâu và độ thật.`;
  }
  return `FOV ${fov}° (Góc rộng / GoPro): thấy được không gian rộng hơn nhưng méo mạnh ở rìa khung hình, tạo cảm giác tốc độ.`;
}

/**
 * Explains how Three.js materials react to light, roughness, and metalness.
 */
export function describeMaterialIntuition(
  kind: MaterialKind,
  roughness: number,
  metalness: number
): string {
  if (kind === 'basic') {
    return 'MeshBasicMaterial bỏ qua toàn bộ đèn và bóng đổ — luôn sáng đều 100%, rất nhẹ cho UI/wireframe nhưng thiếu chiều sâu 3D.';
  }
  if (kind === 'normal') {
    return 'MeshNormalMaterial tô màu theo hướng pháp tuyến (X=Đỏ, Y=Lục, Z=Lam) — mẹo kinh điển để kiểm tra mặt lưới bị lật khi debug.';
  }
  const rPct = Math.round(roughness * 100);
  const mPct = Math.round(metalness * 100);
  if (metalness >= 0.7 && roughness <= 0.35) {
    return `MeshStandardMaterial (Nhám ${rPct}%, Kim loại ${mPct}%): bề mặt phản xạ sắc nét như kim loại đánh bóng.`;
  }
  if (roughness >= 0.75 && metalness <= 0.2) {
    return `MeshStandardMaterial (Nhám ${rPct}%, Kim loại ${mPct}%): ánh sáng tán xạ dịu như giấy note nhám hoặc gỗ mộc.`;
  }
  return `MeshStandardMaterial (Nhám ${rPct}%, Kim loại ${mPct}%): vật liệu PBR cân bằng giữa độ lì bề mặt và độ phản chiếu ánh sáng.`;
}

/**
 * Compares GPU draw call counts between individual Meshes and InstancedMesh.
 */
export function estimateDrawCalls(
  count: number,
  mode: RenderModeKind
): { drawCalls: number; savingPercent: number; summary: string } {
  const safeCount = Math.max(1, Math.round(count));
  if (mode === 'instanced') {
    const savingPercent = safeCount > 1 ? Math.round(((safeCount - 1) / safeCount) * 100) : 0;
    return {
      drawCalls: 1,
      savingPercent,
      summary: `InstancedMesh gom toàn bộ ${safeCount} khối vào 1 Draw Call duy nhất (giảm ${savingPercent}% lệnh CPU→GPU).`
    };
  }
  return {
    drawCalls: safeCount,
    savingPercent: 0,
    summary: `Mesh riêng lẻ buộc CPU gửi ${safeCount} Draw Call mỗi khung hình — dễ nghẽn CPU khi số lượng lên hàng trăm.`
  };
}

/**
 * Generates a live, concise Three.js code snippet reflecting the user's current slider values.
 */
export function buildBasicCodeSnippet(params: BasicSnippetParams): string {
  const seg = Math.max(1, Math.round(params.segments));
  const geoLine =
    params.kind === 'box'
      ? `const geo = new THREE.BoxGeometry(1.6, 1.6, 1.6, ${seg}, ${seg}, ${seg});`
      : params.kind === 'sphere'
        ? `const geo = new THREE.SphereGeometry(1.1, ${Math.max(6, seg * 4)}, ${Math.max(4, seg * 3)});`
        : `const geo = new THREE.TorusKnotGeometry(0.85, 0.28, ${Math.max(24, seg * 14)}, ${Math.max(6, seg * 2)});`;

  return [
    `const camera = new THREE.PerspectiveCamera(${Math.round(params.fov)}, aspect, 0.1, 100);`,
    `camera.position.z = ${params.camZ.toFixed(1)};`,
    `light.intensity = ${params.lightIntensity.toFixed(2)};`,
    geoLine,
    `const mat = new THREE.MeshStandardMaterial({ wireframe: ${params.wireframe} });`,
    `const mesh = new THREE.Mesh(geo, mat);`,
    `mesh.rotation.y += dt * ${params.rotSpeed.toFixed(2)};`
  ].join('\n');
}
