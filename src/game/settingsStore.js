// 설정 저장/불러오기 (localStorage)
// 항목 정의는 config.js의 settings 목록. 저장된 값이 깨졌거나 범위를 벗어나면 기본값·범위 안으로 고친다.

import { CONFIG } from '../config.js';

const STORAGE_KEY = 'onesword.settings.v1';

/** 모든 항목이 기본값인 설정 */
export function defaultSettings(defs = CONFIG.settings) {
  return Object.fromEntries(defs.map((d) => [d.key, d.default]));
}

/**
 * 항목 하나의 값을 규칙에 맞게 고친다. 고칠 수 없는 값(형식이 틀림)이면 기본값.
 * range: 숫자만, min~max로 자르고 step 단위로 맞춤 / toggle: 불리언만
 */
export function sanitizeValue(def, value) {
  if (def.type === 'toggle') return typeof value === 'boolean' ? value : def.default;
  if (typeof value !== 'number' || !Number.isFinite(value)) return def.default;
  const clamped = Math.min(def.max, Math.max(def.min, value));
  const stepped = def.min + Math.round((clamped - def.min) / def.step) * def.step;
  // 부동소수점 오차 정리 (0.1 + 0.05·n 같은 값)
  return Math.min(def.max, Number(stepped.toFixed(6)));
}

/** 저장된 객체 → 모든 항목이 채워진 올바른 설정 (모르는 키는 버림) */
export function sanitizeSettings(raw, defs = CONFIG.settings) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(defs.map((d) => [d.key, d.key in src ? sanitizeValue(d, src[d.key]) : d.default]));
}

/**
 * 설정의 FOV(기준 화면비에서의 가로 시야각, 도) → 카메라 세로 시야각(도).
 * 세로를 고정하므로 화면이 기준보다 넓으면 가로로 더 보인다 (Hor+).
 */
export function verticalFovFromSetting(horizontalDeg, referenceAspect = CONFIG.camera.fovReferenceAspect) {
  const h = (horizontalDeg * Math.PI) / 180;
  return (2 * Math.atan(Math.tan(h / 2) / referenceAspect) * 180) / Math.PI;
}

export class SettingsStore {
  /** @param {Storage | null} [storage] 테스트에서는 가짜 저장소를 넣는다 */
  constructor(storage = safeLocalStorage(), defs = CONFIG.settings) {
    this.storage = storage;
    this.defs = defs;
    this.values = this.#read();
  }

  get() {
    return { ...this.values };
  }

  /** 값 하나를 바꾸고 저장. 규칙에 맞게 고친 실제 값을 돌려준다. */
  set(key, value) {
    const def = this.defs.find((d) => d.key === key);
    if (!def) return undefined;
    this.values[key] = sanitizeValue(def, value);
    this.#write();
    return this.values[key];
  }

  reset() {
    this.values = defaultSettings(this.defs);
    this.#write();
  }

  #read() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      return sanitizeSettings(raw ? JSON.parse(raw) : null, this.defs);
    } catch {
      return defaultSettings(this.defs);
    }
  }

  #write() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.values));
    } catch {
      // 저장이 막혀 있어도(시크릿 모드 등) 이번 접속 동안은 바뀐 값으로 동작
    }
  }
}

function safeLocalStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
