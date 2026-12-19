// 고정 간격 시뮬레이션: 실제로 흐른 시간을 일정한 크기의 스텝으로 나눠 진행한다 (프레임레이트와 무관하게 타이밍 일정)

export class FixedStepper {
  /** @param {number} stepSec 한 스텝의 길이 (초) */
  constructor(stepSec) {
    this.stepSec = stepSec;
    this.accumulator = 0;
  }

  /** 쌓인 시간을 버린다 (라운드 시작 등) */
  reset() {
    this.accumulator = 0;
  }

  /**
   * @param {number} elapsedSec 지난번 이후 흐른 실제 시간 (초)
   * @param {(stepSec: number) => void} simulate
   * @param {{ maxSteps: number, isFrozen?: () => boolean }} options
   *   maxSteps: 한 번에 따라잡는 최대 스텝 수 (넘는 시간은 버림) / isFrozen: 히트스톱 중인지 (true면 멈추고 그동안의 시간은 버림)
   * @returns {number} 진행한 스텝 수
   */
  advance(elapsedSec, simulate, { maxSteps, isFrozen = () => false }) {
    if (isFrozen()) {
      this.accumulator = 0;
      return 0;
    }
    this.accumulator += elapsedSec;
    let steps = 0;
    while (this.accumulator >= this.stepSec && steps < maxSteps && !isFrozen()) {
      this.accumulator -= this.stepSec;
      steps++;
      simulate(this.stepSec);
    }
    if (steps >= maxSteps && this.accumulator >= this.stepSec) this.accumulator = 0;
    return steps;
  }
}
