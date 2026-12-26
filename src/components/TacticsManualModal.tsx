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
          <button id="btn-close-manual" className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <section style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
          <h3 style={{ margin: '0 0 4px', color: 'var(--brass-bright)', fontSize: '0.9rem' }}>
            1. 기본 필승 공식: 사격으로 사기 붕괴 → 중보병 종렬 돌격
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            이 게임에는 레벨업이 없습니다. 사기가 높은 적에게 무작정 백병전을 걸면 큰 반격 피해를 입습니다.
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
            3. 원작 고유 핵심 규칙 8가지
          </h3>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)' }}>
            <li>
              <b>사단 지휘권(3칸 마름모)</b>: 사단 직영대대(★)로부터 3칸 이내면 명판에{' '}
              <b style={{ color: '#f5d442' }}>빨강+노랑 2줄 띠</b>와 황금 지휘 연결선이 표시되며
              사단 지휘력 보너스가 적용됩니다. 이탈 시 <b style={{ color: '#8cb7f5' }}>파랑+흰색 띠</b>(1.0 고정).
            </li>
            <li>
              <b>사기 0(패주) 수습 규칙</b>: 원작 정통·미치광이 왕 난이도에서 사기가 <b>0</b>으로 무너진
              부대는 스스로 회복하지 못하며, 반드시 <b>소속 사단 직영 3칸 지휘권</b> 또는 <b>성채</b> 안에서만 전열을 수습합니다.
            </li>
            <li>
              <b>기병 정면 돌격 불리 & 후방 면제</b>: 사기 50 이상 건재한 보병·중보병 정면에 기병이 무모하게
              백병 돌격하면 적 사기는 1~3밖에 깎이지 않고 큰 반격을 입습니다. 반대로 보병은 기병의 후방에서 백병전을 걸 수 없습니다.
            </li>
            <li>
              <b>요격 사격(Overwatch)</b>: 턴 종료 시 사격 AP(보병 5, 기병 8)와 탄약을 남겨두면
              부대 좌상단에 <b style={{ color: '#5be8df' }}>청록 요격 링</b>이 켜지며, 적 턴에 전방 1칸(기병은 좌우 포함)으로 접근한 적에게 자동 사격합니다.
            </li>
            <li>
              <b>성채 탄약 보급</b>: 아군 부대가 <b>성채(Castle)</b> 타일 위에서 다음 턴을 맞이하면
              탄약 <b>+20발</b>이 자동 보급되고 사기가 <b>+4</b> 추가 회복됩니다.
            </li>
            <li>
              <b>쿼다 정예 우위</b>: 쿼다군 보병은 사격 AP가 타국보다 1 적으며(5/6), <b>설원</b> 이동
              시에도 AP가 1 덜 소모됩니다.
            </li>
            <li>
              <b>마도병 6칸 마름모 사거리</b>: 1턴 충전 후 다음 턴에 전방 6칸 마름모 범위를 초토화합니다.
              적 AI 역시 아군 마도 포격을 경계해 <b>산개 대열</b>로 대응하니 기병과의 협공이 중요합니다.
            </li>
            <li>
              <b>3단계 난이도 & 보조 전술 특무(✦)</b>: <b>전략가 표준 / 원작 정통 / 미치광이 왕(극한)</b> 중 선택할 수 있으며, 각 장의 보조 특무를 달성하면 S/A 등급 기준 턴에 <b>+1턴 여유</b>가 부여됩니다.
            </li>
          </ul>
        </section>

        <section style={{ fontSize: '0.79rem', lineHeight: 1.56, color: 'var(--text-secondary)' }}>
          <b style={{ color: 'var(--brass-bright)' }}>📱 조감 카메라 · 모바일 & 데스크톱 조작:</b>{' '}
          좌하단 <b>[광역 / 표준 / 근접]</b>과 <b>[쿼터뷰 ↔ 고각조감]</b>으로 전장 전체를 자유롭게 내려다보세요.
          순수 이동 직후에는 <b>[↺ 이동 취소]</b>로 AP를 복원할 수 있으며, 메뉴(☰)에서 <b>고화질 HD/표준 절전</b> 전환 및 <b>수동 3슬롯 저장</b>이 가능합니다.
          <div style={{ marginTop: 4, color: 'var(--text-muted)', fontSize: '0.73rem' }}>
            데스크톱 단축키: <b>Tab</b> 다음 부대 · <b>1/2/3</b> 광역/표준/근접 · <b>P</b> 고각조감 · <b>M</b> 미니맵 · <b>R</b> 편제표 · <b>Z</b> 이동취소 · <b>Esc</b> 취소/닫기
          </div>
        </section>

        <button className="adf-btn adf-btn-primary" onClick={onClose}>
          교범 닫기
        </button>
      </div>
    </div>
  );
};
