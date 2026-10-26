// 캐릭터 몸 색 값 (0xRRGGBB 정수) 검사·변환 — 저장소와 온라인 메시지에서 같이 쓴다

/** 올바른 색 값인지 */
export function isValidColor(v) {
  return Number.isInteger(v) && v >= 0 && v <= 0xffffff;
}

/** 0xRRGGBB → '#rrggbb' */
export function colorToHex(v) {
  return `#${v.toString(16).padStart(6, '0')}`;
}

/** '#rrggbb' → 0xRRGGBB (형식이 틀리면 null) */
export function hexToColor(hex) {
  return /^#[0-9a-f]{6}$/i.test(hex ?? '') ? parseInt(hex.slice(1), 16) : null;
}
