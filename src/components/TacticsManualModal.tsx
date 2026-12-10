import React from 'react';
import { FORMATION_MODIFIERS } from '../engine/constants';
import type { Formation } from '../engine/types';

interface TacticsManualModalProps {
  onClose: () => void;
}

const FORMATION_ORDER: Formation[] = [
  'square',
  'line',
  'column',
  'skirmish',
  'wedge',
];

export const TacticsManualModal: React.FC<TacticsManualModalProps> = ({
  onClose,
}) => {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="쿼다군 전술 교범"
      onClick={onClose}
    >
      <div
        className="sheet-modal adf-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <h2 className="sheet-title">📖 쿼다 왕국군 전술 교범 (원작 규칙 안내)</h2>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <section style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
          <h3 style={{ margin: '0 0 4px', color: 'var(--brass-bright)', fontSize: '0.9rem' }}>
            1. 기본 필승 공식: 사격으로 사기 붕괴 → 중보병 종렬 돌격
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            이 게임에는 레벨업이 없습니다. 사기가 높은 적에게 무작정 백병전을 걸면 큰 피해를 입습니다.
            먼저 보병을 <b>횡렬 대열</b>로 바꿔 <b>사격/일제사격</b>으로 적 사기를 갈색·붉은색까지
            깎은 뒤, <b>중보병·용기병</b>을 <b>종렬 대열(백병 1.6×)</b>로 돌격시켜 마무리하세요.
          </p>
        </section>

        <section style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
          <h3 style={{ margin: '0 0 6px', color: 'var(--brass-bright)', fontSize: '0.9rem' }}>
            2. 5대 진형 계수표 (전환 시 AP 2 소모)
          </h3>
          <table className="matrix-table" style={{ background: 'var(--bg-panel-inset)', borderRadius: 4 }}>
            <thead>
              <tr>
                <th>진형</th>
                <th>백병공</th>
                <th>사격공</th>
                <th>측면방</th>
                <th>마법방</th>
                <th>주 용도</th>
              </tr>
            </thead>
            <tbody>
              {FORMATION_ORDER.map((f) => {
                const m = FORMATION_MODIFIERS[f];
                return (
                  <tr key={f} style={{ borderTop: '1px solid var(--steel-line)' }}>
                    <td style={{ color: 'var(--brass-bright)' }}>{m.shortName}</td>
                    <td>{m.attack.melee.toFixed(2)}</td>
                    <td>{m.attack.fire.toFixed(2)}</td>
                    <td>{m.defense.side.melee.toFixed(2)}</td>
                    <td>{m.defense.front.magic.toFixed(2)}</td>
                    <td style={{ textAlign: 'left', fontWeight: 400, fontSize: '0.72rem' }}>
                      {f === 'square' && '기본 균형 방어'}
                      {f === 'line' && '집중 사격·일제사격'}
                      {f === 'column' && '백병전 돌격 특화'}
                      {f === 'skirmish' && '마도병·사격 방어'}
                      {f === 'wedge' && '포위 돌파·측면 대응'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
          <h3 style={{ margin: '0 0 4px', color: 'var(--brass-bright)', fontSize: '0.9rem' }}>
            3. 원작 고유 핵심 규칙 5가지
          </h3>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)' }}>
            <li>
              <b>사단 지휘권(3칸 마름모)</b>: 사단 직영대대(★)로부터 3칸 이내면 명판에{' '}
              <b style={{ color: '#f5d442' }}>빨강+노랑 2줄 띠</b>가 표시되며 사단 지휘력 보너스가
              적용됩니다. 이탈 시 <b style={{ color: '#8cb7f5' }}>파랑+흰색 띠</b>(1.0 고정).
            </li>
            <li>
              <b>요격 사격(Overwatch)</b>: 턴 종료 시 사격 AP(보병 5, 기병 8)와 탄약을 남겨두면,
              적 턴에 전방 1칸(기병은 좌우 포함)으로 접근한 적에게 자동 사격합니다.
            </li>
            <li>
              <b>쿼다 정예 우위</b>: 쿼다군 보병은 사격 AP가 타국보다 1 적으며(5/6), <b>설원</b> 이동
              시에도 AP가 1 덜 소모됩니다.
            </li>
            <li>
              <b>마도병 6칸 마름모 사거리</b>: 1턴 충전 후 다음 턴에 전방 6칸 마름모 범위를 초토화합니다.
              단, 한 칸만 움직여도 충전이 해제되며 적 공격 한 방에 전멸하니 기병으로 암살하세요.
            </li>
            <li>
              <b>기병 후방 백병 불가</b>: 원작 그대로 보병·중보병은 기병의 후방에서 백병전을 걸 수
              없습니다.
            </li>
          </ul>
        </section>

        <section style={{ fontSize: '0.8rem', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
          <b style={{ color: 'var(--brass-bright)' }}>📱 전술 편의 기능 & 모바일 조작:</b>{' '}
          상단 <b>[부대]</b>에서 전체 편제표를 열어 즉시 이동하고, <b>[위협]</b>으로 적
          마도병(보라)·요격 사격(주황) 구역을 한눈에 확인하세요. 순수 이동 직후에는{' '}
          <b>[↺ 이동 취소]</b>로 AP를 복원할 수 있으며, 빈 타일을 탭하면 지형 방어·이동 비용이
          표시됩니다. 한 손가락 드래그로 지도 이동, 두 손가락 핀치로 확대/축소하며 2단계 탭으로
          실수 없이 명령을 내립니다.
        </section>

        <button className="adf-btn adf-btn-primary" onClick={onClose}>
          교범 닫기
        </button>
      </div>
    </div>
  );
};
