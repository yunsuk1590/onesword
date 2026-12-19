// 대미지 숫자: 상대를 때린 위치에 숫자가 떠올랐다가 사라진다 (설정 창에서 끌 수 있음)
// 3D 위치를 매 프레임 화면 좌표로 바꿔 HTML 글자를 옮긴다.

import * as THREE from 'three';
import { CONFIG } from '../config.js';

const _v = new THREE.Vector3();

export class DamageNumbers {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.container = container;
    this.enabled = true;
    this.items = [];
  }

  /**
   * @param {THREE.Vector3} position 맞은 위치 (월드 좌표)
   * @param {number} damage
   * @param {{ backAttack?: boolean, guarded?: boolean }} [kind]
   */
  spawn(position, damage, { backAttack = false, guarded = false } = {}) {
    if (!this.enabled || !(damage > 0)) return;
    const el = document.createElement('div');
    el.className = `damage-number${backAttack ? ' back' : ''}${guarded ? ' guarded' : ''}`;
    el.textContent = String(Math.max(1, Math.round(damage)));
    this.container.appendChild(el);
    // 같은 자리에 겹치지 않도록 옆으로 살짝 흩뿌린다
    const pos = position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.2, (Math.random() - 0.5) * 0.3));
    this.items.push({ el, pos, age: 0 });
  }

  /** @param {THREE.Camera} camera 위치·방향이 이번 프레임으로 갱신된 카메라 */
  update(dt, camera) {
    const { lifeMs, riseSpeed } = CONFIG.effects.damageNumber;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.items = this.items.filter((it) => {
      it.age += dt * 1000;
      if (it.age >= lifeMs) {
        it.el.remove();
        return false;
      }
      it.pos.y += riseSpeed * dt;
      _v.copy(it.pos).project(camera);
      const behind = _v.z > 1;
      const t = it.age / lifeMs;
      it.el.style.opacity = behind ? '0' : String(t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4);
      const scale = t < 0.12 ? 0.6 + (t / 0.12) * 0.6 : 1.2 - Math.min(0.2, (t - 0.12) * 0.5);
      it.el.style.transform = `translate(${((_v.x + 1) / 2) * w}px, ${((1 - _v.y) / 2) * h}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      return true;
    });
  }

  clear() {
    for (const it of this.items) it.el.remove();
    this.items = [];
  }
}
