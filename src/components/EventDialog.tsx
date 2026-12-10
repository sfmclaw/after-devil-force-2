import React, { useEffect, useState } from 'react';
import { getPortraitUrl } from '../data/characters';
import type { DialogueLine } from '../engine/types';

interface EventDialogProps {
  lines: DialogueLine[];
  onComplete: () => void;
}

export const EventDialog: React.FC<EventDialogProps> = ({ lines, onComplete }) => {
  const [index, setIndex] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);

  const current = lines[index];

  useEffect(() => {
    setIndex(0);
    setVisibleChars(0);
  }, [lines]);

  useEffect(() => {
    if (!current) return;
    if (visibleChars >= current.text.length) return;
    const timer = window.setTimeout(() => {
      setVisibleChars((prev) => Math.min(current.text.length, prev + 2));
    }, 22);
    return () => window.clearTimeout(timer);
  }, [current, visibleChars]);

  if (!current) return null;

  const isTyping = visibleChars < current.text.length;

  const handleAdvance = () => {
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

  return (
    <div
      className="modal-backdrop dialogue-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="이벤트 회화"
      onClick={handleAdvance}
    >
      <div
        className="dialogue-card adf-panel"
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
      >
        <div className="dialogue-header">
          <div className="dialogue-portrait">
            <img
              src={getPortraitUrl(current.portraitId)}
              alt={current.speakerName}
            />
          </div>
          <div className="dialogue-speaker-meta">
            <div className="dialogue-speaker-name">{current.speakerName}</div>
            {current.title && (
              <div className="dialogue-speaker-title">{current.title}</div>
            )}
            <p className="dialogue-text">{current.text.slice(0, visibleChars)}</p>
          </div>
        </div>

        <div className="dialogue-footer">
          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
            {index + 1} / {lines.length} · 화면을 탭해 계속
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              id="btn-dialogue-skip"
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation();
                onComplete();
              }}
            >
              건너뛰기 ⏭
            </button>
            <button
              id="btn-dialogue-next"
              className="adf-btn adf-btn-primary"
              style={{ minHeight: 36, padding: '4px 14px', fontSize: '0.8rem' }}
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
  );
};
