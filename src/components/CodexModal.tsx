import React, { useMemo, useState } from 'react';
import { CHARACTERS, getPortraitUrl } from '../data/characters';
import {
  FACTION_META,
  FORMATION_MODIFIERS,
  UNIT_CLASS_SPECS,
} from '../engine/constants';
import type { Faction, Formation, UnitClass } from '../engine/types';
import { BATTLE_UNIT_SPRITE_URLS } from '../renderer/assetRegistry';

interface CodexModalProps {
  onClose: () => void;
}

const CHARACTER_ORDER = [
  'cassis',
  'sisis',
  'esk',
  'edius',
  'partia',
  'ryudas',
  'kariut',
  'risina',
  'radus',
  'krebs',
  'gerda',
  'lirina',
  'officer_quauda',
  'sible',
  'conrat',
  'neyuf',
  'byle',
  'enri',
  'officer_raul',
  'baldus',
  'arkas',
  'vargas',
  'officer_cornell',
];

const CLASS_ORDER: UnitClass[] = [
  'infantry',
  'heavy_infantry',
  'cavalry',
  'dragoon',
  'mage',
];

const FORMATION_ORDER: Formation[] = [
  'square',
  'line',
  'column',
  'skirmish',
  'wedge',
];

const CHRONICLE = [
  {
    era: '월명력 200~215년',
    title: '미치광이 왕 시시스 8세의 군제 개혁과 용병 외화',
    body: '아대륙 훠리스 중앙의 산악 소국 쿼다는 자원도 산업도 빈약했으나, 선왕 시시스 쿼다 8세가 스스로 용병 사단을 이끌고 전장을 누비며 서방 라울과 동방 코넬의 선진 화기·기계 산업을 도입했다. 그는 류더스·카리우트·리시너 등 재능 있는 젊은 지휘관들을 발탁해 소수 정예 군대를 육성했다.',
  },
  {
    era: '월명력 216년 초봄 (원작 프롤로그)',
    title: '시시스 선왕 폭사 사건과 카시스 9세의 귀환',
    body: '선왕 시시스가 병기공장 시찰 중 의문의 폭발 사고로 급서하자, 종주국 라울 연합왕국은 쿼다 병합을 명분으로 대군을 일으켰다. 라울에 볼모로 유학 중이던 15세 왕자 카시스는 크랩스·라듀스 등의 구출로 귀국하여 즉위했고, 망국 이에루나 출신의 천재 참모 에스크 건블레이드와 함께 제2차 독립전쟁을 시작했다.',
  },
  {
    era: '월명력 216년 봄~겨울 (원작 1~7장)',
    title: '벨츠성 탈환부터 수도 콰이러스 방위전 승리까지',
    body: '벨츠성 기습 점령, 리시너 용기병대의 라울 제5군단 병참선 파괴, 폭우 속 아스틸 전선 방어, 그리고 마그너스 제2사단장의 장렬한 희생 끝에 카시스 국왕은 직접 제2사단을 이끌고 수도 콰이러스 성문 앞에서 라울 제2군단 총공세를 격퇴하며 기적의 방위전 승리를 거두었다.',
  },
  {
    era: '월명력 217년 초봄~초겨울 (본편 제1~5장)',
    title: '《철의 요람과 북방의 검》 — 완전 독립을 향한 5대 전역',
    body: '콰이러스 승리 반년 뒤, 남부 벨츠성 재공략(1장)으로 반격의 포문을 연 쿼다는 동방 2000년 대국 코넬 제국과 구군부 포러스파 잔당(바르가스)의 암살 공모를 포착한다. 루벨 설원 보급선 유격(2장), 아스틸 철교 폭우 방어전(3장), 크로노스 고대 유적에서 흑막 발더스 카인 격멸(4장)을 거쳐, 아크로디아 관문 대평원 삼국 회전(최종장)에서 완전 자주 독립을 쟁취한다.',
  },
];

export const CodexModal: React.FC<CodexModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'characters' | 'tactics' | 'chronicle'>('characters');
  const [factionFilter, setFactionFilter] = useState<'all' | Faction>('all');
  const [selectedId, setSelectedId] = useState<string>('cassis');
  const [showEpilogueNote, setShowEpilogueNote] = useState(false);

  const filteredChars = useMemo(() => {
    return CHARACTER_ORDER.map((id) => CHARACTERS[id]).filter(
      (c) => c && (factionFilter === 'all' || c.faction === factionFilter)
    );
  }, [factionFilter]);

  const selected = CHARACTERS[selectedId] ?? CHARACTERS['cassis'];
  const factionMeta = FACTION_META[selected.faction];
  const sampleShout =
    selected.battleShouts?.grenade ??
    selected.battleShouts?.magic ??
    selected.battleShouts?.volley ??
    selected.battleShouts?.melee ??
    null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="아대륙 훠리스 군사 연감 및 인물 도감"
      onClick={onClose}
    >
      <div
        className="sheet-modal adf-panel codex-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">📚 아대륙 훠리스 군사 연감 & 인물 도감</h2>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              원작 《애프터 데빌포스》(1998) 고증 23인 OVA 셀화 초상 · 5대 병과/진형 · 공식 연대기
            </div>
          </div>
          <button
            id="btn-close-codex"
            className="icon-btn"
            style={{ padding: '4px 11px', flexShrink: 0 }}
            onClick={onClose}
          >
            닫기 ✕
          </button>
        </div>

        {/* 상단 3개 메인 탭 */}
        <div className="codex-tabs" role="tablist">
          <button
            id="btn-codex-tab-chars"
            role="tab"
            aria-selected={tab === 'characters'}
            className={`codex-tab ${tab === 'characters' ? 'active' : ''}`}
            onClick={() => setTab('characters')}
          >
            인물 도감 (23인)
          </button>
          <button
            id="btn-codex-tab-tactics"
            role="tab"
            aria-selected={tab === 'tactics'}
            className={`codex-tab ${tab === 'tactics' ? 'active' : ''}`}
            onClick={() => setTab('tactics')}
          >
            병과 · 진형 백과
          </button>
          <button
            id="btn-codex-tab-chronicle"
            role="tab"
            aria-selected={tab === 'chronicle'}
            className={`codex-tab ${tab === 'chronicle' ? 'active' : ''}`}
            onClick={() => setTab('chronicle')}
          >
            훠리스 전사 연표
          </button>
        </div>

        {/* 탭 1: 23인 인물 도감 */}
        {tab === 'characters' && (
          <div className="codex-char-layout">
            {/* 진영 필터 */}
            <div className="codex-filter-row">
              {(
                [
                  { id: 'all', label: '전체 (23)' },
                  { id: 'quauda', label: '쿼다 왕국 (13)' },
                  { id: 'raul', label: '라울 연합 (6)' },
                  { id: 'cornell', label: '코넬 제국 (4)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  className={`codex-filter-pill ${factionFilter === f.id ? 'active' : ''}`}
                  onClick={() => {
                    setFactionFilter(f.id);
                    const first = CHARACTER_ORDER.map((id) => CHARACTERS[id]).find(
                      (c) => c && (f.id === 'all' || c.faction === f.id)
                    );
                    if (first) {
                      setSelectedId(first.id);
                      setShowEpilogueNote(false);
                    }
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* 선택 인물 상세 카드 */}
            <div className="codex-detail-card">
              <div
                className="codex-detail-portrait"
                style={{ borderColor: factionMeta.primaryColor }}
              >
                <img src={getPortraitUrl(selected.id)} alt={selected.name} />
              </div>
              <div className="codex-detail-body">
                <div className="codex-detail-head">
                  <strong className="codex-detail-name">{selected.name}</strong>
                  <span className={`dialogue-faction-tag faction-${selected.faction}`}>
                    {factionMeta.shortName}
                  </span>
                </div>
                <div className="codex-detail-title">{selected.title}</div>
                <p className="codex-detail-bio">{selected.bio}</p>
                {sampleShout && (
                  <div className="codex-detail-shout">“{sampleShout}”</div>
                )}

                {selected.epilogue && (
                  <div className="codex-epilogue-wrap">
                    <button
                      className="codex-epilogue-toggle"
                      onClick={() => setShowEpilogueNote((v) => !v)}
                    >
                      {showEpilogueNote ? '📜 전후 기록 접기 ▲' : '📜 전후 행적 기록 열람 ▼'}
                    </button>
                    {showEpilogueNote && (
                      <div className="codex-epilogue-box">{selected.epilogue}</div>
                    )}
                  </div>
                )}

                <div className="codex-mini-matrices tabular">
                  <div className="codex-mini-box div">
                    <span>사단 지휘력</span>
                    <small>
                      공 {selected.divisionStats.meleeAtk.toFixed(2)} /{' '}
                      {selected.divisionStats.fireAtk.toFixed(2)} /{' '}
                      {selected.divisionStats.magicAtk.toFixed(2)} · 방{' '}
                      {selected.divisionStats.meleeDef.toFixed(2)} /{' '}
                      {selected.divisionStats.fireDef.toFixed(2)} /{' '}
                      {selected.divisionStats.magicDef.toFixed(2)}
                    </small>
                  </div>
                  <div className="codex-mini-box bat">
                    <span>대대 지휘력</span>
                    <small>
                      공 {selected.battalionStats.meleeAtk.toFixed(2)} /{' '}
                      {selected.battalionStats.fireAtk.toFixed(2)} /{' '}
                      {selected.battalionStats.magicAtk.toFixed(2)} · 방{' '}
                      {selected.battalionStats.meleeDef.toFixed(2)} /{' '}
                      {selected.battalionStats.fireDef.toFixed(2)} /{' '}
                      {selected.battalionStats.magicDef.toFixed(2)}
                    </small>
                  </div>
                </div>
              </div>
            </div>

            {/* 23인 초상화 그리드 갤러리 */}
            <div className="codex-grid">
              {filteredChars.map((ch) => {
                const isSel = ch.id === selected.id;
                const fm = FACTION_META[ch.faction];
                return (
                  <button
                    key={ch.id}
                    id={`btn-codex-char-${ch.id}`}
                    className={`codex-thumb-card ${isSel ? 'selected' : ''}`}
                    style={{ borderColor: isSel ? 'var(--brass-bright)' : fm.primaryColor }}
                    onClick={() => {
                      setSelectedId(ch.id);
                      setShowEpilogueNote(false);
                    }}
                  >
                    <img src={getPortraitUrl(ch.id)} alt={ch.name} />
                    <span>{ch.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 탭 2: 병과 · 진형 백과 */}
        {tab === 'tactics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="codex-section-title">
              5대 병과 × 3국 3D 프리렌더링 병사 미니어처 도감
            </div>
            <div className="codex-unit-gallery">
              {CLASS_ORDER.map((cls) => {
                const s = UNIT_CLASS_SPECS[cls];
                return (
                  <div key={cls} className="codex-unit-card">
                    <div className="codex-unit-card-head">
                      <strong>{s.name}</strong>
                      <span className="tabular">
                        AP {s.baseAp} · 탄약 {s.baseAmmo}
                      </span>
                    </div>
                    <div className="codex-sprite-trio">
                      {(['quauda', 'raul', 'cornell'] as const).map((fac) => (
                        <div key={fac} className={`codex-sprite-cell faction-${fac}`}>
                          <img
                            src={BATTLE_UNIT_SPRITE_URLS[`${fac}_${cls}`]}
                            alt={`${FACTION_META[fac].shortName} ${s.name}`}
                          />
                          <span>{FACTION_META[fac].shortName}</span>
                        </div>
                      ))}
                    </div>
                    <div className="codex-unit-card-desc">
                      {cls === 'infantry' && '전천후 주력 · 사격 AP 쿼다 5 / 타국 6 · 건재 시 기병 정면 돌격 저지'}
                      {cls === 'heavy_infantry' && '백병 최강 · 저사기 버팀 우수 · 성채/철교 방어 및 강반격의 핵심'}
                      {cls === 'cavalry' && '좌우 사격 · 마도병·측후방 기습 특화 · 건재한 보병 정면 돌격 불리'}
                      {cls === 'dragoon' && '18AP 고속 기동 · 척탄 5회(반격 불가) · 3연속 돌격'}
                      {cls === 'mage' && '1턴 충전 · 전방 6칸 마름모 광역 포격 · 산개 진형으로 대응'}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="codex-section-title">5대 진형 대형 도식 및 정면/측면/후방 배율</div>
            <div className="codex-formation-strip">
              {(
                [
                  { id: 'square', pts: [[14,12],[28,12],[42,12],[14,22],[28,22],[42,22],[14,32],[28,32],[42,32]] },
                  { id: 'line', pts: [[6,16],[17,16],[28,16],[39,16],[50,16],[12,28],[23,28],[34,28],[45,28]] },
                  { id: 'column', pts: [[21,9],[35,9],[21,18],[35,18],[21,27],[35,27],[21,36],[35,36]] },
                  { id: 'skirmish', pts: [[8,12],[28,9],[48,14],[18,24],[39,23],[10,35],[29,34],[47,36]] },
                  { id: 'wedge', pts: [[28,9],[21,18],[35,18],[14,27],[28,27],[42,27],[8,36],[21,36],[35,36],[48,36]] },
                ] as const
              ).map((fd) => {
                const m = FORMATION_MODIFIERS[fd.id];
                return (
                  <div key={fd.id} className="codex-form-card">
                    <svg viewBox="0 0 56 44" aria-hidden="true">
                      <polygon points="28,2 32,6 24,6" fill="#ecd08c" />
                      {fd.pts.map(([x, y], i) => (
                        <circle key={i} cx={x} cy={y} r="2.6" fill="#5da6ff" stroke="#e9d295" strokeWidth="0.7" />
                      ))}
                    </svg>
                    <strong>{m.shortName}</strong>
                    <small className="tabular">
                      백{m.attack.melee.toFixed(1)} 사{m.attack.fire.toFixed(1)}
                    </small>
                  </div>
                );
              })}
            </div>

            <table className="matrix-table" style={{ background: 'var(--bg-panel-inset)', borderRadius: 5 }}>
              <thead>
                <tr>
                  <th>진형</th>
                  <th>백병공</th>
                  <th>사격공</th>
                  <th>정면방</th>
                  <th>측면방</th>
                  <th>후방방</th>
                  <th>마법방</th>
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
                      <td>{m.defense.front.melee.toFixed(2)}</td>
                      <td>{m.defense.side.melee.toFixed(2)}</td>
                      <td>{m.defense.rear.melee.toFixed(2)}</td>
                      <td>{m.defense.front.magic.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="codex-tip-box">
              <b>★ 성채 보급 & 패주 수습 규칙:</b> 아군 대대가 <b>성채(Castle)</b> 타일 위에서 다음 턴을 맞이하면
              탄약이 <b>+20발</b> 자동 보급되고 사기가 추가 회복되며, 사기 0 패주 대대도 사단 직영(3칸)이나 성채 안에서 다시 전열을 수습할 수 있습니다.
            </div>
          </div>
        )}

        {/* 탭 3: 아대륙 훠리스 전사 연표 */}
        {tab === 'chronicle' && (
          <div className="chronicle-list">
            {CHRONICLE.map((item, idx) => (
              <article key={idx} className="chronicle-card">
                <div className="chronicle-era">{item.era}</div>
                <h3 className="chronicle-title">{item.title}</h3>
                <p className="chronicle-body">{item.body}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
