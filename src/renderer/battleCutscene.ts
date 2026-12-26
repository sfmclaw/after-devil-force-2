import { FACTION_META } from '../engine/constants';
import type {
  CombatResult,
  Faction,
  Formation,
  TerrainType,
  UnitClass,
} from '../engine/types';
import {
  getBattleUnitSprite,
  getCutsceneBackdropImage,
} from './assetRegistry';

interface SoldierActor {
  baseX: number;
  baseY: number;
  seed: number;
  isStandardBearer: boolean;
  isCommander: boolean;
  rankTier: 'front' | 'mid' | 'rear';
}

/**
 * 원작 1998년 《애프터 데빌포스》 2.5D 대대 격돌 시네마틱 컷씬 렌더러 (v8 전면 리마스터)
 * - 지형별 입체 전장 디오라마 소품(성벽 흉벽·철교 거더·설원 바퀴자국·고대 유적 석주·병참 바리케이드) + 폭발 탄흔 크레이터
 * - 대대 지휘관 유닛(황금 지휘 오라·망토·지휘도 섬광) + 3국 전용 문장 군기수
 * - 실제 접전선까지 가속 돌격하는 백병 난전, 전열 무릎쏴·총구 화염원뿔·피탄 넉백, 수직 화염기둥 척탄 폭격, 천공 낙하 마도 심판 기둥
 */
export class BattleCutsceneRenderer {
  private result: CombatResult;
  private leftSoldiers: SoldierActor[];
  private rightSoldiers: SoldierActor[];

  constructor(result: CombatResult) {
    this.result = result;
    const leftCount = computeActorCount(
      result.attackerClass,
      result.attackerTroopsBefore
    );
    const rightCount = computeActorCount(
      result.defenderClass,
      result.defenderTroopsBefore
    );

    this.leftSoldiers = createFormationActors(
      leftCount,
      result.attackerFormation,
      'left'
    );
    this.rightSoldiers = createFormationActors(
      rightCount,
      result.defenderFormation,
      'right'
    );
  }

  public render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    progress: number
  ): void {
    const r = this.result;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1) 시네마틱 카메라 워크 (개시 포커스 → 격돌/탄착 팬 & 줌 펀치 → 전장 조망)
    let camZoom = 1.03;
    let camPanX = 0;
    if (progress < 0.32) {
      const t = progress / 0.32;
      camZoom = 1.05 + 0.035 * Math.sin(t * Math.PI);
      camPanX = w * 0.038 * (1 - t);
    } else if (progress < 0.76) {
      const t = (progress - 0.32) / 0.44;
      const punch = Math.sin(t * Math.PI);
      const maxZoom =
        r.actionType === 'magic'
          ? 0.11
          : r.actionType === 'grenade'
            ? 0.1
            : r.actionType === 'melee'
              ? 0.085
              : 0.065;
      camZoom = 1.04 + maxZoom * punch;
      camPanX =
        r.actionType === 'melee'
          ? -w * 0.018 * punch
          : -w * 0.045 * punch;
    } else {
      const t = (progress - 0.76) / 0.24;
      camZoom = 1.04 - 0.04 * t;
      camPanX = 0;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (progress > 0.34 && progress < 0.78) {
      const intensity =
        r.actionType === 'magic'
          ? 9.2
          : r.actionType === 'grenade'
            ? 8.0
            : r.actionType === 'melee'
              ? 5.2
              : r.actionType === 'volley'
                ? 4.6
                : 3.1;
      const decay = 1 - Math.abs((progress - 0.54) / 0.26) * 0.45;
      shakeX = Math.sin(progress * 210) * intensity * Math.max(0.3, decay);
      shakeY = Math.cos(progress * 245) * intensity * 0.62 * Math.max(0.3, decay);
    }

    ctx.save();
    ctx.translate(w / 2 + camPanX + shakeX, h / 2 + shakeY);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-w / 2, -h / 2);

    // 2) 고화질 OVA 회화 배경 + 지형 디오라마 오브젝트 + 폭발 탄흔 크레이터
    drawPaintedCutsceneBackdrop(ctx, w, h, r.terrain, r.weather, progress);
    drawTerrainDioramaProps(ctx, w, h, r.terrain, r.weather, progress);
    drawImpactCraters(ctx, w, h, r.actionType, r.attackerFaction, progress);

    // 3) 피해 및 사상자 진행률
    const hitStart = r.actionType === 'melee' ? 0.36 : r.actionType === 'magic' ? 0.32 : 0.38;
    const hitT = clamp01((progress - hitStart) / 0.38);
    const defKillRatio =
      r.defenderTroopsBefore > 0
        ? (r.defenderTroopsBefore - r.defenderTroopsAfter) /
          r.defenderTroopsBefore
        : 0;
    const atkKillRatio =
      r.attackerTroopsBefore > 0
        ? (r.attackerTroopsBefore - r.attackerTroopsAfter) /
          r.attackerTroopsBefore
        : 0;

    const rightDeadCount = Math.round(
      this.rightSoldiers.length * defKillRatio * hitT
    );
    const leftDeadCount = Math.round(
      this.leftSoldiers.length *
        atkKillRatio *
        clamp01((progress - 0.54) / 0.32)
    );

    // 실제 접전선(0.62~0.66w)까지 도달하는 백병/척탄 기동 곡선
    const meleeAdvance = computeMeleeAdvance(r.actionType, progress);
    const defenderMeet =
      r.actionType === 'melee' && r.counterOccurred
        ? computeDefenderCounterSurge(progress)
        : 0;

    // 사격 반동 킥백 & 방어군 피탄 경직(넉백)
    const recoilKick =
      (r.actionType === 'fire' || r.actionType === 'volley') &&
      ((progress > 0.14 && progress < 0.23) ||
        (progress > 0.31 && progress < 0.4) ||
        (r.actionType === 'volley' && progress > 0.48 && progress < 0.56))
        ? -0.014
        : 0;

    const defenderHitKnockback = computeDefenderKnockback(r.actionType, progress);

    const atkFaction = FACTION_META[r.attackerFaction];
    const defFaction = FACTION_META[r.defenderFaction];

    // 4) 돌격 말발굽·군화 먼지/눈보라 구름
    if (meleeAdvance > 0.04) {
      ctx.save();
      for (let i = 0; i < 12; i++) {
        const dx = w * (0.18 + meleeAdvance * 0.92 - i * 0.024);
        const dy = h * (0.58 + (i % 4) * 0.078);
        const rad = 22 + meleeAdvance * 42;
        const g = ctx.createRadialGradient(dx, dy, 2, dx, dy, rad);
        g.addColorStop(
          0,
          r.terrain === 'snow' || r.weather === 'snow'
            ? 'rgba(235, 245, 255, 0.38)'
            : 'rgba(196, 176, 142, 0.35)'
        );
        g.addColorStop(1, 'rgba(196, 176, 142, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(dx, dy, rad * 1.32, rad * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5) 마법 시전진 & 적군 발밑 거대 표적 마법진
    if (r.actionType === 'magic' && progress < 0.86) {
      drawCastingCircle(ctx, w * 0.24, h * 0.73, progress, r.attackerFaction, false);
      if (progress > 0.14) {
        drawCastingCircle(ctx, w * 0.75, h * 0.74, progress, r.attackerFaction, true);
      }
    }

    // 6) 깊이순 3D 프리렌더링 병사 대대 + 지휘관 + 세력 문장 군기수 렌더링
    const atkSprite = getBattleUnitSprite(r.attackerFaction, r.attackerClass);
    const defSprite = getBattleUnitSprite(r.defenderFaction, r.defenderClass);

    const renderList: Array<{
      side: 'left' | 'right';
      actor: SoldierActor;
      dead: boolean;
      fallAmount: number;
      screenX: number;
      screenY: number;
      leanAngle: number;
      hitFlash: boolean;
    }> = [];

    this.leftSoldiers.forEach((actor, idx) => {
      const dead = idx < leftDeadCount && !actor.isCommander;
      const strideVar =
        r.actionType === 'melee' || r.actionType === 'grenade'
          ? ((actor.seed % 9) - 4) * 0.0038 * clamp01(meleeAdvance * 3)
          : 0;
      const clashLunge =
        r.actionType === 'melee' && progress >= 0.35 && progress <= 0.76 && !dead
          ? Math.sin(progress * 68 + actor.seed) * 0.011
          : 0;
      const deadFreezeAdvance = dead ? Math.min(meleeAdvance, 0.31) : meleeAdvance;
      const xRatio =
        actor.baseX + deadFreezeAdvance + strideVar + clashLunge + recoilKick;

      // 전열 사격 자세 (무릎쏴/조준 낮춤)
      const crouchY =
        !dead &&
        (r.actionType === 'fire' || r.actionType === 'volley') &&
        actor.rankTier === 'front' &&
        progress > 0.08 &&
        progress < 0.68
          ? 0.011
          : 0;

      const leanAngle =
        !dead && r.actionType === 'melee' && progress > 0.08 && progress < 0.74
          ? 0.11
          : !dead && r.actionType === 'grenade' && progress > 0.06 && progress < 0.48
            ? 0.08
            : 0;

      const counterHitFlash =
        r.counterOccurred &&
        !dead &&
        actor.rankTier === 'front' &&
        progress > 0.52 &&
        progress < 0.64 &&
        actor.seed % 2 === 0;

      renderList.push({
        side: 'left',
        actor,
        dead,
        fallAmount: dead ? clamp01((progress - 0.55 - (idx % 4) * 0.03) * 3.8) : 0,
        screenX: xRatio * w,
        screenY: (actor.baseY + crouchY) * h,
        leanAngle,
        hitFlash: counterHitFlash,
      });
    });

    this.rightSoldiers.forEach((actor, idx) => {
      const dead = idx < rightDeadCount && (!actor.isCommander || r.defenderDestroyed);
      const individualKnock =
        defenderHitKnockback * (0.7 + (actor.seed % 5) * 0.12);
      const meleeJostle =
        r.actionType === 'melee' && progress >= 0.36 && progress <= 0.76 && !dead
          ? Math.sin(progress * 64 + actor.seed * 1.3) * 0.009
          : 0;
      const xRatio =
        actor.baseX - defenderMeet + individualKnock + meleeJostle;

      const leanAngle =
        !dead && individualKnock > 0.004
          ? 0.1
          : !dead && defenderMeet > 0.02
            ? -0.08
            : 0;

      const hitFlash =
        !dead &&
        individualKnock > 0.007 &&
        (actor.rankTier === 'front' || r.actionType === 'magic' || r.actionType === 'grenade') &&
        (actor.seed + Math.floor(progress * 40)) % 3 === 0;

      renderList.push({
        side: 'right',
        actor,
        dead,
        fallAmount: dead ? clamp01((progress - hitStart - (idx % 5) * 0.028) * 3.6) : 0,
        screenX: xRatio * w,
        screenY: actor.baseY * h,
        leanAngle,
        hitFlash,
      });
    });

    renderList.sort((a, b) => a.screenY - b.screenY);

    const leftFrontShooters: Array<{ x: number; y: number; px: number }> = [];
    const rightFrontShooters: Array<{ x: number; y: number; px: number }> = [];

    for (const item of renderList) {
      const isLeft = item.side === 'left';
      const faction = isLeft ? r.attackerFaction : r.defenderFaction;
      const unitClass = isLeft ? r.attackerClass : r.defenderClass;
      const spriteImg = isLeft ? atkSprite : defSprite;
      const primary = isLeft ? atkFaction.primaryColor : defFaction.primaryColor;
      const accent = isLeft ? atkFaction.accentColor : defFaction.accentColor;

      const depthScale = 0.77 + (item.actor.baseY - 0.5) * 1.06;
      const isMounted = unitClass === 'cavalry' || unitClass === 'dragoon';
      const basePx = isMounted ? 88 : unitClass === 'mage' ? 76 : 70;
      const cmdScale = item.actor.isCommander ? 1.13 : 1.0;
      const drawPx = basePx * depthScale * cmdScale * (h / 405);

      if (!item.dead) {
        if (isLeft) {
          leftFrontShooters.push({ x: item.screenX, y: item.screenY, px: drawPx });
        } else {
          rightFrontShooters.push({ x: item.screenX, y: item.screenY, px: drawPx });
        }
      }

      draw3DSoldierActor(
        ctx,
        item.screenX,
        item.screenY,
        drawPx,
        isLeft ? 1 : -1,
        faction,
        spriteImg,
        isMounted,
        primary,
        accent,
        item.fallAmount,
        item.actor.isStandardBearer,
        item.actor.isCommander,
        item.leanAngle,
        item.hitFlash,
        progress,
        item.actor.seed
      );
    }

    // 7) 전투 행동별 고밀도 특수 이펙트
    if (r.actionType === 'fire' || r.actionType === 'volley') {
      drawGunfireEffects(
        ctx,
        w,
        h,
        progress,
        r.actionType === 'volley',
        leftFrontShooters,
        r.terrain
      );
    } else if (r.actionType === 'melee') {
      drawMeleeClashEffects(ctx, w, h, progress, r.counterOccurred);
    } else if (r.actionType === 'grenade') {
      drawGrenadeBarrage(ctx, w, h, progress, meleeAdvance);
    } else if (r.actionType === 'magic') {
      drawArcaneJudgmentPillars(ctx, w, h, progress, r.attackerFaction);
    }

    // 7.5) 방어군 실제 반격 이펙트
    if (r.counterOccurred && progress >= 0.48 && progress <= 0.85) {
      drawCounterEffects(
        ctx,
        w,
        h,
        progress,
        r.actionType === 'melee',
        rightFrontShooters
      );
    }

    // 7.6) 측면 기습 / 후방 강타 크리티컬 충격파 & 집중 속도선
    if (r.relativeFacing !== 'front' && progress >= 0.34 && progress <= 0.7) {
      drawFlankImpactBurst(ctx, w, h, progress, r.relativeFacing === 'rear');
    }

    // 7.7) 전경 시네마틱 프레임 요소 (다리 난간 포스트 / 전장 화염 불티)
    drawForegroundAtmosphere(ctx, w, h, r.terrain, r.actionType, progress);

    // 8) 기상 효과 (폭우·눈보라·안개)
    drawCutsceneWeather(ctx, w, h, r.weather, progress);

    ctx.restore();

    // 9) 실시간 플로팅 피해·사기 숫자 팝업 (카메라 흔들림 바깥 고정)
    if (progress > 0.43) {
      const pt = clamp01((progress - 0.43) / 0.57);
      const defTroopLoss = r.defenderTroopsBefore - r.defenderTroopsAfter;
      const defMoraleLoss = r.defenderMoraleBefore - r.defenderMoraleAfter;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = pt < 0.82 ? 1 : (1 - pt) / 0.18;

      const popY = h * 0.37 - pt * 26;
      ctx.font = '900 24px "Noto Sans KR", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(8, 12, 18, 0.96)';
      const mainText = r.defenderDestroyed
        ? `💥 괴멸! -${defTroopLoss}`
        : `병력 -${defTroopLoss}`;
      ctx.strokeText(mainText, w * 0.74, popY);
      ctx.fillStyle = r.defenderDestroyed ? '#ff5460' : '#ff9c9c';
      ctx.fillText(mainText, w * 0.74, popY);

      if (defMoraleLoss > 0) {
        const moraleBroken =
          r.defenderMoraleBefore > 0 && r.defenderMoraleAfter === 0;
        const moraleLabel = moraleBroken
          ? `사기 붕괴! -${defMoraleLoss}`
          : `사기 -${defMoraleLoss}`;
        ctx.font = '800 15.5px "Noto Sans KR", sans-serif';
        ctx.strokeText(moraleLabel, w * 0.74, popY + 23);
        ctx.fillStyle = moraleBroken ? '#ff8b6a' : '#ffe17a';
        ctx.fillText(moraleLabel, w * 0.74, popY + 23);
      }

      if (r.counterOccurred && progress > 0.58) {
        const atkLoss = r.attackerTroopsBefore - r.attackerTroopsAfter;
        if (atkLoss > 0) {
          ctx.font = '800 16.5px "Noto Sans KR", sans-serif';
          ctx.strokeText(`반격 -${atkLoss}`, w * 0.27, popY + 12);
          ctx.fillStyle = '#ffb480';
          ctx.fillText(`반격 -${atkLoss}`, w * 0.27, popY + 12);
        }
      }
      ctx.restore();
    }
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function computeMeleeAdvance(
  actionType: CombatResult['actionType'],
  progress: number
): number {
  if (actionType === 'melee') {
    if (progress < 0.06) return 0;
    if (progress < 0.36) {
      // 가속 돌격: 0.25w → 0.64w 실제 백병 접전선까지 돌진
      const t = (progress - 0.06) / 0.3;
      const eased = t * t * (2.3 - 1.3 * t);
      return eased * 0.39;
    }
    if (progress < 0.76) {
      // 접전선 근접 백병 난투 유지
      const t = (progress - 0.36) / 0.4;
      return 0.39 + Math.sin(t * Math.PI * 3) * 0.012;
    }
    // 교전 후 전열 재정비
    const t = (progress - 0.76) / 0.24;
    return 0.39 - t * 0.14;
  }

  if (actionType === 'grenade') {
    if (progress < 0.04) return 0;
    if (progress < 0.34) {
      const t = (progress - 0.04) / 0.3;
      return Math.sin(t * Math.PI * 0.5) * 0.23;
    }
    if (progress < 0.56) {
      return 0.23;
    }
    const t = clamp01((progress - 0.56) / 0.36);
    return 0.23 * (1 - t * 0.65);
  }

  return 0;
}

function computeDefenderCounterSurge(progress: number): number {
  if (progress < 0.16) return 0;
  if (progress < 0.38) {
    const t = (progress - 0.16) / 0.22;
    return t * 0.075;
  }
  if (progress < 0.76) {
    return 0.075 + Math.sin((progress - 0.38) * 32) * 0.008;
  }
  const t = (progress - 0.76) / 0.24;
  return 0.075 * (1 - t * 0.6);
}

function computeDefenderKnockback(
  actionType: CombatResult['actionType'],
  progress: number
): number {
  if (actionType === 'fire' || actionType === 'volley') {
    const pulses = actionType === 'volley' ? [0.22, 0.39, 0.55] : [0.26, 0.48];
    let kb = 0;
    for (const p of pulses) {
      const dt = progress - p;
      if (dt > 0 && dt < 0.14) {
        kb = Math.max(kb, Math.sin((dt / 0.14) * Math.PI) * 0.015);
      }
    }
    return kb;
  }
  if (actionType === 'grenade' && progress > 0.39 && progress < 0.78) {
    return Math.sin(((progress - 0.39) / 0.39) * Math.PI) * 0.024;
  }
  if (actionType === 'magic' && progress > 0.3 && progress < 0.8) {
    return Math.sin(((progress - 0.3) / 0.5) * Math.PI) * 0.022;
  }
  return 0;
}

function computeActorCount(unitClass: UnitClass, troops: number): number {
  if (unitClass === 'mage') {
    return Math.min(8, Math.max(4, Math.ceil(troops / 25)));
  }
  if (unitClass === 'cavalry' || unitClass === 'dragoon') {
    return Math.min(16, Math.max(8, Math.round(troops / 65)));
  }
  return Math.min(26, Math.max(12, Math.round(troops / 42)));
}

function createFormationActors(
  count: number,
  formation: Formation,
  side: 'left' | 'right'
): SoldierActor[] {
  const raw: Array<{ x: number; y: number; seed: number }> = [];
  const centerX = side === 'left' ? 0.24 : 0.76;
  const dir = side === 'left' ? 1 : -1;

  for (let i = 0; i < count; i++) {
    const seed = (i * 31 + 7) % 100;
    const jitterX = (((seed % 11) - 5) / 5) * 0.008;
    const jitterY = ((((seed * 3) % 11) - 5) / 5) * 0.006;
    let rx = 0;
    let ry = 0;

    if (formation === 'line') {
      const depthRows = count > 10 ? 3 : 2;
      const row = i % depthRows;
      const col = Math.floor(i / depthRows);
      const cols = Math.ceil(count / depthRows);
      ry = ((col + 0.5) / cols - 0.5) * 0.34;
      const isoSkew = -ry * 0.26 * dir;
      rx = (row - (depthRows - 1) / 2) * 0.056 * dir + isoSkew;
    } else if (formation === 'column') {
      const cols = Math.ceil(count / 3);
      const col = Math.floor(i / 3);
      const row = i % 3;
      rx = ((col + 0.5) / cols - 0.5) * 0.24 * dir;
      ry = (row - 1) * 0.095;
    } else if (formation === 'skirmish') {
      const angle = i * 2.39996;
      const rad = Math.sqrt((i + 1) / count);
      rx = Math.cos(angle) * rad * 0.16;
      ry = Math.sin(angle) * rad * 0.21;
    } else if (formation === 'wedge') {
      const tier = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
      const posInTier = i - (tier * (tier + 1)) / 2;
      rx = (0.11 - tier * 0.044) * dir;
      ry = (posInTier - tier * 0.5) * 0.072;
    } else {
      const cols = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / cols);
      const c = i % cols;
      const r = Math.floor(i / cols);
      ry = ((r + 0.5) / rows - 0.5) * 0.26;
      const isoSkew = -ry * 0.18 * dir;
      rx = ((c + 0.5) / cols - 0.5) * 0.19 * dir + isoSkew;
    }

    raw.push({
      x: centerX + rx + jitterX,
      y: 0.72 + ry + jitterY,
      seed,
    });
  }

  // 적군과 가장 가까운 전방(forwardScore 상위)을 판별해 지휘관과 전열 지정
  const sortedByForward = raw
    .map((a, idx) => ({
      idx,
      forward: side === 'left' ? a.x : -a.x,
      centerDist: Math.abs(a.y - 0.73),
    }))
    .sort((a, b) => b.forward - a.forward);

  const frontCutoff = Math.max(1, Math.ceil(count * 0.36));
  const rearCutoff = Math.max(frontCutoff + 1, Math.floor(count * 0.72));
  const frontSet = new Set(sortedByForward.slice(0, frontCutoff).map((s) => s.idx));
  const rearSet = new Set(sortedByForward.slice(rearCutoff).map((s) => s.idx));

  // 전방 중앙에 가장 가까운 병사를 대대 지휘관으로 지정
  const commanderCandidate = sortedByForward
    .slice(0, Math.min(5, count))
    .sort((a, b) => a.centerDist - b.centerDist)[0];
  const commanderIdx = commanderCandidate ? commanderCandidate.idx : 0;
  let flagIndex = Math.floor(count / 2);
  if (flagIndex === commanderIdx && count > 1) {
    flagIndex = (commanderIdx + 1) % count;
  }

  return raw.map((a, idx) => ({
    baseX: a.x,
    baseY: a.y,
    seed: a.seed,
    isStandardBearer: idx === flagIndex,
    isCommander: idx === commanderIdx,
    rankTier: frontSet.has(idx)
      ? 'front'
      : rearSet.has(idx)
        ? 'rear'
        : 'mid',
  }));
}

function drawPaintedCutsceneBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  terrain: CombatResult['terrain'],
  weather: CombatResult['weather'],
  progress: number
): void {
  const bgImg = getCutsceneBackdropImage(terrain, weather);

  if (bgImg) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const canRatio = w / h;
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (canRatio > imgRatio) {
      dh = w / imgRatio;
      dy = (h - dh) * 0.45;
    } else {
      dw = h * imgRatio;
      dx = (w - dw) * 0.5;
    }
    ctx.drawImage(bgImg, dx, dy, dw, dh);

    const groundTint = ctx.createLinearGradient(0, h * 0.44, 0, h);
    if (terrain === 'snow' || weather === 'snow') {
      groundTint.addColorStop(0, 'rgba(182, 204, 228, 0.05)');
      groundTint.addColorStop(0.32, 'rgba(130, 152, 178, 0.42)');
      groundTint.addColorStop(1, 'rgba(48, 64, 86, 0.82)');
    } else if (terrain === 'castle' || terrain === 'bridge') {
      groundTint.addColorStop(0, 'rgba(30, 38, 50, 0.08)');
      groundTint.addColorStop(0.32, 'rgba(42, 48, 58, 0.52)');
      groundTint.addColorStop(1, 'rgba(20, 24, 32, 0.86)');
    } else if (terrain === 'wasteland') {
      groundTint.addColorStop(0, 'rgba(38, 28, 48, 0.08)');
      groundTint.addColorStop(0.32, 'rgba(54, 44, 52, 0.54)');
      groundTint.addColorStop(1, 'rgba(22, 18, 26, 0.88)');
    } else {
      groundTint.addColorStop(0, 'rgba(36, 52, 30, 0.04)');
      groundTint.addColorStop(0.32, 'rgba(38, 54, 32, 0.46)');
      groundTint.addColorStop(1, 'rgba(18, 26, 16, 0.84)');
    }
    ctx.fillStyle = groundTint;
    ctx.fillRect(0, h * 0.44, w, h * 0.56);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5);
    sky.addColorStop(0, '#132136');
    sky.addColorStop(1, '#54708a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.5);
    const ground = ctx.createLinearGradient(0, h * 0.48, 0, h);
    ground.addColorStop(0, '#496640');
    ground.addColorStop(1, '#20301b');
    ctx.fillStyle = ground;
    ctx.fillRect(0, h * 0.48, w, h * 0.52);
  }

  if (weather === 'rain' && progress > 0.16 && progress < 0.22) {
    ctx.fillStyle = 'rgba(224, 240, 255, 0.28)';
    ctx.fillRect(0, 0, w, h * 0.52);
  }

  const vig = ctx.createLinearGradient(0, 0, 0, h);
  vig.addColorStop(0, 'rgba(6, 10, 18, 0.38)');
  vig.addColorStop(0.25, 'rgba(6, 10, 18, 0)');
  vig.addColorStop(0.85, 'rgba(6, 10, 18, 0.15)');
  vig.addColorStop(1, 'rgba(6, 10, 18, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** 지형별 원근 전장 디오라마 소품 및 지면 질감 렌더링 */
function drawTerrainDioramaProps(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  terrain: TerrainType,
  weather: CombatResult['weather'],
  progress: number
): void {
  ctx.save();

  if (terrain === 'bridge') {
    // 아스틸 철교 리벳 강판 상판 + 후경 철제 거더 난간
    ctx.fillStyle = 'rgba(26, 33, 44, 0.55)';
    ctx.fillRect(0, h * 0.51, w, h * 0.45);

    ctx.strokeStyle = 'rgba(130, 152, 178, 0.28)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= 10; i++) {
      const bx = (i / 10) * w;
      const skew = (bx - w * 0.5) * 0.28;
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.52);
      ctx.lineTo(bx + skew, h * 0.98);
      ctx.stroke();
    }

    // 후경 강철 난간 레일 & 기둥
    ctx.fillStyle = 'rgba(22, 28, 38, 0.88)';
    ctx.fillRect(0, h * 0.495, w, 6);
    ctx.strokeStyle = 'rgba(164, 186, 212, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.495);
    ctx.lineTo(w, h * 0.495);
    ctx.stroke();

    for (let i = 0; i < 13; i++) {
      const px = w * (0.04 + i * 0.08);
      ctx.fillStyle = 'rgba(28, 35, 48, 0.92)';
      ctx.fillRect(px - 4, h * 0.455, 8, h * 0.065);
      ctx.fillStyle = 'rgba(182, 202, 226, 0.55)';
      ctx.beginPath();
      ctx.arc(px, h * 0.465, 1.6, 0, Math.PI * 2);
      ctx.arc(px, h * 0.502, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'castle') {
    // 성채 석조 포장 줄눈 + 후경 성벽 흉벽(Merlon) + 횃불 화로
    ctx.strokeStyle = 'rgba(168, 180, 198, 0.16)';
    ctx.lineWidth = 1.1;
    for (let row = 0; row < 5; row++) {
      const ry = h * (0.55 + row * 0.088);
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(w, ry);
      ctx.stroke();
      for (let col = 0; col < 9; col++) {
        const cx = w * ((col + (row % 2) * 0.5) / 8.5);
        ctx.beginPath();
        ctx.moveTo(cx, ry);
        ctx.lineTo(cx + (cx - w * 0.5) * 0.06, ry + h * 0.088);
        ctx.stroke();
      }
    }

    for (let i = 0; i < 8; i++) {
      const mx = w * (0.06 + i * 0.125);
      ctx.fillStyle = 'rgba(34, 40, 50, 0.72)';
      ctx.fillRect(mx - 18, h * 0.465, 36, 18);
      ctx.strokeStyle = 'rgba(154, 168, 190, 0.3)';
      ctx.strokeRect(mx - 18, h * 0.465, 36, 18);
    }

    // 좌·우 성벽 횃불 화로
    for (const bx of [w * 0.14, w * 0.86]) {
      const flicker = 0.85 + 0.15 * Math.sin(progress * 45 + bx);
      const glow = ctx.createRadialGradient(bx, h * 0.47, 2, bx, h * 0.47, 28 * flicker);
      glow.addColorStop(0, 'rgba(255, 236, 164, 0.75)');
      glow.addColorStop(0.45, 'rgba(255, 134, 42, 0.35)');
      glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, h * 0.47, 28 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'wasteland') {
    // 고대 유적 황무지: 무너진 석주 잔해 & 균열된 고대 석판
    const pillars = [
      { x: 0.12, y: 0.54, s: 0.9 },
      { x: 0.48, y: 0.51, s: 0.75 },
      { x: 0.89, y: 0.55, s: 0.95 },
    ];
    for (const p of pillars) {
      const px = w * p.x;
      const py = h * p.y;
      ctx.fillStyle = 'rgba(58, 52, 64, 0.76)';
      ctx.beginPath();
      ctx.ellipse(px, py, 22 * p.s, 9 * p.s, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(84, 76, 92, 0.65)';
      ctx.fillRect(px - 14 * p.s, py - 18 * p.s, 28 * p.s, 18 * p.s);
      ctx.strokeStyle = 'rgba(168, 152, 184, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - 14 * p.s, py - 18 * p.s, 28 * p.s, 18 * p.s);
    }
  } else if (terrain === 'snow' || weather === 'snow') {
    // 설원 눈더미 능선 & 진군 수레 바퀴자국
    ctx.strokeStyle = 'rgba(226, 238, 252, 0.26)';
    ctx.lineWidth = 3;
    for (const ry of [0.64, 0.76]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.05, h * ry);
      ctx.bezierCurveTo(w * 0.35, h * (ry - 0.02), w * 0.65, h * (ry + 0.02), w * 0.95, h * ry);
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const sx = w * (0.09 + i * 0.135);
      const sy = h * (0.53 + (i % 3) * 0.16);
      ctx.fillStyle = 'rgba(232, 242, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 36, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'depot') {
    // 병참 보급기지 목재 상자 & 모래주머니 엄폐물
    for (const dx of [0.46, 0.88]) {
      const px = w * dx;
      const py = h * 0.55;
      ctx.fillStyle = 'rgba(92, 64, 36, 0.82)';
      ctx.fillRect(px - 16, py - 14, 18, 14);
      ctx.fillRect(px + 2, py - 11, 15, 11);
      ctx.strokeStyle = 'rgba(206, 168, 108, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(px - 16, py - 14, 18, 14);
    }
  } else {
    // 평원·가도·삼림 풀포기 & 가도 바퀴 흔적
    ctx.strokeStyle =
      terrain === 'road'
        ? 'rgba(156, 134, 96, 0.24)'
        : 'rgba(116, 158, 92, 0.2)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const gx = w * (((i * 37 + 13) % 92) / 100 + 0.04);
      const gy = h * (0.54 + ((i * 19) % 38) / 100);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 4, gy - 7);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 6);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** 척탄·마법 폭격 후 대지에 남는 그을린 탄흔 크레이터 */
function drawImpactCraters(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  actionType: CombatResult['actionType'],
  attackerFaction: Faction,
  progress: number
): void {
  if (actionType !== 'grenade' && actionType !== 'magic') return;

  ctx.save();
  if (actionType === 'grenade' && progress >= 0.4) {
    const craters = [
      { x: 0.67, y: 0.64, appear: 0.4 },
      { x: 0.76, y: 0.72, appear: 0.45 },
      { x: 0.72, y: 0.81, appear: 0.49 },
      { x: 0.81, y: 0.63, appear: 0.43 },
      { x: 0.74, y: 0.68, appear: 0.51 },
    ];
    for (const c of craters) {
      if (progress < c.appear) continue;
      const age = clamp01((progress - c.appear) / 0.12);
      const cx = w * c.x;
      const cy = h * c.y;
      const rx = 22 * age;
      const ry = 8.5 * age;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      g.addColorStop(0, 'rgba(10, 8, 8, 0.85)');
      g.addColorStop(0.55, 'rgba(42, 24, 16, 0.68)');
      g.addColorStop(0.82, 'rgba(255, 118, 36, 0.28)');
      g.addColorStop(1, 'rgba(20, 14, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (actionType === 'magic' && progress >= 0.3) {
    const age = clamp01((progress - 0.3) / 0.18);
    const cx = w * 0.75;
    const cy = h * 0.74;
    const rx = 86 * age;
    const ry = 28 * age;
    const emberColor =
      attackerFaction === 'quauda'
        ? 'rgba(110, 198, 255, 0.34)'
        : attackerFaction === 'cornell'
          ? 'rgba(218, 66, 152, 0.38)'
          : 'rgba(255, 174, 72, 0.36)';
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, rx);
    g.addColorStop(0, 'rgba(8, 6, 16, 0.84)');
    g.addColorStop(0.6, 'rgba(28, 18, 38, 0.62)');
    g.addColorStop(0.86, emberColor);
    g.addColorStop(1, 'rgba(12, 8, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCastingCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  faction: Faction,
  isTargetSigil: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 0.7 + 0.3 * Math.sin(progress * 32);
  const outerR = isTargetSigil ? 112 : 92;
  const outerY = isTargetSigil ? 34 : 28;

  const ringColor =
    faction === 'quauda'
      ? `rgba(132, 212, 255, ${pulse})`
      : faction === 'cornell'
        ? `rgba(232, 96, 188, ${pulse})`
        : `rgba(255, 166, 96, ${pulse})`;
  const fillColor =
    faction === 'quauda'
      ? 'rgba(56, 128, 232, 0.22)'
      : faction === 'cornell'
        ? 'rgba(124, 28, 108, 0.26)'
        : 'rgba(182, 54, 48, 0.24)';

  ctx.strokeStyle = ringColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, outerR, outerY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 232, 164, ${pulse * 0.88})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, outerR * 0.7, outerY * 0.7, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 회전하는 6각 비전 룬 꼭짓점
  const rot = progress * (isTargetSigil ? -7.5 : 8.5);
  ctx.strokeStyle = `rgba(255, 244, 198, ${pulse * 0.75})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = rot + (i * Math.PI * 2) / 3;
    const px = Math.cos(a) * outerR * 0.82;
    const py = Math.sin(a) * outerY * 0.82;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.restore();
}

function draw3DSoldierActor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  drawPx: number,
  facingSign: 1 | -1,
  faction: Faction,
  spriteImg: HTMLImageElement | null,
  isMounted: boolean,
  primary: string,
  accent: string,
  fallAmount: number,
  isStandardBearer: boolean,
  isCommander: boolean,
  leanAngle: number,
  hitFlash: boolean,
  progress: number,
  seed: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // 접지 그림자
  ctx.fillStyle = 'rgba(4, 8, 14, 0.48)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    2,
    drawPx * (isMounted ? 0.37 : 0.27),
    drawPx * 0.098,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // 대대 지휘관 전용 황금 지휘 오라 링
  if (isCommander && fallAmount < 0.3) {
    const auraPulse = 0.65 + 0.25 * Math.sin(progress * 20);
    ctx.strokeStyle = `rgba(246, 208, 108, ${auraPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      0,
      2,
      drawPx * (isMounted ? 0.44 : 0.34),
      drawPx * 0.125,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  ctx.scale(facingSign, 1);

  if (fallAmount > 0) {
    ctx.globalAlpha = Math.max(0.3, 1 - fallAmount * 0.58);
    ctx.rotate(-Math.PI * 0.47 * fallAmount);
    ctx.translate(0, drawPx * 0.13 * fallAmount);
  } else {
    const bob =
      Math.sin(progress * (isMounted ? 38 : 28) + seed) *
      (isMounted ? 3.2 : 1.7);
    ctx.translate(0, bob);
    if (leanAngle !== 0) {
      ctx.rotate(leanAngle);
    }
  }

  // 지휘관 망토 자락 & 지휘도 검광
  if (isCommander && fallAmount < 0.3) {
    const capeWave = Math.sin(progress * 28 + seed) * 3.5;
    ctx.fillStyle =
      faction === 'quauda'
        ? 'rgba(176, 34, 48, 0.85)'
        : faction === 'cornell'
          ? 'rgba(22, 92, 62, 0.88)'
          : 'rgba(138, 20, 28, 0.88)';
    ctx.beginPath();
    ctx.moveTo(-drawPx * 0.08, -drawPx * 0.62);
    ctx.quadraticCurveTo(
      -drawPx * 0.32,
      -drawPx * 0.42 + capeWave,
      -drawPx * 0.36,
      -drawPx * 0.18 + capeWave
    );
    ctx.lineTo(-drawPx * 0.12, -drawPx * 0.22);
    ctx.closePath();
    ctx.fill();
  }

  // 3국 전용 문장 대대 군기수
  if (isStandardBearer && fallAmount < 0.35) {
    drawFactionWarBanner(ctx, drawPx, faction, primary, accent, progress, seed);
  }

  // 256×256 3D 프리렌더링 병사 스프라이트
  if (spriteImg) {
    ctx.drawImage(spriteImg, -drawPx / 2, -drawPx * 0.94, drawPx, drawPx);
  } else {
    ctx.fillStyle = primary;
    ctx.fillRect(-drawPx * 0.16, -drawPx * 0.65, drawPx * 0.32, drawPx * 0.65);
  }

  // 지휘관 전방 지휘도 번뜩임
  if (isCommander && fallAmount < 0.2 && progress > 0.06 && progress < 0.44) {
    ctx.strokeStyle = 'rgba(255, 246, 188, 0.88)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(drawPx * 0.18, -drawPx * 0.56);
    ctx.lineTo(drawPx * 0.4, -drawPx * 0.82);
    ctx.stroke();
  }

  // 피탄 순간 백색·적색 충격 하이라이트 링
  if (hitFlash && fallAmount === 0) {
    const fg = ctx.createRadialGradient(
      0,
      -drawPx * 0.48,
      2,
      0,
      -drawPx * 0.48,
      drawPx * 0.38
    );
    fg.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    fg.addColorStop(0.5, 'rgba(255, 148, 120, 0.35)');
    fg.addColorStop(1, 'rgba(255, 80, 60, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -drawPx * 0.48, drawPx * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawFactionWarBanner(
  ctx: CanvasRenderingContext2D,
  drawPx: number,
  faction: Faction,
  primary: string,
  accent: string,
  progress: number,
  seed: number
): void {
  const wave = Math.sin(progress * 25 + seed) * 4.2;
  const poleX = -drawPx * 0.13;
  const poleH = drawPx * 1.24;

  ctx.strokeStyle = '#e7c672';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(poleX, 0);
  ctx.lineTo(poleX, -poleH - 6);
  ctx.stroke();

  // 창끝 금장 피니얼
  ctx.fillStyle = '#ffe89e';
  ctx.beginPath();
  ctx.moveTo(poleX, -poleH - 13);
  ctx.lineTo(poleX - 3.6, -poleH - 4);
  ctx.lineTo(poleX + 3.6, -poleH - 4);
  ctx.closePath();
  ctx.fill();

  const flagW = drawPx * 0.62;
  const flagH = 27;
  const flagGrad = ctx.createLinearGradient(
    poleX,
    -poleH,
    poleX - flagW,
    -poleH + flagH
  );
  flagGrad.addColorStop(0, primary);
  flagGrad.addColorStop(0.62, primary);
  flagGrad.addColorStop(1, 'rgba(10, 14, 24, 0.9)');

  ctx.fillStyle = flagGrad;
  ctx.strokeStyle = '#f4d588';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(poleX, -poleH);
  ctx.quadraticCurveTo(
    poleX - flagW * 0.52,
    -poleH + 4 + wave,
    poleX - flagW,
    -poleH + 6
  );
  ctx.lineTo(poleX - flagW * 0.84, -poleH + flagH * 0.52 + wave * 0.45);
  ctx.lineTo(poleX - flagW, -poleH + flagH);
  ctx.quadraticCurveTo(
    poleX - flagW * 0.48,
    -poleH + flagH - 3 + wave,
    poleX,
    -poleH + flagH - 1
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 국가별 고유 금장 문장 (쿼다: 쌍익 왕관 다이아, 라울: 교차 창방패, 코넬: 제국 태양륜)
  const emX = poleX - flagW * 0.44;
  const emY = -poleH + flagH * 0.48 + wave * 0.48;
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.2;

  if (faction === 'quauda') {
    ctx.beginPath();
    ctx.moveTo(emX, emY - 6);
    ctx.lineTo(emX + 6.5, emY);
    ctx.lineTo(emX, emY + 6);
    ctx.lineTo(emX - 6.5, emY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(emX - 9, emY - 2);
    ctx.lineTo(emX + 9, emY - 2);
    ctx.stroke();
  } else if (faction === 'raul') {
    ctx.beginPath();
    ctx.moveTo(emX - 6, emY - 5);
    ctx.lineTo(emX + 6, emY + 5);
    ctx.moveTo(emX + 6, emY - 5);
    ctx.lineTo(emX - 6, emY + 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(emX, emY, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(emX, emY, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let r = 0; r < 4; r++) {
      const a = (r * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(emX + Math.cos(a) * 4.8, emY + Math.sin(a) * 4.8);
      ctx.lineTo(emX + Math.cos(a) * 7.5, emY + Math.sin(a) * 7.5);
      ctx.stroke();
    }
  }
}

function drawGunfireEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  isVolley: boolean,
  shooters: Array<{ x: number; y: number; px: number }>,
  terrain: TerrainType
): void {
  const waves = isVolley ? [0.14, 0.31, 0.48] : [0.18, 0.4];

  ctx.save();
  for (const start of waves) {
    const dt = progress - start;
    if (dt < 0 || dt > 0.44) continue;

    // 1) 실제 병사 총구 좌표에 맞춘 원뿔형 화염 섬광(Muzzle Cone) + 부싯돌 스파크
    if (dt < 0.095) {
      const step = isVolley ? 1 : 2;
      for (let i = 0; i < shooters.length; i += step) {
        const s = shooters[i];
        const fx = s.x + s.px * 0.34;
        const fy = s.y - s.px * 0.46;
        const coneLen = isVolley ? 24 : 16;
        const coneH = isVolley ? 8 : 5.5;

        const cg = ctx.createLinearGradient(fx, fy, fx + coneLen, fy);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.45, '#ffe27a');
        cg.addColorStop(1, 'rgba(255, 112, 24, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(fx - 2, fy);
        ctx.lineTo(fx + coneLen, fy - coneH);
        ctx.lineTo(fx + coneLen * 1.15, fy);
        ctx.lineTo(fx + coneLen, fy + coneH);
        ctx.closePath();
        ctx.fill();

        const glow = ctx.createRadialGradient(fx + 3, fy, 1, fx + 3, fy, isVolley ? 14 : 9);
        glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        glow.addColorStop(0.5, 'rgba(255, 210, 96, 0.65)');
        glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx + 3, fy, isVolley ? 14 : 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2) 고속 탄환 궤적 & 적 진영 착탄 흙먼지/불꽃 튀김
    if (dt < 0.17) {
      const t = dt / 0.17;
      ctx.strokeStyle = 'rgba(255, 242, 178, 0.9)';
      ctx.lineWidth = isVolley ? 2.5 : 1.8;
      const count = isVolley ? 18 : 9;
      for (let i = 0; i < count; i++) {
        const sy = h * (0.52 + (i % 9) * 0.046);
        const sx = w * (0.29 + t * 0.48 + (i % 3) * 0.015);
        ctx.beginPath();
        ctx.moveTo(sx - 44, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }

    if (dt > 0.07 && dt < 0.25) {
      const it = (dt - 0.07) / 0.18;
      const plumeCount = isVolley ? 10 : 5;
      for (let i = 0; i < plumeCount; i++) {
        const ix = w * (0.7 + (i % 4) * 0.032);
        const iy = h * (0.56 + (i / plumeCount) * 0.28);
        const pr = 6 + it * 16;
        ctx.fillStyle =
          terrain === 'snow'
            ? `rgba(236, 246, 255, ${0.65 * (1 - it)})`
            : `rgba(218, 188, 138, ${0.6 * (1 - it)})`;
        ctx.beginPath();
        ctx.ellipse(ix, iy - it * 10, pr * 0.7, pr, 0, 0, Math.PI * 2);
        ctx.fill();

        if (it < 0.45) {
          ctx.fillStyle = '#ffe89c';
          ctx.beginPath();
          ctx.arc(ix, iy - 4, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3) 전열을 뒤덮으며 피어오르는 다층 흑색화약 포연
    const alpha = Math.max(0, (isVolley ? 0.56 : 0.44) * (1 - dt / 0.44));
    for (let i = 0; i < (isVolley ? 16 : 8); i++) {
      const cx = w * 0.33 + dt * 84 + (i % 4) * 20;
      const cy = h * (0.51 + (i / 16) * 0.34) - dt * 32;
      const rad = 20 + dt * 56;
      const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      sg.addColorStop(0, `rgba(244, 247, 252, ${alpha})`);
      sg.addColorStop(0.58, `rgba(202, 210, 222, ${alpha * 0.58})`);
      sg.addColorStop(1, 'rgba(176, 184, 198, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMeleeClashEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  counterOccurred: boolean
): void {
  if (progress < 0.32 || progress > 0.8) return;
  const localT = (progress - 0.32) / 0.48;
  const clashCenterX = counterOccurred ? 0.63 : 0.67;

  ctx.save();
  // 최초 격돌 순간 충격파 고리
  if (localT < 0.35) {
    const st = localT / 0.35;
    ctx.strokeStyle = `rgba(255, 236, 168, ${(1 - st) * 0.85})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(
      w * clashCenterX,
      h * 0.69,
      24 + st * 92,
      10 + st * 34,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  // 접전선을 따라 교차하는 초승달 강철 검격 & 불꽃 파편
  for (let i = 0; i < 9; i++) {
    const cx = w * (clashCenterX + Math.sin(i * 2.3 + localT * 5) * 0.065);
    const cy = h * (0.53 + (i / 9) * 0.32);
    const rad = 18 + Math.sin(localT * Math.PI * 3.5 + i) * 13;

    ctx.strokeStyle = i % 2 === 0 ? '#fff3a8' : '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      Math.max(6, rad),
      -Math.PI * 0.46 + (i % 3) * 0.22,
      Math.PI * 0.44 + (i % 3) * 0.22
    );
    ctx.stroke();

    // 교차 참격선
    if (i % 2 === 0) {
      ctx.strokeStyle = 'rgba(255, 214, 118, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy - 14);
      ctx.lineTo(cx + 18, cy + 14);
      ctx.stroke();
    }

    for (let s = 0; s < 5; s++) {
      const ang = i * 1.3 + s * 1.5 + localT * 7;
      const dist = 6 + ((localT * 36 + s * 7) % 30);
      ctx.fillStyle = s === 0 ? '#ffffff' : '#ffcf66';
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(ang) * dist,
        cy + Math.sin(ang) * dist,
        2.1,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGrenadeBarrage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  advanceOffset: number
): void {
  const launchShift = Math.min(0.18, advanceOffset * 0.75);
  const specs = [
    { start: 0.08, end: 0.4, sx: 0.26 + launchShift, sy: 0.61, ex: 0.67, ey: 0.63, arc: 0.28 },
    { start: 0.11, end: 0.45, sx: 0.29 + launchShift, sy: 0.67, ex: 0.76, ey: 0.71, arc: 0.33 },
    { start: 0.15, end: 0.49, sx: 0.25 + launchShift, sy: 0.72, ex: 0.72, ey: 0.8, arc: 0.26 },
    { start: 0.09, end: 0.43, sx: 0.31 + launchShift, sy: 0.59, ex: 0.81, ey: 0.62, arc: 0.35 },
    { start: 0.17, end: 0.51, sx: 0.28 + launchShift, sy: 0.65, ex: 0.74, ey: 0.67, arc: 0.3 },
  ];

  ctx.save();
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    if (progress < sp.start || progress > sp.end) continue;
    const t = (progress - sp.start) / (sp.end - sp.start);
    const gx = w * (sp.sx + (sp.ex - sp.sx) * t);
    const gy = h * (sp.sy + (sp.ey - sp.sy) * t - Math.sin(t * Math.PI) * sp.arc);

    for (let tr = 1; tr <= 6; tr++) {
      const pt = Math.max(0, t - tr * 0.035);
      const tx = w * (sp.sx + (sp.ex - sp.sx) * pt);
      const ty =
        h * (sp.sy + (sp.ey - sp.sy) * pt - Math.sin(pt * Math.PI) * sp.arc);
      ctx.fillStyle = `rgba(222, 228, 236, ${0.34 - tr * 0.05})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 2.2 + tr * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const bodyGrad = ctx.createRadialGradient(gx - 2, gy - 2, 1, gx, gy, 5.8);
    bodyGrad.addColorStop(0, '#788496');
    bodyGrad.addColorStop(0.55, '#252b34');
    bodyGrad.addColorStop(1, '#0b0e14');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    const rot = progress * 38 + i * 1.9;
    const fx = gx + Math.cos(rot) * 4.5;
    const fy = gy + Math.sin(rot) * 4.5;
    const sparkGrad = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 9);
    sparkGrad.addColorStop(0, '#ffffff');
    sparkGrad.addColorStop(0.4, '#ffd75e');
    sparkGrad.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = sparkGrad;
    ctx.beginPath();
    ctx.arc(fx, fy, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 수직 화염·흙더미 분출 기둥(Fire & Debris Plume) + 지표 충격파
  if (progress >= 0.39 && progress <= 0.92) {
    const et = (progress - 0.39) / 0.53;
    const bursts = [
      { x: 0.67, y: 0.63, delay: 0 },
      { x: 0.81, y: 0.62, delay: 0.05 },
      { x: 0.76, y: 0.71, delay: 0.09 },
      { x: 0.72, y: 0.8, delay: 0.14 },
      { x: 0.74, y: 0.67, delay: 0.19 },
    ];
    ctx.save();
    for (let idx = 0; idx < bursts.length; idx++) {
      const b = bursts[idx];
      const bt = clamp01((et - b.delay) / (1 - b.delay));
      if (bt <= 0) continue;

      const bx = w * b.x;
      const by = h * b.y;
      const alpha = Math.max(0, 1 - bt);
      const plumeH = (48 + bt * 115) * (1 - bt * 0.22);
      const plumeW = (24 + bt * 52) * (1 - bt * 0.15);

      // 상단 흑연 기둥
      const smokeG = ctx.createRadialGradient(
        bx,
        by - plumeH * 0.72,
        4,
        bx,
        by - plumeH * 0.72,
        plumeW * 1.15
      );
      smokeG.addColorStop(0, `rgba(62, 54, 52, ${alpha * 0.72})`);
      smokeG.addColorStop(1, 'rgba(30, 26, 26, 0)');
      ctx.fillStyle = smokeG;
      ctx.beginPath();
      ctx.ellipse(
        bx,
        by - plumeH * 0.68,
        plumeW * 1.05,
        plumeH * 0.58,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // 수직 화염 코어 기둥
      const fireG = ctx.createLinearGradient(bx, by + 6, bx, by - plumeH);
      fireG.addColorStop(0, `rgba(255, 255, 224, ${alpha})`);
      fireG.addColorStop(0.38, `rgba(255, 162, 46, ${alpha * 0.95})`);
      fireG.addColorStop(0.76, `rgba(214, 52, 22, ${alpha * 0.75})`);
      fireG.addColorStop(1, 'rgba(110, 20, 12, 0)');
      ctx.fillStyle = fireG;
      ctx.beginPath();
      ctx.ellipse(
        bx,
        by - plumeH * 0.42,
        plumeW * 0.65,
        plumeH * 0.54,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // 비산하는 화염 파편
      for (let d = 0; d < 6; d++) {
        const vx = ((d % 2 === 0 ? 1 : -1) * (12 + d * 9)) * bt;
        const vy = -(32 + d * 15) * Math.sin(bt * Math.PI * 0.85);
        ctx.fillStyle = d % 2 === 0 ? `rgba(255, 222, 120, ${alpha})` : `rgba(74, 54, 42, ${alpha})`;
        ctx.beginPath();
        ctx.arc(bx + vx, by + vy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 지표 충격파 타원
      ctx.strokeStyle = `rgba(255, 220, 136, ${alpha * 0.82})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(bx, by + 6, plumeW * 1.45, plumeW * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** 3국 마도 학파별 천공 낙하 마법 심판 기둥 & 분기 뇌전 (기존 수평 사각 빔 완전 대체) */
function drawArcaneJudgmentPillars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  casterFaction: Faction
): void {
  if (progress < 0.2 || progress > 0.92) return;
  const t = (progress - 0.2) / 0.72;
  const alpha = t < 0.74 ? 1 : (1 - t) / 0.26;

  // 학파별 컬러 팔레트 (쿼다 게르다: 창공 청백뢰, 코넬 발두스: 흑염 심연화, 라울 엔리: 자홍 황금뢰)
  const palette =
    casterFaction === 'quauda'
      ? {
          skyTint: `rgba(8, 18, 42, ${alpha * 0.5})`,
          outer: `rgba(74, 168, 255, ${alpha * 0.88})`,
          mid: `rgba(176, 232, 255, ${alpha * 0.96})`,
          core: `rgba(255, 255, 255, ${alpha})`,
          bolt: `rgba(220, 246, 255, ${alpha * 0.95})`,
        }
      : casterFaction === 'cornell'
        ? {
            skyTint: `rgba(22, 6, 28, ${alpha * 0.56})`,
            outer: `rgba(168, 28, 118, ${alpha * 0.9})`,
            mid: `rgba(242, 92, 176, ${alpha * 0.95})`,
            core: `rgba(255, 234, 248, ${alpha})`,
            bolt: `rgba(255, 162, 218, ${alpha * 0.92})`,
          }
        : {
            skyTint: `rgba(28, 10, 18, ${alpha * 0.52})`,
            outer: `rgba(218, 68, 52, ${alpha * 0.88})`,
            mid: `rgba(255, 196, 92, ${alpha * 0.95})`,
            core: `rgba(255, 252, 232, ${alpha})`,
            bolt: `rgba(255, 232, 146, ${alpha * 0.95})`,
          };

  ctx.save();
  // 1) 하늘 폭풍 암전
  ctx.fillStyle = palette.skyTint;
  ctx.fillRect(0, 0, w, h);

  // 2) 시전자 지팡이 → 하늘로 치솟는 영창 마력 광선 (0.20 ~ 0.45)
  if (t < 0.42) {
    const ct = clamp01(t / 0.35);
    const cg = ctx.createLinearGradient(w * 0.22, 0, w * 0.28, 0);
    cg.addColorStop(0, 'rgba(255,255,255,0)');
    cg.addColorStop(0.5, palette.mid);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(w * 0.22, h * (0.72 - ct * 0.75), w * 0.06, h * ct * 0.75);
  }

  // 3) 적 대대 진영 위로 내리꽂히는 3중 천공 심판 기둥
  const pillars = [
    { x: 0.75, y: 0.73, width: 64, delay: 0.08 },
    { x: 0.69, y: 0.66, width: 38, delay: 0.16 },
    { x: 0.81, y: 0.78, width: 42, delay: 0.22 },
  ];

  for (let pIdx = 0; pIdx < pillars.length; pIdx++) {
    const p = pillars[pIdx];
    if (t < p.delay) continue;
    const pt = clamp01((t - p.delay) / (1 - p.delay));
    const px = w * p.x;
    const py = h * p.y;
    const pulseW = p.width * (0.82 + 0.18 * Math.sin(progress * 52 + pIdx * 2));

    const beamG = ctx.createLinearGradient(px - pulseW, 0, px + pulseW, 0);
    beamG.addColorStop(0, 'rgba(0, 0, 0, 0)');
    beamG.addColorStop(0.22, palette.outer);
    beamG.addColorStop(0.42, palette.mid);
    beamG.addColorStop(0.5, palette.core);
    beamG.addColorStop(0.58, palette.mid);
    beamG.addColorStop(0.78, palette.outer);
    beamG.addColorStop(1, 'rgba(0, 0, 0, 0)');

    const dropY = py * Math.min(1, pt * 4.5);
    ctx.fillStyle = beamG;
    ctx.fillRect(px - pulseW, -20, pulseW * 2, dropY + 26);

    // 분기 번개 아크
    ctx.strokeStyle = palette.bolt;
    ctx.lineWidth = pIdx === 0 ? 2.6 : 1.9;
    ctx.beginPath();
    let lx = px + Math.sin(progress * 60 + pIdx) * 14;
    ctx.moveTo(lx, 0);
    for (let seg = 1; seg <= 7; seg++) {
      const ly = (dropY * seg) / 7;
      lx =
        px +
        Math.sin(progress * 75 + seg * 2.4 + pIdx * 1.7) * (pulseW * 0.55);
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    // 착탄 룬 폭발 돔
    if (pt > 0.18) {
      const domeR = pulseW * (0.9 + pt * 0.85);
      const dome = ctx.createRadialGradient(px, py - 8, 4, px, py - 8, domeR);
      dome.addColorStop(0, palette.core);
      dome.addColorStop(0.45, palette.mid);
      dome.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.arc(px, py - 8, domeR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4) 확산 이중 룬 충격파
  const shockR = 48 + t * 112;
  ctx.strokeStyle = palette.mid;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(w * 0.75, h * 0.74, shockR, shockR * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawCounterEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  isMelee: boolean,
  defenders: Array<{ x: number; y: number; px: number }>
): void {
  const dt = (progress - 0.48) / 0.37;
  ctx.save();
  if (isMelee) {
    for (let i = 0; i < 6; i++) {
      const cx = w * (0.58 + Math.sin(i * 1.9) * 0.06);
      const cy = h * (0.55 + (i / 6) * 0.28);
      const rad = 15 + Math.sin(dt * Math.PI * 2.2 + i) * 10;
      ctx.strokeStyle = i % 2 === 0 ? '#9ed4ff' : '#ffffff';
      ctx.lineWidth = 2.9;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(6, rad), Math.PI * 0.62, Math.PI * 1.42);
      ctx.stroke();
    }
  } else {
    if (dt < 0.25) {
      for (let i = 0; i < defenders.length; i += 2) {
        const s = defenders[i];
        const fx = s.x - s.px * 0.34;
        const fy = s.y - s.px * 0.46;
        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, 11);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, '#ffd478');
        g.addColorStop(1, 'rgba(255, 118, 30, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (dt < 0.45) {
      const bt = dt / 0.45;
      ctx.strokeStyle = 'rgba(255, 224, 152, 0.84)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 8; i++) {
        const sy = h * (0.54 + (i % 6) * 0.055);
        const sx = w * (0.72 - bt * 0.48);
        ctx.beginPath();
        ctx.moveTo(sx + 36, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }
    const alpha = Math.max(0, 0.38 * (1 - dt));
    for (let i = 0; i < 6; i++) {
      const cx = w * 0.66 - dt * 54 - (i % 3) * 16;
      const cy = h * (0.55 + (i / 6) * 0.28) - dt * 22;
      const rad = 16 + dt * 38;
      const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      sg.addColorStop(0, `rgba(236, 240, 248, ${alpha})`);
      sg.addColorStop(1, 'rgba(180, 188, 200, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFlankImpactBurst(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  isRear: boolean
): void {
  const t = (progress - 0.34) / 0.36;
  const alpha = Math.sin(t * Math.PI) * (isRear ? 0.88 : 0.65);
  if (alpha <= 0.02) return;

  const cx = w * 0.72;
  const cy = h * 0.68;
  ctx.save();
  ctx.strokeStyle = isRear
    ? `rgba(255, 96, 108, ${alpha})`
    : `rgba(255, 214, 102, ${alpha})`;
  ctx.lineWidth = isRear ? 3.6 : 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 34 + t * 94, 16 + t * 38, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = isRear
    ? `rgba(255, 226, 178, ${alpha * 0.78})`
    : `rgba(255, 242, 188, ${alpha * 0.62})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const r0 = 36 + t * 28;
    const r1 = 86 + t * 68;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.65);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.65);
    ctx.stroke();
  }
  ctx.restore();
}

/** 전경 프레임 깊이감 연출 (철교 전경 거더 실루엣 & 전장 불티) */
function drawForegroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  terrain: TerrainType,
  actionType: CombatResult['actionType'],
  progress: number
): void {
  ctx.save();
  if (terrain === 'bridge') {
    ctx.fillStyle = 'rgba(12, 16, 22, 0.78)';
    ctx.fillRect(0, h - 10, w, 10);
    for (const px of [w * 0.08, w * 0.36, w * 0.64, w * 0.92]) {
      ctx.fillRect(px - 7, h - 24, 14, 24);
    }
  }

  if (actionType === 'grenade' || actionType === 'volley' || actionType === 'magic') {
    for (let i = 0; i < 14; i++) {
      const ex = ((i * 67 + progress * 240) % (w - 40)) + 20;
      const ey = h - (((i * 41 + progress * 190) % (h * 0.55)) + 10);
      ctx.fillStyle =
        actionType === 'magic'
          ? 'rgba(196, 228, 255, 0.55)'
          : 'rgba(255, 186, 88, 0.55)';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.3 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCutsceneWeather(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: CombatResult['weather'],
  progress: number
): void {
  if (weather === 'clear') return;
  ctx.save();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(186, 218, 250, 0.38)';
    ctx.lineWidth = 1.35;
    for (let i = 0; i < 68; i++) {
      const rx = ((i * 39 + progress * 480) % (w + 60)) - 30;
      const ry = ((i * 53 + progress * 920) % (h + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 22);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(240, 248, 255, 0.76)';
    for (let i = 0; i < 62; i++) {
      const sx =
        ((i * 43 + Math.sin(progress * 10 + i) * 28) % (w + 40)) - 20;
      const sy = ((i * 37 + progress * 240) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3) * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'fog') {
    ctx.fillStyle = 'rgba(195, 206, 225, 0.13)';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
