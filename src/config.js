// 원소드 — 모든 게임 수치는 이 파일에서만 관리한다.
// 밸런스 조정은 이 파일만 고치면 되도록 한다.

export const CONFIG = {
  // ── 캐릭터 기본 ──
  player: {
    maxHp: 100,
    moveSpeed: 7, // m/s (이동속도 5칸)
    damageTakenMul: 0.85, // 받는 대미지 배율 (방어력 5칸)
    jumpPower: 6, // 점프 초기 수직 속도 (m/s)
    radius: 0.4, // 충돌 원 반지름
    height: 1.8, // 캡슐 전체 높이
    eyeHeight: 1.6, // 1인칭 카메라 높이
  },

  // ── 전투 ──
  attack: {
    damage: 13, // 공격력 5칸
    windupMs: 350, // 예비동작 (텔레그래프). 250은 반응하기에 너무 빡빡해서 상향
    activeMs: 100, // 판정 구간
    // 후딜레이. 막혔을 때 반응해서 반격하면 들어가도록 길게 잡음 (남은 550ms > 반응 ~150 + 예비동작 350).
    // Phase 4에서 공격속도 스탯으로 줄일 수 있다.
    recoveryMs: 450,
    range: 2.2, // 두 캐릭터 중심 사이 거리 기준
    arcDeg: 70, // 정면 부채꼴 전체 각도 (상대 몸 반지름만큼 여유를 더 준다)
    moveSpeedMul: 0.4, // 공격 중 이동 속도 배율
    inputBufferMs: 150, // 공격 불가 상태에서 누른 좌클릭을 이만큼 기억했다가 실행
  },
  guard: {
    damageTaken: 0.2, // 정면 방어 시 받는 대미지 비율
    moveSpeedMul: 0.5,
    hitStopMs: 40,
  },
  parry: {
    windowMs: 180, // 우클릭을 누른 순간부터 패링 유효 시간
    // 이전 패링 시도 후 이 시간이 지나야 다시 패링 판정이 생김 (그 전엔 일반 방어만).
    // 패링에 성공하면 즉시 초기화된다 → 실패한 시도(헛패링)만 이만큼 묶인다.
    retryCooldownMs: 1000,
    // 패링당한 공격자의 경직 시간. 반격 = 사람 반응(~300ms) + 예비동작(350ms)이 넉넉히 들어가도록.
    // (700ms는 반응이 조금만 늦어도 반격이 막히고, 반격의 후딜레이에 역으로 맞는 문제가 있었음)
    attackerStaggerMs: 1000,
    hitStopMs: 80,
  },
  hit: {
    // 방어 없이 맞았을 때의 경직 시간은 고정값이 아니라 "공격자에게 남은 판정+후딜레이 시간"으로 자동 계산한다.
    // → 맞은 쪽과 때린 쪽이 항상 동시에 행동 가능해져서, 공격속도가 빠른 빌드도 무한 연속기를 만들 수 없다.
    hitStopMs: 55,
  },
  // ── 스탯 커스터마이징 ──
  // 5종 스탯에 1~10칸씩, 총 24칸을 나눈다. 5칸 = 위의 기본 수치.
  // 표의 n번째 값 = n칸일 때의 수치.
  stats: {
    total: 24,
    min: 1,
    max: 10,
    baseLevel: 5, // 위의 기본 수치(player, attack)에 해당하는 칸
    // 빌드를 고르지 않았을 때의 '기본형'. 24칸은 5로 나누어떨어지지 않아서 공격범위만 4칸
    startBuild: { attack: 5, defense: 5, attackSpeed: 5, moveSpeed: 5, range: 4 },
    // 예비동작 하한선: 텔레그래프가 너무 짧아지면 반응 패링이 불가능해지고 모든 빌드가 공격속도로 몰린다
    minWindupMs: 280,
    // 15칸 체계에서 조정해 온 1·2·3·4·5칸 값을 1·3·5·7·9칸에 놓고 사이를 채웠다.
    // 단, 공격력·방어력·후딜레이의 6칸 이상은 조금 완만하게 — 그대로 두면 한 스탯 몰빵과 철벽형이 봇 대전 승률 80%로 압도했다.
    table: {
      attack: { damage: [7, 8.5, 10, 11.5, 13, 14.5, 16, 17.5, 19, 20.5] },
      defense: { damageTakenMul: [1.2, 1.1, 1.0, 0.92, 0.85, 0.79, 0.74, 0.69, 0.64, 0.6] },
      // 공격속도는 주로 후딜레이를 줄인다 (막혀도 덜 위험). 예비동작은 조금만.
      // 막혔을 때 남는 시간 = 판정 100 + 후딜. 상대가 반격하려면 반응 ~150 + 예비동작 350 = 500 필요
      //   → 6칸까지는 막히면 반격당하고(남는 시간 500 이상), 7칸부터 안전해지기 시작해 9~10칸은 거의 안전
      attackSpeed: {
        windupMs: [420, 402, 385, 367, 350, 332, 315, 300, 285, 280],
        recoveryMs: [650, 600, 550, 500, 450, 400, 355, 315, 275, 240],
      },
      moveSpeed: { moveSpeed: [4.8, 5.3, 5.8, 6.4, 7, 7.8, 8.6, 9.4, 10.2, 11] },
      range: { range: [1.7, 1.82, 1.95, 2.07, 2.2, 2.35, 2.5, 2.67, 2.85, 3] },
    },
  },

  backAttack: {
    damageMul: 1.5,
    angleDeg: 90, // 등 뒤 90° 부채꼴(좌우 45°) 안에서 맞으면 백어택 — 방어·패링 불가
  },
  // ── 경기 ──
  match: {
    roundsToWin: 2, // 3판 2선승
    roundTimeSec: 90, // 시간 초과 시 남은 체력 비율이 높은 쪽 승리 (같으면 무승부 라운드)
    maxRounds: 5, // 무승부가 반복될 때의 안전장치. 이후엔 승수로 판정
    introMs: 1600, // 'ROUND n' 표시 후 'FIGHT!'까지 (이동·공격 불가)
    roundEndMs: 2800, // 라운드 종료 후 다음 라운드까지
    resultDelayMs: 1200, // 경기 종료 후 결과 화면까지
  },

  // ── 아레나 ──
  arena: {
    radius: 15,
    wallHeight: 1.2, // 낮은 벽 (시각용, 실제 경계는 radius로 처리)
  },

  // ── 물리 / 시뮬레이션 ──
  physics: {
    gravity: 18, // m/s² — 점프 높이 ≈ jumpPower² / (2·gravity) = 1m
  },
  sim: {
    stepHz: 120, // 전투 판정은 고정 간격으로 진행 (프레임레이트와 무관하게 타이밍 일정)
    maxSteps: 8, // 프레임이 밀렸을 때 한 번에 따라잡는 최대 스텝 (넘는 시간은 버림)
  },

  // ── 카메라 / 마우스 ──
  camera: {
    // 시야각은 설정 창의 FOV(16:9 화면 기준 가로 시야각)로 정한다. 화면이 더 넓으면 가로로 더 보인다.
    fovReferenceAspect: 16 / 9,
    mouseSensitivity: 0.0022, // 픽셀당 라디안 (설정 창 감도 1.0일 때)
    maxPitchDeg: 85,
    maxMouseDeltaPerEvent: 250, // 브라우저의 튀는 마우스 입력 방지
    deadEyeHeight: 0.5, // 쓰러졌을 때 카메라 높이
  },

  // ── 1인칭 칼 모델 ──
  viewModel: {
    fov: 60,
    basePosition: { x: 0.36, y: -0.4, z: -0.62 },
    baseRotation: { x: -0.7, y: -0.25, z: 0.3 },
    bobFrequency: 11, // 걸을 때 흔들림 속도 (rad/s)
    bobAmount: 0.022, // 걸을 때 흔들림 크기
    swayAmount: 0.0009, // 마우스 이동에 따른 칼 지연 정도
    swayMax: 0.06,
    landDip: 0.07, // 착지 시 칼이 내려가는 정도
  },

  // ── 연출 ──
  effects: {
    parryShake: 0.03, // 화면 흔들림 (라디안)
    hitShake: 0.022,
    guardShake: 0.01,
    parryFlashOpacity: 0.55,
    hurtFlashOpacity: 0.35,
    damageNumber: { lifeMs: 800, riseSpeed: 0.9 }, // 대미지 숫자가 떠 있는 시간, 떠오르는 속도 (m/s)
  },
  audio: {
    maxVolume: 0.7, // 설정 창 효과음 볼륨 100%일 때 전체 음량 (기본 70% → 0.49)
  },

  // ── 설정 창 ──
  // 항목을 여기에 추가하면 설정 화면에 자동으로 나타난다.
  // type: 'range'(슬라이더, min~max, step) | 'toggle'(켜짐/꺼짐)
  // unit: 'x'(배율) | 'deg'(각도) | 'percent'(0~1 값을 %로 표시)
  settings: [
    { key: 'mouseSensitivity', label: '마우스 감도', type: 'range', default: 1.0, min: 0.1, max: 3.0, step: 0.05, unit: 'x' },
    { key: 'invertY', label: '마우스 Y축 반전', type: 'toggle', default: false },
    { key: 'fov', label: '시야각(FOV)', type: 'range', default: 90, min: 70, max: 110, step: 1, unit: 'deg', hint: '16:9 화면 기준 가로 시야각' },
    { key: 'sfxVolume', label: '효과음 볼륨', type: 'range', default: 0.7, min: 0, max: 1, step: 0.05, unit: 'percent' },
    { key: 'screenShake', label: '화면 흔들림', type: 'toggle', default: true, hint: '멀미가 나면 끄세요' },
    { key: 'damageNumbers', label: '대미지 숫자 표시', type: 'toggle', default: true },
  ],

  // ── AI 봇 ──
  // 봇은 플레이어와 같은 Fighter·같은 판정을 쓴다. 난이도는 '반응·판단 능력'만 다르다.
  bot: {
    preferredRangeRatio: 0.77, // 압박 시 유지하려는 거리 = 자기 공격범위 × 이 비율
    strafeSpeedMul: 0.45, // 옆걸음 속도 비율
    strafeFlipMs: [900, 2400], // 옆걸음 방향을 바꾸는 간격 (최소, 최대)
    stanceRerollMs: [500, 1300], // 미리 방어 자세를 취할지 다시 정하는 간격
    attackGapMs: [350, 1000], // 공격 후 다음 공격을 고려하기까지 간격
    attackTurnMul: 0.35, // 공격 중 회전 속도 배율 → 공격 중엔 옆·뒤로 돌아갈 틈이 생김
    // 등 뒤 돌기: 시도 확률 = 난이도별 flankChance × (내 이동속도 / 기본 이동속도)²  → 빠른 빌드일수록 자주
    flankTimeoutMs: 1800, // 방어 중인 상대 등 뒤를 노릴 때, 이 시간 안에 못 잡으면 포기
    flankMaxChance: 0.6, // 상대 예비동작을 보고 옆으로 돌아 피할 확률의 상한
    // 봇 빌드 프리셋 (각 24칸)
    builds: {
      balanced: { label: '균형형', stats: { attack: 5, defense: 5, attackSpeed: 5, moveSpeed: 5, range: 4 } },
      tyrant: { label: '폭군형', stats: { attack: 9, defense: 4, attackSpeed: 2, moveSpeed: 5, range: 4 } },
      spiro: { label: '스피로형', stats: { attack: 5, defense: 4, attackSpeed: 7, moveSpeed: 7, range: 1 } },
      lancer: { label: '장검형', stats: { attack: 5, defense: 3, attackSpeed: 4, moveSpeed: 4, range: 8 } },
      fortress: { label: '철벽형', stats: { attack: 3, defense: 9, attackSpeed: 5, moveSpeed: 3, range: 4 } },
    },
    difficulties: {
      // reactionMs: 상대 움직임을 보고 행동하기까지 (± jitter). 예비동작(350ms)보다 느리면 반응 방어 불가
      // parryChance: 상대 예비동작을 보고 타이밍 패링을 시도할 확률 / parryErrorMs: 타이밍 오차(표준편차)
      // dodgeChance: 뒤로 빠져서 헛치게 만들 확률 / guardStance: 가까이 있을 때 미리 방어 자세를 취할 확률
      // punishChance: 상대 빈틈(헛친 공격·막힌 공격·패링당한 경직)에 반격할 확률
      // aggression: 사거리 안에서 초당 공격 시도 확률 / turnSpeed: 회전 속도(rad/s)
      // retreatChance: 맞은 뒤 거리를 벌릴 확률 / smart: 상대가 방어 중이면 공격 자제, 패링 쿨타임 확인
      // flankChance: 등 뒤 돌기 성향 (방어 중인 상대에겐 초당 시도 확률, 예비동작엔 옆으로 돌아 피할 확률)
      easy: {
        label: '쉬움', color: 0x4f9d5d,
        reactionMs: 420, reactionJitterMs: 80, parryChance: 0.1, parryErrorMs: 90, dodgeChance: 0.05,
        guardStance: 0.2, punishChance: 0.25, aggression: 0.6, turnSpeed: 4, retreatChance: 0.2, smart: false, flankChance: 0.05,
      },
      normal: {
        label: '보통', color: 0x3f7fbf,
        reactionMs: 300, reactionJitterMs: 60, parryChance: 0.3, parryErrorMs: 60, dodgeChance: 0.1,
        guardStance: 0.3, punishChance: 0.5, aggression: 0.8, turnSpeed: 7, retreatChance: 0.3, smart: false, flankChance: 0.15,
      },
      hard: {
        label: '어려움', color: 0xb0463c,
        reactionMs: 220, reactionJitterMs: 40, parryChance: 0.55, parryErrorMs: 35, dodgeChance: 0.2,
        guardStance: 0.35, punishChance: 0.8, aggression: 1.0, turnSpeed: 11, retreatChance: 0.4, smart: true, flankChance: 0.3,
      },
      302: {
        label: '302명', color: 0x6a2fa0,
        reactionMs: 160, reactionJitterMs: 25, parryChance: 0.85, parryErrorMs: 18, dodgeChance: 0.25,
        guardStance: 0.3, punishChance: 0.97, aggression: 1.2, turnSpeed: 18, retreatChance: 0.35, smart: true, flankChance: 0.4,
      },
    },
  },

  // ── 허수아비 (패링 연습 모드 상대) ──
  dummy: {
    turnSpeed: 2.5, // rad/s — 느리게 돌아서 등 뒤로 돌아가 백어택 연습 가능
    attackIntervalMs: 1600, // 대기 상태에서 이만큼 지나면 공격
    engageRange: 3.2, // 플레이어가 이 거리 안에 있을 때만 공격
  },

  // ── KO 후 재시작 (패링 연습 모드 전용. 대전은 라운드 시스템이 처리) ──
  ko: {
    resetDelayMs: 2500,
  },

  // ── 캐릭터 겉모습 (빌드 편집 화면에서 몸 색을 고른다) ──
  character: {
    defaultColor: 0xf2f2f2, // 원작 주인공의 흰 캐릭터
    // 원작 장면 속 캐릭터들처럼 선명한 단색 위주. 이 밖의 색은 '직접 고르기'로.
    palette: [0xf2f2f2, 0xe63c9c, 0x8a3ce0, 0x2f4fe0, 0x8f9fec, 0x31b8c8, 0x3cbf3c, 0xf05a14, 0xd8b03a, 0x8a5a3a, 0xc8323c, 0x4a4f5c],
  },

  // ── 온라인 대전 (P2P, PeerJS) ──
  online: {
    protocolVersion: 2, // 서로 다른 버전끼리는 접속을 막는다
    peerPrefix: 'onesword-v1-', // PeerJS 공개 서버에서 다른 서비스와 겹치지 않도록 붙이는 접두어
    codeLength: 6,
    codeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', // 헷갈리는 글자(I, O, 0, 1) 제외
    snapshotIntervalMs: 33, // 내 상태를 상대에게 보내는 간격 (상태가 바뀌면 즉시 추가로 보냄)
    clockIntervalMs: 200, // 호스트가 남은 시간을 알려주는 간격
    remoteSmoothing: 20, // 상대 위치를 부드럽게 따라가는 정도 (클수록 즉각적)
    maxSteps: 120, // 한 번에 따라잡는 최대 스텝 (1초). 상대와 시간이 어긋나지 않게 봇 대전보다 많이 따라잡는다
    backgroundTickMs: 16, // 창이 가려져 화면 갱신이 멈췄을 때 게임을 진행시키는 간격
    backgroundAfterMs: 100, // 화면 갱신이 이만큼 없으면 가려진 것으로 본다
    remoteTimeoutMs: 8000, // 상대 소식이 이만큼 없으면 연결이 끊긴 것으로 처리
    predictedStaggerMs: 300, // 내가 패링한 상대를 확인 전까지 경직 상태로 보여주는 시간
    joinTimeoutMs: 20000, // 참가 전체 제한 시간
    connectRetryMs: 6000, // 이 시간 안에 연결이 안 열리면 접속 신호를 다시 보냄
    joinAttempts: 3, // 접속 신호를 보내는 최대 횟수
    unavailableRetryMs: 1500, // '방을 찾을 수 없음'일 때 다시 확인하기까지
    hostHealthCheckMs: 2000, // 방장: 중계 서버 연결이 끊겼는지 확인하는 간격
    opponentColor: 0xc98a2a,
  },

  // 시작 위치 (서로 마주 봄)
  playerSpawn: { x: 0, z: 5 },
  opponentSpawn: { x: 0, z: -5 },
};
