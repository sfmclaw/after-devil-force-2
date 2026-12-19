import React, { useState } from 'react';
import { getPortraitUrl } from '../data/characters';
import { findDivisionCommandStatus } from '../engine/commandAura';
import {
  FACTION_META,
  FORMATION_MODIFIERS,
  getFireApCost,
  getMoraleColor,
  UNIT_CLASS_SPECS,
} from '../engine/constants';
import type { Battalion } from '../engine/types';
import { MAP_UNIT_SPRITE_URLS } from '../renderer/assetRegistry';

interface UnitRosterModalProps {
  units: Battalion[];
  selectedUnitId: string | null;
  onFocusUnit: (unit: Battalion) => void;
  onInspectUnit: (unit: Battalion) => void;
  onClose: () => void;
}

export const UnitRosterModal: React.FC<UnitRosterModalProps> = ({
  units,
  selectedUnitId,
  onFocusUnit,
  onInspectUnit,
  onClose,
}) => {
  const [tab, setTab] = useState<'quauda' | 'enemy'>('quauda');

  const alivePlayers = units.filter((u) => u.troops > 0 && u.faction === 'quauda');
  const aliveEnemies = units.filter((u) => u.troops > 0 && u.faction !== 'quauda');
  const list = tab === 'quauda' ? alivePlayers : aliveEnemies;

  const readyCount = alivePlayers.filter((u) => u.ap >= 5).length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="전장 대대 편제표"
      onClick={onClose}
    >
      <div
        className="sheet-modal adf-panel roster-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">전장 대대 편제표</h2>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              대대를 탭하면 전장 카메라가 즉시 이동하며 선택됩니다. (행동 여유 아군 {readyCount}/{alivePlayers.length})
            </div>
          </div>
          <button
            id="btn-close-roster"
            className="icon-btn"
            style={{ padding: '4px 11px', flexShrink: 0 }}
            onClick={onClose}
          >
            닫기 ✕
          </button>
        </div>

        <div className="roster-tabs" role="tablist">
          <button
            id="btn-roster-tab-quauda"
            role="tab"
            aria-selected={tab === 'quauda'}
            className={`roster-tab ${tab === 'quauda' ? 'active quauda' : ''}`}
            onClick={() => setTab('quauda')}
          >
            아군 · 쿼다 왕국 ({alivePlayers.length})
          </button>
          <button
            id="btn-roster-tab-enemy"
            role="tab"
            aria-selected={tab === 'enemy'}
            className={`roster-tab ${tab === 'enemy' ? 'active enemy' : ''}`}
            onClick={() => setTab('enemy')}
          >
            적군 · 원정군 ({aliveEnemies.length})
          </button>
        </div>

        <div className="roster-list">
          {list.map((u) => {
            const cmd = findDivisionCommandStatus(u, units);
            const isSelected = u.id === selectedUnitId;
            const troopPct = Math.max(0, Math.min(100, (u.troops / u.maxTroops) * 100));
            const factionMeta = FACTION_META[u.faction];
            const fireAp = getFireApCost(u.unitClass, u.faction);
            const overwatchReady =
              u.unitClass !== 'mage' &&
              u.ap >= fireAp &&
              u.ammo >= 1 &&
              u.morale > 0;
            const spriteUrl = MAP_UNIT_SPRITE_URLS[`${u.faction}_${u.unitClass}`];

            return (
              <div
                key={u.id}
                className={`roster-card ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onFocusUnit(u);
                  onClose();
                }}
              >
                <div
                  className="roster-portrait"
                  style={{ borderColor: factionMeta.primaryColor }}
                >
                  <img src={getPortraitUrl(u.portraitId)} alt={u.commanderName} />
                </div>

                <div className="roster-mini-sprite" title={UNIT_CLASS_SPECS[u.unitClass].name}>
                  <img src={spriteUrl} alt={UNIT_CLASS_SPECS[u.unitClass].name} />
                </div>

                <div className="roster-info">
                  <div className="roster-name-row">
                    <span className="roster-name">
                      {u.isDivisionHQ ? '★ ' : ''}
                      {u.name}
                    </span>
                    <span className={`aura-tag ${cmd.inAura ? 'in' : 'out'}`}>
                      {cmd.inAura ? '지휘권' : '이탈'}
                    </span>
                    {overwatchReady && (
                      <span className="roster-badge overwatch">⚡요격</span>
                    )}
                    {u.magicCharged && (
                      <span className="roster-badge charged">✦ 충전</span>
                    )}
                    {u.isObjectiveTarget && (
                      <span className="roster-badge target">♛ 표적</span>
                    )}
                  </div>

                  <div className="roster-sub-row tabular">
                    <span>{UNIT_CLASS_SPECS[u.unitClass].name}</span>
                    <span>· {FORMATION_MODIFIERS[u.formation].shortName}</span>
                    <span>· ({u.x},{u.y})</span>
                    <span>
                      · 사기{' '}
                      <b style={{ color: getMoraleColor(u.morale) }}>{u.morale}</b>
                    </span>
                    <span>
                      · AP{' '}
                      <b
                        style={{
                          color: u.ap >= 5 ? '#7fe8b7' : 'var(--text-muted)',
                        }}
                      >
                        {u.ap}
                      </b>
                      /{u.maxAp}
                    </span>
                    {u.unitClass !== 'mage' && (
                      <span>
                        · 탄{' '}
                        <b style={{ color: u.ammo < 15 ? '#ff969c' : 'var(--text-primary)' }}>
                          {u.ammo}
                        </b>
                      </span>
                    )}
                    {u.unitClass === 'dragoon' && (
                      <span>· 척탄 {u.grenades}</span>
                    )}
                  </div>

                  <div className="roster-hp-track">
                    <div
                      className="roster-hp-fill"
                      style={{
                        width: `${troopPct}%`,
                        backgroundColor: factionMeta.primaryColor,
                      }}
                    />
                    <span className="roster-hp-text tabular">
                      병력 {u.troops} / {u.maxTroops}
                    </span>
                  </div>
                </div>

                <button
                  className="icon-btn roster-inspect-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectUnit(u);
                  }}
                  title="2×3 행렬 상세 보기"
                >
                  행렬
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
