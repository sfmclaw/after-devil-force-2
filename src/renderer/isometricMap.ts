import { findDivisionCommandStatus } from '../engine/commandAura';
import {
  FACTION_META,
  FORMATION_MODIFIERS,
  getMoraleColor,
  UNIT_CLASS_SPECS,
} from '../engine/constants';
import type {
  Battalion,
  Direction,
  FieldPopup,
  Formation,
  GridCoord,
  MoveAnimationState,
  MoveNode,
  TerrainType,
  WeatherType,
} from '../engine/types';

export const TILE_W = 94;
export const TILE_H = 47;

export interface CameraState {
  offsetX: number;
  offsetY: number;
  zoom: number;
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

export function gridToWorld(gx: number, gy: number): { wx: number; wy: number } {
  return {
    wx: (gx - gy) * (TILE_W / 2),
    wy: (gx + gy) * (TILE_H / 2),
  };
}

export function screenToGrid(
  sx: number,
  sy: number,
  canvasWidth: number,
  canvasHeight: number,
  camera: CameraState
): GridCoord {
  const wx = (sx - canvasWidth / 2 - camera.offsetX) / camera.zoom;
  const wy = (sy - canvasHeight / 2 - camera.offsetY) / camera.zoom;
  const gx = Math.floor((wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2 + 0.5);
  const gy = Math.floor((wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2 + 0.5);
  return { x: gx, y: gy };
}

export function centerCameraOnTile(
  gx: number,
  gy: number,
  zoom: number
): CameraState {
  const { wx, wy } = gridToWorld(gx, gy);
  return {
    offsetX: -wx * zoom,
    offsetY: -wy * zoom,
    zoom,
  };
}

const TERRAIN_PALETTE: Record<
  TerrainType,
  { top1: string; top2: string; sideL: string; sideR: string; stroke: string }
> = {
  plain: {
    top1: '#567549',
    top2: '#435e38',
    sideL: '#2d4126',
    sideR: '#20301b',
    stroke: '#38502f',
  },
  road: {
    top1: '#a28c68',
    top2: '#877250',
    sideL: '#5c4c34',
    sideR: '#463926',
    stroke: '#6c5a3e',
  },
  forest: {
    top1: '#355637',
    top2: '#254028',
    sideL: '#1a2e1c',
    sideR: '#122114',
    stroke: '#1e3821',
  },
  wasteland: {
    top1: '#7a6c5d',
    top2: '#625447',
    sideL: '#443a31',
    sideR: '#312922',
    stroke: '#51463b',
  },
  snow: {
    top1: '#d4e0ec',
    top2: '#b2c4d8',
    sideL: '#788ca4',
    sideR: '#5d7087',
    stroke: '#90a6bd',
  },
  water: {
    top1: '#235582',
    top2: '#173e63',
    sideL: '#0f2b45',
    sideR: '#0a1e33',
    stroke: '#2b6a9e',
  },
  bridge: {
    top1: '#856c54',
    top2: '#6b543f',
    sideL: '#4a3a2b',
    sideR: '#362a1f',
    stroke: '#a68b6e',
  },
  castle: {
    top1: '#8b93a0',
    top2: '#6b7380',
    sideL: '#4b515c',
    sideR: '#373c45',
    stroke: '#b5becb',
  },
  depot: {
    top1: '#c4a872',
    top2: '#9c8251',
    sideL: '#635133',
    sideR: '#4c3e25',
    stroke: '#e0bf75',
  },
};

function isRoadLike(t: TerrainType | undefined): boolean {
  return t === 'road' || t === 'bridge' || t === 'castle' || t === 'depot';
}

/** 메인 아이소메트릭 쿼터뷰 전장 렌더링 */
export function renderIsometricBattlefield(p: MapRenderParams): void {
  const { ctx, canvasWidth, canvasHeight, camera, grid, units, timeMs } = p;
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  const bgGrad = ctx.createRadialGradient(
    canvasWidth * 0.5,
    canvasHeight * 0.45,
    40,
    canvasWidth * 0.5,
    canvasHeight * 0.5,
    Math.max(canvasWidth, canvasHeight) * 0.85
  );
  bgGrad.addColorStop(0, '#192638');
  bgGrad.addColorStop(1, '#090f18');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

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

  // 1) 아이소메트릭 깊이순 지형 타일 & 오버레이 렌더링
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const terrain = grid[y][x];
      const { wx, wy } = gridToWorld(x, y);
      const key = `${x},${y}`;

      drawTerrainTile(ctx, wx, wy, terrain, grid, x, y, timeMs);

      // 적 위협 범위 오버레이 (충전 마도병 = 붉은 맥동 경고, 미충전 마도 = 보라, 요격 = 주황)
      if (threatPendingSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          wy,
          'rgba(148, 86, 232, 0.14)',
          'rgba(176, 128, 255, 0.55)',
          1.4
        );
      }
      if (threatOwSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          wy,
          'rgba(240, 152, 52, 0.14)',
          'rgba(255, 178, 82, 0.6)',
          1.5
        );
      }
      if (threatChargedSet.has(key)) {
        const pulse = 0.24 + 0.16 * Math.sin(timeMs * 0.01);
        drawTileOverlay(
          ctx,
          wx,
          wy,
          `rgba(235, 52, 68, ${pulse})`,
          '#ff5c6c',
          2.4
        );
      }

      // 사단 지휘권 3칸 마름모
      if (auraSet.has(key)) {
        drawTileOverlay(
          ctx,
          wx,
          wy,
          'rgba(236, 196, 102, 0.14)',
          'rgba(246, 212, 120, 0.68)',
          1.6
        );
      }

      // 마도병 6칸 마름모 사거리 (원작 고증: 푸른 사각 테두리)
      if (magicSet.has(key)) {
        drawTileOverlay(ctx, wx, wy, 'rgba(65, 138, 245, 0.22)', '#59b2ff', 2.2);
      }

      // 이동 가능 타일
      const moveNode = p.reachableTiles.get(key);
      if (moveNode) {
        drawTileOverlay(ctx, wx, wy, 'rgba(46, 184, 178, 0.27)', '#5be8df', 1.8);
      }

      // 공격 가능 타일
      if (atkSet.has(key)) {
        const pulse = 0.28 + 0.13 * Math.sin(timeMs * 0.009);
        drawTileOverlay(ctx, wx, wy, `rgba(229, 64, 68, ${pulse})`, '#ff6b6b', 2.3);
      }

      // 목표 성채 / 방어 거점 강조
      if (
        (p.objectiveCastle && p.objectiveCastle.x === x && p.objectiveCastle.y === y) ||
        (p.protectCastle && p.protectCastle.x === x && p.protectCastle.y === y)
      ) {
        const pulse = 0.55 + 0.42 * Math.sin(timeMs * 0.005);
        drawTileOverlay(
          ctx,
          wx,
          wy,
          'rgba(245, 204, 92, 0.14)',
          `rgba(255, 222, 112, ${pulse})`,
          2.8
        );
      }

      // 빈 타일 지형 선택 커서
      if (p.selectedTile && p.selectedTile.x === x && p.selectedTile.y === y) {
        drawTileOverlay(ctx, wx, wy, 'rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.65)', 1.8);
      }

      // 2단계 탭 확정 대기 타깃 마커
      if (p.pendingTarget && p.pendingTarget.x === x && p.pendingTarget.y === y) {
        drawTileOverlay(ctx, wx, wy, 'rgba(255, 232, 130, 0.34)', '#fff29c', 3);
      }
    }
  }

  // 2) 이동 예상 경로 선 + 화살촉
  if (p.pendingPath.length > 1) {
    ctx.save();
    ctx.beginPath();
    p.pendingPath.forEach((coord, idx) => {
      const { wx, wy } = gridToWorld(coord.x, coord.y);
      if (idx === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    });
    ctx.strokeStyle = '#ffec8b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([8, 6]);
    ctx.stroke();

    const endCoord = p.pendingPath[p.pendingPath.length - 1];
    const endW = gridToWorld(endCoord.x, endCoord.y);
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffec8b';
    ctx.beginPath();
    ctx.arc(endW.wx, endW.wy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3) 대대 유닛 렌더링 (이동 트윈 애니메이션 보간 적용)
  const sortedUnits = units
    .filter((u) => u.troops > 0)
    .map((u) => {
      const pos = getAnimatedUnitGridPos(u, p.moveAnim, timeMs);
      return { unit: u, gx: pos.x, gy: pos.y, isMoving: pos.moving };
    })
    .sort((a, b) => a.gx + a.gy - (b.gx + b.gy) || a.gy - b.gy);

  for (const item of sortedUnits) {
    const { wx, wy } = gridToWorld(item.gx, item.gy);
    const bounce = item.isMoving ? Math.abs(Math.sin(timeMs * 0.025)) * -4 : 0;
    const isSelected = item.unit.id === p.selectedUnitId;
    const cmdStatus = findDivisionCommandStatus(item.unit, units);
    drawBattalionSprite(
      ctx,
      wx,
      wy + bounce,
      item.unit,
      isSelected,
      cmdStatus.inAura,
      timeMs
    );
  }

  // 3.5) 사단 지휘 연계선 (선택된 부대 ↔ 소속 사단 직영대대★)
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
        const from = gridToWorld(hqItem.gx, hqItem.gy);
        const to = gridToWorld(selItem.gx, selItem.gy);
        const midX = (from.wx + to.wx) / 2;
        const midY = (from.wy + to.wy) / 2 - 22;

        ctx.save();
        ctx.strokeStyle = cmd.inAura
          ? 'rgba(248, 214, 114, 0.85)'
          : 'rgba(130, 182, 248, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -(timeMs * 0.025);
        ctx.beginPath();
        ctx.moveTo(from.wx, from.wy - 14);
        ctx.quadraticCurveTo(midX, midY, to.wx, to.wy - 14);
        ctx.stroke();
        ctx.setLineDash([]);

        // 중간 거리 배지
        const label = cmd.inAura
          ? `★지휘 ${cmd.distance}칸`
          : `이탈 ${cmd.distance}칸`;
        ctx.font = 'bold 8.5px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(label).width + 10;
        const bx = midX - tw / 2;
        const by = (from.wy + to.wy) / 2 - 22;
        ctx.fillStyle = 'rgba(10, 16, 26, 0.9)';
        ctx.fillRect(bx, by - 7, tw, 14);
        ctx.strokeStyle = cmd.inAura ? '#f2cc66' : '#79b2f5';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by - 7, tw, 14);
        ctx.fillStyle = cmd.inAura ? '#ffe799' : '#b8d7ff';
        ctx.textAlign = 'center';
        ctx.fillText(label, midX, by + 3);
        ctx.restore();
      }
    }
  }

  // 4) 필드 부유 팝업 (병참 폭파, 요격 피해, 마력 충전 등)
  for (const pop of p.fieldPopups) {
    const age = timeMs - pop.createdAt;
    if (age < 0 || age > 1500) continue;
    const t = age / 1500;
    const { wx, wy } = gridToWorld(pop.x, pop.y);
    ctx.save();
    ctx.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3;
    ctx.font = '900 13px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.92)';
    const py = wy - 36 - t * 28;
    ctx.strokeText(pop.text, wx, py);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, wx, py);
    ctx.restore();
  }

  ctx.restore();

  // 5) 날씨 파티클 오버레이
  drawWeatherOverlay(ctx, canvasWidth, canvasHeight, p.weather, timeMs);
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
  scale = 1
): void {
  const hw = (TILE_W / 2) * scale;
  const hh = (TILE_H / 2) * scale;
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
  fill: string,
  stroke: string,
  lineWidth: number
): void {
  drawDiamondPath(ctx, wx, wy, 0.94);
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
  timeMs: number
): void {
  const pal = TERRAIN_PALETTE[terrain];
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const depth = terrain === 'water' ? 4 : terrain === 'castle' ? 15 : terrain === 'forest' ? 11 : 9;
  const lift = terrain === 'water' ? 4 : terrain === 'castle' ? -4 : terrain === 'forest' ? -1.5 : 0;
  const cy = wy + lift;

  // 좌측 입체 측면
  ctx.beginPath();
  ctx.moveTo(wx - hw, cy);
  ctx.lineTo(wx, cy + hh);
  ctx.lineTo(wx, cy + hh + depth);
  ctx.lineTo(wx - hw, cy + depth);
  ctx.closePath();
  ctx.fillStyle = pal.sideL;
  ctx.fill();

  // 우측 입체 측면
  ctx.beginPath();
  ctx.moveTo(wx + hw, cy);
  ctx.lineTo(wx, cy + hh);
  ctx.lineTo(wx, cy + hh + depth);
  ctx.lineTo(wx + hw, cy + depth);
  ctx.closePath();
  ctx.fillStyle = pal.sideR;
  ctx.fill();

  // 상단 마름모
  const grad = ctx.createLinearGradient(wx - hw, cy - hh, wx + hw, cy + hh);
  grad.addColorStop(0, pal.top1);
  grad.addColorStop(1, pal.top2);
  drawDiamondPath(ctx, wx, cy, 1);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  const seed = (gx * 37 + gy * 17) % 10;

  if (terrain === 'plain') {
    // 미세 고원 잔디 결
    ctx.fillStyle = 'rgba(130, 172, 104, 0.22)';
    ctx.beginPath();
    ctx.ellipse(wx - 10 + seed * 1.8, cy + (seed % 3) * 2 - 2, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (terrain === 'road') {
    // 인접 도로 자동 연결 가도 렌더링
    ctx.save();
    ctx.strokeStyle = 'rgba(222, 198, 152, 0.45)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    const neighbors = [
      { nx: gx, ny: gy - 1, ex: hw * 0.5, ey: -hh * 0.5 }, // N
      { nx: gx + 1, ny: gy, ex: hw * 0.5, ey: hh * 0.5 }, // E
      { nx: gx, ny: gy + 1, ex: -hw * 0.5, ey: hh * 0.5 }, // S
      { nx: gx - 1, ny: gy, ex: -hw * 0.5, ey: -hh * 0.5 }, // W
    ];
    let connected = false;
    for (const nb of neighbors) {
      if (isRoadLike(grid[nb.ny]?.[nb.nx])) {
        connected = true;
        ctx.beginPath();
        ctx.moveTo(wx, cy);
        ctx.lineTo(wx + nb.ex, cy + nb.ey);
        ctx.stroke();
      }
    }
    if (!connected) {
      ctx.beginPath();
      ctx.arc(wx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(222, 198, 152, 0.45)';
      ctx.fill();
    }
    ctx.restore();
  } else if (terrain === 'forest') {
    const offsets = [
      { dx: -16, dy: -4, s: 0.9 },
      { dx: 14, dy: -6, s: 0.88 },
      { dx: -2, dy: 5, s: 1.04 },
    ];
    for (const t of offsets) {
      drawPineTree(ctx, wx + t.dx, cy + t.dy, t.s, timeMs, gx + gy);
    }
  } else if (terrain === 'water') {
    const wave = Math.sin(timeMs * 0.0032 + gx * 0.9 + gy * 0.7) * 5;
    ctx.strokeStyle = 'rgba(135, 208, 250, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx - 16 + wave, cy - 3);
    ctx.lineTo(wx - 3 + wave, cy - 3);
    ctx.moveTo(wx + 2 - wave, cy + 5);
    ctx.lineTo(wx + 16 - wave, cy + 5);
    ctx.stroke();
  } else if (terrain === 'bridge') {
    // 군용 철교 상판·난간 트러스
    ctx.strokeStyle = '#d1b58e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(wx - 24, cy - 11);
    ctx.lineTo(wx + 24, cy + 12);
    ctx.moveTo(wx - 24, cy + 11);
    ctx.lineTo(wx + 24, cy - 12);
    ctx.stroke();
    ctx.strokeStyle = '#3b2e22';
    ctx.lineWidth = 1.2;
    for (let k = -12; k <= 12; k += 8) {
      ctx.beginPath();
      ctx.moveTo(wx + k - 6, cy + k * 0.5 + 3);
      ctx.lineTo(wx + k + 6, cy + k * 0.5 - 3);
      ctx.stroke();
    }
  } else if (terrain === 'snow') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(wx - 10 + seed * 1.4, cy - 2, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (terrain === 'wasteland') {
    ctx.fillStyle = '#473e36';
    ctx.beginPath();
    ctx.moveTo(wx - 14, cy + 3);
    ctx.lineTo(wx - 7, cy - 7);
    ctx.lineTo(wx + 2, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c5249';
    ctx.beginPath();
    ctx.moveTo(wx + 8, cy + 5);
    ctx.lineTo(wx + 13, cy - 2);
    ctx.lineTo(wx + 18, cy + 5);
    ctx.closePath();
    ctx.fill();
  } else if (terrain === 'castle') {
    drawCastleFortress(ctx, wx, cy, timeMs);
  } else if (terrain === 'depot') {
    drawSupplyDepot(ctx, wx, cy, timeMs);
  }
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeMs: number,
  seed: number
): void {
  const sway = Math.sin(timeMs * 0.002 + seed) * 0.9;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 8.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(-1.5, -4, 3, 6);
  ctx.fillStyle = '#1c3b22';
  ctx.beginPath();
  ctx.moveTo(sway * 0.5, -20);
  ctx.lineTo(9.5, -6);
  ctx.lineTo(-9.5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2d5c34';
  ctx.beginPath();
  ctx.moveTo(sway, -26);
  ctx.lineTo(7.5, -12);
  ctx.lineTo(-7.5, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCastleFortress(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  timeMs: number
): void {
  const wave = Math.sin(timeMs * 0.006) * 2.5;
  ctx.save();
  ctx.translate(wx, wy);
  ctx.fillStyle = '#6c7482';
  ctx.strokeStyle = '#212630';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-19, -22, 38, 19);
  ctx.strokeRect(-19, -22, 38, 19);
  // 성벽 흉벽 요철
  ctx.fillStyle = '#9aa3b2';
  for (let bx = -16; bx <= 12; bx += 7) {
    ctx.fillRect(bx, -26, 4.5, 4);
  }
  ctx.fillStyle = '#8b94a3';
  ctx.fillRect(-23, -30, 10, 27);
  ctx.strokeRect(-23, -30, 10, 27);
  ctx.fillRect(13, -30, 10, 27);
  ctx.strokeRect(13, -30, 10, 27);
  // 성문 아치
  ctx.fillStyle = '#1f242e';
  ctx.beginPath();
  ctx.arc(0, -3, 6.5, Math.PI, 0);
  ctx.lineTo(6.5, -3);
  ctx.lineTo(-6.5, -3);
  ctx.fill();
  // 펄럭이는 요새 깃발
  ctx.strokeStyle = '#edd08c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, -39);
  ctx.stroke();
  ctx.fillStyle = '#e8ba4f';
  ctx.beginPath();
  ctx.moveTo(0, -39);
  ctx.quadraticCurveTo(6, -37 + wave, 13, -35);
  ctx.lineTo(0, -30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSupplyDepot(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  timeMs: number
): void {
  ctx.save();
  ctx.translate(wx, wy);
  // 보급 텐트
  ctx.fillStyle = '#e5d9bc';
  ctx.strokeStyle = '#4f3f26';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(17, -6);
  ctx.lineTo(13, 4);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-17, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(0, 4);
  ctx.stroke();
  // 모닥불 & 목표 펄스 링
  const flame = 3 + Math.sin(timeMs * 0.015) * 1.3;
  ctx.fillStyle = '#ff9d3b';
  ctx.beginPath();
  ctx.arc(-14, 1, flame, 0, Math.PI * 2);
  ctx.fill();
  const r = 17 + Math.sin(timeMs * 0.007) * 3;
  ctx.strokeStyle = '#ffd257';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -2, r, r * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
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

function getFormationOffsets(formation: Formation): Array<{ dx: number; dy: number }> {
  switch (formation) {
    case 'line':
      return [
        { dx: -17, dy: -4 },
        { dx: -8.5, dy: -2 },
        { dx: 0, dy: 0 },
        { dx: 8.5, dy: 2 },
        { dx: 17, dy: 4 },
      ];
    case 'column':
      return [
        { dx: -4.5, dy: -11 },
        { dx: 4.5, dy: -9 },
        { dx: -4.5, dy: -3 },
        { dx: 4.5, dy: -1 },
        { dx: -4.5, dy: 5 },
        { dx: 4.5, dy: 7 },
      ];
    case 'skirmish':
      return [
        { dx: -17, dy: -8 },
        { dx: 15, dy: -9 },
        { dx: -1, dy: -2 },
        { dx: -16, dy: 6 },
        { dx: 16, dy: 7 },
      ];
    case 'wedge':
      return [
        { dx: 0, dy: -11 },
        { dx: -9, dy: -4 },
        { dx: 9, dy: -4 },
        { dx: -17, dy: 4 },
        { dx: 0, dy: 3 },
        { dx: 17, dy: 4 },
      ];
    case 'square':
    default:
      return [
        { dx: -10, dy: -7 },
        { dx: 10, dy: -7 },
        { dx: 0, dy: -1 },
        { dx: -10, dy: 5 },
        { dx: 10, dy: 5 },
      ];
  }
}

function drawBattalionSprite(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  unit: Battalion,
  isSelected: boolean,
  inCommandAura: boolean,
  timeMs: number
): void {
  const factionMeta = FACTION_META[unit.faction];
  const fv = getIsoFacingVector(unit.facing);

  ctx.save();
  ctx.translate(wx, wy);

  if (isSelected) {
    const pulse = 1 + Math.sin(timeMs * 0.008) * 0.05;
    ctx.strokeStyle = '#ffe57f';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 36 * pulse, 18 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 마도병 충전 완료 마법진 오라
  if (unit.unitClass === 'mage' && unit.magicCharged) {
    const rot = timeMs * 0.004;
    ctx.save();
    ctx.strokeStyle = '#a884ff';
    ctx.fillStyle = 'rgba(130, 88, 255, 0.28)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -1, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(rot) * 22, Math.sin(rot) * 11 - 4, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f0e6ff';
    ctx.fill();
    ctx.restore();
  }

  // 전방 방향 화살표
  ctx.save();
  const ax = fv.vx * 30;
  const ay = fv.vy * 30;
  ctx.fillStyle = isSelected ? '#ffeb85' : factionMeta.accentColor;
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - fv.vx * 9 - fv.vy * 5, ay - fv.vy * 9 + fv.vx * 5);
  ctx.lineTo(ax - fv.vx * 9 + fv.vy * 5, ay - fv.vy * 9 - fv.vx * 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 진형별 3D풍 소형 병사 뭉치
  const offsets =
    unit.unitClass === 'mage'
      ? [
          { dx: -7, dy: -3 },
          { dx: 7, dy: -3 },
          { dx: 0, dy: 2 },
        ]
      : getFormationOffsets(unit.formation);

  for (const off of offsets) {
    drawMiniSoldier(
      ctx,
      off.dx,
      off.dy - 6,
      unit.unitClass,
      factionMeta.primaryColor,
      factionMeta.accentColor,
      unit.morale <= 0
    );
  }

  // 사단 직영대대(★)에는 펄럭이는 사단 군기 표시!
  if (unit.isDivisionHQ) {
    const flutter = Math.sin(timeMs * 0.007 + unit.x) * 2;
    ctx.strokeStyle = '#ecd08c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-14, -27);
    ctx.stroke();
    ctx.fillStyle = factionMeta.primaryColor;
    ctx.strokeStyle = '#ecd08c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, -27);
    ctx.quadraticCurveTo(-8, -26 + flutter, -2, -24);
    ctx.lineTo(-14, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // === 원작 고증 하단 유닛 명판 ===
  const badgeW = 58;
  const badgeH = 20;
  const bx = -badgeW / 2;
  const by = 4;

  ctx.fillStyle = 'rgba(11, 16, 25, 0.92)';
  ctx.fillRect(bx, by, badgeW, badgeH);
  ctx.strokeStyle = unit.isObjectiveTarget
    ? '#ff5e62'
    : isSelected
      ? '#ffd966'
      : factionMeta.primaryColor;
  ctx.lineWidth = unit.isObjectiveTarget || isSelected ? 1.6 : 1;
  ctx.strokeRect(bx, by, badgeW, badgeH);

  ctx.fillStyle = '#eef4ff';
  ctx.font = 'bold 7.2px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(UNIT_CLASS_SPECS[unit.unitClass].tag, 0, by + 7);

  // 원작 100% 고증 사단 지휘권 2줄 띠 (빨강+노랑 / 파랑+흰색)
  ctx.fillStyle = inCommandAura ? '#e03c3c' : '#3a7ce8';
  ctx.fillRect(bx + 2, by + 8.8, badgeW - 4, 1.7);
  ctx.fillStyle = inCommandAura ? '#f5d442' : '#edf4ff';
  ctx.fillRect(bx + 2, by + 10.7, badgeW - 4, 1.7);

  // 사기 4단계 컬러 게이지
  const moraleRatio = Math.max(0, Math.min(1, unit.morale / 100));
  ctx.fillStyle = '#1f2836';
  ctx.fillRect(bx + 2, by + 13.8, badgeW - 4, 4.4);
  ctx.fillStyle = getMoraleColor(unit.morale);
  ctx.fillRect(bx + 2, by + 13.8, (badgeW - 4) * moraleRatio, 4.4);

  // 병력 수 캡슐
  ctx.fillStyle = 'rgba(12, 18, 28, 0.9)';
  ctx.fillRect(-23, -27, 46, 11.5);
  ctx.strokeStyle = unit.isObjectiveTarget ? '#ff6b6b' : factionMeta.primaryColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(-23, -27, 46, 11.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8.2px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  const hqPrefix = unit.isDivisionHQ ? '★' : '';
  ctx.fillText(`${hqPrefix}${unit.troops}`, 0, -18.5);

  // 진형 약칭 배지
  ctx.fillStyle = 'rgba(20, 29, 43, 0.92)';
  ctx.fillRect(15, -15, 18, 10);
  ctx.fillStyle = '#e8c468';
  ctx.font = 'bold 7px "Noto Sans KR", sans-serif';
  ctx.fillText(FORMATION_MODIFIERS[unit.formation].shortName, 24, -7.5);

  // 아군 행동 가능/종료 AP 인디케이터 점
  if (unit.faction === 'quauda') {
    ctx.fillStyle = unit.ap >= 5 ? '#4bf28a' : unit.ap > 0 ? '#f0c441' : '#6c7788';
    ctx.beginPath();
    ctx.arc(-25, -21, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMiniSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  unitClass: Battalion['unitClass'],
  primaryColor: string,
  accentColor: string,
  routed: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  if (routed) ctx.globalAlpha = 0.55;

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (unitClass === 'cavalry' || unitClass === 'dragoon') {
    ctx.fillStyle = unitClass === 'dragoon' ? '#49566b' : '#7a4b2a';
    ctx.fillRect(-5, -2, 10, 5);
    if (unitClass === 'dragoon') {
      ctx.fillStyle = '#cdd9e8';
      ctx.fillRect(-4, -2, 8, 2.5);
    }
    ctx.fillStyle = primaryColor;
    ctx.fillRect(-2.5, -8, 5, 6);
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(0, -10, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (unitClass === 'mage') {
    ctx.fillStyle = '#3a2b69';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9bc75';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, -11);
    ctx.lineTo(4, 4);
    ctx.stroke();
    ctx.fillStyle = '#8ce0ff';
    ctx.beginPath();
    ctx.arc(4, -12, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2d9c2';
    ctx.beginPath();
    ctx.arc(0, -11, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = primaryColor;
    ctx.fillRect(-3, -7, 6, 9);
    if (unitClass === 'heavy_infantry') {
      ctx.fillStyle = '#c4d1e0';
      ctx.fillRect(-3.5, -6, 7, 4);
      ctx.fillStyle = accentColor;
      ctx.fillRect(2, -6, 2.6, 7);
    } else {
      ctx.strokeStyle = '#d4dae3';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2, -3);
      ctx.lineTo(6, -10);
      ctx.stroke();
    }
    ctx.fillStyle = '#f0d4bc';
    ctx.beginPath();
    ctx.arc(0, -9.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = primaryColor;
    ctx.fillRect(-2.8, -12.2, 5.6, 2);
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
  if (weather === 'clear') return;

  ctx.save();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(175, 210, 245, 0.28)';
    ctx.lineWidth = 1.2;
    const count = 52;
    for (let i = 0; i < count; i++) {
      const rx = ((i * 73 + timeMs * 0.18) % (w + 80)) - 40;
      const ry = ((i * 97 + timeMs * 0.55) % (h + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 18);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(235, 245, 255, 0.6)';
    const count = 48;
    for (let i = 0; i < count; i++) {
      const sx =
        ((i * 89 + Math.sin(timeMs * 0.001 + i) * 24 + timeMs * 0.03) % (w + 40)) -
        20;
      const sy = ((i * 61 + timeMs * 0.08) % (h + 40)) - 20;
      const r = 1.4 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'fog') {
    const shift = Math.sin(timeMs * 0.0005) * 40;
    const fogGrad = ctx.createLinearGradient(0, 0, w, h);
    fogGrad.addColorStop(0, 'rgba(180, 198, 210, 0.13)');
    fogGrad.addColorStop(0.5, 'rgba(200, 215, 224, 0.04)');
    fogGrad.addColorStop(1, 'rgba(160, 182, 198, 0.17)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(shift * 0.2, 0, w, h);
  }
  ctx.restore();
}
