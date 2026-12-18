import { describe, expect, it } from 'vitest';
import {
  buildBasicCodeSnippet,
  describeFovIntuition,
  describeMaterialIntuition,
  estimateDrawCalls,
  estimateGeometryStats
} from './threejs-lab-math';

describe('threejs-lab-math', () => {
  it('computes triangle estimates that grow with segment density', () => {
    const lowBox = estimateGeometryStats('box', 1);
    const highBox = estimateGeometryStats('box', 4);
    expect(lowBox.triangles).toBe(12);
    expect(highBox.triangles).toBe(192);
    expect(highBox.triangles).toBeGreaterThan(lowBox.triangles);

    const sphere = estimateGeometryStats('sphere', 4);
    expect(sphere.triangles).toBeGreaterThan(100);

    const knot = estimateGeometryStats('torusKnot', 4);
    expect(knot.triangles).toBeGreaterThan(500);
  });

  it('describes camera FOV ranges intuitively', () => {
    expect(describeFovIntuition(28)).toContain('Tele');
    expect(describeFovIntuition(45)).toContain('tự nhiên');
    expect(describeFovIntuition(80)).toContain('Góc rộng');
  });

  it('explains material behavior across basic, normal, and PBR standard', () => {
    expect(describeMaterialIntuition('basic', 0.5, 0)).toContain('bỏ qua');
    expect(describeMaterialIntuition('normal', 0.5, 0)).toContain('pháp tuyến');
    expect(describeMaterialIntuition('standard', 0.2, 0.9)).toContain('kim loại');
    expect(describeMaterialIntuition('standard', 0.85, 0.05)).toContain('giấy note');
  });

  it('compares draw calls between individual meshes and InstancedMesh', () => {
    const indiv = estimateDrawCalls(120, 'individual');
    const inst = estimateDrawCalls(120, 'instanced');
    expect(indiv.drawCalls).toBe(120);
    expect(indiv.savingPercent).toBe(0);
    expect(inst.drawCalls).toBe(1);
    expect(inst.savingPercent).toBe(99);
  });

  it('builds a live Three.js snippet matching current parameters', () => {
    const code = buildBasicCodeSnippet({
      kind: 'sphere',
      segments: 5,
      wireframe: true,
      fov: 60,
      camZ: 6.5,
      lightIntensity: 1.25,
      rotSpeed: 0.8
    });
    expect(code).toContain('PerspectiveCamera(60,');
    expect(code).toContain('camera.position.z = 6.5;');
    expect(code).toContain('SphereGeometry');
    expect(code).toContain('wireframe: true');
    expect(code).toContain('dt * 0.80');
  });
});
