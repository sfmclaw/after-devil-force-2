import React, { useState } from 'react';
import { WORLD_MAP_URL } from '../data/portraitAssets';
import { CAMPAIGN_STAGES } from '../data/stages';
import type { DifficultyMode, StageGrade } from '../engine/types';
import { getStageSceneUrl } from '../renderer/assetRegistry';

interface CampaignMapScreenProps {
  clearedStages: number[];
  stageGrades: Record<number, StageGrade>;
  stageFeats?: Record<number, boolean>;
  difficulty: DifficultyMode;
  onChangeDifficulty: (mode: DifficultyMode) => void;
  onStartStage: (stageId: number) => void;
  onOpenCodex: () => void;
  onBackToTitle: () => void;
}

const WEATHER_LABEL: Record<string, string> = {
  clear: '맑음',
  rain: '폭우',
  snow: '눈보라',
  fog: '안개',
};

const DIFF_STATUS_LABEL: Record<DifficultyMode, string> = {
  strategist: '전략가 표준 (완화)',
  classic: '원작 정통 (1.0×)',
  mad_king: '미치광이 왕 (극한 1.15×)',
};

export const CampaignMapScreen: React.FC<CampaignMapScreenProps> = ({
  clearedStages,
  stageGrades,
  stageFeats = {},
  difficulty,
  onChangeDifficulty,
  onStartStage,
  onOpenCodex,
  onBackToTitle,
}) => {
  const defaultSelected = (() => {
    for (const st of CAMPAIGN_STAGES) {
      if (!clearedStages.includes(st.id)) return st.id;
    }
    return CAMPAIGN_STAGES[CAMPAIGN_STAGES.length - 1].id;
  })();

  const [selectedId, setSelectedId] = useState<number>(defaultSelected);
  const selectedStage =
    CAMPAIGN_STAGES.find((s) => s.id === selectedId) ?? CAMPAIGN_STAGES[0];

  const playerCount = selectedStage.initialUnits.filter(
    (u) => u.faction === 'quauda'
  ).length;
  const enemyCount = selectedStage.initialUnits.filter(
    (u) => u.faction !== 'quauda'
  ).length;
  const sCount = Object.values(stageGrades).filter((g) => g === 'S').length;
  const featCount = Object.values(stageFeats).filter(Boolean).length;

  return (
    <main className="campaign-screen">
      <header className="campaign-topbar">
        <div className="campaign-top-left">
          <div className="title-eyebrow" style={{ marginBottom: 2 }}>
            CONTINENT OF HUERIS · 전략 전역도
          </div>
          <h1 className="campaign-heading">아대륙 훠리스 북방 전역</h1>
        </div>
        <div className="campaign-top-actions">
          <div className="difficulty-toggle compact" role="group" aria-label="난이도 선택">
            <button
              className={`diff-pill ${difficulty === 'strategist' ? 'active' : ''}`}
              onClick={() => onChangeDifficulty('strategist')}
            >
              표준
            </button>
            <button
              className={`diff-pill ${difficulty === 'classic' ? 'active' : ''}`}
              onClick={() => onChangeDifficulty('classic')}
            >
              원작
            </button>
            <button
              className={`diff-pill mad-king ${difficulty === 'mad_king' ? 'active' : ''}`}
              onClick={() => onChangeDifficulty('mad_king')}
            >
              극한
            </button>
          </div>
          <button
            id="btn-map-codex"
            className="icon-btn"
            onClick={onOpenCodex}
            title="인물·군사 도감"
          >
            📚 도감
          </button>
          <button
            id="btn-map-back-title"
            className="icon-btn"
            onClick={onBackToTitle}
          >
            ← 타이틀
          </button>
        </div>
      </header>

      <div className="campaign-body">
        {/* 아대륙 훠리스 인터랙티브 지도 */}
        <section className="world-map-frame adf-panel" aria-label="아대륙 훠리스 전략 지도">
          <div className="world-map-stage">
            <img
              src={WORLD_MAP_URL}
              alt="아대륙 훠리스 전략 지도"
              className="world-map-img"
            />
            <div className="world-map-labels" aria-hidden="true">
              <div className="map-nation-label raul" style={{ left: '21%', top: '23%' }}>
                <strong>라울 연합왕국</strong>
                <span>서방 종주 대국</span>
              </div>
              <div className="map-nation-label quauda" style={{ left: '50%', top: '18%' }}>
                <strong>쿼다 왕국</strong>
                <span>북방 산악 요새</span>
              </div>
              <div className="map-capital-badge" style={{ left: '50%', top: '34%' }}>
                ★ 수도 콰이러스
              </div>
              <div className="map-nation-label cornell" style={{ left: '79%', top: '24%' }}>
                <strong>코넬 제국</strong>
                <span>동방 2000년 대국</span>
              </div>
            </div>
            <svg
              className="world-map-routes"
              viewBox="0 0 800 460"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {CAMPAIGN_STAGES.slice(0, -1).map((st, idx) => {
                const next = CAMPAIGN_STAGES[idx + 1];
                const isDone = clearedStages.includes(st.id);
                return (
                  <line
                    key={st.id}
                    x1={st.mapPin.x}
                    y1={st.mapPin.y}
                    x2={next.mapPin.x}
                    y2={next.mapPin.y}
                    stroke={isDone ? '#ecd08c' : '#8da5c4'}
                    strokeWidth={isDone ? 3 : 2}
                    strokeDasharray="7 5"
                    opacity={isDone ? 0.92 : 0.55}
                  />
                );
              })}
            </svg>

            {CAMPAIGN_STAGES.map((st) => {
              const isSelected = st.id === selectedStage.id;
              const isCleared = clearedStages.includes(st.id);
              const grade = stageGrades[st.id];
              return (
                <button
                  key={st.id}
                  id={`btn-world-pin-${st.id}`}
                  className={`world-pin ${isSelected ? 'selected' : ''} ${isCleared ? 'cleared' : ''}`}
                  style={{
                    left: `${(st.mapPin.x / 800) * 100}%`,
                    top: `${(st.mapPin.y / 460) * 100}%`,
                  }}
                  onClick={() => setSelectedId(st.id)}
                  aria-label={`${st.chapterLabel} ${st.title}`}
                >
                  <span className="world-pin-num">{st.id}</span>
                  {grade && (
                    <span className={`world-pin-grade grade-${grade.toLowerCase()}`}>
                      {grade}
                    </span>
                  )}
                  <span className="world-pin-label">{st.chapterLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="campaign-progress-bar tabular">
            <span>
              진척도: <b>{clearedStages.length}/{CAMPAIGN_STAGES.length}</b>장 · 특무{' '}
              <b style={{ color: 'var(--brass-bright)' }}>{featCount}/5</b>
            </span>
            <span>
              S등급: <b style={{ color: 'var(--brass-bright)' }}>{sCount}</b>회
            </span>
            <span>
              난이도: <b>{DIFF_STATUS_LABEL[difficulty]}</b>
            </span>
          </div>
        </section>

        {/* 선택 스테이지 작전 정보 패널 */}
        <aside className="campaign-intel adf-panel" aria-label="선택 작전 정보">
          <div
            className="stage-hero-banner compact"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(10, 15, 24, 0.14) 0%, rgba(10, 15, 24, 0.88) 100%), url("${getStageSceneUrl(selectedStage.id)}")`,
            }}
          >
            <div className="stage-hero-top">
              <span className="stage-hero-badge">
                {selectedStage.dateText} · 기상 {WEATHER_LABEL[selectedStage.weather] ?? selectedStage.weather}
              </span>
              {stageGrades[selectedStage.id] && (
                <div
                  className={`grade-stamp small grade-${stageGrades[selectedStage.id].toLowerCase()}`}
                >
                  {stageGrades[selectedStage.id]}
                </div>
              )}
            </div>
            <div className="stage-hero-bottom">
              <div className="stage-hero-loc">{selectedStage.locationText}</div>
              <h2 className="sheet-title" style={{ fontSize: '1.12rem', margin: 0 }}>
                {selectedStage.chapterLabel} 〈{selectedStage.title}〉
              </h2>
            </div>
          </div>

          <div className="intel-subtitle">{selectedStage.subtitle}</div>
          <p className="intel-summary">{selectedStage.briefingSummary}</p>

          <div className="intel-grid">
            <div className="intel-box victory">
              <strong>승리 조건</strong>
              <span>{selectedStage.victory.description}</span>
            </div>
            <div className="intel-box defeat">
              <strong>패배 조건</strong>
              <span>{selectedStage.defeat.description}</span>
            </div>
          </div>

          {selectedStage.tacticalFeat && (
            <div className={`feat-banner-box ${stageFeats[selectedStage.id] ? 'achieved' : ''}`}>
              <div className="feat-banner-head">
                <strong>
                  ✦ 보조 전술 특무: {selectedStage.tacticalFeat.title}
                </strong>
                <span>{stageFeats[selectedStage.id] ? '달성 완료' : '미달성'}</span>
              </div>
              <div className="feat-banner-desc">
                {selectedStage.tacticalFeat.description} (달성 시 S/A 기준 +1턴 여유)
              </div>
            </div>
          )}

          <div className="intel-stats tabular">
            <span>아군 {playerCount}대대</span>
            <span>적군 {enemyCount}대대</span>
            <span>S등급 목표: {selectedStage.parTurns}턴·무손실</span>
          </div>

          <button
            id="btn-campaign-deploy"
            className="adf-btn adf-btn-gold"
            style={{ width: '100%' }}
            onClick={() => onStartStage(selectedStage.id)}
          >
            ⚔ {selectedStage.chapterLabel} 〈{selectedStage.title}〉 작전 출격
          </button>
        </aside>
      </div>
    </main>
  );
};
