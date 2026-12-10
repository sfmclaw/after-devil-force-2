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
  Formation,
  GridCoord,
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
  reachableTiles: Map<string, MoveNode>;
  attackableTiles: GridCoord[];
  magicRangeTiles: GridCoord[];
  commandAuraTiles: GridCoord[];
  pendingTarget: GridCoord | null;
  pendingPath: GridCoord[];
  objectiveCastle?: GridCoord;
  protectCastle?: GridCoord;
  timeMs: number;
}

/** 격자 (gx, gy) 중심을 월드 픽셀 좌표로 변환 */
export function gridToWorld(gx: number, gy: number): { wx: number; wy: number } {
  return {
    wx: (gx - gy) * (TILE_W / 2),
    wy: (gx + gy) * (TILE_H / 2),
  };
}

/** 스크린(캔버스 CSS) 좌표를 격자 좌표로 역변환 */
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

/** 특정 격자 좌표를 화면 중앙에 맞추는 카메라 오프셋 계산 */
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
    top1: '#537247',
    top2: '#44603a',
    sideL: '#2f4328',
    sideR: '#23321e',
    stroke: '#364d2d',
  },
  road: {
    top1: '#9c8663',
    top2: '#85704f',
    sideL: '#5c4c34',
    sideR: '#473a27',
    stroke: '#69583c',
  },
  forest: {
    top1: '#355436',
    top2: '#27422a',
    sideL: '#1b301d',
    sideR: '#132215',
    stroke: '#213a23',
  },
  wasteland: {
    top1: '#75685a',
    top2: '#615447',
    sideL: '#443a31',
    sideR: '#332b24',
    stroke: '#52473c',
  },
  snow: {
    top1: '#cfdbe8',
    top2: '#b3c4d6',
    sideL: '#7a8ea6',
    sideR: '#61748c',
    stroke: '#94a9bf',
  },
  water: {
    top1: '#23527c',
    top2: '#1a3f63',
    sideL: '#112c47',
    sideR: '#0c2036',
    stroke: '#2d689c',
  },
  bridge: {
    top1: '#7c6550',
    top2: '#68523f',
    sideL: '#47382b',
    sideR: '#362a20',
    stroke: '#967c63',
  },
  castle: {
    top1: '#868d99',
    top2: '#6b727e',
    sideL: '#4c525c',
    sideR: '#393e47',
    stroke: '#adb5c2',
  },
  depot: {
    top1: '#b99f6d',
    top2: '#9a8152',
    sideL: '#635133',
    sideR: '#4d3e26',
    stroke: '#d6b66f',
  },
};

/** 메인 아이소메트릭 쿼터뷰 전장 렌더링 */
export function renderIsometricBattlefield(p: MapRenderParams): void {
  const { ctx, canvasWidth, canvasHeight, camera, grid, units, timeMs } = p;
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  // 배경 (90년대 전술 맵 특유의 짙은 군청·슬레이트 배경)
  const bgGrad = ctx.createRadialGradient(
    canvasWidth * 0.5,
    canvasHeight * 0.45,
    40,
    canvasWidth * 0.5,
    canvasHeight * 0.5,
    Math.max(canvasWidth, canvasHeight) * 0.8
  );
  bgGrad.addColorStop(0, '#182434');
  bgGrad.addColorStop(1, '#0a1019');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  if (width === 0 || height === 0) return;

  const auraSet = new Set(p.commandAuraTiles.map((c) => `${c.x},${c.y}`));
  const atkSet = new Set(p.attackableTiles.map((c) => `${c.x},${c.y}`));
  const magicSet = new Set(p.magicRangeTiles.map((c) => `${c.x},${c.y}`));
  const unitByCoord = new Map<string, Battalion>();
  for (const u of units) {
    if (u.troops > 0) {
      unitByCoord.set(`${u.x},${u.y}`, u);
    }
  }

  ctx.save();
  ctx.translate(canvasWidth / 2 + camera.offsetX, canvasHeight / 2 + camera.offsetY);
  ctx.scale(camera.zoom, camera.zoom);

  // 1) 아이소메트릭 깊이순(y+x 오름차순)으로 타일 + 지형 오브젝트 렌더링
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const terrain = grid[y][x];
      const { wx, wy } = gridToWorld(x, y);
      const key = `${x},${y}`;

      drawTerrainTile(ctx, wx, wy, terrain, x, y, timeMs);

      // 사단 지휘권 마름모 하이라이트 (은은한 금빛 테두리)
      if (auraSet.has(key)) {
        drawTileOverlay(ctx, wx, wy, 'rgba(232, 193, 102, 0.14)', 'rgba(242, 206, 114, 0.65)', 1.5);
      }

      // 마도병 6칸 마름모 사거리 (원작 고증: 푸른색 사각형 테두리)
      if (magicSet.has(key)) {
        drawTileOverlay(ctx, wx, wy, 'rgba(65, 138, 245, 0.22)', '#59b2ff', 2.2);
      }

      // 이동 가능 타일 하이라이트
      const moveNode = p.reachableTiles.get(key);
      if (moveNode) {
        drawTileOverlay(ctx, wx, wy, 'rgba(46, 184, 178, 0.28)', '#5be8df', 1.8);
      }

      // 공격 가능 타일 하이라이트
      if (atkSet.has(key)) {
        const pulse = 0.28 + 0.12 * Math.sin(timeMs * 0.008);
        drawTileOverlay(ctx, wx, wy, `rgba(229, 64, 68, ${pulse})`, '#ff6b6b', 2.2);
      }

      // 목표 성채/방어 거점 강조 펄스
      if (
        (p.objectiveCastle && p.objectiveCastle.x === x && p.objectiveCastle.y === y) ||
        (p.protectCastle && p.protectCastle.x === x && p.protectCastle.y === y)
      ) {
        const pulse = 0.5 + 0.45 * Math.sin(timeMs * 0.005);
        drawTileOverlay(
          ctx,
          wx,
          wy,
          'rgba(245, 204, 92, 0.14)',
          `rgba(255, 217, 102, ${pulse})`,
          2.6
        );
      }

      // 2단계 탭 확정 대기 타깃 마커
      if (p.pendingTarget && p.pendingTarget.x === x && p.pendingTarget.y === y) {
        drawTileOverlay(ctx, wx, wy, 'rgba(255, 232, 130, 0.34)', '#fff29c', 3);
      }
    }
  }

  // 2) 이동 예상 경로 선 렌더링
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
    ctx.restore();
  }

  // 3) 깊이순으로 대대 유닛 렌더링 (지형 위에 입체적으로 서 있도록)
  const sortedUnits = units
    .filter((u) => u.troops > 0)
    .sort((a, b) => a.x + a.y - (b.x + b.y) || a.y - b.y);

  for (const unit of sortedUnits) {
    const { wx, wy } = gridToWorld(unit.x, unit.y);
    const isSelected = unit.id === p.selectedUnitId;
    const cmdStatus = findDivisionCommandStatus(unit, units);
    drawBattalionSprite(ctx, wx, wy, unit, isSelected, cmdStatus.inAura, timeMs);
  }

  ctx.restore();

  // 4) 날씨 파티클 오버레이 (비/눈/안개)
  drawWeatherOverlay(ctx, canvasWidth, canvasHeight, p.weather, timeMs);

  void unitByCoord;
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
  gx: number,
  gy: number,
  timeMs: number
): void {
  const pal = TERRAIN_PALETTE[terrain];
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const depth = terrain === 'water' ? 4 : terrain === 'castle' ? 14 : 9;
  const lift = terrain === 'water' ? 4 : terrain === 'castle' ? -4 : 0;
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

  // 상단 마름모 타일
  const grad = ctx.createLinearGradient(wx - hw, cy - hh, wx + hw, cy + hh);
  grad.addColorStop(0, pal.top1);
  grad.addColorStop(1, pal.top2);
  drawDiamondPath(ctx, wx, cy, 1);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 지형별 디테일 프롭
  const seed = (gx * 37 + gy * 17) % 10;
  if (terrain === 'forest') {
    const offsets = [
      { dx: -14, dy: -4, s: 0.9 },
      { dx: 12, dy: -6, s: 0.85 },
      { dx: 0, dy: 4, s: 1.0 },
    ];
    for (const t of offsets) {
      drawPineTree(ctx, wx + t.dx, cy + t.dy, t.s);
    }
  } else if (terrain === 'road') {
    ctx.fillStyle = 'rgba(230, 212, 175, 0.22)';
    ctx.beginPath();
    ctx.ellipse(wx + (seed - 5) * 1.4, cy, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (terrain === 'water') {
    const wave = Math.sin(timeMs * 0.003 + gx + gy) * 4;
    ctx.strokeStyle = 'rgba(130, 200, 245, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(wx - 14 + wave, cy - 2);
    ctx.lineTo(wx - 2 + wave, cy - 2);
    ctx.moveTo(wx + 2 - wave, cy + 5);
    ctx.lineTo(wx + 15 - wave, cy + 5);
    ctx.stroke();
  } else if (terrain === 'bridge') {
    ctx.strokeStyle = '#c4a682';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 22, cy - 10);
    ctx.lineTo(wx + 22, cy + 12);
    ctx.moveTo(wx - 22, cy + 10);
    ctx.lineTo(wx + 22, cy - 12);
    ctx.stroke();
  } else if (terrain === 'snow') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(wx - 10 + seed, cy - 2, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (terrain === 'wasteland') {
    ctx.fillStyle = '#473e36';
    ctx.beginPath();
    ctx.moveTo(wx - 12, cy + 2);
    ctx.lineTo(wx - 6, cy - 6);
    ctx.lineTo(wx + 2, cy + 3);
    ctx.closePath();
    ctx.fill();
  } else if (terrain === 'castle') {
    drawCastleFortress(ctx, wx, cy);
  } else if (terrain === 'depot') {
    drawSupplyDepot(ctx, wx, cy, timeMs);
  }
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // 줄기
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(-1.5, -4, 3, 6);
  // 2단 침엽수 잎
  ctx.fillStyle = '#1f3e24';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(9, -6);
  ctx.lineTo(-9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2d5932';
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(7, -12);
  ctx.lineTo(-7, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCastleFortress(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number
): void {
  ctx.save();
  ctx.translate(wx, wy);
  // 성벽 본체
  ctx.fillStyle = '#6d7582';
  ctx.strokeStyle = '#242933';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-18, -22, 36, 18);
  ctx.strokeRect(-18, -22, 36, 18);
  // 좌우 망루
  ctx.fillStyle = '#8b94a3';
  ctx.fillRect(-22, -28, 10, 24);
  ctx.strokeRect(-22, -28, 10, 24);
  ctx.fillRect(12, -28, 10, 24);
  ctx.strokeRect(12, -28, 10, 24);
  // 성문 아치
  ctx.fillStyle = '#232833';
  ctx.beginPath();
  ctx.arc(0, -4, 6, Math.PI, 0);
  ctx.lineTo(6, -4);
  ctx.lineTo(-6, -4);
  ctx.fill();
  // 성채 깃발
  ctx.strokeStyle = '#e8c468';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, -37);
  ctx.stroke();
  ctx.fillStyle = '#e5b84b';
  ctx.beginPath();
  ctx.moveTo(0, -37);
  ctx.lineTo(11, -33);
  ctx.lineTo(0, -29);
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
  ctx.fillStyle = '#dfd3b4';
  ctx.strokeStyle = '#4f3f26';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(16, -6);
  ctx.lineTo(12, 4);
  ctx.lineTo(-12, 4);
  ctx.lineTo(-16, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 천막 중앙선
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, 4);
  ctx.stroke();
  // 목표 펄스 링
  const r = 16 + Math.sin(timeMs * 0.007) * 3;
  ctx.strokeStyle = '#ffcf54';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -2, r, r * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** 방향에 따른 아이소메트릭 전방 단위 벡터 (화면 기준) */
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

/** 진형별 대대 미니 병사 배치 오프셋 */
function getFormationOffsets(formation: Formation): Array<{ dx: number; dy: number }> {
  switch (formation) {
    case 'line':
      return [
        { dx: -16, dy: -4 },
        { dx: -8, dy: -2 },
        { dx: 0, dy: 0 },
        { dx: 8, dy: 2 },
        { dx: 16, dy: 4 },
      ];
    case 'column':
      return [
        { dx: -4, dy: -11 },
        { dx: 4, dy: -9 },
        { dx: -4, dy: -3 },
        { dx: 4, dy: -1 },
        { dx: -4, dy: 5 },
        { dx: 4, dy: 7 },
      ];
    case 'skirmish':
      return [
        { dx: -16, dy: -8 },
        { dx: 14, dy: -9 },
        { dx: -2, dy: -2 },
        { dx: -15, dy: 6 },
        { dx: 15, dy: 7 },
      ];
    case 'wedge':
      return [
        { dx: 0, dy: -11 },
        { dx: -9, dy: -4 },
        { dx: 9, dy: -4 },
        { dx: -16, dy: 4 },
        { dx: 0, dy: 3 },
        { dx: 16, dy: 4 },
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

/**
 * 원작 그대로의 대대 유닛 마커 렌더링
 * - 진형에 따라 정렬된 3D풍 소형 병사 편대
 * - 전방 방향 화살표
 * - 병종명 태그 (INFANTRY / HEAVY INF / CAVALRY / DRAGOON / MAGE)
 * - 사단 지휘권 2줄 띠: 영향권 내 = 빨강+노랑, 영향권 외 = 파랑+흰색 (원작 100% 고증!)
 * - 병력 숫자 & 사기 4단계 컬러 게이지
 */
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

  // 선택 링
  if (isSelected) {
    const pulse = 1 + Math.sin(timeMs * 0.008) * 0.05;
    ctx.strokeStyle = '#ffe57f';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 34 * pulse, 17 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 마도병 충전 완료 마법진 오라
  if (unit.unitClass === 'mage' && unit.magicCharged) {
    const rot = timeMs * 0.003;
    ctx.save();
    ctx.strokeStyle = '#9e7bff';
    ctx.fillStyle = 'rgba(130, 88, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -1, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(rot) * 20, Math.sin(rot) * 10 - 4, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#e8d9ff';
    ctx.fill();
    ctx.restore();
  }

  // 방향 화살표 (바라보는 정면 표시)
  ctx.save();
  const ax = fv.vx * 28;
  const ay = fv.vy * 28;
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

  // 진형별 3D풍 소형 병사 뭉치 렌더링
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

  // === 원작 고증 하단 유닛 정보 바 (병종명 + 지휘권 2줄 띠 + 병력/사기) ===
  const badgeW = 58;
  const badgeH = 20;
  const bx = -badgeW / 2;
  const by = 4;

  // 명판 배경
  ctx.fillStyle = 'rgba(11, 16, 25, 0.9)';
  ctx.fillRect(bx, by, badgeW, badgeH);
  ctx.strokeStyle = unit.isObjectiveTarget
    ? '#ff5e62'
    : isSelected
      ? '#ffd966'
      : factionMeta.primaryColor;
  ctx.lineWidth = unit.isObjectiveTarget || isSelected ? 1.6 : 1;
  ctx.strokeRect(bx, by, badgeW, badgeH);

  // 병종명 텍스트 (예: INFANTRY)
  ctx.fillStyle = '#eef4ff';
  ctx.font = 'bold 7.2px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(UNIT_CLASS_SPECS[unit.unitClass].tag, 0, by + 7);

  // 원작 100% 고증: 병종명 바로 아래 사단 지휘권 2줄 띠
  // 영향권 내 = 빨강 + 노랑 / 영향권 외 = 파랑 + 흰색
  ctx.fillStyle = inCommandAura ? '#e03c3c' : '#3a7ce8';
  ctx.fillRect(bx + 2, by + 8.8, badgeW - 4, 1.7);
  ctx.fillStyle = inCommandAura ? '#f5d442' : '#edf4ff';
  ctx.fillRect(bx + 2, by + 10.7, badgeW - 4, 1.7);

  // 사기 4단계 컬러 게이지 + 병력 숫자
  const moraleRatio = Math.max(0, Math.min(1, unit.morale / 100));
  ctx.fillStyle = '#1f2836';
  ctx.fillRect(bx + 2, by + 13.8, badgeW - 4, 4.4);
  ctx.fillStyle = getMoraleColor(unit.morale);
  ctx.fillRect(bx + 2, by + 13.8, (badgeW - 4) * moraleRatio, 4.4);

  // 병력 수 (좌측 상단 소형 캡슐)
  ctx.fillStyle = 'rgba(12, 18, 28, 0.88)';
  ctx.fillRect(-23, -27, 46, 11.5);
  ctx.strokeStyle = factionMeta.primaryColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(-23, -27, 46, 11.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8.2px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  const hqPrefix = unit.isDivisionHQ ? '★' : '';
  ctx.fillText(`${hqPrefix}${unit.troops}`, 0, -18.5);

  // 진형 약칭 배지 (우측 상단)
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
  if (routed) ctx.globalAlpha = 0.6;

  // 바닥 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (unitClass === 'cavalry' || unitClass === 'dragoon') {
    // 군마 몸통
    ctx.fillStyle = unitClass === 'dragoon' ? '#4a5568' : '#7a4b2a';
    ctx.fillRect(-5, -2, 10, 5);
    // 용기병 장갑판
    if (unitClass === 'dragoon') {
      ctx.fillStyle = '#c8d4e3';
      ctx.fillRect(-4, -2, 8, 2.5);
    }
    // 기수 상체
    ctx.fillStyle = primaryColor;
    ctx.fillRect(-2.5, -8, 5, 6);
    // 투구/머리
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(0, -10, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (unitClass === 'mage') {
    // 마도사 로브
    ctx.fillStyle = '#3a2b69';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    // 지팡이 & 마력구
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
    // 머리
    ctx.fillStyle = '#f2d9c2';
    ctx.beginPath();
    ctx.arc(0, -11, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 보병 / 중보병
    ctx.fillStyle = primaryColor;
    ctx.fillRect(-3, -7, 6, 9);
    if (unitClass === 'heavy_infantry') {
      // 중보병 철갑 흉갑 & 방패
      ctx.fillStyle = '#b9c6d6';
      ctx.fillRect(-3.5, -6, 7, 4);
      ctx.fillStyle = accentColor;
      ctx.fillRect(2, -6, 2.6, 7);
    } else {
      // 머스킷 소총
      ctx.strokeStyle = '#d4dae3';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2, -3);
      ctx.lineTo(6, -10);
      ctx.stroke();
    }
    // 머리/군모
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
    const count = 48;
    for (let i = 0; i < count; i++) {
      const rx = ((i * 73 + timeMs * 0.18) % (w + 80)) - 40;
      const ry = ((i * 97 + timeMs * 0.55) % (h + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 18);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(235, 245, 255, 0.58)';
    const count = 44;
    for (let i = 0; i < count; i++) {
      const sx = ((i * 89 + Math.sin(timeMs * 0.001 + i) * 24 + timeMs * 0.03) % (w + 40)) - 20;
      const sy = ((i * 61 + timeMs * 0.08) % (h + 40)) - 20;
      const r = 1.4 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'fog') {
    const shift = Math.sin(timeMs * 0.0005) * 40;
    const fogGrad = ctx.createLinearGradient(0, 0, w, h);
    fogGrad.addColorStop(0, 'rgba(180, 198, 210, 0.12)');
    fogGrad.addColorStop(0.5, 'rgba(200, 215, 224, 0.04)');
    fogGrad.addColorStop(1, 'rgba(160, 182, 198, 0.16)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(shift * 0.2, 0, w, h);
  }
  ctx.restore();
}
