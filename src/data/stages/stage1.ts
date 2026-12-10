import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제1장: 회색 성채의 탈환
 * - 원작 7장 콰이러스 방위전 승리 반년 뒤(월명력 217년 초봄)
 * - 라울군 잔여 수비대가 버티고 있는 전략 요충지 벨츠성 재탈환 공세
 */
const MAP_ROWS = [
  'FFFF....FF..FF',
  'FF...RRRRRR.FF',
  'F...RR..FFRC.F',
  '....R....FRR..',
  '..FFR..F..R...',
  '..FRR..FF.R..F',
  '..RR......RR.F',
  '.RR..FF....R..',
  '.R..FFF..W.R..',
  'RR......WW....',
  'R..FF.........',
  '....FF........',
];

export const STAGE_1: StageDefinition = {
  id: 1,
  chapterLabel: '제1장',
  title: '회색 성채의 탈환',
  subtitle: '벨츠성 재공략전',
  dateText: '월명력 217년 초봄',
  locationText: '쿼다 남부 국경 · 벨츠성 평원',
  weather: 'clear',
  width: 14,
  height: 12,
  grid: parseTerrainGrid(MAP_ROWS),
  briefingSummary:
    '콰이러스 방위전 승리 이후 반년. 패퇴한 라울 제2군단 잔당과 북부 수비대가 여전히 국경 요새 벨츠성을 점거한 채 본국 증원을 기다리고 있다. 에스크 참모의 선제 공세안에 따라 카시스 국왕의 제2사단, 류더스의 제1사단, 라듀스의 근위대가 성채 탈환에 나선다.',
  tacticalHint:
    '① 보병을 [횡렬 대열]로 전환해 사격·일제사격으로 적 사기를 먼저 꺾으세요.\n② 사기가 갈색 이하로 떨어진 적에게 중보병(라듀스·헤이리스)을 [종렬 대열]로 돌격시키면 일격에 큰 피해를 줍니다.\n③ 소속 사단의 직영대대(황금 별) 3칸 이내를 유지하면 사단 지휘력 보너스가 적용됩니다.',
  victory: {
    type: 'capture_castle',
    description: '벨츠성 수비대장 격파 및 벨츠성(11, 2) 점령',
    targetCastle: { x: 11, y: 2 },
    targetUnitIds: ['s1_r_boss'],
  },
  defeat: {
    description: '카시스·류더스·라듀스 중 1개 대대 괴멸 또는 18턴 초과',
    turnLimit: 18,
    protectUnitIds: ['s1_q_cassis', 's1_q_ryudas', 's1_q_radus'],
    protectAllDivisionHQ: true,
  },
  initialUnits: [
    // === 쿼다군 제1사단 (류더스) ===
    createBattalion({
      id: 's1_q_ryudas',
      name: '제1사단 직영대대',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 2,
      y: 7,
      facing: 'E',
      troops: 1000,
    }),
    createBattalion({
      id: 's1_q_rosaburtz',
      name: '제1사단 전위대대',
      commanderId: 'officer_quauda',
      commanderName: '로사부르츠',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'infantry',
      x: 3,
      y: 6,
      facing: 'E',
      troops: 900,
      battalionStats: { meleeAtk: 1.2, fireAtk: 1.15, meleeDef: 1.05, fireDef: 1.0 },
    }),
    createBattalion({
      id: 's1_q_hayris',
      name: '제1사단 후위중보병',
      commanderId: 'officer_quauda',
      commanderName: '헤이리스 가제트',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'heavy_infantry',
      x: 1,
      y: 8,
      facing: 'E',
      formation: 'column',
      troops: 650,
      battalionStats: { meleeAtk: 1.22, fireAtk: 0.9, meleeDef: 1.15, fireDef: 1.1 },
    }),

    // === 쿼다군 제2사단 (카시스 국왕) ===
    createBattalion({
      id: 's1_q_cassis',
      name: '제2사단 직영대대',
      commanderId: 'cassis',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 2,
      y: 10,
      facing: 'E',
      troops: 850,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's1_q_noel',
      name: '제2사단 전위대대',
      commanderId: 'officer_quauda',
      commanderName: '노엘 루퍼스',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      divisionLeaderId: 'cassis',
      unitClass: 'infantry',
      x: 4,
      y: 9,
      facing: 'E',
      troops: 700,
      battalionStats: { meleeAtk: 1.08, fireAtk: 1.12, meleeDef: 1.05, fireDef: 1.08 },
    }),

    // === 쿼다 근위기사단 (라듀스) ===
    createBattalion({
      id: 's1_q_radus',
      name: '근위 우익대대',
      commanderId: 'radus',
      faction: 'quauda',
      divisionId: 'q_guard',
      divisionName: '쿼다 근위기사단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 3,
      y: 4,
      facing: 'E',
      formation: 'column',
      troops: 780,
      morale: 120,
      maxMorale: 120,
    }),

    // === 라울군 벨츠성 잔여 수비대 ===
    createBattalion({
      id: 's1_r_boss',
      name: '벨츠성 수비사령대대',
      commanderId: 'officer_raul',
      commanderName: '고르돈 백작',
      faction: 'raul',
      divisionId: 'r_beltz',
      divisionName: '라울 벨츠성 수비대',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 11,
      y: 2,
      facing: 'W',
      formation: 'square',
      troops: 950,
      morale: 105,
      battalionStats: { meleeAtk: 1.15, fireAtk: 1.0, meleeDef: 1.18, fireDef: 1.15 },
      aiBehavior: 'guard',
      aggroRange: 3,
      isObjectiveTarget: true,
    }),
    createBattalion({
      id: 's1_r_inf1',
      name: '수비 제1보병대대',
      commanderId: 'officer_raul',
      commanderName: '루카스 중령',
      faction: 'raul',
      divisionId: 'r_beltz',
      divisionName: '라울 벨츠성 수비대',
      unitClass: 'infantry',
      x: 7,
      y: 5,
      facing: 'W',
      troops: 800,
      aiBehavior: 'advance',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's1_r_inf2',
      name: '수비 제2보병대대',
      commanderId: 'officer_raul',
      commanderName: '베른 소령',
      faction: 'raul',
      divisionId: 'r_beltz',
      divisionName: '라울 벨츠성 수비대',
      unitClass: 'infantry',
      x: 8,
      y: 7,
      facing: 'W',
      troops: 750,
      aiBehavior: 'advance',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's1_r_hvy1',
      name: '수비 제3중보병대대',
      commanderId: 'officer_raul',
      commanderName: '마르쿠스 대령',
      faction: 'raul',
      divisionId: 'r_beltz',
      divisionName: '라울 벨츠성 수비대',
      unitClass: 'heavy_infantry',
      x: 10,
      y: 4,
      facing: 'W',
      formation: 'column',
      troops: 900,
      aiBehavior: 'advance',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's1_r_inf3',
      name: '성문 수비보병대대',
      commanderId: 'officer_raul',
      commanderName: '하인츠 소령',
      faction: 'raul',
      divisionId: 'r_beltz',
      divisionName: '라울 벨츠성 수비대',
      unitClass: 'infantry',
      x: 9,
      y: 2,
      facing: 'W',
      troops: 750,
      aiBehavior: 'guard',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's1_r_conrat_van',
      name: '라울 선발 기병대대',
      commanderId: 'conrat',
      faction: 'raul',
      divisionId: 'r_div3',
      divisionName: '라울 제3기병사단 선발',
      isDivisionHQ: true,
      unitClass: 'cavalry',
      x: 11,
      y: 8,
      facing: 'W',
      troops: 800,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
  ],
  openingDialogue: [
    line(
      'cassis',
      '콰이러스의 눈보라가 녹은 지 반년… 드디어 우리가 벨츠성을 다시 마주하게 되었군요, 에스크.'
    ),
    line(
      'esk',
      '감상에 젖을 틈은 없어, 국왕 폐하. 라울 제2군단을 물리쳤다고 전쟁이 끝난 건 아니니까. 저 회색 성채가 놈들 손에 있는 한, 쿼다의 목줄은 여전히 라울이 쥐고 있는 셈이지.'
    ),
    line(
      'ryudas',
      '하하! 에스크 말이 맞아. 마그너스 영감님이 목숨 걸고 지켜냈던 벨츠성이다. 이번엔 우리 1사단이 정면으로 밀어붙여 깨끗이 되찾아 주겠어!'
    ),
    line(
      'radus',
      '잠깐, 류더스! 가장 맛있는 사냥감은 내 근위대 몫이라고. 북쪽 숲길로 돌아 성문 옆구리를 찔러 주지.'
    ),
    line(
      'esk',
      '라울 잔당 외에도 남쪽 평원에 기병 정찰대가 보인다. 보병은 횡렬로 사기를 깎고, 중보병은 종렬로 숨통을 끊어라. 서둘러 성채를 접수하자.'
    ),
  ],
  victoryDialogue: [
    line(
      'ryudas',
      '벨츠성 탈환 완료! 성벽 위에 다시 쿼다의 청색 군기가 휘날린다!'
    ),
    line(
      'cassis',
      '모두 수고했습니다. 마그너스 장군님도 하늘에서 기뻐하실 겁니다…'
    ),
    line(
      'esk',
      '…축배는 아직 일러. 방금 게르다로부터 급보가 날아들었다. 라울이 아니야—동쪽 산맥 설원 너머에서 코넬 제국의 선견 부대가 국경을 넘었어.'
    ),
    line(
      'cassis',
      '2000년 대국 코넬이… 이 틈을 노리고 움직였다는 겁니까?!'
    ),
  ],
  defeatDialogue: [
    line(
      'esk',
      '칫, 전열이 무너졌군… 벨츠성 앞에서 발목이 잡히면 국경 방위 계획은 전부 수포로 돌아간다. 전군 재편성 후 다시 시도해야 해.'
    ),
  ],
  reinforcements: [],
  specialEncounters: [
    {
      id: 's1_radus_conrat',
      commanderA: 'radus',
      commanderB: 'conrat',
      lines: [
        line(
          'conrat',
          '쿼다의 근위대장인가? 콰이러스에서의 치욕, 카리우트를 만나기 전에 네 목으로 먼저 갚아주마!'
        ),
        line(
          'radus',
          '어이쿠, 전장에서도 화장이 완벽하시군! 미안하지만 귀부인 상대라도 봐줄 여유는 없어서 말이야!'
        ),
      ],
    },
  ],
};
