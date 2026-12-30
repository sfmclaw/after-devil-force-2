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
  it('총 5개 스테이지가 존재하고 맵 크기·전략 핀·기본 배경·S등급 턴·전술 특무가 모두 유효하다', () => {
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
      expect(stage.tacticalFeat).toBeDefined();
      expect(stage.tacticalFeat!.title.length).toBeGreaterThan(2);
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

      // 제3장 리리나 동선 모순 해결 확인 (라듀스 근위대 & 엔리 마법사단 실존)
      if (stage.id === 3) {
        expect(stage.initialUnits.some((u) => u.commanderId === 'lirina')).toBe(false);
        expect(stage.initialUnits.some((u) => u.commanderId === 'radus')).toBe(true);
        expect(stage.initialUnits.some((u) => u.commanderId === 'enri')).toBe(true);
      }
      // 제4장 포러스파 배신장교 바르가스 대대 실존 확인
      if (stage.id === 4) {
        expect(stage.initialUnits.some((u) => u.commanderId === 'vargas')).toBe(true);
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

  it('모든 회화(오프닝·승리·패배·증원·중도 턴·지휘관 격파·병참 폭파·특수 교전)의 에셋 무결성 및 메타 UI 대사 배제 검증', () => {
    let totalSpecialEncounters = 0;
    let totalMemoryLines = 0;
    for (const stage of CAMPAIGN_STAGES) {
      expect(stage.openingDialogue.length).toBeGreaterThanOrEqual(6);
      expect(stage.victoryDialogue.length).toBeGreaterThanOrEqual(4);
      expect(stage.defeatDialogue.length).toBeGreaterThanOrEqual(2);
      expect(stage.turnEvents && stage.turnEvents.length).toBeGreaterThanOrEqual(1);
      expect(stage.unitDefeatEvents && stage.unitDefeatEvents.length).toBeGreaterThanOrEqual(1);
      totalSpecialEncounters += stage.specialEncounters.length;

      const allLines = [
        ...stage.openingDialogue,
        ...stage.victoryDialogue,
        ...stage.defeatDialogue,
        ...stage.reinforcements.flatMap((r) => r.lines),
        ...(stage.turnEvents ?? []).flatMap((t) => t.lines),
        ...(stage.unitDefeatEvents ?? []).flatMap((u) => u.lines),
        ...(stage.depotEvents ?? []).flatMap((d) => d.lines),
        ...stage.specialEncounters.flatMap((e) => e.lines),
      ];

      for (const ln of allLines) {
        expect(PORTRAIT_URLS[ln.portraitId], `Missing portrait ${ln.portraitId}`).toBeTruthy();
        if (ln.scene) {
          expect(SCENE_URLS[ln.scene], `Missing scene ${ln.scene}`).toBeTruthy();
        }
        expect(ln.text.trim().length).toBeGreaterThan(4);
        // 제4의 벽을 깨는 UI 버튼명 직접 언급이 회화 대사에서 완전히 제거되었는지 검증
        expect(ln.text.includes('[위협범위]'), `Fourth-wall UI text in: ${ln.text}`).toBe(false);
        expect(ln.text.includes('[횡렬 대열]'), `Fourth-wall UI text in: ${ln.text}`).toBe(false);
        expect(ln.text.includes('[산개 대열]'), `Fourth-wall UI text in: ${ln.text}`).toBe(false);
        if (ln.emphasis === 'memory') totalMemoryLines++;
      }

      for (const enc of stage.specialEncounters) {
        expect(CHARACTERS[enc.commanderA], `Unknown commanderA ${enc.commanderA}`).toBeDefined();
        expect(CHARACTERS[enc.commanderB], `Unknown commanderB ${enc.commanderB}`).toBeDefined();
      }
    }
    expect(totalSpecialEncounters).toBeGreaterThanOrEqual(16);
    expect(totalMemoryLines).toBeGreaterThanOrEqual(4);
  });

  it('5개 전 스테이지 5턴 연속 자동 교전 시뮬레이션(원작 정통 & 미치광이 왕 극한)에서 교착·NaN·좌표중첩 없이 밸런스 있게 진행된다', () => {
    for (const diff of ['classic', 'mad_king'] as const) {
      for (const stage of CAMPAIGN_STAGES) {
        let state = initStageState(
          stage,
          {
            ...DEFAULT_SETTINGS,
            difficulty: diff,
            skipCutscene: true,
            soundEnabled: false,
          },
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

          const playerIds = state.units
            .filter((u) => u.troops > 0 && u.faction === 'quauda')
            .map((u) => u.id);

          for (const pid of playerIds) {
            const unit = state.units.find((u) => u.id === pid && u.troops > 0);
            const enemies = state.units.filter((u) => u.troops > 0 && u.faction !== 'quauda');
            if (!unit || enemies.length === 0) break;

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

          state = startEnemyPhase(state, stage);
          let safety = 0;
          let done = false;
          while (!done && safety < 60) {
            const step = stepEnemyAi(state, stage);
            state = step.state;
            done = step.done;
            safety++;
          }
          expect(done, `Stage ${stage.id} (${diff}) round ${round} AI did not terminate`).toBe(true);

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
                `Stage ${stage.id} (${diff}) round ${round} overlapping alive units at ${cKey}`
              ).toBe(false);
              aliveCoords.add(cKey);
            }
          }

          state = startNextPlayerTurn(state, stage);
        }

        const alivePlayers = state.units.filter((u) => u.troops > 0 && u.faction === 'quauda');
        expect(alivePlayers.length).toBeGreaterThan(0);
      }
    }
  });

  it('23인 1998 OVA 초상화 및 6종 회화 배경·타이틀 일러스트가 모두 고해상도 래스터 에셋으로 매핑되어 있다', () => {
    const portraitKeys = Object.keys(PORTRAIT_URLS);
    expect(portraitKeys.length).toBe(23);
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

  it('군사 연감·인물 도감용 23인 지휘관 프로필·전후 후일담·사단/대대 행렬 계수가 빠짐없이 완비되어 있다', () => {
    const charKeys = Object.keys(CHARACTERS);
    expect(charKeys.length).toBe(23);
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
    expect(CHARACTERS.risina.bio).toContain('용기병');
    expect(CHARACTERS.edius.title).toContain('재상');
    expect(CHARACTERS.sisis.name).toContain('시시스');
    expect(CHARACTERS.enri.name).toContain('엔리');
    expect(CHARACTERS.vargas.name).toContain('바르가스');
    expect(CHARACTERS.cassis.epilogue?.length).toBeGreaterThan(10);
    expect(WORLD_MAP_URL).toBeTruthy();
    expect(WORLD_MAP_URL.includes('.svg')).toBe(false);
  });

  it('v8 리마스터 3D 병사(전장15+컷씬15), 회화 지형(11), 3D 랜드마크(6), 초상화(23) 에셋 매니페스트가 완벽히 완비되어 있다', () => {
    const stats = getAssetManifestStats();
    expect(stats.mapUnitSprites).toBe(15);
    expect(stats.battleUnitSprites).toBe(15);
    expect(stats.terrainTiles).toBe(11);
    expect(stats.landmarks).toBe(6);
    expect(stats.portraits).toBe(23);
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

  it('v9: 네임드 20인 전원이 epilogue를 보유하며 전 스테이지 대사에 구 명칭 오기(게르다 메라르디)가 존재하지 않는다', () => {
    const genericIds = new Set(['officer_quauda', 'officer_raul', 'officer_cornell']);
    const namedCharacters = Object.values(CHARACTERS).filter(
      (c) => !genericIds.has(c.id)
    );
    expect(namedCharacters.length).toBe(20);
    for (const ch of namedCharacters) {
      expect(
        ch.epilogue?.trim().length ?? 0,
        `Missing epilogue for named character ${ch.id}`
      ).toBeGreaterThan(15);
    }

    for (const stage of CAMPAIGN_STAGES) {
      const allLines = [
        ...stage.openingDialogue,
        ...stage.victoryDialogue,
        ...stage.defeatDialogue,
        ...stage.reinforcements.flatMap((r) => r.lines),
        ...(stage.turnEvents ?? []).flatMap((t) => t.lines),
        ...(stage.unitDefeatEvents ?? []).flatMap((u) => u.lines),
        ...(stage.depotEvents ?? []).flatMap((d) => d.lines),
        ...stage.specialEncounters.flatMap((e) => e.lines),
      ];
      for (const ln of allLines) {
        expect(
          ln.text.includes('게르다 메라르디'),
          `Outdated surname in Stage ${stage.id}: ${ln.text}`
        ).toBe(false);
      }
    }
  });
});
