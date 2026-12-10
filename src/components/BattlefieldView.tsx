import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPortraitUrl } from '../data/characters';
import {
  getActionRangeTiles,
  getMagicRangeTiles,
  previewCombat,
} from '../engine/combat';
import {
  findDivisionCommandStatus,
  getCommandAuraTiles,
} from '../engine/commandAura';
import {
  DIRECTION_LABELS,
  FACING_CHANGE_AP_COST,
  FORMATION_MODIFIERS,
  getFireApCost,
  getMoraleColor,
  getMoraleLabel,
  getVolleyApCost,
  MAGIC_CAST_AP_COST,
  MAGIC_CHARGE_AP_COST,
  TERRAIN_SPECS,
  UNIT_CLASS_SPECS,
} from '../engine/constants';
import { computeReachableTiles, coordKey } from '../engine/pathfinding';
import type {
  Battalion,
  BattleSubMode,
  CombatActionType,
  Direction,
  Formation,
  GameState,
  GridCoord,
  StageDefinition,
} from '../engine/types';
import {
  type CameraState,
  centerCameraOnTile,
  renderIsometricBattlefield,
  screenToGrid,
} from '../renderer/isometricMap';

interface BattlefieldViewProps {
  state: GameState;
  stage: StageDefinition;
  onSelectUnit: (unitId: string | null, autoMove?: boolean) => void;
  onSetSubMode: (mode: BattleSubMode) => void;
  onSetPendingTarget: (coord: GridCoord | null) => void;
  onMoveUnit: (unitId: string, dest: GridCoord) => void;
  onAttackUnit: (
    attackerId: string,
    defenderId: string,
    action: CombatActionType
  ) => void;
  onChangeFormation: (unitId: string, formation: Formation) => void;
  onChangeFacing: (unitId: string, facing: Direction) => void;
  onChargeMagic: (unitId: string) => void;
  onEndPlayerTurn: () => void;
  onOpenUnitInfo: (unit: Battalion) => void;
  onOpenMinimap: () => void;
  onOpenManual: () => void;
  onSaveManual: () => void;
  onToggleSound: () => void;
  onToggleAura: () => void;
  onBackToTitle: () => void;
  cameraFocusTarget: GridCoord | null;
}

const FORMATIONS: Formation[] = ['square', 'line', 'column', 'skirmish', 'wedge'];
const DIRECTIONS: Direction[] = ['N', 'E', 'S', 'W'];

const SUBMODE_TO_ACTION: Partial<Record<BattleSubMode, CombatActionType>> = {
  attack_melee: 'melee',
  attack_fire: 'fire',
  attack_volley: 'volley',
  attack_grenade: 'grenade',
  attack_magic: 'magic',
};

export const BattlefieldView: React.FC<BattlefieldViewProps> = ({
  state,
  stage,
  onSelectUnit,
  onSetSubMode,
  onSetPendingTarget,
  onMoveUnit,
  onAttackUnit,
  onChangeFormation,
  onChangeFacing,
  onChargeMagic,
  onEndPlayerTurn,
  onOpenUnitInfo,
  onOpenMinimap,
  onOpenManual,
  onSaveManual,
  onToggleSound,
  onToggleAura,
  onBackToTitle,
  cameraFocusTarget,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showFormationBar, setShowFormationBar] = useState(false);
  const [showFacingBar, setShowFacingBar] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const selectedUnit = useMemo(
    () =>
      state.units.find((u) => u.id === state.selectedUnitId && u.troops > 0) ??
      null,
    [state.units, state.selectedUnitId]
  );

  // 초기 카메라 위치: 첫 아군 중심
  const cameraRef = useRef<CameraState>(
    centerCameraOnTile(
      selectedUnit?.x ?? Math.floor(state.width / 2),
      selectedUnit?.y ?? Math.floor(state.height / 2),
      0.95
    )
  );
  const [, forceCameraTick] = useState(0);

  // 스테이지 진입 또는 미니맵 점프 시 카메라 이동
  useEffect(() => {
    if (cameraFocusTarget) {
      cameraRef.current = centerCameraOnTile(
        cameraFocusTarget.x,
        cameraFocusTarget.y,
        cameraRef.current.zoom
      );
      forceCameraTick((n) => n + 1);
    }
  }, [cameraFocusTarget]);

  useEffect(() => {
    const first = state.units.find((u) => u.troops > 0 && u.faction === 'quauda');
    if (first) {
      const initialZoom = window.innerWidth < 500 ? 0.88 : 1.05;
      cameraRef.current = centerCameraOnTile(first.x, first.y, initialZoom);
      forceCameraTick((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.id]);

  // 이동 가능 타일 계산
  const reachableTiles = useMemo(() => {
    if (
      state.phase !== 'player' ||
      !selectedUnit ||
      selectedUnit.faction !== 'quauda' ||
      state.battleSubMode !== 'move'
    ) {
      return new Map();
    }
    return computeReachableTiles(selectedUnit, state.units, state.grid);
  }, [state.phase, state.battleSubMode, selectedUnit, state.units, state.grid]);

  // 공격 가능 타일 계산
  const activeAttackType = SUBMODE_TO_ACTION[state.battleSubMode] ?? null;

  const attackableTiles = useMemo(() => {
    if (!selectedUnit || !activeAttackType || selectedUnit.faction !== 'quauda') {
      return [];
    }
    return getActionRangeTiles(
      selectedUnit,
      activeAttackType,
      state.width,
      state.height
    );
  }, [selectedUnit, activeAttackType, state.width, state.height]);

  // 마도병 6칸 마름모 사거리 미리보기 (마도병 선택 시 아군·적군 모두 원작처럼 파란 마름모 표시)
  const magicRangeTiles = useMemo(() => {
    if (!selectedUnit || selectedUnit.unitClass !== 'mage') return [];
    if (
      state.battleSubMode === 'attack_magic' ||
      selectedUnit.faction !== 'quauda' ||
      selectedUnit.magicCharged
    ) {
      return getMagicRangeTiles(selectedUnit, state.width, state.height);
    }
    return [];
  }, [selectedUnit, state.battleSubMode, state.width, state.height]);

  // 사단 지휘권 3칸 마름모 오버레이
  const commandAuraTiles = useMemo(() => {
    if (!selectedUnit || !state.settings.showCommandAura) return [];
    return getCommandAuraTiles(
      selectedUnit,
      state.units,
      state.width,
      state.height
    );
  }, [
    selectedUnit,
    state.settings.showCommandAura,
    state.units,
    state.width,
    state.height,
  ]);

  // 2단계 탭 미리보기: 이동 경로 또는 전투 프리뷰
  const pendingMoveNode = useMemo(() => {
    if (!state.pendingTarget || state.battleSubMode !== 'move') return null;
    return (
      reachableTiles.get(coordKey(state.pendingTarget.x, state.pendingTarget.y)) ??
      null
    );
  }, [state.pendingTarget, state.battleSubMode, reachableTiles]);

  const pendingCombatPreview = useMemo(() => {
    if (!state.pendingTarget || !selectedUnit || !activeAttackType) return null;
    const targetUnit = state.units.find(
      (u) =>
        u.troops > 0 &&
        u.x === state.pendingTarget!.x &&
        u.y === state.pendingTarget!.y &&
        u.faction !== selectedUnit.faction
    );
    if (!targetUnit) return null;
    return {
      targetUnit,
      preview: previewCombat(
        selectedUnit,
        targetUnit,
        activeAttackType,
        state.units,
        state.grid
      ),
    };
  }, [
    state.pendingTarget,
    selectedUnit,
    activeAttackType,
    state.units,
    state.grid,
  ]);

  // 60fps Canvas 렌더 루프
  useEffect(() => {
    let rafId = 0;

    const render = (timeMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(300, Math.round(rect.width * dpr));
        const targetH = Math.max(200, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderIsometricBattlefield({
            ctx,
            canvasWidth: rect.width,
            canvasHeight: rect.height,
            camera: cameraRef.current,
            grid: state.grid,
            units: state.units,
            weather: state.weather,
            selectedUnitId: state.selectedUnitId,
            reachableTiles,
            attackableTiles,
            magicRangeTiles,
            commandAuraTiles,
            pendingTarget: state.pendingTarget,
            pendingPath: pendingMoveNode ? pendingMoveNode.path : [],
            objectiveCastle: stage.victory.targetCastle,
            protectCastle: stage.defeat.protectCastle,
            timeMs,
          });
          ctx.restore();
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    state.grid,
    state.units,
    state.weather,
    state.selectedUnitId,
    state.pendingTarget,
    reachableTiles,
    attackableTiles,
    magicRangeTiles,
    commandAuraTiles,
    pendingMoveNode,
    stage.victory.targetCastle,
    stage.defeat.protectCastle,
  ]);

  // === 멀티터치 팬 / 핀치 줌 / 탭 제스처 처리 ===
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    pinchStartDist: number;
    pinchStartZoom: number;
  }>({
    startX: 0,
    startY: 0,
    moved: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
  });

  const handleTileTap = useCallback(
    (coord: GridCoord) => {
      if (
        coord.x < 0 ||
        coord.x >= state.width ||
        coord.y < 0 ||
        coord.y >= state.height
      ) {
        return;
      }

      const tappedUnit = state.units.find(
        (u) => u.troops > 0 && u.x === coord.x && u.y === coord.y
      );

      // 적 턴에는 정보 열람용 선택만 허용
      if (state.phase !== 'player') {
        if (tappedUnit) onSelectUnit(tappedUnit.id, false);
        return;
      }

      // 1) 공격 모드에서 적을 탭한 경우 (2단계 확정 탭)
      if (selectedUnit && activeAttackType && selectedUnit.faction === 'quauda') {
        if (tappedUnit && tappedUnit.faction !== 'quauda') {
          const isSamePending =
            state.pendingTarget &&
            state.pendingTarget.x === coord.x &&
            state.pendingTarget.y === coord.y;

          if (isSamePending && pendingCombatPreview?.preview.canExecute) {
            onAttackUnit(selectedUnit.id, tappedUnit.id, activeAttackType);
          } else {
            onSetPendingTarget(coord);
          }
          return;
        }
      }

      // 2) 이동 모드에서 도달 가능한 빈 타일을 탭한 경우 (2단계 확정 탭)
      if (
        selectedUnit &&
        state.battleSubMode === 'move' &&
        selectedUnit.faction === 'quauda'
      ) {
        const key = coordKey(coord.x, coord.y);
        if (reachableTiles.has(key)) {
          const isSamePending =
            state.pendingTarget &&
            state.pendingTarget.x === coord.x &&
            state.pendingTarget.y === coord.y;
          if (isSamePending) {
            onMoveUnit(selectedUnit.id, coord);
          } else {
            onSetPendingTarget(coord);
          }
          return;
        }
      }

      // 3) 그 외 유닛을 탭하면 해당 유닛 선택 (아군이면 바로 이동 모드 활성화)
      if (tappedUnit) {
        setShowFormationBar(false);
        setShowFacingBar(false);
        onSelectUnit(tappedUnit.id, tappedUnit.faction === 'quauda');
      } else {
        onSetPendingTarget(null);
      }
    },
    [
      state.width,
      state.height,
      state.units,
      state.phase,
      state.battleSubMode,
      state.pendingTarget,
      selectedUnit,
      activeAttackType,
      pendingCombatPreview,
      reachableTiles,
      onSelectUnit,
      onSetPendingTarget,
      onMoveUnit,
      onAttackUnit,
    ]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      gestureRef.current.startX = e.clientX;
      gestureRef.current.startY = e.clientY;
      gestureRef.current.moved = false;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      gestureRef.current.pinchStartDist = Math.hypot(
        pts[1].x - pts[0].x,
        pts[1].y - pts[0].y
      );
      gestureRef.current.pinchStartZoom = cameraRef.current.zoom;
      gestureRef.current.moved = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      const totalDist = Math.hypot(
        e.clientX - gestureRef.current.startX,
        e.clientY - gestureRef.current.startY
      );
      if (totalDist > 10) {
        gestureRef.current.moved = true;
      }
      if (gestureRef.current.moved) {
        cameraRef.current = {
          ...cameraRef.current,
          offsetX: cameraRef.current.offsetX + dx,
          offsetY: cameraRef.current.offsetY + dy,
        };
      }
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (gestureRef.current.pinchStartDist > 10) {
        const nextZoom = Math.max(
          0.6,
          Math.min(
            2.1,
            gestureRef.current.pinchStartZoom *
              (dist / gestureRef.current.pinchStartDist)
          )
        );
        cameraRef.current = { ...cameraRef.current, zoom: nextZoom };
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0 && !gestureRef.current.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const coord = screenToGrid(
        e.clientX - rect.left,
        e.clientY - rect.top,
        rect.width,
        rect.height,
        cameraRef.current
      );
      handleTileTap(coord);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    cameraRef.current = {
      ...cameraRef.current,
      zoom: Math.max(0.6, Math.min(2.1, cameraRef.current.zoom + delta)),
    };
  };

  const adjustZoom = (delta: number) => {
    cameraRef.current = {
      ...cameraRef.current,
      zoom: Math.max(0.6, Math.min(2.1, cameraRef.current.zoom + delta)),
    };
    forceCameraTick((n) => n + 1);
  };

  const focusNextPlayerUnit = () => {
    const players = state.units.filter(
      (u) => u.troops > 0 && u.faction === 'quauda'
    );
    if (players.length === 0) return;
    const curIdx = players.findIndex((u) => u.id === selectedUnit?.id);
    const next = players[(curIdx + 1) % players.length];
    onSelectUnit(next.id, true);
    cameraRef.current = centerCameraOnTile(
      next.x,
      next.y,
      cameraRef.current.zoom
    );
    forceCameraTick((n) => n + 1);
  };

  const isPlayerControllable =
    state.phase === 'player' && selectedUnit?.faction === 'quauda';

  const cmdAuraStatus = selectedUnit
    ? findDivisionCommandStatus(selectedUnit, state.units)
    : null;

  const fireAp = selectedUnit
    ? getFireApCost(selectedUnit.unitClass, selectedUnit.faction)
    : 5;
  const volleyAp = selectedUnit
    ? getVolleyApCost(selectedUnit.unitClass, selectedUnit.faction)
    : 6;

  const selectedTerrain = selectedUnit
    ? TERRAIN_SPECS[state.grid[selectedUnit.y]?.[selectedUnit.x] ?? 'plain']
    : null;

  const triggerSave = () => {
    onSaveManual();
    setSaveToast('수동 슬롯에 저장되었습니다.');
    window.setTimeout(() => setSaveToast(null), 1800);
  };

  return (
    <div className="battle-shell">
      {/* 상단 HUD 바 */}
      <header className="battle-topbar">
        <div className="topbar-left">
          <div className="topbar-stage">
            {stage.chapterLabel} · {stage.title}
          </div>
          <div className="topbar-meta tabular">
            <span className={`phase-chip ${state.phase}`}>
              {state.phase === 'player' ? '쿼다 턴' : '적군 턴'}
            </span>
            <span>
              TURN {state.turn}
              {stage.defeat.turnLimit ? `/${stage.defeat.turnLimit}` : ''}
            </span>
            <span>격파 {state.enemyKilledCount}</span>
            {state.totalDepots > 0 && (
              <span>
                거점 {state.depotsDestroyed}/{state.totalDepots}
              </span>
            )}
          </div>
        </div>

        <div className="topbar-actions">
          <button
            id="btn-minimap"
            className="icon-btn"
            onClick={onOpenMinimap}
            title="전체 전략 지도"
          >
            지도
          </button>
          <button
            id="btn-aura-toggle"
            className={`icon-btn ${state.settings.showCommandAura ? 'active' : ''}`}
            onClick={onToggleAura}
            title="사단 지휘권 표시"
          >
            지휘권
          </button>
          <button
            id="btn-save-game"
            className="icon-btn"
            onClick={triggerSave}
            title="현재 전투 저장"
          >
            저장
          </button>
          <button
            id="btn-battle-manual"
            className="icon-btn"
            onClick={onOpenManual}
            title="전술 교범"
          >
            교범
          </button>
          <button
            className={`icon-btn ${state.settings.soundEnabled ? 'active' : ''}`}
            onClick={onToggleSound}
            title="사운드 켜기/끄기"
          >
            {state.settings.soundEnabled ? '음향' : '음소거'}
          </button>
          <button className="icon-btn" onClick={onBackToTitle} title="타이틀">
            ⌂
          </button>
        </div>
      </header>

      {/* 전장 + 커맨드 도크 */}
      <div className="battle-workspace">
        <div className="map-viewport">
          <canvas
            ref={canvasRef}
            className="map-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
          />

          {/* 좌상단 목표 요약 배지 */}
          <div className="map-objective-pill">
            <strong>승리:</strong> {stage.victory.description}
            {saveToast && (
              <span style={{ marginLeft: 8, color: '#5be8df', fontWeight: 700 }}>
                [{saveToast}]
              </span>
            )}
          </div>

          {/* 우상단 줌·다음 아군 컨트롤 */}
          <div className="map-zoom-controls">
            <button
              className="zoom-btn"
              onClick={() => adjustZoom(0.2)}
              aria-label="확대"
            >
              +
            </button>
            <button
              className="zoom-btn"
              onClick={() => adjustZoom(-0.2)}
              aria-label="축소"
            >
              −
            </button>
            <button
              id="btn-next-unit"
              className="zoom-btn"
              onClick={focusNextPlayerUnit}
              aria-label="다음 아군 부대"
              title="다음 아군 부대"
            >
              ▶
            </button>
            <button
              className="zoom-btn"
              style={{ fontSize: '0.72rem' }}
              onClick={() => setShowLog((v) => !v)}
              aria-label="전투 로그"
              title="전투 로그"
            >
              로그
            </button>
          </div>

          {/* 2단계 확정 탭 프리뷰 바 (이동 또는 공격) */}
          {pendingMoveNode && selectedUnit && (
            <div className="pending-confirm-bar adf-panel">
              <div className="pending-info">
                <strong>이동 예정:</strong> ({pendingMoveNode.x},{' '}
                {pendingMoveNode.y}) ·{' '}
                {TERRAIN_SPECS[state.grid[pendingMoveNode.y][pendingMoveNode.x]].name}{' '}
                · 소모 AP <b className="tabular">{pendingMoveNode.cost}</b> (잔여{' '}
                {selectedUnit.ap - pendingMoveNode.cost})
                {selectedUnit.ap - pendingMoveNode.cost >= fireAp &&
                  selectedUnit.ammo >= 1 &&
                  selectedUnit.unitClass !== 'mage' && (
                    <span style={{ color: '#5be8df' }}> · 요격 AP 확보</span>
                  )}
              </div>
              <div className="pending-actions">
                <button
                  className="adf-btn"
                  style={{ minHeight: 38, padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => onSetPendingTarget(null)}
                >
                  취소
                </button>
                <button
                  id="btn-confirm-move"
                  className="adf-btn adf-btn-primary"
                  style={{ minHeight: 38, padding: '4px 12px', fontSize: '0.8rem' }}
                  onClick={() =>
                    onMoveUnit(selectedUnit.id, {
                      x: pendingMoveNode.x,
                      y: pendingMoveNode.y,
                    })
                  }
                >
                  이동 확정 ✓
                </button>
              </div>
            </div>
          )}

          {pendingCombatPreview && selectedUnit && activeAttackType && (
            <div className="pending-confirm-bar adf-panel">
              <div className="pending-info">
                <div>
                  <strong>{pendingCombatPreview.targetUnit.name}</strong> (
                  {pendingCombatPreview.preview.relativeFacing === 'rear'
                    ? '후방 강타!'
                    : pendingCombatPreview.preview.relativeFacing === 'side'
                      ? '측면 기습!'
                      : '정면'}
                  )
                </div>
                {pendingCombatPreview.preview.canExecute ? (
                  <div className="tabular">
                    예상 적 피해: 병력{' '}
                    <b style={{ color: '#ff8a8a' }}>
                      -{pendingCombatPreview.preview.estimatedDefenderTroopLoss}
                    </b>
                    , 사기{' '}
                    <b style={{ color: '#ffd966' }}>
                      -{pendingCombatPreview.preview.estimatedDefenderMoraleLoss}
                    </b>
                    {pendingCombatPreview.preview.canCounter && (
                      <span>
                        {' '}
                        · 반격 -{pendingCombatPreview.preview.estimatedAttackerTroopLoss}
                      </span>
                    )}
                  </div>
                ) : (
                  <div style={{ color: '#ff969c' }}>
                    {pendingCombatPreview.preview.blockedReason}
                  </div>
                )}
              </div>
              <div className="pending-actions">
                <button
                  className="adf-btn"
                  style={{ minHeight: 38, padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => onSetPendingTarget(null)}
                >
                  취소
                </button>
                <button
                  id="btn-confirm-attack"
                  className="adf-btn adf-btn-danger"
                  style={{ minHeight: 38, padding: '4px 12px', fontSize: '0.8rem' }}
                  disabled={!pendingCombatPreview.preview.canExecute}
                  onClick={() =>
                    onAttackUnit(
                      selectedUnit.id,
                      pendingCombatPreview.targetUnit.id,
                      activeAttackType
                    )
                  }
                >
                  공격 개시 ⚔
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 하단 엄지 커맨드 도크 / 가로·데스크톱 우측 사이드 패널 */}
        <aside className="command-dock" aria-label="전술 명령 패널">
          {showLog && (
            <div className="log-box">
              {state.battleLog.map((entry, idx) => (
                <div key={idx}>• {entry}</div>
              ))}
            </div>
          )}

          {selectedUnit ? (
            <>
              <div className="unit-summary-strip">
                <div
                  className="unit-mini-portrait"
                  onClick={() => onOpenUnitInfo(selectedUnit)}
                  role="button"
                  tabIndex={0}
                  title="부대 상세 2×3 행렬 보기"
                >
                  <img
                    src={getPortraitUrl(selectedUnit.portraitId)}
                    alt={selectedUnit.commanderName}
                  />
                </div>
                <div className="unit-summary-body">
                  <div className="unit-summary-title">
                    <span>
                      {selectedUnit.isDivisionHQ ? '★ ' : ''}
                      {selectedUnit.name}
                    </span>
                    <span
                      className={`aura-tag ${cmdAuraStatus?.inAura ? 'in' : 'out'}`}
                    >
                      {cmdAuraStatus?.inAura ? '지휘권 내' : '지휘 이탈'}
                    </span>
                  </div>
                  <div className="unit-stat-row tabular">
                    <span>
                      병력 <b>{selectedUnit.troops}</b>/{selectedUnit.maxTroops}
                    </span>
                    <span>
                      사기{' '}
                      <b style={{ color: getMoraleColor(selectedUnit.morale) }}>
                        {selectedUnit.morale}({getMoraleLabel(selectedUnit.morale)})
                      </b>
                    </span>
                    <span>
                      AP <b>{selectedUnit.ap}</b>/{selectedUnit.maxAp}
                    </span>
                    {selectedUnit.unitClass !== 'mage' && (
                      <span>
                        탄약 <b>{selectedUnit.ammo}</b>
                      </span>
                    )}
                    {selectedUnit.unitClass === 'dragoon' && (
                      <span>
                        척탄 <b>{selectedUnit.grenades}</b>
                      </span>
                    )}
                    <span>
                      {UNIT_CLASS_SPECS[selectedUnit.unitClass].name} ·{' '}
                      {FORMATION_MODIFIERS[selectedUnit.formation].shortName} ·{' '}
                      {selectedTerrain?.name}
                    </span>
                  </div>
                </div>
                <button
                  id="btn-unit-info"
                  className="icon-btn"
                  style={{ minHeight: 42, padding: '4px 10px' }}
                  onClick={() => onOpenUnitInfo(selectedUnit)}
                >
                  행렬
                </button>
              </div>

              {/* 진형 선택 바 (토글 시 표시) */}
              {showFormationBar && isPlayerControllable && (
                <div className="sub-selector-strip">
                  {FORMATIONS.map((f) => {
                    const mod = FORMATION_MODIFIERS[f];
                    const isCur = selectedUnit.formation === f;
                    return (
                      <button
                        key={f}
                        id={`btn-form-${f}`}
                        className={`sub-pill ${isCur ? 'selected' : ''}`}
                        disabled={isCur || selectedUnit.ap < mod.changeApCost}
                        onClick={() => {
                          onChangeFormation(selectedUnit.id, f);
                          setShowFormationBar(false);
                        }}
                      >
                        {mod.shortName}
                        {!isCur && `(${mod.changeApCost})`}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 방향 전환 바 (토글 시 표시) */}
              {showFacingBar && isPlayerControllable && (
                <div className="sub-selector-strip four-col">
                  {DIRECTIONS.map((d) => {
                    const isCur = selectedUnit.facing === d;
                    return (
                      <button
                        key={d}
                        id={`btn-dir-${d}`}
                        className={`sub-pill ${isCur ? 'selected' : ''}`}
                        disabled={isCur || selectedUnit.ap < FACING_CHANGE_AP_COST}
                        onClick={() => {
                          onChangeFacing(selectedUnit.id, d);
                          setShowFacingBar(false);
                        }}
                      >
                        {DIRECTION_LABELS[d]}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 엄지 전술 커맨드 버튼 그리드 */}
              <div className="command-grid">
                <button
                  id="btn-cmd-move"
                  className={`cmd-btn ${state.battleSubMode === 'move' ? 'active' : ''}`}
                  disabled={!isPlayerControllable || selectedUnit.ap <= 0}
                  onClick={() => {
                    setShowFormationBar(false);
                    setShowFacingBar(false);
                    onSetSubMode(state.battleSubMode === 'move' ? 'idle' : 'move');
                  }}
                >
                  <span>이동</span>
                  <small>AP {selectedUnit.ap}</small>
                </button>

                {selectedUnit.unitClass === 'mage' ? (
                  <>
                    <button
                      id="btn-cmd-charge"
                      className="cmd-btn"
                      disabled={
                        !isPlayerControllable ||
                        selectedUnit.magicCharged ||
                        selectedUnit.ap < MAGIC_CHARGE_AP_COST
                      }
                      onClick={() => onChargeMagic(selectedUnit.id)}
                    >
                      <span>{selectedUnit.magicCharged ? '충전됨' : '마력충전'}</span>
                      <small>AP {MAGIC_CHARGE_AP_COST}</small>
                    </button>
                    <button
                      id="btn-cmd-magic"
                      className={`cmd-btn ${state.battleSubMode === 'attack_magic' ? 'active' : ''}`}
                      disabled={
                        !isPlayerControllable ||
                        !selectedUnit.magicCharged ||
                        selectedUnit.ap < MAGIC_CAST_AP_COST
                      }
                      onClick={() => onSetSubMode('attack_magic')}
                    >
                      <span>마법포격</span>
                      <small>6칸·AP {MAGIC_CAST_AP_COST}</small>
                    </button>
                    <button
                      id="btn-cmd-facing"
                      className={`cmd-btn ${showFacingBar ? 'active' : ''}`}
                      disabled={
                        !isPlayerControllable ||
                        selectedUnit.ap < FACING_CHANGE_AP_COST
                      }
                      onClick={() => {
                        setShowFormationBar(false);
                        setShowFacingBar((v) => !v);
                      }}
                    >
                      <span>방향전환</span>
                      <small>AP 1</small>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      id="btn-cmd-fire"
                      className={`cmd-btn ${state.battleSubMode === 'attack_fire' ? 'active' : ''}`}
                      disabled={
                        !isPlayerControllable ||
                        selectedUnit.ap < fireAp ||
                        selectedUnit.ammo < 1
                      }
                      onClick={() => {
                        setShowFormationBar(false);
                        setShowFacingBar(false);
                        onSetSubMode('attack_fire');
                      }}
                    >
                      <span>사격</span>
                      <small>AP {fireAp}·탄1</small>
                    </button>
                    <button
                      id="btn-cmd-volley"
                      className={`cmd-btn ${state.battleSubMode === 'attack_volley' ? 'active' : ''}`}
                      disabled={
                        !isPlayerControllable ||
                        selectedUnit.ap < volleyAp ||
                        selectedUnit.ammo < 25
                      }
                      onClick={() => {
                        setShowFormationBar(false);
                        setShowFacingBar(false);
                        onSetSubMode('attack_volley');
                      }}
                    >
                      <span>일제사격</span>
                      <small>AP {volleyAp}·탄25</small>
                    </button>
                    <button
                      id="btn-cmd-melee"
                      className={`cmd-btn ${state.battleSubMode === 'attack_melee' ? 'active' : ''}`}
                      disabled={!isPlayerControllable || selectedUnit.ap < 5}
                      onClick={() => {
                        setShowFormationBar(false);
                        setShowFacingBar(false);
                        onSetSubMode('attack_melee');
                      }}
                    >
                      <span>백병전</span>
                      <small>AP 5</small>
                    </button>
                  </>
                )}

                {selectedUnit.unitClass === 'dragoon' ? (
                  <button
                    id="btn-cmd-grenade"
                    className={`cmd-btn ${state.battleSubMode === 'attack_grenade' ? 'active' : ''}`}
                    disabled={
                      !isPlayerControllable ||
                      selectedUnit.grenades <= 0 ||
                      selectedUnit.ap < 6
                    }
                    onClick={() => {
                      setShowFormationBar(false);
                      setShowFacingBar(false);
                      onSetSubMode('attack_grenade');
                    }}
                  >
                    <span>척탄돌격</span>
                    <small>잔여 {selectedUnit.grenades}·AP 6</small>
                  </button>
                ) : (
                  <button
                    id="btn-cmd-formation"
                    className={`cmd-btn ${showFormationBar ? 'active' : ''}`}
                    disabled={!isPlayerControllable || selectedUnit.ap < 2}
                    onClick={() => {
                      setShowFacingBar(false);
                      setShowFormationBar((v) => !v);
                    }}
                  >
                    <span>진형변경</span>
                    <small>{FORMATION_MODIFIERS[selectedUnit.formation].shortName}·AP2</small>
                  </button>
                )}

                {selectedUnit.unitClass === 'dragoon' && (
                  <button
                    id="btn-cmd-formation"
                    className={`cmd-btn ${showFormationBar ? 'active' : ''}`}
                    disabled={!isPlayerControllable || selectedUnit.ap < 2}
                    onClick={() => {
                      setShowFacingBar(false);
                      setShowFormationBar((v) => !v);
                    }}
                  >
                    <span>진형변경</span>
                    <small>{FORMATION_MODIFIERS[selectedUnit.formation].shortName}·AP2</small>
                  </button>
                )}

                {selectedUnit.unitClass !== 'mage' && (
                  <button
                    id="btn-cmd-facing"
                    className={`cmd-btn ${showFacingBar ? 'active' : ''}`}
                    disabled={
                      !isPlayerControllable ||
                      selectedUnit.ap < FACING_CHANGE_AP_COST
                    }
                    onClick={() => {
                      setShowFormationBar(false);
                      setShowFacingBar((v) => !v);
                    }}
                  >
                    <span>방향전환</span>
                    <small>AP 1</small>
                  </button>
                )}

                <button
                  id="btn-end-turn"
                  className="cmd-btn turn-end"
                  style={{
                    gridColumn:
                      selectedUnit.unitClass === 'dragoon' ? 'span 1' : 'span 2',
                  }}
                  disabled={state.phase !== 'player'}
                  onClick={onEndPlayerTurn}
                >
                  <span>턴 종료</span>
                  <small>적 페이즈 진행</small>
                </button>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              전장의 부대를 탭하여 지휘하거나 부대 정보를 확인하세요.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
