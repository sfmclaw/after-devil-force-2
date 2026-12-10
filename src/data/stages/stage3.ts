import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제3장: 안개 낀 철교의 수성
 * - 원작 4장 '빗속에서'의 전율을 계승하는 폭우 속 철교 방어전!
 * - 시블 참모·바이르 1사단장·컨러트 기병사단·라울 마법사단 vs 카시스·크랩스·게르다(+7턴 류더스 증원)
 */
const MAP_ROWS = [
  'FF.....~..FF....',
  'F..RR..~..FF..F.',
  '..RR...~..F...F.',
  '..R..FF~..RR....',
  'RRR..RBBBRR.R...',
  '....RR.~..F.RR..',
  '..FF...~..F..RC.',
  '....RR.~..F.RR..',
  'RRR..RBBBRR.R...',
  '..R..FF~..RR....',
  '..RR...~..FF....',
  'F..R...~...FF...',
  'FF.....~....FF..',
];

export const STAGE_3: StageDefinition = {
  id: 3,
  chapterLabel: '제3장',
  title: '안개 낀 철교의 수성',
  subtitle: '라울 재침공 저지 방어전',
  dateText: '월명력 217년 장마철',
  locationText: '서남 국경 · 아스틸 대하천 철교 요새',
  mapPin: { x: 270, y: 298 },
  defaultScene: 'bridge',
  parTurns: 12,
  weather: 'rain',
  width: 16,
  height: 13,
  grid: parseTerrainGrid(MAP_ROWS),
  briefingSummary:
    '주력 1사단과 용기병대가 동부 전선으로 이동한 틈을 라울의 천재 참모 시블 튜어가 정확히 찔렀다. 폭우가 쏟아지는 아스틸 강 너머로 바이르 1사단장, 컨러트 기병사단, 라울 마법사단이 밀려든다. 카시스 국왕과 철벽 제4사단장 크랩스, 게르다의 마도단은 철교 병목에서 16턴을 버티거나 적 주력 9개 대대를 분쇄해야 한다.',
  tacticalHint:
    '① 강을 건널 수 있는 길은 북쪽·남쪽 [철교] 2곳뿐입니다. 크랩스 제4사단 중보병을 다리 출구에 세워 적 진격을 막으세요.\n② 게르다 마도병은 다리 뒤 안전한 위치에서 1턴 충전 후 철교 위에 뭉친 적에게 [마법 포격]을 꽂으면 사기를 한 번에 무너뜨립니다.\n③ 우상단 [위협범위] 토글로 적 마도병 6칸 사거리를 확인하고, 충전 시 [산개 대열]로 전환하세요. 7턴에는 류더스 증원이 도착합니다!',
  victory: {
    type: 'survive_or_kill',
    description: '16턴 동안 철교 요새 사수, 또는 라울군 9개 대대 격멸',
    surviveTurns: 16,
    requiredKills: 9,
  },
  defeat: {
    description:
      '철교 요새(14, 6) 피점령, 아군 4개 대대 괴멸, 또는 사단 직영대대 괴멸',
    protectCastle: { x: 14, y: 6 },
    maxPlayerLosses: 4,
    protectUnitIds: ['s3_q_cassis', 's3_q_krebs'],
    protectAllDivisionHQ: true,
  },
  initialUnits: [
    // === 쿼다 제4사단 (크랩스 라듀) ===
    createBattalion({
      id: 's3_q_krebs',
      name: '제4사단 직영중보병',
      commanderId: 'krebs',
      faction: 'quauda',
      divisionId: 'q_div4',
      divisionName: '쿼다 제4사단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 9,
      y: 4,
      facing: 'W',
      formation: 'square',
      troops: 860,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's3_q_keith',
      name: '제4사단 전위중보병',
      commanderId: 'officer_quauda',
      commanderName: '키스 카라일',
      faction: 'quauda',
      divisionId: 'q_div4',
      divisionName: '쿼다 제4사단',
      divisionLeaderId: 'krebs',
      unitClass: 'heavy_infantry',
      x: 9,
      y: 8,
      facing: 'W',
      formation: 'square',
      troops: 760,
      battalionStats: { meleeAtk: 1.15, meleeDef: 1.22, fireDef: 1.15 },
    }),
    createBattalion({
      id: 's3_q_william',
      name: '제4사단 좌익보병',
      commanderId: 'officer_quauda',
      commanderName: '윌리엄 오스틴',
      faction: 'quauda',
      divisionId: 'q_div4',
      divisionName: '쿼다 제4사단',
      divisionLeaderId: 'krebs',
      unitClass: 'infantry',
      x: 10,
      y: 3,
      facing: 'W',
      formation: 'line',
      troops: 700,
    }),

    // === 쿼다 제2사단 (카시스 국왕) ===
    createBattalion({
      id: 's3_q_cassis',
      name: '제2사단 직영대대',
      commanderId: 'cassis',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 12,
      y: 6,
      facing: 'W',
      troops: 860,
      morale: 120,
      maxMorale: 120,
    }),
    createBattalion({
      id: 's3_q_noel',
      name: '제2사단 전위대대',
      commanderId: 'officer_quauda',
      commanderName: '노엘 루퍼스',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      divisionLeaderId: 'cassis',
      unitClass: 'infantry',
      x: 10,
      y: 9,
      facing: 'W',
      formation: 'line',
      troops: 700,
    }),
    createBattalion({
      id: 's3_q_alfonso',
      name: '제2사단 후위중보병',
      commanderId: 'officer_quauda',
      commanderName: '알폰소 듀드',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      divisionLeaderId: 'cassis',
      unitClass: 'heavy_infantry',
      x: 11,
      y: 7,
      facing: 'W',
      formation: 'column',
      troops: 700,
    }),

    // === 쿼다 마도단 (게르다) & 기병 정찰 ===
    createBattalion({
      id: 's3_q_gerda',
      name: '쿼다 마도사단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'q_mage',
      divisionName: '쿼다 마도단',
      isDivisionHQ: false,
      unitClass: 'mage',
      x: 11,
      y: 4,
      facing: 'W',
      troops: 30,
    }),
    createBattalion({
      id: 's3_q_scout',
      name: '제3사단 파견기병대',
      commanderId: 'lirina',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      divisionLeaderId: 'cassis',
      unitClass: 'cavalry',
      x: 11,
      y: 5,
      facing: 'W',
      troops: 660,
    }),

    // === 라울 침공군 (시블 참모 기획 · 바이르 & 컨러트 선봉) ===
    createBattalion({
      id: 's3_r_conrat',
      name: '라울 제3사단 직영기병',
      commanderId: 'conrat',
      faction: 'raul',
      divisionId: 'r_div3',
      divisionName: '라울 제3기병사단',
      isDivisionHQ: true,
      unitClass: 'cavalry',
      x: 3,
      y: 4,
      facing: 'E',
      troops: 920,
      aiBehavior: 'engaged',
      aggroRange: 7,
    }),
    createBattalion({
      id: 's3_r_cav2',
      name: '라울 제3사단 좌익기병',
      commanderId: 'officer_raul',
      commanderName: '발랑탱 소령',
      faction: 'raul',
      divisionId: 'r_div3',
      divisionName: '라울 제3기병사단',
      divisionLeaderId: 'conrat',
      unitClass: 'cavalry',
      x: 2,
      y: 3,
      facing: 'E',
      troops: 820,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's3_r_byle',
      name: '라울 제1사단 바이르 선봉',
      commanderId: 'byle',
      faction: 'raul',
      divisionId: 'r_div5',
      divisionName: '라울 혼성 공성군단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 4,
      y: 4,
      facing: 'E',
      formation: 'column',
      troops: 1050,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's3_r_hvy2',
      name: '제5군단 남부중보병',
      commanderId: 'officer_raul',
      commanderName: '디트리히 대령',
      faction: 'raul',
      divisionId: 'r_div5',
      divisionName: '라울 혼성 공성군단',
      divisionLeaderId: 'byle',
      unitClass: 'heavy_infantry',
      x: 4,
      y: 8,
      facing: 'E',
      formation: 'column',
      troops: 1000,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's3_r_inf1',
      name: '제5군단 제1보병대대',
      commanderId: 'officer_raul',
      commanderName: '파스칼 중령',
      faction: 'raul',
      divisionId: 'r_div5',
      divisionName: '라울 혼성 공성군단',
      divisionLeaderId: 'byle',
      unitClass: 'infantry',
      x: 3,
      y: 8,
      facing: 'E',
      troops: 880,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's3_r_inf2',
      name: '제5군단 제2보병대대',
      commanderId: 'officer_raul',
      commanderName: '미셸 소령',
      faction: 'raul',
      divisionId: 'r_div5',
      divisionName: '라울 혼성 공성군단',
      divisionLeaderId: 'byle',
      unitClass: 'infantry',
      x: 2,
      y: 5,
      facing: 'E',
      troops: 840,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's3_r_inf3',
      name: '제5군단 제3보병대대',
      commanderId: 'officer_raul',
      commanderName: '앙리 소령',
      faction: 'raul',
      divisionId: 'r_div5',
      divisionName: '라울 혼성 공성군단',
      divisionLeaderId: 'byle',
      unitClass: 'infantry',
      x: 2,
      y: 9,
      facing: 'E',
      troops: 840,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's3_r_hvy3',
      name: '제5군단 예비중보병',
      commanderId: 'officer_raul',
      commanderName: '올리비에 대령',
      faction: 'raul',
      divisionId: 'r_div5',
      divisionName: '라울 혼성 공성군단',
      divisionLeaderId: 'byle',
      unitClass: 'heavy_infantry',
      x: 1,
      y: 6,
      facing: 'E',
      troops: 950,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's3_r_mage1',
      name: '라울 마법사단 제1대대',
      commanderId: 'officer_raul',
      commanderName: '엔리 나타르쥬',
      faction: 'raul',
      divisionId: 'r_mage',
      divisionName: '라울 마법사단',
      unitClass: 'mage',
      x: 4,
      y: 5,
      facing: 'E',
      troops: 30,
      aiBehavior: 'engaged',
      aggroRange: 7,
    }),
    createBattalion({
      id: 's3_r_mage2',
      name: '라울 마법사단 제2대대',
      commanderId: 'officer_raul',
      commanderName: '마도장교 세르주',
      faction: 'raul',
      divisionId: 'r_mage',
      divisionName: '라울 마법사단',
      unitClass: 'mage',
      x: 4,
      y: 9,
      facing: 'E',
      troops: 25,
      aiBehavior: 'engaged',
      aggroRange: 7,
    }),
  ],
  openingDialogue: [
    line(
      'sible',
      '후후… 동부 설원에 정예 1사단과 용기병을 빼돌린 순간, 너의 수는 이미 내 손바닥 위에 올라왔다, 에스크 건블레이드! 사관학교 병기연습 때의 굴욕과 콰이러스의 치욕—오늘 이 아스틸 철교에서 이자까지 쳐서 갚아주마!',
      { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'byle',
      '시블 참모, 말이 길군. 콰이러스에서 패퇴한 오명을 씻으려면 저 철교를 내 제1사단 중보병으로 부숴버리는 수밖에 없다. 전열 앞으로!',
      { scene: 'bridge', side: 'right' }
    ),
    line(
      'conrat',
      '카리우트 웨그너가 없는 전장은 조금 김이 빠지지만… 쿼다 국왕의 목이라면 공훈으로 충분하겠지. 제3기병사단, 북쪽 철교로 쇄도하라!',
      { scene: 'bridge', side: 'right' }
    ),
    line(
      'cassis',
      '…이 빗소리, 지난해 벨츠성 빗속에서 마그너스 장군님을 잃었던 그날과 똑같군요. 또다시 동료들을 잃게 되는 건 아닐까요…',
      { scene: 'bridge', side: 'left' }
    ),
    line(
      'partia',
      '폐하, 약한 소리 하지 마세요! 지금 다리 끝에 서 있는 크랩스 장군님도, 게르다 씨도, 모두 폐하의 눈을 보고 있습니다. 폐하께서 버티셔야 쿼다가 버팁니다!',
      { scene: 'bridge', side: 'left' }
    ),
    line(
      'krebs',
      '파르티아 양의 말씀이 옳습니다, 폐하. 라울에서 폐하를 구출해 모셔 왔던 그날처럼, 제4사단 중보병이 이 철교 끝에 서 있는 한 단 한 명의 적도 요새로 들이지 않겠습니다!',
      { scene: 'bridge', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'gerda',
      '강 건너에 라울 마법사단 기척이 둘 느껴집니다. 저도 북쪽 철교를 겨냥해 마력을 집중하겠으니, 충전하는 동안 전선을 사수해 주세요. 류더스의 1사단이 회군할 때까지만 버티면 우리의 승리입니다.',
      { scene: 'bridge', side: 'left' }
    ),
  ],
  turnEvents: [
    {
      id: 's3_turn4_rain',
      turn: 4,
      lines: [
        line(
          'gerda',
          '폭우 속에서도 라울 마법사단이 마력을 모으고 있습니다! 우상단 [위협범위]로 6칸 마름모 사거리를 확인하고, 피할 수 없는 부대는 [산개 대열]로 피해를 줄이세요!',
          { scene: 'bridge', side: 'left' }
        ),
        line(
          'sible',
          '버텨 봐야 소용없다! 두 개의 철교를 동시에 압박하라—소국의 방진은 곧 한계에 달한다!',
          { scene: 'bridge', side: 'right' }
        ),
      ],
    },
  ],
  victoryDialogue: [
    line(
      'sible',
      '말도 안 돼… 두 배가 넘는 병력과 마법사단까지 쏟아부었는데 철교 하나를 뚫지 못하다니!! 제4사단의 중보병 방진과 게르다의 마법 포격이 이토록 치밀할 줄이야… 퇴각하라!!',
      { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'byle',
      '칫… 또다시 쿼다 놈들에게 등을 보이게 되다니. 하지만 네유프 총군단장님께서 직접 출정하시면 이번처럼은 안 될 거다!',
      { scene: 'bridge', side: 'right' }
    ),
    line(
      'cassis',
      '해냈습니다…! 빗속에서 단 한 발짝도 물러서지 않고 아스틸 철교를 지켜냈어요!',
      { scene: 'bridge', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'esk',
      '훌륭히 버텼어, 카시스. 시블 녀석, 정석대로만 치고 들어오다 철교 병목에 스스로 갇혔더군. 그리고 반가운 소식이 있다—카리우트와 리시너가 설원에서 선왕 암살의 결정적 물증을 확보했어.',
      { scene: 'palace', side: 'left' }
    ),
    line(
      'gerda',
      '암호 문서를 해독해 흑막인 코넬 특무마도단장 ‘발더스 카인’의 은신처를 특정했습니다. 동부 황지의 크로노스 고대 유적입니다.',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'ryudas',
      '시시스 폐하를 그렇게 비열하게 해친 놈이 거기 숨어 있단 말이지? 카시스 폐하, 이번 토벌전은 우리 세 고아—나와 카리우트, 리시너에게 맡겨 주십시오!',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  defeatDialogue: [
    line(
      'krebs',
      '크윽… 철교 방위선이 무너졌습니다! 폐하, 제4사단이 끝까지 버틸 테니 어서 후방으로 피신하십시오…!',
      { scene: 'bridge', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'cassis',
      '크랩스 사단장…! 폭우에 시야가 가려 적의 마도 포격을 허용하고 말았군요. 아스틸 강을 내주었으니 다시 방어선을 짜야 합니다.',
      { scene: 'bridge', side: 'right' }
    ),
  ],
  reinforcements: [
    {
      turn: 7,
      phase: 'player',
      lines: [
        line(
          'ryudas',
          '늦어서 미안하다, 폐하! 제1사단 선봉대가 동부에서 강행군으로 도착했다! 라울 놈들, 지금부터 반격이다!!',
          { scene: 'bridge', side: 'left', emphasis: 'dramatic' }
        ),
        line(
          'sible',
          '뭐라고?! 제1사단이 벌써 여기까지 돌아왔단 말인가?! 말도 안 되는 행군 속도다!',
          { scene: 'bridge', side: 'right' }
        ),
      ],
      units: [
        createBattalion({
          id: 's3_q_ryudas_reinf',
          name: '제1사단 긴급증원대대',
          commanderId: 'ryudas',
          faction: 'quauda',
          divisionId: 'q_div1',
          divisionName: '쿼다 제1사단',
          isDivisionHQ: false,
          unitClass: 'infantry',
          x: 13,
          y: 3,
          facing: 'W',
          troops: 950,
          morale: 115,
        }),
      ],
    },
  ],
  specialEncounters: [
    {
      id: 's3_cassis_conrat',
      commanderA: 'cassis',
      commanderB: 'conrat',
      lines: [
        line(
          'conrat',
          '네가 바로 미치광이 왕의 어린 후계자인가? 고귀한 왕자님께서 빗속에 직접 총을 드시다니 가상하군!',
          { scene: 'bridge', side: 'right' }
        ),
        line(
          'cassis',
          '더 이상 라울의 볼모였던 소년이 아닙니다! 쿼다 백성의 피로 지킨 이 땅, 결코 넘기지 않겠습니다!',
          { scene: 'bridge', side: 'left' }
        ),
      ],
    },
    {
      id: 's3_krebs_byle',
      commanderA: 'krebs',
      commanderB: 'byle',
      lines: [
        line(
          'byle',
          '쿼다 제4사단장 크랩스 라듀… 콰이러스에서도 네 중보병대가 성가셨지. 오늘 여기서 깨부숴 주마!',
          { scene: 'bridge', side: 'right' }
        ),
        line(
          'krebs',
          '왕국 치안을 떠받치는 제4사단의 방패가 그리 쉽게 뚫릴 것 같으냐! 덤벼라, 바이르!',
          { scene: 'bridge', side: 'left' }
        ),
      ],
    },
  ],
};
