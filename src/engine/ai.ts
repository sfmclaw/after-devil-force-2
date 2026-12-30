import {
  executeCombat,
  findOverwatchShooter,
  getOverwatchTiles,
  getRelativeFacing,
  isInMagicRange,
  previewCombat,
} from './combat';
import { findDivisionCommandStatus, manhattanDistance } from './commandAura';
import {
  FACING_CHANGE_AP_COST,
  FORMATION_MODIFIERS,
  getFireApCost,
  getVolleyApCost,
  MAGIC_CAST_AP_COST,
  MAGIC_CHARGE_AP_COST,
  UNIT_CLASS_SPECS,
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
  Direction,
  Formation,
  GridCoord,
  MoveNode,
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

/**
 * 제병협동 전술 우선순위 스케줄러:
 * 1순위: 마력 충전 완료 마도병 (선제 포격으로 아군 대열 사기 분쇄)
 * 2순위: 사격·척탄 보유 화력 부대 (보병 일제사격·용기병 척탄으로 사기 삭감)
 * 3순위: 미충전 마도병 (포격 사거리 진입 및 마력 충전)
 * 4순위: 백병 충격 부대 (중보병·기병 — 사기가 깎인 대열에 결정타 돌격)
 */
export function selectNextEnemyActor(units: Battalion[]): Battalion | null {
  const candidates = units.filter(
    (u) => u.troops > 0 && u.faction !== 'quauda' && !u.actedThisTurn
  );
  if (candidates.length === 0) return null;

  const alivePlayers = units.filter((u) => u.troops > 0 && u.faction === 'quauda');

  const getPriorityTier = (u: Battalion): number => {
    if (u.morale <= 0) return 0;
    if (u.unitClass === 'mage' && u.magicCharged && u.ap >= MAGIC_CAST_AP_COST) {
      return 1;
    }
    if (u.unitClass === 'dragoon' && u.grenades > 0) {
      return 2;
    }
    if (u.unitClass === 'infantry' && u.ammo >= 1) {
      return 2;
    }
    if (u.unitClass === 'mage') {
      return 3;
    }
    return 4;
  };

  const getMinPlayerDist = (u: Battalion): number => {
    if (alivePlayers.length === 0) return 99;
    let best = 99;
    for (const p of alivePlayers) {
      const d = manhattanDistance(u, p);
      if (d < best) best = d;
    }
    return best;
  };

  const sorted = [...candidates].sort((a, b) => {
    const tierDiff = getPriorityTier(a) - getPriorityTier(b);
    if (tierDiff !== 0) return tierDiff;
    return getMinPlayerDist(a) - getMinPlayerDist(b);
  });

  return sorted[0] ?? null;
}

/** 병종·난이도에 따라 최적의 쿼다 표적 대대를 선정 */
function chooseTacticalPlayerTarget(
  unit: Battalion,
  playerUnits: Battalion[],
  difficulty: DifficultyMode
): { target: Battalion; nearestPlayer: Battalion; nearestDist: number } {
  let nearestPlayer = playerUnits[0];
  let nearestDist = manhattanDistance(unit, nearestPlayer);
  for (const p of playerUnits) {
    const d = manhattanDistance(unit, p);
    if (d < nearestDist) {
      nearestDist = d;
      nearestPlayer = p;
    }
  }

  if (difficulty === 'strategist') {
    return { target: nearestPlayer, nearestPlayer, nearestDist };
  }

  const slack = difficulty === 'mad_king' ? 3 : 2;
  let bestTarget = nearestPlayer;
  let bestScore = -9999;

  for (const p of playerUnits) {
    const d = manhattanDistance(unit, p);
    if (d > nearestDist + slack) continue;

    let score = -d * 10;
    // 호위에서 이탈한 소수 정예 마도병 최우선 노림
    if (p.unitClass === 'mage' && p.maxTroops <= 60) {
      score += 32;
    }
    if (p.isDivisionHQ) {
      score += 8;
    }
    // 충격 부대(중보병·기병)는 사기가 흔들린 대대를 노리고, 사격 부대는 건재한 전열의 사기를 깎음
    if (unit.unitClass === 'heavy_infantry' || unit.unitClass === 'cavalry') {
      if (p.morale < 30) score += 24;
      else if (p.morale < 55) score += 14;
      else if (
        unit.unitClass === 'cavalry' &&
        (p.unitClass === 'infantry' || p.unitClass === 'heavy_infantry')
      ) {
        score -= 10;
      }
    } else if (unit.unitClass === 'infantry' || unit.unitClass === 'dragoon') {
      if (p.morale >= 50) score += 10;
      if (p.troops <= 240) score += 14;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTarget = p;
    }
  }

  return { target: bestTarget, nearestPlayer, nearestDist };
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

  const { target: tacticalTarget, nearestPlayer, nearestDist } =
    chooseTacticalPlayerTarget(unit, playerUnits, difficulty);

  const effectiveAggro =
    difficulty === 'mad_king' ? unit.aggroRange + 1 : unit.aggroRange;
  if (nearestDist <= effectiveAggro && unit.aiBehavior !== 'engaged') {
    unit = { ...unit, aiBehavior: 'engaged' };
    replaceUnit(unit);
  }

  // === 1) 마도병 전용 AI ===
  if (unit.unitClass === 'mage') {
    if (unit.magicCharged && unit.ap >= MAGIC_CAST_AP_COST) {
      const targetInRange = playerUnits
        .filter((p) => isInMagicRange(unit!, p))
        .sort((a, b) => {
          const scoreA =
            a.troops * (a.formation === 'skirmish' ? 0.62 : 1.0) +
            (a.isDivisionHQ ? 160 : 0);
          const scoreB =
            b.troops * (b.formation === 'skirmish' ? 0.62 : 1.0) +
            (b.isDivisionHQ ? 160 : 0);
          return scoreB - scoreA;
        })[0];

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

    const cardinalDirs: Direction[] = ['N', 'E', 'S', 'W'];
    const pickBestChargeDirection = (caster: Battalion): Direction | null => {
      let bestDir: Direction | null = null;
      let bestScore = -1;
      for (const dir of cardinalDirs) {
        const candidate = { ...caster, facing: dir };
        const inRangeTargets = playerUnits.filter((p) => isInMagicRange(candidate, p));
        if (inRangeTargets.length === 0) continue;
        let dirBest = 0;
        for (const p of inRangeTargets) {
          const s =
            p.troops * (p.formation === 'skirmish' ? 0.62 : 1.0) +
            (p.isDivisionHQ ? 160 : 0) +
            (dir === caster.facing ? 25 : 0);
          if (s > dirBest) dirBest = s;
        }
        if (dirBest > bestScore) {
          bestScore = dirBest;
          bestDir = dir;
        }
      }
      return bestDir;
    };

    // 이미 충전 완료했으나 아군이 사거리 밖으로 이탈한 경우 충전을 해제하고 재조준·추격
    if (unit.magicCharged) {
      const reaimDir = pickBestChargeDirection(unit);
      if (reaimDir && unit.ap >= FACING_CHANGE_AP_COST) {
        unit = {
          ...unit,
          facing: reaimDir,
          ap: Math.max(0, unit.ap - FACING_CHANGE_AP_COST),
          magicCharged: false,
        };
        replaceUnit(unit);
      } else {
        unit = { ...unit, magicCharged: false };
        replaceUnit(unit);
      }
    }

    const bestDir = pickBestChargeDirection(unit);
    if (!unit.magicCharged && bestDir) {
      const turnCost = bestDir === unit.facing ? 0 : FACING_CHANGE_AP_COST;
      const totalChargeCost = turnCost + MAGIC_CHARGE_AP_COST;
      if (unit.ap >= totalChargeCost) {
        unit = {
          ...unit,
          facing: bestDir,
          ap: Math.max(0, unit.ap - totalChargeCost),
          magicCharged: true,
          actedThisTurn: true,
        };
        replaceUnit(unit);
        logs.push(`⚠ ${unit.name}이(가) 전방 마법 포격을 위해 마력을 충전합니다!`);
        return { unitId, units, combats, logs, movedTo: { x: unit.x, y: unit.y } };
      }
    }

    if (!unit.magicCharged && !bestDir) {
      const moved = moveUnitStepwise(
        unit,
        nearestPlayer,
        null,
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
        const postMoveDir = pickBestChargeDirection(unit);
        if (postMoveDir && unit.morale > 0) {
          const turnCost =
            postMoveDir === unit.facing ? 0 : FACING_CHANGE_AP_COST;
          const totalChargeCost = turnCost + MAGIC_CHARGE_AP_COST;
          if (unit.ap >= totalChargeCost) {
            unit = {
              ...unit,
              facing: postMoveDir,
              ap: Math.max(0, unit.ap - totalChargeCost),
              magicCharged: true,
              actedThisTurn: true,
            };
            replaceUnit(unit);
            logs.push(`⚠ ${unit.name}이(가) 기동 후 전방 마법 포격을 위해 마력을 충전합니다!`);
            return {
              unitId,
              units,
              combats,
              logs,
              movedTo: { x: unit.x, y: unit.y },
              movedPath: moved.movedPath,
            };
          }
        }
        unit = {
          ...unit,
          facing: postMoveDir ?? getDirectionBetween(unit, nearestPlayer),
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
      : tacticalTarget;

  if (unit.aiBehavior === 'guard' && nearestDist > 2) {
    let guardUnit: Battalion = {
      ...unit,
      facing: getDirectionBetween(unit, nearestPlayer),
    };
    guardUnit = maybeAdoptAntiMagicSkirmish(guardUnit, units, difficulty, logs);
    replaceUnit({
      ...guardUnit,
      actedThisTurn: true,
    });
    return { unitId, units, combats, logs };
  }

  // === 3) 이동 단계 (측후방 포위·요격 회피·지휘권 유지 경로 탐색) ===
  let movedTo: GridCoord | undefined;
  let movedPath: GridCoord[] | undefined;
  const targetDist = manhattanDistance(unit, tacticalTarget);
  const alreadyAdjacentToGoodTarget =
    nearestDist === 1 &&
    (difficulty === 'strategist' || targetDist === 1);

  if (!alreadyAdjacentToGoodTarget) {
    const maxSteps = unit.aiBehavior === 'engaged' ? 5 : 2;
    const targetDest =
      unit.aiBehavior === 'engaged' ? tacticalTarget : goalCoord;
    const engagedTargetUnit =
      unit.aiBehavior === 'engaged' ? tacticalTarget : null;
    const moved = moveUnitStepwise(
      unit,
      targetDest,
      engagedTargetUnit,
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

  // 인접 표적 중 측후방 기습 또는 저사기·마도병 우선 타격
  const adjacentTarget = alivePlayers
    .filter((p) => manhattanDistance(unit!, p) === 1)
    .sort((a, b) => {
      const relA = getRelativeFacing(unit!, a);
      const relB = getRelativeFacing(unit!, b);
      const flankScore = (r: typeof relA) =>
        r === 'rear' ? 30 : r === 'side' ? 16 : 0;
      const mageScore = (p: Battalion) =>
        p.unitClass === 'mage' && p.maxTroops <= 60 ? 50 : 0;
      const scoreA = flankScore(relA) + mageScore(a) + (100 - a.morale) * 0.4;
      const scoreB = flankScore(relB) + mageScore(b) + (100 - b.morale) * 0.4;
      return scoreB - scoreA || a.troops - b.troops;
    })[0];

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

    const currentAdj = getUnit(adjacentTarget.id);
    const relFacingNow = currentAdj
      ? getRelativeFacing(unit, currentAdj)
      : 'front';
    const isUnfavorableCavFrontal =
      Boolean(currentAdj) &&
      unit.unitClass === 'cavalry' &&
      (currentAdj!.unitClass === 'infantry' ||
        currentAdj!.unitClass === 'heavy_infantry') &&
      relFacingNow === 'front' &&
      currentAdj!.morale >= 50;

    const preferMelee =
      !isUnfavorableCavFrontal &&
      ((currentAdj?.unitClass === 'mage' && currentAdj.maxTroops <= 60) ||
        adjacentTarget.morale <= 42 ||
        unit.unitClass === 'heavy_infantry' ||
        unit.ammo < 1 ||
        relFacingNow === 'rear');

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

      if (action !== 'melee' || !isUnfavorableCavFrontal || difficulty === 'strategist') {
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
    }

    const updatedTarget = getUnit(adjacentTarget.id);
    if (unit.troops > 0 && updatedTarget && updatedTarget.troops > 0) {
      const updatedRel = getRelativeFacing(unit, updatedTarget);
      const skipSuicidalCavCharge =
        difficulty !== 'strategist' &&
        unit.unitClass === 'cavalry' &&
        (updatedTarget.unitClass === 'infantry' ||
          updatedTarget.unitClass === 'heavy_infantry') &&
        updatedRel === 'front' &&
        updatedTarget.morale >= 52 &&
        updatedTarget.troops >= 260;

      if (!skipSuicidalCavCharge) {
        const desiredMeleeFormation: Formation =
          unit.unitClass === 'cavalry' && updatedRel !== 'rear' ? 'wedge' : 'column';
        if (unit.formation !== desiredMeleeFormation && unit.ap >= 7) {
          unit = switchFormation(unit, desiredMeleeFormation);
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
        unit.ap >= volleyCost && unit.ammo >= 25 && rangeTarget.morale >= 45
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
      const dir = getDirectionBetween(unit, tacticalTarget);
      if (unit.facing !== dir && unit.ap >= 1) {
        unit = { ...unit, facing: dir, ap: unit.ap - 1 };
        replaceUnit(unit);
      }
    }
  }

  let finalUnit = getUnit(unitId);
  if (finalUnit && finalUnit.troops > 0) {
    finalUnit = maybeAdoptAntiMagicSkirmish(finalUnit, units, difficulty, logs);
    replaceUnit({ ...finalUnit, actedThisTurn: true });
  }

  return { unitId, units, combats, logs, movedTo, movedPath };
}

/** 충전된 쿼다 마도병의 포격 마름모 안에 정지한 적 부대가 산개 대열(마방 1.65×)로 방어 전환 */
function maybeAdoptAntiMagicSkirmish(
  unit: Battalion,
  allUnits: Battalion[],
  difficulty: DifficultyMode,
  logs: string[]
): Battalion {
  if (difficulty === 'strategist') return unit;
  if (unit.unitClass === 'mage' || unit.formation === 'skirmish') return unit;
  const cost = FORMATION_MODIFIERS.skirmish.changeApCost;
  if (unit.ap < cost) return unit;

  const threatenedByChargedMage = allUnits.some(
    (u) =>
      u.troops > 0 &&
      u.faction === 'quauda' &&
      u.unitClass === 'mage' &&
      u.magicCharged &&
      isInMagicRange(u, unit)
  );
  if (!threatenedByChargedMage) return unit;

  logs.push(`🛡 ${unit.name}: 쿼다 마도 포격 경계 — [산개 대열]로 방어 전환!`);
  return switchFormation(unit, 'skirmish');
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

/** 쿼다군 요격 사격 감시 타일 집합 계산 */
function getPlayerOverwatchKeySet(
  units: Battalion[],
  width: number,
  height: number
): Set<string> {
  const keys = new Set<string>();
  for (const u of units) {
    if (u.troops <= 0 || u.faction !== 'quauda' || u.unitClass === 'mage') continue;
    if (u.morale <= 0 || u.ammo < 1) continue;
    if (u.ap < getFireApCost(u.unitClass, u.faction)) continue;
    for (const t of getOverwatchTiles(u, width, height)) {
      keys.add(coordKey(t.x, t.y));
    }
  }
  return keys;
}

/** 측후방 우회·쿼다 요격 회피·사단 지휘권 유지를 고려한 최적 접근 타일 선택 */
function selectTacticalMovePath(
  unit: Battalion,
  target: GridCoord,
  engagedTargetUnit: Battalion | null,
  reachable: Map<string, MoveNode>,
  units: Battalion[],
  grid: TerrainType[][],
  maxSteps: number,
  difficulty: DifficultyMode
): GridCoord[] {
  const width = grid[0]?.length ?? 0;
  const height = grid.length;
  const overwatchKeys = getPlayerOverwatchKeySet(units, width, height);
  const alivePlayers = units.filter((u) => u.troops > 0 && u.faction === 'quauda');

  const countPathOverwatch = (path: GridCoord[]): number => {
    let hits = 0;
    for (let i = 1; i < path.length; i++) {
      if (overwatchKeys.has(coordKey(path[i].x, path[i].y))) hits++;
    }
    return hits;
  };

  // classic / mad_king에서 이번 턴 적 부대와 인접 교전 위치에 도달 가능한 경우 측·후방 및 비요격 타일을 우선 선택
  if (difficulty !== 'strategist' && engagedTargetUnit) {
    const minAttackAp = Math.min(
      UNIT_CLASS_SPECS[unit.unitClass].meleeAp,
      unit.ammo >= 1 ? getFireApCost(unit.unitClass, unit.faction) : 99
    );
    const overwatchWeight = difficulty === 'mad_king' ? 24 : 14;
    const auraBonus = difficulty === 'mad_king' ? 12 : 8;

    let bestAttackNode: MoveNode | null = null;
    let bestAttackScore = -9999;

    for (const node of reachable.values()) {
      const steps = node.path.length - 1;
      if (steps < 1 || steps > maxSteps) continue;

      const adjTarget =
        manhattanDistance(node, engagedTargetUnit) === 1
          ? engagedTargetUnit
          : alivePlayers.find((p) => manhattanDistance(node, p) === 1);
      if (!adjTarget) continue;

      let score = adjTarget.id === engagedTargetUnit.id ? 20 : 6;
      const remainingAp = unit.ap - node.cost;
      if (remainingAp >= minAttackAp) {
        score += 36;
      }

      const rel = getRelativeFacing(node, adjTarget);
      if (rel === 'rear') score += 28;
      else if (rel === 'side') score += 16;
      else if (
        unit.unitClass === 'cavalry' &&
        (adjTarget.unitClass === 'infantry' ||
          adjTarget.unitClass === 'heavy_infantry') &&
        adjTarget.morale >= 50
      ) {
        score -= 18;
      }

      score -= countPathOverwatch(node.path) * overwatchWeight;

      const cmd = findDivisionCommandStatus(
        { ...unit, x: node.x, y: node.y },
        units
      );
      if (cmd.inAura) score += auraBonus;

      const terrain = grid[node.y]?.[node.x];
      if (terrain === 'forest' || terrain === 'castle') score += 5;

      score -= node.cost * 0.75;

      if (score > bestAttackScore) {
        bestAttackScore = score;
        bestAttackNode = node;
      }
    }

    if (bestAttackNode) {
      return bestAttackNode.path;
    }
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

  // 기본 경로가 요격 타일을 밟는 경우, 동등한 전진 거리의 안전 우회 타일 탐색
  if (
    difficulty !== 'strategist' &&
    chosenPath.length > 1 &&
    countPathOverwatch(chosenPath) > 0
  ) {
    const baseEnd = chosenPath[chosenPath.length - 1];
    const baseDist = manhattanDistance(baseEnd, target);
    let bestSafeNode: MoveNode | null = null;
    let bestSafeScore = -9999;

    for (const node of reachable.values()) {
      const steps = node.path.length - 1;
      if (steps < 1 || steps > maxSteps) continue;
      const d = manhattanDistance(node, target);
      if (d > baseDist + 1) continue;
      const ow = countPathOverwatch(node.path);
      const score = -d * 10 - ow * 22 - node.cost * 0.5;
      if (ow === 0 && score > bestSafeScore) {
        bestSafeScore = score;
        bestSafeNode = node;
      }
    }

    if (bestSafeNode) {
      return bestSafeNode.path;
    }
  }

  if (chosenPath.length <= 1) {
    let bestNode: MoveNode | null = null;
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

  return chosenPath;
}

function moveUnitStepwise(
  initialUnit: Battalion,
  target: GridCoord,
  engagedTargetUnit: Battalion | null,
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

  const chosenPath = selectTacticalMovePath(
    unit,
    target,
    engagedTargetUnit,
    reachable,
    units,
    grid,
    maxSteps,
    difficulty
  );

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
