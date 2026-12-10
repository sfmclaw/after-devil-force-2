import { FACTION_META } from '../engine/constants';
import type { CombatResult, Formation, UnitClass } from '../engine/types';

interface SoldierActor {
  baseX: number;
  baseY: number;
  depth: number;
  alive: boolean;
  fallProgress: number;
  seed: number;
}

/**
 * 원작의 백미인 "3D 모델링 병사들이 진형대로 움직이며 싸우는 대대 전투 컷씬" 2.5D Canvas 렌더러
 * - 좌측(공격자) vs 우측(방어자) 대대의 실제 진형·병종·병력 비율에 따라 다수의 입체 병사 정렬
 * - 일제사격(총구 화염·화약 연기), 백병전(종렬 돌격·충돌 스파크), 척탄(포물선 화염 폭발), 마법(마법진·광선 포격) 연출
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

  /** progress: 0.0 ~ 1.0 */
  public render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    progress: number
  ): void {
    const r = this.result;

    // 1) 화면 흔들림 (폭발/마법/백병 충돌 시)
    let shakeX = 0;
    let shakeY = 0;
    if (progress > 0.4 && progress < 0.72) {
      const intensity =
        r.actionType === 'magic'
          ? 7
          : r.actionType === 'grenade'
            ? 6
            : r.actionType === 'volley'
              ? 4
              : 2.5;
      shakeX = Math.sin(progress * 180) * intensity;
      shakeY = Math.cos(progress * 210) * intensity * 0.6;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 2) 지형 연동 2.5D 하늘 및 원근 전장 바닥
    drawBattlegroundBackdrop(ctx, w, h, r.terrain);

    // 3) 피해 진행률 계산 (0.42~0.85 구간에 걸쳐 병사 쓰러짐)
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
      this.leftSoldiers.length * atkKillRatio * clamp01((progress - 0.6) / 0.3)
    );

    // 4) 돌격 이동 오프셋 (백병전·척탄 시 전진)
    const chargeProgress =
      r.actionType === 'melee'
        ? Math.sin(clamp01((progress - 0.12) / 0.52) * Math.PI) * 0.3
        : r.actionType === 'grenade'
          ? Math.sin(clamp01((progress - 0.08) / 0.45) * Math.PI) * 0.18
          : 0;

    const atkFaction = FACTION_META[r.attackerFaction];
    const defFaction = FACTION_META[r.defenderFaction];

    // 5) 마법 포격 시 시전자 마법진
    if (r.actionType === 'magic' && progress < 0.65) {
      const glow = Math.sin(progress * Math.PI * 2);
      ctx.save();
      ctx.strokeStyle = `rgba(148, 120, 255, ${0.5 + glow * 0.3})`;
      ctx.fillStyle = 'rgba(108, 72, 235, 0.18)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(w * 0.24, h * 0.66, 70, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 6) 양 진영 병사 깊이순(Y 오름차순) 렌더링
    const renderList: Array<{
      side: 'left' | 'right';
      actor: SoldierActor;
      dead: boolean;
      idx: number;
    }> = [];

    this.leftSoldiers.forEach((actor, idx) => {
      renderList.push({ side: 'left', actor, dead: idx < leftDeadCount, idx });
    });
    this.rightSoldiers.forEach((actor, idx) => {
      renderList.push({ side: 'right', actor, dead: idx < rightDeadCount, idx });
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
      const scale = 0.78 + (item.actor.baseY - 0.48) * 0.9;

      draw3DStyleSoldier(
        ctx,
        sx,
        sy,
        scale,
        isLeft ? 1 : -1,
        unitClass,
        primary,
        accent,
        item.dead,
        progress,
        item.actor.seed
      );
    }

    // 7) 전투 종류별 화력/폭발/연기 이펙트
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
      drawMeleeSparks(ctx, w, h, progress);
    } else if (r.actionType === 'grenade') {
      drawGrenadeBarrage(ctx, w, h, progress);
    } else if (r.actionType === 'magic') {
      drawMagicBeamStrike(ctx, w, h, progress);
    }

    ctx.restore();
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function computeActorCount(unitClass: UnitClass, troops: number): number {
  if (unitClass === 'mage') return Math.min(10, Math.max(4, Math.ceil(troops / 25)));
  return Math.min(28, Math.max(10, Math.round(troops / 42)));
}

function createFormationActors(
  count: number,
  formation: Formation,
  side: 'left' | 'right'
): SoldierActor[] {
  const actors: SoldierActor[] = [];
  const centerX = side === 'left' ? 0.25 : 0.75;
  const dir = side === 'left' ? 1 : -1;

  for (let i = 0; i < count; i++) {
    let rx = 0;
    let ry = 0;

    if (formation === 'line') {
      // 횡렬: 2열로 길게 전개
      const row = i % 2;
      const col = Math.floor(i / 2);
      const cols = Math.ceil(count / 2);
      rx = (row - 0.5) * 0.055 * dir;
      ry = ((col + 0.5) / cols - 0.5) * 0.38;
    } else if (formation === 'column') {
      // 종렬: 전방으로 길고 좁게 밀집
      const cols = Math.ceil(count / 4);
      const col = Math.floor(i / 4);
      const row = i % 4;
      rx = ((col + 0.5) / cols - 0.5) * 0.24 * dir;
      ry = (row - 1.5) * 0.058;
    } else if (formation === 'skirmish') {
      // 산개: 넓고 불규칙하게 분산
      const angle = i * 2.39996;
      const rad = Math.sqrt((i + 1) / count);
      rx = Math.cos(angle) * rad * 0.14;
      ry = Math.sin(angle) * rad * 0.21;
    } else if (formation === 'wedge') {
      // 설형: 쐐기 삼각형
      const tier = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
      const posInTier = i - (tier * (tier + 1)) / 2;
      rx = (0.11 - tier * 0.036) * dir;
      ry = (posInTier - tier * 0.5) * 0.055;
    } else {
      // 방형: 정사각 밀집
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
      depth: 0.67 + ry,
      alive: true,
      fallProgress: 0,
      seed: (i * 31 + 7) % 100,
    });
  }
  return actors;
}

function drawBattlegroundBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  terrain: CombatResult['terrain']
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  if (terrain === 'snow') {
    skyGrad.addColorStop(0, '#1f2d40');
    skyGrad.addColorStop(1, '#637a96');
  } else if (terrain === 'wasteland') {
    skyGrad.addColorStop(0, '#2a1f24');
    skyGrad.addColorStop(1, '#755446');
  } else {
    skyGrad.addColorStop(0, '#16243a');
    skyGrad.addColorStop(1, '#4c657d');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.45);

  // 원경 산맥 실루엣
  ctx.fillStyle = 'rgba(20, 30, 44, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.45);
  ctx.lineTo(w * 0.16, h * 0.31);
  ctx.lineTo(w * 0.34, h * 0.39);
  ctx.lineTo(w * 0.55, h * 0.27);
  ctx.lineTo(w * 0.78, h * 0.37);
  ctx.lineTo(w, h * 0.3);
  ctx.lineTo(w, h * 0.45);
  ctx.closePath();
  ctx.fill();

  // 전장 바닥
  const groundGrad = ctx.createLinearGradient(0, h * 0.42, 0, h);
  if (terrain === 'snow') {
    groundGrad.addColorStop(0, '#a8b9cc');
    groundGrad.addColorStop(1, '#788ca3');
  } else if (terrain === 'road' || terrain === 'bridge') {
    groundGrad.addColorStop(0, '#7a684e');
    groundGrad.addColorStop(1, '#4f412f');
  } else if (terrain === 'wasteland') {
    groundGrad.addColorStop(0, '#695b4e');
    groundGrad.addColorStop(1, '#3d332a');
  } else if (terrain === 'castle') {
    groundGrad.addColorStop(0, '#6d7480');
    groundGrad.addColorStop(1, '#3d424b');
  } else {
    groundGrad.addColorStop(0, '#445e3c');
    groundGrad.addColorStop(1, '#263822');
  }
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, h * 0.42, w, h * 0.58);

  // 2.5D 원근 격자선 (1998년 3D 배틀 아레나 감성)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const gy = h * (0.42 + i * 0.11);
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
}

function draw3DStyleSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  facingSign: 1 | -1,
  unitClass: UnitClass,
  primary: string,
  accent: string,
  dead: boolean,
  progress: number,
  seed: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facingSign, scale);

  if (dead) {
    ctx.globalAlpha = 0.45;
    ctx.rotate(-Math.PI * 0.46);
    ctx.translate(0, 6);
  } else {
    const bob = Math.sin(progress * 26 + seed) * 1.4;
    ctx.translate(0, bob);
  }

  // 접지 그림자
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (unitClass === 'cavalry' || unitClass === 'dragoon') {
    // 입체 군마
    ctx.fillStyle = unitClass === 'dragoon' ? '#49566b' : '#6e4326';
    ctx.beginPath();
    ctx.ellipse(0, -1, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 말 머리·목
    ctx.fillRect(8, -11, 5, 9);
    ctx.fillRect(10, -12, 6, 4);
    // 말 다리
    ctx.strokeStyle = '#332014';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(-10, 11);
    ctx.moveTo(7, 4);
    ctx.lineTo(10, 11);
    ctx.stroke();
    // 용기병 장갑
    if (unitClass === 'dragoon') {
      ctx.fillStyle = '#c4d2e0';
      ctx.fillRect(-9, -6, 17, 4);
    }
    // 기수
    ctx.fillStyle = primary;
    ctx.fillRect(-4, -17, 8, 12);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -20, 4, 0, Math.PI * 2);
    ctx.fill();
    // 기병총/검
    ctx.strokeStyle = '#dde6f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(3, -12);
    ctx.lineTo(17, -15);
    ctx.stroke();
  } else if (unitClass === 'mage') {
    ctx.fillStyle = '#352661';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(8, 9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-5, -14, 10, 3);
    ctx.fillStyle = '#f2d5be';
    ctx.beginPath();
    ctx.arc(0, -21, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dec073';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -22);
    ctx.lineTo(7, 9);
    ctx.stroke();
    ctx.fillStyle = '#99e6ff';
    ctx.beginPath();
    ctx.arc(8, -24, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 보병 / 중보병
    ctx.fillStyle = '#1f2530';
    ctx.fillRect(-4, 0, 3, 10);
    ctx.fillRect(1, 0, 3, 10);

    ctx.fillStyle = primary;
    ctx.fillRect(-5, -14, 10, 15);
    if (unitClass === 'heavy_infantry') {
      // 철갑 흉갑 & 대형 방패
      ctx.fillStyle = '#bdc9d9';
      ctx.fillRect(-5.5, -13, 11, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(4, -13, 4.5, 14);
    }
    // 머리 + 군모
    ctx.fillStyle = '#f0d4bc';
    ctx.beginPath();
    ctx.arc(0, -18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.fillRect(-5, -22.5, 10, 3.5);
    // 머스킷 소총 + 총검
    ctx.strokeStyle = '#d8e1eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -9);
    ctx.lineTo(18, -11);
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
  const waves = isVolley ? [0.16, 0.34, 0.52] : [0.22, 0.44];

  for (const start of waves) {
    const dt = progress - start;
    if (dt < 0 || dt > 0.35) continue;

    // 총구 섬광
    if (dt < 0.09) {
      for (let i = 0; i < shooters.length; i += isVolley ? 1 : 2) {
        const s = shooters[i];
        const fx = s.baseX * w + 18;
        const fy = s.baseY * h - 10;
        ctx.fillStyle = '#fff0a6';
        ctx.beginPath();
        ctx.arc(fx, fy, isVolley ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 탄궤적
    if (dt < 0.16) {
      const t = dt / 0.16;
      ctx.strokeStyle = 'rgba(255, 232, 150, 0.72)';
      ctx.lineWidth = isVolley ? 2 : 1.4;
      for (let i = 0; i < (isVolley ? 12 : 6); i++) {
        const sy = h * (0.52 + (i % 6) * 0.06);
        const sx = w * (0.28 + t * 0.46);
        ctx.beginPath();
        ctx.moveTo(sx - 28, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }

    // 자욱한 화약 연기
    const alpha = Math.max(0, 0.42 * (1 - dt / 0.35));
    ctx.fillStyle = `rgba(232, 235, 240, ${alpha})`;
    for (let i = 0; i < (isVolley ? 9 : 5); i++) {
      const cx = w * 0.34 + dt * 55 + (i % 3) * 14;
      const cy = h * (0.54 + (i / 9) * 0.28) - dt * 18;
      ctx.beginPath();
      ctx.arc(cx, cy, 12 + dt * 42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMeleeSparks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  if (progress < 0.32 || progress > 0.76) return;
  const localT = (progress - 0.32) / 0.44;
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const cx = w * (0.52 + Math.sin(i * 1.9) * 0.08);
    const cy = h * (0.54 + (i / 8) * 0.26);
    const r = 10 + Math.sin(localT * Math.PI * 4 + i) * 10;
    ctx.strokeStyle = i % 2 === 0 ? '#ffe98a' : '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r * 0.7);
    ctx.lineTo(cx + r, cy + r * 0.7);
    ctx.moveTo(cx + r, cy - r * 0.7);
    ctx.lineTo(cx - r, cy + r * 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrenadeBarrage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  // 포물선 투척 (0.12~0.42)
  if (progress >= 0.12 && progress <= 0.44) {
    const t = (progress - 0.12) / 0.32;
    for (let i = 0; i < 4; i++) {
      const gx = w * (0.28 + t * (0.45 + i * 0.03));
      const gy = h * (0.64 - Math.sin(t * Math.PI) * 0.28 + (i - 1.5) * 0.03);
      ctx.fillStyle = '#242933';
      ctx.beginPath();
      ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.arc(gx - 3, gy - 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 연속 화염 대폭발 (0.42~0.88)
  if (progress >= 0.42 && progress <= 0.88) {
    const et = (progress - 0.42) / 0.46;
    const bursts = [
      { x: 0.68, y: 0.6 },
      { x: 0.76, y: 0.68 },
      { x: 0.72, y: 0.74 },
      { x: 0.8, y: 0.58 },
    ];
    for (let i = 0; i < bursts.length; i++) {
      const b = bursts[i];
      const rad = (24 + et * 56) * (1 - et * 0.3);
      const alpha = Math.max(0, 1 - et);
      const g = ctx.createRadialGradient(
        w * b.x,
        h * b.y,
        4,
        w * b.x,
        h * b.y,
        rad
      );
      g.addColorStop(0, `rgba(255, 250, 200, ${alpha})`);
      g.addColorStop(0.45, `rgba(255, 132, 38, ${alpha * 0.9})`);
      g.addColorStop(1, 'rgba(180, 35, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w * b.x, h * b.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMagicBeamStrike(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  if (progress < 0.28 || progress > 0.88) return;
  const t = (progress - 0.28) / 0.6;
  const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;

  // 거대 에너지 광선
  const beamH = 38 + Math.sin(t * 25) * 10;
  const grad = ctx.createLinearGradient(0, h * 0.62 - beamH, 0, h * 0.62 + beamH);
  grad.addColorStop(0, 'rgba(92, 128, 255, 0)');
  grad.addColorStop(0.3, `rgba(128, 102, 255, ${alpha * 0.85})`);
  grad.addColorStop(0.5, `rgba(235, 248, 255, ${alpha})`);
  grad.addColorStop(0.7, `rgba(128, 102, 255, ${alpha * 0.85})`);
  grad.addColorStop(1, 'rgba(92, 128, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(w * 0.24, h * 0.62 - beamH, w * 0.56, beamH * 2);

  // 피탄 구체 폭발
  const orbR = 44 + t * 55;
  const orb = ctx.createRadialGradient(w * 0.75, h * 0.64, 6, w * 0.75, h * 0.64, orbR);
  orb.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  orb.addColorStop(0.5, `rgba(130, 190, 255, ${alpha * 0.8})`);
  orb.addColorStop(1, 'rgba(98, 52, 210, 0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.64, orbR, 0, Math.PI * 2);
  ctx.fill();
}
