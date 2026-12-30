import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPortraitUrl } from '../data/characters';
import {
  getActionRangeTiles,
  getAllEnemyThreatTiles,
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
  getTerrainMoveCost,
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
  FieldPopup,
  Formation,
  GameState,
  GridCoord,
  MoveAnimationState,
  StageDefinition,
} from '../engine/types';
import {
  type CameraState,
  centerCameraOnTile,
  pickBattlefieldTile,
  renderIsometricBattlefield,
} from '../renderer/isometricMap';

interface BattlefieldViewProps {
  state: GameState;
  stage: StageDefinition;
  moveAnim: MoveAnimationState | null;
  fieldPopups: FieldPopup[];
  onSelectUnit: (unitId: string | null, autoMove?: boolean) => void;
  onSetSubMode: (mode: BattleSubMode) => void;
  onSetPendingTarget: (coord: GridCoord | null) => void;
  onMoveUnit: (unitId: string, dest: GridCoord) => void;
  onUndoMove: () => void;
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
  onOpenRoster: () => void;
  onOpenCodex: () => void;
  onOpenManual: () => void;
  onOpenSaveManager: () => void;
  onToggleSound: () => void;
  onCycleVolume: () => void;
  onToggleAura: () => void;
  onToggleThreat: () => void;
  onToggleSkipCutscene: () => void;
  onToggleGraphicsQuality: () => void;
  onToggleCameraPitch: () => void;
  onOpenCampaignMap: () => void;
  onBackToTitle: () => void;
  cameraFocusTarget: GridCoord | null;
  shortcutsDisabled?: boolean;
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
  moveAnim,
  fieldPopups,
  onSelectUnit,
  onSetSubMode,
  onSetPendingTarget,
  onMoveUnit,
  onUndoMove,
  onAttackUnit,
  onChangeFormation,
  onChangeFacing,
  onChargeMagic,
  onEndPlayerTurn,
  onOpenUnitInfo,
  onOpenMinimap,
  onOpenRoster,
  onOpenCodex,
  onOpenManual,
  onOpenSaveManager,
  onToggleSound,
  onCycleVolume,
  onToggleAura,
  onToggleThreat,
  onToggleSkipCutscene,
  onToggleGraphicsQuality,
  onToggleCameraPitch,
  onOpenCampaignMap,
  onBackToTitle,
  cameraFocusTarget,
  shortcutsDisabled = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showFormationBar, setShowFormationBar] = useState(false);
  const [showFacingBar, setShowFacingBar] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [selectedTile, setSelectedTile] = useState<GridCoord | null>(null);
  const [confirmEndTurn, setConfirmEndTurn] = useState(false);

  const cameraPitch = state.settings.cameraPitch ?? 'quarter';
  const graphicsQuality = state.settings.graphicsQuality ?? 'hd';

  const selectedUnit = useMemo(
    () =>
      state.units.find((u) => u.id === state.selectedUnitId && u.troops > 0) ??
      null,
    [state.units, state.selectedUnitId]
  );

  // 초기 카메라 및 부드러운 보간 목표 (zoom + offset 보간 지원)
  const cameraRef = useRef<CameraState>(
    centerCameraOnTile(
      selectedUnit?.x ?? Math.floor(state.width / 2),
      selectedUnit?.y ?? Math.floor(state.height / 2),
      0.95,
      cameraPitch
    )
  );
  const cameraGoalRef = useRef<{
    offsetX: number;
    offsetY: number;
    zoom?: number;
  } | null>(null);
  const [, forceCameraTick] = useState(0);

  // 현재 맵 크기와 뷰포트 크기에 맞춰 전장 전체 디오라마가 100% 프레임 안에 들어오는 광역 배율 계산
  const computeOverviewZoom = useCallback(
    (pitch: 'quarter' | 'birdseye') => {
      const tileW = 108;
      const tileH = pitch === 'birdseye' ? 68 : 54;
      const span = state.width + state.height;
      const mapSpanW = span * (tileW / 2) + 84;
      const mapSpanH = span * (tileH / 2) + 170;
      const viewW = canvasRef.current?.clientWidth || window.innerWidth;
      const viewH = canvasRef.current?.clientHeight || window.innerHeight * 0.72;
      const fitZoom = Math.min(
        (viewW - 32) / mapSpanW,
        (viewH - 48) / mapSpanH
      );
      return Math.max(0.42, Math.min(0.72, Number(fitZoom.toFixed(3))));
    },
    [state.width, state.height]
  );

  // 조감 각도(쿼터뷰 ↔ 고각 조감) 변경 시 광역 뷰는 전장 정중앙을, 그 외는 선택 부대를 자연스럽게 유지
  useEffect(() => {
    const curZoom = cameraGoalRef.current?.zoom ?? cameraRef.current.zoom;
    const isOverview = curZoom <= 0.74;
    const nextZoom = isOverview ? computeOverviewZoom(cameraPitch) : curZoom;
    cameraRef.current = { ...cameraRef.current, pitch: cameraPitch };
    const anchor = isOverview
      ? { x: (state.width - 1) / 2, y: (state.height - 1) / 2 }
      : selectedUnit ?? {
          x: (state.width - 1) / 2,
          y: (state.height - 1) / 2,
        };
    const nextCam = centerCameraOnTile(
      anchor.x,
      anchor.y,
      nextZoom,
      cameraPitch
    );
    cameraGoalRef.current = {
      offsetX: nextCam.offsetX,
      offsetY: nextCam.offsetY,
      zoom: nextZoom,
    };
    forceCameraTick((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraPitch]);

  // 미니맵/편제표/적 AI 추적 시 부드러운 카메라 보간 목표 설정
  useEffect(() => {
    if (cameraFocusTarget) {
      const targetCam = centerCameraOnTile(
        cameraFocusTarget.x,
        cameraFocusTarget.y,
        cameraRef.current.zoom,
        cameraPitch
      );
      cameraGoalRef.current = {
        offsetX: targetCam.offsetX,
        offsetY: targetCam.offsetY,
      };
    }
  }, [cameraFocusTarget, cameraPitch]);

  // 스테이지 변경 시 첫 아군 중심으로 즉시 배치
  useEffect(() => {
    const first = state.units.find((u) => u.troops > 0 && u.faction === 'quauda');
    if (first) {
      const initialZoom = window.innerWidth < 500 ? 0.86 : 1.02;
      cameraRef.current = centerCameraOnTile(
        first.x,
        first.y,
        initialZoom,
        cameraPitch
      );
      cameraGoalRef.current = null;
      setSelectedTile(null);
      setShowMenu(false);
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

  // 마도병 6칸 마름모 사거리 미리보기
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

  // 적군 전체 위협 범위 (충전 완료 적 마도병은 상시 경고, 토글 시 미충전 마도·요격까지 전체 표시)
  const enemyThreats = useMemo(
    () => getAllEnemyThreatTiles(state.units, state.width, state.height),
    [state.units, state.width, state.height]
  );

  const threatChargedMagic = enemyThreats.chargedMagic;
  const threatPendingMagic = state.settings.showThreatOverlay
    ? enemyThreats.pendingMagic
    : [];
  const threatOverwatch = state.settings.showThreatOverlay
    ? enemyThreats.overwatch
    : [];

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
        state.grid,
        state.settings.difficulty
      ),
    };
  }, [
    state.pendingTarget,
    selectedUnit,
    activeAttackType,
    state.units,
    state.grid,
    state.settings.difficulty,
  ]);

  // 60fps Canvas 렌더 루프 + 부드러운 카메라 위치/줌 보간
  useEffect(() => {
    let rafId = 0;

    const render = (timeMs: number) => {
      // 카메라 자동 추적 및 프리셋 줌 보간
      if (cameraGoalRef.current) {
        const cur = cameraRef.current;
        const dx = cameraGoalRef.current.offsetX - cur.offsetX;
        const dy = cameraGoalRef.current.offsetY - cur.offsetY;
        const targetZoom = cameraGoalRef.current.zoom ?? cur.zoom;
        const dz = targetZoom - cur.zoom;
        if (Math.hypot(dx, dy) < 1.2 && Math.abs(dz) < 0.008) {
          cameraRef.current = {
            ...cur,
            offsetX: cameraGoalRef.current.offsetX,
            offsetY: cameraGoalRef.current.offsetY,
            zoom: targetZoom,
          };
          cameraGoalRef.current = null;
        } else {
          cameraRef.current = {
            ...cur,
            offsetX: cur.offsetX + dx * 0.2,
            offsetY: cur.offsetY + dy * 0.2,
            zoom: cur.zoom + dz * 0.2,
          };
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const maxDpr = graphicsQuality === 'hd' ? 3 : 1.5;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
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
            camera: { ...cameraRef.current, pitch: cameraPitch },
            grid: state.grid,
            units: state.units,
            weather: state.weather,
            selectedUnitId: state.selectedUnitId,
            selectedTile,
            reachableTiles,
            attackableTiles,
            magicRangeTiles,
            commandAuraTiles,
            threatChargedMagic,
            threatPendingMagic,
            threatOverwatch,
            pendingTarget: state.pendingTarget,
            pendingPath: pendingMoveNode ? pendingMoveNode.path : [],
            moveAnim,
            fieldPopups,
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
    selectedTile,
    reachableTiles,
    attackableTiles,
    magicRangeTiles,
    commandAuraTiles,
    threatChargedMagic,
    threatPendingMagic,
    threatOverwatch,
    pendingMoveNode,
    moveAnim,
    fieldPopups,
    stage.victory.targetCastle,
    stage.defeat.protectCastle,
    graphicsQuality,
    cameraPitch,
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
      setShowMenu(false);
      setConfirmEndTurn(false);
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
        if (tappedUnit) {
          setSelectedTile(null);
          onSelectUnit(tappedUnit.id, false);
        } else {
          setSelectedTile(coord);
        }
        return;
      }

      // 1) 공격 모드에서 적을 탭한 경우 (2단계 확정 탭)
      if (selectedUnit && activeAttackType && selectedUnit.faction === 'quauda') {
        if (tappedUnit && tappedUnit.faction !== 'quauda') {
          setSelectedTile(null);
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
          setSelectedTile(null);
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
        setSelectedTile(null);
        onSelectUnit(tappedUnit.id, tappedUnit.faction === 'quauda');
      } else {
        onSetPendingTarget(null);
        setSelectedTile(coord);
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
      cameraGoalRef.current = null;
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
        cameraGoalRef.current = null;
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
          0.42,
          Math.min(
            2.4,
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
      const coord = pickBattlefieldTile({
        sx: e.clientX - rect.left,
        sy: e.clientY - rect.top,
        canvasWidth: rect.width,
        canvasHeight: rect.height,
        camera: { ...cameraRef.current, pitch: cameraPitch },
        grid: state.grid,
        units: state.units,
        mode: state.phase === 'player' ? state.battleSubMode : 'idle',
        reachableKeys: new Set(reachableTiles.keys()),
        attackableTiles,
      });
      handleTileTap(coord);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    cameraGoalRef.current = null;
    cameraRef.current = {
      ...cameraRef.current,
      zoom: Math.max(0.42, Math.min(2.4, cameraRef.current.zoom + delta)),
    };
    forceCameraTick((n) => n + 1);
  };

  const adjustZoom = (delta: number) => {
    cameraGoalRef.current = null;
    cameraRef.current = {
      ...cameraRef.current,
      zoom: Math.max(0.42, Math.min(2.4, cameraRef.current.zoom + delta)),
    };
    forceCameraTick((n) => n + 1);
  };

  const applyCameraPreset = useCallback(
    (preset: 'overview' | 'standard' | 'closeup') => {
      const isNarrow = window.innerWidth < 520;
      const zoom =
        preset === 'overview'
          ? computeOverviewZoom(cameraPitch)
          : preset === 'closeup'
            ? isNarrow
              ? 1.48
              : 1.65
            : isNarrow
              ? 0.88
              : 1.04;
      const targetTile =
        preset === 'overview'
          ? { x: (state.width - 1) / 2, y: (state.height - 1) / 2 }
          : selectedUnit ?? {
              x: (state.width - 1) / 2,
              y: (state.height - 1) / 2,
            };
      const nextCam = centerCameraOnTile(
        targetTile.x,
        targetTile.y,
        zoom,
        cameraPitch
      );
      cameraGoalRef.current = {
        offsetX: nextCam.offsetX,
        offsetY: nextCam.offsetY,
        zoom,
      };
      forceCameraTick((n) => n + 1);
    },
    [cameraPitch, computeOverviewZoom, selectedUnit, state.height, state.width]
  );

  const focusNextPlayerUnit = useCallback(() => {
    const players = state.units.filter(
      (u) => u.troops > 0 && u.faction === 'quauda'
    );
    if (players.length === 0) return;
    const curIdx = players.findIndex((u) => u.id === selectedUnit?.id);
    const next = players[(curIdx + 1) % players.length];
    setSelectedTile(null);
    setConfirmEndTurn(false);
    onSelectUnit(next.id, true);
    const targetCam = centerCameraOnTile(
      next.x,
      next.y,
      cameraRef.current.zoom,
      cameraPitch
    );
    cameraGoalRef.current = {
      offsetX: targetCam.offsetX,
      offsetY: targetCam.offsetY,
    };
  }, [cameraPitch, onSelectUnit, selectedUnit?.id, state.units]);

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

  const inspectedTileInfo = useMemo(() => {
    if (!selectedTile) return null;
    const tType = state.grid[selectedTile.y]?.[selectedTile.x];
    if (!tType) return null;
    const spec = TERRAIN_SPECS[tType];
    const moveCost = selectedUnit
      ? getTerrainMoveCost(tType, selectedUnit.unitClass, selectedUnit.faction)
      : spec.moveCost.infantry;
    return {
      coord: selectedTile,
      spec,
      moveCost,
    };
  }, [selectedTile, state.grid, selectedUnit]);

  const isSelectedRouted = Boolean(selectedUnit && selectedUnit.morale <= 0);

  const { unactedPlayerUnitsCount, overwatchPlayerUnitsCount } = useMemo(() => {
    let unacted = 0;
    let overwatch = 0;
    for (const u of state.units) {
      if (u.troops <= 0 || u.faction !== 'quauda' || u.morale <= 0) continue;
      if (u.ap === u.maxAp && !u.magicCharged) {
        unacted += 1;
      } else if (
        u.unitClass !== 'mage' &&
        u.ap < u.maxAp &&
        u.ap >= getFireApCost(u.unitClass, u.faction) &&
        u.ammo >= 1
      ) {
        overwatch += 1;
      }
    }
    return {
      unactedPlayerUnitsCount: unacted,
      overwatchPlayerUnitsCount: overwatch,
    };
  }, [state.units]);

  // 페이즈·턴·스테이지 전환 시 턴 종료 확인 팝오버 자동 초기화
  useEffect(() => {
    setConfirmEndTurn(false);
  }, [state.phase, state.turn, stage.id, state.pendingTarget]);

  const handleRequestEndTurn = useCallback(() => {
    if (state.phase !== 'player') return;
    setShowMenu(false);
    setShowFormationBar(false);
    setShowFacingBar(false);
    onSetPendingTarget(null);
    setSelectedTile(null);
    if (unactedPlayerUnitsCount > 0) {
      setConfirmEndTurn(true);
    } else {
      setConfirmEndTurn(false);
      onEndPlayerTurn();
    }
  }, [state.phase, unactedPlayerUnitsCount, onSetPendingTarget, onEndPlayerTurn]);

  const volumeLabel =
    state.settings.bgmVolume < 0.35
      ? '소 (22%)'
      : state.settings.bgmVolume < 0.65
        ? '중 (50%)'
        : '대 (80%)';

  const canUndoMove =
    state.phase === 'player' &&
    state.lastMoveUndo !== null &&
    !pendingMoveNode &&
    !pendingCombatPreview;

  // 데스크톱 전술 키보드 단축키 (Tab/N, 1/2/3, P, M, R, Z, Esc)
  useEffect(() => {
    if (shortcutsDisabled || state.screen !== 'battle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Tab' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        focusNextPlayerUnit();
      } else if (e.key === '1') {
        applyCameraPreset('overview');
      } else if (e.key === '2') {
        applyCameraPreset('standard');
      } else if (e.key === '3') {
        applyCameraPreset('closeup');
      } else if (e.key === 'p' || e.key === 'P') {
        onToggleCameraPitch();
      } else if (e.key === 'm' || e.key === 'M') {
        setShowMenu(false);
        setConfirmEndTurn(false);
        onOpenMinimap();
      } else if (e.key === 'r' || e.key === 'R') {
        setShowMenu(false);
        setConfirmEndTurn(false);
        onOpenRoster();
      } else if ((e.key === 'z' || e.key === 'Z') && canUndoMove) {
        onUndoMove();
      } else if (e.key === 'Escape') {
        if (
          confirmEndTurn ||
          showMenu ||
          showFormationBar ||
          showFacingBar ||
          state.pendingTarget ||
          selectedTile ||
          state.battleSubMode !== 'idle'
        ) {
          setConfirmEndTurn(false);
          setShowMenu(false);
          setShowFormationBar(false);
          setShowFacingBar(false);
          onSetPendingTarget(null);
          setSelectedTile(null);
          if (state.battleSubMode !== 'idle') {
            onSetSubMode('idle');
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsDisabled,
    state.screen,
    state.pendingTarget,
    state.battleSubMode,
    canUndoMove,
    confirmEndTurn,
    showMenu,
    showFormationBar,
    showFacingBar,
    selectedTile,
    focusNextPlayerUnit,
    applyCameraPreset,
    onToggleCameraPitch,
    onOpenMinimap,
    onOpenRoster,
    onUndoMove,
    onSetPendingTarget,
    onSetSubMode,
  ]);

  return (
    <div className="battle-shell">
      {/* 상단 HUD 바 (375px iPhone SE 절대 잘림 방지 설계) */}
      <header className="battle-topbar">
        <div className="topbar-left">
          <div className="topbar-stage">
            {stage.chapterLabel} · {stage.title}
          </div>
          <div className="topbar-meta tabular">
            <span className={`phase-chip ${state.phase}`}>
              {state.phase === 'player' ? '쿼다' : '적군'}
            </span>
            <span>
              T{state.turn}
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
            title="전체 전략 미니맵"
          >
            지도
          </button>
          <button
            id="btn-roster"
            className="icon-btn"
            onClick={onOpenRoster}
            title="아군/적군 전체 대대 편제표"
          >
            부대
          </button>
          <button
            id="btn-threat-toggle"
            className={`icon-btn ${state.settings.showThreatOverlay ? 'threat-active' : ''}`}
            onClick={onToggleThreat}
            title="적군 마도·요격 위협 범위 표시"
          >
            위협
          </button>
          <button
            id="btn-battle-menu"
            className={`icon-btn ${showMenu ? 'active' : ''}`}
            onClick={() => setShowMenu((v) => !v)}
            title="작전 메뉴"
            aria-expanded={showMenu}
          >
            ☰
          </button>
        </div>

        {/* 컴팩트 드롭다운 메뉴 */}
        {showMenu && (
          <div className="topbar-dropdown adf-panel" role="menu">
            <button
              id="btn-graphics-quality"
              className={`dropdown-item ${graphicsQuality === 'hd' ? 'active' : ''}`}
              onClick={onToggleGraphicsQuality}
            >
              <span>그래픽 화질 모드</span>
              <b>{graphicsQuality === 'hd' ? '고화질 HD' : '표준 절전'}</b>
            </button>
            <button
              id="btn-aura-toggle"
              className={`dropdown-item ${state.settings.showCommandAura ? 'active' : ''}`}
              onClick={onToggleAura}
            >
              <span>사단 지휘권 표시</span>
              <b>{state.settings.showCommandAura ? 'ON' : 'OFF'}</b>
            </button>
            <button
              id="btn-skip-cutscene-toggle"
              className={`dropdown-item ${state.settings.skipCutscene ? 'active' : ''}`}
              onClick={onToggleSkipCutscene}
            >
              <span>전투 컷씬 건너뛰기</span>
              <b>{state.settings.skipCutscene ? 'ON' : 'OFF'}</b>
            </button>
            <button
              id="btn-battle-sound"
              className={`dropdown-item ${state.settings.soundEnabled ? 'active' : ''}`}
              onClick={onToggleSound}
            >
              <span>군악·효과음 사운드</span>
              <b>{state.settings.soundEnabled ? 'ON' : 'OFF'}</b>
            </button>
            <button
              id="btn-battle-volume"
              className="dropdown-item"
              onClick={onCycleVolume}
            >
              <span>음향 볼륨 조절</span>
              <b>{volumeLabel}</b>
            </button>
            <div className="dropdown-divider" />
            <button
              id="btn-open-saves"
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onOpenSaveManager();
              }}
            >
              <span>💾 작전 기록 관리 (3슬롯)</span>
            </button>
            <button
              id="btn-battle-codex"
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onOpenCodex();
              }}
            >
              <span>📚 인물·군사 도감</span>
            </button>
            <button
              id="btn-battle-manual"
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onOpenManual();
              }}
            >
              <span>📖 전술 교범 보기</span>
            </button>
            <button
              id="btn-battle-worldmap"
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onOpenCampaignMap();
              }}
            >
              <span>🗺 캠페인 전략 지도</span>
            </button>
            <button
              id="btn-battle-title"
              className="dropdown-item danger"
              onClick={() => {
                setShowMenu(false);
                onBackToTitle();
              }}
            >
              <span>⌂ 타이틀 화면으로</span>
            </button>
          </div>
        )}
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

          {/* 좌상단 목표 요약 + 위협 경고 배지 */}
          <div className="map-top-pills">
            <div className="map-objective-pill">
              <strong>승리:</strong> {stage.victory.description}
            </div>
            {(threatChargedMagic.length > 0 || state.settings.showThreatOverlay) && (
              <div className="map-threat-pill">
                {threatChargedMagic.length > 0 ? (
                  <span style={{ color: '#ffb8ff' }}>
                    ⚠ 적 마도병 충전 완료! 보라 마름모 주의
                  </span>
                ) : (
                  <span style={{ color: '#ffd08f' }}>
                    위협 표시: 보라=마법 · 주황=요격 사격
                  </span>
                )}
              </div>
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
              title="다음 아군 부대 (Tab / N)"
            >
              ▶
            </button>
            <button
              className={`zoom-btn ${showLog ? 'active' : ''}`}
              style={{ fontSize: '0.7rem' }}
              onClick={() => setShowLog((v) => !v)}
              aria-label="전투 로그"
              title="전투 로그"
            >
              로그
            </button>
          </div>

          {/* 좌하단 3단 조감 카메라 프리셋 & 시야각 전환 바 */}
          {!pendingMoveNode && !pendingCombatPreview && !inspectedTileInfo && !confirmEndTurn && (() => {
            const effectiveZoom =
              cameraGoalRef.current?.zoom ?? cameraRef.current.zoom;
            return (
              <div
                className="map-camera-presets"
                role="group"
                aria-label="전장 조감 시점"
              >
                <button
                  id="btn-cam-overview"
                  className={`cam-preset-btn ${effectiveZoom <= 0.74 ? 'active' : ''}`}
                  onClick={() => applyCameraPreset('overview')}
                  title="전장 전체를 내려다보는 광역 조감 (1)"
                >
                  광역
                </button>
                <button
                  id="btn-cam-standard"
                  className={`cam-preset-btn ${effectiveZoom > 0.74 && effectiveZoom < 1.35 ? 'active' : ''}`}
                  onClick={() => applyCameraPreset('standard')}
                  title="원작 표준 전술 시점 (2)"
                >
                  표준
                </button>
                <button
                  id="btn-cam-closeup"
                  className={`cam-preset-btn ${effectiveZoom >= 1.35 ? 'active' : ''}`}
                  onClick={() => applyCameraPreset('closeup')}
                  title="3D 병사 대대 근접 확대 (3)"
                >
                  근접
                </button>
                <button
                  id="btn-cam-pitch"
                  className={`cam-preset-btn ${cameraPitch === 'birdseye' ? 'active' : ''}`}
                  onClick={onToggleCameraPitch}
                  title="쿼터뷰 ↔ 고각 조감 각도 전환 (P)"
                >
                  {cameraPitch === 'birdseye' ? '고각조감' : '쿼터뷰'}
                </button>
              </div>
            );
          })()}

          {/* 직전 이동 취소(Undo) 플로팅 버튼 */}
          {canUndoMove && !confirmEndTurn && (
            <button
              id="btn-undo-move"
              className="undo-float-btn adf-panel"
              onClick={onUndoMove}
              title="직전 이동 취소 (Z)"
            >
              ↺ 이동 취소
            </button>
          )}

          {/* 턴 종료 오조작 방지 확인 팝오버 */}
          {confirmEndTurn && state.phase === 'player' && (
            <div
              className="pending-confirm-bar turn-confirm-bar adf-panel"
              role="alertdialog"
              aria-label="턴 종료 확인"
            >
              <div className="pending-info">
                <strong>턴 종료 확인:</strong> 아직 명령을 내리지 않은 아군 대대가{' '}
                <b className="tabular" style={{ color: '#ffd966' }}>
                  {unactedPlayerUnitsCount}개
                </b>{' '}
                남아 있습니다
                {overwatchPlayerUnitsCount > 0 && (
                  <span style={{ color: '#7be8df' }}>
                    {' '}
                    (요격 대기 {overwatchPlayerUnitsCount}개 별도)
                  </span>
                )}
                . 그대로 적군 페이즈로 넘기시겠습니까?
              </div>
              <div className="pending-actions">
                <button
                  id="btn-cancel-end-turn"
                  className="adf-btn"
                  style={{ minHeight: 38, padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => setConfirmEndTurn(false)}
                >
                  취소
                </button>
                <button
                  id="btn-confirm-end-turn"
                  className="adf-btn adf-btn-gold"
                  style={{ minHeight: 38, padding: '4px 12px', fontSize: '0.8rem' }}
                  onClick={() => {
                    setConfirmEndTurn(false);
                    onEndPlayerTurn();
                  }}
                >
                  그대로 턴 종료 ✓
                </button>
              </div>
            </div>
          )}

          {/* 빈 타일 지형 툴팁 칩 */}
          {inspectedTileInfo && !pendingMoveNode && !pendingCombatPreview && (
            <div className="terrain-info-chip adf-panel">
              <div className="terrain-chip-head">
                <strong>
                  {inspectedTileInfo.spec.name} ({inspectedTileInfo.coord.x},
                  {inspectedTileInfo.coord.y})
                </strong>
                <button
                  className="terrain-chip-close"
                  onClick={() => setSelectedTile(null)}
                  aria-label="지형 정보 닫기"
                >
                  ✕
                </button>
              </div>
              <div className="terrain-chip-stats tabular">
                <span>
                  이동:{' '}
                  <b>
                    {inspectedTileInfo.moveCost >= 999
                      ? '불가'
                      : `AP ${inspectedTileInfo.moveCost}`}
                  </b>
                </span>
                <span>
                  방어 백{inspectedTileInfo.spec.matrix.meleeDef.toFixed(2)}/사
                  {inspectedTileInfo.spec.matrix.fireDef.toFixed(2)}/마
                  {inspectedTileInfo.spec.matrix.magicDef.toFixed(2)}
                </span>
              </div>
            </div>
          )}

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
                  <>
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
                    {pendingCombatPreview.preview.modifiers.length > 0 && (
                      <div className="combat-mod-row">
                        {pendingCombatPreview.preview.modifiers.map((mod, idx) => (
                          <span
                            key={idx}
                            className={`combat-mod-chip ${mod.tone}`}
                          >
                            {mod.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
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
                    {isSelectedRouted && (
                      <span
                        className="aura-tag"
                        style={{
                          background: 'rgba(196, 46, 56, 0.34)',
                          border: '1px solid #ff7d85',
                          color: '#ffd6d9',
                        }}
                      >
                        ⚠ 사기 와해 (후퇴·수습 필요)
                      </span>
                    )}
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
                        탄약{' '}
                        <b
                          style={{
                            color: selectedUnit.ammo < 25 ? '#ff9c9c' : undefined,
                          }}
                        >
                          {selectedUnit.ammo}
                        </b>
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
                        isSelectedRouted ||
                        selectedUnit.magicCharged ||
                        selectedUnit.ap < MAGIC_CHARGE_AP_COST
                      }
                      onClick={() => {
                        setShowFormationBar(false);
                        setShowFacingBar(false);
                        onChargeMagic(selectedUnit.id);
                      }}
                    >
                      <span>{selectedUnit.magicCharged ? '충전됨' : '마력충전'}</span>
                      <small>AP {MAGIC_CHARGE_AP_COST}</small>
                    </button>
                    <button
                      id="btn-cmd-magic"
                      className={`cmd-btn ${state.battleSubMode === 'attack_magic' ? 'active' : ''}`}
                      disabled={
                        !isPlayerControllable ||
                        isSelectedRouted ||
                        !selectedUnit.magicCharged ||
                        selectedUnit.ap < MAGIC_CAST_AP_COST
                      }
                      onClick={() => {
                        setShowFormationBar(false);
                        setShowFacingBar(false);
                        onSetSubMode('attack_magic');
                      }}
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
                        isSelectedRouted ||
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
                        isSelectedRouted ||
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
                      <small
                        style={{
                          color: selectedUnit.ammo < 25 ? '#ff9c9c' : undefined,
                        }}
                      >
                        {selectedUnit.ammo < 25
                          ? `탄약부족(${selectedUnit.ammo})`
                          : `AP ${volleyAp}·탄25`}
                      </small>
                    </button>
                    <button
                      id="btn-cmd-melee"
                      className={`cmd-btn ${state.battleSubMode === 'attack_melee' ? 'active' : ''}`}
                      disabled={
                        !isPlayerControllable ||
                        isSelectedRouted ||
                        selectedUnit.ap < 5
                      }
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
                      isSelectedRouted ||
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
                  className={`cmd-btn turn-end ${
                    selectedUnit.unitClass === 'dragoon'
                      ? 'span-dragoon'
                      : selectedUnit.unitClass === 'mage'
                        ? 'span-mage'
                        : 'span-standard'
                  }`}
                  disabled={state.phase !== 'player'}
                  onClick={handleRequestEndTurn}
                >
                  <span>턴 종료</span>
                  <small>
                    {unactedPlayerUnitsCount > 0
                      ? `미행동 ${unactedPlayerUnitsCount}부대`
                      : overwatchPlayerUnitsCount > 0
                        ? `요격대기 ${overwatchPlayerUnitsCount}부대`
                        : '적 페이즈 진행'}
                  </small>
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
