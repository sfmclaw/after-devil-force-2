import { FACTION_META } from '../engine/constants';
import type { CombatResult, Formation, UnitClass } from '../engine/types';

interface SoldierActor {
  baseX: number;
  baseY: number;
  seed: number;
  isStandardBearer: boolean;
}

/**
 * 시네마틱 2.5D 대대 전투 컷씬 렌더러 (업그레이드 버전)
 * - 지형+날씨 연동 배경(설산 눈보라, 우천 철교+번개, 삼림, 성채 석벽, 유적 석주)
 * - 대대 군기수(펄럭이는 진영 깃발) + 고디테일 입체 병사(샤코 군모·깃털·크로스벨트·철갑 방패·기마 질주 다리)
 * - 다층 화약 연기, 돌격 먼지구름, 초승달 검격 아크, 척탄 연쇄 충격파, 마법진 광선, 실시간 플로팅 피해 팝업
 */
export class BattleCutsceneRenderer {
  private result: CombatResult;
  private leftSoldiers: SoldierActor[];
  private rightSoldiers: SoldierActor[];

  constructor(result: CombatResult) {
    this.result = result;
    const leftCount = computeActorCount(result.attackerClass, result.attackerTroopsBefore);
    const rightCount = computeActorCount(result.defenderClass, result.defenderTroopsBefore);

    this.leftSoldiers = createFormationActors(leftCount, result.attackerFormation, 'left');
    this.rightSoldiers = createFormationActors(rightCount, result.defenderFormation, 'right');
  }

  public render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    progress: number
  ): void {
    const r = this.result;

    // 충격 화면 흔들림
    let shakeX = 0;
    let shakeY = 0;
    if (progress > 0.38 && progress < 0.74) {
      const intensity =
        r.actionType === 'magic'
          ? 8.5
          : r.actionType === 'grenade'
            ? 7
            : r.actionType === 'volley'
              ? 4.2
              : 2.8;
      shakeX = Math.sin(progress * 190) * intensity;
      shakeY = Math.cos(progress * 220) * intensity * 0.6;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1) 지형·날씨 연동 시네마틱 배경
    drawCinematicBackdrop(ctx, w, h, r.terrain, r.weather, progress);

    // 2) 피해 진행률
    const hitT = clamp01((progress - 0.42) / 0.38);
    const defKillRatio =
      r.defenderTroopsBefore > 0
        ? (r.defenderTroopsBefore - r.defenderTroopsAfter) / r.defenderTroopsBefore
        : 0;
    const atkKillRatio =
      r.attackerTroopsBefore > 0
        ? (r.attackerTroopsBefore - r.attackerTroopsAfter) / r.attackerTroopsBefore
        : 0;

    const rightDeadCount = Math.round(this.rightSoldiers.length * defKillRatio * hitT);
    const leftDeadCount = Math.round(
      this.leftSoldiers.length * atkKillRatio * clamp01((progress - 0.58) / 0.3)
    );

    const chargeProgress =
      r.actionType === 'melee'
        ? Math.sin(clamp01((progress - 0.1) / 0.55) * Math.PI) * 0.31
        : r.actionType === 'grenade'
          ? Math.sin(clamp01((progress - 0.08) / 0.46) * Math.PI) * 0.19
          : 0;

    const atkFaction = FACTION_META[r.attackerFaction];
    const defFaction = FACTION_META[r.defenderFaction];

    // 3) 돌격 시 말발굽/군화 먼지구름
    if (chargeProgress > 0.04) {
      ctx.save();
      ctx.fillStyle = 'rgba(205, 192, 168, 0.24)';
      for (let i = 0; i < 8; i++) {
        const dx = w * (0.2 + chargeProgress * 0.85 - i * 0.025);
        const dy = h * (0.56 + (i % 4) * 0.075);
        ctx.beginPath();
        ctx.ellipse(dx, dy, 18 + chargeProgress * 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4) 마법 시전 회전 마법진
    if (r.actionType === 'magic' && progress < 0.72) {
      drawCastingCircle(ctx, w * 0.23, h * 0.67, progress);
    }

    // 5) 깊이순 병사 + 군기수 렌더링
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
        fallAmount: dead ? clamp01((progress - 0.58) * 4) : 0,
      });
    });
    this.rightSoldiers.forEach((actor, idx) => {
      const dead = idx < rightDeadCount;
      renderList.push({
        side: 'right',
        actor,
        dead,
        fallAmount: dead ? clamp01((progress - 0.42) * 3.5) : 0,
      });
    });
    renderList.sort((a, b) => a.actor.baseY - b.actor.baseY);

    for (const item of renderList) {
      const isLeft = item.side === 'left';
      const unitClass = isLeft ? r.attackerClass : r.defenderClass;
      const primary = isLeft ? atkFaction.primaryColor : defFaction.primaryColor;
      const accent = isLeft ? atkFaction.accentColor : defFaction.accentColor;

      const xRatio = isLeft
        ? item.actor.baseX + chargeProgress
        : item.actor.baseX - (r.counterOccurred ? chargeProgress * 0.45 : 0);
      const sx = xRatio * w;
      const sy = item.actor.baseY * h;
      const scale = 0.8 + (item.actor.baseY - 0.48) * 0.92;

      drawHighDetailSoldier(
        ctx,
        sx,
        sy,
        scale,
        isLeft ? 1 : -1,
        unitClass,
        primary,
        accent,
        item.fallAmount,
        item.actor.isStandardBearer,
        progress,
        item.actor.seed
      );
    }

    // 6) 전투별 화력·검격·폭발·마법 연출
    if (r.actionType === 'fire' || r.actionType === 'volley') {
      drawGunfireEffects(ctx, w, h, progress, r.actionType === 'volley', this.leftSoldiers);
    } else if (r.actionType === 'melee') {
      drawMeleeSlashArcs(ctx, w, h, progress);
    } else if (r.actionType === 'grenade') {
      drawGrenadeBarrage(ctx, w, h, progress);
    } else if (r.actionType === 'magic') {
      drawMagicBeamStrike(ctx, w, h, progress);
    }

    // 7) 실시간 플로팅 피해·사기 숫자 팝업
    if (progress > 0.46) {
      const pt = clamp01((progress - 0.46) / 0.54);
      const defTroopLoss = r.defenderTroopsBefore - r.defenderTroopsAfter;
      const defMoraleLoss = r.defenderMoraleBefore - r.defenderMoraleAfter;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = pt < 0.8 ? 1 : (1 - pt) / 0.2;

      const popY = h * 0.42 - pt * 26;
      ctx.font = '900 22px "Noto Sans KR", sans-serif';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(8, 12, 18, 0.94)';
      const mainText = r.defenderDestroyed
        ? `괴멸! -${defTroopLoss}`
        : `병력 -${defTroopLoss}`;
      ctx.strokeText(mainText, w * 0.74, popY);
      ctx.fillStyle = r.defenderDestroyed ? '#ff5460' : '#ff9c9c';
      ctx.fillText(mainText, w * 0.74, popY);

      if (defMoraleLoss > 0) {
        ctx.font = '800 15px "Noto Sans KR", sans-serif';
        ctx.strokeText(`사기 -${defMoraleLoss}`, w * 0.74, popY + 22);
        ctx.fillStyle = '#ffe17a';
        ctx.fillText(`사기 -${defMoraleLoss}`, w * 0.74, popY + 22);
      }

      if (r.counterOccurred && progress > 0.62) {
        const atkLoss = r.attackerTroopsBefore - r.attackerTroopsAfter;
        if (atkLoss > 0) {
          ctx.font = '800 16px "Noto Sans KR", sans-serif';
          ctx.strokeText(`반격 -${atkLoss}`, w * 0.26, popY + 12);
          ctx.fillStyle = '#ffb480';
          ctx.fillText(`반격 -${atkLoss}`, w * 0.26, popY + 12);
        }
      }
      ctx.restore();
    }

    // 8) 날씨 효과(비·눈)
    drawCutsceneWeather(ctx, w, h, r.weather, progress);

    ctx.restore();
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function computeActorCount(unitClass: UnitClass, troops: number): number {
  if (unitClass === 'mage') return Math.min(10, Math.max(5, Math.ceil(troops / 25)));
  return Math.min(28, Math.max(12, Math.round(troops / 40)));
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
    let rx = 0;
    let ry = 0;

    if (formation === 'line') {
      const row = i % 2;
      const col = Math.floor(i / 2);
      const cols = Math.ceil(count / 2);
      rx = (row - 0.5) * 0.055 * dir;
      ry = ((col + 0.5) / cols - 0.5) * 0.39;
    } else if (formation === 'column') {
      const cols = Math.ceil(count / 4);
      const col = Math.floor(i / 4);
      const row = i % 4;
      rx = ((col + 0.5) / cols - 0.5) * 0.24 * dir;
      ry = (row - 1.5) * 0.06;
    } else if (formation === 'skirmish') {
      const angle = i * 2.39996;
      const rad = Math.sqrt((i + 1) / count);
      rx = Math.cos(angle) * rad * 0.14;
      ry = Math.sin(angle) * rad * 0.21;
    } else if (formation === 'wedge') {
      const tier = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
      const posInTier = i - (tier * (tier + 1)) / 2;
      rx = (0.11 - tier * 0.036) * dir;
      ry = (posInTier - tier * 0.5) * 0.056;
    } else {
      const cols = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / cols);
      const c = i % cols;
      const r = Math.floor(i / cols);
      rx = ((c + 0.5) / cols - 0.5) * 0.17 * dir;
      ry = ((r + 0.5) / rows - 0.5) * 0.26;
    }

    actors.push({
      baseX: centerX + rx,
      baseY: 0.67 + ry,
      seed: (i * 31 + 7) % 100,
      isStandardBearer: i === flagIndex,
    });
  }
  return actors;
}

function drawCinematicBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  terrain: CombatResult['terrain'],
  weather: CombatResult['weather'],
  progress: number
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  if (weather === 'rain') {
    skyGrad.addColorStop(0, '#0f1622');
    skyGrad.addColorStop(1, '#3b4d61');
  } else if (terrain === 'snow') {
    skyGrad.addColorStop(0, '#1a2a3e');
    skyGrad.addColorStop(1, '#6f89a6');
  } else if (terrain === 'wasteland') {
    skyGrad.addColorStop(0, '#241826');
    skyGrad.addColorStop(1, '#855846');
  } else {
    skyGrad.addColorStop(0, '#132136');
    skyGrad.addColorStop(1, '#54708a');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.46);

  // 우천 시 번개 섬광
  if (weather === 'rain' && progress > 0.18 && progress < 0.23) {
    ctx.fillStyle = 'rgba(220, 238, 255, 0.25)';
    ctx.fillRect(0, 0, w, h * 0.45);
  }

  // 원경 산맥
  ctx.fillStyle = 'rgba(18, 28, 42, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.45);
  ctx.lineTo(w * 0.15, h * 0.28);
  ctx.lineTo(w * 0.32, h * 0.38);
  ctx.lineTo(w * 0.54, h * 0.23);
  ctx.lineTo(w * 0.76, h * 0.36);
  ctx.lineTo(w, h * 0.27);
  ctx.lineTo(w, h * 0.45);
  ctx.closePath();
  ctx.fill();

  // 지형별 배경 건축물/숲 실루엣
  if (terrain === 'castle') {
    ctx.fillStyle = '#2a313d';
    ctx.fillRect(w * 0.58, h * 0.19, w * 0.36, h * 0.26);
    for (let x = w * 0.58; x < w * 0.94; x += 26) {
      ctx.fillRect(x, h * 0.16, 14, 14);
    }
  } else if (terrain === 'forest') {
    ctx.fillStyle = '#182e1e';
    for (let i = 0; i < 14; i++) {
      const tx = (i / 13) * w;
      const th = 36 + (i % 3) * 16;
      ctx.beginPath();
      ctx.moveTo(tx, h * 0.44 - th);
      ctx.lineTo(tx + 24, h * 0.45);
      ctx.lineTo(tx - 24, h * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  } else if (terrain === 'bridge') {
    ctx.strokeStyle = '#535f70';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.41);
    ctx.lineTo(w, h * 0.41);
    ctx.stroke();
    for (let x = 24; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, h * 0.41);
      ctx.lineTo(x, h * 0.46);
      ctx.stroke();
    }
  } else if (terrain === 'wasteland') {
    ctx.fillStyle = '#332b2e';
    ctx.fillRect(w * 0.12, h * 0.24, 18, h * 0.21);
    ctx.fillRect(w * 0.82, h * 0.21, 20, h * 0.24);
  }

  // 전장 바닥
  const groundGrad = ctx.createLinearGradient(0, h * 0.42, 0, h);
  if (terrain === 'snow') {
    groundGrad.addColorStop(0, '#b5c6d9');
    groundGrad.addColorStop(1, '#7a90a8');
  } else if (terrain === 'road' || terrain === 'bridge') {
    groundGrad.addColorStop(0, '#857054');
    groundGrad.addColorStop(1, '#524330');
  } else if (terrain === 'wasteland') {
    groundGrad.addColorStop(0, '#6e5e50');
    groundGrad.addColorStop(1, '#3d332a');
  } else if (terrain === 'castle') {
    groundGrad.addColorStop(0, '#727a87');
    groundGrad.addColorStop(1, '#414752');
  } else {
    groundGrad.addColorStop(0, '#496640');
    groundGrad.addColorStop(1, '#273a22');
  }
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, h * 0.43, w, h * 0.57);

  // 원근 전술선
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const gy = h * (0.43 + i * 0.11);
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
}

function drawCastingCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 0.65 + 0.35 * Math.sin(progress * 28);
  ctx.strokeStyle = `rgba(164, 134, 255, ${pulse})`;
  ctx.fillStyle = 'rgba(104, 68, 232, 0.2)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 78, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHighDetailSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  facingSign: 1 | -1,
  unitClass: UnitClass,
  primary: string,
  accent: string,
  fallAmount: number,
  isStandardBearer: boolean,
  progress: number,
  seed: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facingSign, scale);

  if (fallAmount > 0) {
    ctx.globalAlpha = 1 - fallAmount * 0.55;
    ctx.rotate(-Math.PI * 0.46 * fallAmount);
    ctx.translate(0, 7 * fallAmount);
  } else {
    const bob = Math.sin(progress * 28 + seed) * 1.5;
    ctx.translate(0, bob);
  }

  // 접지 그림자
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 대대 군기수 깃발
  if (isStandardBearer && fallAmount < 0.4) {
    const wave = Math.sin(progress * 22 + seed) * 3;
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(-4, -36);
    ctx.stroke();
    ctx.fillStyle = primary;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.quadraticCurveTo(-14, -34 + wave, -24, -32);
    ctx.lineTo(-22, -21);
    ctx.quadraticCurveTo(-13, -23 + wave, -4, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (unitClass === 'cavalry' || unitClass === 'dragoon') {
    const gallop = Math.sin(progress * 34 + seed) * 4;
    // 군마 몸통
    ctx.fillStyle = unitClass === 'dragoon' ? '#465369' : '#734628';
    ctx.beginPath();
    ctx.ellipse(0, -1, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // 말 목·머리·갈기
    ctx.fillRect(8, -12, 5.5, 10);
    ctx.fillRect(10, -13, 7, 4.5);
    // 질주하는 4개 다리
    ctx.strokeStyle = '#2d1c11';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(-11 - gallop, 11);
    ctx.moveTo(-4, 4);
    ctx.lineTo(-5 + gallop, 11);
    ctx.moveTo(6, 4);
    ctx.lineTo(9 + gallop, 11);
    ctx.moveTo(9, 4);
    ctx.lineTo(12 - gallop, 11);
    ctx.stroke();
    // 용기병 장갑판
    if (unitClass === 'dragoon') {
      ctx.fillStyle = '#cbd7e6';
      ctx.fillRect(-10, -6.5, 18, 4.5);
      ctx.fillStyle = '#c43b42';
      ctx.fillRect(-9, -6, 6, 4);
    }
    // 기수 상체 + 망토
    ctx.fillStyle = primary;
    ctx.fillRect(-4.5, -18, 9, 13);
    ctx.fillStyle = accent;
    ctx.fillRect(-4.5, -18, 9, 2.5);
    ctx.fillStyle = '#f0d4bc';
    ctx.beginPath();
    ctx.arc(0, -21, 3.8, 0, Math.PI * 2);
    ctx.fill();
    // 투구 + 깃털
    ctx.fillStyle = unitClass === 'dragoon' ? '#cad6e6' : primary;
    ctx.fillRect(-4.2, -25, 8.4, 3.5);
    ctx.fillStyle = '#e8c468';
    ctx.fillRect(-2, -28, 3, 3.5);
    // 기병총/검
    ctx.strokeStyle = '#e3ecf5';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(3, -13);
    ctx.lineTo(19, -16);
    ctx.stroke();
  } else if (unitClass === 'mage') {
    ctx.fillStyle = '#31235c';
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(8.5, 9);
    ctx.lineTo(-8.5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-5.5, -14, 11, 3.2);
    ctx.fillStyle = '#f2d6c0';
    ctx.beginPath();
    ctx.arc(0, -22, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e3c376';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(9, -23);
    ctx.lineTo(8, 9);
    ctx.stroke();
    ctx.fillStyle = '#9ce8ff';
    ctx.beginPath();
    ctx.arc(9, -25, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 보병 / 중보병
    ctx.fillStyle = '#1b222e';
    ctx.fillRect(-4.2, 0, 3.2, 10.5);
    ctx.fillRect(1, 0, 3.2, 10.5);

    ctx.fillStyle = primary;
    ctx.fillRect(-5.5, -14.5, 11, 15.5);
    // 하얀 X자 탄띠
    ctx.strokeStyle = '#e8edf5';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4.5, -13);
    ctx.lineTo(4.5, -2);
    ctx.moveTo(4.5, -13);
    ctx.lineTo(-4.5, -2);
    ctx.stroke();

    if (unitClass === 'heavy_infantry') {
      ctx.fillStyle = '#c8d5e6';
      ctx.fillRect(-6, -13.5, 12, 8.5);
      ctx.fillStyle = accent;
      ctx.fillRect(4, -14, 5, 15);
      ctx.strokeStyle = '#141a24';
      ctx.lineWidth = 1;
      ctx.strokeRect(4, -14, 5, 15);
    }

    ctx.fillStyle = '#f0d4bc';
    ctx.beginPath();
    ctx.arc(0, -18.5, 4, 0, Math.PI * 2);
    ctx.fill();
    // 샤코 군모 + 깃털
    ctx.fillStyle = '#192230';
    ctx.fillRect(-4.8, -24.5, 9.6, 5);
    ctx.fillStyle = accent;
    ctx.fillRect(-1.5, -27.5, 3, 3.5);

    // 머스킷 소총 + 총검
    ctx.strokeStyle = '#6e4d30';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-1, -9);
    ctx.lineTo(13, -11);
    ctx.stroke();
    ctx.strokeStyle = '#e2eaf2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(12, -11);
    ctx.lineTo(22, -12.5);
    ctx.stroke();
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
  const waves = isVolley ? [0.14, 0.32, 0.5] : [0.2, 0.42];

  for (const start of waves) {
    const dt = progress - start;
    if (dt < 0 || dt > 0.38) continue;

    if (dt < 0.09) {
      for (let i = 0; i < shooters.length; i += isVolley ? 1 : 2) {
        const s = shooters[i];
        const fx = s.baseX * w + 20;
        const fy = s.baseY * h - 10;
        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, isVolley ? 10 : 7);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, '#ffdf78');
        g.addColorStop(1, 'rgba(255, 130, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, isVolley ? 10 : 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (dt < 0.16) {
      const t = dt / 0.16;
      ctx.strokeStyle = 'rgba(255, 236, 158, 0.78)';
      ctx.lineWidth = isVolley ? 2.2 : 1.5;
      for (let i = 0; i < (isVolley ? 14 : 7); i++) {
        const sy = h * (0.5 + (i % 7) * 0.055);
        const sx = w * (0.28 + t * 0.48);
        ctx.beginPath();
        ctx.moveTo(sx - 32, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }

    const alpha = Math.max(0, 0.45 * (1 - dt / 0.38));
    ctx.fillStyle = `rgba(232, 236, 242, ${alpha})`;
    for (let i = 0; i < (isVolley ? 10 : 6); i++) {
      const cx = w * 0.34 + dt * 62 + (i % 3) * 16;
      const cy = h * (0.52 + (i / 10) * 0.3) - dt * 20;
      ctx.beginPath();
      ctx.arc(cx, cy, 13 + dt * 45, 0, Math.PI * 2);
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
  if (progress < 0.3 || progress > 0.78) return;
  const localT = (progress - 0.3) / 0.48;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cx = w * (0.5 + Math.sin(i * 2.1) * 0.1);
    const cy = h * (0.52 + (i / 6) * 0.28);
    const rad = 16 + Math.sin(localT * Math.PI * 3 + i) * 10;
    ctx.strokeStyle = i % 2 === 0 ? '#fff2a6' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI * 0.4, Math.PI * 0.45);
    ctx.stroke();

    // 금속 격돌 불꽃 스파크
    for (let s = 0; s < 3; s++) {
      const ang = (i * 1.3 + s * 2.1) + localT * 5;
      const dist = 6 + localT * 24;
      ctx.fillStyle = s === 0 ? '#ffffff' : '#ffcf6b';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 1.8, 0, Math.PI * 2);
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
  if (progress >= 0.1 && progress <= 0.44) {
    const t = (progress - 0.1) / 0.34;
    for (let i = 0; i < 5; i++) {
      const gx = w * (0.28 + t * (0.45 + i * 0.025));
      const gy = h * (0.64 - Math.sin(t * Math.PI) * 0.3 + (i - 2) * 0.03);
      ctx.fillStyle = '#202630';
      ctx.beginPath();
      ctx.arc(gx, gy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffbe4d';
      ctx.beginPath();
      ctx.arc(gx - 4, gy - 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (progress >= 0.4 && progress <= 0.88) {
    const et = (progress - 0.4) / 0.48;
    const bursts = [
      { x: 0.67, y: 0.59 },
      { x: 0.76, y: 0.67 },
      { x: 0.72, y: 0.75 },
      { x: 0.81, y: 0.58 },
    ];
    for (const b of bursts) {
      const rad = (26 + et * 64) * (1 - et * 0.28);
      const alpha = Math.max(0, 1 - et);
      const g = ctx.createRadialGradient(
        w * b.x,
        h * b.y,
        4,
        w * b.x,
        h * b.y,
        rad
      );
      g.addColorStop(0, `rgba(255, 252, 212, ${alpha})`);
      g.addColorStop(0.42, `rgba(255, 134, 36, ${alpha * 0.92})`);
      g.addColorStop(1, 'rgba(180, 32, 18, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w * b.x, h * b.y, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 210, 120, ${alpha * 0.7})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(w * b.x, h * b.y + 8, rad * 1.15, rad * 0.42, 0, 0, Math.PI * 2);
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
  if (progress < 0.24 || progress > 0.88) return;
  const t = (progress - 0.24) / 0.64;
  const alpha = t < 0.72 ? 1 : (1 - t) / 0.28;

  // 마법 발동 시 하늘 암전 비네팅
  ctx.save();
  ctx.fillStyle = `rgba(14, 8, 32, ${alpha * 0.36})`;
  ctx.fillRect(0, 0, w, h);

  const beamH = 42 + Math.sin(t * 28) * 11;
  const grad = ctx.createLinearGradient(0, h * 0.62 - beamH, 0, h * 0.62 + beamH);
  grad.addColorStop(0, 'rgba(92, 128, 255, 0)');
  grad.addColorStop(0.28, `rgba(136, 98, 255, ${alpha * 0.88})`);
  grad.addColorStop(0.5, `rgba(242, 250, 255, ${alpha})`);
  grad.addColorStop(0.72, `rgba(136, 98, 255, ${alpha * 0.88})`);
  grad.addColorStop(1, 'rgba(92, 128, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(w * 0.23, h * 0.62 - beamH, w * 0.58, beamH * 2);

  const orbR = 48 + t * 62;
  const orb = ctx.createRadialGradient(w * 0.75, h * 0.64, 6, w * 0.75, h * 0.64, orbR);
  orb.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  orb.addColorStop(0.45, `rgba(138, 198, 255, ${alpha * 0.85})`);
  orb.addColorStop(1, 'rgba(104, 52, 224, 0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.64, orbR, 0, Math.PI * 2);
  ctx.fill();

  // 이중 룬 충격파 고리
  ctx.strokeStyle = `rgba(224, 178, 255, ${alpha * 0.78})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(w * 0.75, h * 0.68, orbR * 1.12, orbR * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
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
    ctx.strokeStyle = 'rgba(185, 218, 248, 0.32)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) {
      const rx = ((i * 67 + progress * 240) % (w + 60)) - 30;
      const ry = ((i * 89 + progress * 720) % (h + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 20);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(240, 248, 255, 0.68)';
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 83 + progress * 90) % (w + 40)) - 20;
      const sy = ((i * 59 + progress * 210) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6 + (i % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
