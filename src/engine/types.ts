/**
 * 《애프터 데빌포스 II ~철의 요람과 북방의 검~》 핵심 타입 정의
 * 원작 《애프터 데빌포스 ~미치광이 왕의 후계자~》의 대대 단위 전술 워게임 규칙을 정확히 모델링합니다.
 */

export type Faction = 'quauda' | 'raul' | 'cornell';

export type UnitClass =
  | 'infantry'
  | 'heavy_infantry'
  | 'cavalry'
  | 'dragoon'
  | 'mage';

export type Formation = 'square' | 'line' | 'column' | 'skirmish' | 'wedge';

export type Direction = 'N' | 'E' | 'S' | 'W';

export type RelativeFacing = 'front' | 'side' | 'rear';

export type TerrainType =
  | 'plain'
  | 'road'
  | 'forest'
  | 'wasteland'
  | 'snow'
  | 'water'
  | 'bridge'
  | 'castle'
  | 'depot';

export type WeatherType = 'clear' | 'rain' | 'snow' | 'fog';

export type CombatActionType =
  | 'melee'
  | 'fire'
  | 'volley'
  | 'grenade'
  | 'magic';

/**
 * 원작 부대 정보 화면의 2행 3열 고정계수 행렬
 * - 1행(공격): 백병 공격 / 사격 공격 / 마법 공격
 * - 2행(방어): 백병 방어 / 사격 방어 / 마법 방어
 */
export interface StatMatrix2x3 {
  meleeAtk: number;
  fireAtk: number;
  magicAtk: number;
  meleeDef: number;
  fireDef: number;
  magicDef: number;
}

/** 진형별 방향(정면/측면/후방) 방어 보정 및 공격 보정 */
export interface FormationModifier {
  id: Formation;
  name: string;
  shortName: string;
  description: string;
  changeApCost: number;
  attack: {
    melee: number;
    fire: number;
    magic: number;
  };
  defense: Record<
    RelativeFacing,
    {
      melee: number;
      fire: number;
      magic: number;
    }
  >;
  moraleDamageMult: number;
}

/** 1개 대대 유닛 (원작 기준 500~1,200명 규모, 마도병은 소수 정예) */
export interface Battalion {
  id: string;
  name: string;
  commanderId: string;
  commanderName: string;
  portraitId: string;
  faction: Faction;
  divisionId: string;
  divisionName: string;
  /** 사단 직영대대 여부 (생존 시 맨해튼 거리 3칸 내 동일 사단 대대에 지휘력 부여) */
  isDivisionHQ: boolean;
  unitClass: UnitClass;
  x: number;
  y: number;
  facing: Direction;
  formation: Formation;
  troops: number;
  maxTroops: number;
  morale: number;
  maxMorale: number;
  ap: number;
  maxAp: number;
  ammo: number;
  maxAmmo: number;
  grenades: number;
  maxGrenades: number;
  /** 마도병 1턴 마력 충전 상태 (이동·방향전환 시 즉시 해제) */
  magicCharged: boolean;
  /** 대대장 고유의 2×3 지휘력 행렬 (항시 적용) */
  battalionStats: StatMatrix2x3;
  /** 소속 사단장의 2×3 사단 지휘력 행렬 (직영대대 거리 ≤ 3일 때만 적용) */
  divisionStats: StatMatrix2x3;
  /** 적군 AI 행동 상태 (원작식 순차 진군 → 교전 각성) */
  aiBehavior: 'advance' | 'engaged' | 'guard' | 'patrol';
  aggroRange: number;
  /** 스테이지 승리 조건 목표 대대 여부 */
  isObjectiveTarget?: boolean;
  /** 이번 적 턴에 이미 행동을 마쳤는지 여부 */
  actedThisTurn?: boolean;
}

/** 지휘권 포함 부대 종합 능력치 분석 결과 (부대 정보 UI용) */
export interface UnitEffectiveStats {
  inCommandAura: boolean;
  commandHqId: string | null;
  commandDistance: number | null;
  divisionMatrix: StatMatrix2x3;
  battalionMatrix: StatMatrix2x3;
  terrainMatrix: StatMatrix2x3;
  combinedMatrix: StatMatrix2x3;
  formationFrontMatrix: StatMatrix2x3;
  finalFrontMatrix: StatMatrix2x3;
}

export interface GridCoord {
  x: number;
  y: number;
}

export interface MoveNode {
  x: number;
  y: number;
  cost: number;
  path: GridCoord[];
}

export interface CombatPreview {
  actionType: CombatActionType;
  attackerId: string;
  defenderId: string;
  apCost: number;
  ammoCost: number;
  relativeFacing: RelativeFacing;
  canCounter: boolean;
  canExecute: boolean;
  blockedReason?: string;
  estimatedDefenderTroopLoss: number;
  estimatedDefenderMoraleLoss: number;
  estimatedAttackerTroopLoss: number;
  estimatedAttackerMoraleLoss: number;
}

export interface CombatResult {
  id: string;
  actionType: CombatActionType;
  isOverwatch: boolean;
  attackerId: string;
  attackerName: string;
  attackerFaction: Faction;
  attackerClass: UnitClass;
  attackerFormation: Formation;
  attackerTroopsBefore: number;
  attackerTroopsAfter: number;
  attackerMoraleBefore: number;
  attackerMoraleAfter: number;
  defenderId: string;
  defenderName: string;
  defenderFaction: Faction;
  defenderClass: UnitClass;
  defenderFormation: Formation;
  defenderTroopsBefore: number;
  defenderTroopsAfter: number;
  defenderMoraleBefore: number;
  defenderMoraleAfter: number;
  relativeFacing: RelativeFacing;
  defenderDestroyed: boolean;
  attackerDestroyed: boolean;
  counterOccurred: boolean;
  terrain: TerrainType;
}

export interface DialogueLine {
  speakerId: string;
  speakerName: string;
  title?: string;
  portraitId: string;
  faction: Faction;
  text: string;
}

export interface SpecialEncounter {
  id: string;
  commanderA: string;
  commanderB: string;
  lines: DialogueLine[];
}

export interface ReinforcementEvent {
  turn: number;
  phase: 'player' | 'enemy';
  lines: DialogueLine[];
  units: Battalion[];
}

export interface StageVictoryCondition {
  type:
    | 'capture_castle'
    | 'destroy_depots'
    | 'survive_or_kill'
    | 'kill_targets'
    | 'kill_targets_or_count';
  description: string;
  targetCastle?: GridCoord;
  requiredDepotCount?: number;
  surviveTurns?: number;
  requiredKills?: number;
  targetUnitIds?: string[];
}

export interface StageDefeatCondition {
  description: string;
  turnLimit?: number;
  maxPlayerLosses?: number;
  protectCastle?: GridCoord;
  protectUnitIds: string[];
  protectAllDivisionHQ?: boolean;
}

export interface StageDefinition {
  id: number;
  chapterLabel: string;
  title: string;
  subtitle: string;
  dateText: string;
  locationText: string;
  weather: WeatherType;
  width: number;
  height: number;
  /** [y][x] 형태의 2차원 지형 맵 */
  grid: TerrainType[][];
  briefingSummary: string;
  tacticalHint: string;
  victory: StageVictoryCondition;
  defeat: StageDefeatCondition;
  initialUnits: Battalion[];
  openingDialogue: DialogueLine[];
  victoryDialogue: DialogueLine[];
  defeatDialogue: DialogueLine[];
  reinforcements: ReinforcementEvent[];
  specialEncounters: SpecialEncounter[];
}

export type ScreenMode =
  | 'title'
  | 'opening'
  | 'briefing'
  | 'battle'
  | 'stage_clear'
  | 'game_over'
  | 'campaign_ending';

export type BattleSubMode =
  | 'idle'
  | 'move'
  | 'facing'
  | 'attack_melee'
  | 'attack_fire'
  | 'attack_volley'
  | 'attack_grenade'
  | 'attack_magic';

export interface TacticalSettings {
  showCommandAura: boolean;
  showTacticalGuide: boolean;
  cutsceneSpeed: 1 | 2;
  skipCutscene: boolean;
  soundEnabled: boolean;
  bgmVolume: number;
}

export interface GameState {
  screen: ScreenMode;
  stageId: number;
  turn: number;
  phase: 'player' | 'enemy';
  grid: TerrainType[][];
  width: number;
  height: number;
  weather: WeatherType;
  units: Battalion[];
  selectedUnitId: string | null;
  battleSubMode: BattleSubMode;
  /** 2단계 확정 탭용 미리보기 목표 좌표 */
  pendingTarget: GridCoord | null;
  playerLostCount: number;
  enemyKilledCount: number;
  depotsDestroyed: number;
  totalDepots: number;
  triggeredEncounters: string[];
  triggeredReinforcements: number[];
  activeDialogue: DialogueLine[] | null;
  dialogueAfterAction: 'none' | 'briefing' | 'battle' | 'stage_clear' | 'game_over' | 'campaign_ending';
  activeCutscene: CombatResult | null;
  phaseBanner: { label: string; subLabel: string; faction: Faction } | null;
  battleLog: string[];
  clearedStages: number[];
  settings: TacticalSettings;
  resultMessage: string;
}

export interface SaveSlotData {
  slotId: string;
  savedAt: string;
  stageId: number;
  stageTitle: string;
  turn: number;
  state: GameState;
}
