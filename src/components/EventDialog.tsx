import React, { useEffect, useMemo, useState } from 'react';
import { getPortraitUrl } from '../data/characters';
import { type EventSceneId, SCENE_URLS } from '../data/portraitAssets';
import type { DialogueLine, Faction } from '../engine/types';

interface EventDialogProps {
  lines: DialogueLine[];
  defaultScene?: EventSceneId;
  onComplete: () => void;
}

const FACTION_NAME_COLOR: Record<Faction, string> = {
  quauda: '#92c5ff',
  raul: '#ff969c',
  cornell: '#7ee6be',
};

const FACTION_LABEL: Record<Faction, string> = {
  quauda: '쿼다 왕국',
  raul: '라울 연합왕국',
  cornell: '코넬 제국',
};

function resolveLineSide(line: DialogueLine): 'left' | 'right' {
  if (line.side) return line.side;
  return line.faction === 'quauda' ? 'left' : 'right';
}

export const EventDialog: React.FC<EventDialogProps> = ({
  lines,
  defaultScene = 'palace',
  onComplete,
}) => {
  const [index, setIndex] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);
  const [showBacklog, setShowBacklog] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);

  const current = lines[index];

  useEffect(() => {
    setIndex(0);
    setVisibleChars(0);
    setShowBacklog(false);
    setAutoPlay(false);
  }, [lines]);

  useEffect(() => {
    if (!current || showBacklog) return;
    if (visibleChars >= current.text.length) return;
    const timer = window.setTimeout(() => {
      setVisibleChars((prev) => Math.min(current.text.length, prev + 2));
    }, 20);
    return () => window.clearTimeout(timer);
  }, [current, visibleChars, showBacklog]);

  // AUTO 자동 진행 타이머 (타자 완료 후 2.3초 뒤 다음 대사로 자동 전환, 마지막 대사에서는 정지)
  useEffect(() => {
    if (!autoPlay || !current || showBacklog) return;
    if (visibleChars < current.text.length) return;
    if (index + 1 >= lines.length) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setIndex((prev) => prev + 1);
      setVisibleChars(0);
    }, 2300);
    return () => window.clearTimeout(timer);
  }, [autoPlay, current, showBacklog, visibleChars, index, lines.length]);

  // 현재 인덱스까지 등장한 좌/우 화자 및 현재 배경 계산 (회상 진입/종료 시 반대편 슬롯 정리)
  const stageVisuals = useMemo(() => {
    let leftLine: DialogueLine | null = null;
    let rightLine: DialogueLine | null = null;
    let scene: EventSceneId = defaultScene;
    let prevWasMemory = false;

    const limit = Math.min(index, lines.length - 1);
    for (let i = 0; i <= limit; i++) {
      const ln = lines[i];
      if (!ln) continue;
      const lnMemory = ln.emphasis === 'memory';
      if (lnMemory !== prevWasMemory) {
        leftLine = null;
        rightLine = null;
        prevWasMemory = lnMemory;
      }
      if (ln.scene) scene = ln.scene;
      const side = resolveLineSide(ln);
      if (side === 'left') leftLine = ln;
      else rightLine = ln;
    }

    return { leftLine, rightLine, scene };
  }, [lines, index, defaultScene]);

  if (!current) return null;

  const isTyping = visibleChars < current.text.length;
  const activeSide = resolveLineSide(current);
  const isDramatic = current.emphasis === 'dramatic';
  const isMemory = current.emphasis === 'memory';
  const sceneUrl = SCENE_URLS[stageVisuals.scene];

  const handleAdvance = () => {
    if (showBacklog) return;
    if (isTyping) {
      setVisibleChars(current.text.length);
      return;
    }
    if (index + 1 < lines.length) {
      setIndex(index + 1);
      setVisibleChars(0);
    } else {
      onComplete();
    }
  };

  // 데스크톱 키보드 Space/Enter 회화 진행 및 Esc 로그 닫기 지원
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showBacklog) {
        e.preventDefault();
        setShowBacklog(false);
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && !showBacklog) {
        e.preventDefault();
        if (visibleChars < current.text.length) {
          setVisibleChars(current.text.length);
        } else if (index + 1 < lines.length) {
          setIndex((prev) => prev + 1);
          setVisibleChars(0);
        } else {
          onComplete();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showBacklog, visibleChars, current, index, lines.length, onComplete]);

  return (
    <div
      className={`modal-backdrop dialogue-stage-backdrop ${
        isMemory ? 'memory-mode' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="이벤트 회화"
      onClick={handleAdvance}
    >
      {/* 전장·왕궁 배경 일러스트 */}
      <div
        className={`dialogue-scene-bg ${isMemory ? 'memory-bg' : ''}`}
        style={{ backgroundImage: `url("${sceneUrl}")` }}
        aria-hidden="true"
      />
      <div
        className={`dialogue-scene-vignette ${isMemory ? 'memory-vignette' : ''}`}
        aria-hidden="true"
      />

      <div
        className="dialogue-stage-container"
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
      >
        {isMemory && (
          <div className="dialogue-memory-ribbon">
            📜 왕실 기억록 · 선왕 시시스 8세의 잔영
          </div>
        )}

        {/* 2인 대면 1998 OVA 초상화 스테이지 */}
        <div className="dialogue-duel-stage">
          <div
            className={`duel-slot left ${
              stageVisuals.leftLine
                ? activeSide === 'left'
                  ? 'active'
                  : 'dimmed'
                : 'empty'
            } ${activeSide === 'left' && isDramatic ? 'dramatic' : ''} ${
              isMemory ? 'memory-slot' : ''
            }`}
          >
            {stageVisuals.leftLine && (
              <>
                <div
                  className={`duel-portrait-frame faction-${stageVisuals.leftLine.faction} ${
                    isMemory ? 'memory-frame' : ''
                  }`}
                >
                  <img
                    src={getPortraitUrl(stageVisuals.leftLine.portraitId)}
                    alt={stageVisuals.leftLine.speakerName}
                  />
                </div>
                <div className="duel-nameplate">
                  <span
                    style={{
                      color: isMemory
                        ? '#f6dfa4'
                        : FACTION_NAME_COLOR[stageVisuals.leftLine.faction],
                    }}
                  >
                    {stageVisuals.leftLine.speakerName}
                  </span>
                </div>
              </>
            )}
          </div>

          <div
            className={`duel-slot right ${
              stageVisuals.rightLine
                ? activeSide === 'right'
                  ? 'active'
                  : 'dimmed'
                : 'empty'
            } ${activeSide === 'right' && isDramatic ? 'dramatic' : ''} ${
              isMemory ? 'memory-slot' : ''
            }`}
          >
            {stageVisuals.rightLine && (
              <>
                <div
                  className={`duel-portrait-frame faction-${stageVisuals.rightLine.faction} ${
                    isMemory ? 'memory-frame' : ''
                  }`}
                >
                  <img
                    src={getPortraitUrl(stageVisuals.rightLine.portraitId)}
                    alt={stageVisuals.rightLine.speakerName}
                  />
                </div>
                <div className="duel-nameplate">
                  <span
                    style={{
                      color: isMemory
                        ? '#f6dfa4'
                        : FACTION_NAME_COLOR[stageVisuals.rightLine.faction],
                    }}
                  >
                    {stageVisuals.rightLine.speakerName}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* 하단 클래식 대사 프레임 */}
        <div
          className={`dialogue-card adf-panel ${
            isDramatic ? 'dramatic-card' : ''
          } ${isMemory ? 'memory-card' : ''}`}
        >
          <div className="dialogue-speaker-bar">
            <div className="dialogue-speaker-ident">
              <span
                className="dialogue-speaker-name"
                style={{
                  color: isMemory
                    ? '#f6dfa4'
                    : FACTION_NAME_COLOR[current.faction],
                }}
              >
                {current.speakerName}
              </span>
              {current.title && (
                <span className="dialogue-speaker-title">{current.title}</span>
              )}
            </div>
            <span
              className={`dialogue-faction-tag faction-${current.faction} ${
                isMemory ? 'memory-tag' : ''
              }`}
            >
              {isMemory ? '선왕 회상' : FACTION_LABEL[current.faction]}
            </span>
          </div>

          <p
            className={`dialogue-text ${isDramatic ? 'dramatic-text' : ''} ${
              isMemory ? 'memory-text' : ''
            }`}
          >
            {current.text.slice(0, visibleChars)}
            {!isTyping && <span className="dialogue-cursor">▼</span>}
          </p>

          <div className="dialogue-footer">
            <span
              style={{
                fontSize: '0.72rem',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
              }}
              className="tabular"
            >
              {index + 1}/{lines.length}
              {autoPlay ? ' · 자동' : ' · 탭'}
            </span>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap' }}>
              <button
                id="btn-dialogue-auto"
                className={`icon-btn ${autoPlay ? 'auto-active' : ''}`}
                aria-pressed={autoPlay}
                onClick={(e) => {
                  e.stopPropagation();
                  setAutoPlay((v) => !v);
                }}
              >
                {autoPlay ? '자동 ON' : '자동'}
              </button>
              <button
                id="btn-dialogue-backlog"
                className="icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setAutoPlay(false);
                  setShowBacklog((v) => !v);
                }}
              >
                로그
              </button>
              <button
                id="btn-dialogue-skip"
                className="icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setAutoPlay(false);
                  onComplete();
                }}
              >
                생략 ⏭
              </button>
              <button
                id="btn-dialogue-next"
                className="adf-btn adf-btn-primary"
                style={{ minHeight: 34, padding: '4px 11px', fontSize: '0.78rem' }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleAdvance();
                }}
              >
                {index + 1 < lines.length ? '다음 ▶' : '완료 ✓'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 대사 회상(Backlog) 오버레이 */}
      {showBacklog && (
        <div
          className="backlog-overlay"
          onClick={(e) => {
            e.stopPropagation();
            setShowBacklog(false);
          }}
        >
          <div
            className="sheet-modal adf-panel backlog-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <h2 className="sheet-title">회화 기록 (대사 로그)</h2>
              <button
                id="btn-close-backlog"
                className="icon-btn"
                onClick={() => setShowBacklog(false)}
              >
                닫기 ✕
              </button>
            </div>
            <div className="backlog-list">
              {lines.slice(0, index + 1).map((ln, idx) => (
                <div key={idx} className="backlog-item">
                  <div className="backlog-thumb">
                    <img src={getPortraitUrl(ln.portraitId)} alt={ln.speakerName} />
                  </div>
                  <div className="backlog-body">
                    <div className="backlog-speaker">
                      <span
                        style={{
                          color:
                            ln.emphasis === 'memory'
                              ? '#f6dfa4'
                              : FACTION_NAME_COLOR[ln.faction],
                        }}
                      >
                        {ln.speakerName}
                      </span>
                      {ln.title && <small>{ln.title}</small>}
                      {ln.emphasis === 'memory' && (
                        <small style={{ color: '#e6c87a' }}>[회상]</small>
                      )}
                    </div>
                    <p>{ln.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
