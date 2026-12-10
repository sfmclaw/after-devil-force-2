import {
  executeCombat,
  findOverwatchShooter,
  isInMagicRange,
  previewCombat,
} from './combat';
import { manhattanDistance } from './commandAura';
import {
  FORMATION_MODIFIERS,
  getFireApCost,
  getVolleyApCost,
  MAGIC_CAST_AP_COST,
  MAGIC_CHARGE_AP_COST,
} from './constants';
import {
  computeReachableTiles,
  coordKey,
  findGlobalPathToward,
  getDirectionBetween,
} from './pathfinding';
import type {
  Battalion,
  CombatResult,
  Formation,
  GridCoord,
  StageDefinition,
  TerrainType,
} from './types';

export interface AiStepOutcome {
  unitId: string;
  units: Battalion[];
  combats: CombatResult[];
  logs: string[];
  movedTo?: GridCoord;
}

/**
 * 원작 특유의 순차 진격 + 교전 트리거 AI (단일 적 대대 1회 행동 처리)
 * - 사기가 0이면 제자리에서 방어 태세 유지 (원작 전술 재현)
 * - 마도병: 충전 상태이고 사거리 내 적이 있으면 즉시 마법 포격, 사거리 내 적이 있으면 충전
 * - 일반 병과: aggroRange 내에 아군이 없으면 목표(성채/아군 본대)를 향해 1~2칸씩 순차 진격,
 *   접근하거나 피격되면 'engaged' 상태로 각성하여 사격→진형전환→백병 돌격 수행
 */
export function executeSingleEnemyUnitTurn(
  unitId: string,
  allUnits: Battalion[],
  grid: TerrainType[][],
  stage: StageDefinition
): AiStepOutcome {
  let units = allUnits.map((u) => ({ ...u }));
  const combats: CombatResult[] = [];
  const logs: string[] = [];

  const getUnit = (id: string) => units.find((u) => u.id === id);
  const replaceUnit = (updated: Battalion) => {
    units = units.map((u) => (u.id === updated.id ? updated : u));
  };

  let unit = getUnit(unitId);
  if (!unit || unit.troops <= 0 || unit.faction === 'quauda') {
    return { unitId, units, combats, logs };
  }

  const playerUnits = units.filter((u) => u.troops > 0 && u.faction === 'quauda');
  if (playerUnits.length === 0) {
    return { unitId, units, combats, logs };
  }

  // 사기 0 부대는 사실상 전투 불능
  if (unit.morale <= 0) {
    replaceUnit({ ...unit, actedThisTurn: true });
    return { unitId, units, combats, logs };
  }

  // 가장 가까운 아군 탐색 및 교전 각성 판정
  let nearestPlayer = playerUnits[0];
  let nearestDist = manhattanDistance(unit, nearestPlayer);
  for (const p of playerUnits) {
    const d = manhattanDistance(unit, p);
    if (d < nearestDist) {
      nearestDist = d;
      nearestPlayer = p;
    }
  }

  if (nearestDist <= unit.aggroRange && unit.aiBehavior !== 'engaged') {
    unit = { ...unit, aiBehavior: 'engaged' };
    replaceUnit(unit);
  }

  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  // === 1) 마도병 전용 AI ===
  if (unit.unitClass === 'mage') {
    if (unit.magicCharged && unit.ap >= MAGIC_CAST_AP_COST) {
      const targetInRange = playerUnits
        .filter((p) => isInMagicRange(unit!, p))
        .sort((a, b) => b.troops - a.troops)[0];

      if (targetInRange) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          targetInRange,
          'magic',
          units,
          grid
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 마법 포격! ${targetInRange.name} 병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter}`
        );
        unit = getUnit(unitId)!;
        replaceUnit({ ...unit, actedThisTurn: true });
        return { unitId, units, combats, logs };
      }
    }

    // 적에게 바라보는 방향을 맞추고 사거리 안에 있으면 충전
    const bestDir = getDirectionBetween(unit, nearestPlayer);
    const turnedCandidate = { ...unit, facing: bestDir };
    if (
      !unit.magicCharged &&
      isInMagicRange(turnedCandidate, nearestPlayer) &&
      unit.ap >= MAGIC_CHARGE_AP_COST
    ) {
      unit = {
        ...unit,
        facing: bestDir,
        ap: Math.max(0, unit.ap - MAGIC_CHARGE_AP_COST),
        magicCharged: true,
        actedThisTurn: true,
      };
      replaceUnit(unit);
      logs.push(`⚠ ${unit.name}이(가) 전방 마법 포격을 위해 마력을 충전합니다!`);
      return { unitId, units, combats, logs };
    }

    // 아직 사거리 밖이고 충전 상태가 아니면 천천히 접근
    if (!unit.magicCharged && nearestDist > 5) {
      const moved = moveUnitStepwise(unit, nearestPlayer, units, grid, 2);
      unit = moved.unit;
      units = moved.units;
      combats.push(...moved.combats);
      logs.push(...moved.logs);
      if (unit.troops > 0) {
        unit = {
          ...unit,
          facing: getDirectionBetween(unit, nearestPlayer),
          actedThisTurn: true,
        };
        replaceUnit(unit);
      }
      return { unitId, units, combats, logs, movedTo: { x: unit.x, y: unit.y } };
    }

    replaceUnit({ ...unit, actedThisTurn: true });
    return { unitId, units, combats, logs };
  }

  // === 2) 수비형(guard) 부대: 인접 적이 있을 때만 교전 ===
  const goalCoord: GridCoord =
    stage.defeat.protectCastle && unit.aiBehavior !== 'engaged'
      ? stage.defeat.protectCastle
      : nearestPlayer;

  if (unit.aiBehavior === 'guard' && nearestDist > 2) {
    replaceUnit({
      ...unit,
      facing: getDirectionBetween(unit, nearestPlayer),
      actedThisTurn: true,
    });
    return { unitId, units, combats, logs };
  }

  // === 3) 이동 단계 ===
  let movedTo: GridCoord | undefined;
  if (nearestDist > 1) {
    // 원작 AI 고증: 미각성 상태에서는 1~2칸씩 순차 진격, 각성 시 전력 돌진
    const maxSteps = unit.aiBehavior === 'engaged' ? 5 : 2;
    const targetDest =
      unit.aiBehavior === 'engaged' ? nearestPlayer : goalCoord;
    const moved = moveUnitStepwise(unit, targetDest, units, grid, maxSteps);
    unit = moved.unit;
    units = moved.units;
    combats.push(...moved.combats);
    logs.push(...moved.logs);
    movedTo = { x: unit.x, y: unit.y };

    if (unit.troops <= 0) {
      return { unitId, units, combats, logs, movedTo };
    }
  }

  // === 4) 공격 및 진형 전환 단계 ===
  // 인접한 아군 우선 탐색
  const alivePlayers = units.filter((u) => u.troops > 0 && u.faction === 'quauda');
  if (alivePlayers.length === 0) {
    replaceUnit({ ...unit, actedThisTurn: true });
    return { unitId, units, combats, logs, movedTo };
  }

  const adjacentTarget = alivePlayers
    .filter((p) => manhattanDistance(unit!, p) === 1)
    .sort((a, b) => a.morale - b.morale || a.troops - b.troops)[0];

  if (adjacentTarget) {
    // 방향을 대상 쪽으로 회전
    const targetDir = getDirectionBetween(unit, adjacentTarget);
    if (unit.facing !== targetDir && unit.ap >= 1) {
      unit = { ...unit, facing: targetDir, ap: unit.ap - 1 };
      replaceUnit(unit);
    }

    // 사기가 충분히 깎였거나 중보병이면 종렬 백병전, 아니면 사격/일제사격 우선
    const preferMelee =
      adjacentTarget.morale <= 45 ||
      unit.unitClass === 'heavy_infantry' ||
      unit.ammo < 1;

    if (!preferMelee) {
      const volleyCost = getVolleyApCost(unit.unitClass, unit.faction);
      const fireCost = getFireApCost(unit.unitClass, unit.faction);
      if (unit.formation !== 'line' && unit.ap >= volleyCost + 2 && unit.ammo >= 25) {
        unit = switchFormation(unit, 'line');
        replaceUnit(unit);
      }

      const action =
        unit.ap >= volleyCost && unit.ammo >= 25
          ? 'volley'
          : unit.ap >= fireCost && unit.ammo >= 1
            ? 'fire'
            : 'melee';

      const prev = previewCombat(unit, adjacentTarget, action, units, grid);
      if (prev.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          adjacentTarget,
          action,
          units,
          grid
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 ${action === 'volley' ? '일제사격' : action === 'fire' ? '사격' : '백병전'} → ${adjacentTarget.name} (병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter})`
        );
        unit = getUnit(unitId)!;
      }
    }

    // 백병전 여력 체크
    const updatedTarget = getUnit(adjacentTarget.id);
    if (unit.troops > 0 && updatedTarget && updatedTarget.troops > 0) {
      if (unit.formation !== 'column' && unit.ap >= 7) {
        unit = switchFormation(unit, 'column');
        replaceUnit(unit);
      }
      const prev = previewCombat(unit, updatedTarget, 'melee', units, grid);
      if (prev.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          updatedTarget,
          'melee',
          units,
          grid
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 백병 돌격 → ${updatedTarget.name} (병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter})`
        );
        unit = getUnit(unitId)!;
      }
    }
  } else {
    // 2칸 앞 직선에 적이 있으면 견제 사격
    const rangeTarget = alivePlayers.find((p) => {
      const d = manhattanDistance(unit!, p);
      return d === 2 && (p.x === unit!.x || p.y === unit!.y);
    });
    if (rangeTarget && unit.ammo >= 1) {
      const targetDir = getDirectionBetween(unit, rangeTarget);
      if (unit.facing !== targetDir && unit.ap >= 1) {
        unit = { ...unit, facing: targetDir, ap: unit.ap - 1 };
        replaceUnit(unit);
      }
      const prev = previewCombat(unit, rangeTarget, 'fire', units, grid);
      if (prev.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          rangeTarget,
          'fire',
          units,
          grid
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(`${unit.name}의 원거리 사격 → ${rangeTarget.name}`);
        unit = getUnit(unitId)!;
      }
    } else if (unit.troops > 0) {
      // 가장 가까운 아군을 바라보며 대기
      const dir = getDirectionBetween(unit, nearestPlayer);
      if (unit.facing !== dir && unit.ap >= 1) {
        unit = { ...unit, facing: dir, ap: unit.ap - 1 };
        replaceUnit(unit);
      }
    }
  }

  // 요격 사격을 위해 여유 AP가 없으면 턴 종료 표기
  const finalUnit = getUnit(unitId);
  if (finalUnit && finalUnit.troops > 0) {
    replaceUnit({ ...finalUnit, actedThisTurn: true });
  }

  // width, height unused 방지용 체크 (향후 확장)
  void width;
  void height;

  return { unitId, units, combats, logs, movedTo };
}

function switchFormation(unit: Battalion, next: Formation): Battalion {
  const cost = FORMATION_MODIFIERS[next].changeApCost;
  if (unit.ap < cost) return unit;
  return {
    ...unit,
    formation: next,
    ap: unit.ap - cost,
  };
}

/** 목표를 향해 AP와 최대 스텝 한도 내에서 한 칸씩 이동(이동 중 아군 요격 사격 체크 포함) */
function moveUnitStepwise(
  initialUnit: Battalion,
  target: GridCoord,
  allUnits: Battalion[],
  grid: TerrainType[][],
  maxSteps: number
): {
  unit: Battalion;
  units: Battalion[];
  combats: CombatResult[];
  logs: string[];
} {
  let units = allUnits.map((u) => ({ ...u }));
  let unit = { ...initialUnit };
  const combats: CombatResult[] = [];
  const logs: string[] = [];
  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  const reachable = computeReachableTiles(unit, units, grid);
  if (reachable.size === 0) {
    return { unit, units, combats, logs };
  }

  const globalPath = findGlobalPathToward(unit, target, units, grid);
  let chosenPath: GridCoord[] = [];

  if (globalPath.length > 1) {
    // 경로상 도달 가능한 가장 먼 지점(최대 maxSteps) 선택
    for (let i = Math.min(globalPath.length - 1, maxSteps); i >= 1; i--) {
      const node = reachable.get(coordKey(globalPath[i].x, globalPath[i].y));
      if (node) {
        chosenPath = node.path;
        break;
      }
    }
  }

  // 경로가 막혔다면 도달 가능 타일 중 목표와 가장 가까운 타일 선택
  if (chosenPath.length <= 1) {
    let bestNode = null;
    let bestDist = manhattanDistance(unit, target);
    for (const node of reachable.values()) {
      if (node.path.length - 1 > maxSteps) continue;
      const d = manhattanDistance(node, target);
      if (d < bestDist) {
        bestDist = d;
        bestNode = node;
      }
    }
    if (bestNode) {
      chosenPath = bestNode.path;
    }
  }

  if (chosenPath.length <= 1) {
    return { unit, units, combats, logs };
  }

  // 한 칸씩 이동하며 아군의 요격 사격(Overwatch) 체크
  for (let i = 1; i < chosenPath.length; i++) {
    const nextCoord = chosenPath[i];
    const stepNode = computeReachableTiles(unit, units, grid).get(
      coordKey(nextCoord.x, nextCoord.y)
    );
    const stepCost = stepNode ? stepNode.cost : 2;
    if (unit.ap < stepCost) break;

    unit = {
      ...unit,
      facing: getDirectionBetween(unit, nextCoord),
      x: nextCoord.x,
      y: nextCoord.y,
      ap: Math.max(0, unit.ap - stepCost),
      magicCharged: false,
    };
    units = units.map((u) => (u.id === unit.id ? unit : u));

    // 아군 요격 사격 체크
    const shooter = findOverwatchShooter(unit, nextCoord, units, width, height);
    if (shooter) {
      const { updatedAttacker, updatedDefender, result } = executeCombat(
        shooter,
        unit,
        'fire',
        units,
        grid,
        true
      );
      units = units.map((u) => {
        if (u.id === updatedAttacker.id) return updatedAttacker;
        if (u.id === updatedDefender.id) return updatedDefender;
        return u;
      });
      unit = updatedDefender;
      combats.push(result);
      logs.push(
        `⚡ ${shooter.name}의 요격 사격! ${unit.name} 병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter}`
      );
      if (unit.troops <= 0 || unit.morale <= 0) break;
    }
  }

  return { unit, units, combats, logs };
}
