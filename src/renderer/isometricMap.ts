import { findDivisionCommandStatus } from '../engine/commandAura';
import {
  FACTION_META,
  FORMATION_MODIFIERS,
  getFireApCost,
  getMoraleColor,
  UNIT_CLASS_SPECS,
} from '../engine/constants';
import type {
  Battalion,
  BattleSubMode,
  CameraPitchMode,
  Direction,
  Faction,
  FieldPopup,
  Formation,
  GridCoord,
  MoveAnimationState,
  MoveNode,
  TerrainType,
  WeatherType,
} from '../engine/types';
import {
  getLandmarkImage,
  getMapUnitSprite,
  getTerrainTileImage,
} from './assetRegistry';

export const TILE_W = 108;
export const TILE_H = 54;

export function getTileDimensions(pitch: CameraPitchMode = 'quarter'): {
  tileW: number;
  tileH: number;
} {
  return pitch === 'birdseye'
    ? { tileW: TILE_W, tileH: 68 }
    : { tileW: TILE_W, tileH: TILE_H };
}

export interface CameraState {
  offsetX: number;
  offsetY: number;
  zoom: number;
  pitch?: CameraPitchMode;
}

export interface MapRenderParams {
  ctx: CanvasRenderingContext2D;
  canvasWidth: number;
  canvasHeight: number;
  camera: CameraState;
  grid: TerrainType[][];
  units: Battalion[];
  weather: WeatherType;
  selectedUnitId: string | null;
  selectedTile: GridCoord | null;
  reachableTiles: Map<string, MoveNode>;
  attackableTiles: GridCoord[];
  magicRangeTiles: GridCoord[];
  commandAuraTiles: GridCoord[];
  threatChargedMagic: GridCoord[];
  threatPendingMagic: GridCoord[];
  threatOverwatch: GridCoord[];
  pendingTarget: GridCoord | null;
  pendingPath: GridCoord[];
  moveAnim: MoveAnimationState | null;
  fieldPopups: FieldPopup[];
  objectiveCastle?: GridCoord;
  protectCastle?: GridCoord;
  timeMs: number;
}

export function gridToWorld(
  gx: number,
  gy: number,
  pitch: CameraPitchMode = 'quarter'
): { wx: number; wy: number } {
  const { tileW, tileH } = getTileDimensions(pitch);
  return {
    wx: (gx - gy) * (tileW / 2),
    wy: (gx + gy) * (tileH / 2),
  };
}

export function screenToGrid(
  sx: number,
  sy: number,
  canvasWidth: number,
  canvasHeight: number,
  camera: CameraState
): GridCoord {
  const { tileW, tileH } = getTileDimensions(camera.pitch ?? 'quarter');
  const wx = (sx - canvasWidth / 2 - camera.offsetX) / camera.zoom;
  const wy = (sy - canvasHeight / 2 - camera.offsetY) / camera.zoom;
  const gx = Math.floor((wx / (tileW / 2) + wy / (tileH / 2)) / 2 + 0.5);
  const gy = Math.floor((wy / (tileH / 2) - wx / (tileW / 2)) / 2 + 0.5);
  return { x: gx, y: gy };
}

export interface TilePickParams {
  sx: number;
  sy: number;
  canvasWidth: number;
  canvasHeight: number;
  camera: CameraState;
  grid: TerrainType[][];
  units: Battalion[];
  mode: BattleSubMode;
  reachableKeys?: Set<string>;
  attackableTiles?: GridCoord[];
}

/**
 * 2.5D 아이소메트릭 전장 피킹(유닛 상체·상단 배지·하단 명판 및 3D 보급 텐트/성채 지붕 보정)
 * - 공격 모드에서는 사거리 내 적의 시각 히트박스 전역을 최우선 타겟팅하여 오클릭을 방지합니다.
 * - 이동 모드에서는 인접 빈 이동 타일 중심 클릭을 침범하지 않는 범위에서 보급 텐트/성채 상부 탭을 보정합니다.
 */
export function pickBattlefieldTile(p: TilePickParams): GridCoord {
  const pitch: CameraPitchMode = p.camera.pitch ?? 'quarter';
  const ground = screenToGrid(p.sx, p.sy, p.canvasWidth, p.canvasHeight, p.camera);
  const height = p.grid.length;
  const width = p.grid[0]?.length ?? 0;
  if (width === 0 || height === 0) return ground;

  const wxClick = (p.sx - p.canvasWidth / 2 - p.camera.offsetX) / p.camera.zoom;
  const wyClick = (p.sy - p.canvasHeight / 2 - p.camera.offsetY) / p.camera.zoom;

  const inBounds = (c: GridCoord) =>
    c.x >= 0 && c.x < width && c.y >= 0 && c.y < height;

  const aliveUnits = p.units
    .filter((u) => u.troops > 0)
    .sort((a, b) => b.x + b.y - (a.x + a.y));

  const getUnitCy = (u: Battalion) => {
    const { wx, wy } = gridToWorld(u.x, u.y, pitch);
    const lift = getTileElevation(p.grid[u.y]?.[u.x] ?? 'plain').lift;
    return { wx, cy: wy + lift };
  };

  const groundKey = `${ground.x},${ground.y}`;
  const groundUnit = inBounds(ground)
    ? aliveUnits.find((u) => u.x === ground.x && u.y === ground.y)
    : undefined;

  // 케이스 A: 공격 타겟 지정 모드
  if (p.mode.startsWith('attack_')) {
    const attackSet = new Set(
      (p.attackableTiles ?? []).map((c) => `${c.x},${c.y}`)
    );
    if (
      inBounds(ground) &&
      groundUnit &&
      groundUnit.faction !== 'quauda' &&
      attackSet.has(groundKey)
    ) {
      return ground;
    }
    for (const u of aliveUnits) {
      if (u.faction === 'quauda') continue;
      if (!attackSet.has(`${u.x},${u.y}`)) continue;
      const { wx, cy } = getUnitCy(u);
      if (
        Math.abs(wxClick - wx) <= 35 &&
        wyClick >= cy - 45 &&
        wyClick <= cy + 32
      ) {
        return { x: u.x, y: u.y };
      }
    }
    if (inBounds(ground) && groundUnit && groundUnit.faction !== 'quauda') {
      return ground;
    }
    for (const u of aliveUnits) {
      if (u.faction === 'quauda') continue;
      const { wx, cy } = getUnitCy(u);
      if (
        Math.abs(wxClick - wx) <= 33 &&
        wyClick >= cy - 43 &&
        wyClick <= cy + 30
      ) {
        return { x: u.x, y: u.y };
      }
    }
    return ground;
  }

  // 케이스 B: 이동 목적지 지정 모드
  if (p.mode === 'move') {
    const reachSet = p.reachableKeys ?? new Set<string>();
    const occupiedKeys = new Set(aliveUnits.map((u) => `${u.x},${u.y}`));

    const landmarkCoords: GridCoord[] = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = p.grid[y][x];
        if (t === 'depot' || t === 'castle') {
          landmarkCoords.push({ x, y });
        }
      }
    }
    landmarkCoords.sort((a, b) => b.x + b.y - (a.x + a.y));

    if (inBounds(ground) && reachSet.has(groundKey)) {
      const groundTerrain = p.grid[ground.y][ground.x];
      if (groundTerrain !== 'depot' && groundTerrain !== 'castle') {
        for (const lc of landmarkCoords) {
          if (lc.x + lc.y <= ground.x + ground.y) continue;
          const lk = `${lc.x},${lc.y}`;
          if (!reachSet.has(lk) || occupiedKeys.has(lk)) continue;
          const { wx, wy } = gridToWorld(lc.x, lc.y, pitch);
          const cy = wy + getTileElevation(p.grid[lc.y][lc.x]).lift;
          if (
            Math.abs(wxClick - wx) <= 26 &&
            wyClick >= cy - 38 &&
            wyClick <= cy + 16
          ) {
            return lc;
          }
        }
      }
      return ground;
    }

    for (const lc of landmarkCoords) {
      const lk = `${lc.x},${lc.y}`;
      if (!reachSet.has(lk)) continue;
      const { wx, wy } = gridToWorld(lc.x, lc.y, pitch);
      const cy = wy + getTileElevation(p.grid[lc.y][lc.x]).lift;
      if (
        Math.abs(wxClick - wx) <= 32 &&
        wyClick >= cy - 46 &&
        wyClick <= cy + 22
      ) {
        return lc;
      }
    }
    if (inBounds(ground) && groundUnit) {
      return ground;
    }
    for (const u of aliveUnits) {
      const { wx, cy } = getUnitCy(u);
      if (
        Math.abs(wxClick - wx) <= 31 &&
        wyClick >= cy - 42 &&
        wyClick <= cy + 29
      ) {
        return { x: u.x, y: u.y };
      }
    }
    return ground;
  }

  // 케이스 C: idle 또는 적군 페이즈
  if (inBounds(ground) && groundUnit) {
    return ground;
  }
  for (const u of aliveUnits) {
    const { wx, cy } = getUnitCy(u);
    if (
      Math.abs(wxClick - wx) <= 31 &&
      wyClick >= cy - 42 &&
      wyClick <= cy + 29
    ) {
      return { x: u.x, y: u.y };
    }
  }
  return ground;
}

export function centerCameraOnTile(
  gx: number,
  gy: number,
  zoom: number,
  pitch: CameraPitchMode = 'quarter'
): CameraState {
  const { wx, wy } = gridToWorld(gx, gy, pitch);
  return {
    offsetX: -wx * zoom,
    offsetY: -wy * zoom,
    zoom,
    pitch,
  };
}

const TERRAIN_PALETTE: Record<
  TerrainType,
  { top1: string; top2: string; sideL: string; sideR: string; stroke: string }
> = {
  plain: {
    top1: '#5c7e4c',
    top2: '#446237',
    sideL: '#3b3326',
    sideR: '#262018',
    stroke: 'rgba(34, 48, 28, 0.45)',
  },
  road: {
    top1: '#ae946c',
    top2: '#8a724d',
    sideL: '#564733',
    sideR: '#3e3223',
    stroke: 'rgba(72, 58, 40, 0.42)',
  },
  forest: {
    top1: '#375837',
    top2: '#243f26',
    sideL: '#273022',
    sideR: '#1a2117',
    stroke: 'rgba(20, 36, 22, 0.45)',
  },
  wasteland: {
    top1: '#7d6e5e',
    top2: '#5f5244',
    sideL: '#473d34',
    sideR: '#322a23',
    stroke: 'rgba(54, 46, 38, 0.46)',
  },
  snow: {
    top1: '#dde8f2',
    top2: '#b2c5da',
    sideL: '#7a8ea6',
    sideR: '#586b82',
    stroke: 'rgba(122, 144, 170, 0.42)',
  },
  water: {
    top1: '#265c8a',
    top2: '#163f64',
    sideL: '#0e2842',
    sideR: '#091b2e',
    stroke: 'rgba(46, 112, 166, 0.4)',
  },
  bridge: {
    top1: '#8b7157',
    top2: '#6b543f',
    sideL: '#4c3c2c',
    sideR: '#362a1f',
    stroke: 'rgba(164, 138, 108, 0.5)',
  },
  castle: {
    top1: '#8e97a6',
    top2: '#6a7280',
    sideL: '#505764',
    sideR: '#393f4a',
    stroke: 'rgba(176, 188, 204, 0.55)',
  },
  depot: {
    top1: '#c4a872',
    top2: '#9c8251',
    sideL: '#635133',
    sideR: '#4c3e25',
    stroke: 'rgba(224, 191, 117, 0.48)',
  },
};

function isRoadLike(t: TerrainType | undefined): boolean {
  return t === 'road' || t === 'bridge' || t === 'castle' || t === 'depot';
}

function getTileElevation(terrain: TerrainType): { lift: number; depth: number } {
  switch (terrain) {
    case 'water':
      return { lift: 6, depth: 5 };
    case 'castle':
      return { lift: -8, depth: 20 };
    case 'wasteland':
      return { lift: -2.5, depth: 14 };
    case 'forest':
      return { lift: -2, depth: 13 };
    case 'bridge':
      return { lift: -1, depth: 11 };
    default:
      return { lift: 0, depth: 12 };
  }
}

/** 메인 아이소메트릭·고각 조감 디오라마 전장 렌더링 */
export function renderIsometricBattlefield(p: MapRenderParams): void {
  const { ctx, canvasWidth, canvasHeight, camera, grid, units, timeMs } = p;
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const pitch: CameraPitchMode = camera.pitch ?? 'quarter';
  const { tileW, tileH } = getTileDimensions(pitch);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1) 대기 원근 & 군사 지도 테이블톱 조감 배경
  drawDioramaAtmosphere(ctx, canvasWidth, canvasHeight, p.weather);

  if (width === 0 || height === 0) return;

  const auraSet = new Set(p.commandAuraTiles.map((c) => `${c.x},${c.y}`));
  const atkSet = new Set(p.attackableTiles.map((c) => `${c.x},${c.y}`));
  const magicSet = new Set(p.magicRangeTiles.map((c) => `${c.x},${c.y}`));
  const threatChargedSet = new Set(p.threatChargedMagic.map((c) => `${c.x},${c.y}`));
  const threatPendingSet = new Set(p.threatPendingMagic.map((c) => `${c.x},${c.y}`));
  const threatOwSet = new Set(p.threatOverwatch.map((c) => `${c.x},${c.y}`));

  ctx.save();
  ctx.translate(canvasWidth / 2 + camera.offsetX, canvasHeight / 2 + camera.offsetY);
  ctx.scale(camera.zoom, camera.zoom);

  // 1.5) 전장 대지 디오라마 부유 그림자 (조감 입체감 강조)
  drawIslandDropShadow(ctx, width, height, pitch);

  // 2) 아이소메트릭 깊이순 고화질 텍스처 지형 타일 & 오버레이 렌더링
  const landmarkQueue: Array<{
    wx: number;
    wy: number;
    gx: number;
    gy: number;
    terrain: TerrainType;
  }> = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const terrain = grid[y][x];
      const { wx, wy } = gridToWorld(x, y, pitch);
      const { lift } = getTileElevation(terrain);
      const cy = wy + lift;
      const key = `${x},${y}`;

      drawTerrainTile(ctx, wx, wy, terrain, grid, x, y, tileW, tileH, timeMs);

      if (
        terrain === 'castle' ||
        terrain === 'forest' ||
        terrain === 'depot' ||
        terrain === 'wasteland' ||
        terrain === 'bridge'
      ) {
        landmarkQueue.push({ wx, wy: cy, gx: x, gy: y, terrain });
      }

      // 적 위협 범위 오버레이
      if (threatPendingSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(148, 86, 232, 0.16)',
          'rgba(182, 134, 255, 0.62)',
          1.5
        );
      }
      if (threatOwSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(240, 152, 52, 0.16)',
          'rgba(255, 182, 88, 0.68)',
          1.6
        );
      }
      if (threatChargedSet.has(key)) {
        const pulse = 0.24 + 0.16 * Math.sin(timeMs * 0.01);
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          `rgba(235, 52, 68, ${pulse})`,
          '#ff6474',
          2.5
        );
      }

      // 사단 지휘권 3칸 마름모
      if (auraSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(240, 200, 102, 0.13)',
          'rgba(248, 218, 128, 0.72)',
          1.6
        );
      }

      // 마도병 6칸 마름모 사거리
      if (magicSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(65, 138, 245, 0.22)',
          '#66baff',
          2.2
        );
      }

      // 이동 가능 타일 (바닥 페인팅 질감이 또렷이 비치도록 세련된 반투명 틴트)
      const moveNode = p.reachableTiles.get(key);
      if (moveNode) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(46, 192, 184, 0.22)',
          'rgba(104, 242, 234, 0.85)',
          1.7
        );
      }

      // 공격 가능 타일
      if (atkSet.has(key)) {
        const pulse = 0.26 + 0.14 * Math.sin(timeMs * 0.009);
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          `rgba(229, 64, 68, ${pulse})`,
          '#ff6b6b',
          2.4
        );
      }

      // 목표 성채 / 방어 거점 강조
      if (
        (p.objectiveCastle && p.objectiveCastle.x === x && p.objectiveCastle.y === y) ||
        (p.protectCastle && p.protectCastle.x === x && p.protectCastle.y === y)
      ) {
        const pulse = 0.58 + 0.4 * Math.sin(timeMs * 0.005);
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(245, 204, 92, 0.16)',
          `rgba(255, 224, 118, ${pulse})`,
          3
        );
      }

      // 빈 타일 지형 선택 커서
      if (p.selectedTile && p.selectedTile.x === x && p.selectedTile.y === y) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(255, 255, 255, 0.12)',
          'rgba(255, 255, 255, 0.78)',
          2
        );
      }

      // 2단계 탭 확정 대기 타깃 마커
      if (p.pendingTarget && p.pendingTarget.x === x && p.pendingTarget.y === y) {
        drawTileOverlay(
          ctx,
          wx,
          cy,
          tileW,
          tileH,
          'rgba(255, 232, 130, 0.34)',
          '#fff4a3',
          3.2
        );
      }
    }
  }

  // 2.5) 이동 예상 경로 선 + 진행 방향 황금 삼각 화살촉
  if (p.pendingPath.length > 1) {
    ctx.save();
    ctx.beginPath();
    p.pendingPath.forEach((coord, idx) => {
      const tType = grid[coord.y]?.[coord.x] ?? 'plain';
      const { lift } = getTileElevation(tType);
      const { wx, wy } = gridToWorld(coord.x, coord.y, pitch);
      if (idx === 0) ctx.moveTo(wx, wy + lift);
      else ctx.lineTo(wx, wy + lift);
    });
    ctx.strokeStyle = 'rgba(10, 16, 26, 0.8)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#ffec8b';
    ctx.lineWidth = 3.8;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -(timeMs * 0.03);
    ctx.stroke();

    const prevCoord = p.pendingPath[p.pendingPath.length - 2];
    const endCoord = p.pendingPath[p.pendingPath.length - 1];
    const prevLift = getTileElevation(grid[prevCoord.y]?.[prevCoord.x] ?? 'plain').lift;
    const endLift = getTileElevation(grid[endCoord.y]?.[endCoord.x] ?? 'plain').lift;
    const prevW = gridToWorld(prevCoord.x, prevCoord.y, pitch);
    const endW = gridToWorld(endCoord.x, endCoord.y, pitch);
    const ang = Math.atan2(endW.wy + endLift - (prevW.wy + prevLift), endW.wx - prevW.wx);

    ctx.setLineDash([]);
    ctx.translate(endW.wx, endW.wy + endLift);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffec8b';
    ctx.strokeStyle = '#0e1622';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3) 3D 랜드마크(성채·철교·숲·병참·유적) & 3D 대대 유닛 통합 깊이순(Painter's Algorithm) 렌더링!
  //    부대가 성채·숲·철교 타일 위에 올라섰을 때 랜드마크가 부대를 가리지 않도록 같은 타일에서는 랜드마크 먼저, 유닛 나중 렌더링
  const unitOccMap = new Map<string, Battalion>();
  for (const u of units) {
    if (u.troops > 0) unitOccMap.set(`${u.x},${u.y}`, u);
  }

  const sortedUnits = units
    .filter((u) => u.troops > 0)
    .map((u) => {
      const pos = getAnimatedUnitGridPos(u, p.moveAnim, timeMs);
      return { unit: u, gx: pos.x, gy: pos.y, isMoving: pos.moving };
    });

  type RenderObject =
    | {
        kind: 'landmark';
        depthKey: number;
        wx: number;
        wy: number;
        gx: number;
        gy: number;
        terrain: TerrainType;
        occupied: boolean;
        occupantFaction?: Faction;
      }
    | {
        kind: 'unit';
        depthKey: number;
        item: (typeof sortedUnits)[number];
      };

  const renderObjects: RenderObject[] = [];
  for (const lm of landmarkQueue) {
    const occupant = unitOccMap.get(`${lm.gx},${lm.gy}`);
    // 철교는 부대가 다리 위를 건너므로 항상 유닛보다 살짝 아래 깊이(-3)로 배치
    const depthOffset = lm.terrain === 'bridge' ? -3 : 0;
    renderObjects.push({
      kind: 'landmark',
      depthKey: (lm.gx + lm.gy) * 100 + lm.gy * 0.1 + depthOffset,
      wx: lm.wx,
      wy: lm.wy,
      gx: lm.gx,
      gy: lm.gy,
      terrain: lm.terrain,
      occupied: Boolean(occupant),
      occupantFaction: occupant?.faction,
    });
  }
  for (const item of sortedUnits) {
    renderObjects.push({
      kind: 'unit',
      depthKey: (item.gx + item.gy) * 100 + item.gy * 0.1 + 1.5,
      item,
    });
  }
  renderObjects.sort((a, b) => a.depthKey - b.depthKey);

  for (const obj of renderObjects) {
    if (obj.kind === 'landmark') {
      draw3DLandmark(
        ctx,
        obj.wx,
        obj.wy,
        obj.terrain,
        obj.gx,
        obj.gy,
        p.weather,
        grid,
        obj.occupied,
        obj.occupantFaction,
        timeMs
      );
    } else {
      const { item } = obj;
      const tType =
        grid[Math.round(item.gy)]?.[Math.round(item.gx)] ?? 'plain';
      const { lift } = getTileElevation(tType);
      const { wx, wy } = gridToWorld(item.gx, item.gy, pitch);
      const bounce = item.isMoving
        ? Math.abs(Math.sin(timeMs * 0.025)) * -4.5
        : 0;
      const isSelected = item.unit.id === p.selectedUnitId;
      const cmdStatus = findDivisionCommandStatus(item.unit, units);
      drawBattalionSprite(
        ctx,
        wx,
        wy + lift + bounce,
        item.unit,
        isSelected,
        cmdStatus.inAura,
        item.isMoving,
        timeMs
      );
    }
  }

  // 3.5) 사단 지휘 연계선 (선택된 예하 대대 ↔ 소속 사단 직영대대★)
  if (p.selectedUnitId) {
    const selItem = sortedUnits.find((it) => it.unit.id === p.selectedUnitId);
    if (selItem && !selItem.unit.isDivisionHQ) {
      const hqItem = sortedUnits.find(
        (it) =>
          it.unit.faction === selItem.unit.faction &&
          it.unit.divisionId === selItem.unit.divisionId &&
          it.unit.isDivisionHQ
      );
      if (hqItem) {
        const cmd = findDivisionCommandStatus(selItem.unit, units);
        const fromLift = getTileElevation(
          grid[Math.round(hqItem.gy)]?.[Math.round(hqItem.gx)] ?? 'plain'
        ).lift;
        const toLift = getTileElevation(
          grid[Math.round(selItem.gy)]?.[Math.round(selItem.gx)] ?? 'plain'
        ).lift;
        const from = gridToWorld(hqItem.gx, hqItem.gy, pitch);
        const to = gridToWorld(selItem.gx, selItem.gy, pitch);
        const midX = (from.wx + to.wx) / 2;
        const midY = (from.wy + fromLift + to.wy + toLift) / 2 - 28;

        ctx.save();
        ctx.strokeStyle = cmd.inAura
          ? 'rgba(248, 214, 114, 0.9)'
          : 'rgba(130, 182, 248, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 4]);
        ctx.lineDashOffset = -(timeMs * 0.028);
        ctx.beginPath();
        ctx.moveTo(from.wx, from.wy + fromLift - 16);
        ctx.quadraticCurveTo(midX, midY, to.wx, to.wy + toLift - 16);
        ctx.stroke();
        ctx.setLineDash([]);

        const label = cmd.inAura
          ? `★지휘 ${cmd.distance}칸`
          : `이탈 ${cmd.distance}칸`;
        ctx.font = 'bold 9px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(label).width + 12;
        const bx = midX - tw / 2;
        const by = (from.wy + fromLift + to.wy + toLift) / 2 - 26;
        ctx.fillStyle = 'rgba(10, 16, 26, 0.92)';
        ctx.fillRect(bx, by - 7.5, tw, 15);
        ctx.strokeStyle = cmd.inAura ? '#f2cc66' : '#79b2f5';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, by - 7.5, tw, 15);
        ctx.fillStyle = cmd.inAura ? '#ffe799' : '#b8d7ff';
        ctx.textAlign = 'center';
        ctx.fillText(label, midX, by + 3.2);
        ctx.restore();
      }
    }
  }

  // 4) 필드 부유 팝업 (병참 폭파, 요격 피해, 성채 탄약 보급, 마력 충전 등)
  for (const pop of p.fieldPopups) {
    const age = timeMs - pop.createdAt;
    if (age < 0 || age > 1500) continue;
    const t = age / 1500;
    const tLift = getTileElevation(grid[pop.y]?.[pop.x] ?? 'plain').lift;
    const { wx, wy } = gridToWorld(pop.x, pop.y, pitch);
    ctx.save();
    ctx.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3;
    ctx.font = '900 13.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.95)';
    const py = wy + tLift - 42 - t * 30;
    ctx.strokeText(pop.text, wx, py);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, wx, py);
    ctx.restore();
  }

  ctx.restore();

  // 5) 전장 날씨 파티클 및 외곽 대기 비네팅
  drawWeatherOverlay(ctx, canvasWidth, canvasHeight, p.weather, timeMs);
}

function drawDioramaAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherType
): void {
  const bgGrad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.44,
    30,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.85
  );
  if (weather === 'snow') {
    bgGrad.addColorStop(0, '#23364f');
    bgGrad.addColorStop(0.55, '#132032');
    bgGrad.addColorStop(1, '#080e18');
  } else if (weather === 'rain') {
    bgGrad.addColorStop(0, '#182436');
    bgGrad.addColorStop(0.55, '#0e1724');
    bgGrad.addColorStop(1, '#060a12');
  } else if (weather === 'fog') {
    bgGrad.addColorStop(0, '#242238');
    bgGrad.addColorStop(0.55, '#131424');
    bgGrad.addColorStop(1, '#090912');
  } else {
    bgGrad.addColorStop(0, '#1f3045');
    bgGrad.addColorStop(0.55, '#111c2b');
    bgGrad.addColorStop(1, '#070d16');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 은은한 고지도 경위선 & 전술 조감 방위 격자
  ctx.save();
  ctx.strokeStyle = 'rgba(210, 178, 112, 0.055)';
  ctx.lineWidth = 1;
  const step = 72;
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // 중앙 미세 방위 링
  ctx.strokeStyle = 'rgba(218, 184, 110, 0.08)';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // 테이블탑 우하단 클래식 고지도 황동 나침반 로즈 (Compass Rose)
  const crX = w - 62;
  const crY = h - 62;
  const crR = 32;
  ctx.translate(crX, crY);
  ctx.strokeStyle = 'rgba(232, 198, 122, 0.16)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, crR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, crR * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const len = k % 2 === 0 ? crR * 0.92 : crR * 0.62;
    ctx.fillStyle =
      k === 0
        ? 'rgba(236, 208, 140, 0.28)'
        : 'rgba(212, 180, 112, 0.14)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.24) * 6, Math.sin(a + 0.24) * 6);
    ctx.lineTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.24) * 6, Math.sin(a - 0.24) * 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(236, 208, 140, 0.26)';
  ctx.font = 'bold 8px "Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -crR - 4);
  ctx.restore();
}

function drawIslandDropShadow(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pitch: CameraPitchMode
): void {
  const { tileW, tileH } = getTileDimensions(pitch);
  const top = gridToWorld(0, 0, pitch);
  const right = gridToWorld(width - 1, 0, pitch);
  const bottom = gridToWorld(width - 1, height - 1, pitch);
  const left = gridToWorld(0, height - 1, pitch);

  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 12, 0.62)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 20;
  ctx.beginPath();
  ctx.moveTo(top.wx, top.wy - tileH / 2 + 18);
  ctx.lineTo(right.wx + tileW / 2, right.wy + 18);
  ctx.lineTo(bottom.wx, bottom.wy + tileH / 2 + 24);
  ctx.lineTo(left.wx - tileW / 2, left.wy + 18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function getAnimatedUnitGridPos(
  unit: Battalion,
  moveAnim: MoveAnimationState | null,
  nowMs: number
): { x: number; y: number; moving: boolean } {
  if (!moveAnim || moveAnim.unitId !== unit.id || moveAnim.path.length < 2) {
    return { x: unit.x, y: unit.y, moving: false };
  }
  const elapsed = nowMs - moveAnim.startedAt;
  if (elapsed <= 0) {
    return { x: moveAnim.path[0].x, y: moveAnim.path[0].y, moving: true };
  }
  if (elapsed >= moveAnim.durationMs) {
    return { x: unit.x, y: unit.y, moving: false };
  }
  const segCount = moveAnim.path.length - 1;
  const raw = (elapsed / moveAnim.durationMs) * segCount;
  const idx = Math.min(segCount - 1, Math.floor(raw));
  const frac = raw - idx;
  const a = moveAnim.path[idx];
  const b = moveAnim.path[idx + 1];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    moving: true,
  };
}

function drawDiamondPath(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tileW: number,
  tileH: number,
  scale = 1
): void {
  const hw = (tileW / 2) * scale;
  const hh = (tileH / 2) * scale;
  ctx.beginPath();
  ctx.moveTo(wx, wy - hh);
  ctx.lineTo(wx + hw, wy);
  ctx.lineTo(wx, wy + hh);
  ctx.lineTo(wx - hw, wy);
  ctx.closePath();
}

function drawTileOverlay(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tileW: number,
  tileH: number,
  fill: string,
  stroke: string,
  lineWidth: number
): void {
  drawDiamondPath(ctx, wx, wy, tileW, tileH, 0.94);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawTerrainTile(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  terrain: TerrainType,
  grid: TerrainType[][],
  gx: number,
  gy: number,
  tileW: number,
  tileH: number,
  timeMs: number
): void {
  const pal = TERRAIN_PALETTE[terrain];
  const hw = tileW / 2;
  const hh = tileH / 2;
  const { lift, depth } = getTileElevation(terrain);
  const cy = wy + lift;

  // 1) 좌측 입체 지층 측면 (그라데이션 음영)
  const leftGrad = ctx.createLinearGradient(wx - hw, cy, wx - hw, cy + hh + depth);
  leftGrad.addColorStop(0, pal.sideL);
  leftGrad.addColorStop(1, '#121010');
  ctx.beginPath();
  ctx.moveTo(wx - hw, cy);
  ctx.lineTo(wx, cy + hh);
  ctx.lineTo(wx, cy + hh + depth);
  ctx.lineTo(wx - hw, cy + depth);
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // 2) 우측 입체 지층 측면 (더 짙은 광원 반대 음영)
  const rightGrad = ctx.createLinearGradient(wx + hw, cy, wx + hw, cy + hh + depth);
  rightGrad.addColorStop(0, pal.sideR);
  rightGrad.addColorStop(1, '#09090b');
  ctx.beginPath();
  ctx.moveTo(wx + hw, cy);
  ctx.lineTo(wx, cy + hh);
  ctx.lineTo(wx, cy + hh + depth);
  ctx.lineTo(wx + hw, cy + depth);
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // 상단 표토 오버행 립 (풀·눈·석판 두께감) 및 암반 단층 선
  if (terrain !== 'water') {
    ctx.strokeStyle =
      terrain === 'snow'
        ? 'rgba(218, 234, 248, 0.55)'
        : terrain === 'castle'
          ? 'rgba(182, 192, 206, 0.36)'
          : 'rgba(120, 148, 92, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - hw, cy + 1.5);
    ctx.lineTo(wx, cy + hh + 1.5);
    ctx.lineTo(wx + hw, cy + 1.5);
    ctx.stroke();

    if (depth >= 12) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wx - hw, cy + depth * 0.55);
      ctx.lineTo(wx, cy + hh + depth * 0.55);
      ctx.lineTo(wx + hw, cy + depth * 0.55);
      ctx.stroke();
    }
  }

  // 3) 고화질 회화 텍스처 타일 (WebP 캐시 히트 시 즉시 렌더, 폴백 시 그라데이션)
  const variantHash = gx * 7 + gy * 13;
  const tileImg = getTerrainTileImage(terrain, variantHash);

  if (tileImg) {
    ctx.drawImage(tileImg, wx - hw - 0.5, cy - hh - 0.5, tileW + 1, tileH + 1);
  } else {
    const grad = ctx.createLinearGradient(wx - hw, cy - hh, wx + hw, cy + hh);
    grad.addColorStop(0, pal.top1);
    grad.addColorStop(1, pal.top2);
    drawDiamondPath(ctx, wx, cy, tileW, tileH, 1);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // 미세 전술 격자 경계선
  drawDiamondPath(ctx, wx, cy, tileW, tileH, 1);
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 0.78;
  ctx.stroke();

  // 4) 지형별 동적 디테일 (연결 가도, 강물 물결+해안선 거품)
  if (terrain === 'road') {
    ctx.save();
    ctx.strokeStyle = 'rgba(218, 190, 142, 0.32)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    const neighbors = [
      { nx: gx, ny: gy - 1, ex: hw * 0.5, ey: -hh * 0.5 },
      { nx: gx + 1, ny: gy, ex: hw * 0.5, ey: hh * 0.5 },
      { nx: gx, ny: gy + 1, ex: -hw * 0.5, ey: hh * 0.5 },
      { nx: gx - 1, ny: gy, ex: -hw * 0.5, ey: -hh * 0.5 },
    ];
    for (const nb of neighbors) {
      if (isRoadLike(grid[nb.ny]?.[nb.nx])) {
        ctx.beginPath();
        ctx.moveTo(wx, cy);
        ctx.lineTo(wx + nb.ex, cy + nb.ey);
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (terrain === 'water') {
    const wave = Math.sin(timeMs * 0.0032 + gx * 0.9 + gy * 0.7) * 5.5;
    const foamPulse = 0.38 + 0.2 * Math.sin(timeMs * 0.004 + gx + gy);
    ctx.save();
    // 수면 반짝임 파문
    ctx.strokeStyle = 'rgba(182, 232, 255, 0.44)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx - 18 + wave, cy - 4);
    ctx.lineTo(wx - 4 + wave, cy - 4);
    ctx.moveTo(wx + 4 - wave, cy + 5);
    ctx.lineTo(wx + 18 - wave, cy + 5);
    ctx.stroke();

    // 인접 육지 경계선 하얀 물거품 (Shoreline Foam)
    const edges = [
      { nx: gx, ny: gy - 1, x1: wx, y1: cy - hh, x2: wx + hw, y2: cy },
      { nx: gx + 1, ny: gy, x1: wx + hw, y1: cy, x2: wx, y2: cy + hh },
      { nx: gx, ny: gy + 1, x1: wx, y1: cy + hh, x2: wx - hw, y2: cy },
      { nx: gx - 1, ny: gy, x1: wx - hw, y1: cy, x2: wx, y2: cy - hh },
    ];
    ctx.strokeStyle = `rgba(216, 244, 255, ${foamPulse})`;
    ctx.lineWidth = 2.2;
    for (const e of edges) {
      const nt = grid[e.ny]?.[e.nx];
      if (nt && nt !== 'water' && nt !== 'bridge') {
        ctx.beginPath();
        ctx.moveTo(e.x1 + (wx - e.x1) * 0.08, e.y1 + (cy - e.y1) * 0.08);
        ctx.lineTo(e.x2 + (wx - e.x2) * 0.08, e.y2 + (cy - e.y2) * 0.08);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function isSnowNearby(grid: TerrainType[][], gx: number, gy: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (grid[gy + dy]?.[gx + dx] === 'snow') return true;
    }
  }
  return false;
}

function draw3DLandmark(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  terrain: TerrainType,
  gx: number,
  gy: number,
  weather: WeatherType,
  grid: TerrainType[][],
  occupied: boolean,
  occupantFaction: Faction | undefined,
  timeMs: number
): void {
  ctx.save();
  // 유닛이 해당 타일 위에 올라선 경우 랜드마크를 은은히 낮추어 부대 시인성 100% 확보
  if (occupied) {
    ctx.globalAlpha =
      terrain === 'bridge' ? 0.92 : terrain === 'castle' ? 0.88 : 0.72;
  }

  if (terrain === 'castle') {
    const img = getLandmarkImage('castle');
    // 드리운 성채 바닥 그림자
    ctx.fillStyle = 'rgba(6, 10, 18, 0.44)';
    ctx.beginPath();
    ctx.ellipse(wx + 4, wy + 4, 48, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      const sz = 106;
      ctx.drawImage(img, wx - sz / 2, wy - sz + 22, sz, sz);
    }

    // 성채 꼭대기 주둔 세력 대군기 + 성문 봉화 글로우
    const flagColor = occupantFaction
      ? FACTION_META[occupantFaction].primaryColor
      : '#c29b4d';
    const wave = Math.sin(timeMs * 0.007 + gx) * 2.5;
    ctx.strokeStyle = '#f2d588';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx - 2, wy - 76);
    ctx.lineTo(wx - 2, wy - 96);
    ctx.stroke();

    ctx.fillStyle = flagColor;
    ctx.strokeStyle = '#ffe599';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wx - 2, wy - 95);
    ctx.quadraticCurveTo(wx + 7, wy - 94 + wave, wx + 16, wy - 91);
    ctx.lineTo(wx + 14, wy - 85);
    ctx.quadraticCurveTo(wx + 6, wy - 87 + wave, wx - 2, wy - 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 성문 양옆 타오르는 횃불 글로우
    const torchR = 7.5 + Math.sin(timeMs * 0.015 + gx) * 2;
    for (const tx of [wx - 14, wx + 18]) {
      const ty = wy - 14;
      const tg = ctx.createRadialGradient(tx, ty, 0.8, tx, ty, torchR);
      tg.addColorStop(0, 'rgba(255, 228, 132, 0.78)');
      tg.addColorStop(0.5, 'rgba(255, 136, 40, 0.35)');
      tg.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(tx, ty, torchR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'bridge') {
    const img = getLandmarkImage('bridge');
    const hasLeftB = grid[gy]?.[gx - 1] === 'bridge';
    const hasRightB = grid[gy]?.[gx + 1] === 'bridge';
    const hasUpB = grid[gy - 1]?.[gx] === 'bridge';
    const hasDownB = grid[gy + 1]?.[gx] === 'bridge';
    const isMiddleEW = hasLeftB && hasRightB;
    const isMiddleNS = hasUpB && hasDownB;
    const isStandalone = !hasLeftB && !hasRightB && !hasUpB && !hasDownB;

    // 3칸 연속 다리는 중앙 경간에 웅장한 대형 아치 1개, 양옆 타일은 은은한 가스등만 표시하여 완벽히 연결
    if (isMiddleEW || isMiddleNS || isStandalone) {
      if (img) {
        ctx.save();
        ctx.translate(wx, wy);
        if (isMiddleNS) ctx.scale(-1, 1);
        const wSz = isStandalone ? 118 : 196;
        const hSz = isStandalone ? 118 : 196;
        ctx.drawImage(img, -wSz / 2, -hSz * 0.56, wSz, hSz);
        ctx.restore();
      }
      // 다리 양단 따뜻한 가스등 호박색 글로우 (폭우 속 시인성 극대화)
      const lampR = 11 + Math.sin(timeMs * 0.01 + gx + gy) * 2.2;
      const lampPts = isMiddleNS
        ? [
            { lx: wx + 36, ly: wy - 30 },
            { lx: wx - 36, ly: wy + 8 },
          ]
        : [
            { lx: wx - 36, ly: wy - 30 },
            { lx: wx + 36, ly: wy + 8 },
          ];
      for (const lp of lampPts) {
        const lg = ctx.createRadialGradient(lp.lx, lp.ly, 1, lp.lx, lp.ly, lampR);
        lg.addColorStop(0, 'rgba(255, 240, 168, 0.88)');
        lg.addColorStop(0.45, 'rgba(255, 174, 66, 0.42)');
        lg.addColorStop(1, 'rgba(255, 130, 30, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lp.lx, lp.ly, lampR, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 다리 진입부 교두보 작은 가스등 글로우
      const glowR = 8 + Math.sin(timeMs * 0.012 + gx) * 1.5;
      const lg = ctx.createRadialGradient(wx, wy - 14, 1, wx, wy - 14, glowR);
      lg.addColorStop(0, 'rgba(255, 232, 146, 0.65)');
      lg.addColorStop(1, 'rgba(255, 150, 40, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(wx, wy - 14, glowR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'forest') {
    const useSnow = weather === 'snow' || isSnowNearby(grid, gx, gy);
    const img = getLandmarkImage(useSnow ? 'snow_forest' : 'forest');
    const sway = Math.sin(timeMs * 0.0018 + gx * 0.7 + gy) * 1.1;
    ctx.fillStyle = 'rgba(6, 12, 10, 0.36)';
    ctx.beginPath();
    ctx.ellipse(wx + 2, wy + 2, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      const sz = occupied ? 68 : 84;
      const yShift = occupied ? -8 : 0;
      ctx.drawImage(img, wx - sz / 2 + sway, wy - sz + 18 + yShift, sz, sz);
    }
  } else if (terrain === 'depot') {
    const img = getLandmarkImage('depot');
    ctx.fillStyle = 'rgba(8, 10, 14, 0.38)';
    ctx.beginPath();
    ctx.ellipse(wx + 2, wy + 3, 38, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      const sz = 84;
      ctx.drawImage(img, wx - sz / 2, wy - sz + 20, sz, sz);
    }
    // 모닥불 글로우 & 목표 펄스 링
    const glowR = 14 + Math.sin(timeMs * 0.014) * 3;
    const g = ctx.createRadialGradient(wx + 8, wy + 2, 1, wx + 8, wy + 2, glowR);
    g.addColorStop(0, 'rgba(255, 206, 98, 0.72)');
    g.addColorStop(1, 'rgba(255, 120, 28, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wx + 8, wy + 2, glowR, 0, Math.PI * 2);
    ctx.fill();

    const ringR = 26 + Math.sin(timeMs * 0.006) * 4;
    ctx.strokeStyle = 'rgba(255, 212, 92, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, ringR, ringR * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (terrain === 'wasteland') {
    const img = getLandmarkImage('ruinrock');
    if (img && !occupied) {
      const sz = 66;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(img, wx - sz / 2, wy - sz + 17, sz, sz);
    }
  }

  ctx.restore();
}

function getIsoFacingVector(facing: Direction): { vx: number; vy: number } {
  switch (facing) {
    case 'N':
      return { vx: 0.89, vy: -0.45 };
    case 'E':
      return { vx: 0.89, vy: 0.45 };
    case 'S':
      return { vx: -0.89, vy: 0.45 };
    case 'W':
      return { vx: -0.89, vy: -0.45 };
  }
}

/**
 * 원작 1998년 《애프터 데빌포스》 대대 진형별 3D 병사 밀집 대형 오프셋
 * (병력 비율에 따라 앞줄부터 생존 병사 수를 자연스럽게 반영)
 */
function getFormationOffsets(
  formation: Formation,
  unitClass: Battalion['unitClass'],
  troopRatio: number
): Array<{ dx: number; dy: number }> {
  let slots: Array<{ dx: number; dy: number }>;

  if (unitClass === 'mage') {
    slots = [
      { dx: -13, dy: -9 },
      { dx: 13, dy: -9 },
      { dx: -6, dy: 0 },
      { dx: 8, dy: 2 },
    ];
  } else if (unitClass === 'cavalry' || unitClass === 'dragoon') {
    switch (formation) {
      case 'line':
        slots = [
          { dx: -24, dy: -6 },
          { dx: -8, dy: -3 },
          { dx: 8, dy: 0 },
          { dx: 24, dy: 3 },
          { dx: 0, dy: -11 },
        ];
        break;
      case 'column':
        slots = [
          { dx: -7, dy: -14 },
          { dx: 7, dy: -12 },
          { dx: -7, dy: -4 },
          { dx: 7, dy: -2 },
          { dx: 0, dy: 5 },
        ];
        break;
      case 'wedge':
        slots = [
          { dx: 0, dy: -14 },
          { dx: -14, dy: -5 },
          { dx: 14, dy: -5 },
          { dx: -22, dy: 4 },
          { dx: 0, dy: 3 },
          { dx: 22, dy: 4 },
        ];
        break;
      case 'skirmish':
        slots = [
          { dx: -22, dy: -10 },
          { dx: 20, dy: -11 },
          { dx: 0, dy: -3 },
          { dx: -18, dy: 5 },
          { dx: 18, dy: 6 },
        ];
        break;
      case 'square':
      default:
        slots = [
          { dx: -14, dy: -10 },
          { dx: 14, dy: -10 },
          { dx: 0, dy: -3 },
          { dx: -15, dy: 4 },
          { dx: 15, dy: 4 },
        ];
        break;
    }
  } else {
    // 보병 / 중보병: 7~9명의 3D 미니어처가 진형별 대형을 뚜렷하게 형성
    switch (formation) {
      case 'line':
        slots = [
          { dx: -26, dy: -8 },
          { dx: -13, dy: -6 },
          { dx: 0, dy: -4 },
          { dx: 13, dy: -2 },
          { dx: 26, dy: 0 },
          { dx: -19, dy: 1 },
          { dx: -6, dy: 3 },
          { dx: 7, dy: 5 },
          { dx: 20, dy: 6 },
        ];
        break;
      case 'column':
        slots = [
          { dx: -9, dy: -15 },
          { dx: 0, dy: -14 },
          { dx: 9, dy: -13 },
          { dx: -9, dy: -6 },
          { dx: 0, dy: -5 },
          { dx: 9, dy: -4 },
          { dx: -9, dy: 3 },
          { dx: 0, dy: 4 },
          { dx: 9, dy: 5 },
        ];
        break;
      case 'skirmish':
        slots = [
          { dx: -24, dy: -11 },
          { dx: 2, dy: -13 },
          { dx: 23, dy: -9 },
          { dx: -12, dy: -2 },
          { dx: 12, dy: -1 },
          { dx: -22, dy: 6 },
          { dx: 20, dy: 6 },
        ];
        break;
      case 'wedge':
        slots = [
          { dx: 0, dy: -15 },
          { dx: -10, dy: -8 },
          { dx: 10, dy: -8 },
          { dx: -19, dy: -1 },
          { dx: 0, dy: -2 },
          { dx: 19, dy: -1 },
          { dx: -26, dy: 6 },
          { dx: -9, dy: 6 },
          { dx: 10, dy: 6 },
          { dx: 26, dy: 6 },
        ];
        break;
      case 'square':
      default:
        slots = [
          { dx: -16, dy: -11 },
          { dx: 0, dy: -12 },
          { dx: 16, dy: -11 },
          { dx: -17, dy: -3 },
          { dx: 0, dy: -3 },
          { dx: 17, dy: -3 },
          { dx: -16, dy: 5 },
          { dx: 0, dy: 5 },
          { dx: 16, dy: 5 },
        ];
        break;
    }
  }

  const minVisible = unitClass === 'mage' ? 2 : 3;
  const visibleCount = Math.max(
    minVisible,
    Math.min(slots.length, Math.ceil(slots.length * Math.max(0.25, troopRatio)))
  );
  return slots.slice(0, visibleCount).sort((a, b) => a.dy - b.dy);
}

function drawBattalionSprite(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  unit: Battalion,
  isSelected: boolean,
  inCommandAura: boolean,
  isMoving: boolean,
  timeMs: number
): void {
  const factionMeta = FACTION_META[unit.faction];
  const fv = getIsoFacingVector(unit.facing);
  const faceSign = unit.facing === 'N' || unit.facing === 'E' ? 1 : -1;

  ctx.save();
  ctx.translate(wx, wy);

  // 선택 부대 황금 포커스 링
  if (isSelected) {
    const pulse = 1 + Math.sin(timeMs * 0.008) * 0.05;
    ctx.strokeStyle = '#ffe885';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 2, 42 * pulse, 21 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 마도병 충전 완료 회전 마법진 오라
  if (unit.unitClass === 'mage' && unit.magicCharged) {
    const rot = timeMs * 0.004;
    ctx.save();
    ctx.strokeStyle = '#b996ff';
    ctx.fillStyle = 'rgba(136, 92, 255, 0.3)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(rot) * 26, Math.sin(rot) * 13 - 3, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = '#f4ecff';
    ctx.fill();
    ctx.restore();
  }

  // 전방 방향 화살표 마커
  ctx.save();
  const ax = fv.vx * 35;
  const ay = fv.vy * 35;
  ctx.fillStyle = isSelected ? '#ffeb85' : factionMeta.accentColor;
  ctx.strokeStyle = '#0c1017';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - fv.vx * 10 - fv.vy * 5.5, ay - fv.vy * 10 + fv.vx * 5.5);
  ctx.lineTo(ax - fv.vx * 10 + fv.vy * 5.5, ay - fv.vy * 10 - fv.vx * 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // === 원작 고증 3D 프리렌더링 병사 대대 밀집 대형 ===
  const spriteImg = getMapUnitSprite(unit.faction, unit.unitClass);
  const troopRatio = unit.maxTroops > 0 ? unit.troops / unit.maxTroops : 1;
  const offsets = getFormationOffsets(unit.formation, unit.unitClass, troopRatio);

  const isMounted = unit.unitClass === 'cavalry' || unit.unitClass === 'dragoon';
  const spriteDrawSize = isMounted ? 34 : unit.unitClass === 'mage' ? 29 : 27;

  for (let i = 0; i < offsets.length; i++) {
    const off = offsets[i];
    const stepBob = isMoving
      ? Math.abs(Math.sin(timeMs * 0.022 + i * 1.1)) * -2.6
      : Math.sin(timeMs * 0.003 + i * 1.4 + unit.x) * 0.55;

    ctx.save();
    ctx.translate(off.dx, off.dy + stepBob);
    if (unit.morale <= 0) ctx.globalAlpha = 0.58;

    // 입체 접지 그림자
    ctx.fillStyle = 'rgba(4, 8, 14, 0.48)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      2,
      isMounted ? 11 : 7,
      isMounted ? 4.4 : 3,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    if (spriteImg) {
      ctx.scale(faceSign, 1);
      ctx.drawImage(
        spriteImg,
        -spriteDrawSize / 2,
        -spriteDrawSize + 3.5,
        spriteDrawSize,
        spriteDrawSize
      );
    } else {
      // 폴백 (테스트 환경)
      ctx.fillStyle = factionMeta.primaryColor;
      ctx.fillRect(-4, -12, 8, 12);
    }
    ctx.restore();
  }

  // 사단 직영대대(★)에는 우뚝 솟은 황금 자수 사단 군기 표시
  if (unit.isDivisionHQ) {
    const flutter = Math.sin(timeMs * 0.0075 + unit.x) * 2.4;
    ctx.save();
    ctx.strokeStyle = '#f2d588';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(-22, -37);
    ctx.stroke();

    // 창끝 장식
    ctx.fillStyle = '#fff0b2';
    ctx.beginPath();
    ctx.arc(-22, -38.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = factionMeta.primaryColor;
    ctx.strokeStyle = '#f2d588';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-22, -36);
    ctx.quadraticCurveTo(-14, -35 + flutter, -5, -32.5);
    ctx.lineTo(-7, -25.5);
    ctx.quadraticCurveTo(-15, -27.5 + flutter, -22, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // === 원작 고증 하단 유닛 명판 ===
  const badgeW = 62;
  const badgeH = 21;
  const bx = -badgeW / 2;
  const by = 8;

  ctx.fillStyle = 'rgba(10, 15, 24, 0.94)';
  ctx.fillRect(bx, by, badgeW, badgeH);
  // 상단 미세 금속 광택 하이라이트
  ctx.fillStyle = 'rgba(255, 244, 210, 0.12)';
  ctx.fillRect(bx + 1, by + 1, badgeW - 2, 2);
  ctx.strokeStyle = unit.isObjectiveTarget
    ? '#ff5e62'
    : isSelected
      ? '#ffd966'
      : factionMeta.primaryColor;
  ctx.lineWidth = unit.isObjectiveTarget || isSelected ? 1.7 : 1.1;
  ctx.strokeRect(bx, by, badgeW, badgeH);

  ctx.fillStyle = '#f2f7ff';
  ctx.font = 'bold 7.4px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(UNIT_CLASS_SPECS[unit.unitClass].tag, 0, by + 7.2);

  // 원작 100% 고증 사단 지휘권 2줄 띠 (빨강+노랑 / 파랑+흰색)
  ctx.fillStyle = inCommandAura ? '#e03c3c' : '#3a7ce8';
  ctx.fillRect(bx + 2, by + 9.2, badgeW - 4, 1.8);
  ctx.fillStyle = inCommandAura ? '#f5d442' : '#edf4ff';
  ctx.fillRect(bx + 2, by + 11.2, badgeW - 4, 1.8);

  // 사기 4단계 컬러 게이지
  const moraleRatio = Math.max(0, Math.min(1, unit.morale / 100));
  ctx.fillStyle = '#1e2736';
  ctx.fillRect(bx + 2, by + 14.5, badgeW - 4, 4.6);
  ctx.fillStyle = getMoraleColor(unit.morale);
  ctx.fillRect(bx + 2, by + 14.5, (badgeW - 4) * moraleRatio, 4.6);

  // 상단 병력 수 캡슐 (보스 목표 대상은 붉은 왕관 표식 강조)
  const capW = unit.isObjectiveTarget ? 56 : 50;
  ctx.fillStyle = unit.isObjectiveTarget
    ? 'rgba(42, 12, 18, 0.94)'
    : 'rgba(11, 17, 27, 0.92)';
  ctx.fillRect(-capW / 2, -42, capW, 12.5);
  ctx.strokeStyle = unit.isObjectiveTarget ? '#ff6b6b' : factionMeta.primaryColor;
  ctx.lineWidth = unit.isObjectiveTarget ? 1.5 : 1.1;
  ctx.strokeRect(-capW / 2, -42, capW, 12.5);
  ctx.fillStyle = unit.isObjectiveTarget ? '#ffe4e6' : '#ffffff';
  ctx.font = 'bold 8.6px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  const hqPrefix = unit.isObjectiveTarget ? '♛' : unit.isDivisionHQ ? '★' : '';
  ctx.fillText(`${hqPrefix}${unit.troops}`, 0, -32.8);

  // 우측 진형 약칭 배지
  ctx.fillStyle = 'rgba(18, 27, 41, 0.94)';
  ctx.fillRect(19, -28, 20, 11);
  ctx.strokeStyle = 'rgba(232, 196, 104, 0.5)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(19, -28, 20, 11);
  ctx.fillStyle = '#f0cf78';
  ctx.font = 'bold 7.2px "Noto Sans KR", sans-serif';
  ctx.fillText(FORMATION_MODIFIERS[unit.formation].shortName, 29, -19.8);

  // 아군 행동 가능/요격 대기 인디케이터
  if (unit.faction === 'quauda') {
    const fireAp = getFireApCost(unit.unitClass, unit.faction);
    const overwatchReady =
      unit.unitClass !== 'mage' &&
      unit.ap >= fireAp &&
      unit.ammo >= 1 &&
      unit.morale > 0;
    ctx.fillStyle =
      unit.ap >= 5 ? '#4bf28a' : unit.ap > 0 ? '#f0c441' : '#6c7788';
    ctx.beginPath();
    ctx.arc(-28, -35.8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (overwatchReady) {
      ctx.strokeStyle = 'rgba(91, 232, 223, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-28, -35.8, 5.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherType,
  timeMs: number
): void {
  ctx.save();
  if (weather === 'clear') {
    // 맑은 북방 전장 은은한 햇살 먼지 빛가루
    for (let i = 0; i < 18; i++) {
      const px = ((i * 113 + timeMs * 0.014) % (w + 40)) - 20;
      const py =
        ((i * 79 + Math.sin(timeMs * 0.0008 + i) * 18) % (h + 40)) - 20;
      const a = 0.1 + 0.08 * Math.sin(timeMs * 0.002 + i * 1.7);
      ctx.fillStyle = `rgba(255, 240, 198, ${a})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.3 + (i % 2) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'rain') {
    // 폭우 빗줄기 + 간헐적 원거리 번개 섬광
    const flashPhase = (timeMs % 7200) / 7200;
    if (flashPhase > 0.94 && flashPhase < 0.965) {
      ctx.fillStyle = 'rgba(216, 236, 255, 0.16)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.strokeStyle = 'rgba(182, 216, 248, 0.34)';
    ctx.lineWidth = 1.2;
    const count = 72;
    for (let i = 0; i < count; i++) {
      const rx = ((i * 73 + timeMs * 0.22) % (w + 80)) - 40;
      const ry = ((i * 97 + timeMs * 0.65) % (h + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 20);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(238, 246, 255, 0.68)';
    const count = 64;
    for (let i = 0; i < count; i++) {
      const sx =
        ((i * 89 + Math.sin(timeMs * 0.001 + i) * 26 + timeMs * 0.032) %
          (w + 40)) -
        20;
      const sy = ((i * 61 + timeMs * 0.085) % (h + 40)) - 20;
      const r = 1.3 + (i % 3) * 0.75;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'fog') {
    const shift = Math.sin(timeMs * 0.0005) * 48;
    const fogGrad = ctx.createLinearGradient(0, 0, w, h);
    fogGrad.addColorStop(0, 'rgba(176, 186, 224, 0.16)');
    fogGrad.addColorStop(0.5, 'rgba(196, 206, 234, 0.04)');
    fogGrad.addColorStop(1, 'rgba(154, 166, 212, 0.2)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(shift * 0.2, 0, w, h);

    // 흐르는 안개 구름 띠 3개
    for (let i = 0; i < 3; i++) {
      const mx = ((timeMs * (0.015 + i * 0.006) + i * 320) % (w + 360)) - 180;
      const my = h * (0.24 + i * 0.26);
      const mg = ctx.createRadialGradient(mx, my, 12, mx, my, 190);
      mg.addColorStop(0, 'rgba(202, 212, 242, 0.11)');
      mg.addColorStop(1, 'rgba(202, 212, 242, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(mx, my, 190, 62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
