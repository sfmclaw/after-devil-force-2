import { describe, expect, it } from 'vitest';
import { CAMPAIGN_STAGES } from '../src/data/stages';
import { TERRAIN_SPECS } from '../src/engine/constants';
import {
  DEFAULT_SETTINGS,
  initStageState,
  startEnemyPhase,
  startNextPlayerTurn,
  stepEnemyAi,
} from '../src/engine/gameReducer';

describe('5스테이지 캠페인 데이터 무결성 및 AI 턴 시뮬레이션', () => {
  it('총 5개 스테이지가 존재하고 모든 맵 행·열 길이가 width/height와 정확히 일치한다', () => {
    expect(CAMPAIGN_STAGES.length).toBe(5);
    for (const stage of CAMPAIGN_STAGES) {
      expect(stage.grid.length).toBe(stage.height);
      for (const row of stage.grid) {
        expect(row.length).toBe(stage.width);
      }
    }
  });

  it('모든 스테이지 초기 부대와 증원 부대가 통행 가능 타일에 중복 없이 배치되어 있다', () => {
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
      }

      for (const rev of stage.reinforcements) {
        for (const u of rev.units) {
          expect(u.x).toBeGreaterThanOrEqual(0);
          expect(u.x).toBeLessThan(stage.width);
          expect(u.y).toBeGreaterThanOrEqual(0);
          expect(u.y).toBeLessThan(stage.height);
          expect(TERRAIN_SPECS[stage.grid[u.y][u.x]].passable).toBe(true);
        }
      }

      // 승리/패배 조건의 타깃 성채 및 병참기지 검증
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

  it('모든 스테이지에서 적 AI 페이즈가 무한 루프 없이 정상 완료되고 다음 턴으로 전환된다', () => {
    for (const stage of CAMPAIGN_STAGES) {
      let state = initStageState(
        stage,
        { ...DEFAULT_SETTINGS, skipCutscene: true, soundEnabled: false },
        [],
        true
      );
      state = { ...state, screen: 'battle' };
      state = startEnemyPhase(state);

      let safety = 0;
      let done = false;
      while (!done && safety < 50) {
        const step = stepEnemyAi(state, stage);
        state = step.state;
        done = step.done;
        safety++;
      }

      expect(done).toBe(true);
      const next = startNextPlayerTurn(state, stage);
      expect(next.turn).toBe(2);
      expect(next.phase).toBe('player');
    }
  });
});
