import React, { useMemo } from 'react';
import type { PreloadProgress } from '../renderer/assetRegistry';

interface LoadingScreenProps {
  progress: PreloadProgress;
}

const TACTICAL_TIPS = [
  '사단 직영대대(★)로부터 맨해튼 3칸 이내를 유지하면 사단 지휘력이 배율로 곱산됩니다.',
  '쿼다군 보병은 타국보다 사격 AP가 1 적고, 설원에서도 이동 AP가 1 덜 소모됩니다.',
  '용기병의 척탄 돌격은 반격을 받지 않으며 적의 사기를 순식간에 무너뜨립니다.',
  '성채(Castle) 타일 위에서 다음 턴을 맞이하면 탄약 +20발이 자동 보급되고 사기가 추가 회복됩니다.',
  '전장 우상단의 조감 버튼(광역·표준·근접·고각)으로 3D 대대 전열을 자유롭게 조망할 수 있습니다.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress }) => {
  const tip = useMemo(() => {
    const idx = Math.floor(progress.percent / 24) % TACTICAL_TIPS.length;
    return TACTICAL_TIPS[idx];
  }, [progress.percent]);

  return (
    <main className="loading-screen" role="status" aria-live="polite">
      <div className="loading-card adf-panel">
        <div className="loading-crest" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="52" height="52">
            <polygon
              points="32,4 58,32 32,60 6,32"
              fill="rgba(45,104,184,0.28)"
              stroke="#e8c468"
              strokeWidth="2.5"
            />
            <polygon
              points="32,12 50,32 32,52 14,32"
              fill="none"
              stroke="#8ec0ff"
              strokeWidth="1.4"
            />
            <polygon
              points="32,19 36,28 45,32 36,36 32,45 28,36 19,32 28,28"
              fill="#f3d68a"
            />
          </svg>
        </div>

        <div className="title-eyebrow">AFTER DEVIL FORCE II · HD REMASTER EDITION</div>
        <h1 className="loading-title">애프터 데빌포스 II</h1>
        <div className="loading-sub">~ 철의 요람과 북방의 검 ~</div>

        <div className="loading-bar-wrap">
          <div className="loading-bar-track">
            <div
              className="loading-bar-fill"
              style={{ width: `${Math.max(4, progress.percent)}%` }}
            />
          </div>
          <div className="loading-meta tabular">
            <span>{progress.stageLabel}</span>
            <strong>{progress.percent}%</strong>
          </div>
        </div>

        <div className="loading-tip">
          <b>전술 지침:</b> {tip}
        </div>
      </div>
    </main>
  );
};
