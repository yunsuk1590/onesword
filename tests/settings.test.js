import { describe, it, expect } from 'vitest';
import { SettingsStore, defaultSettings, sanitizeSettings, sanitizeValue, verticalFovFromSetting } from '../src/game/settingsStore.js';
import { CONFIG } from '../src/config.js';

/** localStorage 흉내 */
function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

const def = (key) => CONFIG.settings.find((d) => d.key === key);

describe('설정 항목 정의', () => {
  it('문서(2.8)의 기본값', () => {
    expect(defaultSettings()).toEqual({
      mouseSensitivity: 1.0,
      invertY: false,
      fov: 90,
      sfxVolume: 0.7,
      screenShake: true,
      damageNumbers: true,
    });
  });

  it('모든 항목의 기본값은 자기 범위 안에 있고, 고쳐도 그대로다', () => {
    for (const d of CONFIG.settings) expect(sanitizeValue(d, d.default)).toBe(d.default);
  });
});

describe('값 검증', () => {
  it('범위를 벗어나면 끝값으로 자른다', () => {
    expect(sanitizeValue(def('mouseSensitivity'), 99)).toBe(3);
    expect(sanitizeValue(def('mouseSensitivity'), -1)).toBe(0.1);
    expect(sanitizeValue(def('fov'), 50)).toBe(70);
    expect(sanitizeValue(def('sfxVolume'), 1.5)).toBe(1);
  });

  it('step 단위로 맞춘다 (부동소수점 오차 없이)', () => {
    expect(sanitizeValue(def('mouseSensitivity'), 1.234)).toBe(1.25);
    expect(sanitizeValue(def('fov'), 95.6)).toBe(96);
  });

  it('형식이 틀리면 기본값', () => {
    expect(sanitizeValue(def('fov'), '100')).toBe(90);
    expect(sanitizeValue(def('fov'), NaN)).toBe(90);
    expect(sanitizeValue(def('invertY'), 'true')).toBe(false);
  });

  it('저장된 객체: 빠진 항목은 기본값, 모르는 키는 버림', () => {
    expect(sanitizeSettings({ fov: 100, hack: 1 })).toEqual({ ...defaultSettings(), fov: 100 });
    expect(sanitizeSettings(null)).toEqual(defaultSettings());
  });
});

describe('SettingsStore', () => {
  it('바꾼 값은 저장되어 새 인스턴스에서도 유지된다', () => {
    const storage = fakeStorage();
    const store = new SettingsStore(storage);
    expect(store.set('fov', 105)).toBe(105);
    expect(store.set('screenShake', false)).toBe(false);
    expect(new SettingsStore(storage).get()).toEqual({ ...defaultSettings(), fov: 105, screenShake: false });
  });

  it('기본값으로 되돌리기', () => {
    const store = new SettingsStore(fakeStorage());
    store.set('mouseSensitivity', 2);
    store.reset();
    expect(store.get()).toEqual(defaultSettings());
  });

  it('저장소가 깨졌거나 막혀 있어도 기본값으로 동작', () => {
    expect(new SettingsStore(fakeStorage({ 'onesword.settings.v1': '{broken' })).get()).toEqual(defaultSettings());
    const blocked = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    const store = new SettingsStore(blocked);
    expect(store.set('fov', 80)).toBe(80);
    expect(store.get().fov).toBe(80);
  });

  it('없는 항목은 무시', () => {
    const store = new SettingsStore(fakeStorage());
    expect(store.set('godMode', true)).toBeUndefined();
    expect(store.get()).not.toHaveProperty('godMode');
  });
});

describe('FOV 변환', () => {
  it('16:9 가로 90° → 세로 약 58.7°', () => {
    expect(verticalFovFromSetting(90, 16 / 9)).toBeCloseTo(58.72, 1);
  });

  it('가로가 넓을수록 세로도 넓다', () => {
    expect(verticalFovFromSetting(110)).toBeGreaterThan(verticalFovFromSetting(70));
  });
});
