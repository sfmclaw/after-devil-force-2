import React, { useEffect, useRef, useState } from 'react';
import { CHARACTERS, getPortraitUrl } from '../data/characters';
import {
  FACTION_META,
  FORMATION_MODIFIERS,
  getMoraleColor,
  TERRAIN_SPECS,
} from '../engine/constants';
import type { CombatResult, GraphicsQuality } from '../engine/types';
import { BattleCutsceneRenderer } from '../renderer/battleCutscene';

interface BattleCutsceneModalProps {
  combat: CombatResult;
  speed: 1 | 2;
  graphicsQuality?: GraphicsQuality;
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
  graphicsQuality = 'hd',
  onToggleSpeed,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const openedAtRef = useRef<number>(performance.now());
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    openedAtRef.current = performance.now();
  }, [combat]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (performance.now() - openedAtRef.current < 120) return;
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onFinish]);

  useEffect(() => {
    const renderer = new BattleCutsceneRenderer(combat);
    const totalMs = speed === 2 ? 1350 : 2550;
    let rafId = 0;
    let finishTimer = 0;
    const startTs = performance.now();

    const loop = (now: number) => {
      const p = Math.min(1, (now - startTs) / totalMs);
      setProgress(p);

      const canvas = canvasRef.current;
      if (canvas) {
        const maxDpr = graphicsQuality === 'hd' ? 3 : 1.5;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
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
        finishTimer = window.setTimeout(onFinish, speed === 2 ? 280 : 580);
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [combat, speed, graphicsQuality, onFinish]);

  const hitLerp = Math.max(0, Math.min(1, (progress - 0.38) / 0.38));
  const counterLerp = Math.max(0, Math.min(1, (progress - 0.56) / 0.32));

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

  const atkTroopPct =
    combat.attackerTroopsBefore > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (atkTroopsNow / Math.max(1000, combat.attackerTroopsBefore)) * 100
          )
        )
      : 0;
  const defTroopPct =
    combat.defenderTroopsBefore > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (defTroopsNow / Math.max(1000, combat.defenderTroopsBefore)) * 100
          )
        )
      : 0;

  const factionTextColor = (faction: CombatResult['attackerFaction']) =>
    faction === 'quauda'
      ? '#8ac2ff'
      : faction === 'cornell'
        ? '#7ce3b8'
        : '#ff949a';

  const showAttackerCutin = Boolean(combat.shoutText) && progress < 0.5;
  const attackerFadeOut = progress > 0.4;

  const showDefenderCutin =
    Boolean(combat.defenderShoutText) && progress >= 0.48 && progress < 0.95;
  const defenderFadeOut = progress > 0.85;

  const defenderReactionBadge =
    combat.defenderDestroyed
      ? '💥 대대 붕괴'
      : combat.defenderMoraleBefore > 0 && combat.defenderMoraleAfter === 0
        ? '⚠ 사기 와해'
        : combat.counterOccurred
          ? '⚔ 반격 응전'
          : combat.relativeFacing !== 'front'
            ? '⚡ 기습 피격'
            : '🛡 방어선 사수';

  const attackerCmdName =
    CHARACTERS[combat.attackerCommanderId]?.name ?? combat.attackerName;
  const defenderCmdName =
    CHARACTERS[combat.defenderCommanderId]?.name ?? combat.defenderName;

  const terrainName = TERRAIN_SPECS[combat.terrain]?.name ?? combat.terrain;
  const atkLoss = combat.attackerTroopsBefore - combat.attackerTroopsAfter;
  const defLoss = combat.defenderTroopsBefore - combat.defenderTroopsAfter;
  const activeModifiers = (combat.modifiers ?? []).slice(0, 4);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="대대 전투 연출"
    >
      <div className="cutscene-card adf-panel">
        <div className="cutscene-hud">
          {/* 공격군 (좌측) 초상화 + 실시간 병력·사기 게이지 */}
          <div className="cutscene-side-wrap left">
            <div className={`cutscene-mini-face faction-${combat.attackerFaction}`}>
              <img
                src={getPortraitUrl(combat.attackerPortraitId)}
                alt={combat.attackerName}
              />
            </div>
            <div className="cutscene-side">
              <div
                className="cutscene-unit-name"
                style={{ color: factionTextColor(combat.attackerFaction) }}
              >
                {combat.attackerName}
              </div>
              <div className="cutscene-gauges">
                <div className="cutscene-gauge-track">
                  <div
                    className="cutscene-gauge-fill"
                    style={{
                      width: `${atkTroopPct}%`,
                      background: FACTION_META[combat.attackerFaction].primaryColor,
                    }}
                  />
                </div>
                <div className="cutscene-gauge-track morale">
                  <div
                    className="cutscene-gauge-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, atkMoraleNow))}%`,
                      background: getMoraleColor(atkMoraleNow),
                    }}
                  />
                </div>
              </div>
              <div className="cutscene-stat-line tabular">
                <b>{atkTroopsNow}</b> · 사기{' '}
                <b style={{ color: getMoraleColor(atkMoraleNow) }}>{atkMoraleNow}</b> ·{' '}
                <span style={{ color: 'var(--brass-bright)' }}>
                  {FORMATION_MODIFIERS[combat.attackerFormation].shortName}
                </span>
              </div>
            </div>
          </div>

          <div className="cutscene-vs-center">
            <div className="cutscene-action-title">
              {combat.isOverwatch ? '⚡ 요격 사격' : ACTION_TITLES[combat.actionType]}
            </div>
            <div className="cutscene-facing-sub">
              {FACING_BADGES[combat.relativeFacing]} · {terrainName}
            </div>
            {activeModifiers.length > 0 && (
              <div className="cutscene-mod-strip">
                {activeModifiers.map((mod, idx) => (
                  <span
                    key={idx}
                    className={`cutscene-mod-chip tone-${mod.tone}`}
                  >
                    {mod.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 방어군 (우측) 실시간 병력·사기 게이지 + 초상화 */}
          <div className="cutscene-side-wrap right">
            <div className="cutscene-side right">
              <div
                className="cutscene-unit-name"
                style={{ color: factionTextColor(combat.defenderFaction) }}
              >
                {combat.defenderName}
              </div>
              <div className="cutscene-gauges">
                <div className="cutscene-gauge-track right">
                  <div
                    className="cutscene-gauge-fill"
                    style={{
                      width: `${defTroopPct}%`,
                      background: FACTION_META[combat.defenderFaction].primaryColor,
                    }}
                  />
                </div>
                <div className="cutscene-gauge-track morale right">
                  <div
                    className="cutscene-gauge-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, defMoraleNow))}%`,
                      background: getMoraleColor(defMoraleNow),
                    }}
                  />
                </div>
              </div>
              <div className="cutscene-stat-line tabular">
                <span style={{ color: 'var(--brass-bright)' }}>
                  {FORMATION_MODIFIERS[combat.defenderFormation].shortName}
                </span>{' '}
                · 사기{' '}
                <b style={{ color: getMoraleColor(defMoraleNow) }}>{defMoraleNow}</b> ·{' '}
                <b>{defTroopsNow}</b>
              </div>
            </div>
            <div className={`cutscene-mini-face faction-${combat.defenderFaction}`}>
              <img
                src={getPortraitUrl(combat.defenderPortraitId)}
                alt={combat.defenderName}
              />
            </div>
          </div>
        </div>

        <div className="cutscene-stage-wrap">
          <canvas ref={canvasRef} className="cutscene-canvas" />

          {/* 공격군 지휘관 돌격 컷인 대사 (전반부 좌하단) */}
          {showAttackerCutin && combat.shoutText && (
            <div
              className={`cutscene-cutin faction-${combat.attackerFaction} ${
                attackerFadeOut ? 'fade-out' : ''
              }`}
            >
              <div className="cutin-portrait">
                <img
                  src={getPortraitUrl(combat.attackerPortraitId)}
                  alt={attackerCmdName}
                />
              </div>
              <div className="cutin-body">
                <div
                  className="cutin-name"
                  style={{ color: factionTextColor(combat.attackerFaction) }}
                >
                  <span>{attackerCmdName}</span>
                  <small className="cutin-badge">
                    {combat.isOverwatch ? '요격 명령' : '공격 개시'}
                  </small>
                </div>
                <div className="cutin-shout">“{combat.shoutText}”</div>
              </div>
            </div>
          )}

          {/* 방어군 지휘관 응전·반격·피습 컷인 대사 (후반부 우하단) */}
          {showDefenderCutin && combat.defenderShoutText && (
            <div
              className={`cutscene-cutin defender-right faction-${combat.defenderFaction} ${
                defenderFadeOut ? 'fade-out' : ''
              }`}
            >
              <div className="cutin-body right">
                <div
                  className="cutin-name right"
                  style={{ color: factionTextColor(combat.defenderFaction) }}
                >
                  <small className="cutin-badge defender">{defenderReactionBadge}</small>
                  <span>{defenderCmdName}</span>
                </div>
                <div className="cutin-shout">“{combat.defenderShoutText}”</div>
              </div>
              <div className="cutin-portrait">
                <img
                  src={getPortraitUrl(combat.defenderPortraitId)}
                  alt={defenderCmdName}
                />
              </div>
            </div>
          )}
        </div>

        <div className="cutscene-footer">
          <span className="tabular" style={{ color: 'var(--text-secondary)' }}>
            방어 피해 <b style={{ color: '#ff8a8a' }}>-{defLoss}</b> (사기 -
            {combat.defenderMoraleBefore - combat.defenderMoraleAfter})
            {combat.defenderDestroyed ? ' [괴멸!]' : ''}
            {atkLoss > 0 && (
              <span>
                {' '}
                · 반격 <b style={{ color: '#ffd479' }}>-{atkLoss}</b>
              </span>
            )}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="icon-btn" onClick={onToggleSpeed}>
              {speed}× 배속
            </button>
            <button
              id="btn-skip-cutscene"
              className="icon-btn"
              title="전투 연출 건너뛰기 (Space / Esc)"
              onClick={onFinish}
            >
              스킵 ⏭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
