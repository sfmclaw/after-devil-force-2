import React from 'react';
import type { SaveSlotData } from '../engine/types';
import { getStageSceneUrl } from '../renderer/assetRegistry';

interface SaveSlotModalProps {
  mode: 'battle' | 'title';
  slots: Record<string, SaveSlotData>;
  onSaveToSlot?: (slotId: string) => void;
  onLoadSlot: (slot: SaveSlotData) => void;
  onDeleteSlot: (slotId: string) => void;
  onClose: () => void;
}

const SLOT_CONFIG = [
  { id: 'autosave', label: '자동 저장 (턴 시작 시 자동 기록)', canManualSave: false },
  { id: 'slot1', label: '작전 기록 슬롯 1', canManualSave: true },
  { id: 'slot2', label: '작전 기록 슬롯 2', canManualSave: true },
  { id: 'slot3', label: '작전 기록 슬롯 3', canManualSave: true },
] as const;

export const SaveSlotModal: React.FC<SaveSlotModalProps> = ({
  mode,
  slots,
  onSaveToSlot,
  onLoadSlot,
  onDeleteSlot,
  onClose,
}) => {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="작전 저장 및 불러오기"
      onClick={onClose}
    >
      <div
        className="sheet-modal adf-panel save-slot-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">💾 작전 기록 관리</h2>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              {mode === 'battle'
                ? '현재 전장 상태를 수동 3슬롯에 저장하거나 이전 기록으로 복귀합니다.'
                : '기록된 전장을 선택해 즉시 작전을 이어갈 수 있습니다.'}
            </div>
          </div>
          <button
            id="btn-close-saves"
            className="icon-btn"
            style={{ padding: '4px 11px', flexShrink: 0 }}
            onClick={onClose}
          >
            닫기 ✕
          </button>
        </div>

        <div className="save-slot-list">
          {SLOT_CONFIG.map((cfg) => {
            const data = slots[cfg.id];
            const thumbUrl = data ? getStageSceneUrl(data.stageId) : null;
            return (
              <div key={cfg.id} className={`save-slot-card ${data ? 'filled' : 'empty'}`}>
                <div
                  className="save-slot-thumb"
                  style={
                    thumbUrl
                      ? { backgroundImage: `url("${thumbUrl}")` }
                      : undefined
                  }
                >
                  {data ? <span>제{data.stageId}장</span> : <span>비어 있음</span>}
                </div>

                <div className="save-slot-body">
                  <div className="save-slot-label">{cfg.label}</div>
                  {data ? (
                    <>
                      <div className="save-slot-title">
                        제{data.stageId}장 〈{data.stageTitle}〉 · {data.turn}턴
                      </div>
                      <div className="save-slot-meta tabular">
                        {data.difficulty === 'mad_king'
                          ? '미치광이 왕(극한)'
                          : data.difficulty === 'classic'
                            ? '원작 정통'
                            : '전략가 표준'}{' '}
                        · {data.savedAt}
                      </div>
                    </>
                  ) : (
                    <div className="save-slot-empty-text">기록된 작전 데이터가 없습니다.</div>
                  )}
                </div>

                <div className="save-slot-actions">
                  {mode === 'battle' && cfg.canManualSave && onSaveToSlot && (
                    <button
                      id={`btn-save-${cfg.id}`}
                      className="adf-btn adf-btn-gold save-mini-btn"
                      onClick={() => onSaveToSlot(cfg.id)}
                    >
                      저장
                    </button>
                  )}
                  {data && (
                    <button
                      id={`btn-load-${cfg.id}`}
                      className="adf-btn adf-btn-primary save-mini-btn"
                      onClick={() => {
                        onLoadSlot(data);
                        onClose();
                      }}
                    >
                      불러오기
                    </button>
                  )}
                  {data && (
                    <button
                      id={`btn-del-${cfg.id}`}
                      className="icon-btn save-del-btn"
                      onClick={() => onDeleteSlot(cfg.id)}
                      title="기록 삭제"
                      aria-label={`${cfg.label} 삭제`}
                    >
                      🗑
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
