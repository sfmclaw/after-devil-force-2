import { describe, expect, it } from 'vitest';
import { getBattleShout } from '../src/data/characters';
import { createBattalion, parseTerrainGrid } from '../src/data/stages/helpers';
import { STAGE_1 } from '../src/data/stages/stage1';
import { STAGE_2 } from '../src/data/stages/stage2';
import { STAGE_3 } from '../src/data/stages/stage3';
import { STAGE_4 } from '../src/data/stages/stage4';
import { STAGE_5 } from '../src/data/stages/stage5';
import {
  executeSingleEnemyUnitTurn,
  selectNextEnemyActor,
} from '../src/engine/ai';
import {
  executeCombat,
  findOverwatchShooter,
  getAllEnemyThreatTiles,
  getMagicRangeTiles,
  isInMagicRange,
  previewCombat,
} from '../src/engine/combat';
import {
  calculateEffectiveStats,
  findDivisionCommandStatus,
} from '../src/engine/commandAura';
import {
  getFireApCost,
  getTerrainMoveCost,
  getVolleyApCost,
  isSameSide,
} from '../src/engine/constants';
import {
  chargePlayerMagic,
  computeStageGrade,
  DEFAULT_SETTINGS,
  deleteSaveSlot,
  evaluateTacticalFeat,
  evaluateVictoryDefeat,
  findFreeSpawnCoord,
  initStageState,
  loadSavedSettings,
  loadSaveSlots,
  movePlayerUnit,
  performPlayerAttack,
  saveGameToSlot,
  saveSettings,
  startEnemyPhase,
  startNextPlayerTurn,
  undoLastPlayerMove,
} from '../src/engine/gameReducer';
import { computeReachableTiles } from '../src/engine/pathfinding';
import {
  centerCameraOnTile,
  gridToWorld,
  pickBattlefieldTile,
} from '../src/renderer/isometricMap';

describe('원작 핵심 전술 규칙 및 고도화 엔진 검증', () => {
  it('사단 지휘권(맨해튼 3칸 마름모) 및 2×3 고정계수 행렬 곱산 정확성', () => {
    const grid = parseTerrainGrid(['RRRRR', 'RRRRR', 'RRRRR', 'RRRRR', 'RRRRR']);
    const hq = createBattalion({
      id: 'hq',
      name: '1사단 직영',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'div1',
      divisionName: '제1사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 0,
      y: 0,
      facing: 'E',
      troops: 1000,
    });
    const nearSub = createBattalion({
      id: 'sub_near',
      name: '전위대대',
      commanderId: 'officer_quauda',
      faction: 'quauda',
      divisionId: 'div1',
      divisionName: '제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'infantry',
      x: 2,
      y: 1, // 맨해튼 거리 3 (지휘권 내)
      facing: 'E',
      troops: 900,
      battalionStats: { meleeAtk: 1.2, fireAtk: 1.1 },
    });
    const farSub = { ...nearSub, id: 'sub_far', x: 3, y: 1 }; // 거리 4 (이탈)

    const nearCmd = findDivisionCommandStatus(nearSub, [hq, nearSub]);
    expect(nearCmd.inAura).toBe(true);
    expect(nearCmd.distance).toBe(3);

    const nearStats = calculateEffectiveStats(nearSub, [hq, nearSub], grid);
    expect(nearStats.combinedMatrix.meleeAtk).toBeCloseTo(1.25 * 1.2 * 1.15, 3);

    const farCmd = findDivisionCommandStatus(farSub, [hq, farSub]);
    expect(farCmd.inAura).toBe(false);

    const farStats = calculateEffectiveStats(farSub, [hq, farSub], grid);
    expect(farStats.divisionMatrix.meleeAtk).toBe(1.0);
    expect(farStats.combinedMatrix.meleeAtk).toBeCloseTo(1.2 * 1.15, 3);
  });

  it('쿼다군 정예 보정: 사격/일제사격 AP 1 우위 및 설원 이동 AP -1 우위', () => {
    expect(getFireApCost('infantry', 'quauda')).toBe(5);
    expect(getFireApCost('infantry', 'raul')).toBe(6);
    expect(getVolleyApCost('infantry', 'quauda')).toBe(6);
    expect(getVolleyApCost('infantry', 'cornell')).toBe(7);

    expect(getTerrainMoveCost('snow', 'infantry', 'quauda')).toBe(3);
    expect(getTerrainMoveCost('snow', 'infantry', 'raul')).toBe(4);
    expect(getTerrainMoveCost('snow', 'dragoon', 'quauda')).toBe(2);
    expect(getTerrainMoveCost('snow', 'cavalry', 'cornell')).toBe(4);
  });

  it('원작 특수 규칙: 보병/중보병은 기병의 후방에서 백병전을 걸 수 없다', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const quaudaInf = createBattalion({
      id: 'inf',
      name: '보병대대',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'd1',
      divisionName: '1사단',
      unitClass: 'infantry',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 900,
    });
    const enemyCavFacingEast = createBattalion({
      id: 'cav',
      name: '적 기병',
      commanderId: 'conrat',
      faction: 'raul',
      divisionId: 'r3',
      divisionName: '라울 3사단',
      unitClass: 'cavalry',
      x: 1,
      y: 1,
      facing: 'E',
      troops: 800,
    });

    const rearMelee = previewCombat(
      quaudaInf,
      enemyCavFacingEast,
      'melee',
      [quaudaInf, enemyCavFacingEast],
      grid
    );
    expect(rearMelee.relativeFacing).toBe('rear');
    expect(rearMelee.canExecute).toBe(false);
    expect(rearMelee.blockedReason).toContain('기병의 후방');

    const enemyCavFacingWest = { ...enemyCavFacingEast, facing: 'W' as const };
    const frontMelee = previewCombat(
      quaudaInf,
      enemyCavFacingWest,
      'melee',
      [quaudaInf, enemyCavFacingWest],
      grid
    );
    expect(frontMelee.relativeFacing).toBe('front');
    expect(frontMelee.canExecute).toBe(true);
  });

  it('원작 마도병 전방 6칸 마름모 사거리(24칸) 및 이동 시 충전 해제', () => {
    const mage = createBattalion({
      id: 'mage',
      name: '게르다 마도단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'qm',
      divisionName: '마도단',
      unitClass: 'mage',
      x: 2,
      y: 5,
      facing: 'E',
      troops: 30,
    });

    expect(isInMagicRange(mage, { x: 8, y: 5 })).toBe(true);
    expect(isInMagicRange(mage, { x: 8, y: 6 })).toBe(false);
    expect(isInMagicRange(mage, { x: 7, y: 4 })).toBe(true);
    expect(isInMagicRange(mage, { x: 7, y: 7 })).toBe(false);
    expect(isInMagicRange(mage, { x: 5, y: 2 })).toBe(true);
    expect(isInMagicRange(mage, { x: 5, y: 8 })).toBe(true);
    expect(isInMagicRange(mage, { x: 1, y: 5 })).toBe(false);
    expect(isInMagicRange(mage, { x: 2, y: 4 })).toBe(false);

    const tiles = getMagicRangeTiles(mage, 14, 12);
    expect(tiles.length).toBe(24);

    const baseState = initStageState(
      STAGE_1,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false, bgmVolume: 0 },
      [],
      true
    );
    const withMage = {
      ...baseState,
      screen: 'battle' as const,
      units: [mage],
    };
    const charged = chargePlayerMagic(withMage, 'mage');
    expect(charged.units[0].magicCharged).toBe(true);
    const moved = movePlayerUnit(
      { ...charged, units: [{ ...charged.units[0], ap: 10 }] },
      STAGE_1,
      'mage',
      { x: 3, y: 5 }
    );
    expect(moved.state.units[0].magicCharged).toBe(false);
    expect(moved.movedPath.length).toBeGreaterThanOrEqual(2);
  });

  it('용기병 척탄 돌격은 반격 불가·사용 횟수 감소·컷인 대사 출력 및 막대한 사기/병력 피해', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const dragoon = createBattalion({
      id: 'drg',
      name: '리시너 용기병',
      commanderId: 'risina',
      faction: 'quauda',
      divisionId: 'qd',
      divisionName: '용기병',
      isDivisionHQ: true,
      unitClass: 'dragoon',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 1000,
    });
    const target = createBattalion({
      id: 'enemy',
      name: '적 중보병',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'rd',
      divisionName: '라울',
      unitClass: 'heavy_infantry',
      x: 1,
      y: 1,
      facing: 'W',
      troops: 900,
      morale: 45,
    });

    expect(dragoon.maxAp).toBe(18);
    expect(dragoon.grenades).toBe(5);

    const { updatedAttacker, updatedDefender, result } = executeCombat(
      dragoon,
      target,
      'grenade',
      [dragoon, target],
      grid,
      false,
      'classic',
      'snow'
    );
    expect(result.counterOccurred).toBe(false);
    expect(result.weather).toBe('snow');
    expect(result.shoutText).toBeTruthy();
    expect(updatedAttacker.grenades).toBe(4);
    expect(updatedAttacker.troops).toBe(1000);
    expect(updatedDefender.troops).toBeLessThan(target.troops - 250);
    expect(updatedDefender.morale).toBe(0);
  });

  it('진형 효과: 종렬 정면 백병 > 방형, 산개 마법 방어 > 횡렬', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const atkSquare = createBattalion({
      id: 'a',
      name: '아군',
      commanderId: 'radus',
      faction: 'quauda',
      divisionId: 'q1',
      divisionName: '근위',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 0,
      y: 1,
      facing: 'E',
      formation: 'square',
      troops: 800,
    });
    const atkColumn = { ...atkSquare, formation: 'column' as const };
    const def = createBattalion({
      id: 'd',
      name: '적군',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'W',
      formation: 'square',
      troops: 800,
    });

    const sqPrev = previewCombat(atkSquare, def, 'melee', [atkSquare, def], grid);
    const colPrev = previewCombat(atkColumn, def, 'melee', [atkColumn, def], grid);
    expect(colPrev.estimatedDefenderTroopLoss).toBeGreaterThan(
      sqPrev.estimatedDefenderTroopLoss * 1.4
    );
  });

  it('요격 사격: 사격 AP와 탄약을 남긴 보병 전방 1칸에 적이 진입 시 자동 감지', () => {
    const watcher = createBattalion({
      id: 'w',
      name: '대기 보병',
      commanderId: 'cassis',
      faction: 'quauda',
      divisionId: 'q2',
      divisionName: '2사단',
      unitClass: 'infantry',
      x: 3,
      y: 3,
      facing: 'W',
      troops: 800,
    });
    const enemy = createBattalion({
      id: 'e',
      name: '접근 적군',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 3,
      facing: 'E',
      troops: 800,
    });

    const hit = findOverwatchShooter(enemy, { x: 2, y: 3 }, [watcher, enemy], 10, 10);
    expect(hit?.id).toBe('w');

    const lowApWatcher = { ...watcher, ap: 3 };
    const miss = findOverwatchShooter(enemy, { x: 2, y: 3 }, [lowApWatcher, enemy], 10, 10);
    expect(miss).toBeNull();
  });

  it('순수 이동 1회 되돌리기(undoLastPlayerMove)가 좌표·방향·AP를 완벽히 복원한다', () => {
    const baseState = initStageState(
      STAGE_1,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
      [],
      true
    );
    const battleState = { ...baseState, screen: 'battle' as const };
    const first = battleState.units.find((u) => u.faction === 'quauda')!;
    const origX = first.x;
    const origY = first.y;
    const origAp = first.ap;

    const { state: movedState } = movePlayerUnit(battleState, STAGE_1, first.id, {
      x: origX + 1,
      y: origY,
    });
    const movedUnit = movedState.units.find((u) => u.id === first.id)!;
    expect(movedUnit.x).toBe(origX + 1);
    expect(movedUnit.ap).toBeLessThan(origAp);
    expect(movedState.lastMoveUndo).not.toBeNull();

    const undone = undoLastPlayerMove(movedState);
    const restored = undone.units.find((u) => u.id === first.id)!;
    expect(restored.x).toBe(origX);
    expect(restored.y).toBe(origY);
    expect(restored.ap).toBe(origAp);
    expect(undone.lastMoveUndo).toBeNull();
  });

  it('적군 전체 위협 범위(getAllEnemyThreatTiles)가 충전/미충전 마도와 요격 구역을 정확히 분리한다', () => {
    const chargedMage = createBattalion({
      id: 'em1',
      name: '충전 마도',
      commanderId: 'neyuf',
      faction: 'cornell',
      divisionId: 'c1',
      divisionName: '코넬 마도',
      unitClass: 'mage',
      x: 8,
      y: 5,
      facing: 'W',
      troops: 40,
      magicCharged: true,
    });
    const pendingMage = createBattalion({
      id: 'em2',
      name: '대기 마도',
      commanderId: 'officer_cornell',
      faction: 'cornell',
      divisionId: 'c1',
      divisionName: '코넬 마도',
      unitClass: 'mage',
      x: 8,
      y: 2,
      facing: 'W',
      troops: 40,
      magicCharged: false,
    });
    const overwatchCav = createBattalion({
      id: 'ec1',
      name: '요격 기병',
      commanderId: 'conrat',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울 기병',
      unitClass: 'cavalry',
      x: 5,
      y: 5,
      facing: 'W',
      troops: 700,
    });

    const threats = getAllEnemyThreatTiles(
      [chargedMage, pendingMage, overwatchCav],
      12,
      10
    );
    expect(threats.chargedMagic.length).toBeGreaterThan(15);
    expect(threats.pendingMagic.length).toBeGreaterThan(10);
    // 기병 요격은 전방 + 좌우 3칸
    expect(threats.overwatch.length).toBe(3);
  });

  it('난이도 모드(classic vs strategist)에 따른 적군 화력 보정이 정확히 작동한다', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const enemy = createBattalion({
      id: 'e',
      name: '적 보병',
      commanderId: 'sible',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'W',
      troops: 900,
    });
    const ally = createBattalion({
      id: 'a',
      name: '쿼다 보병',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q1',
      divisionName: '쿼다',
      unitClass: 'infantry',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 900,
    });

    const classicPrev = previewCombat(enemy, ally, 'fire', [enemy, ally], grid, 'classic');
    const stratPrev = previewCombat(enemy, ally, 'fire', [enemy, ally], grid, 'strategist');
    expect(stratPrev.estimatedDefenderTroopLoss).toBeLessThan(
      classicPrev.estimatedDefenderTroopLoss
    );
  });

  it('전술 등급(computeStageGrade) S/A/B/C 판정 기준 정확성', () => {
    const base = initStageState(STAGE_1, DEFAULT_SETTINGS, [], true);
    expect(computeStageGrade({ ...base, turn: STAGE_1.parTurns, playerLostCount: 0 }, STAGE_1)).toBe('S');
    expect(computeStageGrade({ ...base, turn: STAGE_1.parTurns + 2, playerLostCount: 1 }, STAGE_1)).toBe('A');
    expect(computeStageGrade({ ...base, turn: STAGE_1.parTurns + 6, playerLostCount: 2 }, STAGE_1)).toBe('B');
    expect(computeStageGrade({ ...base, turn: STAGE_1.parTurns + 6, playerLostCount: 3 }, STAGE_1)).toBe('C');
  });

  it('전투 중 턴 회화(turnEvents) 및 적 페이즈 증원이 정상 발동하며 지휘관 컷인 대사가 존재한다', () => {
    let st = initStageState(
      STAGE_3,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
      [],
      true
    );
    st = { ...st, screen: 'battle', turn: 2 };
    // 제3장 3턴 플레이어 턴 진입 시 turnEvent 또는 증원 체크
    const t3 = startNextPlayerTurn(st, STAGE_3);
    expect(t3.turn).toBe(3);

    // 제3장 적 증원 턴 확인
    const enemyRev = STAGE_3.reinforcements.find((r) => r.phase === 'enemy');
    if (enemyRev) {
      const beforeCount = t3.units.length;
      const spawned = startEnemyPhase({ ...t3, turn: enemyRev.turn }, STAGE_3);
      expect(spawned.units.length).toBeGreaterThan(beforeCount);
    }

    expect(getBattleShout('risina', 'grenade', false)).toBeTruthy();
    expect(getBattleShout('cassis', 'volley', false)).toBeTruthy();
    expect(getBattleShout('baldus', 'magic', false)).toBeTruthy();
    expect(getBattleShout('gerda', 'magic', false)).toBeTruthy();
    expect(getBattleShout('neyuf', 'volley', false)).toBeTruthy();
  });

  it('전투 프리뷰 보정 배지(modifiers)가 지휘권·측후방·진형·저사기·탄약부족 요인을 정확히 반환한다', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const hq = createBattalion({
      id: 'hq_m',
      name: '1사단 직영',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'div_m',
      divisionName: '1사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 0,
      y: 0,
      facing: 'E',
      troops: 900,
    });
    const atk = createBattalion({
      id: 'atk_m',
      name: '종렬 돌격대',
      commanderId: 'officer_quauda',
      faction: 'quauda',
      divisionId: 'div_m',
      divisionName: '1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'infantry',
      x: 0,
      y: 1,
      facing: 'E',
      formation: 'column',
      troops: 900,
    });
    const enemy = createBattalion({
      id: 'def_m',
      name: '동요 보병',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'r_m',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'E', // 후방 피격
      formation: 'line',
      troops: 800,
      morale: 15,
    });

    const meleePrev = previewCombat(atk, enemy, 'melee', [hq, atk, enemy], grid);
    const meleeLabels = meleePrev.modifiers.map((m) => m.label);
    expect(meleeLabels.some((l) => l.includes('사단 지휘권'))).toBe(true);
    expect(meleeLabels.some((l) => l.includes('후방 강타'))).toBe(true);
    expect(meleeLabels.some((l) => l.includes('종렬 돌격'))).toBe(true);
    expect(meleeLabels.some((l) => l.includes('적 저사기'))).toBe(true);

    const lowAmmoAtk = { ...atk, ammo: 18 };
    const firePrev = previewCombat(lowAmmoAtk, enemy, 'fire', [hq, lowAmmoAtk, enemy], grid);
    expect(firePrev.modifiers.some((m) => m.tone === 'warn' && m.label.includes('잔여 탄약'))).toBe(true);
  });

  it('성채(castle) 타일에서 아군 다음 턴 진입 시 탄약 +20발 자동 보급 및 사기 추가 회복이 적용된다', () => {
    const baseState = initStageState(
      STAGE_1,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
      [],
      true
    );
    // 제1장 성채 타일 좌표 탐색
    let castleCoord: { x: number; y: number } | null = null;
    for (let y = 0; y < STAGE_1.height; y++) {
      for (let x = 0; x < STAGE_1.width; x++) {
        if (STAGE_1.grid[y][x] === 'castle') {
          castleCoord = { x, y };
          break;
        }
      }
      if (castleCoord) break;
    }
    expect(castleCoord).not.toBeNull();

    const ally = baseState.units.find((u) => u.faction === 'quauda' && u.unitClass !== 'mage')!;
    const placedUnits = baseState.units.map((u) =>
      u.id === ally.id
        ? { ...u, x: castleCoord!.x, y: castleCoord!.y, ammo: 35, maxAmmo: 100, morale: 60 }
        : u.x === castleCoord!.x && u.y === castleCoord!.y
          ? { ...u, troops: 0 }
          : u
    );

    const nextTurn = startNextPlayerTurn(
      { ...baseState, screen: 'battle', units: placedUnits },
      STAGE_1
    );
    const resupplied = nextTurn.units.find((u) => u.id === ally.id)!;
    expect(resupplied.ammo).toBe(55); // 35 + 20
    expect(resupplied.morale).toBeGreaterThanOrEqual(68); // 기본 회복 + 성채 +4
    expect(nextTurn.battleLog.some((msg) => msg.includes('탄약 +20발 보급'))).toBe(true);
  });

  it('v7: 동맹 적 진영(라울+코넬)은 isSameSide로 판별되어 상호 요격 오사·이동 차단·공격이 발생하지 않는다', () => {
    expect(isSameSide('raul', 'cornell')).toBe(true);
    expect(isSameSide('quauda', 'quauda')).toBe(true);
    expect(isSameSide('quauda', 'raul')).toBe(false);
    expect(isSameSide('quauda', 'cornell')).toBe(false);

    const grid = parseTerrainGrid(['.....', '.....', '.....']);
    const raulWatcher = createBattalion({
      id: 'rw',
      name: '라울 보병',
      commanderId: 'arkas',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 2,
      y: 1,
      facing: 'W',
      troops: 800,
    });
    const cornellAlly = createBattalion({
      id: 'ca',
      name: '코넬 기병',
      commanderId: 'neyuf',
      faction: 'cornell',
      divisionId: 'c1',
      divisionName: '코넬',
      unitClass: 'cavalry',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 800,
    });

    // 라울 보병 전방 (1,1)에 코넬 동맹군이 진입해도 요격 오사가 절대 발생하지 않음
    expect(
      findOverwatchShooter(cornellAlly, { x: 1, y: 1 }, [raulWatcher, cornellAlly], 5, 3)
    ).toBeNull();

    // 동맹끼리 공격 프리뷰 차단
    const friendlyFire = previewCombat(
      raulWatcher,
      { ...cornellAlly, x: 1, y: 1 },
      'fire',
      [raulWatcher, { ...cornellAlly, x: 1, y: 1 }],
      grid
    );
    expect(friendlyFire.canExecute).toBe(false);

    // 코넬 동맹군이 라울 아군이 서 있는 (2,1)을 통과하여 (3,1)로 도달 가능 (정지 불가, 통과 가능)
    const reachable = computeReachableTiles(cornellAlly, [raulWatcher, cornellAlly], grid);
    expect(reachable.has('2,1')).toBe(false);
    expect(reachable.has('3,1')).toBe(true);
  });

  it('v7: 증원 좌표 점유 시 findFreeSpawnCoord 및 startEnemyPhase가 겹침 없이 빈 통행 가능 타일로 분산 배치한다', () => {
    const grid = parseTerrainGrid([
      '~~~~.',
      '~....',
      '.....',
      '.....',
    ]);
    const blocker = createBattalion({
      id: 'blk',
      name: '점유 부대',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q1',
      divisionName: '1사단',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'E',
      troops: 900,
    });

    const free = findFreeSpawnCoord(
      { x: 1, y: 1, unitClass: 'infantry', faction: 'raul' },
      [blocker],
      grid
    );
    expect(free).not.toEqual({ x: 1, y: 1 });
    // 물 타일(~)이 아닌 통행 가능 타일에 배치되어야 함
    expect(grid[free.y][free.x]).toBe('plain');

    // 제3장 실제 증원 좌표(phase: 'player')에 기존 유닛을 강제 배치해도 startNextPlayerTurn 후 중복 좌표가 생기지 않아야 함
    const realRev = STAGE_3.reinforcements[0];
    expect(realRev).toBeDefined();
    const base = initStageState(
      STAGE_3,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
      [],
      true
    );
    const targetSpawn = realRev.units[0];
    const occupiedUnits = base.units.map((u, idx) =>
      idx === 0 ? { ...u, x: targetSpawn.x, y: targetSpawn.y } : u
    );
    const afterPlayerRev = startNextPlayerTurn(
      { ...base, screen: 'battle', turn: realRev.turn - 1, units: occupiedUnits },
      STAGE_3
    );
    expect(afterPlayerRev.units.length).toBeGreaterThan(base.units.length);
    const aliveCoords1 = new Set<string>();
    for (const u of afterPlayerRev.units.filter((x) => x.troops > 0)) {
      const key = `${u.x},${u.y}`;
      expect(aliveCoords1.has(key), `Duplicate player-phase spawn coordinate ${key}`).toBe(false);
      aliveCoords1.add(key);
    }

    // 적 페이즈 증원(startEnemyPhase) 경로 역시 동일하게 좌표 중첩이 발생하지 않아야 함
    const enemyPhaseStage = {
      ...STAGE_3,
      reinforcements: [{ ...realRev, phase: 'enemy' as const }],
    };
    const afterEnemyRev = startEnemyPhase(
      { ...base, screen: 'battle', turn: realRev.turn, units: occupiedUnits },
      enemyPhaseStage
    );
    expect(afterEnemyRev.units.length).toBeGreaterThan(base.units.length);
    const aliveCoords2 = new Set<string>();
    for (const u of afterEnemyRev.units.filter((x) => x.troops > 0)) {
      const key = `${u.x},${u.y}`;
      expect(aliveCoords2.has(key), `Duplicate enemy-phase spawn coordinate ${key}`).toBe(false);
      aliveCoords2.add(key);
    }
  });

  it('v7: 충전 완료 적 마도병은 표적이 사거리 밖으로 이탈하면 교착하지 않고 재조준 또는 추격한다', () => {
    const grid = parseTerrainGrid(Array.from({ length: 10 }, () => '.'.repeat(12)));
    const chargedMage = createBattalion({
      id: 'em_stall',
      name: '제국 마도단',
      commanderId: 'baldus',
      faction: 'cornell',
      divisionId: 'cm',
      divisionName: '마도',
      unitClass: 'mage',
      x: 6,
      y: 5,
      facing: 'W',
      troops: 40,
      magicCharged: true,
    });

    // 케이스 A: 표적이 뒤쪽(동쪽) 2칸에 있을 때 — 서쪽만 보고 교착하지 않고 동쪽으로 회전해 재충전
    const behindPlayer = createBattalion({
      id: 'p_behind',
      name: '쿼다 기병',
      commanderId: 'kariut',
      faction: 'quauda',
      divisionId: 'q2',
      divisionName: '2사단',
      unitClass: 'cavalry',
      x: 8,
      y: 5,
      facing: 'W',
      troops: 800,
    });
    const resA = executeSingleEnemyUnitTurn(
      chargedMage.id,
      [chargedMage, behindPlayer],
      grid,
      STAGE_1,
      'classic'
    );
    const mageA = resA.units.find((u) => u.id === chargedMage.id)!;
    expect(mageA.facing).toBe('E');
    expect(mageA.magicCharged).toBe(true);

    // 케이스 B: 표적이 먼 거리(맨해튼 8칸)에 있을 때 — 충전 해제 후 전진 추격
    const farPlayer = { ...behindPlayer, id: 'p_far', x: 0, y: 3 };
    const resB = executeSingleEnemyUnitTurn(
      chargedMage.id,
      [chargedMage, farPlayer],
      grid,
      STAGE_1,
      'classic'
    );
    const mageB = resB.units.find((u) => u.id === chargedMage.id)!;
    expect(mageB.magicCharged).toBe(false);
    const distBefore = Math.abs(chargedMage.x - farPlayer.x) + Math.abs(chargedMage.y - farPlayer.y);
    const distAfter = Math.abs(mageB.x - farPlayer.x) + Math.abs(mageB.y - farPlayer.y);
    expect(distAfter).toBeLessThan(distBefore);
  });

  it('v7: 특수 교전 회화와 스테이지 승리가 동시에 발생해도 회화가 덮어씌워지지 않고 순서대로 이어진다', () => {
    const base = initStageState(
      STAGE_1,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
      [],
      true
    );
    const enc = STAGE_1.specialEncounters[0];
    expect(enc).toBeDefined();

    // 특수 교전 당사자 2명만 남기고 적 지휘관 병력을 1로 만들어 1격에 특수교전+승리 동시 유발
    const playerUnit = base.units.find((u) => u.commanderId === enc.commanderA && u.faction === 'quauda')
      ?? base.units.find((u) => u.commanderId === enc.commanderB && u.faction === 'quauda')!;
    const enemyCommanderId =
      playerUnit.commanderId === enc.commanderA ? enc.commanderB : enc.commanderA;
    const bossUnit = base.units.find((u) => u.commanderId === enemyCommanderId && u.faction !== 'quauda')!;
    expect(playerUnit).toBeDefined();
    expect(bossUnit).toBeDefined();

    const stagedUnits = [
      { ...playerUnit, x: 4, y: 4, facing: 'E' as const, ap: 14, troops: 900 },
      { ...bossUnit, x: 5, y: 4, facing: 'W' as const, troops: 1, isObjectiveTarget: true },
    ];
    const staged = {
      ...base,
      screen: 'battle' as const,
      units: stagedUnits,
    };

    const { state: after } = performPlayerAttack(
      staged,
      STAGE_1,
      playerUnit.id,
      bossUnit.id,
      'melee'
    );
    const matchingDefeatLines =
      STAGE_1.unitDefeatEvents?.find((ev) => ev.targetUnitId === bossUnit.id)?.lines ?? [];
    expect(after.dialogueAfterAction).toBe('stage_clear');
    expect(after.activeDialogue).not.toBeNull();
    // 특수 교전 대사 + 지휘관 격파 대사 + 스테이지 승리 대사가 모두 순서대로 보존되어야 함
    expect(after.activeDialogue!.length).toBe(
      enc.lines.length + matchingDefeatLines.length + STAGE_1.victoryDialogue.length
    );
    expect(after.activeDialogue![0].text).toBe(enc.lines[0].text);
    expect(
      after.activeDialogue![after.activeDialogue!.length - 1].text
    ).toBe(STAGE_1.victoryDialogue[STAGE_1.victoryDialogue.length - 1].text);
  });

  it('v7: 환경설정 영속성(saveSettings/loadSavedSettings) 및 3슬롯 저장·삭제(saveToSlot/deleteSaveSlot)가 정확히 동작한다', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    const prevStorage = (globalThis as { localStorage?: unknown }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true,
    });

    try {
      saveSettings({
        ...DEFAULT_SETTINGS,
        difficulty: 'mad_king',
        bgmVolume: 0.8,
        graphicsQuality: 'standard',
        cameraPitch: 'birdseye',
        soundEnabled: false,
      });
      const loaded = loadSavedSettings();
      expect(loaded.difficulty).toBe('mad_king');
      expect(loaded.bgmVolume).toBe(0.8);
      expect(loaded.graphicsQuality).toBe('standard');
      expect(loaded.cameraPitch).toBe('birdseye');
      expect(loaded.soundEnabled).toBe(false);

      const st = initStageState(STAGE_1, loaded, [1], true);
      expect(saveGameToSlot('slot1', st, STAGE_1.title)).toBe(true);
      expect(saveGameToSlot('slot2', { ...st, turn: 4 }, STAGE_1.title)).toBe(true);
      expect(Object.keys(loadSaveSlots())).toEqual(['slot1', 'slot2']);
      expect(loadSaveSlots().slot2.turn).toBe(4);

      expect(deleteSaveSlot('slot1')).toBe(true);
      const afterDel = loadSaveSlots();
      expect(afterDel.slot1).toBeUndefined();
      expect(afterDel.slot2).toBeDefined();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        value: prevStorage,
        configurable: true,
        writable: true,
      });
    }
  });

  it('v8: 3단계 난이도(strategist < classic < mad_king) 화력·초기 사기 보정 및 방어군 응전 컷인 대사가 작동한다', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const enemy = createBattalion({
      id: 'e_mk',
      name: '라울 정예',
      commanderId: 'byle',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'W',
      troops: 900,
    });
    const ally = createBattalion({
      id: 'a_mk',
      name: '쿼다 보병',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q1',
      divisionName: '쿼다',
      unitClass: 'infantry',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 900,
    });

    const strat = previewCombat(enemy, ally, 'volley', [enemy, ally], grid, 'strategist');
    const classic = previewCombat(enemy, ally, 'volley', [enemy, ally], grid, 'classic');
    const madKing = previewCombat(enemy, ally, 'volley', [enemy, ally], grid, 'mad_king');

    expect(strat.estimatedDefenderTroopLoss).toBeLessThan(classic.estimatedDefenderTroopLoss);
    expect(classic.estimatedDefenderTroopLoss).toBeLessThan(madKing.estimatedDefenderTroopLoss);

    // 미치광이 왕 난이도 스테이지 초기화 시 적군 사기 +10 부여 확인
    const classicSt = initStageState(STAGE_1, { ...DEFAULT_SETTINGS, difficulty: 'classic' }, [], true);
    const madSt = initStageState(STAGE_1, { ...DEFAULT_SETTINGS, difficulty: 'mad_king' }, [], true);
    const enemyClassic = classicSt.units.find((u) => u.faction !== 'quauda')!;
    const enemyMad = madSt.units.find((u) => u.id === enemyClassic.id)!;
    expect(enemyMad.morale).toBe(enemyClassic.morale + 10);

    // 전투 실행 시 방어군 응전/반격 컷인 대사(defenderShoutText)와 전술 보정 배지(modifiers) 포함
    const { result } = executeCombat(enemy, ally, 'melee', [enemy, ally], grid, false, 'mad_king');
    expect(result.shoutText).toBeTruthy();
    expect(result.defenderShoutText).toBeTruthy();
    expect(result.modifiers && result.modifiers.length).toBeGreaterThan(0);
  });

  it('v8: 원작 고증 — 건재한(사기 >= 50) 보병 정면에 기병이 무모하게 백병 돌격하면 사기 피해가 1~3으로 제한되고 경고 배지가 뜬다', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const cav = createBattalion({
      id: 'cav_f',
      name: '기병대',
      commanderId: 'kariut',
      faction: 'quauda',
      divisionId: 'q3',
      divisionName: '3사단',
      isDivisionHQ: true,
      unitClass: 'cavalry',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 800,
    });
    const steadyInf = createBattalion({
      id: 'inf_f',
      name: '건재한 보병',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'W',
      troops: 850,
      morale: 85,
    });

    const frontalPrev = previewCombat(cav, steadyInf, 'melee', [cav, steadyInf], grid);
    expect(frontalPrev.relativeFacing).toBe('front');
    expect(frontalPrev.estimatedDefenderMoraleLoss).toBeLessThanOrEqual(3);
    expect(frontalPrev.modifiers.some((m) => m.label.includes('기병 정면돌격 불리'))).toBe(true);
  });

  it('v8: 제병협동 AI 스케줄러(selectNextEnemyActor) 및 충전 마도병 경계 산개 대열 전환, 사기 0 패주 수습 규칙 검증', () => {
    const heavyShock = createBattalion({
      id: 'e_hvy',
      name: '적 중보병',
      commanderId: 'byle',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'heavy_infantry',
      x: 6,
      y: 4,
      facing: 'W',
      troops: 950,
    });
    const rifleOpener = createBattalion({
      id: 'e_inf',
      name: '적 사격보병',
      commanderId: 'sible',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 6,
      y: 5,
      facing: 'W',
      troops: 850,
    });
    const chargedMage = createBattalion({
      id: 'e_mage',
      name: '충전 마도병',
      commanderId: 'enri',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'mage',
      x: 7,
      y: 5,
      facing: 'W',
      troops: 30,
      magicCharged: true,
    });
    const player = createBattalion({
      id: 'q_target',
      name: '쿼다 전열',
      commanderId: 'krebs',
      faction: 'quauda',
      divisionId: 'q4',
      divisionName: '4사단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 5,
      y: 5,
      facing: 'E',
      troops: 860,
    });

    // 배열 순서가 중보병 -> 보병 -> 충전마도병이어도 충전마도병(1순위) -> 사격보병(2순위) -> 중보병(4순위) 순으로 행동
    expect(selectNextEnemyActor([heavyShock, rifleOpener, chargedMage, player])?.id).toBe('e_mage');
    expect(
      selectNextEnemyActor([
        heavyShock,
        rifleOpener,
        { ...chargedMage, actedThisTurn: true },
        player,
      ])?.id
    ).toBe('e_inf');

    // 아군 마도병이 충전 중일 때 사거리 내에 정지한 적 부대가 산개 대열로 자동 전환하는지 확인
    const grid = parseTerrainGrid(Array.from({ length: 8 }, () => '.'.repeat(10)));
    const chargedPlayerMage = createBattalion({
      id: 'q_gerda',
      name: '게르다 마도단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'qm',
      divisionName: '마도단',
      unitClass: 'mage',
      x: 1,
      y: 4,
      facing: 'E',
      troops: 30,
      magicCharged: true,
    });
    const threatenedGuard = createBattalion({
      id: 'e_guard',
      name: '경계 보병',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'rg',
      divisionName: '수비대',
      unitClass: 'infantry',
      x: 5,
      y: 4, // 게르다 전방 4칸 마름모 내부 & 거리 4 (guard 유지)
      facing: 'W',
      formation: 'line',
      troops: 800,
      aiBehavior: 'guard',
      aggroRange: 2,
    });
    const aiOut = executeSingleEnemyUnitTurn(
      threatenedGuard.id,
      [chargedPlayerMage, threatenedGuard],
      grid,
      STAGE_1,
      'classic'
    );
    expect(aiOut.units.find((u) => u.id === threatenedGuard.id)?.formation).toBe('skirmish');

    // 사기 0 패주 아군 부대는 지휘권 밖 평원에서 자동 회복하지 못하고, 지휘권 내에서는 수습 회복됨
    const base = initStageState(STAGE_1, { ...DEFAULT_SETTINGS, difficulty: 'classic' }, [], true);
    const hq = createBattalion({
      id: 'q_hq',
      name: '1사단 직영',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'div_r',
      divisionName: '1사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 1,
      y: 10,
      facing: 'E',
      troops: 900,
    });
    const routedIsolated = createBattalion({
      id: 'q_iso',
      name: '고립 패주대',
      commanderId: 'officer_quauda',
      faction: 'quauda',
      divisionId: 'div_r',
      divisionName: '1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'infantry',
      x: 8,
      y: 10, // 거리 7 (지휘권 밖 평원)
      facing: 'E',
      troops: 500,
      morale: 0,
    });
    const routedInAura = { ...routedIsolated, id: 'q_aura', x: 2, y: 10 }; // 거리 1 (지휘권 내)
    const afterRally = startNextPlayerTurn(
      { ...base, screen: 'battle', units: [hq, routedIsolated, routedInAura] },
      STAGE_1
    );
    expect(afterRally.units.find((u) => u.id === 'q_iso')?.morale).toBe(0);
    expect(afterRally.units.find((u) => u.id === 'q_aura')?.morale).toBeGreaterThan(0);
  });

  it('v8: 제2장 병참 폭파 중도 드라마(depotEvents) 및 전술 특무(evaluateTacticalFeat) +1턴 S등급 보정이 정확히 동작한다', () => {
    let st2 = initStageState(
      STAGE_2,
      { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
      [],
      true
    );
    // 1곳 이미 폭파된 상태에서 2번째 병참기지 타일로 이동해 폭파 유발
    let depotCoord: { x: number; y: number } | null = null;
    for (let y = 0; y < STAGE_2.height; y++) {
      for (let x = 0; x < STAGE_2.width; x++) {
        if (STAGE_2.grid[y][x] === 'depot') {
          depotCoord = { x, y };
          break;
        }
      }
      if (depotCoord) break;
    }
    expect(depotCoord).not.toBeNull();

    const raider = st2.units.find((u) => u.id === 's2_q_risina')!;
    const stagedUnits = st2.units
      .filter((u) => u.faction === 'quauda' || u.id === 's2_c_hq')
      .map((u) =>
        u.id === raider.id
          ? { ...u, x: depotCoord!.x - 1, y: depotCoord!.y, ap: 18 }
          : u.x === depotCoord!.x && u.y === depotCoord!.y
            ? { ...u, x: 0, y: 0 }
            : u
      );
    st2 = { ...st2, screen: 'battle', depotsDestroyed: 1, units: stagedUnits };
    const moved = movePlayerUnit(st2, STAGE_2, raider.id, depotCoord!);
    expect(moved.depotDestroyedNow).toBe(true);
    expect(moved.state.depotsDestroyed).toBe(2);
    expect(moved.state.triggeredDepotEvents).toContain('s2_depot_2_clue');
    expect(moved.state.activeDialogue?.some((l) => l.text.includes('바르가스'))).toBe(true);

    // 전술 특무 달성 시 기준 턴 +1(12 -> 13턴)에서도 S등급 판정
    const noFeatState = {
      ...moved.state,
      turn: STAGE_2.parTurns + 1,
      playerLostCount: 0,
    };
    expect(evaluateTacticalFeat(noFeatState, STAGE_2)).toBe(false);
    expect(computeStageGrade(noFeatState, STAGE_2)).toBe('A');

    const withFeatState = {
      ...noFeatState,
      units: noFeatState.units.map((u) =>
        u.id === 's2_c_hq' ? { ...u, troops: 0 } : u
      ),
    };
    expect(evaluateTacticalFeat(withFeatState, STAGE_2)).toBe(true);
    expect(computeStageGrade(withFeatState, STAGE_2)).toBe('S');
  });

  it('v9: pickBattlefieldTile은 공격 모드 적 상/하단 명판과 이동 모드 보급 텐트 지붕 클릭을 정확히 보정한다', () => {
    const grid = parseTerrainGrid([
      '.....',
      '.....',
      '..D..',
      '.....',
      '.....',
    ]);
    const ally = createBattalion({
      id: 'p1',
      name: '리시너 용기병',
      commanderId: 'risina',
      faction: 'quauda',
      divisionId: 'qd',
      divisionName: '용기병',
      unitClass: 'dragoon',
      x: 1,
      y: 2,
      facing: 'E',
      troops: 900,
    });
    const enemy = createBattalion({
      id: 'e1',
      name: '코넬 수비보병',
      commanderId: 'officer_cornell',
      faction: 'cornell',
      divisionId: 'c1',
      divisionName: '코넬',
      unitClass: 'infantry',
      x: 2,
      y: 1,
      facing: 'W',
      troops: 740,
    });
    const zoom = 1.0;
    const cam = centerCameraOnTile(2, 2, zoom, 'quarter');
    const canvasW = 1280;
    const canvasH = 800;
    const worldToScreen = (wx: number, wy: number) => ({
      sx: wx * zoom + canvasW / 2 + cam.offsetX,
      sy: wy * zoom + canvasH / 2 + cam.offsetY,
    });

    // 적 유닛(2,1)의 상단 병력 캡슐(dy = -36) 및 하단 INFANTRY 명판(dy = +22) 클릭 시 인접 빈 타일이 아닌 (2,1) 반환
    const enemyPos = gridToWorld(2, 1, 'quarter');
    const capPt = worldToScreen(enemyPos.wx, enemyPos.wy - 36);
    const badgePt = worldToScreen(enemyPos.wx, enemyPos.wy + 22);
    expect(
      pickBattlefieldTile({
        sx: capPt.sx,
        sy: capPt.sy,
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        camera: cam,
        grid,
        units: [ally, enemy],
        mode: 'attack_grenade',
        attackableTiles: [{ x: 2, y: 1 }],
      })
    ).toEqual({ x: 2, y: 1 });
    expect(
      pickBattlefieldTile({
        sx: badgePt.sx,
        sy: badgePt.sy,
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        camera: cam,
        grid,
        units: [ally, enemy],
        mode: 'attack_grenade',
        attackableTiles: [{ x: 2, y: 1 }],
      })
    ).toEqual({ x: 2, y: 1 });

    // 이동 모드에서 보급 텐트(2,2) 지붕 상부(dy = -34) 클릭 시 (2,2) 반환
    const depotPos = gridToWorld(2, 2, 'quarter');
    const roofPt = worldToScreen(depotPos.wx, depotPos.wy - 34);
    expect(
      pickBattlefieldTile({
        sx: roofPt.sx,
        sy: roofPt.sy,
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        camera: cam,
        grid,
        units: [ally],
        mode: 'move',
        reachableKeys: new Set(['2,2', '1,1', '2,1', '1,2']),
      })
    ).toEqual({ x: 2, y: 2 });

    // 인접 빈 이동 타일(2,1)의 정중앙 클릭은 텐트에 가로채이지 않고 (2,1)을 그대로 반환
    const adjPt = worldToScreen(enemyPos.wx, enemyPos.wy);
    expect(
      pickBattlefieldTile({
        sx: adjPt.sx,
        sy: adjPt.sy,
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        camera: cam,
        grid,
        units: [ally],
        mode: 'move',
        reachableKeys: new Set(['2,2', '2,1']),
      })
    ).toEqual({ x: 2, y: 1 });
  });

  it('v9: 독립 지휘권(게르다 3·4·5장)과 증원 사단장·엔리·세르주가 지휘권 내로 적용되고 게르다 단독 괴멸 시 즉패하지 않는다', () => {
    // 제3장 게르다·엔리·세르주
    const st3 = initStageState(STAGE_3, DEFAULT_SETTINGS, [], true);
    const s3Gerda = st3.units.find((u) => u.id === 's3_q_gerda')!;
    const s3Enri = st3.units.find((u) => u.id === 's3_r_mage1')!;
    const s3Serge = st3.units.find((u) => u.id === 's3_r_mage2')!;
    expect(findDivisionCommandStatus(s3Gerda, st3.units).inAura).toBe(true);
    expect(
      calculateEffectiveStats(s3Gerda, st3.units, st3.grid).divisionMatrix.magicAtk
    ).toBeCloseTo(1.34, 2);
    expect(findDivisionCommandStatus(s3Enri, st3.units).inAura).toBe(true);
    expect(
      calculateEffectiveStats(s3Enri, st3.units, st3.grid).divisionMatrix.magicAtk
    ).toBeCloseTo(1.28, 2);
    expect(s3Serge.divisionStats.magicAtk).toBeCloseTo(1.28, 2);
    // 세르주는 엔리(4,5)와 맨해튼 4칸(4,9)이므로 1칸 접근(4,8) 시 엔리 지휘권 내 편입
    expect(
      findDivisionCommandStatus({ ...s3Serge, y: 8 }, st3.units).inAura
    ).toBe(true);

    // 게르다 단독 괴멸 시 protectAllDivisionHQ가 켜진 제3장에서 즉시 패배하지 않아야 함
    const gerdaFallenSt3 = {
      ...st3,
      playerLostCount: 1,
      units: st3.units.map((u) =>
        u.id === 's3_q_gerda' ? { ...u, troops: 0 } : u
      ),
    };
    expect(evaluateVictoryDefeat(gerdaFallenSt3, STAGE_3).status).toBe('ongoing');

    // 제3장 7턴 증원 류더스 HQ 확인
    const ryudasReinf = STAGE_3.reinforcements
      .flatMap((r) => r.units)
      .find((u) => u.id === 's3_q_ryudas_reinf')!;
    expect(ryudasReinf.isDivisionHQ).toBe(true);
    expect(findDivisionCommandStatus(ryudasReinf, [ryudasReinf]).inAura).toBe(true);

    // 제4장 게르다
    const st4 = initStageState(STAGE_4, DEFAULT_SETTINGS, [], true);
    const s4Gerda = st4.units.find((u) => u.id === 's4_q_gerda')!;
    expect(findDivisionCommandStatus(s4Gerda, st4.units).inAura).toBe(true);

    // 제5장 게르다 및 4턴 증원 리시너·라듀스
    const st5 = initStageState(STAGE_5, DEFAULT_SETTINGS, [], true);
    const s5Gerda = st5.units.find((u) => u.id === 's5_q_gerda')!;
    expect(findDivisionCommandStatus(s5Gerda, st5.units).inAura).toBe(true);
    const s5ReinfUnits = STAGE_5.reinforcements.flatMap((r) => r.units);
    for (const id of ['s5_q_risina_reinf', 's5_q_radus_reinf']) {
      const u = s5ReinfUnits.find((x) => x.id === id)!;
      expect(u.isDivisionHQ).toBe(true);
      expect(findDivisionCommandStatus(u, s5ReinfUnits).inAura).toBe(true);
    }
  });

  it('v9: 사기 0(와해) 아군 부대는 능동 공격 및 마력 충전이 모두 차단된다', () => {
    const grid = parseTerrainGrid(['...', '...', '...']);
    const routedInf = createBattalion({
      id: 'q_routed',
      name: '와해 보병',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q1',
      divisionName: '1사단',
      unitClass: 'infantry',
      x: 0,
      y: 1,
      facing: 'E',
      troops: 600,
      morale: 0,
    });
    const enemy = createBattalion({
      id: 'e_tgt',
      name: '적 보병',
      commanderId: 'officer_raul',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'infantry',
      x: 1,
      y: 1,
      facing: 'W',
      troops: 800,
    });
    for (const act of ['fire', 'volley', 'melee'] as const) {
      const prev = previewCombat(routedInf, enemy, act, [routedInf, enemy], grid);
      expect(prev.canExecute).toBe(false);
      expect(prev.blockedReason).toContain('와해');
    }

    const routedMage = createBattalion({
      id: 'q_routed_mage',
      name: '와해 마도단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'qm',
      divisionName: '마도단',
      hasIndependentAura: true,
      unitClass: 'mage',
      x: 0,
      y: 0,
      facing: 'E',
      troops: 30,
      morale: 0,
    });
    const base = initStageState(STAGE_1, DEFAULT_SETTINGS, [], true);
    const afterCharge = chargePlayerMagic(
      { ...base, screen: 'battle', units: [routedMage] },
      routedMage.id
    );
    expect(afterCharge.units[0].magicCharged).toBe(false);
  });

  it('v9: 적 중보병 minAttackAp 보정 및 적 마도병 4방향 회전(AP1)+충전(AP8)과 이동 후 즉시 충전이 정확히 작동한다', () => {
    const grid = parseTerrainGrid(Array.from({ length: 8 }, () => 'R'.repeat(10)));

    // 1) 적 중보병이 2칸 이동 후 잔여 AP 5가 남아 즉시 백병전/사격을 실행하는지 확인 (도로 1AP×2=2AP, 잔여 8AP >= 5)
    const enemyHvy = createBattalion({
      id: 'e_hvy_ap',
      name: '적 중보병',
      commanderId: 'byle',
      faction: 'raul',
      divisionId: 'r1',
      divisionName: '라울',
      unitClass: 'heavy_infantry',
      x: 4,
      y: 3,
      facing: 'W',
      troops: 900,
    });
    const playerTarget = createBattalion({
      id: 'p_hvy_tgt',
      name: '쿼다 보병',
      commanderId: 'krebs',
      faction: 'quauda',
      divisionId: 'q4',
      divisionName: '4사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 1,
      y: 3,
      facing: 'E',
      troops: 800,
    });
    const hvyRes = executeSingleEnemyUnitTurn(
      enemyHvy.id,
      [enemyHvy, playerTarget],
      grid,
      STAGE_1,
      'classic'
    );
    expect(hvyRes.combats.length).toBeGreaterThanOrEqual(1);

    // 2) 적 마도병이 반대 방향(동쪽)에 표적이 있을 때 회전 AP(1) + 충전 AP(8) = 9AP를 정확히 차감하고 충전
    const mageBehind = createBattalion({
      id: 'e_mage_4d',
      name: '적 마도병',
      commanderId: 'enri',
      faction: 'raul',
      divisionId: 'rm',
      divisionName: '라울 마도',
      isDivisionHQ: true,
      unitClass: 'mage',
      x: 3,
      y: 4,
      facing: 'W',
      troops: 30,
    });
    const playerBehind = { ...playerTarget, x: 7, y: 4 };
    const mageRes1 = executeSingleEnemyUnitTurn(
      mageBehind.id,
      [mageBehind, playerBehind],
      grid,
      STAGE_1,
      'classic'
    );
    const afterM1 = mageRes1.units.find((u) => u.id === mageBehind.id)!;
    expect(afterM1.facing).toBe('E');
    expect(afterM1.magicCharged).toBe(true);
    expect(afterM1.ap).toBe(1); // 10 - (1 회전 + 8 충전)

    // 3) 적 마도병이 도로 위 1칸 이동(1AP) 후 사거리 진입 시 같은 턴에 충전(8AP)까지 연계 수행
    const mageAdvance = { ...mageBehind, id: 'e_mage_adv', x: 1, y: 4, facing: 'E' as const };
    const playerFar = { ...playerTarget, x: 8, y: 4 }; // 거리 7 (1칸 동진 시 거리 6 -> 정면 사거리 진입!)
    const mageRes2 = executeSingleEnemyUnitTurn(
      mageAdvance.id,
      [mageAdvance, playerFar],
      grid,
      STAGE_1,
      'classic'
    );
    const afterM2 = mageRes2.units.find((u) => u.id === mageAdvance.id)!;
    expect(afterM2.x).toBeGreaterThanOrEqual(2);
    expect(afterM2.magicCharged).toBe(true);
  });
});
