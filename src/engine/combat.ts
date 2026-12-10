import { calculateEffectiveStats, manhattanDistance } from './commandAura';
import {
  DIRECTION_VECTORS,
  FORMATION_MODIFIERS,
  getFireApCost,
  getVolleyApCost,
  MAGIC_CAST_AP_COST,
  UNIT_CLASS_SPECS,
} from './constants';
import { getDirectionBetween } from './pathfinding';
import type {
  Battalion,
  CombatActionType,
  CombatPreview,
  CombatResult,
  GridCoord,
  RelativeFacing,
  TerrainType,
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
 * - 거리 6: 폭 1 (|s| <= 0)
 * - 거리 5: 폭 3 (|s| <= 1)
 * - 거리 4: 폭 5 (|s| <= 2)
 * - 거리 3: 폭 7 (|s| <= 3)
 * - 거리 2: 폭 5 (|s| <= 2)
 * - 거리 1: 폭 3 (|s| <= 1)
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

/** 사격·일제사격 가능 타일 목록 (보병/중보병/용기병: 전방 1~2칸, 기병: 전방 1~2칸 + 좌우 1칸) */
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

  // 원작 규칙: 기병은 후방을 제외한 전방과 양옆 사격 가능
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
  // 백병전: 인접 4방향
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
  grid: TerrainType[][]
): CombatPreview {
  const { apCost, ammoCost } = getCombatCost(attacker, actionType);
  const relativeFacing = getRelativeFacing(attacker, defender);
  const dist = manhattanDistance(attacker, defender);
  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  let canExecute = true;
  let blockedReason: string | undefined;

  if (attacker.faction === defender.faction) {
    canExecute = false;
    blockedReason = '아군 부대는 공격할 수 없습니다.';
  } else if (attacker.troops <= 0 || defender.troops <= 0) {
    canExecute = false;
    blockedReason = '이미 괴멸한 부대입니다.';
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
      // 원작 고유 전술 규칙: 보병은 기병의 후방에서 백병전을 걸 수 없음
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

  // 사기 계수 (중보병은 낮은 사기에서도 백병전 효율을 잘 유지함)
  const atkMoraleRatio = Math.max(0.15, Math.min(1.35, attacker.morale / 100));
  const atkMoraleFactor =
    atkSpec.lowMoraleResilience + (1 - atkSpec.lowMoraleResilience) * atkMoraleRatio;
  const defMoraleRatio = Math.max(0.08, Math.min(1.35, defender.morale / 100));

  // 방향 보정 (측면·후방 기습 시 추가 위력)
  const flankingBonus =
    relativeFacing === 'rear' ? 1.45 : relativeFacing === 'side' ? 1.25 : 1.0;

  let defTroopLoss = 0;
  let defMoraleLoss = 0;
  let atkTroopLoss = 0;
  let atkMoraleLoss = 0;
  let canCounter = false;

  // 마도병은 극소 병력이라 일반 공격에도 사실상 일격 전멸 (원작 고증)
  const defenderIsFragileMage =
    defender.unitClass === 'mage' && defender.maxTroops <= 60;

  if (actionType === 'fire' || actionType === 'volley') {
    const isVolley = actionType === 'volley';
    const rangeFalloff = dist >= 2 ? 0.78 : 1.0;
    const atkPower =
      atkEff.combinedMatrix.fireAtk *
      atkForm.attack.fire *
      atkSpec.firePower *
      (0.55 + 0.45 * atkMoraleRatio) *
      Math.sqrt(attacker.troops / 700) *
      rangeFalloff;

    const defPower = Math.max(
      0.35,
      defEff.combinedMatrix.fireDef * defForm.defense[relativeFacing].fire
    );

    const ratio = (atkPower / defPower) * flankingBonus;
    // 사격은 병력 손실보다 적 사기 붕괴에 특화 (일제사격은 사기 타격 대폭 강화)
    const baseTroopDmg = isVolley ? 95 : 48;
    const baseMoraleDmg = isVolley ? 34 : 18;

    defTroopLoss = Math.round(baseTroopDmg * ratio);
    defMoraleLoss = Math.round(
      baseMoraleDmg *
        ratio *
        defSpec.fireMoraleVulnerability *
        defForm.moraleDamageMult
    );
  } else if (actionType === 'melee') {
    const atkPower =
      atkEff.combinedMatrix.meleeAtk *
      atkForm.attack.melee *
      atkSpec.meleePower *
      atkMoraleFactor *
      (attacker.troops / 650);

    const defPower = Math.max(
      0.3,
      defEff.combinedMatrix.meleeDef *
        defForm.defense[relativeFacing].melee *
        (0.28 + 0.72 * defMoraleRatio)
    );

    // 방어자 사기가 낮을수록 백병전 학살 피해가 기하급수적으로 상승 (원작 핵심 공식)
    const lowMoraleCrush =
      defender.morale <= 0
        ? 2.85
        : defender.morale < 25
          ? 2.05
          : defender.morale < 50
            ? 1.45
            : 1.0;

    // 기병 vs 보병 백병 시 정면에서는 기병 손실이 다소 크고 보병 사기 소폭 감소
    const cavVsInfPenalty =
      attacker.unitClass === 'cavalry' &&
      (defender.unitClass === 'infantry' || defender.unitClass === 'heavy_infantry') &&
      relativeFacing === 'front'
        ? 0.82
        : 1.0;

    const ratio = (atkPower / defPower) * flankingBonus * lowMoraleCrush * cavVsInfPenalty;
    defTroopLoss = Math.round(165 * ratio);
    defMoraleLoss = Math.round(
      (attacker.troops > defender.troops * 1.35 ? 14 : 7) *
        Math.min(2.0, ratio) *
        defForm.moraleDamageMult
    );

    // 백병전 반격 판정 (방어자가 살아있고, 마도병이 아니며, 사기 > 0이고, 후방 기습이 아닐 때)
    const remainingDefTroops = Math.max(0, defender.troops - defTroopLoss);
    if (
      remainingDefTroops > 0 &&
      defender.unitClass !== 'mage' &&
      defender.morale > 0 &&
      relativeFacing !== 'rear'
    ) {
      canCounter = true;
      const counterRatio =
        (defEff.combinedMatrix.meleeAtk *
          defSpec.meleePower *
          (0.35 + 0.65 * defMoraleRatio) *
          (remainingDefTroops / 750)) /
        Math.max(0.4, atkEff.combinedMatrix.meleeDef * atkForm.defense.front.melee);

      const sideCounterPenalty = relativeFacing === 'side' ? 0.55 : 0.85;
      atkTroopLoss = Math.round(92 * counterRatio * sideCounterPenalty);
      atkMoraleLoss = Math.round(5 * counterRatio * sideCounterPenalty);

      // 원작 6.2.1: 기병이 보병과 백병 시 기병 손실 증가
      if (attacker.unitClass === 'cavalry' && defender.unitClass === 'infantry') {
        atkTroopLoss = Math.round(atkTroopLoss * 1.28);
      }
      if (defender.unitClass === 'heavy_infantry') {
        atkTroopLoss = Math.round(atkTroopLoss * 1.22);
      }
    }
  } else if (actionType === 'grenade') {
    // 용기병 척탄 돌격: 반격 불가 + 막대한 사기/병력 피해 (사기 반감 시 600~800 격멸)
    const lowMoraleBonus =
      defender.morale <= 20 ? 1.85 : defender.morale <= 55 ? 1.45 : 1.05;
    const atkPower =
      atkEff.combinedMatrix.meleeAtk *
      0.5 +
      atkEff.combinedMatrix.fireAtk * 0.65;
    const defPower = Math.max(
      0.4,
      (defEff.combinedMatrix.fireDef * defForm.defense[relativeFacing].fire +
        defEff.combinedMatrix.meleeDef * defForm.defense[relativeFacing].melee) *
        0.5
    );
    const ratio = (atkPower / defPower) * flankingBonus * lowMoraleBonus;
    defTroopLoss = Math.round(310 * ratio);
    defMoraleLoss = Math.round(48 * ratio * defForm.moraleDamageMult);
    canCounter = false;
  } else if (actionType === 'magic') {
    // 마도병 충전 포격: 어떤 병종이든 300~450명 증발 + 사기 거의 전멸 (산개 진형으로 경감)
    const atkPower = atkEff.combinedMatrix.magicAtk * atkForm.attack.magic;
    const defPower = Math.max(
      0.4,
      defEff.combinedMatrix.magicDef * defForm.defense[relativeFacing].magic
    );
    const ratio = atkPower / defPower;
    defTroopLoss = Math.round(360 * ratio);
    defMoraleLoss = Math.round(82 * ratio * defForm.moraleDamageMult);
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
  };
}

/** 실제 전투 실행 및 업데이트된 유닛 쌍 + 전투 결과 반환 */
export function executeCombat(
  attacker: Battalion,
  defender: Battalion,
  actionType: CombatActionType,
  allUnits: Battalion[],
  grid: TerrainType[][],
  isOverwatch = false
): {
  updatedAttacker: Battalion;
  updatedDefender: Battalion;
  result: CombatResult;
} {
  const preview = previewCombat(attacker, defender, actionType, allUnits, grid);
  const atkFacing = isOverwatch
    ? attacker.facing
    : getDirectionBetween(attacker, defender);

  const defTroopsAfter = Math.max(0, defender.troops - preview.estimatedDefenderTroopLoss);
  const defMoraleAfter = Math.max(0, defender.morale - preview.estimatedDefenderMoraleLoss);
  const atkTroopsAfter = Math.max(0, attacker.troops - preview.estimatedAttackerTroopLoss);
  const atkMoraleAfter = Math.max(0, attacker.morale - preview.estimatedAttackerMoraleLoss);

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
    // 피격 시 적 AI는 즉시 교전 각성 상태로 전환
    aiBehavior: defender.faction !== 'quauda' ? 'engaged' : defender.aiBehavior,
  };

  const result: CombatResult = {
    id: `combat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actionType,
    isOverwatch,
    attackerId: attacker.id,
    attackerName: attacker.name,
    attackerFaction: attacker.faction,
    attackerClass: attacker.unitClass,
    attackerFormation: attacker.formation,
    attackerTroopsBefore: attacker.troops,
    attackerTroopsAfter: atkTroopsAfter,
    attackerMoraleBefore: attacker.morale,
    attackerMoraleAfter: atkMoraleAfter,
    defenderId: defender.id,
    defenderName: defender.name,
    defenderFaction: defender.faction,
    defenderClass: defender.unitClass,
    defenderFormation: defender.formation,
    defenderTroopsBefore: defender.troops,
    defenderTroopsAfter: defTroopsAfter,
    defenderMoraleBefore: defender.morale,
    defenderMoraleAfter: defMoraleAfter,
    relativeFacing: preview.relativeFacing,
    defenderDestroyed: defTroopsAfter <= 0,
    attackerDestroyed: atkTroopsAfter <= 0,
    counterOccurred: preview.canCounter && preview.estimatedAttackerTroopLoss > 0,
    terrain: grid[defender.y]?.[defender.x] ?? 'plain',
  };

  return { updatedAttacker, updatedDefender, result };
}

/**
 * 이동 시 적군(또는 아군)의 대기 요격 사격(Overwatch) 발동 대상 탐색
 * - 사격 AP와 탄약을 남겨두고 대기 중인 적 대대의 전방(기병은 전방·좌우) 1칸에 진입 시 발동
 */
export function findOverwatchShooter(
  movingUnit: Battalion,
  dest: GridCoord,
  allUnits: Battalion[],
  width: number,
  height: number
): Battalion | null {
  for (const watcher of allUnits) {
    if (watcher.troops <= 0) continue;
    if (watcher.faction === movingUnit.faction) continue;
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
