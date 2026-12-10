import React from 'react';
import { getPortraitUrl } from '../data/characters';
import { TITLE_BG_URL } from '../data/portraitAssets';
import { CAMPAIGN_STAGES } from '../data/stages';
import type { SaveSlotData } from '../engine/types';

interface TitleScreenProps {
  clearedStages: number[];
  saveSlots: Record<string, SaveSlotData>;
  soundEnabled: boolean;
  onStartNewGame: () => void;
  onStartStage: (stageId: number) => void;
  onLoadSlot: (slot: SaveSlotData) => void;
  onOpenManual: () => void;
  onToggleSound: () => void;
}

const CAST_PREVIEW = [
  { id: 'cassis', name: '카시스' },
  { id: 'esk', name: '에스크' },
  { id: 'ryudas', name: '류더스' },
  { id: 'kariut', name: '카리우트' },
  { id: 'risina', name: '리시너' },
  { id: 'radus', name: '라듀스' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  clearedStages,
  saveSlots,
  soundEnabled,
  onStartNewGame,
  onStartStage,
  onLoadSlot,
  onOpenManual,
  onToggleSound,
}) => {
  const autoSave = saveSlots['autosave'];
  const manualSlot = saveSlots['slot1'];

  return (
    <main
      className="title-screen"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(10, 16, 25, 0.72) 0%, rgba(10, 16, 25, 0.42) 45%, rgba(9, 14, 22, 0.92) 100%), url("${TITLE_BG_URL}")`,
      }}
    >
      <header className="title-header">
        <div className="title-eyebrow">AFTER DEVIL FORCE II · TACTICAL WAR SIMULATION</div>
        <h1 className="title-main">애프터 데빌포스 II</h1>
        <p className="title-sub">~ 철의 요람과 북방의 검 ~</p>

        <div className="title-cast-strip" aria-label="주요 지휘관">
          {CAST_PREVIEW.map((c) => (
            <div key={c.id} className="title-cast-card" title={c.name}>
              <img src={getPortraitUrl(c.id)} alt={c.name} />
            </div>
          ))}
        </div>
      </header>

      <section className="title-menu-box adf-panel" aria-label="메인 메뉴">
        <button
          id="btn-new-campaign"
          className="adf-btn adf-btn-primary"
          onClick={onStartNewGame}
        >
          ⚔ 새 캠페인 시작 (제1장부터)
        </button>

        {autoSave && (
          <button
            id="btn-continue-auto"
            className="adf-btn adf-btn-gold"
            onClick={() => onLoadSlot(autoSave)}
          >
            ↺ 자동 저장 이어하기 (제{autoSave.stageId}장 · {autoSave.turn}턴)
          </button>
        )}

        {manualSlot && (
          <button
            id="btn-continue-slot1"
            className="adf-btn"
            onClick={() => onLoadSlot(manualSlot)}
          >
            💾 수동 저장 불러오기 (제{manualSlot.stageId}장 · {manualSlot.turn}턴)
          </button>
        )}

        <div>
          <div
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            캠페인 장 선택 (총 5스테이지 · 원작 7장 콰이러스 방위전 직후)
          </div>
          <div className="title-stage-picker">
            {CAMPAIGN_STAGES.map((st) => {
              const isCleared = clearedStages.includes(st.id);
              return (
                <button
                  key={st.id}
                  id={`btn-stage-${st.id}`}
                  className={`stage-pill ${isCleared ? 'cleared' : ''}`}
                  onClick={() => onStartStage(st.id)}
                  title={`${st.chapterLabel}: ${st.title}`}
                >
                  <span>{st.id}장</span>
                  <span style={{ fontSize: '0.62rem' }}>
                    {isCleared ? '★완료' : '출격'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button id="btn-open-manual" className="adf-btn" onClick={onOpenManual}>
            📖 전술 교범
          </button>
          <button id="btn-toggle-sound" className="adf-btn" onClick={onToggleSound}>
            {soundEnabled ? '🔊 사운드 켜짐' : '🔇 사운드 꺼짐'}
          </button>
        </div>
      </section>

      <footer className="title-footer">
        원작 《애프터 데빌포스 ~미치광이 왕의 후계자~》(1998) 오마주 가상 후속편 · 모바일 Safari 최적화
      </footer>
    </main>
  );
};
