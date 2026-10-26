import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { solveTwoBone } from '../src/render/ik.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

describe('두 마디 IK (팔다리 관절)', () => {
  it('닿는 거리면 끝이 목표에 닿고 두 마디 길이가 유지된다', () => {
    const root = v(0.23, 1.4, 0);
    const target = v(0.35, 1.35, -0.55);
    const mid = v();
    const end = v();
    solveTwoBone(root, target, 0.3, 0.29, v(0.5, -0.6, 0.6).normalize(), mid, end);
    expect(end.distanceTo(target)).toBeLessThan(1e-6);
    expect(root.distanceTo(mid)).toBeCloseTo(0.3, 6);
    expect(mid.distanceTo(end)).toBeCloseTo(0.29, 6);
  });

  it('가운데 관절은 pole 쪽으로 굽는다 (무릎은 앞으로)', () => {
    const mid = v();
    const end = v();
    solveTwoBone(v(0, 0.9, 0), v(0, 0.1, 0), 0.44, 0.42, v(0, 0, -1), mid, end);
    expect(mid.z).toBeLessThan(-0.05);
  });

  it('닿지 않는 거리면 그 방향으로 쭉 뻗는다 (길이는 그대로)', () => {
    const mid = v();
    const end = v();
    const root = v(0, 0, 0);
    solveTwoBone(root, v(0, 0, -5), 0.3, 0.3, v(0, -1, 0), mid, end);
    expect(root.distanceTo(end)).toBeCloseTo(0.6, 3);
    expect(end.z).toBeLessThan(0);
    expect(root.distanceTo(mid)).toBeCloseTo(0.3, 6);
  });
});
