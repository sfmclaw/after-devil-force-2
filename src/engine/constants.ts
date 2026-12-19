import type {
  Direction,
  Faction,
  Formation,
  FormationModifier,
  StatMatrix2x3,
  TerrainType,
  UnitClass,
} from './types';

export const IDENTITY_MATRIX: StatMatrix2x3 = {
  meleeAtk: 1.0,
  fireAtk: 1.0,
  magicAtk: 1.0,
  meleeDef: 1.0,
  fireDef: 1.0,
  magicDef: 1.0,
};

/** 사단 지휘력 영향 거리 (원작: 직영대대 중심 전후좌우 3칸 마름모) */
export const COMMAND_AURA_RANGE = 3;

/** 방향 전환 소모 AP */
export const FACING_CHANGE_AP_COST = 1;

/** 마도병 충전 소모 AP (사실상 1턴 집중) */
export const MAGIC_CHARGE_AP_COST = 8;

/** 마도병 마법 공격 소모 AP */
export const MAGIC_CAST_AP_COST = 6;

/** 방향별 단위 벡터 (쿼터뷰 격자 좌표계) */
export const DIRECTION_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export const DIRECTION_LABELS: Record<Direction, string> = {
  N: '북(우상)',
  E: '동(우하)',
  S: '남(좌하)',
  W: '서(좌상)',
};

export const FACTION_META: Record<
  Faction,
  { name: string; shortName: string; primaryColor: string; accentColor: string }
> = {
  quauda: {
    name: '쿼다 왕국군',
    shortName: '쿼다',
    primaryColor: '#2d68b8',
    accentColor: '#e8c166',
  },
  raul: {
    name: '라울 연합왕국군',
    shortName: '라울',
    primaryColor: '#b5343c',
    accentColor: '#f0b6a8',
  },
  cornell: {
    name: '코넬 제국군',
    shortName: '코넬',
    primaryColor: '#2b7a5e',
    accentColor: '#c9d99a',
  },
};

export interface UnitClassSpec {
  id: UnitClass;
  name: string;
  tag: string;
  baseAp: number;
  meleeAp: number;
  /** 쿼다군 사격 AP (원작 고증: 소수 정예 쿼다군이 타국보다 AP 1 우위) */
  fireApQuauda: number;
  fireApOther: number;
  volleyApQuauda: number;
  volleyApOther: number;
  grenadeAp: number;
  baseAmmo: number;
  /** 백병전 기본 계수 */
  meleePower: number;
  /** 사격 기본 계수 */
  firePower: number;
  /** 피사격 시 사기 감소 배율 (기병·용기병이 가장 높고 중보병·보병이 낮음) */
  fireMoraleVulnerability: number;
  /** 낮은 사기에서도 백병 효율을 유지하는 정도 */
  lowMoraleResilience: number;
}

export const UNIT_CLASS_SPECS: Record<UnitClass, UnitClassSpec> = {
  infantry: {
    id: 'infantry',
    name: '보병',
    tag: 'INFANTRY',
    baseAp: 14,
    meleeAp: 5,
    fireApQuauda: 5,
    fireApOther: 6,
    volleyApQuauda: 6,
    volleyApOther: 7,
    grenadeAp: 99,
    baseAmmo: 60,
    meleePower: 1.0,
    firePower: 1.15,
    fireMoraleVulnerability: 0.9,
    lowMoraleResilience: 0.35,
  },
  heavy_infantry: {
    id: 'heavy_infantry',
    name: '중보병',
    tag: 'HEAVY INF',
    baseAp: 11,
    meleeAp: 5,
    fireApQuauda: 5,
    fireApOther: 6,
    volleyApQuauda: 6,
    volleyApOther: 7,
    grenadeAp: 99,
    baseAmmo: 45,
    meleePower: 1.38,
    firePower: 0.68,
    fireMoraleVulnerability: 0.78,
    lowMoraleResilience: 0.68,
  },
  cavalry: {
    id: 'cavalry',
    name: '기병',
    tag: 'CAVALRY',
    baseAp: 16,
    meleeAp: 5,
    fireApQuauda: 8,
    fireApOther: 8,
    volleyApQuauda: 9,
    volleyApOther: 9,
    grenadeAp: 99,
    baseAmmo: 45,
    meleePower: 0.92,
    firePower: 0.85,
    fireMoraleVulnerability: 1.48,
    lowMoraleResilience: 0.25,
  },
  dragoon: {
    id: 'dragoon',
    name: '용기병',
    tag: 'DRAGOON',
    baseAp: 18,
    meleeAp: 5,
    fireApQuauda: 5,
    fireApOther: 6,
    volleyApQuauda: 6,
    volleyApOther: 7,
    grenadeAp: 6,
    baseAmmo: 70,
    meleePower: 1.24,
    firePower: 1.12,
    fireMoraleVulnerability: 1.32,
    lowMoraleResilience: 0.48,
  },
  mage: {
    id: 'mage',
    name: '마도병',
    tag: 'MAGE',
    baseAp: 10,
    meleeAp: 99,
    fireApQuauda: 99,
    fireApOther: 99,
    volleyApQuauda: 99,
    volleyApOther: 99,
    grenadeAp: 99,
    baseAmmo: 0,
    meleePower: 0.1,
    firePower: 0.1,
    fireMoraleVulnerability: 2.0,
    lowMoraleResilience: 0.1,
  },
};

/** 5대 진형 원작 고증 계수표 (방형·횡렬·종렬·산개·설형) */
export const FORMATION_MODIFIERS: Record<Formation, FormationModifier> = {
  square: {
    id: 'square',
    name: '방형 대열',
    shortName: '방형',
    description: '전 방위 균형 진형. 측면 방어가 안정적이며 모든 스테이지 기본 대열.',
    changeApCost: 2,
    attack: { melee: 1.0, fire: 1.0, magic: 1.0 },
    defense: {
      front: { melee: 1.0, fire: 1.0, magic: 1.0 },
      side: { melee: 0.9, fire: 0.92, magic: 0.95 },
      rear: { melee: 0.78, fire: 0.82, magic: 0.88 },
    },
    moraleDamageMult: 1.0,
  },
  line: {
    id: 'line',
    name: '횡렬 대열',
    shortName: '횡렬',
    description: '전방 사격·일제사격 화력 극대화(1.45×). 단, 측면·후방 공격에 극도로 취약.',
    changeApCost: 2,
    attack: { melee: 1.0, fire: 1.45, magic: 1.0 },
    defense: {
      front: { melee: 1.0, fire: 1.0, magic: 0.9 },
      side: { melee: 0.55, fire: 0.62, magic: 0.75 },
      rear: { melee: 0.45, fire: 0.55, magic: 0.7 },
    },
    moraleDamageMult: 1.08,
  },
  column: {
    id: 'column',
    name: '종렬 대열',
    shortName: '종렬',
    description: '백병 돌격 특화(1.60×) 및 피사격 사기 저하 최소화. 측면 방어는 취약.',
    changeApCost: 2,
    attack: { melee: 1.6, fire: 0.6, magic: 0.9 },
    defense: {
      front: { melee: 1.12, fire: 1.15, magic: 0.95 },
      side: { melee: 0.6, fire: 0.68, magic: 0.8 },
      rear: { melee: 0.5, fire: 0.6, magic: 0.72 },
    },
    moraleDamageMult: 0.78,
  },
  skirmish: {
    id: 'skirmish',
    name: '산개 대열',
    shortName: '산개',
    description: '사격(1.40×) 및 마법(1.65×) 방어 극대화. 마도병 충전 시 필수 대열. 백병전 취약.',
    changeApCost: 2,
    attack: { melee: 0.7, fire: 0.85, magic: 1.0 },
    defense: {
      front: { melee: 0.55, fire: 1.4, magic: 1.65 },
      side: { melee: 0.55, fire: 1.35, magic: 1.6 },
      rear: { melee: 0.48, fire: 1.25, magic: 1.5 },
    },
    moraleDamageMult: 0.72,
  },
  wedge: {
    id: 'wedge',
    name: '설형 대열',
    shortName: '설형',
    description: '포위 돌파 및 정면·측면 동시 대응(백병공 1.20×, 측면방 1.10×).',
    changeApCost: 2,
    attack: { melee: 1.2, fire: 0.85, magic: 0.95 },
    defense: {
      front: { melee: 1.15, fire: 1.05, magic: 1.0 },
      side: { melee: 1.1, fire: 1.0, magic: 0.95 },
      rear: { melee: 0.72, fire: 0.78, magic: 0.85 },
    },
    moraleDamageMult: 0.9,
  },
};

export interface TerrainSpec {
  id: TerrainType;
  name: string;
  passable: boolean;
  /** 병과별 기본 이동 AP 비용 */
  moveCost: Record<UnitClass, number>;
  /** 지형 전투 보정 2×3 행렬 */
  matrix: StatMatrix2x3;
  description: string;
}

export const TERRAIN_SPECS: Record<TerrainType, TerrainSpec> = {
  plain: {
    id: 'plain',
    name: '평지',
    passable: true,
    moveCost: {
      infantry: 2,
      heavy_infantry: 2,
      cavalry: 2,
      dragoon: 2,
      mage: 2,
    },
    matrix: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    description: '표준 개활지. 보정 없음.',
  },
  road: {
    id: 'road',
    name: '도로',
    passable: true,
    moveCost: {
      infantry: 1,
      heavy_infantry: 1,
      cavalry: 1,
      dragoon: 1,
      mage: 1,
    },
    matrix: {
      meleeAtk: 1.15,
      fireAtk: 1.12,
      magicAtk: 1.0,
      meleeDef: 0.95,
      fireDef: 0.9,
      magicDef: 0.95,
    },
    description: '기동성 최고(AP 1) 및 공격력 상승. 방어력은 다소 낮음.',
  },
  forest: {
    id: 'forest',
    name: '삼림',
    passable: true,
    moveCost: {
      infantry: 3,
      heavy_infantry: 3,
      cavalry: 4,
      dragoon: 3,
      mage: 3,
    },
    matrix: {
      meleeAtk: 0.95,
      fireAtk: 0.9,
      magicAtk: 1.0,
      meleeDef: 1.18,
      fireDef: 1.38,
      magicDef: 1.12,
    },
    description: '기동성 저하 대신 사격 방어(1.38×)와 백병 방어(1.18×) 대폭 상승.',
  },
  wasteland: {
    id: 'wasteland',
    name: '황지',
    passable: true,
    moveCost: {
      infantry: 3,
      heavy_infantry: 3,
      cavalry: 3,
      dragoon: 3,
      mage: 3,
    },
    matrix: {
      meleeAtk: 0.95,
      fireAtk: 0.95,
      magicAtk: 1.05,
      meleeDef: 0.92,
      fireDef: 0.95,
      magicDef: 0.95,
    },
    description: '거친 황무지. 이동 AP 소모가 높고 방어에 불리.',
  },
  snow: {
    id: 'snow',
    name: '설원',
    passable: true,
    moveCost: {
      infantry: 4,
      heavy_infantry: 4,
      cavalry: 4,
      dragoon: 3,
      mage: 4,
    },
    matrix: {
      meleeAtk: 0.95,
      fireAtk: 0.95,
      magicAtk: 1.05,
      meleeDef: 1.02,
      fireDef: 1.08,
      magicDef: 1.0,
    },
    description: '눈 덮인 북방 대지. 쿼다군은 설원 적응으로 이동 AP가 1 덜 소모됨.',
  },
  water: {
    id: 'water',
    name: '하천',
    passable: false,
    moveCost: {
      infantry: 99,
      heavy_infantry: 99,
      cavalry: 99,
      dragoon: 99,
      mage: 99,
    },
    matrix: IDENTITY_MATRIX,
    description: '이동 불가 수역. 다리를 통해서만 도하 가능.',
  },
  bridge: {
    id: 'bridge',
    name: '철교',
    passable: true,
    moveCost: {
      infantry: 1,
      heavy_infantry: 1,
      cavalry: 1,
      dragoon: 1,
      mage: 1,
    },
    matrix: {
      meleeAtk: 1.05,
      fireAtk: 1.05,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 0.88,
      magicDef: 0.9,
    },
    description: '하천을 가로지르는 전략 요충지. 병목 방어에 적합.',
  },
  castle: {
    id: 'castle',
    name: '요새',
    passable: true,
    moveCost: {
      infantry: 2,
      heavy_infantry: 2,
      cavalry: 3,
      dragoon: 2,
      mage: 2,
    },
    matrix: {
      meleeAtk: 1.1,
      fireAtk: 1.15,
      magicAtk: 1.05,
      meleeDef: 1.42,
      fireDef: 1.45,
      magicDef: 1.28,
    },
    description: '석조 요새·성채. 전 방위 최고 수준의 방어 보정을 제공.',
  },
  depot: {
    id: 'depot',
    name: '병참기지',
    passable: true,
    moveCost: {
      infantry: 2,
      heavy_infantry: 2,
      cavalry: 2,
      dragoon: 2,
      mage: 2,
    },
    matrix: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 0.95,
      fireDef: 0.95,
      magicDef: 0.95,
    },
    description: '적군 보급·탄약 집적지. 아군 부대가 진입하면 즉시 습격·파괴됨.',
  },
};

/** 국가·병과·지형에 따른 실제 이동 AP 비용 계산 (쿼다군 설원 -1 우위 적용) */
export function getTerrainMoveCost(
  terrain: TerrainType,
  unitClass: UnitClass,
  faction: Faction
): number {
  const spec = TERRAIN_SPECS[terrain];
  if (!spec.passable) return 999;
  const base = spec.moveCost[unitClass];
  if (terrain === 'snow' && faction === 'quauda') {
    return Math.max(1, base - 1);
  }
  return base;
}

/** 사격 AP 비용 조회 (쿼다군 정예 보정) */
export function getFireApCost(unitClass: UnitClass, faction: Faction): number {
  const spec = UNIT_CLASS_SPECS[unitClass];
  return faction === 'quauda' ? spec.fireApQuauda : spec.fireApOther;
}

/** 일제사격 AP 비용 조회 (쿼다군 정예 보정) */
export function getVolleyApCost(unitClass: UnitClass, faction: Faction): number {
  const spec = UNIT_CLASS_SPECS[unitClass];
  return faction === 'quauda' ? spec.volleyApQuauda : spec.volleyApOther;
}

/** 원작 사기 게이지 4단계 색상 반환 */
export function getMoraleColor(morale: number): string {
  if (morale >= 70) return '#39c66c';
  if (morale >= 40) return '#e5c13b';
  if (morale >= 15) return '#c97630';
  return '#df3838';
}

export function getMoraleLabel(morale: number): string {
  if (morale >= 101) return '고양';
  if (morale >= 70) return '왕성';
  if (morale >= 40) return '보통';
  if (morale >= 15) return '동요';
  if (morale > 0) return '붕괴직전';
  return '와해';
}

/** 아군(쿼다) vs 적 연합군(라울·코넬) 진영 피아 식별 */
export function isSameSide(a: Faction, b: Faction): boolean {
  return (a === 'quauda') === (b === 'quauda');
}
