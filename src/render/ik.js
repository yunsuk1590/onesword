// 팔다리 관절 계산 도우미 (렌더링 전용)
// 뼈대·모델 파일 없이, 관절 위치를 계산한 뒤 그 사이에 도형을 놓아 사람 형태를 만든다.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _bend = new THREE.Vector3();

/**
 * 두 마디 IK: 뿌리(어깨·엉덩이)에서 끝(손·발목)까지 길이가 정해진 두 마디로 잇는다.
 * 끝이 닿지 않는 거리면 그 방향으로 최대한 뻗는다.
 * @param {THREE.Vector3} root 뿌리 관절
 * @param {THREE.Vector3} target 끝이 가야 할 위치
 * @param {number} l1 첫째 마디 길이 (위팔·허벅지)
 * @param {number} l2 둘째 마디 길이 (아래팔·정강이)
 * @param {THREE.Vector3} pole 가운데 관절(팔꿈치·무릎)이 튀어나갈 방향
 * @param {THREE.Vector3} outMid 결과: 가운데 관절 위치
 * @param {THREE.Vector3} outEnd 결과: 실제 끝 위치
 */
export function solveTwoBone(root, target, l1, l2, pole, outMid, outEnd) {
  _d.subVectors(target, root);
  const len = _d.length();
  if (len < 1e-6) _dir.set(0, -1, 0);
  else _dir.copy(_d).divideScalar(len);
  const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, len));
  outEnd.copy(root).addScaledVector(_dir, d);

  // 뿌리→끝 선에서 가운데 관절까지의 거리(a)와 옆으로 벗어난 높이(h)
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));

  // pole에서 뿌리→끝 방향 성분을 빼서 수직인 굽힘 방향을 얻는다
  _bend.copy(pole).addScaledVector(_dir, -pole.dot(_dir));
  if (_bend.lengthSq() < 1e-8) _bend.set(1, 0, 0).addScaledVector(_dir, -_dir.x);
  _bend.normalize();

  outMid.copy(root).addScaledVector(_dir, a).addScaledVector(_bend, h);
}

/** Y축 방향으로 만든 도형(캡슐 등)을 두 점 a→b 사이에 놓는다 */
export function placeBetween(mesh, a, b) {
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  _dir.subVectors(b, a);
  if (_dir.lengthSq() < 1e-10) return;
  mesh.quaternion.setFromUnitVectors(UP, _dir.normalize());
}
