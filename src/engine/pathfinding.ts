import { getTerrainMoveCost, isSameSide } from './constants';
import type { Battalion, Direction, GridCoord, MoveNode, TerrainType } from './types';

const CARDINAL_DIRS: Array<{ dx: number; dy: number; dir: Direction }> = [
  { dx: 0, dy: -1, dir: 'N' },
  { dx: 1, dy: 0, dir: 'E' },
  { dx: 0, dy: 1, dir: 'S' },
  { dx: -1, dy: 0, dir: 'W' },
];

export function coordKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** 두 인접 타일 사이의 이동 방향 계산 */
export function getDirectionBetween(from: GridCoord, to: GridCoord): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'E' : 'W';
  }
  return dy >= 0 ? 'S' : 'N';
}

/**
 * AP 제약 다익스트라 탐색으로 유닛이 이동 가능한 모든 타일과 최단 경로 산출
 * - 아군(동맹) 타일은 통과 가능하지만 최종 정지 불가
 * - 적군 타일은 통과·정지 모두 불가
 * - 사기가 0(와해)인 부대는 이동 AP 효율이 절반으로 저하됨 (비용 2배)
 */
export function computeReachableTiles(
  unit: Battalion,
  allUnits: Battalion[],
  grid: TerrainType[][]
): Map<string, MoveNode> {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  const occupied = new Map<string, Battalion>();
  for (const u of allUnits) {
    if (u.troops > 0 && u.id !== unit.id) {
      occupied.set(coordKey(u.x, u.y), u);
    }
  }

  const bestCost = new Map<string, number>();
  const bestPath = new Map<string, GridCoord[]>();
  const startKey = coordKey(unit.x, unit.y);
  bestCost.set(startKey, 0);
  bestPath.set(startKey, [{ x: unit.x, y: unit.y }]);

  const queue: Array<{ x: number; y: number; cost: number }> = [
    { x: unit.x, y: unit.y, cost: 0 },
  ];

  // 사기 0(와해) 부대는 이동이 극도로 느려짐
  const moralePenalty = unit.morale <= 0 ? 2 : 1;

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    const curKey = coordKey(current.x, current.y);
    const recorded = bestCost.get(curKey) ?? Infinity;
    if (current.cost > recorded) continue;

    for (const d of CARDINAL_DIRS) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;

      const nKey = coordKey(nx, ny);
      const occupant = occupied.get(nKey);
      // 적 진영 유닛이 점유한 타일은 통과 불가 (동맹 연합군은 통과 가능)
      if (occupant && !isSameSide(occupant.faction, unit.faction)) continue;

      const terrain = grid[ny][nx];
      const baseStepCost = getTerrainMoveCost(terrain, unit.unitClass, unit.faction);
      if (baseStepCost >= 999) continue;

      const stepCost = baseStepCost * moralePenalty;
      const nextCost = current.cost + stepCost;
      if (nextCost > unit.ap) continue;

      if (nextCost < (bestCost.get(nKey) ?? Infinity)) {
        bestCost.set(nKey, nextCost);
        const parentPath = bestPath.get(curKey) ?? [];
        bestPath.set(nKey, [...parentPath, { x: nx, y: ny }]);
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }

  // 시작 타일 및 다른 부대 점유 타일은 최종 정지 목록에서 제외
  const reachable = new Map<string, MoveNode>();
  for (const [key, cost] of bestCost.entries()) {
    if (key === startKey) continue;
    if (occupied.has(key)) continue;
    const path = bestPath.get(key)!;
    const last = path[path.length - 1];
    reachable.set(key, { x: last.x, y: last.y, cost, path });
  }

  return reachable;
}

/**
 * AI가 목표 좌표로 접근할 때 사용할 전역 최단 경로(AP 제한 없음, 적 진영 유닛 회피)
 */
export function findGlobalPathToward(
  unit: Battalion,
  target: GridCoord,
  allUnits: Battalion[],
  grid: TerrainType[][]
): GridCoord[] {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  const enemyTiles = new Set<string>();
  for (const u of allUnits) {
    if (u.troops > 0 && !isSameSide(u.faction, unit.faction)) {
      enemyTiles.add(coordKey(u.x, u.y));
    }
  }

  const startKey = coordKey(unit.x, unit.y);
  const targetKey = coordKey(target.x, target.y);

  const dist = new Map<string, number>([[startKey, 0]]);
  const prev = new Map<string, GridCoord>();
  const pq: Array<{ x: number; y: number; g: number; f: number }> = [
    {
      x: unit.x,
      y: unit.y,
      g: 0,
      f: Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y),
    },
  ];

  while (pq.length > 0) {
    pq.sort((a, b) => a.f - b.f);
    const cur = pq.shift()!;
    const curKey = coordKey(cur.x, cur.y);
    if (curKey === targetKey) break;
    if (cur.g > (dist.get(curKey) ?? Infinity)) continue;

    for (const d of CARDINAL_DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;

      const nKey = coordKey(nx, ny);
      if (nKey !== targetKey && enemyTiles.has(nKey)) continue;

      const step = getTerrainMoveCost(grid[ny][nx], unit.unitClass, unit.faction);
      if (step >= 999) continue;

      const ng = cur.g + step;
      if (ng < (dist.get(nKey) ?? Infinity)) {
        dist.set(nKey, ng);
        prev.set(nKey, { x: cur.x, y: cur.y });
        const h = Math.abs(target.x - nx) + Math.abs(target.y - ny);
        pq.push({ x: nx, y: ny, g: ng, f: ng + h });
      }
    }
  }

  if (!prev.has(targetKey) && startKey !== targetKey) return [];

  const path: GridCoord[] = [];
  let cursor: GridCoord | undefined = target;
  while (cursor) {
    path.unshift(cursor);
    const ck = coordKey(cursor.x, cursor.y);
    if (ck === startKey) break;
    cursor = prev.get(ck);
  }
  return path;
}
