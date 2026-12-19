// 스탯 칸 → 실제 수치 변환 (순수 함수)
//
// 빌드(build) = { attack, defense, attackSpeed, moveSpeed, range } 각 1~10칸, 합계 24칸.
// 5칸이 config 기본 수치다.

import { CONFIG } from '../config.js';

export const STAT_KEYS = Object.freeze(['attack', 'defense', 'attackSpeed', 'moveSpeed', 'range']);

export const STAT_LABELS = Object.freeze({
  attack: '공격력',
  defense: '방어력',
  attackSpeed: '공격속도',
  moveSpeed: '이동속도',
  range: '공격범위',
});

/** 빌드를 고르지 않았을 때의 '기본형' (규칙에 맞는 24칸 빌드) */
export function defaultBuild(config = CONFIG) {
  return { ...config.stats.startBuild };
}

/** 모든 스탯이 기본 수치인 상태 (합계 25칸이라 빌드로는 못 쓴다 — 허수아비와 계산 기준용) */
export function baseLevels(config = CONFIG) {
  return Object.fromEntries(STAT_KEYS.map((k) => [k, config.stats.baseLevel]));
}

export function buildTotal(build) {
  return STAT_KEYS.reduce((sum, k) => sum + (build[k] ?? 0), 0);
}

/**
 * 빌드 규칙 검사. 문제가 없으면 빈 배열.
 * @returns {string[]} 오류 메시지 목록
 */
export function validateBuild(build, config = CONFIG) {
  const { min, max, total } = config.stats;
  const errors = [];
  if (!build || typeof build !== 'object') return ['빌드 정보가 없습니다'];
  for (const k of STAT_KEYS) {
    const v = build[k];
    if (!Number.isInteger(v) || v < min || v > max) errors.push(`${STAT_LABELS[k]}은(는) ${min}~${max}칸이어야 합니다`);
  }
  const sum = buildTotal(build);
  if (errors.length === 0 && sum !== total) errors.push(`총 ${total}칸을 모두 써야 합니다 (현재 ${sum}칸)`);
  return errors;
}

/**
 * 15칸 체계(각 1~5칸)에서 저장한 빌드 → 24칸 체계. 옛 빌드가 아니면 null.
 * 옛 1·2·3·4·5칸의 수치를 새 1·3·5·7·9칸에 놓았으므로 2n-1로 옮기면 느낌이 거의 같다 (높은 칸은 조금 완만해짐).
 * 합계가 25칸이 되어, 가장 높은 스탯에서 한 칸 뺀다.
 */
export function convertLegacyBuild(build) {
  if (!build || typeof build !== 'object') return null;
  if (!STAT_KEYS.every((k) => Number.isInteger(build[k]) && build[k] >= 1 && build[k] <= 5)) return null;
  if (buildTotal(build) !== 15) return null;
  const next = Object.fromEntries(STAT_KEYS.map((k) => [k, build[k] * 2 - 1]));
  const highest = STAT_KEYS.reduce((best, k) => (next[k] >= next[best] ? k : best));
  next[highest]--;
  return next;
}

/**
 * 스탯을 원하는 칸으로 맞춘다. 남은 칸이 모자라면 올릴 수 있는 만큼만.
 */
export function setStat(build, key, level, config = CONFIG) {
  const { min, max, total } = config.stats;
  const left = total - buildTotal(build);
  const next = Math.max(min, Math.min(max, level, build[key] + left));
  return next === build[key] ? build : { ...build, [key]: next };
}

/**
 * 스탯 한 칸 올리기/내리기. 규칙(1~10칸, 합계 24칸 이하)을 어기면 원래 빌드를 그대로 반환.
 */
export function changeStat(build, key, delta, config = CONFIG) {
  const { min, max, total } = config.stats;
  const next = build[key] + delta;
  if (next < min || next > max) return build;
  if (delta > 0 && buildTotal(build) + delta > total) return build;
  return { ...build, [key]: next };
}

/**
 * 빌드 → 전투 수치. 상태 머신·판정 함수는 이 객체만 보고 동작하므로 캐릭터마다 다른 값을 줄 수 있다.
 * (칸 수가 범위를 벗어나면 가장 가까운 칸으로 맞춘다. 빌드를 안 주면 모두 기본 수치)
 */
export function deriveStats(build = baseLevels(), config = CONFIG) {
  const { min, max, table, minWindupMs } = config.stats;
  const idx = (k) => Math.min(max, Math.max(min, Math.round(build[k] ?? config.stats.baseLevel))) - 1;

  return {
    maxHp: config.player.maxHp,
    moveSpeed: table.moveSpeed.moveSpeed[idx('moveSpeed')],
    jumpPower: config.player.jumpPower,
    damage: table.attack.damage[idx('attack')],
    damageTakenMul: table.defense.damageTakenMul[idx('defense')],
    windupMs: Math.max(minWindupMs, table.attackSpeed.windupMs[idx('attackSpeed')]),
    activeMs: config.attack.activeMs,
    recoveryMs: table.attackSpeed.recoveryMs[idx('attackSpeed')],
    range: table.range.range[idx('range')],
    arcDeg: config.attack.arcDeg,
    parryWindowMs: config.parry.windowMs,
    parryRetryMs: config.parry.retryCooldownMs,
  };
}

/** 빌드 편집 화면에 보여줄 스탯별 수치 설명 */
export function describeStat(key, stats) {
  switch (key) {
    case 'attack':
      return `대미지 ${stats.damage}`;
    case 'defense':
      return `받는 대미지 ${Math.round(stats.damageTakenMul * 100)}%`;
    case 'attackSpeed':
      return `예비 ${stats.windupMs} · 후딜 ${stats.recoveryMs}ms`;
    case 'moveSpeed':
      return `${stats.moveSpeed} m/s`;
    case 'range':
      return `${stats.range} m`;
    default:
      return '';
  }
}
