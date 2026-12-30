/**
 * 《애프터 데빌포스 II ~철의 요람과 북방의 검~》 핵심 타입 정의
 * 원작 《애프터 데빌포스 ~미치광이 왕의 후계자~》의 대대 단위 전술 워게임 규칙과
 * 확장 캠페인 연출·난이도·전술 등급·이동 취소(Undo) 시스템을 모델링합니다.
 */

import type { EventSceneId } from '../data/portraitAssets';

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

export type DifficultyMode = 'strategist' | 'classic' | 'mad_king';

export type StageGrade = 'S' | 'A' | 'B' | 'C';

export interface StatMatrix2x3 {
  meleeAtk: number;
  fireAtk: number;
  magicAtk: number;
  meleeDef: number;
  fireDef: number;
  magicDef: number;
}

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

export interface Battalion {
  id: string;
  name: string;
  commanderId: string;
  commanderName: string;
  portraitId: string;
  faction: Faction;
  divisionId: string;
  divisionName: string;
  isDivisionHQ: boolean;
  /** 사단 직영 패배 조건과 무관하게 자체 지휘권(3칸 오라)을 발휘하는 독립 전문 지휘 부대 여부 */
  hasIndependentAura?: boolean;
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
  magicCharged: boolean;
  battalionStats: StatMatrix2x3;
  divisionStats: StatMatrix2x3;
  aiBehavior: 'advance' | 'engaged' | 'guard' | 'patrol';
  aggroRange: number;
  isObjectiveTarget?: boolean;
  actedThisTurn?: boolean;
}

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

export interface MoveUndoSnapshot {
  unitId: string;
  prevX: number;
  prevY: number;
  prevFacing: Direction;
  prevAp: number;
  prevMagicCharged: boolean;
}

export interface FieldPopup {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface MoveAnimationState {
  unitId: string;
  path: GridCoord[];
  startedAt: number;
  durationMs: number;
}

export interface CombatModifierTag {
  label: string;
  tone: 'good' | 'warn' | 'neutral';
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
  modifiers: CombatModifierTag[];
}

export interface CombatResult {
  id: string;
  actionType: CombatActionType;
  isOverwatch: boolean;
  attackerId: string;
  attackerCommanderId: string;
  attackerPortraitId: string;
  attackerName: string;
  attackerFaction: Faction;
  attackerClass: UnitClass;
  attackerFormation: Formation;
  attackerTroopsBefore: number;
  attackerTroopsAfter: number;
  attackerMoraleBefore: number;
  attackerMoraleAfter: number;
  defenderId: string;
  defenderCommanderId: string;
  defenderPortraitId: string;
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
  weather: WeatherType;
  shoutText?: string | null;
  defenderShoutText?: string | null;
  modifiers?: CombatModifierTag[];
}

export interface DialogueLine {
  speakerId: string;
  speakerName: string;
  title?: string;
  portraitId: string;
  faction: Faction;
  text: string;
  /** 2인 대면 연출 시 화자 배치 방향 (미지정 시 쿼다=좌측, 타국=우측) */
  side?: 'left' | 'right';
  /** 대화 배경 일러스트 */
  scene?: EventSceneId;
  /** 강조 연출 ('memory'는 선왕 회상 등 아카이브 세피아 연출) */
  emphasis?: 'normal' | 'dramatic' | 'memory';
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

export interface TurnDialogueEvent {
  id: string;
  turn: number;
  lines: DialogueLine[];
}

export interface UnitDefeatEvent {
  id: string;
  targetUnitId: string;
  lines: DialogueLine[];
}

export interface DepotDestroyEvent {
  id: string;
  depotsDestroyedCount: number;
  engageAllEnemies?: boolean;
  lines: DialogueLine[];
}

export interface StageTacticalFeat {
  id: string;
  title: string;
  description: string;
  type: 'kill_all_targets' | 'under_turns_max_loss';
  targetUnitIds?: string[];
  maxTurns?: number;
  maxLosses?: number;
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
  /** 아대륙 훠리스 전략 지도(800×460) 위 거점 좌표 */
  mapPin: { x: number; y: number };
  /** 기본 이벤트 배경 */
  defaultScene: EventSceneId;
  /** S등급 기준 턴 수 */
  parTurns: number;
  weather: WeatherType;
  width: number;
  height: number;
  grid: TerrainType[][];
  briefingSummary: string;
  tacticalHint: string;
  tacticalFeat?: StageTacticalFeat;
  victory: StageVictoryCondition;
  defeat: StageDefeatCondition;
  initialUnits: Battalion[];
  openingDialogue: DialogueLine[];
  victoryDialogue: DialogueLine[];
  defeatDialogue: DialogueLine[];
  reinforcements: ReinforcementEvent[];
  turnEvents?: TurnDialogueEvent[];
  unitDefeatEvents?: UnitDefeatEvent[];
  depotEvents?: DepotDestroyEvent[];
  specialEncounters: SpecialEncounter[];
}

export type ScreenMode =
  | 'title'
  | 'campaign_map'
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

export type GraphicsQuality = 'hd' | 'standard';
export type CameraPitchMode = 'quarter' | 'birdseye';

export interface TacticalSettings {
  difficulty: DifficultyMode;
  showCommandAura: boolean;
  showThreatOverlay: boolean;
  showTacticalGuide: boolean;
  cutsceneSpeed: 1 | 2;
  skipCutscene: boolean;
  soundEnabled: boolean;
  bgmVolume: number;
  graphicsQuality: GraphicsQuality;
  cameraPitch: CameraPitchMode;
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
  pendingTarget: GridCoord | null;
  lastMoveUndo: MoveUndoSnapshot | null;
  playerLostCount: number;
  enemyKilledCount: number;
  depotsDestroyed: number;
  totalDepots: number;
  triggeredEncounters: string[];
  triggeredReinforcements: number[];
  triggeredTurnEvents: string[];
  triggeredUnitDefeatEvents?: string[];
  triggeredDepotEvents?: string[];
  activeDialogue: DialogueLine[] | null;
  dialogueAfterAction:
    | 'none'
    | 'briefing'
    | 'battle'
    | 'stage_clear'
    | 'game_over'
    | 'campaign_ending';
  activeCutscene: CombatResult | null;
  phaseBanner: { label: string; subLabel: string; faction: Faction } | null;
  battleLog: string[];
  clearedStages: number[];
  stageGrades: Record<number, StageGrade>;
  stageFeats?: Record<number, boolean>;
  lastClearGrade: StageGrade | null;
  lastFeatAchieved?: boolean;
  settings: TacticalSettings;
  resultMessage: string;
}

export interface SaveSlotData {
  slotId: string;
  savedAt: string;
  stageId: number;
  stageTitle: string;
  turn: number;
  difficulty: DifficultyMode;
  state: GameState;
}
