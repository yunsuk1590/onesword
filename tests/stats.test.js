import { describe, it, expect } from 'vitest';
import {
  STAT_KEYS,
  defaultBuild,
  buildTotal,
  validateBuild,
  baseLevels,
  changeStat,
  setStat,
  convertLegacyBuild,
  deriveStats,
} from '../src/core/stats.js';
import { CONFIG } from '../src/config.js';

const build = (attack, defense, attackSpeed, moveSpeed, range) => ({ attack, defense, attackSpeed, moveSpeed, range });

describe('기본 빌드', () => {
  it('기본형은 24칸을 모두 쓴 올바른 빌드', () => {
    expect(buildTotal(defaultBuild())).toBe(24);
    expect(validateBuild(defaultBuild())).toEqual([]);
  });

  it('5칸 수치 = config 기본값 (표와 기본값이 어긋나지 않도록)', () => {
    const s = deriveStats(baseLevels());
    expect(s.damage).toBe(CONFIG.attack.damage);
    expect(s.damageTakenMul).toBe(CONFIG.player.damageTakenMul);
    expect(s.windupMs).toBe(CONFIG.attack.windupMs);
    expect(s.recoveryMs).toBe(CONFIG.attack.recoveryMs);
    expect(s.moveSpeed).toBe(CONFIG.player.moveSpeed);
    expect(s.range).toBe(CONFIG.attack.range);
  });

  it('인자 없이 호출하면 모두 기본 수치', () => {
    expect(deriveStats()).toEqual(deriveStats(baseLevels()));
  });

  it('표는 모두 10칸이다', () => {
    for (const cols of Object.values(CONFIG.stats.table)) for (const col of Object.values(cols)) expect(col).toHaveLength(CONFIG.stats.max);
  });

  // 스킬(Phase 5)은 4·7·10칸에서 하나씩 해금되고 3개를 들고 간다 → 어떤 빌드든 3개 이상 해금되어야 한다
  it('24칸을 모두 쓴 어떤 빌드든 스킬이 3개 이상 해금된다', () => {
    const { min, max, total } = CONFIG.stats;
    const unlocked = (lv) => [4, 7, 10].filter((need) => lv >= need).length;
    let fewest = Infinity;
    const search = (left, stats, skills) => {
      if (stats === 1) {
        if (left >= min && left <= max) fewest = Math.min(fewest, skills + unlocked(left));
        return;
      }
      for (let lv = min; lv <= max; lv++) search(left - lv, stats - 1, skills + unlocked(lv));
    };
    search(total, STAT_KEYS.length, 0);
    expect(fewest).toBe(3);
  });
});

describe('validateBuild', () => {
  it('24칸을 다 쓰지 않으면 오류', () => {
    expect(validateBuild(build(5, 5, 5, 5, 3))).toHaveLength(1);
  });

  it('한 스탯이 0칸이나 11칸이면 오류', () => {
    expect(validateBuild(build(0, 6, 6, 6, 6)).length).toBeGreaterThan(0);
    expect(validateBuild(build(11, 4, 3, 3, 3)).length).toBeGreaterThan(0);
  });

  it('정수가 아니거나 빠진 스탯은 오류', () => {
    expect(validateBuild({ attack: 3 }).length).toBeGreaterThan(0);
    expect(validateBuild(build(4.5, 5.5, 5, 5, 4)).length).toBeGreaterThan(0);
    expect(validateBuild(null).length).toBeGreaterThan(0);
  });

  it('봇 프리셋은 모두 규칙에 맞다', () => {
    for (const [key, preset] of Object.entries(CONFIG.bot.builds)) {
      expect(validateBuild(preset.stats), key).toEqual([]);
    }
  });
});

describe('changeStat', () => {
  it('합계 24칸이 꽉 차면 더 올릴 수 없다', () => {
    const b = defaultBuild();
    expect(changeStat(b, 'attack', 1)).toBe(b);
  });

  it('내린 만큼 다른 스탯을 올릴 수 있다', () => {
    let b = changeStat(defaultBuild(), 'defense', -1);
    expect(buildTotal(b)).toBe(23);
    b = changeStat(b, 'attack', 1);
    expect(b.attack).toBe(6);
    expect(buildTotal(b)).toBe(24);
  });

  it('1칸 아래, 10칸 위로는 못 간다', () => {
    const low = build(1, 6, 6, 6, 5);
    expect(changeStat(low, 'attack', -1)).toBe(low);
    const high = build(10, 1, 4, 4, 4); // 23칸 — 합계 여유는 있지만 공격력이 이미 10칸
    expect(changeStat(high, 'attack', 1)).toBe(high);
  });
});

describe('setStat (칸을 바로 눌러 맞추기)', () => {
  it('남은 칸 안에서는 원하는 칸으로 바로', () => {
    const b = build(5, 5, 1, 1, 1); // 11칸 남음
    expect(setStat(b, 'range', 8).range).toBe(8);
    expect(setStat(b, 'attack', 2).attack).toBe(2);
  });

  it('남은 칸이 모자라면 올릴 수 있는 만큼만, 남은 칸이 없으면 그대로', () => {
    expect(setStat(build(5, 5, 5, 5, 2), 'range', 10).range).toBe(4);
    const full = defaultBuild();
    expect(setStat(full, 'attack', 10)).toBe(full);
  });

  it('1~10칸을 벗어나지 않는다', () => {
    const b = build(5, 1, 1, 1, 1);
    expect(setStat(b, 'attack', 99).attack).toBe(10);
    expect(setStat(b, 'attack', -3).attack).toBe(1);
  });
});

describe('convertLegacyBuild (15칸 시절 빌드 옮기기)', () => {
  it('옛 규칙에 맞는 모든 빌드가 새 규칙에 맞는 빌드로 바뀐다', () => {
    let count = 0;
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) for (let c = 1; c <= 5; c++) for (let d = 1; d <= 5; d++) {
      const e = 15 - a - b - c - d;
      if (e < 1 || e > 5) continue;
      count++;
      expect(validateBuild(convertLegacyBuild(build(a, b, c, d, e)))).toEqual([]);
    }
    expect(count).toBeGreaterThan(300);
  });

  it('옛 기본형(모두 3칸)은 새 기본형이 된다', () => {
    expect(convertLegacyBuild(build(3, 3, 3, 3, 3))).toEqual(defaultBuild());
  });

  it('새 빌드나 깨진 값은 건드리지 않는다', () => {
    expect(convertLegacyBuild(defaultBuild())).toBeNull();
    expect(convertLegacyBuild(build(5, 5, 5, 5, 5))).toBeNull();
    expect(convertLegacyBuild(null)).toBeNull();
    expect(convertLegacyBuild({ attack: 3 })).toBeNull();
  });
});

describe('deriveStats', () => {
  it('칸이 높을수록 좋아진다', () => {
    for (let lv = 1; lv < CONFIG.stats.max; lv++) {
      const a = deriveStats(build(lv, lv, lv, lv, lv));
      const b = deriveStats(build(lv + 1, lv + 1, lv + 1, lv + 1, lv + 1));
      expect(b.damage).toBeGreaterThan(a.damage);
      expect(b.damageTakenMul).toBeLessThan(a.damageTakenMul);
      expect(b.recoveryMs).toBeLessThan(a.recoveryMs);
      expect(b.windupMs).toBeLessThanOrEqual(a.windupMs);
      expect(b.moveSpeed).toBeGreaterThan(a.moveSpeed);
      expect(b.range).toBeGreaterThan(a.range);
    }
  });

  it('공격속도는 후딜레이를 크게, 예비동작은 조금만 줄인다', () => {
    const slow = deriveStats(build(5, 5, 1, 5, 5));
    const fast = deriveStats(build(5, 5, 10, 5, 5));
    const recoveryGain = slow.recoveryMs - fast.recoveryMs;
    const windupGain = slow.windupMs - fast.windupMs;
    expect(recoveryGain).toBeGreaterThan(windupGain * 2);
  });

  it('예비동작은 하한선 아래로 내려가지 않는다', () => {
    const config = structuredClone(CONFIG);
    config.stats.table.attackSpeed.windupMs = [300, 250, 200, 150, 100, 100, 100, 100, 100, 100];
    expect(deriveStats(build(4, 4, 10, 3, 3), config).windupMs).toBe(CONFIG.stats.minWindupMs);
  });

  it('공격속도 10칸이어도 막히면 여전히 반격당할 여지가 있다 (방어 후 반격 가능 시간 > 0)', () => {
    // 막힌 순간 공격자에게 남은 시간 vs 상대의 예비동작
    const fast = deriveStats(build(1, 2, 10, 9, 2));
    const remaining = fast.activeMs + fast.recoveryMs;
    expect(remaining).toBeGreaterThan(CONFIG.stats.minWindupMs);
  });

  it('범위를 벗어난 칸 수는 가까운 칸으로 맞춘다', () => {
    const s = deriveStats(build(99, 0, 5, 5, 5));
    expect(s.damage).toBe(CONFIG.stats.table.attack.damage[9]);
    expect(s.damageTakenMul).toBe(CONFIG.stats.table.defense.damageTakenMul[0]);
  });
});
