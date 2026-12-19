// 설정 창: config.js의 settings 목록으로 화면을 자동 생성한다.
// 값을 바꾸면 즉시 저장·적용된다 (확인 버튼 없음).

import { CONFIG } from '../config.js';

const FORMAT = {
  x: (v) => `${v.toFixed(2)}x`,
  deg: (v) => `${v}°`,
  percent: (v) => `${Math.round(v * 100)}%`,
};

export class SettingsMenu {
  /**
   * @param {import('../game/settingsStore.js').SettingsStore} store
   * @param {{ onChange: (values: Object) => void, onClose: () => void }} handlers
   */
  constructor(store, { onChange, onClose }) {
    this.store = store;
    this.onChange = onChange;
    this.rows = {};
    const rowsEl = document.getElementById('settings-rows');
    for (const def of CONFIG.settings) rowsEl.appendChild(this.#createRow(def));

    document.getElementById('settings-reset').addEventListener('click', () => {
      this.store.reset();
      this.#render();
      this.onChange(this.store.get());
    });
    document.getElementById('settings-back').addEventListener('click', () => onClose());
  }

  /** 화면을 열 때 저장된 값으로 채운다 */
  open() {
    this.#render();
  }

  #createRow(def) {
    const row = document.createElement('div');
    row.className = 'setting-row';
    const name = document.createElement('div');
    name.className = 'setting-name';
    name.innerHTML = `<b></b>${def.hint ? '<small></small>' : ''}`;
    name.querySelector('b').textContent = def.label;
    if (def.hint) name.querySelector('small').textContent = def.hint;
    row.appendChild(name);

    if (def.type === 'toggle') {
      const btn = document.createElement('button');
      btn.className = 'toggle';
      btn.setAttribute('role', 'switch');
      btn.setAttribute('aria-label', def.label);
      btn.addEventListener('click', () => this.#set(def, !this.store.get()[def.key]));
      row.appendChild(btn);
      this.rows[def.key] = { def, render: (v) => {
        btn.textContent = v ? '켜짐' : '꺼짐';
        btn.classList.toggle('on', v);
        btn.setAttribute('aria-checked', String(v));
      } };
    } else {
      const slider = document.createElement('input');
      slider.type = 'range';
      Object.assign(slider, { min: def.min, max: def.max, step: def.step });
      slider.setAttribute('aria-label', def.label);
      const value = document.createElement('span');
      value.className = 'setting-value';
      slider.addEventListener('input', () => this.#set(def, Number(slider.value)));
      row.append(slider, value);
      this.rows[def.key] = { def, render: (v) => {
        slider.value = String(v);
        value.textContent = (FORMAT[def.unit] ?? String)(v);
      } };
    }
    return row;
  }

  #set(def, value) {
    this.store.set(def.key, value);
    const values = this.store.get();
    this.rows[def.key].render(values[def.key]);
    this.onChange(values);
  }

  #render() {
    const values = this.store.get();
    for (const { def, render } of Object.values(this.rows)) render(values[def.key]);
  }
}
