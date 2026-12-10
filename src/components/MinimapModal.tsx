import React, { useEffect, useRef } from 'react';
import { FACTION_META } from '../engine/constants';
import type { Battalion, GridCoord, TerrainType } from '../engine/types';

interface MinimapModalProps {
  grid: TerrainType[][];
  units: Battalion[];
  selectedUnitId: string | null;
  onJumpToTile: (coord: GridCoord) => void;
  onClose: () => void;
}

const MINI_TERRAIN_COLOR: Record<TerrainType, string> = {
  plain: '#4c6941',
  road: '#9c8663',
  forest: '#254228',
  wasteland: '#6b5e51',
  snow: '#c9d7e6',
  water: '#1e4a73',
  bridge: '#8f7459',
  castle: '#b5bcc7',
  depot: '#f0c44d',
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

    const cw = 360;
    const ch = Math.round((cw * height) / width);
    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellW = cw / width;
    const cellH = ch / height;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        ctx.fillStyle = MINI_TERRAIN_COLOR[grid[y][x]];
        ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.strokeRect(x * cellW, y * cellH, cellW, cellH);
      }
    }

    for (const u of units) {
      if (u.troops <= 0) continue;
      const cx = (u.x + 0.5) * cellW;
      const cy = (u.y + 0.5) * cellH;
      ctx.fillStyle = FACTION_META[u.faction].primaryColor;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(cellW, cellH) * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle =
        u.id === selectedUnitId
          ? '#ffe57f'
          : u.isDivisionHQ
            ? '#ffffff'
            : '#0b111a';
      ctx.lineWidth = u.id === selectedUnitId ? 2.4 : 1.4;
      ctx.stroke();
    }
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
        style={{ maxWidth: 420 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <h2 className="sheet-title">🗺 전체 전략 지도 (탭하여 이동)</h2>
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
            gap: 14,
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
          }}
        >
          <span>🔵 쿼다군</span>
          <span>🔴 라울군</span>
          <span>🟢 코넬군</span>
          <span>🟨 병참기지</span>
        </div>
      </div>
    </div>
  );
};
