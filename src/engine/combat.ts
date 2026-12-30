import {
  getBattleShout,
  getDefenderReactionShout,
} from '../data/characters';
import { calculateEffectiveStats, manhattanDistance } from './commandAura';
import {
  DIRECTION_VECTORS,
  FORMATION_MODIFIERS,
  getFireApCost,
  getVolleyApCost,
  isSameSide,
  MAGIC_CAST_AP_COST,
  UNIT_CLASS_SPECS,
} from './constants';
import { getDirectionBetween } from './pathfinding';
import type {
  Battalion,
  CombatActionType,
  CombatPreview,
  CombatResult,
  DifficultyMode,
  GridCoord,
  RelativeFacing,
  TerrainType,
  WeatherType,
} from './types';

/** 공격자가 방어자 기준 정면/측면/후방 중 어느 쪽에 있는지 판정 */
export function getRelativeFacing(
  attacker: GridCoord,
  defender: { x: number; y: number; facing: Battalion['facing'] }
): RelativeFacing {
  const dx = attacker.x - defender.x;
  const dy = attacker.y - defender.y;
  const fv = DIRECTION_VECTORS[defender.facing];
  const dot = dx * fv.dx + dy * fv.dy;
  const cross = Math.abs(dx * fv.dy - dy * fv.dx);

  if (dot > 0 && dot >= cross) return 'front';
  if (dot < 0 && Math.abs(dot) >= cross) return 'rear';
  return 'side';
}

/**
 * 원작 마도병 사거리(바라보는 방향 전방 6칸 마름모/다이아몬드) 계산
 * - 거리 6: 폭 1 / 거리 5: 폭 3 / 거리 4: 폭 5 / 거리 3: 폭 7 / 거리 2: 폭 5 / 거리 1: 폭 3 (총 24칸)
 */
export function getMagicRangeTiles(
  caster: Pick<Battalion, 'x' | 'y' | 'facing'>,
  width: number,
  height: number
): GridCoord[] {
  const fv = DIRECTION_VECTORS[caster.facing];
  const rx = -fv.dy;
  const ry = fv.dx;
  const tiles: GridCoord[] = [];

  for (let f = 1; f <= 6; f++) {
    const maxSide = 3 - Math.abs(f - 3);
    for (let s = -maxSide; s <= maxSide; s++) {
      const tx = caster.x + fv.dx * f + rx * s;
      const ty = caster.y + fv.dy * f + ry * s;
      if (tx >= 0 && tx < width && ty >= 0 && ty < height) {
        tiles.push({ x: tx, y: ty });
      }
    }
  }
  return tiles;
}

/** 타깃 좌표가 마도병의 전방 6칸 마름모 사거리 안에 있는지 판정 */
export function isInMagicRange(
  caster: Pick<Battalion, 'x' | 'y' | 'facing'>,
  target: GridCoord
): boolean {
  const fv = DIRECTION_VECTORS[caster.facing];
  const rx = -fv.dy;
  const ry = fv.dx;
  const dx = target.x - caster.x;
  const dy = target.y - caster.y;
  const f = dx * fv.dx + dy * fv.dy;
  const s = Math.abs(dx * rx + dy * ry);
  return f >= 1 && f <= 6 && Math.abs(f - 3) + s <= 3;
}

/** 사격·일제사격 가능 타일 목록 */
export function getFireRangeTiles(
  unit: Pick<Battalion, 'x' | 'y' | 'facing' | 'unitClass'>,
  width: number,
  height: number
): GridCoord[] {
  if (unit.unitClass === 'mage') return [];
  const fv = DIRECTION_VECTORS[unit.facing];
  const rx = -fv.dy;
  const ry = fv.dx;
  const candidates: GridCoord[] = [
    { x: unit.x + fv.dx, y: unit.y + fv.dy },
    { x: unit.x + fv.dx * 2, y: unit.y + fv.dy * 2 },
  ];

  if (unit.unitClass === 'cavalry') {
    candidates.push(
      { x: unit.x + rx, y: unit.y + ry },
      { x: unit.x - rx, y: unit.y - ry }
    );
  }

  return candidates.filter(
    (c) => c.x >= 0 && c.x < width && c.y >= 0 && c.y < height
  );
}

/** 요격 사격(적 턴 진입 시 자동 사격) 감시 타일 목록 */
export function getOverwatchTiles(
  unit: Pick<Battalion, 'x' | 'y' | 'facing' | 'unitClass'>,
  width: number,
  height: number
): GridCoord[] {
  if (unit.unitClass === 'mage') return [];
  const fv = DIRECTION_VECTORS[unit.facing];
  const rx = -fv.dy;
  const ry = fv.dx;
  const candidates: GridCoord[] = [{ x: unit.x + fv.dx, y: unit.y + fv.dy }];

  if (unit.unitClass === 'cavalry') {
    candidates.push(
      { x: unit.x + rx, y: unit.y + ry },
      { x: unit.x - rx, y: unit.y - ry }
    );
  }

  return candidates.filter(
    (c) => c.x >= 0 && c.x < width && c.y >= 0 && c.y < height
  );
}

/** 전장 전체의 적군 위협 범위(충전 마도병 즉사 구역 + 미충전 마도 구역 + 요격 사격 감시 구역) 산출 */
export function getAllEnemyThreatTiles(
  units: Battalion[],
  width: number,
  height: number
): {
  chargedMagic: GridCoord[];
  pendingMagic: GridCoord[];
  overwatch: GridCoord[];
} {
  const chargedSet = new Map<string, GridCoord>();
  const pendingSet = new Map<string, GridCoord>();
  const overwatchSet = new Map<string, GridCoord>();

  for (const u of units) {
    if (u.troops <= 0 || u.faction === 'quauda') continue;
    if (u.unitClass === 'mage') {
      const tiles = getMagicRangeTiles(u, width, height);
      for (const t of tiles) {
        const k = `${t.x},${t.y}`;
        if (u.magicCharged) chargedSet.set(k, t);
        else pendingSet.set(k, t);
      }
    } else if (
      u.morale > 0 &&
      u.ammo >= 1 &&
      u.ap >= getFireApCost(u.unitClass, u.faction)
    ) {
      const tiles = getOverwatchTiles(u, width, height);
      for (const t of tiles) {
        overwatchSet.set(`${t.x},${t.y}`, t);
      }
    }
  }

  return {
    chargedMagic: Array.from(chargedSet.values()),
    pendingMagic: Array.from(pendingSet.values()),
    overwatch: Array.from(overwatchSet.values()),
  };
}

/** 전투 행동별 타격 가능 사거리 타일 목록 */
export function getActionRangeTiles(
  unit: Battalion,
  actionType: CombatActionType,
  width: number,
  height: number
): GridCoord[] {
  if (actionType === 'magic') {
    return unit.unitClass === 'mage' ? getMagicRangeTiles(unit, width, height) : [];
  }
  if (actionType === 'fire' || actionType === 'volley') {
    return getFireRangeTiles(unit, width, height);
  }
  if (actionType === 'grenade') {
    if (unit.unitClass !== 'dragoon') return [];
    const dirs = [
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
    ];
    return dirs
      .map((d) => ({ x: unit.x + d.dx, y: unit.y + d.dy }))
      .filter((c) => c.x >= 0 && c.x < width && c.y >= 0 && c.y < height);
  }
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];
  return dirs
    .map((d) => ({ x: unit.x + d.dx, y: unit.y + d.dy }))
    .filter((c) => c.x >= 0 && c.x < width && c.y >= 0 && c.y < height);
}

/** 전투 행동별 필요 AP와 탄약 산출 */
export function getCombatCost(
  unit: Battalion,
  actionType: CombatActionType
): { apCost: number; ammoCost: number } {
  const spec = UNIT_CLASS_SPECS[unit.unitClass];
  switch (actionType) {
    case 'melee':
      return { apCost: spec.meleeAp, ammoCost: 0 };
    case 'fire':
      return { apCost: getFireApCost(unit.unitClass, unit.faction), ammoCost: 1 };
    case 'volley':
      return { apCost: getVolleyApCost(unit.unitClass, unit.faction), ammoCost: 25 };
    case 'grenade':
      return { apCost: spec.grenadeAp, ammoCost: 0 };
    case 'magic':
      return { apCost: MAGIC_CAST_AP_COST, ammoCost: 0 };
  }
}

/** 전투 실행 가능 여부 및 예상 피해/사기 손실 프리뷰 계산 */
export function previewCombat(
  attacker: Battalion,
  defender: Battalion,
  actionType: CombatActionType,
  allUnits: Battalion[],
  grid: TerrainType[][],
  difficulty: DifficultyMode = 'classic'
): CombatPreview {
  const { apCost, ammoCost } = getCombatCost(attacker, actionType);
  const relativeFacing = getRelativeFacing(attacker, defender);
  const dist = manhattanDistance(attacker, defender);
  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  let canExecute = true;
  let blockedReason: string | undefined;

  if (isSameSide(attacker.faction, defender.faction)) {
    canExecute = false;
    blockedReason = '아군(동맹) 부대는 공격할 수 없습니다.';
  } else if (attacker.troops <= 0 || defender.troops <= 0) {
    canExecute = false;
    blockedReason = '이미 괴멸한 부대입니다.';
  } else if (attacker.morale <= 0) {
    canExecute = false;
    blockedReason =
      '사기가 와해(0)된 부대는 사단 지휘권이나 성채에서 수습하기 전까지 공격할 수 없습니다.';
  } else if (attacker.ap < apCost) {
    canExecute = false;
    blockedReason = `행동력(AP)이 부족합니다 (필요 ${apCost}, 보유 ${attacker.ap}).`;
  } else if (attacker.ammo < ammoCost) {
    canExecute = false;
    blockedReason = `탄약이 부족합니다 (필요 ${ammoCost}, 보유 ${attacker.ammo}).`;
  } else if (actionType === 'grenade') {
    if (attacker.unitClass !== 'dragoon') {
      canExecute = false;
      blockedReason = '척탄 돌격은 용기병 전용입니다.';
    } else if (attacker.grenades <= 0) {
      canExecute = false;
      blockedReason = '척탄 잔여 횟수가 없습니다.';
    } else if (dist !== 1) {
      canExecute = false;
      blockedReason = '척탄 돌격은 인접한 적에게만 사용할 수 있습니다.';
    }
  } else if (actionType === 'magic') {
    if (attacker.unitClass !== 'mage') {
      canExecute = false;
      blockedReason = '마법은 마도병 전용입니다.';
    } else if (!attacker.magicCharged) {
      canExecute = false;
      blockedReason = '먼저 마력을 충전해야 합니다 (1턴 대기 필요).';
    } else if (!isInMagicRange(attacker, defender)) {
      canExecute = false;
      blockedReason = '전방 6칸 마름모 마법 사거리 밖입니다.';
    }
  } else if (actionType === 'fire' || actionType === 'volley') {
    if (attacker.unitClass === 'mage') {
      canExecute = false;
      blockedReason = '마도병은 사격할 수 없습니다.';
    } else {
      const rangeTiles = getFireRangeTiles(attacker, width, height);
      if (!rangeTiles.some((t) => t.x === defender.x && t.y === defender.y)) {
        canExecute = false;
        blockedReason = '사격 사거리(전방) 밖입니다. 방향을 먼저 전환하세요.';
      }
    }
  } else if (actionType === 'melee') {
    if (attacker.unitClass === 'mage') {
      canExecute = false;
      blockedReason = '마도병은 백병전을 수행할 수 없습니다.';
    } else if (dist !== 1) {
      canExecute = false;
      blockedReason = '백병전은 인접한 적에게만 가능합니다.';
    } else if (
      (attacker.unitClass === 'infantry' || attacker.unitClass === 'heavy_infantry') &&
      defender.unitClass === 'cavalry' &&
      relativeFacing === 'rear'
    ) {
      canExecute = false;
      blockedReason = '보병은 기병의 후방에서 백병전을 걸 수 없습니다 (원작 규칙).';
    }
  }

  const atkEff = calculateEffectiveStats(attacker, allUnits, grid);
  const defEff = calculateEffectiveStats(defender, allUnits, grid);
  const atkForm = FORMATION_MODIFIERS[attacker.formation];
  const defForm = FORMATION_MODIFIERS[defender.formation];
  const atkSpec = UNIT_CLASS_SPECS[attacker.unitClass];
  const defSpec = UNIT_CLASS_SPECS[defender.unitClass];

  const atkMoraleRatio = Math.max(0.15, Math.min(1.35, attacker.morale / 100));
  const atkMoraleFactor =
    atkSpec.lowMoraleResilience + (1 - atkSpec.lowMoraleResilience) * atkMoraleRatio;
  const defMoraleRatio = Math.max(0.08, Math.min(1.35, defender.morale / 100));

  const flankingBonus =
    relativeFacing === 'rear' ? 1.45 : relativeFacing === 'side' ? 1.25 : 1.0;

  // 3단계 난이도 보정 (전략가 표준: 적 화력 0.84× / 원작 정통: 1.00× / 미치광이 왕 극한: 적 화력 1.15× · 사기 결속 0.88×)
  const diffAtkMult =
    attacker.faction !== 'quauda'
      ? difficulty === 'strategist'
        ? 0.84
        : difficulty === 'mad_king'
          ? 1.15
          : 1.0
      : 1.0;
  const diffCounterMult =
    defender.faction !== 'quauda'
      ? difficulty === 'strategist'
        ? 0.85
        : difficulty === 'mad_king'
          ? 1.14
          : 1.0
      : 1.0;
  const diffEnemyMoraleResist =
    defender.faction !== 'quauda'
      ? difficulty === 'strategist'
        ? 1.06
        : difficulty === 'mad_king'
          ? 0.88
          : 1.0
      : 1.0;

  // 원작 고증: 병력이 월등히 앞설 때(1.6배 이상) 압도 보정
  const outnumberBonus =
    defender.troops > 0 && attacker.troops >= defender.troops * 1.6 ? 1.12 : 1.0;

  let defTroopLoss = 0;
  let defMoraleLoss = 0;
  let atkTroopLoss = 0;
  let atkMoraleLoss = 0;
  let canCounter = false;

  const defenderIsFragileMage =
    defender.unitClass === 'mage' && defender.maxTroops <= 60;

  // 원작 고증: 사기가 건재한(>=50) 보병/중보병 정면에 기병이 무모하게 백병 돌격할 때의 불리함
  const isCavFrontalVsSteadyInf =
    actionType === 'melee' &&
    attacker.unitClass === 'cavalry' &&
    (defender.unitClass === 'infantry' ||
      defender.unitClass === 'heavy_infantry') &&
    relativeFacing === 'front' &&
    defender.morale >= 50;

  if (actionType === 'fire' || actionType === 'volley') {
    const isVolley = actionType === 'volley';
    const rangeFalloff = dist >= 2 ? 0.78 : 1.0;
    const atkPower =
      atkEff.combinedMatrix.fireAtk *
      atkForm.attack.fire *
      atkSpec.firePower *
      (0.55 + 0.45 * atkMoraleRatio) *
      Math.sqrt(attacker.troops / 700) *
      rangeFalloff *
      outnumberBonus *
      diffAtkMult;

    const defPower = Math.max(
      0.35,
      defEff.combinedMatrix.fireDef * defForm.defense[relativeFacing].fire
    );

    const ratio = (atkPower / defPower) * flankingBonus;
    const baseTroopDmg = isVolley ? 95 : 48;
    const baseMoraleDmg = isVolley ? 34 : 18;

    defTroopLoss = Math.round(baseTroopDmg * ratio);
    defMoraleLoss = Math.round(
      baseMoraleDmg *
        ratio *
        defSpec.fireMoraleVulnerability *
        defForm.moraleDamageMult *
        diffEnemyMoraleResist
    );
  } else if (actionType === 'melee') {
    const atkPower =
      atkEff.combinedMatrix.meleeAtk *
      atkForm.attack.melee *
      atkSpec.meleePower *
      atkMoraleFactor *
      (attacker.troops / 650) *
      outnumberBonus *
      diffAtkMult;

    const defPower = Math.max(
      0.3,
      defEff.combinedMatrix.meleeDef *
        defForm.defense[relativeFacing].melee *
        (0.28 + 0.72 * defMoraleRatio)
    );

    const lowMoraleCrush =
      defender.morale <= 0
        ? 2.85
        : defender.morale < 25
          ? 2.05
          : defender.morale < 50
            ? 1.45
            : 1.0;

    const cavVsInfPenalty =
      attacker.unitClass === 'cavalry' &&
      (defender.unitClass === 'infantry' || defender.unitClass === 'heavy_infantry') &&
      relativeFacing === 'front'
        ? isCavFrontalVsSteadyInf
          ? 0.76
          : 0.85
        : 1.0;

    const ratio =
      (atkPower / defPower) * flankingBonus * lowMoraleCrush * cavVsInfPenalty;
    defTroopLoss = Math.round(165 * ratio);

    if (isCavFrontalVsSteadyInf) {
      // 원작 고증: 건재한 보병 정면에 기병 돌격 시 보병 사기는 1~3밖에 깎이지 않음
      defMoraleLoss = Math.min(3, Math.max(1, Math.round(ratio * 2)));
    } else {
      defMoraleLoss = Math.round(
        (attacker.troops > defender.troops * 1.35 ? 14 : 7) *
          Math.min(2.0, ratio) *
          defForm.moraleDamageMult *
          diffEnemyMoraleResist
      );
    }

    const remainingDefTroops = Math.max(0, defender.troops - defTroopLoss);
    if (
      remainingDefTroops > 0 &&
      defender.unitClass !== 'mage' &&
      defender.morale > 0 &&
      relativeFacing !== 'rear'
    ) {
      canCounter = true;
      const counterRatio =
        ((defEff.combinedMatrix.meleeAtk *
          defSpec.meleePower *
          (0.35 + 0.65 * defMoraleRatio) *
          (remainingDefTroops / 750)) /
          Math.max(0.4, atkEff.combinedMatrix.meleeDef * atkForm.defense.front.melee)) *
        diffCounterMult;

      const sideCounterPenalty = relativeFacing === 'side' ? 0.55 : 0.85;
      atkTroopLoss = Math.round(92 * counterRatio * sideCounterPenalty);
      atkMoraleLoss = Math.round(5 * counterRatio * sideCounterPenalty);

      if (attacker.unitClass === 'cavalry' && defender.unitClass === 'infantry') {
        atkTroopLoss = Math.round(
          atkTroopLoss * (isCavFrontalVsSteadyInf ? 1.38 : 1.25)
        );
      }
      if (defender.unitClass === 'heavy_infantry') {
        atkTroopLoss = Math.round(
          atkTroopLoss * (isCavFrontalVsSteadyInf ? 1.35 : 1.24)
        );
      }
    }
  } else if (actionType === 'grenade') {
    const lowMoraleBonus =
      defender.morale <= 20 ? 1.85 : defender.morale <= 55 ? 1.45 : 1.05;
    const atkPower =
      (atkEff.combinedMatrix.meleeAtk * 0.5 +
        atkEff.combinedMatrix.fireAtk * 0.65) *
      diffAtkMult;
    const defPower = Math.max(
      0.4,
      (defEff.combinedMatrix.fireDef * defForm.defense[relativeFacing].fire +
        defEff.combinedMatrix.meleeDef * defForm.defense[relativeFacing].melee) *
        0.5
    );
    const ratio = (atkPower / defPower) * flankingBonus * lowMoraleBonus;
    defTroopLoss = Math.round(310 * ratio);
    defMoraleLoss = Math.round(
      48 * ratio * defForm.moraleDamageMult * diffEnemyMoraleResist
    );
    canCounter = false;
  } else if (actionType === 'magic') {
    const atkPower =
      atkEff.combinedMatrix.magicAtk * atkForm.attack.magic * diffAtkMult;
    const defPower = Math.max(
      0.4,
      defEff.combinedMatrix.magicDef * defForm.defense[relativeFacing].magic
    );
    const ratio = atkPower / defPower;
    defTroopLoss = Math.round(360 * ratio);
    defMoraleLoss = Math.round(
      82 * ratio * defForm.moraleDamageMult * diffEnemyMoraleResist
    );
    canCounter = false;
  }

  if (defenderIsFragileMage && defTroopLoss > 0) {
    defTroopLoss = defender.troops;
    defMoraleLoss = defender.morale;
    atkTroopLoss = 0;
    atkMoraleLoss = 0;
    canCounter = false;
  }

  defTroopLoss = Math.min(defender.troops, Math.max(canExecute ? 1 : 0, defTroopLoss));
  defMoraleLoss = Math.min(defender.morale, Math.max(0, defMoraleLoss));
  atkTroopLoss = Math.min(attacker.troops, Math.max(0, atkTroopLoss));
  atkMoraleLoss = Math.min(attacker.morale, Math.max(0, atkMoraleLoss));

  // 원작 전술 보정 요인 배지 생성
  const modifiers: CombatPreview['modifiers'] = [];
  if (atkEff.inCommandAura) {
    modifiers.push({ label: '사단 지휘권', tone: 'good' });
  } else {
    modifiers.push({ label: '지휘 이탈 1.0×', tone: 'warn' });
  }
  if (relativeFacing === 'rear') {
    modifiers.push({ label: '후방 강타 1.45×', tone: 'good' });
  } else if (relativeFacing === 'side') {
    modifiers.push({ label: '측면 기습 1.25×', tone: 'good' });
  }
  if (actionType === 'melee' && attacker.formation === 'column') {
    modifiers.push({ label: '종렬 돌격 1.60×', tone: 'good' });
  } else if ((actionType === 'fire' || actionType === 'volley') && attacker.formation === 'line') {
    modifiers.push({ label: '횡렬 사격 1.45×', tone: 'good' });
  } else if (actionType === 'melee' && attacker.formation === 'wedge') {
    modifiers.push({ label: '설형 돌파 1.20×', tone: 'good' });
  }
  if (actionType === 'magic' && defender.formation === 'skirmish') {
    modifiers.push({ label: '적 산개 마방 1.65×', tone: 'warn' });
  }
  if (actionType === 'melee' && defender.morale < 50) {
    modifiers.push({
      label: defender.morale <= 0 ? '적 와해 2.85×' : defender.morale < 25 ? '적 저사기 2.05×' : '적 사기저하 1.45×',
      tone: 'good',
    });
  }
  if (isCavFrontalVsSteadyInf) {
    modifiers.push({ label: '기병 정면돌격 불리', tone: 'warn' });
  } else if (
    actionType === 'melee' &&
    defender.unitClass === 'heavy_infantry' &&
    defender.morale >= 55 &&
    relativeFacing === 'front'
  ) {
    modifiers.push({ label: '적 중보병 강반격', tone: 'warn' });
  }
  if (outnumberBonus > 1.0 && !defenderIsFragileMage) {
    modifiers.push({ label: '병력 압도 1.12×', tone: 'good' });
  }
  if (defenderIsFragileMage) {
    modifiers.push({ label: '마도병 즉각 섬멸', tone: 'good' });
  }
  if (actionType === 'grenade') {
    modifiers.push({ label: '척탄·반격불가', tone: 'good' });
  }
  if (ammoCost > 0 && attacker.ammo - ammoCost < 25) {
    modifiers.push({ label: `잔여 탄약 ${Math.max(0, attacker.ammo - ammoCost)}`, tone: 'warn' });
  }

  return {
    actionType,
    attackerId: attacker.id,
    defenderId: defender.id,
    apCost,
    ammoCost,
    relativeFacing,
    canCounter,
    canExecute,
    blockedReason,
    estimatedDefenderTroopLoss: defTroopLoss,
    estimatedDefenderMoraleLoss: defMoraleLoss,
    estimatedAttackerTroopLoss: atkTroopLoss,
    estimatedAttackerMoraleLoss: atkMoraleLoss,
    modifiers,
  };
}

/** 실제 전투 실행 및 업데이트된 유닛 쌍 + 시네마틱 전투 결과 반환 */
export function executeCombat(
  attacker: Battalion,
  defender: Battalion,
  actionType: CombatActionType,
  allUnits: Battalion[],
  grid: TerrainType[][],
  isOverwatch = false,
  difficulty: DifficultyMode = 'classic',
  weather: WeatherType = 'clear'
): {
  updatedAttacker: Battalion;
  updatedDefender: Battalion;
  result: CombatResult;
} {
  const preview = previewCombat(
    attacker,
    defender,
    actionType,
    allUnits,
    grid,
    difficulty
  );
  const atkFacing = isOverwatch
    ? attacker.facing
    : getDirectionBetween(attacker, defender);

  const defTroopsAfter = Math.max(
    0,
    defender.troops - preview.estimatedDefenderTroopLoss
  );
  const defMoraleAfter = Math.max(
    0,
    defender.morale - preview.estimatedDefenderMoraleLoss
  );
  const atkTroopsAfter = Math.max(
    0,
    attacker.troops - preview.estimatedAttackerTroopLoss
  );
  const atkMoraleAfter = Math.max(
    0,
    attacker.morale - preview.estimatedAttackerMoraleLoss
  );

  const updatedAttacker: Battalion = {
    ...attacker,
    facing: atkFacing,
    ap: Math.max(0, attacker.ap - preview.apCost),
    ammo: Math.max(0, attacker.ammo - preview.ammoCost),
    grenades:
      actionType === 'grenade'
        ? Math.max(0, attacker.grenades - 1)
        : attacker.grenades,
    magicCharged: actionType === 'magic' ? false : attacker.magicCharged,
    troops: atkTroopsAfter,
    morale: atkMoraleAfter,
  };

  const updatedDefender: Battalion = {
    ...defender,
    troops: defTroopsAfter,
    morale: defMoraleAfter,
    aiBehavior: defender.faction !== 'quauda' ? 'engaged' : defender.aiBehavior,
  };

  const counterOccurred =
    preview.canCounter && preview.estimatedAttackerTroopLoss > 0;
  const defenderDestroyed = defTroopsAfter <= 0;

  const shoutText = getBattleShout(attacker.commanderId, actionType, isOverwatch);
  const defenderShoutText = getDefenderReactionShout({
    commanderId: defender.commanderId,
    relativeFacing: preview.relativeFacing,
    defenderDestroyed,
    defenderMoraleBefore: defender.morale,
    defenderMoraleAfter: defMoraleAfter,
    counterOccurred,
  });

  const result: CombatResult = {
    id: `combat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actionType,
    isOverwatch,
    attackerId: attacker.id,
    attackerCommanderId: attacker.commanderId,
    attackerPortraitId: attacker.portraitId,
    attackerName: attacker.name,
    attackerFaction: attacker.faction,
    attackerClass: attacker.unitClass,
    attackerFormation: attacker.formation,
    attackerTroopsBefore: attacker.troops,
    attackerTroopsAfter: atkTroopsAfter,
    attackerMoraleBefore: attacker.morale,
    attackerMoraleAfter: atkMoraleAfter,
    defenderId: defender.id,
    defenderCommanderId: defender.commanderId,
    defenderPortraitId: defender.portraitId,
    defenderName: defender.name,
    defenderFaction: defender.faction,
    defenderClass: defender.unitClass,
    defenderFormation: defender.formation,
    defenderTroopsBefore: defender.troops,
    defenderTroopsAfter: defTroopsAfter,
    defenderMoraleBefore: defender.morale,
    defenderMoraleAfter: defMoraleAfter,
    relativeFacing: preview.relativeFacing,
    defenderDestroyed,
    attackerDestroyed: atkTroopsAfter <= 0,
    counterOccurred,
    terrain: grid[defender.y]?.[defender.x] ?? 'plain',
    weather,
    shoutText,
    defenderShoutText,
    modifiers: preview.modifiers,
  };

  return { updatedAttacker, updatedDefender, result };
}

/** 이동 시 대기 요격 사격(Overwatch) 발동 대상 탐색 */
export function findOverwatchShooter(
  movingUnit: Battalion,
  dest: GridCoord,
  allUnits: Battalion[],
  width: number,
  height: number
): Battalion | null {
  for (const watcher of allUnits) {
    if (watcher.troops <= 0) continue;
    if (isSameSide(watcher.faction, movingUnit.faction)) continue;
    if (watcher.unitClass === 'mage') continue;
    if (watcher.morale <= 0) continue;

    const fireAp = getFireApCost(watcher.unitClass, watcher.faction);
    if (watcher.ap < fireAp || watcher.ammo < 1) continue;

    const tiles = getOverwatchTiles(watcher, width, height);
    if (tiles.some((t) => t.x === dest.x && t.y === dest.y)) {
      return watcher;
    }
  }
  return null;
}
