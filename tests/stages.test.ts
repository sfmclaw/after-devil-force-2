import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../src/data/characters';
import { PORTRAIT_URLS, SCENE_URLS, TITLE_BG_URL, WORLD_MAP_URL } from '../src/data/portraitAssets';
import { CAMPAIGN_STAGES } from '../src/data/stages';
import { getActionRangeTiles, previewCombat } from '../src/engine/combat';
import { TERRAIN_SPECS } from '../src/engine/constants';
import {
  DEFAULT_SETTINGS,
  initStageState,
  movePlayerUnit,
  performPlayerAttack,
  startEnemyPhase,
  startNextPlayerTurn,
  stepEnemyAi,
} from '../src/engine/gameReducer';
import { computeReachableTiles } from '../src/engine/pathfinding';
import {
  BATTLE_UNIT_SPRITE_URLS,
  getAssetManifestStats,
  LANDMARK_URLS,
  MAP_UNIT_SPRITE_URLS,
  TERRAIN_TILE_URLS,
} from '../src/renderer/assetRegistry';
import {
  centerCameraOnTile,
  getTileDimensions,
  screenToGrid,
} from '../src/renderer/isometricMap';

describe('5스테이지 캠페인 데이터 무결성, 스토리·에셋 검증 및 다중 턴 전투 시뮬레이션', () => {
  it('총 5개 스테이지가 존재하고 맵 크기·전략 핀·기본 배경·S등급 턴이 모두 유효하다', () => {
    expect(CAMPAIGN_STAGES.length).toBe(5);
    for (const stage of CAMPAIGN_STAGES) {
      expect(stage.grid.length).toBe(stage.height);
      for (const row of stage.grid) {
        expect(row.length).toBe(stage.width);
      }
      expect(stage.mapPin.x).toBeGreaterThan(20);
      expect(stage.mapPin.x).toBeLessThan(780);
      expect(stage.mapPin.y).toBeGreaterThan(20);
      expect(stage.mapPin.y).toBeLessThan(440);
      expect(SCENE_URLS[stage.defaultScene]).toBeTruthy();
      expect(stage.parTurns).toBeGreaterThanOrEqual(8);
    }
  });

  it('모든 스테이지 초기·증원 부대가 통행 가능 타일에 중복 없이 배치되어 있고 초상화·캐릭터가 실존한다', () => {
    for (const stage of CAMPAIGN_STAGES) {
      const seen = new Set<string>();
      for (const u of stage.initialUnits) {
        expect(u.x).toBeGreaterThanOrEqual(0);
        expect(u.x).toBeLessThan(stage.width);
        expect(u.y).toBeGreaterThanOrEqual(0);
        expect(u.y).toBeLessThan(stage.height);

        const terrain = stage.grid[u.y][u.x];
        expect(
          TERRAIN_SPECS[terrain].passable,
          `Stage ${stage.id} unit ${u.id} placed on impassable terrain ${terrain}`
        ).toBe(true);

        const key = `${u.x},${u.y}`;
        expect(
          seen.has(key),
          `Stage ${stage.id} duplicate coordinate ${key} for ${u.id}`
        ).toBe(false);
        seen.add(key);

        expect(CHARACTERS[u.commanderId], `Missing character ${u.commanderId}`).toBeDefined();
        expect(PORTRAIT_URLS[u.portraitId], `Missing portrait ${u.portraitId}`).toBeTruthy();
      }

      for (const rev of stage.reinforcements) {
        for (const u of rev.units) {
          expect(u.x).toBeGreaterThanOrEqual(0);
          expect(u.x).toBeLessThan(stage.width);
          expect(u.y).toBeGreaterThanOrEqual(0);
          expect(u.y).toBeLessThan(stage.height);
          expect(TERRAIN_SPECS[stage.grid[u.y][u.x]].passable).toBe(true);
          expect(PORTRAIT_URLS[u.portraitId]).toBeTruthy();
        }
      }

      if (stage.victory.targetCastle) {
        const c = stage.victory.targetCastle;
        expect(stage.grid[c.y][c.x]).toBe('castle');
      }
      if (stage.defeat.protectCastle) {
        const c = stage.defeat.protectCastle;
        expect(stage.grid[c.y][c.x]).toBe('castle');
      }
      if (stage.victory.type === 'destroy_depots') {
        let depots = 0;
        for (const row of stage.grid) {
          for (const t of row) if (t === 'depot') depots++;
        }
        expect(depots).toBe(stage.victory.requiredDepotCount);
      }
    }
  });

  it('모든 회화(오프닝·승리·패배·증원·중도 턴·특수 교전 13종)의 화자·초상화·배경 에셋 무결성', () => {
    let totalSpecialEncounters = 0;
    for (const stage of CAMPAIGN_STAGES) {
      expect(stage.openingDialogue.length).toBeGreaterThanOrEqual(6);
      expect(stage.victoryDialogue.length).toBeGreaterThanOrEqual(4);
      expect(stage.defeatDialogue.length).toBeGreaterThanOrEqual(2);
      expect(stage.turnEvents && stage.turnEvents.length).toBeGreaterThanOrEqual(1);
      totalSpecialEncounters += stage.specialEncounters.length;

      const allLines = [
        ...stage.openingDialogue,
        ...stage.victoryDialogue,
        ...stage.defeatDialogue,
        ...stage.reinforcements.flatMap((r) => r.lines),
        ...(stage.turnEvents ?? []).flatMap((t) => t.lines),
        ...stage.specialEncounters.flatMap((e) => e.lines),
      ];

      for (const ln of allLines) {
        expect(PORTRAIT_URLS[ln.portraitId], `Missing portrait ${ln.portraitId}`).toBeTruthy();
        if (ln.scene) {
          expect(SCENE_URLS[ln.scene], `Missing scene ${ln.scene}`).toBeTruthy();
        }
        expect(ln.text.trim().length).toBeGreaterThan(4);
      }

      for (const enc of stage.specialEncounters) {
        expect(CHARACTERS[enc.commanderA], `Unknown commanderA ${enc.commanderA}`).toBeDefined();
        expect(CHARACTERS[enc.commanderB], `Unknown commanderB ${enc.commanderB}`).toBeDefined();
      }
    }
    expect(totalSpecialEncounters).toBeGreaterThanOrEqual(10);
  });

  it('5개 전 스테이지 5턴 연속 자동 교전 시뮬레이션에서 교착·NaN·이탈 없이 밸런스 있게 진행된다', () => {
    for (const stage of CAMPAIGN_STAGES) {
      let state = initStageState(
        stage,
        { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
        [],
        true
      );
      state = { ...state, screen: 'battle' };

      for (let round = 1; round <= 5; round++) {
        if (
          state.dialogueAfterAction === 'stage_clear' ||
          state.dialogueAfterAction === 'campaign_ending' ||
          state.dialogueAfterAction === 'game_over'
        ) {
          break;
        }

        // 간단한 아군 자동 지휘: 각 아군 부대가 가장 가까운 적 방향으로 전진 후 사거리 내 공격 시도
        const playerIds = state.units
          .filter((u) => u.troops > 0 && u.faction === 'quauda')
          .map((u) => u.id);

        for (const pid of playerIds) {
          const unit = state.units.find((u) => u.id === pid && u.troops > 0);
          const enemies = state.units.filter((u) => u.troops > 0 && u.faction !== 'quauda');
          if (!unit || enemies.length === 0) break;

          // 가장 가까운 적 탐색
          enemies.sort(
            (a, b) =>
              Math.abs(a.x - unit.x) +
              Math.abs(a.y - unit.y) -
              (Math.abs(b.x - unit.x) + Math.abs(b.y - unit.y))
          );
          const nearest = enemies[0];

          const reachable = computeReachableTiles(unit, state.units, state.grid);
          let bestDest: { x: number; y: number } | null = null;
          let bestDist = Math.abs(nearest.x - unit.x) + Math.abs(nearest.y - unit.y);
          for (const node of reachable.values()) {
            const d = Math.abs(nearest.x - node.x) + Math.abs(nearest.y - node.y);
            if (d < bestDist && unit.ap - node.cost >= 5) {
              bestDist = d;
              bestDest = { x: node.x, y: node.y };
            }
          }
          if (bestDest) {
            state = movePlayerUnit(state, stage, unit.id, bestDest).state;
          }

          // 이동 후 공격 가능한 적이 있으면 공격 실행
          const updatedUnit = state.units.find((u) => u.id === pid && u.troops > 0);
          if (updatedUnit && updatedUnit.unitClass !== 'mage') {
            for (const act of ['grenade', 'fire', 'melee'] as const) {
              const range = getActionRangeTiles(updatedUnit, act, state.width, state.height);
              const target = state.units.find(
                (e) =>
                  e.troops > 0 &&
                  e.faction !== 'quauda' &&
                  range.some((t) => t.x === e.x && t.y === e.y)
              );
              if (target) {
                const prev = previewCombat(
                  updatedUnit,
                  target,
                  act,
                  state.units,
                  state.grid,
                  state.settings.difficulty
                );
                if (prev.canExecute) {
                  state = performPlayerAttack(state, stage, updatedUnit.id, target.id, act).state;
                  break;
                }
              }
            }
          }
        }

        // 적 페이즈 진행 (적 증원 포함)
        state = startEnemyPhase(state, stage);
        let safety = 0;
        let done = false;
        while (!done && safety < 60) {
          const step = stepEnemyAi(state, stage);
          state = step.state;
          done = step.done;
          safety++;
        }
        expect(done, `Stage ${stage.id} round ${round} AI did not terminate`).toBe(true);

        // 모든 생존 유닛의 병력/사기/AP/좌표 무결성 및 좌표 중첩 불가 불변식 검증
        const aliveCoords = new Set<string>();
        for (const u of state.units) {
          expect(Number.isNaN(u.troops)).toBe(false);
          expect(Number.isNaN(u.morale)).toBe(false);
          expect(Number.isNaN(u.ap)).toBe(false);
          expect(u.x).toBeGreaterThanOrEqual(0);
          expect(u.x).toBeLessThan(stage.width);
          expect(u.y).toBeGreaterThanOrEqual(0);
          expect(u.y).toBeLessThan(stage.height);
          if (u.troops > 0) {
            const cKey = `${u.x},${u.y}`;
            expect(
              aliveCoords.has(cKey),
              `Stage ${stage.id} round ${round} overlapping alive units at ${cKey}`
            ).toBe(false);
            aliveCoords.add(cKey);
          }
        }

        state = startNextPlayerTurn(state, stage);
      }

      // 5턴 시뮬레이션 동안 플레이어 전멸이 즉사급으로 일어나지 않았는지(밸런스 점검)
      const alivePlayers = state.units.filter((u) => u.troops > 0 && u.faction === 'quauda');
      expect(alivePlayers.length).toBeGreaterThan(0);
    }
  });

  it('20인 초상화 및 6종 회화 배경·타이틀 일러스트가 모두 통일된 JPEG 에셋으로 매핑되어 있다', () => {
    const portraitKeys = Object.keys(PORTRAIT_URLS);
    expect(portraitKeys.length).toBe(20);
    for (const key of portraitKeys) {
      const url = PORTRAIT_URLS[key];
      expect(url, `Portrait ${key} missing`).toBeTruthy();
      expect(url.includes('.svg'), `Portrait ${key} should not use legacy SVG`).toBe(false);
    }

    const sceneKeys = Object.keys(SCENE_URLS) as Array<keyof typeof SCENE_URLS>;
    expect(sceneKeys.length).toBe(6);
    for (const key of sceneKeys) {
      const url = SCENE_URLS[key];
      expect(url, `Scene ${key} missing`).toBeTruthy();
      expect(url.includes('.svg'), `Scene ${key} should not use legacy SVG`).toBe(false);
    }

    expect(TITLE_BG_URL).toBeTruthy();
    expect(TITLE_BG_URL.includes('.svg')).toBe(false);
  });

  it('군사 연감·인물 도감용 20인 지휘관 프로필·사단/대대 행렬 계수가 빠짐없이 완비되어 있다', () => {
    const charKeys = Object.keys(CHARACTERS);
    expect(charKeys.length).toBe(20);
    for (const key of charKeys) {
      const ch = CHARACTERS[key];
      expect(PORTRAIT_URLS[ch.id], `Portrait missing for ${key}`).toBeTruthy();
      expect(ch.portraitUrl, `portraitUrl missing for ${key}`).toBeTruthy();
      expect(ch.name.trim().length).toBeGreaterThan(1);
      expect(ch.title.trim().length).toBeGreaterThan(1);
      expect(ch.bio.trim().length).toBeGreaterThan(10);
      expect(ch.divisionStats.meleeAtk).toBeGreaterThan(0);
      expect(ch.battalionStats.fireDef).toBeGreaterThan(0);
    }
    // 원작 고증 리시너(남성 3고아 용기병 대장) 및 에디우스(쿼다 재상) 프로필 확인
    expect(CHARACTERS.risina.bio).toContain('용기병');
    expect(CHARACTERS.edius.title).toContain('재상');
    expect(WORLD_MAP_URL).toBeTruthy();
    expect(WORLD_MAP_URL.includes('.svg')).toBe(false);
  });

  it('v6 리마스터 3D 병사(전장15+컷씬15), 회화 지형(11), 3D 랜드마크(6) 에셋 매니페스트가 완벽히 완비되어 있다', () => {
    const stats = getAssetManifestStats();
    expect(stats.mapUnitSprites).toBe(15);
    expect(stats.battleUnitSprites).toBe(15);
    expect(stats.terrainTiles).toBe(11);
    expect(stats.landmarks).toBe(6);
    expect(stats.portraits).toBe(20);
    expect(stats.scenes).toBe(6);

    for (const url of [
      ...Object.values(MAP_UNIT_SPRITE_URLS),
      ...Object.values(BATTLE_UNIT_SPRITE_URLS),
      ...Object.values(TERRAIN_TILE_URLS),
      ...Object.values(LANDMARK_URLS),
    ]) {
      expect(url).toBeTruthy();
      expect(url.includes('.svg')).toBe(false);
    }
  });

  it('쿼터뷰(quarter) 및 고각 조감(birdseye) 두 카메라 투영 모드에서 화면→타일 역변환이 정확히 일치한다', () => {
    const qDim = getTileDimensions('quarter');
    const bDim = getTileDimensions('birdseye');
    expect(bDim.tileH).toBeGreaterThan(qDim.tileH);

    for (const pitch of ['quarter', 'birdseye'] as const) {
      const cam = centerCameraOnTile(5, 4, 1.25, pitch);
      const picked = screenToGrid(640, 400, 1280, 800, cam);
      expect(picked).toEqual({ x: 5, y: 4 });
    }
  });
});
