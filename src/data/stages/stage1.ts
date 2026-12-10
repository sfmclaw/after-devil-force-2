import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제1장: 회색 성채의 탈환
 * - 월명력 217년 초봄, 콰이러스 방위전 승리 반년 후
 * - 에디우스 재상의 신중론과 에스크 참모의 선제 공세론이 충돌한 끝에 결행된 벨츠성 재탈환 작전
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
  mapPin: { x: 392, y: 230 },
  defaultScene: 'beltz',
  parTurns: 11,
  weather: 'clear',
  width: 14,
  height: 12,
  grid: parseTerrainGrid(MAP_ROWS),
  briefingSummary:
    '콰이러스 방위전 승리 이후 반년. 패퇴한 라울 제2군단 잔당과 북부 수비대가 여전히 남부 국경 요새 벨츠성을 점거한 채 본국 증원을 기다리고 있다. 에스크 참모의 선제 공세안에 따라 카시스 국왕의 제2사단, 류더스의 제1사단, 라듀스의 근위대가 성채 탈환에 나선다.',
  tacticalHint:
    '① 보병을 [횡렬 대열]로 전환해 사격·일제사격으로 적 사기를 먼저 꺾으세요.\n② 사기가 갈색 이하로 떨어진 적에게 중보병(라듀스·헤이리스)을 [종렬 대열]로 돌격시키면 일격에 막대한 피해를 줍니다.\n③ 소속 사단의 직영대대(★) 3칸 이내를 유지하면 사단 지휘력 보너스(빨강·노랑 띠)가 적용됩니다.',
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
      troops: 920,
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
      troops: 780,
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
      troops: 740,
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
      troops: 860,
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
      troops: 720,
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
      troops: 780,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
  ],
  openingDialogue: [
    line(
      'edius',
      '폐하, 국고와 탄약 비축량을 보십시오. 콰이러스 방위전에서 겨우 숨을 돌린 지 반년밖에 지나지 않았습니다. 지금 벨츠성을 먼저 치면 라울 의회의 강경파에게 재침공 명분만 줄 뿐입니다.',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'esk',
      '에디우스 재상, 종이 위 숫자만 보니까 그 모양이지. 저 회색 성채에 라울 깃발이 꽂혀 있는 한, 놈들은 여름이 오기 전에 반드시 5군단과 재편 2군단을 끌고 밀고 내려온다. 명분? 강대국이 소국을 밟을 때 명분 따윈 사후에 지어내면 그만이야.',
      { scene: 'palace', side: 'left' }
    ),
    line(
      'partia',
      '에스크 씨, 재상님께 말투가 지나쳐요! …하지만 카시스 폐하, 이제 폐하께서는 라울의 눈치를 보던 볼모 왕자가 아니십니다. 쿼다 백성이 두 발 뻗고 잘 수 있는 선택을 내려 주십시오.',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'cassis',
      '…고마워요, 파르티아. 형님, 저도 전쟁의 대가를 모른 채 칼을 드는 것이 아닙니다. 마그너스 장군님께서 목숨을 바쳐 지켜낸 벨츠성을 되찾지 않고서는, 선왕 폐하께서 바라신 자주 독립의 첫걸음조차 뗄 수 없습니다.',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'edius',
      '…알겠습니다, 폐하. 그 눈빛을 보니 선왕 폐하의 젊은 시절이 겹쳐 보이는군요. 보급과 내정은 제가 무슨 수를 써서라도 뒷받침하겠습니다.',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'ryudas',
      '좋아! 드디어 벨츠성 평원에 다시 섰군! 1사단 녀석들, 반년 동안 손이 근질근질해서 죽을 뻔했다고! 정면 도로로 밀고 올라가 놈들을 성 밖으로 내쫓아 주자!',
      { scene: 'beltz', side: 'left' }
    ),
    line(
      'radus',
      '어이 류더스, 무작정 들이받다 탄약 다 쓰지 마라. 내 근위 우익대가 북쪽 숲길을 타서 성문 옆구리를 갈라놓을 테니, 넌 적 주력 시선이나 확실히 끌어두라고.',
      { scene: 'beltz', side: 'right' }
    ),
    line(
      'conrat',
      '호오… 콰이러스의 애송이 왕이 감히 선제공격을 걸어왔군. 카리우트 웨그너는 보이지 않지만, 남쪽 평원에서 놈들의 옆구리를 짓밟아 주마!',
      { scene: 'beltz', side: 'right' }
    ),
    line(
      'esk',
      '다들 교범 잊지 않았겠지? 보병은 [횡렬 대열]로 일제사격을 퍼부어 사기를 깎고, 사기가 갈색 이하로 무너진 놈을 [종렬 대열] 중보병으로 쓸어 버린다. 사단장 직영대대 3칸 이내를 유지해 지휘력 보너스도 놓치지 마라. 작전 개시!',
      { scene: 'beltz', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  turnEvents: [
    {
      id: 's1_turn4_hint',
      turn: 4,
      lines: [
        line(
          'esk',
          '남쪽 평원의 컨러트 기병대가 측면을 노리고 있다. 기병은 사격에 사기가 크게 무너지니, 보병이 요격 AP(5 이상)를 남겨 전방에 세워두면 놈들이 제 발로 총알받이가 될 거다.',
          { scene: 'beltz', side: 'left' }
        ),
        line(
          'cassis',
          '알겠습니다, 에스크! 제2사단, 남쪽 측면을 단단히 굳히며 벨츠성으로 진격합니다!',
          { scene: 'beltz', side: 'left' }
        ),
      ],
    },
  ],
  victoryDialogue: [
    line(
      'ryudas',
      '벨츠성 탈환 완료!! 성벽 꼭대기에 다시 쿼다 왕국의 청색 군기가 휘날린다!!',
      { scene: 'beltz', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'radus',
      '하하, 몸 좀 풀리려는데 벌써 끝나버렸군. 고르돈 백작인가 뭔가, 꼴사납게 도망치는 꼴이 가관이었어.',
      { scene: 'beltz', side: 'right' }
    ),
    line(
      'cassis',
      '모두 수고했습니다… 마그너스 장군님, 이제 편히 눈을 감으셔도 됩니다. 우리가 당신의 성채를 되찾았습니다.',
      { scene: 'beltz', side: 'left' }
    ),
    line(
      'gerda',
      '폐하, 승전의 기쁨을 깨뜨려 송구합니다만… 방금 동부 국경 첩보망에서 긴급 전서가 도착했습니다. 라울이 아닙니다—동방 2000년 대국 코넬 제국의 선견 원정대가 루벨 설원 협로를 넘어 보급 기지를 세우고 있습니다.',
      { scene: 'palace', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'esk',
      '코넬 제국이라… 흥, 라울과 우리가 피를 흘리는 동안 동쪽 늑대 녀석이 빈집을 털러 나왔구만. 게다가 게르다, 네 표정이 심상치 않아. 뭔가 더 있지?',
      { scene: 'palace', side: 'left' }
    ),
    line(
      'gerda',
      '코넬 선발대 화물에서 특이한 흑색 마도 폭약 잔류물이 포착되었습니다. 지난해 선왕 시시스 폐하께서 서거하신 병기공장 폭발 현장과… 완전히 동일한 파장입니다.',
      { scene: 'palace', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'cassis',
      '…뭐라고요?! 아버지의 사고가 라울이 아니라, 코넬과 연관되어 있었다는 말입니까…! 당장 동부 설원에 정예 유격대를 파견해야 합니다!',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  defeatDialogue: [
    line(
      'esk',
      '칫, 전열이 무너졌군… 벨츠성 앞에서 발목이 잡히면 국경 방위 계획은 전부 수포로 돌아간다.',
      { scene: 'beltz', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'cassis',
      '제 불찰입니다… 에스크, 남은 대대를 수습해 콰이러스로 물러납시다. 반드시 진형을 가다듬고 다시 벨츠성을 되찾겠습니다.',
      { scene: 'beltz', side: 'right' }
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
          '쿼다의 근위대장인가? 콰이러스에서의 치욕, 카리우트를 만나기 전에 네 목으로 먼저 갚아주마!',
          { scene: 'beltz', side: 'right' }
        ),
        line(
          'radus',
          '어이쿠, 전장 먼지 속에서도 화장이 한 치 흐트러짐 없으시군! 미안하지만 귀부인 상대라도 봐줄 여유는 없어서 말이야!',
          { scene: 'beltz', side: 'left' }
        ),
      ],
    },
    {
      id: 's1_cassis_conrat',
      commanderA: 'cassis',
      commanderB: 'conrat',
      lines: [
        line(
          'conrat',
          '어린 국왕이 직접 전선에 나섰다고? 호기롭게 뛰어나온 대가를 톡톡히 치르게 해주지!',
          { scene: 'beltz', side: 'right' }
        ),
        line(
          'cassis',
          '물러서지 않습니다! 백성의 땅을 되찾기 위해 왕이 가장 앞에 서는 것이 쿼다의 방식입니다!',
          { scene: 'beltz', side: 'left' }
        ),
      ],
    },
  ],
};
