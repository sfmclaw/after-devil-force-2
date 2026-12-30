import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제5장(최종장): 철의 요람, 북방의 맹주
 * - 라울 북방 총군단(네유프 위다이·시블·바이르·컨러트·엔리) vs 코넬 동부 원정 본대(아르카스 원수) vs 쿼다 전군
 * - 4턴 리시너 용기병·라듀스 근위대 극적 측면 증원 + 양대 총사령관 순차 격파 드라마 + 완전 자주 독립 에필로그!
 */
const MAP_ROWS = [
  'SSSS..SSFFSS...SSS',
  'SSS..RSSSSRS..SS.S',
  'SS..RR.SS.RR..S..S',
  '....R..FF..R.....S',
  '..FFR..FF..RR..FF.',
  'RRRRR......RR..FF.',
  '....R..FF...RR....',
  '....RR.FFF...RR...',
  '.FF..RR..WW...RR..',
  '.FF...RRRRRR...R..',
  '.......WW..RR..RR.',
  '....FF......RR.RC.',
  '....FF.......RRR..',
  '.............R....',
];

export const STAGE_5: StageDefinition = {
  id: 5,
  chapterLabel: '최종장',
  title: '철의 요람, 북방의 맹주',
  subtitle: '라울·코넬 국경 대평원 삼국 회전',
  dateText: '월명력 217년 초겨울',
  locationText: '콰이러스 남동부 · 아크로디아 관문 대평원',
  mapPin: { x: 432, y: 372 },
  defaultScene: 'plains',
  parTurns: 14,
  weather: 'snow',
  width: 18,
  height: 14,
  grid: parseTerrainGrid(MAP_ROWS),
  briefingSummary:
    '서쪽 도로에서는 라울의 명장 네유프 위다이 총군단장과 바이르·컨러트·엔리가, 북쪽 설원에서는 코넬 제국 동부원정군 아르카스 원수가 동시에 쿼다 국경 대평원으로 진격해 왔다. 쿼다 왕국 전 사단이 총집결한 운명의 최종 결전. 제4턴에는 북서쪽 고갯길을 우회한 리시너 용기병대와 라듀스 근위대가 적의 배후에 출현한다. 두 대국의 총사령 대대를 모두 격파하거나 적 11개 대대를 분쇄해 쿼다의 완전 자주 독립을 쟁취하라!',
  tacticalHint:
    '① 북쪽 설원의 코넬군은 쿼다군보다 설원 이동이 느립니다. 카리우트 제3사단과 류더스 제1사단으로 설원 북측을 선제 제압하세요.\n② 서쪽 도로의 라울 총군단은 크랩스 제4사단 중보병과 카시스 제2사단, 게르다 마도단으로 숲과 도로를 끼고 요격 사격으로 맞이하세요.\n③ 제4턴 북서쪽에 등장하는 리시너(용기병)와 라듀스(근위대)로 적 마도병과 총사령 대대의 후방을 강타하면 전세를 단숨에 뒤집을 수 있습니다.',
  tacticalFeat: {
    id: 's5_feat',
    title: '양대 제국 총사령관 동시 격파',
    description: '라울 총사령 네유프 직영대와 코넬 원정사령 아르카스 직영대를 모두 직접 격파하여 승리',
    type: 'kill_all_targets',
    targetUnitIds: ['s5_r_neyuf', 's5_c_arkas'],
  },
  victory: {
    type: 'kill_targets_or_count',
    description:
      '라울 총사령(네유프) & 코넬 원정 사령(아르카스) 모두 격파, 또는 적 11개 대대 격멸',
    targetUnitIds: ['s5_r_neyuf', 's5_c_arkas'],
    requiredKills: 11,
  },
  defeat: {
    description: '최후 방위 거점(16, 11) 돌파 또는 쿼다군 각 사단 직영대대 괴멸',
    protectCastle: { x: 16, y: 11 },
    protectUnitIds: ['s5_q_cassis', 's5_q_ryudas', 's5_q_kariut', 's5_q_krebs'],
    protectAllDivisionHQ: true,
  },
  initialUnits: [
    // === 쿼다 제1사단 (류더스) ===
    createBattalion({
      id: 's5_q_ryudas',
      name: '제1사단 직영대대',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 11,
      y: 6,
      facing: 'N',
      troops: 1000,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's5_q_rosaburtz',
      name: '제1사단 전위대대',
      commanderId: 'officer_quauda',
      commanderName: '로사부르츠',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'infantry',
      x: 12,
      y: 5,
      facing: 'N',
      troops: 950,
      battalionStats: { meleeAtk: 1.2, fireAtk: 1.15 },
    }),
    createBattalion({
      id: 's5_q_hayris',
      name: '제1사단 후위중보병',
      commanderId: 'officer_quauda',
      commanderName: '헤이리스 가제트',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'heavy_infantry',
      x: 13,
      y: 6,
      facing: 'N',
      formation: 'column',
      troops: 720,
    }),

    // === 쿼다 제2사단 (카시스 국왕) ===
    createBattalion({
      id: 's5_q_cassis',
      name: '제2사단 직영대대',
      commanderId: 'cassis',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 13,
      y: 9,
      facing: 'W',
      troops: 920,
      morale: 125,
      maxMorale: 125,
    }),
    createBattalion({
      id: 's5_q_noel',
      name: '제2사단 전위대대',
      commanderId: 'officer_quauda',
      commanderName: '노엘 루퍼스',
      faction: 'quauda',
      divisionId: 'q_div2',
      divisionName: '쿼다 제2사단',
      divisionLeaderId: 'cassis',
      unitClass: 'infantry',
      x: 11,
      y: 9,
      facing: 'W',
      troops: 760,
    }),

    // === 쿼다 제3사단 (카리우트 기병 + 리리나) ===
    createBattalion({
      id: 's5_q_kariut',
      name: '제3사단 직영기병대대',
      commanderId: 'kariut',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      isDivisionHQ: true,
      unitClass: 'cavalry',
      x: 14,
      y: 4,
      facing: 'N',
      troops: 840,
    }),
    createBattalion({
      id: 's5_q_kref',
      name: '제3사단 좌익기병대대',
      commanderId: 'officer_quauda',
      commanderName: '크레프 바턴',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      divisionLeaderId: 'kariut',
      unitClass: 'cavalry',
      x: 15,
      y: 5,
      facing: 'N',
      troops: 720,
    }),
    createBattalion({
      id: 's5_q_lirina',
      name: '제3사단 좌익보병대대',
      commanderId: 'lirina',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      divisionLeaderId: 'kariut',
      unitClass: 'infantry',
      x: 14,
      y: 6,
      facing: 'N',
      troops: 700,
    }),

    // === 쿼다 제4사단 (크랩스) ===
    createBattalion({
      id: 's5_q_krebs',
      name: '제4사단 직영중보병',
      commanderId: 'krebs',
      faction: 'quauda',
      divisionId: 'q_div4',
      divisionName: '쿼다 제4사단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 9,
      y: 9,
      facing: 'W',
      formation: 'square',
      troops: 920,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's5_q_keith',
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
      formation: 'column',
      troops: 780,
    }),

    // === 쿼다 마도단 (게르다) ===
    createBattalion({
      id: 's5_q_gerda',
      name: '쿼다 마도사단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'q_mage',
      divisionName: '쿼다 마도단',
      isDivisionHQ: false,
      hasIndependentAura: true,
      unitClass: 'mage',
      x: 12,
      y: 8,
      facing: 'W',
      troops: 35,
    }),

    // === 라울 북방 총군단 (서부 진격) ===
    createBattalion({
      id: 's5_r_neyuf',
      name: '라울 총사령 네유프 직영',
      commanderId: 'neyuf',
      faction: 'raul',
      divisionId: 'r_main',
      divisionName: '라울 북방 총군단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 2,
      y: 6,
      facing: 'E',
      formation: 'square',
      troops: 1120,
      morale: 120,
      maxMorale: 120,
      aiBehavior: 'advance',
      aggroRange: 6,
      isObjectiveTarget: true,
    }),
    createBattalion({
      id: 's5_r_byle',
      name: '라울 제1사단 바이르 대대',
      commanderId: 'byle',
      faction: 'raul',
      divisionId: 'r_main',
      divisionName: '라울 북방 총군단',
      divisionLeaderId: 'neyuf',
      unitClass: 'heavy_infantry',
      x: 4,
      y: 6,
      facing: 'E',
      formation: 'column',
      troops: 1020,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's5_r_inf1',
      name: '라울 제1사단 보병대대',
      commanderId: 'officer_raul',
      commanderName: '클로드 대령',
      faction: 'raul',
      divisionId: 'r_main',
      divisionName: '라울 북방 총군단',
      divisionLeaderId: 'neyuf',
      unitClass: 'infantry',
      x: 5,
      y: 8,
      facing: 'E',
      troops: 880,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's5_r_inf2',
      name: '라울 제2사단 보병대대',
      commanderId: 'officer_raul',
      commanderName: '필립 중령',
      faction: 'raul',
      divisionId: 'r_main',
      divisionName: '라울 북방 총군단',
      divisionLeaderId: 'neyuf',
      unitClass: 'infantry',
      x: 4,
      y: 9,
      facing: 'E',
      troops: 860,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's5_r_conrat',
      name: '컨러트 제3기병 직영대',
      commanderId: 'conrat',
      faction: 'raul',
      divisionId: 'r_div3',
      divisionName: '라울 제3기병사단',
      isDivisionHQ: true,
      unitClass: 'cavalry',
      x: 3,
      y: 10,
      facing: 'E',
      troops: 920,
      aiBehavior: 'engaged',
      aggroRange: 7,
    }),
    createBattalion({
      id: 's5_r_mage',
      name: '라울 마법사단 엔리 직영',
      commanderId: 'enri',
      faction: 'raul',
      divisionId: 'r_main',
      divisionName: '라울 북방 총군단',
      divisionLeaderId: 'neyuf',
      unitClass: 'mage',
      x: 3,
      y: 8,
      facing: 'E',
      troops: 30,
      aiBehavior: 'advance',
      aggroRange: 7,
    }),

    // === 코넬 제국 동부 원정 본대 (북부 설원 진격) ===
    createBattalion({
      id: 's5_c_arkas',
      name: '코넬 원정사령 아르카스',
      commanderId: 'arkas',
      faction: 'cornell',
      divisionId: 'c_main',
      divisionName: '코넬 동부 원정 본대',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 11,
      y: 1,
      facing: 'S',
      formation: 'square',
      troops: 1080,
      morale: 115,
      maxMorale: 115,
      aiBehavior: 'advance',
      aggroRange: 6,
      isObjectiveTarget: true,
    }),
    createBattalion({
      id: 's5_c_hvy1',
      name: '코넬 제1철갑중보병',
      commanderId: 'officer_cornell',
      commanderName: '지크프리트 대령',
      faction: 'cornell',
      divisionId: 'c_main',
      divisionName: '코넬 동부 원정 본대',
      divisionLeaderId: 'arkas',
      unitClass: 'heavy_infantry',
      x: 10,
      y: 2,
      facing: 'S',
      formation: 'column',
      troops: 940,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's5_c_inf1',
      name: '코넬 제1원정보병대대',
      commanderId: 'officer_cornell',
      commanderName: '마티아스 중령',
      faction: 'cornell',
      divisionId: 'c_main',
      divisionName: '코넬 동부 원정 본대',
      divisionLeaderId: 'arkas',
      unitClass: 'infantry',
      x: 12,
      y: 2,
      facing: 'S',
      troops: 860,
      aiBehavior: 'engaged',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's5_c_cav1',
      name: '코넬 제국 창기병대대',
      commanderId: 'officer_cornell',
      commanderName: '로렌츠 소령',
      faction: 'cornell',
      divisionId: 'c_main',
      divisionName: '코넬 동부 원정 본대',
      divisionLeaderId: 'arkas',
      unitClass: 'cavalry',
      x: 14,
      y: 1,
      facing: 'S',
      troops: 880,
      aiBehavior: 'engaged',
      aggroRange: 7,
    }),
    createBattalion({
      id: 's5_c_inf2',
      name: '코넬 제2원정보병대대',
      commanderId: 'officer_cornell',
      commanderName: '율리우스 소령',
      faction: 'cornell',
      divisionId: 'c_main',
      divisionName: '코넬 동부 원정 본대',
      divisionLeaderId: 'arkas',
      unitClass: 'infantry',
      x: 8,
      y: 2,
      facing: 'S',
      troops: 840,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's5_c_mage',
      name: '코넬 원정 마도포격대',
      commanderId: 'officer_cornell',
      commanderName: '마도장교 아스트라',
      faction: 'cornell',
      divisionId: 'c_main',
      divisionName: '코넬 동부 원정 본대',
      divisionLeaderId: 'arkas',
      unitClass: 'mage',
      x: 9,
      y: 1,
      facing: 'S',
      troops: 30,
      aiBehavior: 'advance',
      aggroRange: 7,
    }),
  ],
  openingDialogue: [
    line(
      'neyuf',
      '…참으로 기이한 인연이군. 서쪽에선 우리 라울이, 북쪽에선 천년 숙적 코넬이 동시에 이 작은 산악 왕국 앞에서 군기를 펼치게 되다니.',
      { scene: 'plains', side: 'right' }
    ),
    line(
      'sible',
      '네유프 군단장님, 코넬 원정군이 콰이러스의 관문을 먼저 장악하면 서방 전체가 위태롭습니다! 조국 이에루나조차 지키지 못한 망국의 유민 에스크 따위가 짠 판을 지금 즉시 정면 돌파로 찢어 놓아야 합니다!',
      { scene: 'plains', side: 'right' }
    ),
    line(
      'arkas',
      '라울의 명장 네유프 위다이인가… 발더스의 불장난은 실패했지만, 결과적으로 훠리스의 관문을 제국 손에 쥘 기회가 왔군. 동부 원정 본대, 설원을 넘어 남하하라!',
      { scene: 'plains', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'esk',
      '흥, 시블 녀석… 아직도 사관학교 책상머리 셈법이군. 조국 이에루나가 두 대국의 아귀다툼 속에 갈가리 찢기는 걸 내 눈으로 보았기에, 나는 두 제국이 절대로 한 배를 탈 수 없다는 걸 누구보다 잘 안다.',
      { scene: 'plains', side: 'left' }
    ),
    line(
      'cassis',
      '서쪽의 진홍 깃발과 북쪽의 암녹 깃발이 동시에 새벽 지평선을 뒤덮었군요… 하지만 이상하게도, 이제는 조금도 두렵지 않습니다.',
      { scene: 'plains', side: 'left' }
    ),
    line(
      'ryudas',
      '당연하지, 폐하! 여기 선 1사단부터 4사단, 마도단까지—모두가 죽을 고비를 함께 넘긴 쿼다 최강의 전우들이니까!',
      { scene: 'plains', side: 'left' }
    ),
    line(
      'kariut',
      '북쪽 설원은 우리 쿼다군의 텃밭입니다. 제3사단과 1사단이 코넬의 선봉을 눈밭에 묶어두는 동안, 제2·4사단이 서쪽 도로의 라울군을 저지하겠습니다.',
      { scene: 'plains', side: 'left' }
    ),
    line(
      'esk',
      '기억해라, 전원. 두 제국을 전멸시킬 필요는 없다. 라울의 네유프 직영대와 코넬의 아르카스 원정 사령—저 두 깃발만 이 평원에 꺾어 놓으면, 두 대국은 서로의 배후를 경계하며 물러날 수밖에 없어! 제4턴까지 버티면 북서쪽 고갯길에서 리시너와 라듀스가 적의 옆구리를 찢어줄 거다. 자—아대륙 훠리스의 역사를 새로 쓰자!!',
      { scene: 'plains', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  turnEvents: [
    {
      id: 's5_turn7_turning',
      turn: 7,
      lines: [
        line(
          'neyuf',
          '북쪽 코넬 원정군도 쿼다군의 맹공에 흔들리고 있군… 에스크 건블레이드, 처음부터 우리 양국을 이 대평원에 불러모아 서로 발목을 잡게 할 셈이었나!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'esk',
          '지금이야, 카시스! 두 제국의 전열이 모두 흐트러졌다. 남은 화력을 양국 총사령 대대에 집중해 종지부를 찍어라!',
          { scene: 'plains', side: 'left', emphasis: 'dramatic' }
        ),
      ],
    },
  ],
  unitDefeatEvents: [
    {
      id: 's5_defeat_neyuf',
      targetUnitId: 's5_r_neyuf',
      lines: [
        line(
          'neyuf',
          '크윽… 내 총사령 직영대가 무너지다니! 코넬군이 북쪽에 건재한 상태에서 더 이상의 출혈은 라울 본토를 위태롭게 한다… 전군, 대열을 수습해 서쪽으로 물러나라!',
          { scene: 'plains', side: 'right', emphasis: 'dramatic' }
        ),
      ],
    },
    {
      id: 's5_defeat_arkas',
      targetUnitId: 's5_c_arkas',
      lines: [
        line(
          'arkas',
          '이럴 수가… 제국 최정예 중보병 방진이 북방 소국의 화력과 기동 앞에 꺾였단 말인가! 라울군이 옆구리를 찌르기 전에 산맥 너머로 본대를 물려라!',
          { scene: 'plains', side: 'right', emphasis: 'dramatic' }
        ),
      ],
    },
  ],
  victoryDialogue: [
    line(
      'neyuf',
      '…완벽한 패배로군. 미치광이 왕 시시스가 남긴 후계자와 참모는, 선왕보다도 훨씬 강인하고 현명한 지도자로 성장했어. 전군 퇴각—라울 국왕 폐하께 쿼다와의 불평등 조약 폐기와 대등한 강화 조약을 건의하겠다.',
      { scene: 'plains', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'sible',
      '군단장님…! 에스크 건블레이드… 네 녀석의 판 위에서 또다시 춤을 추고 말았구나… 하지만 언젠가, 반드시 다시 겨루자!',
      { scene: 'plains', side: 'right' }
    ),
    line(
      'arkas',
      '북방의 산악 소국이 2000년 제국과 라울을 동시에 물러서게 만들다니… 참으로 두려운 ‘철의 요람’이로군. 원정 본대, 산맥 너머로 철수한다!',
      { scene: 'plains', side: 'right' }
    ),
    line(
      'ryudas',
      '코넬 원정 본대도 북쪽 설원 너머로 물러났다!! 우리가… 우리가 양대 제국을 동시에 꺾었다고!!',
      { scene: 'plains', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'kariut',
      '리시너와 라듀스의 측면 급습, 그리고 모두의 사단이 하나처럼 맞물린 승리였습니다. 이제 어느 나라도 쿼다를 방패막이나 속국이라 부르지 못할 겁니다.',
      { scene: 'plains', side: 'left' }
    ),
    line(
      'edius',
      '폐하, 양국 사절단으로부터 정식 휴전 및 자주 독립 승인 협정 초안이 도착했습니다! …형으로서, 그리고 재상으로서 진심으로 부끄럽고 또 자랑스럽습니다.',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'partia',
      '폐하, 정말… 정말 고생 많으셨어요! 이제는 조금 쉬셔도 되겠지요?',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'esk',
      '흥, 또 조용히 지내고 싶다고 할 참이냐, 카시스? 어림없어. 독립국으로서 조약 비준, 광공업 재건, 국경 수비대 개편… 앞으로 해야 할 일이 산더미라고.',
      { scene: 'palace', side: 'left' }
    ),
    line(
      'cassis',
      '하하… 1년 전 콰이러스에서 이겼을 때랑 똑같은 말을 하시는군요, 에스크. 하지만 이제는 도망치지 않겠습니다. 미치광이 왕의 유산을 넘어—지금부터가 진정한 우리 쿼다의 시대입니다!',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  defeatDialogue: [
    line(
      'cassis',
      '아아… 양대 강대국의 파도를 끝내 막아내지 못했군요… 하지만 쿼다의 불꽃은 결코 꺼지지 않습니다…',
      { scene: 'plains', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'esk',
      '고개를 들게, 폐하. 아크로디아의 패배는 끝이 아니다—우리가 살아남아 다시 전열을 가다듬는 한, 북방의 검은 반드시 되살아나니까.',
      { scene: 'plains', side: 'right' }
    ),
  ],
  reinforcements: [
    {
      turn: 4,
      phase: 'player',
      lines: [
        line(
          'risina',
          '기다리셨습니다! 장갑척탄기병지대, 예정대로 북서쪽 고갯길을 우회 완료했습니다!',
          { scene: 'plains', side: 'left', emphasis: 'dramatic' }
        ),
        line(
          'radus',
          '하하! 라울과 코넬 놈들, 뒤통수가 아주 시원하게 비어 있군! 자, 화려하게 판을 뒤집어 볼까!',
          { scene: 'plains', side: 'left', emphasis: 'dramatic' }
        ),
      ],
      units: [
        createBattalion({
          id: 's5_q_risina_reinf',
          name: '장갑척탄기병지대',
          commanderId: 'risina',
          faction: 'quauda',
          divisionId: 'q_dragoon',
          divisionName: '쿼다 용기병지대',
          isDivisionHQ: true,
          unitClass: 'dragoon',
          x: 5,
          y: 2,
          facing: 'S',
          troops: 1000,
          morale: 125,
          maxMorale: 125,
        }),
        createBattalion({
          id: 's5_q_radus_reinf',
          name: '근위 우익대대',
          commanderId: 'radus',
          faction: 'quauda',
          divisionId: 'q_guard',
          divisionName: '쿼다 근위기사단',
          isDivisionHQ: true,
          unitClass: 'heavy_infantry',
          x: 6,
          y: 3,
          facing: 'S',
          formation: 'column',
          troops: 850,
          morale: 125,
          maxMorale: 125,
        }),
      ],
    },
  ],
  specialEncounters: [
    {
      id: 's5_cassis_neyuf',
      commanderA: 'cassis',
      commanderB: 'neyuf',
      lines: [
        line(
          'neyuf',
          '어린 국왕께서 직접 전선 한가운데에 서시다니… 시시스 공의 피는 속일 수 없는 모양이군. 경의를 표해 전력으로 상대해 드리겠다!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'cassis',
          '네유프 군단장님, 당신이 라울 최고의 명장인 줄은 잘 압니다. 하지만 쿼다의 운명은 라울이 아니라 우리 스스로 결정하겠습니다!',
          { scene: 'plains', side: 'left' }
        ),
      ],
    },
    {
      id: 's5_cassis_arkas',
      commanderA: 'cassis',
      commanderB: 'arkas',
      lines: [
        line(
          'arkas',
          '네가 시시스 쿼다 8세의 어린 아들인가. 2000년 코넬 제국의 철갑 본대 앞에서도 눈을 피하지 않다니, 제법 왕다운 기개로군!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'cassis',
          '제국의 역사만큼이나 우리 쿼다 백성의 삶도 소중합니다, 아르카스 원수님! 이 평원에서 한 걸음도 더 나아가실 수 없습니다!',
          { scene: 'plains', side: 'left' }
        ),
      ],
    },
    {
      id: 's5_kariut_conrat',
      commanderA: 'kariut',
      commanderB: 'conrat',
      lines: [
        line(
          'conrat',
          '드디어 만났구나, 카리우트 웨그너! 훠리스 대륙 최고의 기병 지휘관이 누구인지 오늘 결판을 내자!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'kariut',
          '개인적인 명예 싸움에 어울릴 여유는 없습니다. 전술과 규율의 격차를 보여드리죠, 컨러트 사단장.',
          { scene: 'plains', side: 'left' }
        ),
      ],
    },
    {
      id: 's5_ryudas_byle',
      commanderA: 'ryudas',
      commanderB: 'byle',
      lines: [
        line(
          'byle',
          '쿼다 제1사단장 류더스! 콰이러스에서의 승부는 아직 끝나지 않았다! 정면으로 붙어보자!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'ryudas',
          '좋아, 바이르! 내 1사단이 라울 최강 1사단보다 한 수 위라는 걸 오늘 확실히 새겨 주마!',
          { scene: 'plains', side: 'left' }
        ),
      ],
    },
    {
      id: 's5_risina_arkas',
      commanderA: 'risina',
      commanderB: 'arkas',
      lines: [
        line(
          'arkas',
          '설원의 보급선을 태우고 이제 내 본진 옆구리까지 찌르다니—네가 쿼다의 화룡 리시너인가!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'risina',
          '아르카스 원수님, 2000년 제국의 자부심에는 경의를 표합니다만… 쿼다의 하늘 아래에선 물러나 주셔야겠습니다!',
          { scene: 'plains', side: 'left' }
        ),
      ],
    },
    {
      id: 's5_gerda_enri',
      commanderA: 'gerda',
      commanderB: 'enri',
      lines: [
        line(
          'enri',
          '아스틸 철교에서의 승부, 이 대평원 눈보라 속에서 끝장을 보겠어요, 게르다!',
          { scene: 'plains', side: 'right' }
        ),
        line(
          'gerda',
          '좋아, 엔리 나타르쥬. 왕립 마도원과 쿼다 마도단 중 누구의 술식이 전장을 지배하는지 결판을 내자!',
          { scene: 'plains', side: 'left' }
        ),
      ],
    },
  ],
};
