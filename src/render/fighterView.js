// 3인칭으로 보이는 캐릭터 모델 (상대방 표시용)
// 원작 속 원소드 캐릭터처럼: 얼굴 없는 둥근 네모 머리 + 단색 몸 + 가는 팔다리 + 검은 외곽선.
// 관절 위치를 매 프레임 계산하고 그 사이에 도형을 놓는다 (모델 파일·뼈대 없음).
// 칼을 쥔 오른팔은 칼 자세를 따라가도록 두 마디 IK로 팔꿈치를 구하고, 다리는 이동 속도에 맞춰 걷는다.
// 전투 상태에 따라 칼 자세·색과 외곽선 색을 바꿔 '텔레그래프'를 보여준다.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config.js';
import { STATE, isParryStagger } from '../core/stateMachine.js';
import { solveTwoBone, placeBetween } from './ik.js';
import { createToonMaterial, createOutlineMaterial, outlinedMesh } from './toon.js';

// 몸 치수 (m) — 연출 전용 값이라 config 대신 여기 둔다. 정면은 -Z, 오른쪽은 +X.
const BODY = {
  headSize: [0.28, 0.3, 0.26],
  headY: 1.63,
  neck: { from: 1.43, to: 1.52, r: 0.065 },
  torsoSize: [0.38, 0.58, 0.21],
  torsoY: 1.17,
  shoulder: { x: 0.26, y: 1.4 }, // 굵어진 팔이 몸통 옆에 붙도록 바깥으로
  upperArm: 0.3,
  forearm: 0.29,
  armR: 0.072, // 팔다리 굵기: 원작보다 살짝 굵게 — 마인크래프트(몸통 폭의 절반)와 가는 막대의 중간
  hip: { x: 0.095, y: 0.9 },
  thigh: 0.44,
  shin: 0.42,
  legR: 0.085,
  ankleY: 0.08,
  footX: 0.12,
  stanceZ: { right: -0.08, left: 0.1 }, // 칼 든 쪽 발이 앞 (펜싱 자세)
  stride: 0.26, // 걸을 때 발이 앞뒤로 나가는 거리
  stepLift: 0.12,
  strideRate: 4.5, // 이동 1m당 걸음 위상 (라디안)
  guardCrouch: 0.06,
};

// 칼 피벗(= 오른손) 자세 (몸 기준 위치 m, 회전 라디안 — 회전 순서 YXZ: 먼저 앞뒤로 눕히고 좌우로 돌린다)
const POSE = {
  idle: { p: [0.48, 1.08, -0.15], r: [-0.5, 0, 0] },
  // 예비동작: 칼을 오른쪽 뒤 위로 크게 들어올림 — 멀리서도 읽히도록 과장
  windup: { p: [0.5, 1.4, -0.05], r: [-1.1, -1.9, 0] },
  // 판정 끝: 왼쪽 앞으로 수평 베기
  follow: { p: [0.15, 1.15, -0.45], r: [-1.45, 1.3, 0] },
  // 방어: 칼을 몸 앞에 가로로
  guard: { p: [0.35, 1.35, -0.55], r: [-1.35, 1.45, 0] },
  // 경직: 칼이 위로 튕겨 올라감
  stagger: { p: [0.55, 1.4, 0.0], r: [0.6, -0.4, 0] },
};

// 왼손 위치 (빈손 — 균형 잡는 동작)
const LEFT_HAND = {
  idle: [-0.3, 1.02, -0.12],
  windup: [-0.22, 1.22, -0.38], // 앞으로 뻗어 겨냥
  follow: [-0.36, 1.08, 0.12], // 휘두르며 뒤로 빠짐
  guard: [-0.18, 1.18, -0.3],
  stagger: [-0.45, 1.38, 0.08],
};

const COLOR = {
  steel: new THREE.Color(0xcfd5dc),
  windup: new THREE.Color(0xff6a00),
  active: new THREE.Color(0xfff4d6),
  parry: new THREE.Color(0x5ad8ff),
  guard: new THREE.Color(0x4a7ab0),
  hurt: new THREE.Color(0xff2a2a),
  outline: new THREE.Color(0x000000),
  outlineWindup: new THREE.Color(0xff6a00),
  outlineStagger: new THREE.Color(0xffd84a),
};

const OUTLINE_THICKNESS = 0.022;
const ARM_POLE = { right: new THREE.Vector3(0.5, -0.6, 0.6).normalize(), left: new THREE.Vector3(-0.5, -0.6, 0.6).normalize() };
const KNEE_POLE = { right: new THREE.Vector3(0.15, 0, -1).normalize(), left: new THREE.Vector3(-0.15, 0, -1).normalize() };
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * @param {number} bodyColor
 * @param {{ reach?: number }} [options] reach: 칼 길이 배율 (공격범위 스탯 / 기본 사거리)
 */
export function createFighterView(bodyColor, { reach = 1 } = {}) {
  const group = new THREE.Group(); // 위치·방향
  const rig = new THREE.Group(); // 기울어짐·쓰러짐 연출
  const upper = new THREE.Group(); // 상체 (방어 자세·걸음에 따라 위아래로)
  group.add(rig);
  rig.add(upper);

  const bodyMat = createToonMaterial(bodyColor);
  bodyMat.emissive.copy(COLOR.hurt);
  bodyMat.emissiveIntensity = 0;
  const outlineMat = createOutlineMaterial(OUTLINE_THICKNESS);
  const part = (geo, mat = bodyMat) => outlinedMesh(geo, mat, outlineMat);

  // ── 몸통·머리 ──
  const torso = part(new RoundedBoxGeometry(...BODY.torsoSize, 3, 0.07));
  torso.position.y = BODY.torsoY;
  const neck = part(capsule(BODY.neck.r, BODY.neck.to - BODY.neck.from));
  neck.position.y = (BODY.neck.from + BODY.neck.to) / 2;
  const head = part(new RoundedBoxGeometry(...BODY.headSize, 4, 0.09));
  head.position.y = BODY.headY;
  upper.add(torso, neck, head);

  // ── 팔 ──
  const arm = (side) => {
    const up = part(capsule(BODY.armR, BODY.upperArm));
    const fore = part(capsule(BODY.armR * 0.95, BODY.forearm));
    upper.add(up, fore);
    return { up, fore, shoulder: new THREE.Vector3(side * BODY.shoulder.x, BODY.shoulder.y, 0), elbow: new THREE.Vector3(), hand: new THREE.Vector3() };
  };
  const rightArm = arm(1);
  const leftArm = arm(-1);
  const handGeo = new RoundedBoxGeometry(0.12, 0.12, 0.12, 2, 0.04);
  const leftHand = part(handGeo);
  upper.add(leftHand);

  // ── 다리 ──
  const leg = (side) => {
    const thigh = part(capsule(BODY.legR, BODY.thigh));
    const shin = part(capsule(BODY.legR * 0.95, BODY.shin));
    const foot = part(new RoundedBoxGeometry(0.15, 0.09, 0.25, 2, 0.035));
    rig.add(thigh, shin, foot);
    return { side, thigh, shin, foot, hip: new THREE.Vector3(), knee: new THREE.Vector3(), ankle: new THREE.Vector3(), target: new THREE.Vector3() };
  };
  const rightLeg = leg(1);
  const leftLeg = leg(-1);

  // ── 칼 (오른손에 쥠) ──
  const swordPivot = new THREE.Group();
  swordPivot.rotation.order = 'YXZ';
  const bladeMat = createToonMaterial(COLOR.steel);
  // 칼날 원점을 아래 끝에 두어, 길이를 늘려도 손잡이 쪽은 그대로
  const blade = part(new RoundedBoxGeometry(0.06, 0.95, 0.022, 2, 0.009).translate(0, 0.475, 0), bladeMat);
  blade.position.y = 0.08;
  blade.scale.y = reach;
  const hiltMat = createToonMaterial(0x5a4a3a);
  const crossguard = part(new RoundedBoxGeometry(0.2, 0.04, 0.05, 2, 0.015), hiltMat);
  crossguard.position.y = 0.06;
  const grip = part(capsule(0.02, 0.1), hiltMat);
  grip.position.y = -0.02;
  const rightHand = part(handGeo);
  swordPivot.add(blade, crossguard, grip, rightHand);
  upper.add(swordPivot);

  const pose = { p: [...POSE.idle.p], r: [...POSE.idle.r] };
  const leftPose = [...LEFT_HAND.idle];
  const walk = { phase: 0, ratio: 0, dir: new THREE.Vector3(0, 0, -1), prev: null, air: 0 };
  const vel = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let hurt = 0;
  let glow = 0;
  let time = 0;

  return {
    group,

    /** 맞았을 때 몸이 빨갛게 번쩍 */
    flashHurt() {
      hurt = 1;
    },

    /** 몸 색 바꾸기 (0xRRGGBB) */
    setColor(color) {
      bodyMat.color.set(color);
    },

    /**
     * @param {{ position:{x:number,y:number,z:number}, yaw:number, state:string, stateProgress:() => number, combat?:Object }} fighter
     * @param {number} dt
     */
    update(fighter, dt) {
      time += dt;
      group.position.set(fighter.position.x, fighter.position.y, fighter.position.z);
      group.rotation.y = fighter.yaw;

      const state = fighter.state;
      const t = fighter.stateProgress();
      let target = POSE.idle;
      let leftTarget = LEFT_HAND.idle;
      let lambda = 12;
      let glowColor = null;
      let glowTarget = 0;
      let lean = 0;
      let crouch = 0;
      let outline = COLOR.outline;
      let outlineMix = 0;

      switch (state) {
        case STATE.ATTACK_WINDUP:
          target = lerpPose(POSE.idle, POSE.windup, 1 - (1 - t) ** 3);
          leftTarget = LEFT_HAND.windup;
          lambda = 40;
          glowColor = COLOR.windup;
          glowTarget = 0.4 + 2.4 * t; // 판정 직전으로 갈수록 밝아짐 → 패링 타이밍 신호
          lean = -0.08 * t; // 살짝 뒤로 젖히며 힘을 모음
          outline = COLOR.outlineWindup;
          outlineMix = 0.35 + 0.65 * t;
          break;
        case STATE.ATTACK_ACTIVE:
          target = lerpPose(POSE.windup, POSE.follow, 1 - (1 - t) ** 2);
          leftTarget = LEFT_HAND.follow;
          lambda = 60;
          glowColor = COLOR.active;
          glowTarget = 2.5;
          lean = 0.12;
          outline = COLOR.outlineWindup;
          outlineMix = 1;
          break;
        case STATE.ATTACK_RECOVERY:
          target = lerpPose(POSE.follow, POSE.idle, t);
          leftTarget = LEFT_HAND.follow;
          lambda = 20;
          lean = 0.12 * (1 - t);
          break;
        case STATE.PARRY_WINDOW:
          target = POSE.guard;
          leftTarget = LEFT_HAND.guard;
          lambda = 35;
          glowColor = COLOR.parry;
          glowTarget = 2;
          crouch = BODY.guardCrouch;
          break;
        case STATE.GUARD:
          target = POSE.guard;
          leftTarget = LEFT_HAND.guard;
          lambda = 25;
          glowColor = COLOR.guard;
          glowTarget = 0.4;
          crouch = BODY.guardCrouch;
          break;
        case STATE.STAGGERED:
        case STATE.STUNNED:
          target = POSE.stagger;
          leftTarget = LEFT_HAND.stagger;
          lambda = 25;
          lean = -0.3 + Math.sin(time * 40) * 0.03 * (1 - t);
          // 외곽선이 노랗게 깜빡임 = 반격 찬스. 패링당했을 때만 (평범하게 맞은 경직은 서로 동시에 풀려서 찬스가 아니다)
          if (isParryStagger(fighter.combat, CONFIG)) {
            outline = COLOR.outlineStagger;
            outlineMix = Math.sin(time * 30) > 0 ? 1 : 0.4;
          }
          break;
        case STATE.DEAD:
          target = POSE.stagger;
          leftTarget = LEFT_HAND.stagger;
          lambda = 6;
          break;
      }

      // 쓰러짐: 뒤로 넘어간다
      const dead = state === STATE.DEAD;
      rig.rotation.x = damp(rig.rotation.x, dead ? 1.45 : -lean, dead ? 5 : 18, dt);
      rig.position.y = damp(rig.position.y, dead ? CONFIG.player.radius : 0, 5, dt);

      // ── 걷기: 실제 이동량으로 속도를 재서 (온라인 상대도 똑같이) 몸 기준 방향으로 바꾼다 ──
      const p = fighter.position;
      if (walk.prev && dt > 0) {
        vel.set(p.x - walk.prev.x, 0, p.z - walk.prev.z);
        // 라운드 시작 순간이동은 걸음으로 치지 않는다
        if (vel.length() > 1) vel.set(0, 0, 0);
        else vel.divideScalar(dt);
      } else vel.set(0, 0, 0);
      walk.prev = { x: p.x, z: p.z };
      const speed = Math.min(vel.length(), 15);
      const moving = !dead && speed > 0.3;
      walk.ratio = damp(walk.ratio, moving ? Math.min(1, speed / CONFIG.player.moveSpeed) : 0, 10, dt);
      if (moving) {
        tmp.copy(vel).applyAxisAngle(Y_AXIS, -fighter.yaw).normalize();
        walk.dir.lerp(tmp, 1 - Math.exp(-12 * dt)).normalize();
      }
      walk.phase += dt * speed * BODY.strideRate;
      walk.air = damp(walk.air, p.y > 0.02 ? 1 : 0, 14, dt);
      const bob = Math.abs(Math.sin(walk.phase)) * 0.035 * walk.ratio * (1 - walk.air);
      upper.position.y = damp(upper.position.y, -crouch - bob, 20, dt);

      // ── 오른팔: 칼 자세를 손이 따라간다 ──
      dampPose(pose, target, lambda, dt);
      swordPivot.position.set(pose.p[0], pose.p[1], pose.p[2]);
      swordPivot.rotation.set(pose.r[0], pose.r[1], pose.r[2]);
      rightArm.hand.copy(swordPivot.position);
      placeArm(rightArm, ARM_POLE.right);

      // ── 왼팔: 상태별 위치 + 걸을 때 앞뒤로 흔들기 ──
      const k = 1 - Math.exp(-lambda * 0.6 * dt);
      for (let i = 0; i < 3; i++) leftPose[i] += (leftTarget[i] - leftPose[i]) * k;
      const armSwing = Math.sin(walk.phase) * 0.12 * walk.ratio;
      leftArm.hand.set(leftPose[0] + walk.dir.x * armSwing, leftPose[1], leftPose[2] + walk.dir.z * armSwing);
      placeArm(leftArm, ARM_POLE.left);
      leftHand.position.copy(leftArm.hand);
      leftHand.quaternion.copy(leftArm.fore.quaternion);

      // ── 다리 ──
      placeLeg(rightLeg, walk.phase, BODY.stanceZ.right);
      placeLeg(leftLeg, walk.phase + Math.PI, BODY.stanceZ.left);

      // ── 색 ──
      glow = damp(glow, glowTarget, glowTarget > glow ? 40 : 10, dt);
      if (glowColor) bladeMat.emissive.copy(glowColor);
      bladeMat.emissiveIntensity = glow;

      outlineMat.color.copy(COLOR.outline).lerp(outline, outlineMix);

      hurt = damp(hurt, 0, 8, dt);
      bodyMat.emissiveIntensity = hurt * 0.9;
    },
  };

  function placeArm(a, pole) {
    solveTwoBone(a.shoulder, a.hand, BODY.upperArm, BODY.forearm, pole, a.elbow, a.hand);
    placeBetween(a.up, a.shoulder, a.elbow);
    placeBetween(a.fore, a.elbow, a.hand);
  }

  /** 걸음 위상에 따라 발 위치를 정하고 무릎을 구한다 (몸 기준 이동 방향으로 발을 내딛는다) */
  function placeLeg(l, phase, stanceZ) {
    const swing = Math.sin(phase) * BODY.stride * walk.ratio;
    const lift = Math.max(0, Math.cos(phase)) * BODY.stepLift * walk.ratio;
    l.hip.set(l.side * BODY.hip.x, BODY.hip.y + upper.position.y, 0);
    l.target.set(
      l.side * BODY.footX + walk.dir.x * swing,
      BODY.ankleY + lift * (1 - walk.air) + 0.25 * walk.air, // 공중에선 다리를 접는다
      stanceZ + walk.dir.z * swing + 0.06 * walk.air,
    );
    solveTwoBone(l.hip, l.target, BODY.thigh, BODY.shin, l.side > 0 ? KNEE_POLE.right : KNEE_POLE.left, l.knee, l.ankle);
    placeBetween(l.thigh, l.hip, l.knee);
    placeBetween(l.shin, l.knee, l.ankle);
    // 발끝은 항상 몸 정면 — 앞뒤 구분(백어택 판단)에 도움
    l.foot.position.set(l.ankle.x, l.ankle.y - 0.035, l.ankle.z - 0.06);
  }
}

/** Y축 방향 캡슐. length는 양 끝 관절 사이 거리 (둥근 끝이 관절을 덮는다) */
function capsule(radius, length) {
  return new THREE.CapsuleGeometry(radius, length, 4, 10);
}

function lerpPose(a, b, t) {
  return {
    p: a.p.map((v, i) => v + (b.p[i] - v) * t),
    r: a.r.map((v, i) => v + (b.r[i] - v) * t),
  };
}

function dampPose(cur, target, lambda, dt) {
  const k = 1 - Math.exp(-lambda * dt);
  for (let i = 0; i < 3; i++) {
    cur.p[i] += (target.p[i] - cur.p[i]) * k;
    cur.r[i] += (target.r[i] - cur.r[i]) * k;
  }
}

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
