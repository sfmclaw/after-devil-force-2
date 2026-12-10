import React, { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BattleCutsceneModal } from './components/BattleCutsceneModal';
import { BattlefieldView } from './components/BattlefieldView';
import { BriefingModal } from './components/BriefingModal';
import { EventDialog } from './components/EventDialog';
import { MinimapModal } from './components/MinimapModal';
import { TacticsManualModal } from './components/TacticsManualModal';
import { TitleScreen } from './components/TitleScreen';
import { UnitInfoSheet } from './components/UnitInfoSheet';
import { getPortraitUrl } from './data/characters';
import { CAMPAIGN_STAGES, getStageById } from './data/stages';
import {
  changePlayerFacing,
  changePlayerFormation,
  chargePlayerMagic,
  createInitialTitleState,
  initStageState,
  loadSaveSlots,
  movePlayerUnit,
  performPlayerAttack,
  saveGameToSlot,
  setBattleSubMode,
  startEnemyPhase,
  startNextPlayerTurn,
  stepEnemyAi,
} from './engine/gameReducer';
import type {
  Battalion,
  BattleSubMode,
  CombatActionType,
  Direction,
  Formation,
  GameState,
  GridCoord,
  SaveSlotData,
} from './engine/types';

export const App: React.FC = () => {
  const [state, setState] = useState<GameState>(() => createInitialTitleState());
  const [saveSlots, setSaveSlots] = useState<Record<string, SaveSlotData>>(() =>
    loadSaveSlots()
  );
  const [infoUnit, setInfoUnit] = useState<Battalion | null>(null);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [cameraFocusTarget, setCameraFocusTarget] = useState<GridCoord | null>(
    null
  );

  const stage = getStageById(state.stageId);

  // 화면/페이즈에 따른 BGM 자동 전환
  useEffect(() => {
    soundEngine.setEnabled(state.settings.soundEnabled);
    soundEngine.setVolume(state.settings.bgmVolume);
    if (state.screen === 'title' || state.screen === 'opening' || state.screen === 'briefing') {
      soundEngine.playBgm('title');
    } else if (state.screen === 'stage_clear' || state.screen === 'campaign_ending') {
      soundEngine.playBgm('victory');
    } else if (state.screen === 'battle') {
      soundEngine.playBgm(state.phase === 'player' ? 'quauda' : 'enemy');
    }
  }, [state.screen, state.phase, state.settings.soundEnabled, state.settings.bgmVolume]);

  // 페이즈 전환 배너 자동 소거
  useEffect(() => {
    if (!state.phaseBanner) return;
    soundEngine.playSfx('phase');
    const timer = window.setTimeout(() => {
      setState((prev) => ({ ...prev, phaseBanner: null }));
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [state.phaseBanner]);

  // 적 페이즈 AI 순차 실행 루프 (대화/컷씬/배너가 없을 때 한 대대씩 실행)
  useEffect(() => {
    if (
      state.screen !== 'battle' ||
      state.phase !== 'enemy' ||
      state.activeCutscene ||
      state.activeDialogue ||
      state.phaseBanner
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setState((prev) => {
        const curStage = getStageById(prev.stageId);
        const { state: afterStep, done, combat } = stepEnemyAi(prev, curStage);
        if (combat) {
          soundEngine.playSfx(combat.actionType);
        }
        if (done) {
          const nextPlayerState = startNextPlayerTurn(afterStep, curStage);
          // 매 턴 시작 시 자동 저장
          saveGameToSlot('autosave', nextPlayerState, curStage.title);
          setSaveSlots(loadSaveSlots());
          return nextPlayerState;
        }
        return afterStep;
      });
    }, 360);

    return () => window.clearTimeout(timer);
  }, [
    state.screen,
    state.phase,
    state.activeCutscene,
    state.activeDialogue,
    state.phaseBanner,
    state.units,
  ]);

  const handleStartStage = useCallback((stageId: number) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    const targetStage = getStageById(stageId);
    setState((prev) =>
      initStageState(targetStage, prev.settings, prev.clearedStages, false)
    );
  }, []);

  const handleLoadSlot = useCallback((slot: SaveSlotData) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setState({
      ...slot.state,
      screen: 'battle',
      phaseBanner: {
        label: 'QUAUDA PHASE',
        subLabel: `TURN ${slot.state.turn} · 저장된 전장으로 복귀`,
        faction: 'quauda',
      },
    });
  }, []);

  const handleDialogueComplete = useCallback(() => {
    soundEngine.playSfx('click');
    setState((prev) => {
      const nextAction = prev.dialogueAfterAction;
      const base = {
        ...prev,
        activeDialogue: null,
        dialogueAfterAction: 'none' as const,
      };
      if (nextAction === 'briefing') {
        return { ...base, screen: 'briefing' };
      }
      if (nextAction === 'stage_clear') {
        return { ...base, screen: 'stage_clear' };
      }
      if (nextAction === 'game_over') {
        return { ...base, screen: 'game_over' };
      }
      if (nextAction === 'campaign_ending') {
        return { ...base, screen: 'campaign_ending' };
      }
      return base;
    });
  }, []);

  const handleStartBattle = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playSfx('phase');
    setState((prev) => {
      const next: GameState = {
        ...prev,
        screen: 'battle',
        battleSubMode: 'move',
        phaseBanner: {
          label: 'QUAUDA PHASE',
          subLabel: `TURN 1 · ${getStageById(prev.stageId).title}`,
          faction: 'quauda',
        },
      };
      saveGameToSlot('autosave', next, getStageById(prev.stageId).title);
      setSaveSlots(loadSaveSlots());
      return next;
    });
  }, []);

  const handleSelectUnit = useCallback(
    (unitId: string | null, autoMove = false) => {
      soundEngine.unlock();
      soundEngine.playSfx('click');
      setState((prev) => ({
        ...prev,
        selectedUnitId: unitId,
        battleSubMode: autoMove ? 'move' : 'idle',
        pendingTarget: null,
      }));
    },
    []
  );

  const handleSetSubMode = useCallback((mode: BattleSubMode) => {
    soundEngine.playSfx('click');
    setState((prev) => setBattleSubMode(prev, mode));
  }, []);

  const handleSetPendingTarget = useCallback((coord: GridCoord | null) => {
    if (coord) soundEngine.playSfx('click');
    setState((prev) => ({ ...prev, pendingTarget: coord }));
  }, []);

  const handleMoveUnit = useCallback((unitId: string, dest: GridCoord) => {
    soundEngine.playSfx('move');
    setState((prev) => {
      const curStage = getStageById(prev.stageId);
      const { state: next, overwatchCombat, depotDestroyedNow } = movePlayerUnit(
        prev,
        curStage,
        unitId,
        dest
      );
      if (depotDestroyedNow) soundEngine.playSfx('depot_boom');
      if (overwatchCombat) soundEngine.playSfx('fire');
      return next;
    });
  }, []);

  const handleAttackUnit = useCallback(
    (attackerId: string, defenderId: string, action: CombatActionType) => {
      soundEngine.playSfx(action);
      setState((prev) => {
        const curStage = getStageById(prev.stageId);
        const { state: next } = performPlayerAttack(
          prev,
          curStage,
          attackerId,
          defenderId,
          action
        );
        return next;
      });
    },
    []
  );

  const handleChangeFormation = useCallback(
    (unitId: string, formation: Formation) => {
      soundEngine.playSfx('formation');
      setState((prev) => changePlayerFormation(prev, unitId, formation));
    },
    []
  );

  const handleChangeFacing = useCallback(
    (unitId: string, facing: Direction) => {
      soundEngine.playSfx('click');
      setState((prev) => changePlayerFacing(prev, unitId, facing));
    },
    []
  );

  const handleChargeMagic = useCallback((unitId: string) => {
    soundEngine.playSfx('charge');
    setState((prev) => chargePlayerMagic(prev, unitId));
  }, []);

  const handleEndPlayerTurn = useCallback(() => {
    soundEngine.playSfx('phase');
    setState((prev) => startEnemyPhase(prev));
  }, []);

  const handleSaveManual = useCallback(() => {
    soundEngine.playSfx('click');
    saveGameToSlot('slot1', state, stage.title);
    setSaveSlots(loadSaveSlots());
  }, [state, stage.title]);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        soundEnabled: !prev.settings.soundEnabled,
      },
    }));
  }, []);

  const handleToggleAura = useCallback(() => {
    soundEngine.playSfx('click');
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        showCommandAura: !prev.settings.showCommandAura,
      },
    }));
  }, []);

  const handleToggleCutsceneSpeed = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        cutsceneSpeed: prev.settings.cutsceneSpeed === 1 ? 2 : 1,
      },
    }));
  }, []);

  const handleFinishCutscene = useCallback(() => {
    setState((prev) => ({ ...prev, activeCutscene: null }));
  }, []);

  return (
    <>
      {state.screen === 'title' && (
        <TitleScreen
          clearedStages={state.clearedStages}
          saveSlots={saveSlots}
          soundEnabled={state.settings.soundEnabled}
          onStartNewGame={() => handleStartStage(1)}
          onStartStage={handleStartStage}
          onLoadSlot={handleLoadSlot}
          onOpenManual={() => setShowManual(true)}
          onToggleSound={handleToggleSound}
        />
      )}

      {(state.screen === 'opening' ||
        state.screen === 'briefing' ||
        state.screen === 'battle') && (
        <BattlefieldView
          state={state}
          stage={stage}
          onSelectUnit={handleSelectUnit}
          onSetSubMode={handleSetSubMode}
          onSetPendingTarget={handleSetPendingTarget}
          onMoveUnit={handleMoveUnit}
          onAttackUnit={handleAttackUnit}
          onChangeFormation={handleChangeFormation}
          onChangeFacing={handleChangeFacing}
          onChargeMagic={handleChargeMagic}
          onEndPlayerTurn={handleEndPlayerTurn}
          onOpenUnitInfo={(u) => setInfoUnit(u)}
          onOpenMinimap={() => setShowMinimap(true)}
          onOpenManual={() => setShowManual(true)}
          onSaveManual={handleSaveManual}
          onToggleSound={handleToggleSound}
          onToggleAura={handleToggleAura}
          onBackToTitle={() => {
            setSaveSlots(loadSaveSlots());
            setState((prev) => ({ ...prev, screen: 'title', activeDialogue: null, activeCutscene: null }));
          }}
          cameraFocusTarget={cameraFocusTarget}
        />
      )}

      {/* 스테이지 클리어 화면 */}
      {state.screen === 'stage_clear' && (
        <div className="modal-backdrop">
          <div className="ending-panel adf-panel">
            <div className="title-eyebrow">STAGE CLEAR · 작전 승리</div>
            <h2 className="sheet-title" style={{ fontSize: '1.4rem' }}>
              {stage.chapterLabel} 〈{stage.title}〉 승리!
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              {state.resultMessage}
            </p>
            <div style={{ fontSize: '0.82rem', color: 'var(--brass-bright)' }} className="tabular">
              경과 턴: {state.turn}턴 · 적 대대 격멸: {state.enemyKilledCount} · 아군 손실:{' '}
              {state.playerLostCount}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 8 }}>
              <button
                className="adf-btn"
                onClick={() => setState((prev) => ({ ...prev, screen: 'title' }))}
              >
                타이틀로
              </button>
              {stage.id < CAMPAIGN_STAGES.length && (
                <button
                  id="btn-next-stage"
                  className="adf-btn adf-btn-gold"
                  onClick={() => handleStartStage(stage.id + 1)}
                >
                  제{stage.id + 1}장으로 진군 ▶
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 패배 화면 */}
      {state.screen === 'game_over' && (
        <div className="modal-backdrop">
          <div className="ending-panel adf-panel">
            <div className="title-eyebrow" style={{ color: '#ff8a8a' }}>
              MISSION FAILED · 작전 실패
            </div>
            <h2 className="sheet-title" style={{ fontSize: '1.35rem', color: '#ff9c9c' }}>
              {stage.chapterLabel} 〈{stage.title}〉 패배
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              {state.resultMessage}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 8 }}>
              <button
                className="adf-btn"
                onClick={() => setState((prev) => ({ ...prev, screen: 'title' }))}
              >
                타이틀로
              </button>
              <button
                id="btn-retry-stage"
                className="adf-btn adf-btn-primary"
                onClick={() =>
                  setState((prev) =>
                    initStageState(stage, prev.settings, prev.clearedStages, true)
                  )
                }
              >
                ↺ 이 스테이지 재도전
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5장 최종 완결 에필로그 엔딩 */}
      {state.screen === 'campaign_ending' && (
        <div className="modal-backdrop">
          <div className="ending-panel adf-panel">
            <div className="title-eyebrow">EPILOGUE · 월명력 217년 겨울</div>
            <h2 className="sheet-title" style={{ fontSize: '1.45rem' }}>
              철의 요람, 북방의 맹주
            </h2>
            <div className="title-cast-strip" style={{ margin: '4px auto' }}>
              {['cassis', 'esk', 'ryudas', 'kariut', 'risina', 'radus'].map((id) => (
                <div key={id} className="title-cast-card">
                  <img src={getPortraitUrl(id)} alt={id} />
                </div>
              ))}
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '0.86rem',
                lineHeight: 1.72,
                color: 'var(--text-primary)',
                textAlign: 'left',
              }}
            >
              아크로디아 관문 대평원에서 라울과 코넬 양대 강대국의 원정 사령부를 동시에
              격파한 쿼다 왕국은 마침내 수백 년간 이어진 불평등 조약을 폐기하고,
              아대륙 훠리스의 당당한 완전 자주 독립국으로 인정받았다.
              <br />
              <br />
              선왕 시시스 쿼다의 암살 진상이 백일하에 드러난 뒤, 젊은 국왕 카시스 9세와
              희대의 참모 에스크 건블레이드, 그리고 시시스의 뜻을 이은 젊은 사단장들은
              새벽빛이 드리운 콰이러스 성벽 위에 나란히 섰다. 훗날 역사가들은 이날을
              “미치광이 왕의 후계자가 북방의 철의 요람을 완성한 날”로 기록했다.
            </p>
            <button
              className="adf-btn adf-btn-gold"
              onClick={() => setState((prev) => ({ ...prev, screen: 'title' }))}
            >
              ★ 캠페인 완결 · 타이틀로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* 작전 브리핑 모달 */}
      {state.screen === 'briefing' && (
        <BriefingModal
          stage={stage}
          onStartBattle={handleStartBattle}
          onBackToTitle={() => setState((prev) => ({ ...prev, screen: 'title' }))}
        />
      )}

      {/* 2.5D 다수 병사 대대 전투 컷씬 (대화보다 먼저 재생) */}
      {state.activeCutscene && (
        <BattleCutsceneModal
          combat={state.activeCutscene}
          speed={state.settings.cutsceneSpeed}
          onToggleSpeed={handleToggleCutsceneSpeed}
          onFinish={handleFinishCutscene}
        />
      )}

      {/* 이벤트 회화창 (컷씬 종료 후 표시) */}
      {!state.activeCutscene && state.activeDialogue && (
        <EventDialog
          lines={state.activeDialogue}
          onComplete={handleDialogueComplete}
        />
      )}

      {/* 페이즈 전환 배너 */}
      {state.phaseBanner && !state.activeDialogue && !state.activeCutscene && (
        <div className="phase-banner-overlay" aria-live="polite">
          <div
            className={`phase-banner-box ${state.phaseBanner.faction === 'quauda' ? 'player' : 'enemy'}`}
          >
            <div className="phase-banner-title">{state.phaseBanner.label}</div>
            <div className="phase-banner-sub">{state.phaseBanner.subLabel}</div>
          </div>
        </div>
      )}

      {/* 원작 5색 2×3 행렬 부대 정보 모달 */}
      {infoUnit && (
        <UnitInfoSheet
          unit={
            state.units.find((u) => u.id === infoUnit.id) ?? infoUnit
          }
          allUnits={state.units}
          grid={state.grid}
          onClose={() => setInfoUnit(null)}
        />
      )}

      {/* 전체 전략 미니맵 */}
      {showMinimap && (
        <MinimapModal
          grid={state.grid}
          units={state.units}
          selectedUnitId={state.selectedUnitId}
          onJumpToTile={(c) => setCameraFocusTarget({ ...c })}
          onClose={() => setShowMinimap(false)}
        />
      )}

      {/* 전술 교범 모달 */}
      {showManual && <TacticsManualModal onClose={() => setShowManual(false)} />}
    </>
  );
};

export default App;
