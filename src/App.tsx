import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BattleCutsceneModal } from './components/BattleCutsceneModal';
import { BattlefieldView } from './components/BattlefieldView';
import { BriefingModal } from './components/BriefingModal';
import { CampaignMapScreen } from './components/CampaignMapScreen';
import { CodexModal } from './components/CodexModal';
import { EventDialog } from './components/EventDialog';
import { LoadingScreen } from './components/LoadingScreen';
import { MinimapModal } from './components/MinimapModal';
import { SaveSlotModal } from './components/SaveSlotModal';
import { TacticsManualModal } from './components/TacticsManualModal';
import { TitleScreen } from './components/TitleScreen';
import { UnitInfoSheet } from './components/UnitInfoSheet';
import { UnitRosterModal } from './components/UnitRosterModal';
import { CHARACTERS, getPortraitUrl } from './data/characters';
import { TITLE_BG_URL } from './data/portraitAssets';
import { CAMPAIGN_STAGES, getStageById } from './data/stages';
import {
  changePlayerFacing,
  changePlayerFormation,
  chargePlayerMagic,
  createInitialTitleState,
  DEFAULT_SETTINGS,
  deleteSaveSlot,
  initStageState,
  loadSaveSlots,
  movePlayerUnit,
  performPlayerAttack,
  saveGameToSlot,
  saveSettings,
  setBattleSubMode,
  startEnemyPhase,
  startNextPlayerTurn,
  stepEnemyAi,
  undoLastPlayerMove,
} from './engine/gameReducer';
import type {
  Battalion,
  BattleSubMode,
  CombatActionType,
  DifficultyMode,
  Direction,
  FieldPopup,
  Formation,
  GameState,
  GridCoord,
  MoveAnimationState,
  SaveSlotData,
  StageGrade,
} from './engine/types';
import {
  getStageSceneUrl,
  preloadCoreAssets,
  prewarmSecondaryAssets,
  type PreloadProgress,
} from './renderer/assetRegistry';

const GRADE_DESC: Record<StageGrade, string> = {
  S: '전설의 북방 지휘관 · 무손실 신속 승리',
  A: '정예 사단장의 승리 · 훌륭한 전술 지휘',
  B: '치열한 격전 돌파 · 작전 목표 달성',
  C: '결사 항전 승리 · 큰 희생 끝에 거둔 승전',
};

const DIFF_CLEAR_LABEL: Record<DifficultyMode, string> = {
  strategist: '전략가 표준',
  classic: '원작 정통',
  mad_king: '🔥 미치광이 왕 (극한)',
};

const EPILOGUE_HERO_IDS = [
  'cassis',
  'esk',
  'partia',
  'edius',
  'ryudas',
  'kariut',
  'risina',
  'radus',
  'krebs',
  'gerda',
  'lirina',
  'neyuf',
  'sible',
  'arkas',
] as const;

export const App: React.FC = () => {
  const [assetsReady, setAssetsReady] = useState(false);
  const [preloadProgress, setPreloadProgress] = useState<PreloadProgress>({
    loaded: 0,
    total: 1,
    percent: 0,
    stageLabel: '고화질 전장 에셋 초기화 중...',
  });
  const [state, setState] = useState<GameState>(() => createInitialTitleState());
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  const [saveSlots, setSaveSlots] = useState<Record<string, SaveSlotData>>(() =>
    loadSaveSlots()
  );
  const [infoUnit, setInfoUnit] = useState<Battalion | null>(null);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [showSaves, setShowSaves] = useState(false);
  const [cameraFocusTarget, setCameraFocusTarget] = useState<GridCoord | null>(
    null
  );
  const [moveAnim, setMoveAnim] = useState<MoveAnimationState | null>(null);
  const [fieldPopups, setFieldPopups] = useState<FieldPopup[]>([]);
  const [enemyMarching, setEnemyMarching] = useState(false);
  const enemyCutsceneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (enemyCutsceneTimerRef.current !== null) {
        window.clearTimeout(enemyCutsceneTimerRef.current);
        enemyCutsceneTimerRef.current = null;
      }
    };
  }, []);

  // 부팅 시 3D 병사·지형 텍스처·랜드마크·핵심 OVA 배경 사전 디코딩
  useEffect(() => {
    let active = true;
    void preloadCoreAssets((p) => {
      if (active) setPreloadProgress(p);
    }).then(() => {
      if (!active) return;
      setAssetsReady(true);
      prewarmSecondaryAssets();
    });
    return () => {
      active = false;
    };
  }, []);

  // 사용자 환경설정 변경 시 자동 영속 저장
  useEffect(() => {
    saveSettings(state.settings);
  }, [state.settings]);

  // 글로벌 ESC 키로 열려 있는 최상위 모달 닫기
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showSaves) {
        setShowSaves(false);
      } else if (infoUnit) {
        setInfoUnit(null);
      } else if (showRoster) {
        setShowRoster(false);
      } else if (showMinimap) {
        setShowMinimap(false);
      } else if (showCodex) {
        setShowCodex(false);
      } else if (showManual) {
        setShowManual(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSaves, infoUnit, showRoster, showMinimap, showCodex, showManual]);

  const stage = getStageById(state.stageId);

  const spawnFieldPopup = useCallback((x: number, y: number, text: string, color: string) => {
    const id = `pop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const popup: FieldPopup = {
      id,
      x,
      y,
      text,
      color,
      createdAt: performance.now(),
    };
    setFieldPopups((prev) => [...prev.slice(-6), popup]);
    window.setTimeout(() => {
      setFieldPopups((prev) => prev.filter((p) => p.id !== id));
    }, 1350);
  }, []);

  const triggerMoveAnimation = useCallback((unitId: string, path: GridCoord[]) => {
    if (path.length < 2) return;
    const durationMs = Math.min(540, Math.max(200, (path.length - 1) * 145));
    const anim: MoveAnimationState = {
      unitId,
      path,
      startedAt: performance.now(),
      durationMs,
    };
    setMoveAnim(anim);
    window.setTimeout(() => {
      setMoveAnim((cur) => (cur?.startedAt === anim.startedAt ? null : cur));
    }, durationMs + 60);
  }, []);

  // 화면/페이즈/장별 BGM 자동 전환 (6트랙 4성부 군악) + 승패 팡파레
  useEffect(() => {
    soundEngine.setEnabled(state.settings.soundEnabled);
    soundEngine.setVolume(state.settings.bgmVolume);
    if (state.screen === 'title') {
      soundEngine.playBgm('title');
    } else if (
      state.screen === 'campaign_map' ||
      state.screen === 'opening' ||
      state.screen === 'briefing'
    ) {
      soundEngine.playBgm('briefing');
    } else if (
      state.screen === 'stage_clear' ||
      state.screen === 'campaign_ending'
    ) {
      soundEngine.playBgm('victory');
      soundEngine.playSfx('victory_fanfare');
    } else if (state.screen === 'game_over') {
      soundEngine.playBgm('none');
      soundEngine.playSfx('defeat_bell');
    } else if (state.screen === 'battle') {
      if (state.phase === 'enemy') {
        soundEngine.playBgm('enemy');
      } else {
        soundEngine.playBgm(state.stageId >= 4 ? 'boss' : 'quauda');
      }
    }
  }, [
    state.screen,
    state.phase,
    state.stageId,
    state.settings.soundEnabled,
    state.settings.bgmVolume,
  ]);

  // 페이즈 전환 배너 자동 소거
  useEffect(() => {
    if (!state.phaseBanner) return;
    soundEngine.playSfx('phase');
    const timer = window.setTimeout(() => {
      setState((prev) => ({ ...prev, phaseBanner: null }));
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [state.phaseBanner]);

  // 적 페이즈 AI 순차 실행 루프 (React 18 배칭 안전화: stateRef 기반 동기 계산 후 상태 반영)
  useEffect(() => {
    if (
      state.screen !== 'battle' ||
      state.phase !== 'enemy' ||
      state.activeCutscene ||
      state.activeDialogue ||
      state.phaseBanner ||
      enemyMarching
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const prev = stateRef.current;
      if (
        prev.screen !== 'battle' ||
        prev.phase !== 'enemy' ||
        prev.activeCutscene ||
        prev.activeDialogue ||
        prev.phaseBanner
      ) {
        return;
      }

      const curStage = getStageById(prev.stageId);
      const {
        state: afterStep,
        done,
        combat,
        actedUnitId,
        movedTo,
        movedPath,
      } = stepEnemyAi(prev, curStage);

      if (actedUnitId && movedPath && movedPath.length > 1) {
        triggerMoveAnimation(actedUnitId, movedPath);
      }
      if (movedTo) {
        setCameraFocusTarget({ ...movedTo });
      }

      if (done) {
        if (combat) {
          soundEngine.playSfx(combat.isOverwatch ? 'overwatch' : combat.actionType);
        }
        const nextPlayerState = startNextPlayerTurn(afterStep, curStage);
        const resupplyPopups: Array<{ x: number; y: number; gained: number }> = [];
        for (const nextUnit of nextPlayerState.units) {
          if (nextUnit.faction !== 'quauda' || nextUnit.troops <= 0) continue;
          const prevUnit = afterStep.units.find((u) => u.id === nextUnit.id);
          if (prevUnit && nextUnit.ammo > prevUnit.ammo) {
            resupplyPopups.push({
              x: nextUnit.x,
              y: nextUnit.y,
              gained: nextUnit.ammo - prevUnit.ammo,
            });
          }
        }
        saveGameToSlot('autosave', nextPlayerState, curStage.title);
        setSaveSlots(loadSaveSlots());
        setState(nextPlayerState);

        if (resupplyPopups.length > 0) {
          soundEngine.playSfx('resupply');
          for (const pop of resupplyPopups) {
            spawnFieldPopup(pop.x, pop.y, `📦 보급 +${pop.gained}`, '#7fe8b7');
          }
        }
        return;
      }

      // 적이 이동한 뒤 곧바로 전투 컷씬이 뜨면 기동 경로가 가려지므로 360ms 동안 이동 연출을 먼저 표시
      if (actedUnitId && movedPath && movedPath.length > 1 && afterStep.activeCutscene) {
        const pendingCutscene = afterStep.activeCutscene;
        const pendingDialogue = afterStep.activeDialogue;
        setEnemyMarching(true);
        setState({
          ...afterStep,
          activeCutscene: null,
          activeDialogue: null,
        });
        if (enemyCutsceneTimerRef.current !== null) {
          window.clearTimeout(enemyCutsceneTimerRef.current);
        }
        enemyCutsceneTimerRef.current = window.setTimeout(() => {
          enemyCutsceneTimerRef.current = null;
          if (combat) {
            soundEngine.playSfx(combat.isOverwatch ? 'overwatch' : combat.actionType);
          }
          setEnemyMarching(false);
          setState((cur) => ({
            ...cur,
            activeCutscene: pendingCutscene,
            activeDialogue: pendingDialogue,
          }));
        }, 360);
        return;
      }

      if (combat) {
        soundEngine.playSfx(combat.isOverwatch ? 'overwatch' : combat.actionType);
      }
      setState(afterStep);
    }, 420);

    return () => window.clearTimeout(timer);
  }, [
    state.screen,
    state.phase,
    state.activeCutscene,
    state.activeDialogue,
    state.phaseBanner,
    state.units,
    enemyMarching,
    triggerMoveAnimation,
    spawnFieldPopup,
  ]);

  const handleStartStage = useCallback((stageId: number) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    const targetStage = getStageById(stageId);
    if (enemyCutsceneTimerRef.current !== null) {
      window.clearTimeout(enemyCutsceneTimerRef.current);
      enemyCutsceneTimerRef.current = null;
    }
    setEnemyMarching(false);
    setMoveAnim(null);
    setFieldPopups([]);
    setState((prev) =>
      initStageState(
        targetStage,
        prev.settings,
        prev.clearedStages,
        false,
        prev.stageGrades,
        prev.stageFeats
      )
    );
  }, []);

  const handleLoadSlot = useCallback((slot: SaveSlotData) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    if (enemyCutsceneTimerRef.current !== null) {
      window.clearTimeout(enemyCutsceneTimerRef.current);
      enemyCutsceneTimerRef.current = null;
    }
    setEnemyMarching(false);
    setMoveAnim(null);
    setFieldPopups([]);
    setState({
      ...slot.state,
      settings: {
        ...DEFAULT_SETTINGS,
        ...slot.state.settings,
      },
      screen: 'battle',
      phaseBanner: {
        label: 'QUAUDA PHASE',
        subLabel: `TURN ${slot.state.turn} · 저장된 전장으로 복귀`,
        faction: 'quauda',
      },
    });
  }, []);

  const handleSaveToSlot = useCallback((slotId: string) => {
    soundEngine.playSfx('click');
    const cur = stateRef.current;
    const curStage = getStageById(cur.stageId);
    saveGameToSlot(slotId, cur, curStage.title);
    setSaveSlots(loadSaveSlots());
  }, []);

  const handleDeleteSlot = useCallback((slotId: string) => {
    soundEngine.playSfx('click');
    deleteSaveSlot(slotId);
    setSaveSlots(loadSaveSlots());
  }, []);

  const handleChangeDifficulty = useCallback((mode: DifficultyMode) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        difficulty: mode,
      },
    }));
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
    const prev = stateRef.current;
    const curStage = getStageById(prev.stageId);
    const next: GameState = {
      ...prev,
      screen: 'battle',
      battleSubMode: 'move',
      phaseBanner: {
        label: 'QUAUDA PHASE',
        subLabel: `TURN 1 · ${curStage.title}`,
        faction: 'quauda',
      },
    };
    saveGameToSlot('autosave', next, curStage.title);
    setSaveSlots(loadSaveSlots());
    setState(next);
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

  // React 18 배칭 안전 이동 핸들러: 동기 계산 후 애니메이션·팝업·효과음 100% 확정 발동
  const handleMoveUnit = useCallback(
    (unitId: string, dest: GridCoord) => {
      const prev = stateRef.current;
      const curStage = getStageById(prev.stageId);
      const {
        state: next,
        overwatchCombat,
        depotDestroyedNow,
        movedPath,
      } = movePlayerUnit(prev, curStage, unitId, dest);

      setState(next);

      if (depotDestroyedNow) {
        soundEngine.playSfx('depot_boom');
      } else if (overwatchCombat) {
        soundEngine.playSfx('overwatch');
      } else {
        soundEngine.playSfx('move');
      }

      if (movedPath.length > 1) {
        triggerMoveAnimation(unitId, movedPath);
        const last = movedPath[movedPath.length - 1];
        if (depotDestroyedNow) {
          spawnFieldPopup(last.x, last.y, '🔥 병참 거점 폭파!', '#ffbe55');
        } else if (overwatchCombat) {
          spawnFieldPopup(last.x, last.y, '⚡ 적군 요격 사격!', '#ff8a8a');
        }
      }
    },
    [triggerMoveAnimation, spawnFieldPopup]
  );

  const handleUndoMove = useCallback(() => {
    soundEngine.playSfx('click');
    setMoveAnim(null);
    const prev = stateRef.current;
    if (prev.lastMoveUndo) {
      spawnFieldPopup(
        prev.lastMoveUndo.prevX,
        prev.lastMoveUndo.prevY,
        '↺ 이동 취소',
        '#8ac2ff'
      );
    }
    setState(undoLastPlayerMove(prev));
  }, [spawnFieldPopup]);

  const handleAttackUnit = useCallback(
    (attackerId: string, defenderId: string, action: CombatActionType) => {
      soundEngine.playSfx(action);
      const prev = stateRef.current;
      const curStage = getStageById(prev.stageId);
      const defBefore = prev.units.find((u) => u.id === defenderId);
      const { state: next, combat } = performPlayerAttack(
        prev,
        curStage,
        attackerId,
        defenderId,
        action
      );
      setState(next);
      if (combat && defBefore && prev.settings.skipCutscene) {
        const loss = combat.defenderTroopsBefore - combat.defenderTroopsAfter;
        spawnFieldPopup(
          defBefore.x,
          defBefore.y,
          combat.defenderDestroyed ? `💥 괴멸! (-${loss})` : `⚔ -${loss}`,
          '#ff8585'
        );
      }
    },
    [spawnFieldPopup]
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

  const handleChargeMagic = useCallback(
    (unitId: string) => {
      soundEngine.playSfx('charge');
      const prev = stateRef.current;
      const u = prev.units.find((x) => x.id === unitId);
      if (u) {
        spawnFieldPopup(u.x, u.y, '✦ 마력 충전 완료!', '#d8a6ff');
      }
      setState(chargePlayerMagic(prev, unitId));
    },
    [spawnFieldPopup]
  );

  const handleEndPlayerTurn = useCallback(() => {
    soundEngine.playSfx('phase');
    setState((prev) => startEnemyPhase(prev, getStageById(prev.stageId)));
  }, []);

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

  const handleCycleVolume = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setState((prev) => {
      const cur = prev.settings.bgmVolume;
      const nextVol = cur < 0.35 ? 0.5 : cur < 0.65 ? 0.8 : 0.22;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          soundEnabled: true,
          bgmVolume: nextVol,
        },
      };
    });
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

  const handleToggleThreat = useCallback(() => {
    soundEngine.playSfx('click');
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        showThreatOverlay: !prev.settings.showThreatOverlay,
      },
    }));
  }, []);

  const handleToggleSkipCutscene = useCallback(() => {
    soundEngine.playSfx('click');
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        skipCutscene: !prev.settings.skipCutscene,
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

  const handleToggleGraphicsQuality = useCallback(() => {
    soundEngine.playSfx('click');
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        graphicsQuality:
          (prev.settings.graphicsQuality ?? 'hd') === 'hd' ? 'standard' : 'hd',
      },
    }));
  }, []);

  const handleToggleCameraPitch = useCallback(() => {
    soundEngine.playSfx('click');
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        cameraPitch:
          (prev.settings.cameraPitch ?? 'quarter') === 'quarter'
            ? 'birdseye'
            : 'quarter',
      },
    }));
  }, []);

  const handleFinishCutscene = useCallback(() => {
    setState((prev) => ({ ...prev, activeCutscene: null }));
  }, []);

  // 캠페인 종합 등급 계산
  const overallCampaignGrade = ((): StageGrade => {
    const scoreMap: Record<StageGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
    const vals = CAMPAIGN_STAGES.map(
      (s) => scoreMap[state.stageGrades[s.id] ?? 'B']
    );
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    if (avg >= 3.6) return 'S';
    if (avg >= 2.8) return 'A';
    if (avg >= 1.8) return 'B';
    return 'C';
  })();

  const hasOpenModal = Boolean(
    infoUnit ||
      showMinimap ||
      showRoster ||
      showCodex ||
      showManual ||
      showSaves ||
      state.activeCutscene ||
      state.activeDialogue
  );

  if (!assetsReady) {
    return <LoadingScreen progress={preloadProgress} />;
  }

  return (
    <>
      {state.screen === 'title' && (
        <TitleScreen
          clearedStages={state.clearedStages}
          stageGrades={state.stageGrades}
          stageFeats={state.stageFeats}
          saveSlots={saveSlots}
          difficulty={state.settings.difficulty}
          soundEnabled={state.settings.soundEnabled}
          onStartNewGame={() => handleStartStage(1)}
          onOpenCampaignMap={() => {
            soundEngine.unlock();
            soundEngine.playSfx('click');
            setState((prev) => ({ ...prev, screen: 'campaign_map' }));
          }}
          onStartStage={handleStartStage}
          onLoadSlot={handleLoadSlot}
          onOpenSaveManager={() => {
            setSaveSlots(loadSaveSlots());
            setShowSaves(true);
          }}
          onChangeDifficulty={handleChangeDifficulty}
          onOpenCodex={() => setShowCodex(true)}
          onOpenManual={() => setShowManual(true)}
          onToggleSound={handleToggleSound}
        />
      )}

      {state.screen === 'campaign_map' && (
        <CampaignMapScreen
          clearedStages={state.clearedStages}
          stageGrades={state.stageGrades}
          stageFeats={state.stageFeats}
          difficulty={state.settings.difficulty}
          onChangeDifficulty={handleChangeDifficulty}
          onStartStage={handleStartStage}
          onOpenCodex={() => setShowCodex(true)}
          onBackToTitle={() => {
            soundEngine.playSfx('click');
            setState((prev) => ({ ...prev, screen: 'title' }));
          }}
        />
      )}

      {(state.screen === 'opening' ||
        state.screen === 'briefing' ||
        state.screen === 'battle') && (
        <BattlefieldView
          state={state}
          stage={stage}
          moveAnim={moveAnim}
          fieldPopups={fieldPopups}
          shortcutsDisabled={hasOpenModal}
          onSelectUnit={handleSelectUnit}
          onSetSubMode={handleSetSubMode}
          onSetPendingTarget={handleSetPendingTarget}
          onMoveUnit={handleMoveUnit}
          onUndoMove={handleUndoMove}
          onAttackUnit={handleAttackUnit}
          onChangeFormation={handleChangeFormation}
          onChangeFacing={handleChangeFacing}
          onChargeMagic={handleChargeMagic}
          onEndPlayerTurn={handleEndPlayerTurn}
          onOpenUnitInfo={(u) => setInfoUnit(u)}
          onOpenMinimap={() => setShowMinimap(true)}
          onOpenRoster={() => setShowRoster(true)}
          onOpenCodex={() => setShowCodex(true)}
          onOpenManual={() => setShowManual(true)}
          onOpenSaveManager={() => {
            setSaveSlots(loadSaveSlots());
            setShowSaves(true);
          }}
          onToggleSound={handleToggleSound}
          onCycleVolume={handleCycleVolume}
          onToggleAura={handleToggleAura}
          onToggleThreat={handleToggleThreat}
          onToggleSkipCutscene={handleToggleSkipCutscene}
          onToggleGraphicsQuality={handleToggleGraphicsQuality}
          onToggleCameraPitch={handleToggleCameraPitch}
          onOpenCampaignMap={() => {
            setSaveSlots(loadSaveSlots());
            setState((prev) => ({
              ...prev,
              screen: 'campaign_map',
              activeDialogue: null,
              activeCutscene: null,
            }));
          }}
          onBackToTitle={() => {
            setSaveSlots(loadSaveSlots());
            setState((prev) => ({
              ...prev,
              screen: 'title',
              activeDialogue: null,
              activeCutscene: null,
            }));
          }}
          cameraFocusTarget={cameraFocusTarget}
        />
      )}

      {/* 스테이지 클리어 화면 (OVA 전장 히어로 배너 + 전술 등급·특무 리포트) */}
      {state.screen === 'stage_clear' && (
        <div className="modal-backdrop">
          <div className="ending-panel adf-panel">
            <div
              className="stage-hero-banner compact"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(10, 15, 24, 0.16) 0%, rgba(10, 15, 24, 0.9) 100%), url("${getStageSceneUrl(stage.id)}")`,
                textAlign: 'left',
              }}
            >
              <div className="stage-hero-top">
                <span className="stage-hero-badge accent">STAGE CLEAR · 작전 승리</span>
                <span
                  className={`stage-hero-badge ${
                    state.settings.difficulty === 'mad_king' ? 'mad-king-badge' : ''
                  }`}
                >
                  {DIFF_CLEAR_LABEL[state.settings.difficulty]}
                </span>
              </div>
              <div className="stage-hero-bottom">
                <div className="stage-hero-loc">{stage.locationText}</div>
                <h2 className="sheet-title" style={{ fontSize: '1.22rem', margin: 0 }}>
                  {stage.chapterLabel} 〈{stage.title}〉 승리!
                </h2>
              </div>
            </div>

            {state.lastClearGrade && (
              <div className="grade-banner">
                <div
                  className={`grade-stamp large grade-${state.lastClearGrade.toLowerCase()}`}
                >
                  {state.lastClearGrade}
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--brass-bright)', fontWeight: 700 }}>
                    전술 지휘 평가 · {state.lastClearGrade}등급
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    {GRADE_DESC[state.lastClearGrade]}
                  </div>
                </div>
              </div>
            )}

            {stage.tacticalFeat && (
              <div
                className={`feat-banner-box ${state.lastFeatAchieved ? 'achieved' : ''}`}
              >
                <div className="feat-banner-head">
                  <strong>✦ 보조 전술 특무: {stage.tacticalFeat.title}</strong>
                  <span>{state.lastFeatAchieved ? '달성!' : '미달성'}</span>
                </div>
                <div className="feat-banner-desc">{stage.tacticalFeat.description}</div>
              </div>
            )}

            <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.86rem' }}>
              {state.resultMessage}
            </p>
            <div className="result-stat-grid tabular">
              <div>
                <small>경과 턴</small>
                <b>
                  {state.turn}턴 <span>(S기준 {stage.parTurns})</span>
                </b>
              </div>
              <div>
                <small>적 격멸</small>
                <b>{state.enemyKilledCount} 대대</b>
              </div>
              <div>
                <small>아군 손실</small>
                <b style={{ color: state.playerLostCount === 0 ? '#7fe8b7' : '#ff9c9c' }}>
                  {state.playerLostCount} 대대
                </b>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 4 }}>
              <button
                className="adf-btn"
                onClick={() => setState((prev) => ({ ...prev, screen: 'campaign_map' }))}
              >
                🗺 전략 지도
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

      {/* 패배 화면 (OVA 전장 배너 + 재도전 / 자동저장 복구) */}
      {state.screen === 'game_over' && (
        <div className="modal-backdrop">
          <div className="ending-panel adf-panel">
            <div
              className="stage-hero-banner compact"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(36, 10, 14, 0.35) 0%, rgba(14, 10, 14, 0.92) 100%), url("${getStageSceneUrl(stage.id)}")`,
                textAlign: 'left',
                borderColor: '#b5343c',
              }}
            >
              <div className="stage-hero-top">
                <span className="stage-hero-badge" style={{ borderColor: '#d9666e', color: '#ffadb2' }}>
                  MISSION FAILED · 작전 실패
                </span>
                <span className="stage-hero-badge tabular">제{state.turn}턴</span>
              </div>
              <div className="stage-hero-bottom">
                <div className="stage-hero-loc">{stage.locationText}</div>
                <h2 className="sheet-title" style={{ fontSize: '1.2rem', color: '#ff9c9c', margin: 0 }}>
                  {stage.chapterLabel} 〈{stage.title}〉 패배
                </h2>
              </div>
            </div>

            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              {state.resultMessage}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 }}>
              <button
                className="adf-btn"
                onClick={() => setState((prev) => ({ ...prev, screen: 'campaign_map' }))}
              >
                전략 지도
              </button>
              {saveSlots['autosave'] && saveSlots['autosave'].stageId === stage.id && (
                <button
                  className="adf-btn"
                  style={{ borderColor: 'var(--brass-mid)' }}
                  onClick={() => handleLoadSlot(saveSlots['autosave'])}
                >
                  ↺ 직전 턴 복구 ({saveSlots['autosave'].turn}턴)
                </button>
              )}
              <button
                id="btn-retry-stage"
                className="adf-btn adf-btn-primary"
                onClick={() =>
                  setState((prev) =>
                    initStageState(
                      stage,
                      prev.settings,
                      prev.clearedStages,
                      true,
                      prev.stageGrades,
                      prev.stageFeats
                    )
                  )
                }
              >
                ↺ 처음부터 재도전
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5장 최종 완결 에필로그 엔딩 (알파인 성채 키비주얼 + 5장 성적표 + 전후 인물 후일담 화첩) */}
      {state.screen === 'campaign_ending' && (
        <div className="modal-backdrop">
          <div className="ending-panel adf-panel">
            <div
              className="stage-hero-banner"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(10, 15, 24, 0.14) 0%, rgba(10, 15, 24, 0.9) 100%), url("${TITLE_BG_URL}")`,
                textAlign: 'left',
              }}
            >
              <div className="stage-hero-top">
                <span className="stage-hero-badge accent">EPILOGUE · 월명력 217년 겨울</span>
                <span
                  className={`stage-hero-badge ${
                    state.settings.difficulty === 'mad_king' ? 'mad-king-badge' : ''
                  }`}
                >
                  전 5장 정복 · {DIFF_CLEAR_LABEL[state.settings.difficulty]}
                </span>
              </div>
              <div className="stage-hero-bottom">
                <div className="stage-hero-loc">쿼다 왕국 완전 자주 독립 기념</div>
                <h2 className="sheet-title" style={{ fontSize: '1.3rem', margin: 0 }}>
                  철의 요람, 북방의 맹주
                </h2>
              </div>
            </div>

            <div className="grade-banner">
              <div
                className={`grade-stamp large grade-${overallCampaignGrade.toLowerCase()}`}
              >
                {overallCampaignGrade}
              </div>
              <div style={{ textAlign: 'left', flex: 1 }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--brass-bright)', fontWeight: 700 }}>
                  북방 전역 종합 평가 · {overallCampaignGrade}등급
                </div>
                <div className="ending-grade-pills tabular">
                  {CAMPAIGN_STAGES.map((s) => (
                    <span key={s.id} className="ending-grade-pill">
                      {s.id}장 <b>{state.stageGrades[s.id] ?? '-'}</b>
                      {state.stageFeats?.[s.id] ? '✦' : ''}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <p
              style={{
                margin: 0,
                fontSize: '0.82rem',
                lineHeight: 1.66,
                color: 'var(--text-primary)',
                textAlign: 'left',
              }}
            >
              아크로디아 관문 대평원에서 라울 연합왕국과 코넬 제국 양대 강대국의 원정
              총사령부를 동시에 격파한 쿼다 왕국은 마침내 수백 년간 이어진 불평등 조약을
              폐기하고, 아대륙 훠리스의 당당한 완전 자주 독립국으로 인정받았다. 훗날
              역사가들은 이날을 “미치광이 왕의 후계자가 북방의 철의 요람을 완성한 날”로
              기록했다.
            </p>

            {/* 전후 주요 인물 14인 후일담 화첩 */}
            <div className="epilogue-chronicle-section">
              <div className="epilogue-chronicle-title">
                📜 월명력 218년 · 훠리스 전후 인물 후일담 화첩
              </div>
              <div className="epilogue-chronicle-grid">
                {EPILOGUE_HERO_IDS.map((heroId) => {
                  const ch = CHARACTERS[heroId];
                  if (!ch || !ch.epilogue) return null;
                  return (
                    <div key={heroId} className="epilogue-char-card">
                      <div className="epilogue-char-face">
                        <img src={getPortraitUrl(heroId)} alt={ch.name} />
                      </div>
                      <div className="epilogue-char-body">
                        <div className="epilogue-char-head">
                          <strong>{ch.name}</strong>
                          <small>{ch.title}</small>
                        </div>
                        <p>{ch.epilogue}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button
                className="adf-btn"
                onClick={() => setState((prev) => ({ ...prev, screen: 'campaign_map' }))}
              >
                🗺 캠페인 지도
              </button>
              <button
                className="adf-btn adf-btn-gold"
                onClick={() => setState((prev) => ({ ...prev, screen: 'title' }))}
              >
                ★ 캠페인 완결 · 타이틀로
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 작전 브리핑 모달 */}
      {state.screen === 'briefing' && (
        <BriefingModal
          stage={stage}
          difficulty={state.settings.difficulty}
          onStartBattle={handleStartBattle}
          onBackToMap={() => setState((prev) => ({ ...prev, screen: 'campaign_map' }))}
        />
      )}

      {/* 2.5D 다수 병사 대대 전투 컷씬 (대화보다 먼저 재생) */}
      {state.activeCutscene && (
        <BattleCutsceneModal
          combat={state.activeCutscene}
          speed={state.settings.cutsceneSpeed}
          graphicsQuality={state.settings.graphicsQuality}
          onToggleSpeed={handleToggleCutsceneSpeed}
          onFinish={handleFinishCutscene}
        />
      )}

      {/* 2인 대면 이벤트 회화창 (컷씬 종료 후 표시) */}
      {!state.activeCutscene && state.activeDialogue && (
        <EventDialog
          lines={state.activeDialogue}
          defaultScene={stage.defaultScene}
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

      {/* 원작 5색 2×3 행렬 + 3D 미니어처 부대 정보 모달 */}
      {infoUnit && (
        <UnitInfoSheet
          unit={state.units.find((u) => u.id === infoUnit.id) ?? infoUnit}
          allUnits={state.units}
          grid={state.grid}
          onClose={() => setInfoUnit(null)}
        />
      )}

      {/* 전장 전체 대대 편제표 모달 */}
      {showRoster && (
        <UnitRosterModal
          units={state.units}
          selectedUnitId={state.selectedUnitId}
          onFocusUnit={(u) => {
            handleSelectUnit(u.id, u.faction === 'quauda');
            setCameraFocusTarget({ x: u.x, y: u.y });
          }}
          onInspectUnit={(u) => {
            setShowRoster(false);
            setInfoUnit(u);
          }}
          onClose={() => setShowRoster(false)}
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

      {/* 다중 작전 저장 슬롯 관리 모달 */}
      {showSaves && (
        <SaveSlotModal
          mode={state.screen === 'battle' ? 'battle' : 'title'}
          slots={saveSlots}
          onSaveToSlot={state.screen === 'battle' ? handleSaveToSlot : undefined}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onClose={() => setShowSaves(false)}
        />
      )}

      {/* 아대륙 훠리스 군사 연감 & 인물 도감 모달 */}
      {showCodex && <CodexModal onClose={() => setShowCodex(false)} />}

      {/* 전술 교범 모달 */}
      {showManual && <TacticsManualModal onClose={() => setShowManual(false)} />}
    </>
  );
};
