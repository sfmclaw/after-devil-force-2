import { FACTION_META } from '../engine/constants';
import type { CombatResult, Formation, UnitClass } from '../engine/types';
import {
  getBattleUnitSprite,
  getCutsceneBackdropImage,
} from './assetRegistry';

interface SoldierActor {
  baseX: number;
  baseY: number;
  seed: number;
  isStandardBearer: boolean;
}

/**
 * 원작 1998년 《애프터 데빌포스》 "3D 모델링 병사 대대 격돌" 리마스터 컷씬 렌더러
 * - 1280x720 OVA 수채화풍 지형·기상 연동 배경 + 원근 대지 블렌딩
 * - 최대 30명의 고해상도 256px 3D 프리렌더링 병사 스프라이트(보병·중보병·기병·용기병·마도병) 진형 대형
 * - 동적 시네마틱 카메라 워크(공격군 포커스 → 탄도 추적 팬 → 명중 줌 펀치 & 흔들림)
 * - 다층 볼류메트릭 화약 연기, 총구 섬광, 강철 검격 스파크, 척탄 연쇄 폭발, 마법 하늘 암전 & 이중 룬 충격파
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

    // 1) 동적 시네마틱 카메라 줌 & 팬 + 충격 셰이크
    let camZoom = 1.03;
    let camPanX = 0;
    if (progress < 0.35) {
      // 공격 개시: 공격군(좌측) 쪽으로 살짝 포커스
      const t = progress / 0.35;
      camZoom = 1.05 + 0.03 * Math.sin(t * Math.PI);
      camPanX = w * 0.035 * (1 - t);
    } else if (progress < 0.72) {
      // 명중 순간: 방어군 쪽으로 추적 + 줌 펀치
      const t = (progress - 0.35) / 0.37;
      const punch = Math.sin(t * Math.PI);
      const maxZoom =
        r.actionType === 'magic' || r.actionType === 'grenade' ? 0.1 : 0.065;
      camZoom = 1.04 + maxZoom * punch;
      camPanX = -w * 0.04 * punch;
    } else {
      const t = (progress - 0.72) / 0.28;
      camZoom = 1.04 - 0.04 * t;
      camPanX = 0;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (progress > 0.38 && progress < 0.76) {
      const intensity =
        r.actionType === 'magic'
          ? 8.5
          : r.actionType === 'grenade'
            ? 7.2
            : r.actionType === 'volley'
              ? 4.4
              : 3.0;
      shakeX = Math.sin(progress * 195) * intensity;
      shakeY = Math.cos(progress * 225) * intensity * 0.6;
    }

    ctx.save();
    ctx.translate(w / 2 + camPanX + shakeX, h / 2 + shakeY);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-w / 2, -h / 2);

    // 2) 고화질 OVA 회화 배경 + 지형 바닥 블렌딩
    drawPaintedCutsceneBackdrop(ctx, w, h, r.terrain, r.weather, progress);

    // 3) 피해 진행률
    const hitT = clamp01((progress - 0.42) / 0.38);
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
        clamp01((progress - 0.58) / 0.3)
    );

    const chargeProgress =
      r.actionType === 'melee'
        ? Math.sin(clamp01((progress - 0.08) / 0.58) * Math.PI) * 0.3
        : r.actionType === 'grenade'
          ? Math.sin(clamp01((progress - 0.06) / 0.48) * Math.PI) * 0.17
          : 0;

    // 사격 반동 미세 킥백
    const recoilKick =
      (r.actionType === 'fire' || r.actionType === 'volley') &&
      ((progress > 0.14 && progress < 0.23) ||
        (progress > 0.32 && progress < 0.41))
        ? -0.012
        : 0;

    const atkFaction = FACTION_META[r.attackerFaction];
    const defFaction = FACTION_META[r.defenderFaction];

    // 4) 돌격 말발굽·군화 먼지구름
    if (chargeProgress > 0.04) {
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const dx = w * (0.18 + chargeProgress * 0.88 - i * 0.022);
        const dy = h * (0.56 + (i % 4) * 0.085);
        const rad = 20 + chargeProgress * 36;
        const g = ctx.createRadialGradient(dx, dy, 2, dx, dy, rad);
        g.addColorStop(
          0,
          r.terrain === 'snow'
            ? 'rgba(232, 242, 255, 0.34)'
            : 'rgba(196, 178, 148, 0.32)'
        );
        g.addColorStop(1, 'rgba(196, 178, 148, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(dx, dy, rad * 1.25, rad * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5) 마법 시전 회전 마법진
    if (r.actionType === 'magic' && progress < 0.76) {
      drawCastingCircle(ctx, w * 0.24, h * 0.72, progress);
    }

    // 6) 깊이순 3D 프리렌더링 병사 대대 + 연대 군기수 렌더링
    const atkSprite = getBattleUnitSprite(r.attackerFaction, r.attackerClass);
    const defSprite = getBattleUnitSprite(r.defenderFaction, r.defenderClass);

    const renderList: Array<{
      side: 'left' | 'right';
      actor: SoldierActor;
      dead: boolean;
      fallAmount: number;
    }> = [];

    this.leftSoldiers.forEach((actor, idx) => {
      const dead = idx < leftDeadCount;
      renderList.push({
        side: 'left',
        actor,
        dead,
        fallAmount: dead ? clamp01((progress - 0.58) * 3.6) : 0,
      });
    });
    this.rightSoldiers.forEach((actor, idx) => {
      const dead = idx < rightDeadCount;
      renderList.push({
        side: 'right',
        actor,
        dead,
        fallAmount: dead ? clamp01((progress - 0.42) * 3.4) : 0,
      });
    });
    renderList.sort((a, b) => a.actor.baseY - b.actor.baseY);

    for (const item of renderList) {
      const isLeft = item.side === 'left';
      const unitClass = isLeft ? r.attackerClass : r.defenderClass;
      const spriteImg = isLeft ? atkSprite : defSprite;
      const primary = isLeft ? atkFaction.primaryColor : defFaction.primaryColor;
      const accent = isLeft ? atkFaction.accentColor : defFaction.accentColor;

      const xRatio = isLeft
        ? item.actor.baseX + chargeProgress + recoilKick
        : item.actor.baseX -
          (r.counterOccurred ? chargeProgress * 0.44 : 0);
      const sx = xRatio * w;
      const sy = item.actor.baseY * h;

      // 원근 크기 스케일 (뒤열 0.76× → 최전열 1.18×)
      const depthScale = 0.76 + (item.actor.baseY - 0.5) * 1.05;
      const isMounted = unitClass === 'cavalry' || unitClass === 'dragoon';
      const basePx = isMounted ? 86 : unitClass === 'mage' ? 74 : 68;
      const drawPx = basePx * depthScale * (h / 405);

      draw3DSoldierActor(
        ctx,
        sx,
        sy,
        drawPx,
        isLeft ? 1 : -1,
        spriteImg,
        isMounted,
        primary,
        accent,
        item.fallAmount,
        item.actor.isStandardBearer,
        progress,
        item.actor.seed
      );
    }

    // 7) 전투 행동별 특수 이펙트 (사격·일제사격·백병검격·척탄폭발·마법포격)
    if (r.actionType === 'fire' || r.actionType === 'volley') {
      drawGunfireEffects(
        ctx,
        w,
        h,
        progress,
        r.actionType === 'volley',
        this.leftSoldiers
      );
    } else if (r.actionType === 'melee') {
      drawMeleeSlashArcs(ctx, w, h, progress);
    } else if (r.actionType === 'grenade') {
      drawGrenadeBarrage(ctx, w, h, progress);
    } else if (r.actionType === 'magic') {
      drawMagicBeamStrike(ctx, w, h, progress);
    }

    // 7.5) 방어군 반격(Counter) 실제 사격/검격 이펙트
    if (r.counterOccurred && progress >= 0.48 && progress <= 0.84) {
      drawCounterEffects(
        ctx,
        w,
        h,
        progress,
        r.actionType === 'melee',
        this.rightSoldiers
      );
    }

    // 7.6) 측면 기습 / 후방 강타 크리티컬 충격파 & 속도선
    if (r.relativeFacing !== 'front' && progress >= 0.36 && progress <= 0.68) {
      drawFlankImpactBurst(ctx, w, h, progress, r.relativeFacing === 'rear');
    }

    // 8) 날씨 효과 (폭우·눈보라·안개)
    drawCutsceneWeather(ctx, w, h, r.weather, progress);

    ctx.restore();

    // 9) 실시간 플로팅 피해·사기 숫자 팝업 (카메라 줌에 영향 없이 또렷하게 고정 표시)
    if (progress > 0.45) {
      const pt = clamp01((progress - 0.45) / 0.55);
      const defTroopLoss = r.defenderTroopsBefore - r.defenderTroopsAfter;
      const defMoraleLoss = r.defenderMoraleBefore - r.defenderMoraleAfter;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = pt < 0.8 ? 1 : (1 - pt) / 0.2;

      const popY = h * 0.39 - pt * 26;
      ctx.font = '900 24px "Noto Sans KR", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(8, 12, 18, 0.96)';
      const mainText = r.defenderDestroyed
        ? `💥 괴멸! -${defTroopLoss}`
        : `병력 -${defTroopLoss}`;
      ctx.strokeText(mainText, w * 0.73, popY);
      ctx.fillStyle = r.defenderDestroyed ? '#ff5460' : '#ff9c9c';
      ctx.fillText(mainText, w * 0.73, popY);

      if (defMoraleLoss > 0) {
        ctx.font = '800 15.5px "Noto Sans KR", sans-serif';
        ctx.strokeText(`사기 -${defMoraleLoss}`, w * 0.73, popY + 23);
        ctx.fillStyle = '#ffe17a';
        ctx.fillText(`사기 -${defMoraleLoss}`, w * 0.73, popY + 23);
      }

      if (r.counterOccurred && progress > 0.62) {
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
  const actors: SoldierActor[] = [];
  const centerX = side === 'left' ? 0.25 : 0.75;
  const dir = side === 'left' ? 1 : -1;
  const flagIndex = Math.floor(count / 2);

  for (let i = 0; i < count; i++) {
    const seed = (i * 31 + 7) % 100;
    const jitterX = (((seed % 11) - 5) / 5) * 0.008;
    const jitterY = ((((seed * 3) % 11) - 5) / 5) * 0.006;
    let rx = 0;
    let ry = 0;

    if (formation === 'line') {
      // 3열 엇갈린 횡렬 + 2.5D 아이소메트릭 원근 기울기
      const depthRows = count > 10 ? 3 : 2;
      const row = i % depthRows;
      const col = Math.floor(i / depthRows);
      const cols = Math.ceil(count / depthRows);
      ry = ((col + 0.5) / cols - 0.5) * 0.34;
      const isoSkew = -ry * 0.26 * dir;
      rx = ((row - (depthRows - 1) / 2) * 0.056) * dir + isoSkew;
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

    actors.push({
      baseX: centerX + rx + jitterX,
      baseY: 0.72 + ry + jitterY,
      seed,
      isStandardBearer: i === flagIndex,
    });
  }
  return actors;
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
    // 16:9 고화질 OVA 배경을 원근 지평선에 맞춰 가득 채움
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

    // 병사 시인성과 입체 접지감을 높이는 부드러운 전장 하단 대지 음영 그라데이션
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
    // 폴백 그라데이션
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

  // 우천 시 하늘 번개 섬광
  if (weather === 'rain' && progress > 0.16 && progress < 0.22) {
    ctx.fillStyle = 'rgba(224, 240, 255, 0.28)';
    ctx.fillRect(0, 0, w, h * 0.52);
  }

  // 은은한 시네마틱 상하단 비네트
  const vig = ctx.createLinearGradient(0, 0, 0, h);
  vig.addColorStop(0, 'rgba(6, 10, 18, 0.38)');
  vig.addColorStop(0.25, 'rgba(6, 10, 18, 0)');
  vig.addColorStop(0.85, 'rgba(6, 10, 18, 0.15)');
  vig.addColorStop(1, 'rgba(6, 10, 18, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function drawCastingCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 0.68 + 0.32 * Math.sin(progress * 30);
  ctx.strokeStyle = `rgba(174, 142, 255, ${pulse})`;
  ctx.fillStyle = 'rgba(112, 70, 238, 0.24)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 96, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 224, 146, ${pulse * 0.85})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 68, 20, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function draw3DSoldierActor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  drawPx: number,
  facingSign: 1 | -1,
  spriteImg: HTMLImageElement | null,
  isMounted: boolean,
  primary: string,
  accent: string,
  fallAmount: number,
  isStandardBearer: boolean,
  progress: number,
  seed: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // 접지 그림자 (쓰러지기 전에 고정)
  ctx.fillStyle = 'rgba(4, 8, 14, 0.46)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    2,
    drawPx * (isMounted ? 0.36 : 0.26),
    drawPx * 0.095,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.scale(facingSign, 1);

  if (fallAmount > 0) {
    ctx.globalAlpha = Math.max(0.28, 1 - fallAmount * 0.62);
    ctx.rotate(-Math.PI * 0.46 * fallAmount);
    ctx.translate(0, drawPx * 0.12 * fallAmount);
  } else {
    const bob = Math.sin(progress * (isMounted ? 36 : 26) + seed) * (isMounted ? 3.2 : 1.7);
    ctx.translate(0, bob);
  }

  // 대대 군기수: 창끝 장식·금테·중앙 세력 문장이 수놓인 펄럭이는 군기
  if (isStandardBearer && fallAmount < 0.35) {
    const wave = Math.sin(progress * 24 + seed) * 3.8;
    const poleX = -drawPx * 0.14;
    const poleH = drawPx * 1.18;
    ctx.strokeStyle = '#e7c672';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(poleX, 0);
    ctx.lineTo(poleX, -poleH - 5);
    ctx.stroke();

    // 창끝 금장 스피어 장식
    ctx.fillStyle = '#ffe596';
    ctx.beginPath();
    ctx.moveTo(poleX, -poleH - 11);
    ctx.lineTo(poleX - 3.2, -poleH - 4);
    ctx.lineTo(poleX + 3.2, -poleH - 4);
    ctx.closePath();
    ctx.fill();

    // 깃발 음영 그라데이션
    const flagW = drawPx * 0.56;
    const flagGrad = ctx.createLinearGradient(
      poleX,
      -poleH,
      poleX - flagW,
      -poleH + 24
    );
    flagGrad.addColorStop(0, primary);
    flagGrad.addColorStop(0.55, primary);
    flagGrad.addColorStop(1, 'rgba(10, 14, 24, 0.88)');

    ctx.fillStyle = flagGrad;
    ctx.strokeStyle = '#f2d282';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(poleX, -poleH);
    ctx.quadraticCurveTo(
      poleX - flagW * 0.52,
      -poleH + 4 + wave,
      poleX - flagW,
      -poleH + 7
    );
    ctx.lineTo(poleX - flagW * 0.9, -poleH + 17 + wave * 0.45);
    ctx.lineTo(poleX - flagW, -poleH + 26);
    ctx.quadraticCurveTo(
      poleX - flagW * 0.48,
      -poleH + 22 + wave,
      poleX,
      -poleH + 24
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 중앙 세력 금장 다이아몬드 문장
    const emX = poleX - flagW * 0.45;
    const emY = -poleH + 13 + wave * 0.5;
    ctx.fillStyle = accent;
    ctx.strokeStyle = '#fff0b8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(emX, emY - 5);
    ctx.lineTo(emX + 5.5, emY);
    ctx.lineTo(emX, emY + 5);
    ctx.lineTo(emX - 5.5, emY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 256×256 3D 프리렌더링 병사 스프라이트
  if (spriteImg) {
    ctx.drawImage(
      spriteImg,
      -drawPx / 2,
      -drawPx * 0.94,
      drawPx,
      drawPx
    );
  } else {
    ctx.fillStyle = primary;
    ctx.fillRect(-drawPx * 0.16, -drawPx * 0.65, drawPx * 0.32, drawPx * 0.65);
  }

  ctx.restore();
}

function drawGunfireEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  isVolley: boolean,
  shooters: SoldierActor[]
): void {
  const waves = isVolley ? [0.14, 0.31, 0.48] : [0.18, 0.4];

  for (const start of waves) {
    const dt = progress - start;
    if (dt < 0 || dt > 0.42) continue;

    // 총구 섬광 (Muzzle Flash)
    if (dt < 0.09) {
      for (let i = 0; i < shooters.length; i += isVolley ? 1 : 2) {
        const s = shooters[i];
        const fx = s.baseX * w + 28;
        const fy = s.baseY * h - 28;
        const rad = isVolley ? 14 : 9;
        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, rad);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, '#ffe27d');
        g.addColorStop(1, 'rgba(255, 130, 35, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 탄환 궤적
    if (dt < 0.16) {
      const t = dt / 0.16;
      ctx.strokeStyle = 'rgba(255, 240, 170, 0.85)';
      ctx.lineWidth = isVolley ? 2.4 : 1.7;
      for (let i = 0; i < (isVolley ? 16 : 8); i++) {
        const sy = h * (0.52 + (i % 8) * 0.052);
        const sx = w * (0.28 + t * 0.48);
        ctx.beginPath();
        ctx.moveTo(sx - 38, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }

    // 다층 볼류메트릭 흑색화약 연기
    const alpha = Math.max(0, 0.52 * (1 - dt / 0.42));
    for (let i = 0; i < (isVolley ? 14 : 7); i++) {
      const cx = w * 0.34 + dt * 76 + (i % 4) * 18;
      const cy = h * (0.52 + (i / 14) * 0.32) - dt * 28;
      const rad = 18 + dt * 52;
      const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      sg.addColorStop(0, `rgba(242, 245, 250, ${alpha})`);
      sg.addColorStop(0.6, `rgba(205, 212, 222, ${alpha * 0.55})`);
      sg.addColorStop(1, 'rgba(180, 188, 200, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMeleeSlashArcs(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  if (progress < 0.28 || progress > 0.78) return;
  const localT = (progress - 0.28) / 0.5;
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const cx = w * (0.5 + Math.sin(i * 2.1) * 0.11);
    const cy = h * (0.54 + (i / 7) * 0.3);
    const rad = 18 + Math.sin(localT * Math.PI * 3 + i) * 12;
    ctx.strokeStyle = i % 2 === 0 ? '#fff4ae' : '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI * 0.42, Math.PI * 0.46);
    ctx.stroke();

    // 금속 격돌 불꽃 스파크
    for (let s = 0; s < 4; s++) {
      const ang = i * 1.3 + s * 1.7 + localT * 6;
      const dist = 8 + localT * 28;
      ctx.fillStyle = s === 0 ? '#ffffff' : '#ffcf6b';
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
  progress: number
): void {
  // 시차를 두고 포물선으로 날아가는 5발의 흑색화약 척탄 + 연기 꼬리 + 도화선 스파크
  const specs = [
    { start: 0.06, end: 0.4, sx: 0.26, sy: 0.62, ex: 0.67, ey: 0.62, arc: 0.28 },
    { start: 0.1, end: 0.45, sx: 0.29, sy: 0.68, ex: 0.76, ey: 0.7, arc: 0.33 },
    { start: 0.14, end: 0.48, sx: 0.24, sy: 0.72, ex: 0.72, ey: 0.79, arc: 0.26 },
    { start: 0.08, end: 0.43, sx: 0.31, sy: 0.6, ex: 0.81, ey: 0.61, arc: 0.35 },
    { start: 0.17, end: 0.51, sx: 0.28, sy: 0.66, ex: 0.74, ey: 0.66, arc: 0.3 },
  ];

  ctx.save();
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    if (progress < sp.start || progress > sp.end) continue;
    const t = (progress - sp.start) / (sp.end - sp.start);
    const gx = w * (sp.sx + (sp.ex - sp.sx) * t);
    const gy = h * (sp.sy + (sp.ey - sp.sy) * t - Math.sin(t * Math.PI) * sp.arc);

    // 포물선 연기 꼬리 (5개의 잔상)
    for (let tr = 1; tr <= 5; tr++) {
      const pt = Math.max(0, t - tr * 0.038);
      const tx = w * (sp.sx + (sp.ex - sp.sx) * pt);
      const ty =
        h * (sp.sy + (sp.ey - sp.sy) * pt - Math.sin(pt * Math.PI) * sp.arc);
      ctx.fillStyle = `rgba(218, 224, 232, ${0.32 - tr * 0.055})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 2.2 + tr * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 입체 철제 수류탄 몸체 + 광택 하이라이트
    const bodyGrad = ctx.createRadialGradient(gx - 2, gy - 2, 1, gx, gy, 5.5);
    bodyGrad.addColorStop(0, '#6a7482');
    bodyGrad.addColorStop(0.55, '#252b34');
    bodyGrad.addColorStop(1, '#0b0e14');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // 도화선 불꽃 글로우 + 스파크
    const fx = gx - 4;
    const fy = gy - 4.5;
    const sparkGrad = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 8.5);
    sparkGrad.addColorStop(0, '#ffffff');
    sparkGrad.addColorStop(0.4, '#ffd75e');
    sparkGrad.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = sparkGrad;
    ctx.beginPath();
    ctx.arc(fx, fy, 8.5, 0, Math.PI * 2);
    ctx.fill();

    for (let s = 0; s < 3; s++) {
      const ang = progress * 35 + i * 2 + s * 2.1;
      ctx.fillStyle = s === 0 ? '#fff7c4' : '#ff9838';
      ctx.beginPath();
      ctx.arc(
        fx + Math.cos(ang) * 5.5,
        fy + Math.sin(ang) * 5.5,
        1.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();

  if (progress >= 0.39 && progress <= 0.89) {
    const et = (progress - 0.39) / 0.5;
    const bursts = [
      { x: 0.67, y: 0.62, delay: 0 },
      { x: 0.76, y: 0.7, delay: 0.08 },
      { x: 0.72, y: 0.79, delay: 0.14 },
      { x: 0.81, y: 0.61, delay: 0.05 },
      { x: 0.74, y: 0.66, delay: 0.19 },
    ];
    for (const b of bursts) {
      const bt = clamp01((et - b.delay) / (1 - b.delay));
      if (bt <= 0) continue;
      const rad = (26 + bt * 76) * (1 - bt * 0.25);
      const alpha = Math.max(0, 1 - bt);
      const g = ctx.createRadialGradient(
        w * b.x,
        h * b.y,
        4,
        w * b.x,
        h * b.y,
        rad
      );
      g.addColorStop(0, `rgba(255, 254, 224, ${alpha})`);
      g.addColorStop(0.4, `rgba(255, 138, 38, ${alpha * 0.94})`);
      g.addColorStop(1, 'rgba(180, 32, 18, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w * b.x, h * b.y, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 218, 132, ${alpha * 0.75})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(
        w * b.x,
        h * b.y + 10,
        rad * 1.18,
        rad * 0.42,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  }
}

function drawMagicBeamStrike(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  if (progress < 0.24 || progress > 0.89) return;
  const t = (progress - 0.24) / 0.65;
  const alpha = t < 0.72 ? 1 : (1 - t) / 0.28;

  ctx.save();
  // 마법 발동 시 하늘 암전 비네팅
  ctx.fillStyle = `rgba(12, 6, 30, ${alpha * 0.42})`;
  ctx.fillRect(0, 0, w, h);

  const beamH = 46 + Math.sin(t * 28) * 12;
  const grad = ctx.createLinearGradient(
    0,
    h * 0.64 - beamH,
    0,
    h * 0.64 + beamH
  );
  grad.addColorStop(0, 'rgba(92, 128, 255, 0)');
  grad.addColorStop(0.28, `rgba(142, 102, 255, ${alpha * 0.9})`);
  grad.addColorStop(0.5, `rgba(246, 252, 255, ${alpha})`);
  grad.addColorStop(0.72, `rgba(142, 102, 255, ${alpha * 0.9})`);
  grad.addColorStop(1, 'rgba(92, 128, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(w * 0.24, h * 0.64 - beamH, w * 0.56, beamH * 2);

  const orbR = 52 + t * 68;
  const orb = ctx.createRadialGradient(
    w * 0.75,
    h * 0.66,
    6,
    w * 0.75,
    h * 0.66,
    orbR
  );
  orb.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  orb.addColorStop(0.45, `rgba(146, 204, 255, ${alpha * 0.88})`);
  orb.addColorStop(1, 'rgba(104, 52, 224, 0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.66, orbR, 0, Math.PI * 2);
  ctx.fill();

  // 이중 룬 충격파 고리
  ctx.strokeStyle = `rgba(232, 188, 255, ${alpha * 0.85})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(w * 0.75, h * 0.72, orbR * 1.15, orbR * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 226, 152, ${alpha * 0.7})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(w * 0.75, h * 0.72, orbR * 0.82, orbR * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCounterEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  isMelee: boolean,
  defenders: SoldierActor[]
): void {
  const dt = (progress - 0.48) / 0.36;
  ctx.save();
  if (isMelee) {
    // 백병 반격 검격 스파크 (좌측 공격군 전열 쪽으로 튕겨나가는 푸른/황금 섬광)
    for (let i = 0; i < 5; i++) {
      const cx = w * (0.44 + Math.sin(i * 1.9) * 0.08);
      const cy = h * (0.56 + (i / 5) * 0.28);
      const rad = 14 + Math.sin(dt * Math.PI * 2 + i) * 9;
      ctx.strokeStyle = i % 2 === 0 ? '#9ed4ff' : '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, Math.PI * 0.62, Math.PI * 1.42);
      ctx.stroke();
    }
  } else {
    // 방어군 사격 반격: 우측→좌측 총구 섬광 + 역방향 탄환 궤적 + 반격 화약 연기
    if (dt < 0.25) {
      for (let i = 0; i < defenders.length; i += 2) {
        const s = defenders[i];
        const fx = s.baseX * w - 24;
        const fy = s.baseY * h - 26;
        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, 10);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, '#ffd478');
        g.addColorStop(1, 'rgba(255, 118, 30, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (dt < 0.45) {
      const bt = dt / 0.45;
      ctx.strokeStyle = 'rgba(255, 224, 152, 0.8)';
      ctx.lineWidth = 1.7;
      for (let i = 0; i < 8; i++) {
        const sy = h * (0.54 + (i % 6) * 0.055);
        const sx = w * (0.72 - bt * 0.48);
        ctx.beginPath();
        ctx.moveTo(sx + 34, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }
    const alpha = Math.max(0, 0.36 * (1 - dt));
    for (let i = 0; i < 6; i++) {
      const cx = w * 0.66 - dt * 52 - (i % 3) * 16;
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
  const t = (progress - 0.36) / 0.32;
  const alpha = Math.sin(t * Math.PI) * (isRear ? 0.85 : 0.62);
  if (alpha <= 0.02) return;

  const cx = w * 0.74;
  const cy = h * 0.68;
  ctx.save();
  // 충격파 링
  ctx.strokeStyle = isRear
    ? `rgba(255, 96, 108, ${alpha})`
    : `rgba(255, 214, 102, ${alpha})`;
  ctx.lineWidth = isRear ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 34 + t * 92, 16 + t * 38, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 방사형 집중 속도선 (OVA 크리티컬 컷인 감성)
  ctx.strokeStyle = isRear
    ? `rgba(255, 226, 178, ${alpha * 0.75})`
    : `rgba(255, 242, 188, ${alpha * 0.6})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const r0 = 36 + t * 28;
    const r1 = 84 + t * 66;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.65);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.65);
    ctx.stroke();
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
    ctx.strokeStyle = 'rgba(186, 218, 250, 0.36)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 64; i++) {
      const rx = ((i * 39 + progress * 480) % (w + 60)) - 30;
      const ry = ((i * 53 + progress * 920) % (h + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 22);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(240, 248, 255, 0.74)';
    for (let i = 0; i < 60; i++) {
      const sx =
        ((i * 43 + Math.sin(progress * 10 + i) * 28) % (w + 40)) - 20;
      const sy = ((i * 37 + progress * 240) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3) * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'fog') {
    ctx.fillStyle = 'rgba(195, 206, 225, 0.12)';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
