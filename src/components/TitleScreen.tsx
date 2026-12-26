import React from 'react';
import { getPortraitUrl } from '../data/characters';
import { TITLE_BG_URL } from '../data/portraitAssets';
import { CAMPAIGN_STAGES } from '../data/stages';
import type { DifficultyMode, SaveSlotData, StageGrade } from '../engine/types';

interface TitleScreenProps {
  clearedStages: number[];
  stageGrades: Record<number, StageGrade>;
  stageFeats?: Record<number, boolean>;
  saveSlots: Record<string, SaveSlotData>;
  difficulty: DifficultyMode;
  soundEnabled: boolean;
  onStartNewGame: () => void;
  onOpenCampaignMap: () => void;
  onStartStage: (stageId: number) => void;
  onLoadSlot: (slot: SaveSlotData) => void;
  onOpenSaveManager: () => void;
  onChangeDifficulty: (mode: DifficultyMode) => void;
  onOpenCodex: () => void;
  onOpenManual: () => void;
  onToggleSound: () => void;
}

const CAST_PREVIEW = [
  { id: 'cassis', name: '카시스 9세' },
  { id: 'esk', name: '에스크' },
  { id: 'ryudas', name: '류더스' },
  { id: 'kariut', name: '카리우트' },
  { id: 'risina', name: '리시너' },
  { id: 'radus', name: '라듀스' },
];

const DIFFICULTY_DESC: Record<DifficultyMode, string> = {
  strategist:
    '적 화력 16% 완화 · 아군 사기 회복 +3으로 서사와 전술을 쾌적하게 즐깁니다.',
  classic:
    '1998년 원작 그대로의 적 화력과 제병협동 AI, 사기 0 수습 규칙이 적용됩니다.',
  mad_king:
    '적 정예 사기 +10 · 화력 1.15× · 측후방 포위·요격 회피 AI가 작동하는 극한 모드입니다.',
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  clearedStages,
  stageGrades,
  stageFeats = {},
  saveSlots,
  difficulty,
  soundEnabled,
  onStartNewGame,
  onOpenCampaignMap,
  onStartStage,
  onLoadSlot,
  onOpenSaveManager,
  onChangeDifficulty,
  onOpenCodex,
  onOpenManual,
  onToggleSound,
}) => {
  const autoSave = saveSlots['autosave'];
  const totalSavedCount = Object.keys(saveSlots).length;

  return (
    <main
      className="title-screen"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(10, 16, 25, 0.68) 0%, rgba(10, 16, 25, 0.36) 45%, rgba(9, 14, 22, 0.92) 100%), url("${TITLE_BG_URL}")`,
      }}
    >
      {/* 은은한 북방 설원 & 황금빛 앰비언트 입자 레이어 */}
      <div className="title-ambient-layer" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, idx) => (
          <span
            key={idx}
            className={`title-particle ${idx % 3 === 0 ? 'gold' : 'snow'}`}
            style={{
              left: `${(idx * 7.3 + 3) % 96}%`,
              animationDelay: `${-(idx * 1.1)}s`,
              animationDuration: `${7.5 + (idx % 5) * 2.1}s`,
            }}
          />
        ))}
      </div>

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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            id="btn-new-campaign"
            className="adf-btn adf-btn-primary"
            onClick={onStartNewGame}
          >
            ⚔ 제1장 출격
          </button>
          <button
            id="btn-campaign-map"
            className="adf-btn adf-btn-gold"
            onClick={onOpenCampaignMap}
          >
            🗺 캠페인 지도
          </button>
        </div>

        {/* 3단계 난이도 선택 스위치 */}
        <div className="difficulty-box">
          <div className="difficulty-toggle three-col" role="group" aria-label="난이도 선택">
            <button
              id="btn-diff-strategist"
              className={`diff-pill ${difficulty === 'strategist' ? 'active' : ''}`}
              onClick={() => onChangeDifficulty('strategist')}
            >
              전략가 표준
            </button>
            <button
              id="btn-diff-classic"
              className={`diff-pill ${difficulty === 'classic' ? 'active' : ''}`}
              onClick={() => onChangeDifficulty('classic')}
            >
              원작 정통
            </button>
            <button
              id="btn-diff-mad-king"
              className={`diff-pill mad-king ${difficulty === 'mad_king' ? 'active' : ''}`}
              onClick={() => onChangeDifficulty('mad_king')}
            >
              미치광이 왕
            </button>
          </div>
          <div className="difficulty-desc">{DIFFICULTY_DESC[difficulty]}</div>
        </div>

        {(autoSave || totalSavedCount > 0) && (
          <div style={{ display: 'grid', gridTemplateColumns: autoSave ? '1fr auto' : '1fr', gap: 6 }}>
            {autoSave && (
              <button
                id="btn-continue-auto"
                className="adf-btn"
                style={{ borderColor: 'var(--brass-mid)', fontSize: '0.82rem' }}
                onClick={() => onLoadSlot(autoSave)}
              >
                ↺ 자동 저장 이어하기 (제{autoSave.stageId}장 · {autoSave.turn}턴)
              </button>
            )}
            <button
              id="btn-title-saves"
              className="adf-btn"
              style={{ fontSize: '0.8rem', padding: '8px 11px' }}
              onClick={onOpenSaveManager}
              title="작전 저장 슬롯 관리"
            >
              💾 기록 ({totalSavedCount})
            </button>
          </div>
        )}

        <div>
          <div
            style={{
              fontSize: '0.73rem',
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            캠페인 장 바로 선택 (총 5장 · 원작 7장 콰이러스 방위전 직후)
          </div>
          <div className="title-stage-picker">
            {CAMPAIGN_STAGES.map((st) => {
              const isCleared = clearedStages.includes(st.id);
              const grade = stageGrades[st.id];
              const featDone = Boolean(stageFeats[st.id]);
              return (
                <button
                  key={st.id}
                  id={`btn-stage-${st.id}`}
                  className={`stage-pill ${isCleared ? 'cleared' : ''}`}
                  onClick={() => onStartStage(st.id)}
                  title={`${st.chapterLabel}: ${st.title}`}
                >
                  <span>
                    {st.id}장{featDone ? '✦' : ''}
                  </span>
                  <span style={{ fontSize: '0.62rem' }}>
                    {grade ? `★${grade}` : isCleared ? '★완료' : '출격'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr 0.9fr', gap: 6 }}>
          <button
            id="btn-open-codex"
            className="adf-btn"
            style={{ padding: '8px 6px', fontSize: '0.78rem', borderColor: 'var(--brass-dark)' }}
            onClick={onOpenCodex}
          >
            📚 인물·도감
          </button>
          <button
            id="btn-open-manual"
            className="adf-btn"
            style={{ padding: '8px 6px', fontSize: '0.78rem' }}
            onClick={onOpenManual}
          >
            📖 전술 교범
          </button>
          <button
            id="btn-toggle-sound"
            className="adf-btn"
            style={{ padding: '8px 6px', fontSize: '0.78rem' }}
            onClick={onToggleSound}
          >
            {soundEnabled ? '🔊 음향' : '🔇 음소거'}
          </button>
        </div>
      </section>

      <footer className="title-footer">
        원작 《애프터 데빌포스 ~미치광이 왕의 후계자~》(1998) 오마주 가상 후속편 · 모바일 Safari 최적화
      </footer>
    </main>
  );
};
