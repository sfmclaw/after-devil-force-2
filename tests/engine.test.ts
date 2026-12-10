import { describe, expect, it } from 'vitest';
import {
  executeCombat,
  findOverwatchShooter,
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
  initStageState,
  movePlayerUnit,
} from '../src/engine/gameReducer';
import { createBattalion, parseTerrainGrid } from '../src/data/stages/helpers';
import { STAGE_1 } from '../src/data/stages/stage1';

describe('원작 핵심 전술 규칙 검증', () => {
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
    // 도로(meleeAtk 1.15) × 류더스 사단(1.25) × 대대(1.20) = 1.725
    expect(nearStats.combinedMatrix.meleeAtk).toBeCloseTo(1.25 * 1.2 * 1.15, 3);

    const farCmd = findDivisionCommandStatus(farSub, [hq, farSub]);
    expect(farCmd.inAura).toBe(false);

    const farStats = calculateEffectiveStats(farSub, [hq, farSub], grid);
    // 이탈 시 사단 계수 1.0 고정 → 1.0 × 1.2 × 1.15 = 1.38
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
      facing: 'E', // 동쪽을 보고 있으므로 서쪽(0,1)은 후방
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

    // 정면·측면 백병전은 가능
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

  it('원작 마도병 전방 6칸 마름모 사거리(거리 6 폭 1, 거리 5 폭 3) 및 이동 시 충전 해제', () => {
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

    // 거리 6 정면: 명중 / 옆 1칸: 빗나감
    expect(isInMagicRange(mage, { x: 8, y: 5 })).toBe(true);
    expect(isInMagicRange(mage, { x: 8, y: 6 })).toBe(false);
    // 거리 5 정면·옆 1칸: 명중 / 옆 2칸: 빗나감
    expect(isInMagicRange(mage, { x: 7, y: 4 })).toBe(true);
    expect(isInMagicRange(mage, { x: 7, y: 7 })).toBe(false);
    // 거리 3: 폭 7 (|s| <= 3)
    expect(isInMagicRange(mage, { x: 5, y: 2 })).toBe(true);
    expect(isInMagicRange(mage, { x: 5, y: 8 })).toBe(true);
    // 후방/측면 불가
    expect(isInMagicRange(mage, { x: 1, y: 5 })).toBe(false);
    expect(isInMagicRange(mage, { x: 2, y: 4 })).toBe(false);

    const tiles = getMagicRangeTiles(mage, 14, 12);
    // 3 + 5 + 7 + 5 + 3 + 1 = 24칸
    expect(tiles.length).toBe(24);

    // 충전 후 1칸 이동하면 충전 즉시 해제
    const baseState = initStageState(STAGE_1, {
      showCommandAura: true,
      showTacticalGuide: true,
      cutsceneSpeed: 1,
      skipCutscene: true,
      soundEnabled: false,
      bgmVolume: 0,
    }, [], true);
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
  });

  it('용기병 척탄 돌격은 반격 불가·사용 횟수 감소 및 막대한 사기/병력 피해', () => {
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
      grid
    );
    expect(result.counterOccurred).toBe(false);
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

    // AP 부족 시 요격 불가
    const lowApWatcher = { ...watcher, ap: 3 };
    const miss = findOverwatchShooter(enemy, { x: 2, y: 3 }, [lowApWatcher, enemy], 10, 10);
    expect(miss).toBeNull();
  });
});
