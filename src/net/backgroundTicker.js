// 창이 가려져도 계속 울리는 타이머 (브라우저 전용, 온라인 대전용)
//
// 다른 탭으로 가거나 창이 가려지면 브라우저가 화면 갱신(requestAnimationFrame)을 멈추고 일반 타이머도 1초 간격으로 늦춘다.
// 온라인에서는 "맞는 쪽"이 판정하므로, 내 게임이 멈추면 상대가 때려도 맞지 않는 무적이 된다.
// → 늦춰지지 않는 웹 워커의 타이머로 게임을 계속 진행시킨다.

const WORKER_CODE = 'let id; onmessage = (e) => { clearInterval(id); if (e.data > 0) id = setInterval(() => postMessage(0), e.data); };';

export class BackgroundTicker {
  /**
   * @param {() => void} onTick
   * @param {number} intervalMs
   */
  constructor(onTick, intervalMs) {
    this.onTick = onTick;
    this.intervalMs = intervalMs;
    this.worker = null;
    this.fallback = null;
  }

  start() {
    this.stop();
    try {
      const url = URL.createObjectURL(new Blob([WORKER_CODE], { type: 'text/javascript' }));
      this.worker = new Worker(url);
      URL.revokeObjectURL(url);
      this.worker.onmessage = () => this.onTick();
      this.worker.postMessage(this.intervalMs);
    } catch {
      // 워커를 못 쓰는 환경: 일반 타이머라도 (가려지면 1초 간격으로 느려지지만 멈추지는 않음)
      this.worker = null;
      this.fallback = setInterval(() => this.onTick(), this.intervalMs);
    }
  }

  stop() {
    this.worker?.terminate();
    this.worker = null;
    clearInterval(this.fallback);
    this.fallback = null;
  }
}
