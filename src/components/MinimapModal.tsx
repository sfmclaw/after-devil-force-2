import React, { useEffect, useRef } from 'react';
import { getCommandAuraTiles } from '../engine/commandAura';
import { FACTION_META } from '../engine/constants';
import type { Battalion, Direction, GridCoord, TerrainType } from '../engine/types';

interface MinimapModalProps {
  grid: TerrainType[][];
  units: Battalion[];
  selectedUnitId: string | null;
  onJumpToTile: (coord: GridCoord) => void;
  onClose: () => void;
}

const MINI_TERRAIN_COLOR: Record<TerrainType, string> = {
  plain: '#4c6d41',
  road: '#a9916b',
  forest: '#244527',
  wasteland: '#6d5e50',
  snow: '#d2dfec',
  water: '#1d4f78',
  bridge: '#94785a',
  castle: '#b8c0cc',
  depot: '#d9ad4e',
};

const DIR_VEC: Record<Direction, [number, number]> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
};

export const MinimapModal: React.FC<MinimapModalProps> = ({
  grid,
  units,
  selectedUnitId,
  onJumpToTile,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 380;
    const cssH = Math.round((cssW * height) / width);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const cellW = cssW / width;
    const cellH = cssH / height;

    // 1) 고지도 지형 셀 + 질감 패턴
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = grid[y][x];
        const px = x * cellW;
        const py = y * cellH;
        ctx.fillStyle = MINI_TERRAIN_COLOR[t];
        ctx.fillRect(px, py, Math.ceil(cellW), Math.ceil(cellH));

        if (t === 'forest') {
          ctx.fillStyle = 'rgba(12, 26, 14, 0.45)';
          ctx.beginPath();
          ctx.arc(px + cellW * 0.35, py + cellH * 0.42, cellW * 0.2, 0, Math.PI * 2);
          ctx.arc(px + cellW * 0.66, py + cellH * 0.6, cellW * 0.18, 0, Math.PI * 2);
          ctx.fill();
        } else if (t === 'water') {
          ctx.strokeStyle = 'rgba(150, 212, 255, 0.32)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + 3, py + cellH * 0.5);
          ctx.lineTo(px + cellW - 3, py + cellH * 0.5);
          ctx.stroke();
        } else if (t === 'bridge') {
          ctx.strokeStyle = '#383028';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(px + 1, py + 2, cellW - 2, cellH - 4);
        } else if (t === 'castle') {
          // 성채 요새 심볼
          ctx.fillStyle = '#363f4d';
          ctx.fillRect(px + cellW * 0.2, py + cellH * 0.2, cellW * 0.6, cellH * 0.6);
          ctx.strokeStyle = '#f5d98a';
          ctx.lineWidth = 1.3;
          ctx.strokeRect(px + cellW * 0.2, py + cellH * 0.2, cellW * 0.6, cellH * 0.6);
        } else if (t === 'depot') {
          // 병참기지 황금 마름모 심볼
          ctx.fillStyle = '#ffe27a';
          ctx.beginPath();
          ctx.moveTo(px + cellW / 2, py + 3);
          ctx.lineTo(px + cellW - 3, py + cellH / 2);
          ctx.lineTo(px + cellW / 2, py + cellH - 3);
          ctx.lineTo(px + 3, py + cellH / 2);
          ctx.closePath();
          ctx.fill();
        }

        ctx.strokeStyle = 'rgba(8, 12, 18, 0.2)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(px, py, cellW, cellH);
      }
    }

    // 2) 선택 부대의 사단 지휘권 3칸 마름모 범위 표시
    const selUnit = units.find((u) => u.id === selectedUnitId && u.troops > 0);
    if (selUnit) {
      const auraTiles = getCommandAuraTiles(selUnit, units, width, height);
      ctx.fillStyle = 'rgba(246, 212, 108, 0.24)';
      ctx.strokeStyle = 'rgba(255, 224, 122, 0.65)';
      ctx.lineWidth = 1;
      for (const c of auraTiles) {
        ctx.fillRect(c.x * cellW + 1, c.y * cellH + 1, cellW - 2, cellH - 2);
        ctx.strokeRect(c.x * cellW + 1, c.y * cellH + 1, cellW - 2, cellH - 2);
      }
    }

    // 3) 전장 대대 아이콘 + 전방 방향 삼각 포인터 + HQ 별표
    for (const u of units) {
      if (u.troops <= 0) continue;
      const cx = (u.x + 0.5) * cellW;
      const cy = (u.y + 0.5) * cellH;
      const rad = Math.min(cellW, cellH) * 0.36;

      // 전방 방향 포인터
      const [dx, dy] = DIR_VEC[u.facing];
      ctx.fillStyle = '#ffe89a';
      ctx.beginPath();
      ctx.arc(cx + dx * (rad + 2), cy + dy * (rad + 2), 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = FACTION_META[u.faction].primaryColor;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle =
        u.id === selectedUnitId
          ? '#ffe57f'
          : u.isObjectiveTarget
            ? '#ff6b6b'
            : u.isDivisionHQ
              ? '#ffffff'
              : '#0b111a';
      ctx.lineWidth = u.id === selectedUnitId || u.isObjectiveTarget ? 2.4 : 1.4;
      ctx.stroke();

      if (u.isDivisionHQ) {
        ctx.fillStyle = '#fff3b8';
        ctx.font = `bold ${Math.max(8, Math.round(rad * 1.15))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', cx, cy + 0.5);
      }
    }

    // 외곽 고지도 황동 이너 보더
    ctx.strokeStyle = 'rgba(236, 208, 140, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, cssW - 2, cssH - 2);
    ctx.restore();
  }, [grid, units, selectedUnitId, width, height]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - rect.left) / rect.width) * width);
    const gy = Math.floor(((e.clientY - rect.top) / rect.height) * height);
    if (gx >= 0 && gx < width && gy >= 0 && gy < height) {
      onJumpToTile({ x: gx, y: gy });
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="전체 전략 지도"
      onClick={onClose}
    >
      <div
        className="sheet-modal adf-panel"
        style={{ maxWidth: 440 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">🗺 전술 미니맵 (탭하여 시점 이동)</h2>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              노란 영역 = 선택 사단 지휘권 3칸 · ★ = 사단 직영대대
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="minimap-canvas"
          onClick={handleClick}
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: '0.74rem',
            color: 'var(--text-secondary)',
          }}
        >
          <span>🔵 쿼다군</span>
          <span>🔴 라울군</span>
          <span>🟢 코넬군</span>
          <span>🏰 성채</span>
          <span>🟨 병참기지</span>
        </div>
      </div>
    </div>
  );
};
