import { describe, it, expect } from 'vitest';
import { FixedStepper } from '../src/game/stepper.js';
import { CONFIG } from '../src/config.js';

const STEP = 1 / CONFIG.sim.stepHz;

describe('FixedStepper', () => {
  it('프레임레이트와 무관하게 흐른 시간만큼 진행한다', () => {
    for (const fps of [30, 60, 144]) {
      const s = new FixedStepper(STEP);
      let simulated = 0;
      for (let i = 0; i < fps * 2; i++) s.advance(1 / fps, (dt) => (simulated += dt), { maxSteps: CONFIG.sim.maxSteps });
      expect(simulated).toBeGreaterThan(2 - STEP * 2);
      expect(simulated).toBeLessThan(2 + STEP);
    }
  });

  it('밀린 시간은 최대 스텝까지만 따라잡고 나머지는 버린다', () => {
    const s = new FixedStepper(STEP);
    expect(s.advance(10, () => {}, { maxSteps: 8 })).toBe(8);
    expect(s.advance(0, () => {}, { maxSteps: 8 })).toBe(0);
  });

  it('히트스톱(봇 대전): 멈춘 순간 바로 서고, 멈춘 동안의 시간은 버린다', () => {
    const s = new FixedStepper(STEP);
    let frozen = false;
    const isFrozen = () => frozen;
    // 세 번째 스텝에서 타격 → 그 프레임의 남은 스텝도 멈춘다
    let n = 0;
    expect(s.advance(STEP * 6, () => (frozen = ++n === 3), { maxSteps: 8, isFrozen })).toBe(3);
    expect(s.advance(0.08, () => {}, { maxSteps: 8, isFrozen })).toBe(0);
    frozen = false;
    expect(s.advance(STEP * 1.5, () => {}, { maxSteps: 8, isFrozen })).toBe(1);
  });

  it('온라인: 창이 잠깐 멈췄다 돌아와도 1초까지는 빠짐없이 따라잡는다', () => {
    const s = new FixedStepper(STEP);
    expect(s.advance(0.5, () => {}, { maxSteps: CONFIG.online.maxSteps })).toBeGreaterThanOrEqual(59);
  });

  it('진행 도중 라운드가 새로 시작돼 쌓인 시간을 버려도 다음 진행이 밀리지 않는다', () => {
    const s = new FixedStepper(STEP);
    s.advance(STEP, () => s.reset(), { maxSteps: 8 });
    expect(s.accumulator).toBe(0);
  });
});
