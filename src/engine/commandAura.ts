import {
  COMMAND_AURA_RANGE,
  FORMATION_MODIFIERS,
  IDENTITY_MATRIX,
  TERRAIN_SPECS,
} from './constants';
import type {
  Battalion,
  GridCoord,
  StatMatrix2x3,
  TerrainType,
  UnitEffectiveStats,
} from './types';

/** 맨해튼 거리 계산 */
export function manhattanDistance(a: GridCoord, b: GridCoord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** 2×3 계수 행렬 성분별 곱산 (소수점 3자리 반올림) */
export function multiplyMatrix(a: StatMatrix2x3, b: StatMatrix2x3): StatMatrix2x3 {
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  return {
    meleeAtk: round3(a.meleeAtk * b.meleeAtk),
    fireAtk: round3(a.fireAtk * b.fireAtk),
    magicAtk: round3(a.magicAtk * b.magicAtk),
    meleeDef: round3(a.meleeDef * b.meleeDef),
    fireDef: round3(a.fireDef * b.fireDef),
    magicDef: round3(a.magicDef * b.magicDef),
  };
}

/** 사단 직영 본대 또는 독립 전문 지휘 부대(패배 조건 분리)인지 판별 */
export function isCommandSource(u: Battalion): boolean {
  return u.isDivisionHQ || Boolean(u.hasIndependentAura);
}

/**
 * 해당 대대가 사단장의 지휘권(직영대대 중심 맨해튼 거리 3칸 마름모) 내에 있는지 판정
 * - 직영대대·독립 전문 지휘 부대 본인은 항시 사단 지휘력을 적용받음
 * - 사단 직영대대가 괴멸했거나 거리가 4칸 이상이면 지휘권 이탈 (사단 계수 1.0 고정)
 */
export function findDivisionCommandStatus(
  unit: Battalion,
  allUnits: Battalion[]
): { inAura: boolean; hqId: string | null; distance: number | null } {
  if (isCommandSource(unit)) {
    return { inAura: true, hqId: unit.id, distance: 0 };
  }

  const hq = allUnits.find(
    (u) =>
      u.troops > 0 &&
      u.faction === unit.faction &&
      u.divisionId === unit.divisionId &&
      isCommandSource(u)
  );

  if (!hq) {
    return { inAura: false, hqId: null, distance: null };
  }

  const dist = manhattanDistance(unit, hq);
  return {
    inAura: dist <= COMMAND_AURA_RANGE,
    hqId: hq.id,
    distance: dist,
  };
}

/**
 * 직영대대(또는 사단 소속 대대)의 사단 지휘권 마름모 타일 목록 반환
 */
export function getCommandAuraTiles(
  unit: Battalion,
  allUnits: Battalion[],
  width: number,
  height: number
): GridCoord[] {
  const hq = isCommandSource(unit)
    ? unit
    : allUnits.find(
        (u) =>
          u.troops > 0 &&
          u.faction === unit.faction &&
          u.divisionId === unit.divisionId &&
          isCommandSource(u)
      );

  if (!hq) return [];

  const tiles: GridCoord[] = [];
  for (let dy = -COMMAND_AURA_RANGE; dy <= COMMAND_AURA_RANGE; dy++) {
    for (let dx = -COMMAND_AURA_RANGE; dx <= COMMAND_AURA_RANGE; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= COMMAND_AURA_RANGE) {
        const tx = hq.x + dx;
        const ty = hq.y + dy;
        if (tx >= 0 && tx < width && ty >= 0 && ty < height) {
          tiles.push({ x: tx, y: ty });
        }
      }
    }
  }
  return tiles;
}

/**
 * 원작 부대 정보 화면과 동일한 5단계 2×3 행렬 산출:
 * 1) 사단 지휘력 (지휘권 밖이면 전 성분 1.0)
 * 2) 대대 지휘력 (고정)
 * 3) 지형 보정
 * 4) 부대 종합 능력치 = 사단 × 대대 × 지형
 * 5) 진형 정면 보정 포함 최종 정면 능력치
 */
export function calculateEffectiveStats(
  unit: Battalion,
  allUnits: Battalion[],
  grid: TerrainType[][]
): UnitEffectiveStats {
  const cmd = findDivisionCommandStatus(unit, allUnits);
  const divisionMatrix = cmd.inAura ? unit.divisionStats : IDENTITY_MATRIX;
  const battalionMatrix = unit.battalionStats;
  const terrainType = grid[unit.y]?.[unit.x] ?? 'plain';
  const terrainMatrix = TERRAIN_SPECS[terrainType].matrix;

  const combinedMatrix = multiplyMatrix(
    multiplyMatrix(divisionMatrix, battalionMatrix),
    terrainMatrix
  );

  const formMod = FORMATION_MODIFIERS[unit.formation];
  const formationFrontMatrix: StatMatrix2x3 = {
    meleeAtk: formMod.attack.melee,
    fireAtk: formMod.attack.fire,
    magicAtk: formMod.attack.magic,
    meleeDef: formMod.defense.front.melee,
    fireDef: formMod.defense.front.fire,
    magicDef: formMod.defense.front.magic,
  };

  const finalFrontMatrix = multiplyMatrix(combinedMatrix, formationFrontMatrix);

  return {
    inCommandAura: cmd.inAura,
    commandHqId: cmd.hqId,
    commandDistance: cmd.distance,
    divisionMatrix,
    battalionMatrix,
    terrainMatrix,
    combinedMatrix,
    formationFrontMatrix,
    finalFrontMatrix,
  };
}
