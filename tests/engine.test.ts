import { describe, expect, it } from 'vitest';
import { getBattleShout } from '../src/data/characters';
import { createBattalion, parseTerrainGrid } from '../src/data/stages/helpers';
import { STAGE_1 } from '../src/data/stages/stage1';
import { STAGE_3 } from '../src/data/stages/stage3';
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
} from '../src/engine/constants';
import {
  chargePlayerMagic,
  computeStageGrade,
  DEFAULT_SETTINGS,
  initStageState,
  movePlayerUnit,
  startEnemyPhase,
  startNextPlayerTurn,
  undoLastPlayerMove,
} from '../src/engine/gameReducer';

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
});
