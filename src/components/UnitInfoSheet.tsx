import React from 'react';
import { getPortraitUrl } from '../data/characters';
import { calculateEffectiveStats } from '../engine/commandAura';
import {
  DIRECTION_LABELS,
  FACTION_META,
  FORMATION_MODIFIERS,
  getMoraleColor,
  getMoraleLabel,
  TERRAIN_SPECS,
  UNIT_CLASS_SPECS,
} from '../engine/constants';
import type { Battalion, Formation, StatMatrix2x3, TerrainType } from '../engine/types';
import { BATTLE_UNIT_SPRITE_URLS } from '../renderer/assetRegistry';

interface UnitInfoSheetProps {
  unit: Battalion;
  allUnits: Battalion[];
  grid: TerrainType[][];
  onClose: () => void;
}

const FORMATION_DOTS: Record<Formation, Array<[number, number]>> = {
  square: [
    [16, 14], [32, 14], [48, 14],
    [16, 26], [32, 26], [48, 26],
    [16, 38], [32, 38], [48, 38],
  ],
  line: [
    [8, 18], [20, 18], [32, 18], [44, 18], [56, 18],
    [14, 32], [26, 32], [38, 32], [50, 32],
  ],
  column: [
    [24, 10], [40, 10],
    [24, 20], [40, 20],
    [24, 30], [40, 30],
    [24, 40], [40, 40],
  ],
  skirmish: [
    [10, 14], [32, 10], [54, 15],
    [20, 26], [44, 25],
    [12, 39], [34, 38], [52, 40],
  ],
  wedge: [
    [32, 10],
    [24, 20], [40, 20],
    [16, 30], [32, 30], [48, 30],
    [10, 40], [25, 40], [39, 40], [54, 40],
  ],
};

const MatrixCard: React.FC<{
  title: string;
  subtitle?: string;
  colorClass: string;
  matrix: StatMatrix2x3;
}> = ({ title, subtitle, colorClass, matrix }) => (
  <div className={`matrix-card ${colorClass}`}>
    <div className="matrix-card-title">
      <span>{title}</span>
      {subtitle && (
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
          {subtitle}
        </span>
      )}
    </div>
    <table className="matrix-table">
      <thead>
        <tr>
          <th>구분</th>
          <th>백병</th>
          <th>사격</th>
          <th>마법</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">공격</th>
          <td>{matrix.meleeAtk.toFixed(2)}</td>
          <td>{matrix.fireAtk.toFixed(2)}</td>
          <td>{matrix.magicAtk.toFixed(2)}</td>
        </tr>
        <tr>
          <th scope="row">방어</th>
          <td>{matrix.meleeDef.toFixed(2)}</td>
          <td>{matrix.fireDef.toFixed(2)}</td>
          <td>{matrix.magicDef.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
  </div>
);

export const UnitInfoSheet: React.FC<UnitInfoSheetProps> = ({
  unit,
  allUnits,
  grid,
  onClose,
}) => {
  const eff = calculateEffectiveStats(unit, allUnits, grid);
  const terrain = grid[unit.y]?.[unit.x] ?? 'plain';
  const terrainSpec = TERRAIN_SPECS[terrain];
  const formMod = FORMATION_MODIFIERS[unit.formation];
  const classSpec = UNIT_CLASS_SPECS[unit.unitClass];
  const factionMeta = FACTION_META[unit.faction];
  const spriteUrl = BATTLE_UNIT_SPRITE_URLS[`${unit.faction}_${unit.unitClass}`];
  const dots = FORMATION_DOTS[unit.formation];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="부대 상세 정보"
      onClick={onClose}
    >
      <div
        className="sheet-modal adf-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="unit-mini-portrait" style={{ width: 58, height: 58 }}>
              <img src={getPortraitUrl(unit.portraitId)} alt={unit.commanderName} />
            </div>
            <div>
              <h2 className="sheet-title">
                {unit.isDivisionHQ ? '★ ' : ''}
                {unit.name}
              </h2>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                {factionMeta.name} · {unit.divisionName} · {unit.commanderName}
              </div>
              <div style={{ fontSize: '0.74rem', marginTop: 2 }}>
                <span
                  className={`aura-tag ${eff.inCommandAura ? 'in' : 'out'}`}
                >
                  {eff.inCommandAura
                    ? unit.isDivisionHQ
                      ? '사단 직영대대 (지휘권 중심)'
                      : unit.hasIndependentAura
                        ? '독립 전문 지휘 부대 (항시 적용)'
                        : `사단 지휘권 내 (거리 ${eff.commandDistance}칸 · 빨강/노랑 띠)`
                    : '사단 지휘권 이탈 (사단 계수 1.0 고정 · 파랑/흰색 띠)'}
                </span>
              </div>
            </div>
          </div>
          <button
            id="btn-close-unit-info"
            className="icon-btn"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {/* 3D 병사 미니어처 프리뷰 + 진형 대형 도식 + 기본 파라미터 */}
        <div className="unit-showcase-strip">
          <div className={`unit-sprite-pedestal faction-${unit.faction}`}>
            <img src={spriteUrl} alt={`${factionMeta.name} ${classSpec.name}`} />
            <span>{classSpec.name}</span>
          </div>
          <div className="unit-formation-diagram">
            <svg viewBox="0 0 64 48" aria-label={`${formMod.name} 대형`}>
              <polygon
                points="32,2 37,7 27,7"
                fill="#ecd08c"
              />
              {dots.map(([dx, dy], idx) => (
                <circle
                  key={idx}
                  cx={dx}
                  cy={dy}
                  r="3.2"
                  fill={factionMeta.primaryColor}
                  stroke="#f4e2b4"
                  strokeWidth="0.9"
                />
              ))}
            </svg>
            <span>{formMod.shortName} 진형</span>
          </div>
          <div className="unit-showcase-stats tabular">
            <div>
              <small>병력 / 사기</small>
              <b>
                {unit.troops}/{unit.maxTroops} ·{' '}
                <span style={{ color: getMoraleColor(unit.morale) }}>
                  {unit.morale} ({getMoraleLabel(unit.morale)})
                </span>
              </b>
            </div>
            <div>
              <small>AP / 탄약 / 방향</small>
              <b>
                {unit.ap}/{unit.maxAp} · {unit.ammo}발 · {DIRECTION_LABELS[unit.facing]}
              </b>
            </div>
            <div>
              <small>주둔 지형</small>
              <b>{terrainSpec.name}</b>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
          원작 계수 공식: <b>부대 종합 능력치(자주) = 사단 지휘력(빨강) × 대대 지휘력(녹색) × 지형(노랑)</b>, 전투 시 방향별 <b>진형 계수(파랑)</b> 추가 곱산
        </div>

        {/* 원작 5색 프레임 2×3 계수 행렬 */}
        <div className="matrix-grid-list">
          <MatrixCard
            title="부대 종합 능력치"
            subtitle="사단×대대×지형"
            colorClass="combined"
            matrix={eff.combinedMatrix}
          />
          <MatrixCard
            title="진형 정면 보정"
            subtitle={formMod.name}
            colorClass="formation"
            matrix={eff.formationFrontMatrix}
          />
          <MatrixCard
            title="사단 지휘력"
            subtitle={eff.inCommandAura ? '적용 중' : '이탈(1.0)'}
            colorClass="division"
            matrix={eff.divisionMatrix}
          />
          <MatrixCard
            title="대대 지휘력"
            subtitle={unit.commanderName}
            colorClass="battalion"
            matrix={eff.battalionMatrix}
          />
          <MatrixCard
            title="지형 보정"
            subtitle={terrainSpec.name}
            colorClass="terrain"
            matrix={eff.terrainMatrix}
          />
          <MatrixCard
            title="최종 정면 전투 계수"
            subtitle="종합×진형(정면)"
            colorClass="combined"
            matrix={eff.finalFrontMatrix}
          />
        </div>

        <div
          style={{
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            background: 'var(--bg-panel-inset)',
            padding: '8px 10px',
            borderRadius: 4,
            border: '1px solid var(--steel-line)',
          }}
        >
          <b>현재 진형 측면/후방 방어 배율:</b> 측면 백병 {formMod.defense.side.melee}× · 사격{' '}
          {formMod.defense.side.fire}× · 마법 {formMod.defense.side.magic}× / 후방 백병{' '}
          {formMod.defense.rear.melee}× · 사격 {formMod.defense.rear.fire}×
          {unit.unitClass === 'dragoon' && (
            <div>
              <b>용기병 잔여 척탄:</b> {unit.grenades} / {unit.maxGrenades}회 (반격 불가)
            </div>
          )}
          {unit.unitClass === 'mage' && (
            <div>
              <b>마력 충전 상태:</b>{' '}
              {unit.magicCharged
                ? '충전 완료! (전방 6칸 마름모 마법 포격 가능)'
                : '미충전 (1턴 충전 필요 · 이동/회전 시 해제)'}
            </div>
          )}
        </div>

        <button className="adf-btn adf-btn-primary" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
};
