import { CHARACTERS } from '../characters';
import { UNIT_CLASS_SPECS } from '../../engine/constants';
import type {
  Battalion,
  Direction,
  DialogueLine,
  Faction,
  Formation,
  StatMatrix2x3,
  TerrainType,
  UnitClass,
} from '../../engine/types';

const CHAR_TO_TERRAIN: Record<string, TerrainType> = {
  '.': 'plain',
  R: 'road',
  F: 'forest',
  W: 'wasteland',
  S: 'snow',
  '~': 'water',
  B: 'bridge',
  C: 'castle',
  D: 'depot',
};

/** 문자열 지도 배열을 TerrainType[][] 로 파싱 */
export function parseTerrainGrid(rows: string[]): TerrainType[][] {
  return rows.map((row) =>
    row.split('').map((ch) => CHAR_TO_TERRAIN[ch] ?? 'plain')
  );
}

export interface CreateBattalionParams {
  id: string;
  name: string;
  commanderId: string;
  commanderName?: string;
  portraitId?: string;
  faction: Faction;
  divisionId: string;
  divisionName: string;
  divisionLeaderId?: string;
  isDivisionHQ?: boolean;
  unitClass: UnitClass;
  x: number;
  y: number;
  facing: Direction;
  formation?: Formation;
  troops: number;
  morale?: number;
  maxMorale?: number;
  battalionStats?: Partial<StatMatrix2x3>;
  aiBehavior?: Battalion['aiBehavior'];
  aggroRange?: number;
  isObjectiveTarget?: boolean;
}

/** 캐릭터 프로필과 병과 스펙을 결합해 표준 대대 객체 생성 */
export function createBattalion(p: CreateBattalionParams): Battalion {
  const spec = UNIT_CLASS_SPECS[p.unitClass];
  const cmdProfile = CHARACTERS[p.commanderId];
  const divLeader = CHARACTERS[p.divisionLeaderId ?? p.commanderId];

  const baseBat = cmdProfile?.battalionStats ?? {
    meleeAtk: 1.0,
    fireAtk: 1.0,
    magicAtk: 1.0,
    meleeDef: 1.0,
    fireDef: 1.0,
    magicDef: 1.0,
  };

  const baseDiv = divLeader?.divisionStats ?? {
    meleeAtk: 1.0,
    fireAtk: 1.0,
    magicAtk: 1.0,
    meleeDef: 1.0,
    fireDef: 1.0,
    magicDef: 1.0,
  };

  const morale = p.morale ?? 100;
  const maxMorale = p.maxMorale ?? Math.max(100, morale);

  return {
    id: p.id,
    name: p.name,
    commanderId: p.commanderId,
    commanderName: p.commanderName ?? cmdProfile?.name ?? p.name,
    portraitId: p.portraitId ?? cmdProfile?.id ?? `officer_${p.faction}`,
    faction: p.faction,
    divisionId: p.divisionId,
    divisionName: p.divisionName,
    isDivisionHQ: p.isDivisionHQ ?? false,
    unitClass: p.unitClass,
    x: p.x,
    y: p.y,
    facing: p.facing,
    formation: p.formation ?? 'square',
    troops: p.troops,
    maxTroops: p.troops,
    morale,
    maxMorale,
    ap: spec.baseAp,
    maxAp: spec.baseAp,
    ammo: spec.baseAmmo,
    maxAmmo: spec.baseAmmo,
    grenades: p.unitClass === 'dragoon' ? 5 : 0,
    maxGrenades: p.unitClass === 'dragoon' ? 5 : 0,
    magicCharged: false,
    battalionStats: {
      meleeAtk: p.battalionStats?.meleeAtk ?? baseBat.meleeAtk,
      fireAtk: p.battalionStats?.fireAtk ?? baseBat.fireAtk,
      magicAtk: p.battalionStats?.magicAtk ?? baseBat.magicAtk,
      meleeDef: p.battalionStats?.meleeDef ?? baseBat.meleeDef,
      fireDef: p.battalionStats?.fireDef ?? baseBat.fireDef,
      magicDef: p.battalionStats?.magicDef ?? baseBat.magicDef,
    },
    divisionStats: { ...baseDiv },
    aiBehavior: p.aiBehavior ?? 'advance',
    aggroRange: p.aggroRange ?? 5,
    isObjectiveTarget: p.isObjectiveTarget,
    actedThisTurn: false,
  };
}

/** 캐릭터 프로필 기반 대사 객체 생성 헬퍼 */
export function line(speakerId: string, text: string): DialogueLine {
  const ch = CHARACTERS[speakerId];
  return {
    speakerId,
    speakerName: ch?.name ?? speakerId,
    title: ch?.title,
    portraitId: ch?.id ?? 'officer_quauda',
    faction: ch?.faction ?? 'quauda',
    text,
  };
}
