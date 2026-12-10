import React from 'react';
import type { StageDefinition } from '../engine/types';

interface BriefingModalProps {
  stage: StageDefinition;
  onStartBattle: () => void;
  onBackToTitle: () => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({
  stage,
  onStartBattle,
  onBackToTitle,
}) => {
  const playerCount = stage.initialUnits.filter((u) => u.faction === 'quauda').length;
  const enemyCount = stage.initialUnits.filter((u) => u.faction !== 'quauda').length;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="작전 브리핑">
      <div className="sheet-modal adf-panel">
        <div className="sheet-header">
          <div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
              {stage.dateText} · {stage.locationText}
            </div>
            <h2 className="sheet-title">
              {stage.chapterLabel}: {stage.title}
            </h2>
          </div>
          <span
            style={{
              fontSize: '0.74rem',
              padding: '3px 8px',
              borderRadius: 4,
              background: 'var(--quauda-soft)',
              border: '1px solid var(--quauda)',
            }}
          >
            {stage.subtitle}
          </span>
        </div>

        <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.62 }}>
          {stage.briefingSummary}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            fontSize: '0.8rem',
          }}
        >
          <div
            style={{
              background: 'rgba(45, 104, 184, 0.16)',
              border: '1px solid var(--quauda)',
              borderRadius: 5,
              padding: '8px 10px',
            }}
          >
            <div style={{ color: '#8ac2ff', fontWeight: 700, marginBottom: 3 }}>
              승리 조건
            </div>
            <div>{stage.victory.description}</div>
          </div>
          <div
            style={{
              background: 'rgba(181, 52, 60, 0.16)',
              border: '1px solid var(--raul)',
              borderRadius: 5,
              padding: '8px 10px',
            }}
          >
            <div style={{ color: '#ff969c', fontWeight: 700, marginBottom: 3 }}>
              패배 조건
            </div>
            <div>{stage.defeat.description}</div>
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-panel-inset)',
            border: '1px solid var(--brass-dark)',
            borderRadius: 5,
            padding: '10px 12px',
            fontSize: '0.79rem',
            lineHeight: 1.55,
            whiteSpace: 'pre-line',
          }}
        >
          <div style={{ color: 'var(--brass-bright)', fontWeight: 700, marginBottom: 4 }}>
            ★ 에스크 참모의 작전 지침 (출격: 아군 {playerCount}대대 vs 적군 {enemyCount}대대)
          </div>
          {stage.tacticalHint}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button className="adf-btn" onClick={onBackToTitle}>
            ← 타이틀로
          </button>
          <button
            id="btn-start-battle"
            className="adf-btn adf-btn-gold"
            style={{ flex: 1 }}
            onClick={onStartBattle}
          >
            ⚔ 출격 개시
          </button>
        </div>
      </div>
    </div>
  );
};
