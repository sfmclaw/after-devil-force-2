import React from 'react';
import { getPortraitUrl } from '../data/characters';
import type { DifficultyMode, StageDefinition } from '../engine/types';
import { getStageSceneUrl } from '../renderer/assetRegistry';

interface BriefingModalProps {
  stage: StageDefinition;
  difficulty: DifficultyMode;
  onStartBattle: () => void;
  onBackToMap: () => void;
}

const WEATHER_LABEL: Record<string, string> = {
  clear: '맑음',
  rain: '폭우',
  snow: '눈보라',
  fog: '안개',
};

const DIFF_BADGE_LABEL: Record<DifficultyMode, string> = {
  strategist: '전략가 표준',
  classic: '원작 정통 (1998)',
  mad_king: '🔥 미치광이 왕 (극한)',
};

export const BriefingModal: React.FC<BriefingModalProps> = ({
  stage,
  difficulty,
  onStartBattle,
  onBackToMap,
}) => {
  const playerCount = stage.initialUnits.filter((u) => u.faction === 'quauda').length;
  const enemyCount = stage.initialUnits.filter((u) => u.faction !== 'quauda').length;
  const sceneUrl = getStageSceneUrl(stage.id);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="작전 브리핑">
      <div className="sheet-modal adf-panel briefing-modal">
        {/* 1998 OVA 전장 풍경 히어로 배너 */}
        <div
          className="stage-hero-banner"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(10, 15, 24, 0.2) 0%, rgba(10, 15, 24, 0.88) 100%), url("${sceneUrl}")`,
          }}
        >
          <div className="stage-hero-top">
            <span className="stage-hero-badge">
              {stage.dateText} · {WEATHER_LABEL[stage.weather] ?? stage.weather}
            </span>
            <span
              className={`stage-hero-badge ${
                difficulty === 'mad_king' ? 'mad-king-badge' : 'accent'
              }`}
            >
              {DIFF_BADGE_LABEL[difficulty]}
            </span>
          </div>
          <div className="stage-hero-bottom">
            <div className="stage-hero-loc">{stage.locationText}</div>
            <h2 className="sheet-title" style={{ margin: 0, fontSize: '1.16rem' }}>
              {stage.chapterLabel}: {stage.title}
            </h2>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.62 }}>
          {stage.briefingSummary}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            fontSize: '0.79rem',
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

        {stage.tacticalFeat && (
          <div className="feat-banner-box">
            <div className="feat-banner-head">
              <strong>✦ 보조 전술 특무: {stage.tacticalFeat.title}</strong>
              <span>S/A 기준 +1턴</span>
            </div>
            <div className="feat-banner-desc">{stage.tacticalFeat.description}</div>
          </div>
        )}

        {/* 에스크 참모 초상화 동반 전술 지침 */}
        <div className="briefing-esk-card">
          <div className="briefing-esk-portrait">
            <img src={getPortraitUrl('esk')} alt="에스크 건블레이드 참모" />
          </div>
          <div className="briefing-esk-body">
            <div style={{ color: 'var(--brass-bright)', fontWeight: 700, marginBottom: 4 }}>
              ★ 에스크 참모의 작전 지침 (아군 {playerCount}대대 vs 적군 {enemyCount}대대 · S등급: {stage.parTurns}턴·무손실)
            </div>
            <div style={{ whiteSpace: 'pre-line' }}>{stage.tacticalHint}</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button className="adf-btn" onClick={onBackToMap}>
            ← 전략 지도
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
