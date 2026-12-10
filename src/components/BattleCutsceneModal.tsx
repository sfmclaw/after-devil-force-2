import React, { useEffect, useRef, useState } from 'react';
import {
  FORMATION_MODIFIERS,
  getMoraleColor,
} from '../engine/constants';
import type { CombatResult } from '../engine/types';
import { BattleCutsceneRenderer } from '../renderer/battleCutscene';

interface BattleCutsceneModalProps {
  combat: CombatResult;
  speed: 1 | 2;
  onToggleSpeed: () => void;
  onFinish: () => void;
}

const ACTION_TITLES: Record<CombatResult['actionType'], string> = {
  melee: '백병 돌격전',
  fire: '전열 사격전',
  volley: '집중 일제사격',
  grenade: '용기병 척탄 돌격',
  magic: '마도 포격',
};

const FACING_BADGES: Record<CombatResult['relativeFacing'], string> = {
  front: '정면 교전',
  side: '측면 기습!',
  rear: '후방 강타!!',
};

export const BattleCutsceneModal: React.FC<BattleCutsceneModalProps> = ({
  combat,
  speed,
  onToggleSpeed,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const renderer = new BattleCutsceneRenderer(combat);
    const totalMs = speed === 2 ? 1150 : 2200;
    let rafId = 0;
    const startTs = performance.now();

    const loop = (now: number) => {
      const p = Math.min(1, (now - startTs) / totalMs);
      setProgress(p);

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(320, Math.round(rect.width * dpr));
        const targetH = Math.max(180, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderer.render(ctx, rect.width, rect.height, p);
          ctx.restore();
        }
      }

      if (p < 1) {
        rafId = window.requestAnimationFrame(loop);
      } else {
        window.setTimeout(onFinish, speed === 2 ? 260 : 520);
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [combat, speed, onFinish]);

  const hitLerp = Math.max(0, Math.min(1, (progress - 0.42) / 0.38));
  const counterLerp = Math.max(0, Math.min(1, (progress - 0.6) / 0.3));

  const atkTroopsNow = Math.round(
    combat.attackerTroopsBefore -
      (combat.attackerTroopsBefore - combat.attackerTroopsAfter) * counterLerp
  );
  const defTroopsNow = Math.round(
    combat.defenderTroopsBefore -
      (combat.defenderTroopsBefore - combat.defenderTroopsAfter) * hitLerp
  );
  const atkMoraleNow = Math.round(
    combat.attackerMoraleBefore -
      (combat.attackerMoraleBefore - combat.attackerMoraleAfter) * counterLerp
  );
  const defMoraleNow = Math.round(
    combat.defenderMoraleBefore -
      (combat.defenderMoraleBefore - combat.defenderMoraleAfter) * hitLerp
  );

  const factionTextColor = (faction: CombatResult['attackerFaction']) =>
    faction === 'quauda'
      ? '#8ac2ff'
      : faction === 'cornell'
        ? '#7ce3b8'
        : '#ff949a';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="대대 전투 연출"
    >
      <div className="cutscene-card adf-panel">
        <div className="cutscene-hud">
          <div className="cutscene-side">
            <div
              style={{
                fontWeight: 700,
                fontSize: '0.82rem',
                color: factionTextColor(combat.attackerFaction),
              }}
            >
              {combat.attackerName}
            </div>
            <div style={{ fontSize: '0.73rem' }} className="tabular">
              병력 <b>{atkTroopsNow}</b> · 사기{' '}
              <b style={{ color: getMoraleColor(atkMoraleNow) }}>{atkMoraleNow}</b> ·{' '}
              {FORMATION_MODIFIERS[combat.attackerFormation].shortName}
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 900,
                color: 'var(--brass-bright)',
              }}
            >
              {combat.isOverwatch ? '⚡ 요격 사격' : ACTION_TITLES[combat.actionType]}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#ff9c9c' }}>
              {FACING_BADGES[combat.relativeFacing]}
            </div>
          </div>

          <div className="cutscene-side right">
            <div
              style={{
                fontWeight: 700,
                fontSize: '0.82rem',
                color: factionTextColor(combat.defenderFaction),
              }}
            >
              {combat.defenderName}
            </div>
            <div style={{ fontSize: '0.73rem' }} className="tabular">
              {FORMATION_MODIFIERS[combat.defenderFormation].shortName} · 사기{' '}
              <b style={{ color: getMoraleColor(defMoraleNow) }}>{defMoraleNow}</b> ·
              병력 <b>{defTroopsNow}</b>
            </div>
          </div>
        </div>

        <canvas ref={canvasRef} className="cutscene-canvas" />

        <div className="cutscene-footer">
          <span className="tabular" style={{ color: 'var(--text-secondary)' }}>
            적 피해: 병력 -{combat.defenderTroopsBefore - combat.defenderTroopsAfter},
            사기 -{combat.defenderMoraleBefore - combat.defenderMoraleAfter}
            {combat.defenderDestroyed ? ' [괴멸!]' : ''}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="icon-btn" onClick={onToggleSpeed}>
              {speed}× 배속
            </button>
            <button id="btn-skip-cutscene" className="icon-btn" onClick={onFinish}>
              스킵 ⏭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
