import { executeSingleEnemyUnitTurn, selectNextEnemyActor } from './ai';
import {
  executeCombat,
  findOverwatchShooter,
  previewCombat,
} from './combat';
import { findDivisionCommandStatus } from './commandAura';
import {
  FACING_CHANGE_AP_COST,
  FORMATION_MODIFIERS,
  getTerrainMoveCost,
  MAGIC_CHARGE_AP_COST,
} from './constants';
import {
  computeReachableTiles,
  coordKey,
  getDirectionBetween,
} from './pathfinding';
import type {
  Battalion,
  BattleSubMode,
  CombatActionType,
  CombatResult,
  DialogueLine,
  Direction,
  Formation,
  GameState,
  GridCoord,
  SaveSlotData,
  StageDefinition,
  StageGrade,
  TacticalSettings,
  TerrainType,
} from './types';

const SAVE_STORAGE_KEY = 'adf2_save_slots_v2';
const CLEARED_STORAGE_KEY = 'adf2_cleared_stages_v2';
const GRADES_STORAGE_KEY = 'adf2_stage_grades_v2';
const FEATS_STORAGE_KEY = 'adf2_stage_feats_v2';
const SETTINGS_STORAGE_KEY = 'adf2_settings_v2';

const GRADE_ORDER: Record<StageGrade, number> = { S: 4, A: 3, B: 2, C: 1 };

export const DEFAULT_SETTINGS: TacticalSettings = {
  difficulty: 'classic',
  showCommandAura: true,
  showThreatOverlay: false,
  showTacticalGuide: true,
  cutsceneSpeed: 1,
  skipCutscene: false,
  soundEnabled: true,
  bgmVolume: 0.45,
  graphicsQuality: 'hd',
  cameraPitch: 'quarter',
};

export function loadSavedSettings(): TacticalSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<TacticalSettings>;
    const validDiff =
      parsed.difficulty === 'strategist' ||
      parsed.difficulty === 'classic' ||
      parsed.difficulty === 'mad_king'
        ? parsed.difficulty
        : DEFAULT_SETTINGS.difficulty;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      difficulty: validDiff,
      bgmVolume:
        typeof parsed.bgmVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.bgmVolume))
          : DEFAULT_SETTINGS.bgmVolume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: TacticalSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 저장 불가 환경 무시
  }
}

/** 증원 부대가 기존 생존 부대와 겹치지 않도록 가장 가까운 통행 가능 빈 타일을 탐색 */
export function findFreeSpawnCoord(
  unit: Pick<Battalion, 'x' | 'y' | 'unitClass' | 'faction'>,
  existingUnits: Battalion[],
  grid: TerrainType[][]
): GridCoord {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const occupied = new Set(
    existingUnits.filter((u) => u.troops > 0).map((u) => coordKey(u.x, u.y))
  );
  const canStand = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    if (occupied.has(coordKey(x, y))) return false;
    return getTerrainMoveCost(grid[y][x], unit.unitClass, unit.faction) < 999;
  };

  if (canStand(unit.x, unit.y)) {
    return { x: unit.x, y: unit.y };
  }
  for (let radius = 1; radius <= 5; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== radius) continue;
        const nx = unit.x + dx;
        const ny = unit.y + dy;
        if (canStand(nx, ny)) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return { x: unit.x, y: unit.y };
}

function appendDialogueLines(
  existing: DialogueLine[] | null,
  incoming: DialogueLine[]
): DialogueLine[] {
  if (!existing || existing.length === 0) return incoming;
  if (incoming.length === 0) return existing;
  return [...existing, ...incoming];
}

/** 적 주요 지휘관 대대 격파 시 발동하는 전장 드라마 회화 수집 */
function collectTriggeredUnitDefeatEvents(
  units: Battalion[],
  stage: StageDefinition,
  alreadyTriggered: string[] = [],
  activeDialogue: DialogueLine[] | null,
  dialogueAfterAction: GameState['dialogueAfterAction']
): {
  triggeredUnitDefeatEvents: string[];
  activeDialogue: DialogueLine[] | null;
  dialogueAfterAction: GameState['dialogueAfterAction'];
} {
  if (!stage.unitDefeatEvents || stage.unitDefeatEvents.length === 0) {
    return {
      triggeredUnitDefeatEvents: alreadyTriggered,
      activeDialogue,
      dialogueAfterAction,
    };
  }

  let nextTriggered = alreadyTriggered;
  let nextDialogue = activeDialogue;
  let nextAfter = dialogueAfterAction;

  for (const ev of stage.unitDefeatEvents) {
    if (nextTriggered.includes(ev.id)) continue;
    const target = units.find((u) => u.id === ev.targetUnitId);
    if (target && target.troops <= 0) {
      nextTriggered = [...nextTriggered, ev.id];
      if (ev.lines.length > 0) {
        nextDialogue = appendDialogueLines(nextDialogue, ev.lines);
        if (nextAfter === 'none') nextAfter = 'battle';
      }
    }
  }

  return {
    triggeredUnitDefeatEvents: nextTriggered,
    activeDialogue: nextDialogue,
    dialogueAfterAction: nextAfter,
  };
}

export function createInitialTitleState(): GameState {
  return {
    screen: 'title',
    stageId: 1,
    turn: 1,
    phase: 'player',
    grid: [],
    width: 0,
    height: 0,
    weather: 'clear',
    units: [],
    selectedUnitId: null,
    battleSubMode: 'idle',
    pendingTarget: null,
    lastMoveUndo: null,
    playerLostCount: 0,
    enemyKilledCount: 0,
    depotsDestroyed: 0,
    totalDepots: 0,
    triggeredEncounters: [],
    triggeredReinforcements: [],
    triggeredTurnEvents: [],
    triggeredUnitDefeatEvents: [],
    triggeredDepotEvents: [],
    activeDialogue: null,
    dialogueAfterAction: 'none',
    activeCutscene: null,
    phaseBanner: null,
    battleLog: [],
    clearedStages: loadClearedStages(),
    stageGrades: loadStageGrades(),
    stageFeats: loadStageFeats(),
    lastClearGrade: null,
    lastFeatAchieved: false,
    settings: loadSavedSettings(),
    resultMessage: '',
  };
}

/** 스테이지 시작 상태 생성 (오프닝 회화 → 브리핑 → 전장 순) */
export function initStageState(
  stage: StageDefinition,
  prevSettings: TacticalSettings,
  clearedStages: number[],
  skipOpening = false,
  stageGrades: Record<number, StageGrade> = loadStageGrades(),
  stageFeats: Record<number, boolean> = loadStageFeats()
): GameState {
  const gridCopy: TerrainType[][] = stage.grid.map((row) => [...row]);
  let depotCount = 0;
  for (const row of gridCopy) {
    for (const t of row) {
      if (t === 'depot') depotCount++;
    }
  }

  const isMadKing = prevSettings.difficulty === 'mad_king';
  const unitsCopy: Battalion[] = stage.initialUnits.map((u) => {
    const enemyMoraleBoost = isMadKing && u.faction !== 'quauda' ? 10 : 0;
    return {
      ...u,
      morale: Math.min(130, u.morale + enemyMoraleBoost),
      maxMorale: Math.min(130, u.maxMorale + enemyMoraleBoost),
      battalionStats: { ...u.battalionStats },
      divisionStats: { ...u.divisionStats },
      actedThisTurn: false,
    };
  });

  const firstPlayer = unitsCopy.find((u) => u.faction === 'quauda');
  const initialLogs = [`[${stage.chapterLabel}] ${stage.title} 작전 개시`];
  if (isMadKing) {
    initialLogs.unshift(
      '🔥 [극한 난이도 · 미치광이 왕] 적군 정예 결속(사기 +10 · 화력 1.15×) 적용'
    );
  }

  return {
    screen: skipOpening ? 'briefing' : 'opening',
    stageId: stage.id,
    turn: 1,
    phase: 'player',
    grid: gridCopy,
    width: stage.width,
    height: stage.height,
    weather: stage.weather,
    units: unitsCopy,
    selectedUnitId: firstPlayer?.id ?? null,
    battleSubMode: 'idle',
    pendingTarget: null,
    lastMoveUndo: null,
    playerLostCount: 0,
    enemyKilledCount: 0,
    depotsDestroyed: 0,
    totalDepots: depotCount,
    triggeredEncounters: [],
    triggeredReinforcements: [],
    triggeredTurnEvents: [],
    triggeredUnitDefeatEvents: [],
    triggeredDepotEvents: [],
    activeDialogue: skipOpening ? null : stage.openingDialogue,
    dialogueAfterAction: skipOpening ? 'none' : 'briefing',
    activeCutscene: null,
    phaseBanner: null,
    battleLog: initialLogs,
    clearedStages,
    stageGrades,
    stageFeats,
    lastClearGrade: null,
    lastFeatAchieved: false,
    settings: { ...prevSettings },
    resultMessage: '',
  };
}

/** 스테이지 보조 전술 특무(StageTacticalFeat) 달성 여부 판정 */
export function evaluateTacticalFeat(
  state: GameState,
  stage: StageDefinition
): boolean {
  const feat = stage.tacticalFeat;
  if (!feat) return false;

  if (feat.maxTurns !== undefined && state.turn > feat.maxTurns) {
    return false;
  }
  if (feat.maxLosses !== undefined && state.playerLostCount > feat.maxLosses) {
    return false;
  }
  if (feat.targetUnitIds && feat.targetUnitIds.length > 0) {
    const allTargetsDown = feat.targetUnitIds.every((id) => {
      const u = state.units.find((unit) => unit.id === id);
      return Boolean(u && u.troops <= 0);
    });
    if (!allTargetsDown) return false;
  }
  return true;
}

/** 전술 등급(S/A/B/C) 평가 (보조 전술 특무 달성 시 기준 턴 +1 여유 부여) */
export function computeStageGrade(
  state: GameState,
  stage: StageDefinition
): StageGrade {
  const featBonus = evaluateTacticalFeat(state, stage) ? 1 : 0;
  if (state.playerLostCount === 0 && state.turn <= stage.parTurns + featBonus) {
    return 'S';
  }
  if (
    state.playerLostCount <= 1 &&
    state.turn <= stage.parTurns + 3 + featBonus
  ) {
    return 'A';
  }
  if (state.playerLostCount <= 2) return 'B';
  return 'C';
}

/** 스테이지 승패 조건 평가 */
export function evaluateVictoryDefeat(
  state: GameState,
  stage: StageDefinition
): { status: 'ongoing' | 'victory' | 'defeat'; reason: string } {
  const alivePlayers = state.units.filter(
    (u) => u.troops > 0 && u.faction === 'quauda'
  );
  const aliveEnemies = state.units.filter(
    (u) => u.troops > 0 && u.faction !== 'quauda'
  );

  if (alivePlayers.length === 0) {
    return { status: 'defeat', reason: '쿼다군 출전 부대가 전멸했습니다.' };
  }

  if (stage.defeat.turnLimit && state.turn > stage.defeat.turnLimit) {
    return {
      status: 'defeat',
      reason: `제한 턴(${stage.defeat.turnLimit}턴)을 초과했습니다.`,
    };
  }

  if (
    stage.defeat.maxPlayerLosses !== undefined &&
    state.playerLostCount >= stage.defeat.maxPlayerLosses
  ) {
    return {
      status: 'defeat',
      reason: `쿼다군 손실 대대가 한계(${stage.defeat.maxPlayerLosses}개 대대)에 도달했습니다.`,
    };
  }

  for (const pid of stage.defeat.protectUnitIds) {
    const unit = state.units.find((u) => u.id === pid);
    if (unit && unit.troops <= 0) {
      return {
        status: 'defeat',
        reason: `주요 지휘 대대(${unit.name})가 괴멸했습니다.`,
      };
    }
  }

  if (stage.defeat.protectAllDivisionHQ) {
    const fallenHQ = state.units.find(
      (u) => u.faction === 'quauda' && u.isDivisionHQ && u.troops <= 0
    );
    if (fallenHQ) {
      return {
        status: 'defeat',
        reason: `사단 직영대대(${fallenHQ.name})가 괴멸했습니다.`,
      };
    }
  }

  if (stage.defeat.protectCastle) {
    const c = stage.defeat.protectCastle;
    const invader = aliveEnemies.find((e) => e.x === c.x && e.y === c.y);
    if (invader) {
      return {
        status: 'defeat',
        reason: `적군(${invader.name})이 방어 거점을 점령했습니다.`,
      };
    }
  }

  const v = stage.victory;

  if (v.type === 'capture_castle') {
    const targetDead =
      !v.targetUnitIds ||
      v.targetUnitIds.every((id) => {
        const u = state.units.find((unit) => unit.id === id);
        return !u || u.troops <= 0;
      });
    const castleCaptured =
      v.targetCastle &&
      alivePlayers.some(
        (p) => p.x === v.targetCastle!.x && p.y === v.targetCastle!.y
      );
    if ((targetDead && castleCaptured) || aliveEnemies.length === 0) {
      return {
        status: 'victory',
        reason: '벨츠성 수비대를 격파하고 성채를 탈환했습니다!',
      };
    }
  }

  if (v.type === 'destroy_depots') {
    const needed = v.requiredDepotCount ?? state.totalDepots;
    if (state.depotsDestroyed >= needed) {
      return {
        status: 'victory',
        reason: `적 병참 거점 ${needed}곳을 모두 폭파했습니다!`,
      };
    }
  }

  if (v.type === 'survive_or_kill') {
    if (v.surviveTurns && state.turn > v.surviveTurns) {
      return {
        status: 'victory',
        reason: `${v.surviveTurns}턴 동안 철교 방어선을 끝까지 지켜냈습니다!`,
      };
    }
    if (v.requiredKills && state.enemyKilledCount >= v.requiredKills) {
      return {
        status: 'victory',
        reason: `적군 ${v.requiredKills}개 대대를 격멸하여 공세를 분쇄했습니다!`,
      };
    }
    if (aliveEnemies.length === 0) {
      return { status: 'victory', reason: '적군을 전멸시켰습니다!' };
    }
  }

  if (v.type === 'kill_targets') {
    const allTargetsDown =
      v.targetUnitIds &&
      v.targetUnitIds.every((id) => {
        const u = state.units.find((unit) => unit.id === id);
        return !u || u.troops <= 0;
      });
    if (allTargetsDown || aliveEnemies.length === 0) {
      return {
        status: 'victory',
        reason: '목표 지휘 대대를 격멸했습니다!',
      };
    }
  }

  if (v.type === 'kill_targets_or_count') {
    const allTargetsDown =
      v.targetUnitIds &&
      v.targetUnitIds.every((id) => {
        const u = state.units.find((unit) => unit.id === id);
        return !u || u.troops <= 0;
      });
    if (allTargetsDown) {
      return {
        status: 'victory',
        reason: '라울·코넬 양군 총지휘 대대를 모두 격파했습니다!',
      };
    }
    if (v.requiredKills && state.enemyKilledCount >= v.requiredKills) {
      return {
        status: 'victory',
        reason: `적군 ${v.requiredKills}개 대대를 격멸하여 승기를 확정지었습니다!`,
      };
    }
    if (aliveEnemies.length === 0) {
      return { status: 'victory', reason: '적군 전군을 격퇴했습니다!' };
    }
  }

  return { status: 'ongoing', reason: '' };
}

/** 아군 부대 이동 실행 (이동 취소 스냅샷 + 요격 사격 + 병참 거점 파괴 드라마 + 경로 반환) */
export function movePlayerUnit(
  state: GameState,
  stage: StageDefinition,
  unitId: string,
  dest: GridCoord
): {
  state: GameState;
  overwatchCombat: CombatResult | null;
  depotDestroyedNow: boolean;
  movedPath: GridCoord[];
} {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.faction !== 'quauda' || unit.troops <= 0) {
    return {
      state,
      overwatchCombat: null,
      depotDestroyedNow: false,
      movedPath: [],
    };
  }

  const reachable = computeReachableTiles(unit, state.units, state.grid);
  const node = reachable.get(coordKey(dest.x, dest.y));
  if (!node) {
    return {
      state,
      overwatchCombat: null,
      depotDestroyedNow: false,
      movedPath: [],
    };
  }

  const undoSnapshot = {
    unitId: unit.id,
    prevX: unit.x,
    prevY: unit.y,
    prevFacing: unit.facing,
    prevAp: unit.ap,
    prevMagicCharged: unit.magicCharged,
  };

  let units = state.units.map((u) => ({ ...u }));
  const grid = state.grid.map((r) => [...r]);
  let currentUnit = { ...unit };
  let overwatchCombat: CombatResult | null = null;
  let playerLostCount = state.playerLostCount;
  let depotsDestroyed = state.depotsDestroyed;
  let depotDestroyedNow = false;
  const movedPath: GridCoord[] = [{ x: unit.x, y: unit.y }];
  const newLogs: string[] = [];

  for (let i = 1; i < node.path.length; i++) {
    const prevCoord = node.path[i - 1];
    const stepCoord = node.path[i];
    const stepReach = computeReachableTiles(currentUnit, units, grid).get(
      coordKey(stepCoord.x, stepCoord.y)
    );
    const stepCost = stepReach
      ? stepReach.cost
      : Math.ceil(node.cost / (node.path.length - 1));

    currentUnit = {
      ...currentUnit,
      x: stepCoord.x,
      y: stepCoord.y,
      facing: getDirectionBetween(prevCoord, stepCoord),
      ap: Math.max(0, currentUnit.ap - stepCost),
      magicCharged: false,
    };
    movedPath.push({ x: stepCoord.x, y: stepCoord.y });
    units = units.map((u) => (u.id === currentUnit.id ? currentUnit : u));

    if (grid[stepCoord.y][stepCoord.x] === 'depot') {
      grid[stepCoord.y][stepCoord.x] = 'wasteland';
      depotsDestroyed += 1;
      depotDestroyedNow = true;
      newLogs.push(
        `🔥 ${currentUnit.name}이(가) 적 병참 거점을 기습 폭파했습니다! (${depotsDestroyed}/${state.totalDepots})`
      );
    }

    const shooter = findOverwatchShooter(
      currentUnit,
      stepCoord,
      units,
      state.width,
      state.height
    );
    if (shooter) {
      const { updatedAttacker, updatedDefender, result } = executeCombat(
        shooter,
        currentUnit,
        'fire',
        units,
        grid,
        true,
        state.settings.difficulty,
        stage.weather
      );
      units = units.map((u) => {
        if (u.id === updatedAttacker.id) return updatedAttacker;
        if (u.id === updatedDefender.id) return updatedDefender;
        return u;
      });
      currentUnit = updatedDefender;
      overwatchCombat = result;
      newLogs.push(
        `⚡ ${shooter.name}의 요격 사격! ${currentUnit.name} 병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter}`
      );
      if (currentUnit.troops <= 0) {
        playerLostCount += 1;
        break;
      }
      if (currentUnit.morale <= 0) break;
    }
  }

  let triggeredDepotEvents = state.triggeredDepotEvents ?? [];
  let activeDialogue = state.activeDialogue;
  let dialogueAfterAction = state.dialogueAfterAction;

  if (depotDestroyedNow && stage.depotEvents && stage.depotEvents.length > 0) {
    for (const ev of stage.depotEvents) {
      if (
        depotsDestroyed >= ev.depotsDestroyedCount &&
        !triggeredDepotEvents.includes(ev.id)
      ) {
        triggeredDepotEvents = [...triggeredDepotEvents, ev.id];
        if (ev.lines.length > 0) {
          activeDialogue = appendDialogueLines(activeDialogue, ev.lines);
          if (dialogueAfterAction === 'none') dialogueAfterAction = 'battle';
        }
        if (ev.engageAllEnemies) {
          units = units.map((u) =>
            u.troops > 0 && u.faction !== 'quauda'
              ? { ...u, aiBehavior: 'engaged' }
              : u
          );
          newLogs.push(
            '🔔 병참선 연쇄 폭파로 적 전군에 총동원 추격 경보가 발령되었습니다!'
          );
        }
      }
    }
  }

  // 요격이나 병참 폭파 같은 불가역 이벤트가 없을 때만 이동 취소 허용
  const canUndo = !overwatchCombat && !depotDestroyedNow;

  let nextState: GameState = {
    ...state,
    grid,
    units,
    playerLostCount,
    depotsDestroyed,
    triggeredDepotEvents,
    activeDialogue,
    dialogueAfterAction,
    lastMoveUndo: canUndo ? undoSnapshot : null,
    battleSubMode: 'idle',
    pendingTarget: null,
    activeCutscene:
      overwatchCombat && !state.settings.skipCutscene ? overwatchCombat : null,
    battleLog: [...newLogs, ...state.battleLog].slice(0, 50),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return { state: nextState, overwatchCombat, depotDestroyedNow, movedPath };
}

/** 직전 순수 이동 1회 되돌리기 */
export function undoLastPlayerMove(state: GameState): GameState {
  if (!state.lastMoveUndo || state.phase !== 'player') return state;
  const snap = state.lastMoveUndo;
  const units = state.units.map((u) =>
    u.id === snap.unitId
      ? {
          ...u,
          x: snap.prevX,
          y: snap.prevY,
          facing: snap.prevFacing,
          ap: snap.prevAp,
          magicCharged: snap.prevMagicCharged,
        }
      : u
  );
  return {
    ...state,
    units,
    selectedUnitId: snap.unitId,
    battleSubMode: 'move',
    pendingTarget: null,
    lastMoveUndo: null,
    battleLog: ['↺ 직전 부대 이동을 취소했습니다.', ...state.battleLog].slice(0, 50),
  };
}

/** 아군 부대 진형 변경 */
export function changePlayerFormation(
  state: GameState,
  unitId: string,
  formation: Formation
): GameState {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.faction !== 'quauda' || unit.formation === formation) return state;

  const cost = FORMATION_MODIFIERS[formation].changeApCost;
  if (unit.ap < cost) return state;

  const units = state.units.map((u) =>
    u.id === unitId
      ? {
          ...u,
          formation,
          ap: u.ap - cost,
          magicCharged: false,
        }
      : u
  );

  return {
    ...state,
    units,
    lastMoveUndo: null,
    battleSubMode: 'idle',
    pendingTarget: null,
    battleLog: [
      `${unit.name}: [${FORMATION_MODIFIERS[formation].name}] 전환 (AP -${cost})`,
      ...state.battleLog,
    ].slice(0, 50),
  };
}

/** 아군 부대 방향 전환 */
export function changePlayerFacing(
  state: GameState,
  unitId: string,
  facing: Direction
): GameState {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.faction !== 'quauda' || unit.facing === facing) return state;
  if (unit.ap < FACING_CHANGE_AP_COST) return state;

  const units = state.units.map((u) =>
    u.id === unitId
      ? {
          ...u,
          facing,
          ap: u.ap - FACING_CHANGE_AP_COST,
          magicCharged: false,
        }
      : u
  );

  return {
    ...state,
    units,
    lastMoveUndo: null,
    battleSubMode: 'idle',
    pendingTarget: null,
  };
}

/** 아군 마도병 마력 충전 */
export function chargePlayerMagic(state: GameState, unitId: string): GameState {
  const unit = state.units.find((u) => u.id === unitId);
  if (
    !unit ||
    unit.faction !== 'quauda' ||
    unit.unitClass !== 'mage' ||
    unit.morale <= 0 ||
    unit.magicCharged ||
    unit.ap < MAGIC_CHARGE_AP_COST
  ) {
    return state;
  }

  const units = state.units.map((u) =>
    u.id === unitId
      ? {
          ...u,
          ap: Math.max(0, u.ap - MAGIC_CHARGE_AP_COST),
          magicCharged: true,
        }
      : u
  );

  return {
    ...state,
    units,
    lastMoveUndo: null,
    battleSubMode: 'idle',
    pendingTarget: null,
    battleLog: [
      `✦ ${unit.name}이(가) 마력을 충전했습니다! (이동·방향전환 없이 다음 턴 포격 가능)`,
      ...state.battleLog,
    ].slice(0, 50),
  };
}

/** 아군 전투 실행 */
export function performPlayerAttack(
  state: GameState,
  stage: StageDefinition,
  attackerId: string,
  defenderId: string,
  actionType: CombatActionType
): { state: GameState; combat: CombatResult | null } {
  const attacker = state.units.find((u) => u.id === attackerId);
  const defender = state.units.find((u) => u.id === defenderId);
  if (!attacker || !defender) return { state, combat: null };

  const prev = previewCombat(
    attacker,
    defender,
    actionType,
    state.units,
    state.grid,
    state.settings.difficulty
  );
  if (!prev.canExecute) return { state, combat: null };

  const encounter = stage.specialEncounters.find(
    (enc) =>
      !state.triggeredEncounters.includes(enc.id) &&
      ((enc.commanderA === attacker.commanderId &&
        enc.commanderB === defender.commanderId) ||
        (enc.commanderB === attacker.commanderId &&
          enc.commanderA === defender.commanderId))
  );

  const { updatedAttacker, updatedDefender, result } = executeCombat(
    attacker,
    defender,
    actionType,
    state.units,
    state.grid,
    false,
    state.settings.difficulty,
    stage.weather
  );

  const units = state.units.map((u) => {
    if (u.id === updatedAttacker.id) return updatedAttacker;
    if (u.id === updatedDefender.id) return updatedDefender;
    return u;
  });

  const enemyKilledCount =
    state.enemyKilledCount + (result.defenderDestroyed ? 1 : 0);
  const playerLostCount =
    state.playerLostCount + (result.attackerDestroyed ? 1 : 0);

  const actionLabel: Record<CombatActionType, string> = {
    melee: '백병전',
    fire: '사격',
    volley: '일제사격',
    grenade: '척탄 돌격',
    magic: '마법 포격',
  };

  const logEntry = `${attacker.name}의 ${actionLabel[actionType]} → ${defender.name} (병력 -${result.defenderTroopsBefore - result.defenderTroopsAfter}, 사기 -${result.defenderMoraleBefore - result.defenderMoraleAfter})${result.defenderDestroyed ? ' [괴멸!]' : ''}`;

  let activeDialogue = encounter
    ? appendDialogueLines(state.activeDialogue, encounter.lines)
    : state.activeDialogue;
  let dialogueAfterAction: GameState['dialogueAfterAction'] = encounter
    ? state.dialogueAfterAction === 'none'
      ? 'battle'
      : state.dialogueAfterAction
    : state.dialogueAfterAction;

  const defeatEv = collectTriggeredUnitDefeatEvents(
    units,
    stage,
    state.triggeredUnitDefeatEvents ?? [],
    activeDialogue,
    dialogueAfterAction
  );
  activeDialogue = defeatEv.activeDialogue;
  dialogueAfterAction = defeatEv.dialogueAfterAction;

  let nextState: GameState = {
    ...state,
    units,
    enemyKilledCount,
    playerLostCount,
    lastMoveUndo: null,
    battleSubMode: 'idle',
    pendingTarget: null,
    triggeredEncounters: encounter
      ? [...state.triggeredEncounters, encounter.id]
      : state.triggeredEncounters,
    triggeredUnitDefeatEvents: defeatEv.triggeredUnitDefeatEvents,
    activeDialogue,
    dialogueAfterAction,
    activeCutscene: state.settings.skipCutscene ? null : result,
    battleLog: [logEntry, ...state.battleLog].slice(0, 50),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return { state: nextState, combat: result };
}

/** 플레이어 턴 종료 → 적 페이즈 전환 (적 증원 포함) */
export function startEnemyPhase(
  state: GameState,
  stage?: StageDefinition
): GameState {
  const isMadKing = state.settings.difficulty === 'mad_king';
  const madKingRecoverBonus = isMadKing ? 2 : 0;

  let units = state.units.map((u) => {
    if (u.troops <= 0) return u;
    if (u.faction !== 'quauda') {
      const cmd = findDivisionCommandStatus(u, state.units);
      const moraleRecover =
        u.morale > 0 ? (cmd.inAura ? 6 : 3) + madKingRecoverBonus : 0;
      return {
        ...u,
        ap: u.maxAp,
        morale: Math.min(u.maxMorale, u.morale + moraleRecover),
        actedThisTurn: false,
      };
    }
    return u;
  });

  const triggeredReinforcements = [...state.triggeredReinforcements];
  let activeDialogue = state.activeDialogue;
  let dialogueAfterAction = state.dialogueAfterAction;
  const newLogs: string[] = [];

  if (stage) {
    for (let idx = 0; idx < stage.reinforcements.length; idx++) {
      const rev = stage.reinforcements[idx];
      if (
        rev.turn === state.turn &&
        rev.phase === 'enemy' &&
        !triggeredReinforcements.includes(idx)
      ) {
        triggeredReinforcements.push(idx);
        const spawned: Battalion[] = [];
        for (const u of rev.units) {
          const safePos = findFreeSpawnCoord(u, [...units, ...spawned], state.grid);
          const enemyMoraleBoost = isMadKing && u.faction !== 'quauda' ? 10 : 0;
          spawned.push({
            ...u,
            x: safePos.x,
            y: safePos.y,
            morale: Math.min(130, u.morale + enemyMoraleBoost),
            maxMorale: Math.min(130, u.maxMorale + enemyMoraleBoost),
            battalionStats: { ...u.battalionStats },
            divisionStats: { ...u.divisionStats },
            actedThisTurn: false,
          });
        }
        units = [...units, ...spawned];
        if (rev.lines.length > 0) {
          activeDialogue = appendDialogueLines(activeDialogue, rev.lines);
          if (dialogueAfterAction === 'none') dialogueAfterAction = 'battle';
        }
        newLogs.push(`⚠ 제${state.turn}턴 적군 증원 부대가 출현했습니다!`);
      }
    }
  }

  return {
    ...state,
    phase: 'enemy',
    units,
    lastMoveUndo: null,
    battleSubMode: 'idle',
    pendingTarget: null,
    triggeredReinforcements,
    activeDialogue,
    dialogueAfterAction,
    phaseBanner: {
      label: 'ENEMY PHASE',
      subLabel: `TURN ${state.turn} · 적군 작전 행동`,
      faction: units.some((u) => u.troops > 0 && u.faction === 'cornell')
        ? 'cornell'
        : 'raul',
    },
    battleLog: [...newLogs, ...state.battleLog].slice(0, 50),
  };
}

/** 적군 1개 대대 제병협동 우선순위에 따라 순차 실행 */
export function stepEnemyAi(
  state: GameState,
  stage: StageDefinition
): {
  state: GameState;
  done: boolean;
  combat: CombatResult | null;
  actedUnitId?: string;
  movedTo?: GridCoord;
  movedPath?: GridCoord[];
} {
  const nextEnemy = selectNextEnemyActor(state.units);

  if (!nextEnemy) {
    return { state, done: true, combat: null };
  }

  const outcome = executeSingleEnemyUnitTurn(
    nextEnemy.id,
    state.units,
    state.grid,
    stage,
    state.settings.difficulty
  );

  let playerLostCount = state.playerLostCount;
  let enemyKilledCount = state.enemyKilledCount;

  for (const c of outcome.combats) {
    if (c.defenderFaction === 'quauda' && c.defenderDestroyed) playerLostCount++;
    if (c.attackerFaction === 'quauda' && c.attackerDestroyed) playerLostCount++;
    if (c.defenderFaction !== 'quauda' && c.defenderDestroyed) enemyKilledCount++;
    if (c.attackerFaction !== 'quauda' && c.attackerDestroyed) enemyKilledCount++;
  }

  const latestCombat =
    outcome.combats.length > 0
      ? outcome.combats[outcome.combats.length - 1]
      : null;

  // 적군 행동 중 발생한 모든 교전(요격+본공격 포함)에 대해 특수 교전 회화 체크
  let triggeredEncounters = state.triggeredEncounters;
  let activeDialogue = state.activeDialogue;
  let dialogueAfterAction = state.dialogueAfterAction;
  for (const c of outcome.combats) {
    const enc = stage.specialEncounters.find(
      (e) =>
        !triggeredEncounters.includes(e.id) &&
        ((e.commanderA === c.attackerCommanderId &&
          e.commanderB === c.defenderCommanderId) ||
          (e.commanderB === c.attackerCommanderId &&
            e.commanderA === c.defenderCommanderId))
    );
    if (enc) {
      triggeredEncounters = [...triggeredEncounters, enc.id];
      activeDialogue = appendDialogueLines(activeDialogue, enc.lines);
      if (dialogueAfterAction === 'none') dialogueAfterAction = 'battle';
    }
  }

  const defeatEv = collectTriggeredUnitDefeatEvents(
    outcome.units,
    stage,
    state.triggeredUnitDefeatEvents ?? [],
    activeDialogue,
    dialogueAfterAction
  );
  activeDialogue = defeatEv.activeDialogue;
  dialogueAfterAction = defeatEv.dialogueAfterAction;

  let nextState: GameState = {
    ...state,
    units: outcome.units,
    playerLostCount,
    enemyKilledCount,
    triggeredEncounters,
    triggeredUnitDefeatEvents: defeatEv.triggeredUnitDefeatEvents,
    activeDialogue,
    dialogueAfterAction,
    activeCutscene:
      latestCombat && !state.settings.skipCutscene ? latestCombat : null,
    battleLog: [...outcome.logs, ...state.battleLog].slice(0, 50),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return {
    state: nextState,
    done: false,
    combat: latestCombat,
    actedUnitId: nextEnemy.id,
    movedTo: outcome.movedTo,
    movedPath: outcome.movedPath,
  };
}

/** 적 턴 완료 → 다음 턴 플레이어 페이즈 전환 (AP·사기 회복 + 사기0 수습 규칙 + 증원 + 중도 턴 회화) */
export function startNextPlayerTurn(
  state: GameState,
  stage: StageDefinition
): GameState {
  const nextTurn = state.turn + 1;
  const diffBonus = state.settings.difficulty === 'strategist' ? 3 : 0;
  const newLogs: string[] = [];

  let units = state.units.map((u) => {
    if (u.troops <= 0) return u;
    if (u.faction === 'quauda') {
      const cmd = findDivisionCommandStatus(u, state.units);
      const onCastle = state.grid[u.y]?.[u.x] === 'castle';
      const castleMoraleBonus = onCastle ? 4 : 0;

      let moraleRecover = 0;
      if (u.morale > 0) {
        moraleRecover = (cmd.inAura ? 8 : 4) + diffBonus + castleMoraleBonus;
      } else if (cmd.inAura || onCastle) {
        moraleRecover = 6 + diffBonus + castleMoraleBonus;
        newLogs.push(
          `🎺 ${u.name}: 사단 지휘권·성채 안에서 패주 대열을 수습했습니다! (사기 +${moraleRecover})`
        );
      } else if (state.settings.difficulty === 'strategist') {
        moraleRecover = 4 + diffBonus;
      } else {
        moraleRecover = 0;
        newLogs.push(
          `⚠ ${u.name}: 사기 0 패주 상태! 사단 직영(3칸) 합류 또는 성채 거점 수습이 필요합니다.`
        );
      }

      let nextAmmo = u.ammo;
      if (onCastle && u.unitClass !== 'mage' && u.ammo < u.maxAmmo) {
        nextAmmo = Math.min(u.maxAmmo, u.ammo + 20);
        const gained = nextAmmo - u.ammo;
        if (gained > 0) {
          newLogs.push(`📦 ${u.name}: 성채 거점에서 탄약 +${gained}발 보급 완료`);
        }
      }

      return {
        ...u,
        ap: u.maxAp,
        ammo: nextAmmo,
        morale: Math.min(u.maxMorale, u.morale + moraleRecover),
        actedThisTurn: false,
      };
    }
    return u;
  });

  const triggeredReinforcements = [...state.triggeredReinforcements];
  const triggeredTurnEvents = [...state.triggeredTurnEvents];
  let activeDialogue = state.activeDialogue;
  let dialogueAfterAction = state.dialogueAfterAction;

  for (let idx = 0; idx < stage.reinforcements.length; idx++) {
    const rev = stage.reinforcements[idx];
    if (
      rev.turn === nextTurn &&
      rev.phase === 'player' &&
      !triggeredReinforcements.includes(idx)
    ) {
      triggeredReinforcements.push(idx);
      const spawned: Battalion[] = [];
      for (const u of rev.units) {
        const safePos = findFreeSpawnCoord(u, [...units, ...spawned], state.grid);
        spawned.push({
          ...u,
          x: safePos.x,
          y: safePos.y,
          battalionStats: { ...u.battalionStats },
          divisionStats: { ...u.divisionStats },
          actedThisTurn: false,
        });
      }
      units = [...units, ...spawned];
      if (rev.lines.length > 0) {
        activeDialogue = appendDialogueLines(activeDialogue, rev.lines);
        if (dialogueAfterAction === 'none') dialogueAfterAction = 'battle';
      }
      newLogs.push(`🎺 제${nextTurn}턴 아군 증원 부대 도착!`);
    }
  }

  // 전투 중 턴 드라마 이벤트 체크 (증원 회화가 있어도 누락 없이 이어붙임)
  if (stage.turnEvents) {
    const te = stage.turnEvents.find(
      (ev) => ev.turn === nextTurn && !triggeredTurnEvents.includes(ev.id)
    );
    if (te) {
      triggeredTurnEvents.push(te.id);
      activeDialogue = appendDialogueLines(activeDialogue, te.lines);
      if (dialogueAfterAction === 'none') dialogueAfterAction = 'battle';
    }
  }

  let nextState: GameState = {
    ...state,
    turn: nextTurn,
    phase: 'player',
    units,
    lastMoveUndo: null,
    battleSubMode: 'idle',
    pendingTarget: null,
    triggeredReinforcements,
    triggeredTurnEvents,
    activeDialogue,
    dialogueAfterAction,
    phaseBanner: {
      label: 'QUAUDA PHASE',
      subLabel: `TURN ${nextTurn} · 쿼다 왕국군 작전`,
      faction: 'quauda',
    },
    battleLog: [...newLogs, ...state.battleLog].slice(0, 50),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return nextState;
}

function applyOutcomeCheck(state: GameState, stage: StageDefinition): GameState {
  if (
    state.screen === 'stage_clear' ||
    state.screen === 'game_over' ||
    state.screen === 'campaign_ending'
  ) {
    return state;
  }

  const outcome = evaluateVictoryDefeat(state, stage);
  if (outcome.status === 'victory') {
    const cleared = state.clearedStages.includes(stage.id)
      ? state.clearedStages
      : [...state.clearedStages, stage.id].sort((a, b) => a - b);
    saveClearedStages(cleared);

    const featAchieved = evaluateTacticalFeat(state, stage);
    const prevFeats = state.stageFeats ?? {};
    const nextFeats = {
      ...prevFeats,
      [stage.id]: Boolean(prevFeats[stage.id] || featAchieved),
    };
    saveStageFeats(nextFeats);

    const grade = computeStageGrade(state, stage);
    const prevGrade = state.stageGrades[stage.id];
    const bestGrade =
      prevGrade && GRADE_ORDER[prevGrade] > GRADE_ORDER[grade]
        ? prevGrade
        : grade;
    const nextGrades = { ...state.stageGrades, [stage.id]: bestGrade };
    saveStageGrades(nextGrades);

    const isFinal = stage.id === 5;
    return {
      ...state,
      clearedStages: cleared,
      stageGrades: nextGrades,
      stageFeats: nextFeats,
      lastClearGrade: grade,
      lastFeatAchieved: featAchieved,
      resultMessage: outcome.reason,
      // 직전 특수 교전·지휘관 격파 대사가 있었다면 증발시키지 않고 승리 회화로 자연스럽게 이어붙임
      activeDialogue: appendDialogueLines(state.activeDialogue, stage.victoryDialogue),
      dialogueAfterAction: isFinal ? 'campaign_ending' : 'stage_clear',
    };
  }

  if (outcome.status === 'defeat') {
    return {
      ...state,
      resultMessage: outcome.reason,
      activeDialogue: appendDialogueLines(state.activeDialogue, stage.defeatDialogue),
      dialogueAfterAction: 'game_over',
    };
  }

  return state;
}

export function setBattleSubMode(
  state: GameState,
  subMode: BattleSubMode
): GameState {
  return {
    ...state,
    battleSubMode: subMode,
    pendingTarget: null,
  };
}

// === localStorage 세이브/로드 & 전술 등급·특무 유틸 ===

export function loadClearedStages(): number[] {
  try {
    const raw = localStorage.getItem(CLEARED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((n) => typeof n === 'number')
      : [];
  } catch {
    return [];
  }
}

export function saveClearedStages(stages: number[]): void {
  try {
    localStorage.setItem(CLEARED_STORAGE_KEY, JSON.stringify(stages));
  } catch {
    // 저장 불가 환경 무시
  }
}

export function loadStageGrades(): Record<number, StageGrade> {
  try {
    const raw = localStorage.getItem(GRADES_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, StageGrade>;
  } catch {
    return {};
  }
}

export function saveStageGrades(grades: Record<number, StageGrade>): void {
  try {
    localStorage.setItem(GRADES_STORAGE_KEY, JSON.stringify(grades));
  } catch {
    // 저장 불가 환경 무시
  }
}

export function loadStageFeats(): Record<number, boolean> {
  try {
    const raw = localStorage.getItem(FEATS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, boolean>;
  } catch {
    return {};
  }
}

export function saveStageFeats(feats: Record<number, boolean>): void {
  try {
    localStorage.setItem(FEATS_STORAGE_KEY, JSON.stringify(feats));
  } catch {
    // 저장 불가 환경 무시
  }
}

export function loadSaveSlots(): Record<string, SaveSlotData> {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SaveSlotData>;
  } catch {
    return {};
  }
}

export function saveGameToSlot(
  slotId: string,
  state: GameState,
  stageTitle: string
): boolean {
  try {
    const slots = loadSaveSlots();
    const cleanState: GameState = {
      ...state,
      activeCutscene: null,
      phaseBanner: null,
      battleSubMode: 'idle',
      pendingTarget: null,
      lastMoveUndo: null,
    };
    slots[slotId] = {
      slotId,
      savedAt: new Date().toLocaleString('ko-KR'),
      stageId: state.stageId,
      stageTitle,
      turn: state.turn,
      difficulty: state.settings.difficulty,
      state: cleanState,
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(slots));
    return true;
  } catch {
    return false;
  }
}

export function deleteSaveSlot(slotId: string): boolean {
  try {
    const slots = loadSaveSlots();
    if (!(slotId in slots)) return false;
    delete slots[slotId];
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(slots));
    return true;
  } catch {
    return false;
  }
}
