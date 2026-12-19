// 빌드 편집 화면: 캐릭터 색 고르기, 스탯 24칸 분배, 이름 붙여 저장, 저장된 빌드 불러오기·삭제

import { STAT_KEYS, STAT_LABELS, buildTotal, changeStat, setStat, deriveStats, describeStat, validateBuild, defaultBuild } from '../core/stats.js';
import { DEFAULT_BUILD_NAME } from '../game/buildStore.js';
import { CONFIG } from '../config.js';
import { colorToHex, hexToColor } from '../core/color.js';

const STAT_HINTS = {
  attack: '한 번 맞힐 때 대미지',
  defense: '받는 대미지 감소',
  attackSpeed: '후딜레이 감소 — 막히거나 헛쳐도 덜 위험',
  moveSpeed: '이동 속도 — 등 뒤 잡기, 거리 조절',
  range: '칼이 닿는 거리 (칼도 길어짐)',
};

export class BuildEditor {
  /**
   * @param {import('../game/buildStore.js').BuildStore} store
   * @param {{ onClose: () => void, onColorChange?: (color: number) => void }} handlers
   */
  constructor(store, { onClose, onColorChange }) {
    this.store = store;
    this.onClose = onClose;
    this.onColorChange = onColorChange ?? (() => {});
    this.colorRowEl = document.getElementById('color-row');
    this.customColorInput = document.getElementById('color-custom');
    this.nameInput = document.getElementById('build-name');
    this.pointsEl = document.getElementById('build-points');
    this.rowsEl = document.getElementById('build-rows');
    this.msgEl = document.getElementById('build-msg');
    this.listEl = document.getElementById('build-list');
    this.build = defaultBuild();
    this.rows = {};

    this.#createRows();
    this.#createColorRow();
    document.getElementById('build-use').addEventListener('click', () => this.#save(true));
    document.getElementById('build-save').addEventListener('click', () => this.#save(false));
    document.getElementById('build-reset').addEventListener('click', () => {
      this.build = defaultBuild();
      this.#render();
    });
    document.getElementById('build-back').addEventListener('click', () => this.onClose());
  }

  /** 화면을 열 때 현재 선택된 빌드로 채운다 */
  open() {
    const current = this.store.getCurrent();
    this.build = { ...current.stats };
    this.nameInput.value = current.name === DEFAULT_BUILD_NAME ? '' : current.name;
    this.#message('');
    this.#render();
    this.#renderColor();
  }

  /** 몸 색: 미리 정한 색 + 직접 고르기. 누르는 즉시 저장된다 (빌드와 별개). */
  #createColorRow() {
    for (const color of CONFIG.character.palette) {
      const btn = document.createElement('button');
      btn.className = 'swatch';
      btn.style.background = colorToHex(color);
      btn.dataset.color = String(color);
      btn.setAttribute('aria-label', `색 ${colorToHex(color)}`);
      btn.addEventListener('click', () => this.#pickColor(color));
      this.colorRowEl.insertBefore(btn, this.customColorInput.parentElement);
    }
    this.customColorInput.addEventListener('input', () => {
      const color = hexToColor(this.customColorInput.value);
      if (color !== null) this.#pickColor(color);
    });
  }

  #pickColor(color) {
    if (!this.store.setColor(color)) this.#message('브라우저 저장소에 색을 저장할 수 없습니다', true);
    this.onColorChange(color);
    this.#renderColor(color);
  }

  #renderColor(color = this.store.getColor()) {
    let preset = false;
    for (const btn of this.colorRowEl.querySelectorAll('.swatch')) {
      const on = Number(btn.dataset.color) === color;
      btn.classList.toggle('on', on);
      preset ||= on;
    }
    this.customColorInput.value = colorToHex(color);
    this.customColorInput.parentElement.classList.toggle('on', !preset);
  }

  #createRows() {
    const { max } = CONFIG.stats;
    for (const key of STAT_KEYS) {
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.innerHTML = `
        <div class="stat-name"><b>${STAT_LABELS[key]}</b><small>${STAT_HINTS[key]}</small></div>
        <button class="step" data-delta="-1" aria-label="${STAT_LABELS[key]} 내리기">−</button>
        <div class="stat-pips" title="칸을 누르면 바로 그만큼 맞춰집니다">${'<span></span>'.repeat(max)}</div>
        <button class="step" data-delta="1" aria-label="${STAT_LABELS[key]} 올리기">+</button>
        <div class="stat-value"></div>`;
      row.querySelectorAll('.step').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.build = changeStat(this.build, key, Number(btn.dataset.delta));
          this.#message('');
          this.#render();
        });
      });
      // 칸을 직접 누르면 그 칸까지 한 번에
      row.querySelectorAll('.stat-pips span').forEach((pip, i) => {
        pip.addEventListener('click', () => {
          this.build = setStat(this.build, key, i + 1);
          this.#message(this.build[key] < i + 1 ? '남은 칸이 모자라 올릴 수 있는 만큼만 올렸습니다' : '');
          this.#render();
        });
      });
      this.rowsEl.appendChild(row);
      this.rows[key] = {
        pips: [...row.querySelectorAll('.stat-pips span')],
        value: row.querySelector('.stat-value'),
        minus: row.querySelector('[data-delta="-1"]'),
        plus: row.querySelector('[data-delta="1"]'),
      };
    }
  }

  #render() {
    const { total, min, max } = CONFIG.stats;
    const used = buildTotal(this.build);
    const stats = deriveStats(this.build);
    const left = total - used;

    this.pointsEl.textContent = `남은 칸 ${left} / ${total}`;
    this.pointsEl.classList.toggle('done', left === 0);

    for (const key of STAT_KEYS) {
      const r = this.rows[key];
      const lv = this.build[key];
      r.pips.forEach((p, i) => p.classList.toggle('on', i < lv));
      r.value.textContent = describeStat(key, stats);
      r.minus.disabled = lv <= min;
      r.plus.disabled = lv >= max || left <= 0;
    }
    this.#renderList();
  }

  #renderList() {
    const current = this.store.getCurrent().name;
    const builds = this.store.list();
    if (builds.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = '저장된 빌드가 없습니다';
      this.listEl.replaceChildren(li);
      return;
    }
    this.listEl.replaceChildren(
      ...builds.map((b) => {
        const li = document.createElement('li');
        if (b.name === current) li.classList.add('current');
        const load = document.createElement('button');
        load.className = 'link';
        load.textContent = `${b.name}  ${STAT_KEYS.map((k) => b.stats[k]).join('·')}`;
        load.title = '불러오기';
        load.addEventListener('click', () => {
          this.build = { ...b.stats };
          this.nameInput.value = b.name;
          this.#message(`'${b.name}' 불러옴`);
          this.#render();
        });
        const del = document.createElement('button');
        del.className = 'link danger';
        del.textContent = '삭제';
        del.addEventListener('click', () => {
          this.store.remove(b.name);
          this.#message(`'${b.name}' 삭제됨`);
          this.#render();
        });
        li.append(load, del);
        return li;
      }),
    );
  }

  #save(useNow) {
    const errors = validateBuild(this.build);
    if (errors.length) return this.#message(errors[0], true);
    const result = this.store.save(this.nameInput.value, this.build);
    if (!result.ok) return this.#message(result.error, true);
    this.nameInput.value = result.name;
    if (useNow) {
      this.store.setCurrent(result.name);
      this.onClose();
      return;
    }
    this.#message(`'${result.name}' 저장됨`);
    this.#render();
  }

  #message(text, isError = false) {
    this.msgEl.textContent = text;
    this.msgEl.classList.toggle('error', isError);
  }
}
