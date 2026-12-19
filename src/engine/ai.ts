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
  DifficultyMode,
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
  movedPath?: GridCoord[];
}

export function executeSingleEnemyUnitTurn(
  unitId: string,
  allUnits: Battalion[],
  grid: TerrainType[][],
  stage: StageDefinition,
  difficulty: DifficultyMode = 'classic'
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

  if (unit.morale <= 0) {
    replaceUnit({ ...unit, actedThisTurn: true });
    return { unitId, units, combats, logs };
  }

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
          grid,
          false,
          difficulty,
          stage.weather
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 마법 포격! ${targetInRange.name} 병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter}`
        );
        unit = getUnit(unitId)!;
        replaceUnit({ ...unit, actedThisTurn: true });
        return { unitId, units, combats, logs, movedTo: { x: unit.x, y: unit.y } };
      }
    }

    // 이미 충전 완료했으나 아군이 사거리 밖으로 이탈한 경우 충전을 해제하고 재조준·추격
    if (unit.magicCharged) {
      const bestDirNow = getDirectionBetween(unit, nearestPlayer);
      if (isInMagicRange({ ...unit, facing: bestDirNow }, nearestPlayer) && unit.ap >= 1) {
        unit = {
          ...unit,
          facing: bestDirNow,
          ap: Math.max(0, unit.ap - 1),
          magicCharged: false,
        };
        replaceUnit(unit);
      } else {
        unit = { ...unit, magicCharged: false };
        replaceUnit(unit);
      }
    }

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
      return { unitId, units, combats, logs, movedTo: { x: unit.x, y: unit.y } };
    }

    if (!unit.magicCharged && nearestDist > 5) {
      const moved = moveUnitStepwise(
        unit,
        nearestPlayer,
        units,
        grid,
        2,
        difficulty,
        stage.weather
      );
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
      return {
        unitId,
        units,
        combats,
        logs,
        movedTo: { x: unit.x, y: unit.y },
        movedPath: moved.movedPath,
      };
    }

    replaceUnit({ ...unit, actedThisTurn: true });
    return { unitId, units, combats, logs };
  }

  // === 2) 수비형(guard) 부대 ===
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
  let movedPath: GridCoord[] | undefined;
  if (nearestDist > 1) {
    const maxSteps = unit.aiBehavior === 'engaged' ? 5 : 2;
    const targetDest =
      unit.aiBehavior === 'engaged' ? nearestPlayer : goalCoord;
    const moved = moveUnitStepwise(
      unit,
      targetDest,
      units,
      grid,
      maxSteps,
      difficulty,
      stage.weather
    );
    unit = moved.unit;
    units = moved.units;
    combats.push(...moved.combats);
    logs.push(...moved.logs);
    movedTo = { x: unit.x, y: unit.y };
    movedPath = moved.movedPath;

    if (unit.troops <= 0) {
      return { unitId, units, combats, logs, movedTo, movedPath };
    }
  }

  // === 4) 공격 및 진형 전환 단계 ===
  const alivePlayers = units.filter((u) => u.troops > 0 && u.faction === 'quauda');
  if (alivePlayers.length === 0) {
    replaceUnit({ ...unit, actedThisTurn: true });
    return { unitId, units, combats, logs, movedTo, movedPath };
  }

  const adjacentTarget = alivePlayers
    .filter((p) => manhattanDistance(unit!, p) === 1)
    .sort((a, b) => a.morale - b.morale || a.troops - b.troops)[0];

  if (adjacentTarget) {
    const targetDir = getDirectionBetween(unit, adjacentTarget);
    if (unit.facing !== targetDir && unit.ap >= 1) {
      unit = { ...unit, facing: targetDir, ap: unit.ap - 1 };
      replaceUnit(unit);
    }

    // 용기병 척탄 우선 활용
    if (unit.unitClass === 'dragoon' && unit.grenades > 0 && unit.ap >= 6) {
      const prevG = previewCombat(unit, adjacentTarget, 'grenade', units, grid, difficulty);
      if (prevG.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          adjacentTarget,
          'grenade',
          units,
          grid,
          false,
          difficulty,
          stage.weather
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 척탄 돌격 → ${adjacentTarget.name} (병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter})`
        );
        unit = getUnit(unitId)!;
      }
    }

    const preferMelee =
      adjacentTarget.morale <= 45 ||
      unit.unitClass === 'heavy_infantry' ||
      unit.ammo < 1;

    const currentAdj = getUnit(adjacentTarget.id);
    if (!preferMelee && unit.troops > 0 && currentAdj && currentAdj.troops > 0) {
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

      const prev = previewCombat(
        unit,
        currentAdj,
        action,
        units,
        grid,
        difficulty
      );
      if (prev.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          currentAdj,
          action,
          units,
          grid,
          false,
          difficulty,
          stage.weather
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 ${action === 'volley' ? '일제사격' : action === 'fire' ? '사격' : '백병전'} → ${currentAdj.name} (병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter})`
        );
        unit = getUnit(unitId)!;
      }
    }

    const updatedTarget = getUnit(adjacentTarget.id);
    if (unit.troops > 0 && updatedTarget && updatedTarget.troops > 0) {
      if (unit.formation !== 'column' && unit.ap >= 7) {
        unit = switchFormation(unit, 'column');
        replaceUnit(unit);
      }
      const prev = previewCombat(
        unit,
        updatedTarget,
        'melee',
        units,
        grid,
        difficulty
      );
      if (prev.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          updatedTarget,
          'melee',
          units,
          grid,
          false,
          difficulty,
          stage.weather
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
      const volleyCost = getVolleyApCost(unit.unitClass, unit.faction);
      const rangedAction =
        unit.ap >= volleyCost && unit.ammo >= 25 && rangeTarget.morale >= 50
          ? 'volley'
          : 'fire';
      const prev = previewCombat(unit, rangeTarget, rangedAction, units, grid, difficulty);
      if (prev.canExecute) {
        const { updatedAttacker, updatedDefender, result } = executeCombat(
          unit,
          rangeTarget,
          rangedAction,
          units,
          grid,
          false,
          difficulty,
          stage.weather
        );
        replaceUnit(updatedAttacker);
        replaceUnit(updatedDefender);
        combats.push(result);
        logs.push(
          `${unit.name}의 원거리 ${rangedAction === 'volley' ? '일제사격' : '사격'} → ${rangeTarget.name}`
        );
        unit = getUnit(unitId)!;
      }
    } else if (unit.troops > 0) {
      const dir = getDirectionBetween(unit, nearestPlayer);
      if (unit.facing !== dir && unit.ap >= 1) {
        unit = { ...unit, facing: dir, ap: unit.ap - 1 };
        replaceUnit(unit);
      }
    }
  }

  const finalUnit = getUnit(unitId);
  if (finalUnit && finalUnit.troops > 0) {
    replaceUnit({ ...finalUnit, actedThisTurn: true });
  }

  return { unitId, units, combats, logs, movedTo, movedPath };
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

function moveUnitStepwise(
  initialUnit: Battalion,
  target: GridCoord,
  allUnits: Battalion[],
  grid: TerrainType[][],
  maxSteps: number,
  difficulty: DifficultyMode,
  weather: StageDefinition['weather']
): {
  unit: Battalion;
  units: Battalion[];
  combats: CombatResult[];
  logs: string[];
  movedPath: GridCoord[];
} {
  let units = allUnits.map((u) => ({ ...u }));
  let unit = { ...initialUnit };
  const combats: CombatResult[] = [];
  const logs: string[] = [];
  const movedPath: GridCoord[] = [{ x: unit.x, y: unit.y }];
  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  const reachable = computeReachableTiles(unit, units, grid);
  if (reachable.size === 0) {
    return { unit, units, combats, logs, movedPath };
  }

  const globalPath = findGlobalPathToward(unit, target, units, grid);
  let chosenPath: GridCoord[] = [];

  if (globalPath.length > 1) {
    for (let i = Math.min(globalPath.length - 1, maxSteps); i >= 1; i--) {
      const node = reachable.get(coordKey(globalPath[i].x, globalPath[i].y));
      if (node) {
        chosenPath = node.path;
        break;
      }
    }
  }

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
    return { unit, units, combats, logs, movedPath };
  }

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
    movedPath.push({ x: nextCoord.x, y: nextCoord.y });
    units = units.map((u) => (u.id === unit.id ? unit : u));

    const shooter = findOverwatchShooter(unit, nextCoord, units, width, height);
    if (shooter) {
      const { updatedAttacker, updatedDefender, result } = executeCombat(
        shooter,
        unit,
        'fire',
        units,
        grid,
        true,
        difficulty,
        weather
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

  return { unit, units, combats, logs, movedPath };
}
