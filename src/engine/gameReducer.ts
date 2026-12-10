import { executeSingleEnemyUnitTurn } from './ai';
import {
  executeCombat,
  findOverwatchShooter,
  previewCombat,
} from './combat';
import { findDivisionCommandStatus } from './commandAura';
import {
  FACING_CHANGE_AP_COST,
  FORMATION_MODIFIERS,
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
  Direction,
  Formation,
  GameState,
  GridCoord,
  SaveSlotData,
  StageDefinition,
  TacticalSettings,
  TerrainType,
} from './types';

const SAVE_STORAGE_KEY = 'adf2_save_slots_v1';
const CLEARED_STORAGE_KEY = 'adf2_cleared_stages_v1';

export const DEFAULT_SETTINGS: TacticalSettings = {
  showCommandAura: true,
  showTacticalGuide: true,
  cutsceneSpeed: 1,
  skipCutscene: false,
  soundEnabled: true,
  bgmVolume: 0.45,
};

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
    playerLostCount: 0,
    enemyKilledCount: 0,
    depotsDestroyed: 0,
    totalDepots: 0,
    triggeredEncounters: [],
    triggeredReinforcements: [],
    activeDialogue: null,
    dialogueAfterAction: 'none',
    activeCutscene: null,
    phaseBanner: null,
    battleLog: [],
    clearedStages: loadClearedStages(),
    settings: { ...DEFAULT_SETTINGS },
    resultMessage: '',
  };
}

/** 스테이지 시작 상태 생성 (오프닝 회화 → 브리핑 → 전장 순) */
export function initStageState(
  stage: StageDefinition,
  prevSettings: TacticalSettings,
  clearedStages: number[],
  skipOpening = false
): GameState {
  const gridCopy: TerrainType[][] = stage.grid.map((row) => [...row]);
  let depotCount = 0;
  for (const row of gridCopy) {
    for (const t of row) {
      if (t === 'depot') depotCount++;
    }
  }

  const unitsCopy: Battalion[] = stage.initialUnits.map((u) => ({
    ...u,
    battalionStats: { ...u.battalionStats },
    divisionStats: { ...u.divisionStats },
    actedThisTurn: false,
  }));

  const firstPlayer = unitsCopy.find((u) => u.faction === 'quauda');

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
    playerLostCount: 0,
    enemyKilledCount: 0,
    depotsDestroyed: 0,
    totalDepots: depotCount,
    triggeredEncounters: [],
    triggeredReinforcements: [],
    activeDialogue: skipOpening ? null : stage.openingDialogue,
    dialogueAfterAction: skipOpening ? 'none' : 'briefing',
    activeCutscene: null,
    phaseBanner: null,
    battleLog: [`[${stage.chapterLabel}] ${stage.title} 작전 개시`],
    clearedStages,
    settings: { ...prevSettings },
    resultMessage: '',
  };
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

  // 1) 패배 조건 우선 점검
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

  // 2) 승리 조건 점검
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

/** 아군 부대 이동 실행 (경로상 적 요격 사격 + 병참 기지 습격 파괴 처리 포함) */
export function movePlayerUnit(
  state: GameState,
  stage: StageDefinition,
  unitId: string,
  dest: GridCoord
): { state: GameState; overwatchCombat: CombatResult | null; depotDestroyedNow: boolean } {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.faction !== 'quauda' || unit.troops <= 0) {
    return { state, overwatchCombat: null, depotDestroyedNow: false };
  }

  const reachable = computeReachableTiles(unit, state.units, state.grid);
  const node = reachable.get(coordKey(dest.x, dest.y));
  if (!node) {
    return { state, overwatchCombat: null, depotDestroyedNow: false };
  }

  let units = state.units.map((u) => ({ ...u }));
  const grid = state.grid.map((r) => [...r]);
  let currentUnit = { ...unit };
  let overwatchCombat: CombatResult | null = null;
  let playerLostCount = state.playerLostCount;
  let depotsDestroyed = state.depotsDestroyed;
  let depotDestroyedNow = false;
  const newLogs: string[] = [];

  for (let i = 1; i < node.path.length; i++) {
    const prevCoord = node.path[i - 1];
    const stepCoord = node.path[i];
    const stepReach = computeReachableTiles(currentUnit, units, grid).get(
      coordKey(stepCoord.x, stepCoord.y)
    );
    const stepCost = stepReach ? stepReach.cost : Math.ceil(node.cost / (node.path.length - 1));

    currentUnit = {
      ...currentUnit,
      x: stepCoord.x,
      y: stepCoord.y,
      facing: getDirectionBetween(prevCoord, stepCoord),
      ap: Math.max(0, currentUnit.ap - stepCost),
      // 원작 규칙: 마도병은 한 칸이라도 움직이면 모은 마력이 즉시 해제됨
      magicCharged: false,
    };

    units = units.map((u) => (u.id === currentUnit.id ? currentUnit : u));

    // 병참 기지 타일 습격 파괴 (Stage 2 등)
    if (grid[stepCoord.y][stepCoord.x] === 'depot') {
      grid[stepCoord.y][stepCoord.x] = 'wasteland';
      depotsDestroyed += 1;
      depotDestroyedNow = true;
      newLogs.push(
        `🔥 ${currentUnit.name}이(가) 적 병참 거점을 기습 폭파했습니다! (${depotsDestroyed}/${state.totalDepots})`
      );
    }

    // 이동 중 적군 요격 사격 발동 체크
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
        true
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
      if (currentUnit.morale <= 0) {
        break;
      }
    }
  }

  let nextState: GameState = {
    ...state,
    grid,
    units,
    playerLostCount,
    depotsDestroyed,
    battleSubMode: 'idle',
    pendingTarget: null,
    activeCutscene:
      overwatchCombat && !state.settings.skipCutscene ? overwatchCombat : null,
    battleLog: [...newLogs, ...state.battleLog].slice(0, 40),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return { state: nextState, overwatchCombat, depotDestroyedNow };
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
    battleSubMode: 'idle',
    pendingTarget: null,
    battleLog: [
      `${unit.name}: [${FORMATION_MODIFIERS[formation].name}] 전환 (AP -${cost})`,
      ...state.battleLog,
    ].slice(0, 40),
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
          // 원작 규칙: 사소한 방향 전환도 마도병 충전 해제
          magicCharged: false,
        }
      : u
  );

  return {
    ...state,
    units,
    battleSubMode: 'idle',
    pendingTarget: null,
  };
}

/** 아군 마도병 마력 충전 (1턴 소비, 이동/회전 시 해제) */
export function chargePlayerMagic(state: GameState, unitId: string): GameState {
  const unit = state.units.find((u) => u.id === unitId);
  if (
    !unit ||
    unit.faction !== 'quauda' ||
    unit.unitClass !== 'mage' ||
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
    battleSubMode: 'idle',
    pendingTarget: null,
    battleLog: [
      `✦ ${unit.name}이(가) 마력을 충전했습니다! (이동·방향전환 없이 다음 턴 포격 가능)`,
      ...state.battleLog,
    ].slice(0, 40),
  };
}

/** 아군 전투 실행 (특수 지휘관 교전 회화 체크 포함) */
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

  const prev = previewCombat(attacker, defender, actionType, state.units, state.grid);
  if (!prev.canExecute) return { state, combat: null };

  // 특수 지휘관 교전 회화 체크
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
    state.grid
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

  let nextState: GameState = {
    ...state,
    units,
    enemyKilledCount,
    playerLostCount,
    battleSubMode: 'idle',
    pendingTarget: null,
    triggeredEncounters: encounter
      ? [...state.triggeredEncounters, encounter.id]
      : state.triggeredEncounters,
    activeDialogue: encounter ? encounter.lines : state.activeDialogue,
    dialogueAfterAction: encounter ? 'battle' : state.dialogueAfterAction,
    activeCutscene: state.settings.skipCutscene ? null : result,
    battleLog: [logEntry, ...state.battleLog].slice(0, 40),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return { state: nextState, combat: result };
}

/** 플레이어 턴 종료 → 적 페이즈 전환 및 적 AP 회복 */
export function startEnemyPhase(state: GameState): GameState {
  const units = state.units.map((u) => {
    if (u.troops <= 0) return u;
    if (u.faction !== 'quauda') {
      const cmd = findDivisionCommandStatus(u, state.units);
      const moraleRecover = u.morale > 0 ? (cmd.inAura ? 6 : 3) : 0;
      return {
        ...u,
        ap: u.maxAp,
        morale: Math.min(u.maxMorale, u.morale + moraleRecover),
        actedThisTurn: false,
      };
    }
    return u;
  });

  return {
    ...state,
    phase: 'enemy',
    units,
    battleSubMode: 'idle',
    pendingTarget: null,
    phaseBanner: {
      label: 'ENEMY PHASE',
      subLabel: `TURN ${state.turn} · 적군 작전 행동`,
      faction: state.units.some((u) => u.troops > 0 && u.faction === 'cornell')
        ? 'cornell'
        : 'raul',
    },
  };
}

/** 적군 1개 대대 순차 실행 (UI에서 틱 단위로 호출하거나 테스트에서 루프 실행) */
export function stepEnemyAi(
  state: GameState,
  stage: StageDefinition
): { state: GameState; done: boolean; combat: CombatResult | null } {
  const nextEnemy = state.units.find(
    (u) => u.troops > 0 && u.faction !== 'quauda' && !u.actedThisTurn
  );

  if (!nextEnemy) {
    return { state, done: true, combat: null };
  }

  const outcome = executeSingleEnemyUnitTurn(
    nextEnemy.id,
    state.units,
    state.grid,
    stage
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

  let nextState: GameState = {
    ...state,
    units: outcome.units,
    playerLostCount,
    enemyKilledCount,
    activeCutscene:
      latestCombat && !state.settings.skipCutscene ? latestCombat : null,
    battleLog: [...outcome.logs, ...state.battleLog].slice(0, 40),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return { state: nextState, done: false, combat: latestCombat };
}

/** 적 턴 완료 → 다음 턴 플레이어 페이즈 전환 (AP·사기 회복 + 증원 이벤트 체크) */
export function startNextPlayerTurn(
  state: GameState,
  stage: StageDefinition
): GameState {
  const nextTurn = state.turn + 1;

  // 아군 AP 회복 및 미교전 휴식 사기 소폭 회복 (사단 지휘권 내 보너스)
  let units = state.units.map((u) => {
    if (u.troops <= 0) return u;
    if (u.faction === 'quauda') {
      const cmd = findDivisionCommandStatus(u, state.units);
      const moraleRecover = u.morale > 0 ? (cmd.inAura ? 8 : 4) : 4;
      return {
        ...u,
        ap: u.maxAp,
        morale: Math.min(u.maxMorale, u.morale + moraleRecover),
        actedThisTurn: false,
      };
    }
    return u;
  });

  // 턴별 증원 이벤트 점검
  const triggeredReinforcements = [...state.triggeredReinforcements];
  let activeDialogue = state.activeDialogue;
  let dialogueAfterAction = state.dialogueAfterAction;
  const newLogs: string[] = [];

  for (let idx = 0; idx < stage.reinforcements.length; idx++) {
    const rev = stage.reinforcements[idx];
    if (
      rev.turn === nextTurn &&
      rev.phase === 'player' &&
      !triggeredReinforcements.includes(idx)
    ) {
      triggeredReinforcements.push(idx);
      const spawned = rev.units.map((u) => ({
        ...u,
        battalionStats: { ...u.battalionStats },
        divisionStats: { ...u.divisionStats },
        actedThisTurn: false,
      }));
      units = [...units, ...spawned];
      if (rev.lines.length > 0) {
        activeDialogue = rev.lines;
        dialogueAfterAction = 'battle';
      }
      newLogs.push(`🎺 제${nextTurn}턴 증원 부대 도착!`);
    }
  }

  let nextState: GameState = {
    ...state,
    turn: nextTurn,
    phase: 'player',
    units,
    battleSubMode: 'idle',
    pendingTarget: null,
    triggeredReinforcements,
    activeDialogue,
    dialogueAfterAction,
    phaseBanner: {
      label: 'QUAUDA PHASE',
      subLabel: `TURN ${nextTurn} · 쿼다 왕국군 작전`,
      faction: 'quauda',
    },
    battleLog: [...newLogs, ...state.battleLog].slice(0, 40),
  };

  nextState = applyOutcomeCheck(nextState, stage);
  return nextState;
}

/** 승패 판정 후 상태 전이 적용 */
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
    const isFinal = stage.id === 5;
    return {
      ...state,
      clearedStages: cleared,
      resultMessage: outcome.reason,
      activeDialogue: stage.victoryDialogue,
      dialogueAfterAction: isFinal ? 'campaign_ending' : 'stage_clear',
    };
  }

  if (outcome.status === 'defeat') {
    return {
      ...state,
      resultMessage: outcome.reason,
      activeDialogue: stage.defeatDialogue,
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

// === localStorage 세이브/로드 유틸 ===

export function loadClearedStages(): number[] {
  try {
    const raw = localStorage.getItem(CLEARED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function saveClearedStages(stages: number[]): void {
  try {
    localStorage.setItem(CLEARED_STORAGE_KEY, JSON.stringify(stages));
  } catch {
    // 사파리 프라이빗 모드 등 저장 불가 환경 무시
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
    };
    slots[slotId] = {
      slotId,
      savedAt: new Date().toLocaleString('ko-KR'),
      stageId: state.stageId,
      stageTitle,
      turn: state.turn,
      state: cleanState,
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(slots));
    return true;
  } catch {
    return false;
  }
}
