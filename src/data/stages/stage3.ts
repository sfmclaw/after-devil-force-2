import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제3장: 안개 낀 철교의 수성
 * - 원작 4장 '빗속에서'의 전율을 계승하는 폭우 속 철교 방어전!
 * - 라울에서 카시스를 구출했던 두 영웅(크랩스 제4사단 + 라듀스 근위대)과 게르다 마도단이
 *   시블 튜어·바이르·컨러트·엔리 나타르쥬의 대공세를 막아내고 제7턴 류더스 증원과 합류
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
    '주력 1사단과 제3사단·용기병대가 동부 전선으로 이동한 틈을 라울의 천재 참모 시블 튜어가 정확히 찔렀다. 폭우가 쏟아지는 아스틸 강 너머로 바이르 1사단장, 컨러트 기병사단, 엔리 나타르쥬의 마법사단이 밀려든다. 카시스 국왕과 철벽 제4사단장 크랩스, 라듀스 근위대, 게르다 마도단은 철교 병목에서 16턴을 버티거나 적 주력 9개 대대를 분쇄해야 한다.',
  tacticalHint:
    '① 강을 건널 수 있는 길은 북쪽·남쪽 [철교] 2곳뿐입니다. 크랩스 제4사단과 라듀스 근위 중보병을 다리 출구에 세워 병목을 틀어막으세요.\n② 게르다 마도병은 다리 뒤 안전한 위치에서 1턴 충전 후 철교 위에 뭉친 적에게 [마법 포격]을 꽂으면 사기를 단숨에 붕괴시킵니다.\n③ 상단 [위협] 토글로 엔리 등 적 마도병 6칸 사거리를 확인하고 [산개 대열]로 피해를 줄이세요. 5턴 적 증원 뒤 7턴에 류더스가 도착합니다!',
  tacticalFeat: {
    id: 's3_feat',
    title: '철교의 양대 선봉 격파',
    description: '라울 선봉장 바이르 대대와 컨러트 기병사단 직영대를 모두 격파하고 승리',
    type: 'kill_all_targets',
    targetUnitIds: ['s3_r_byle', 's3_r_conrat'],
  },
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
    protectUnitIds: ['s3_q_cassis', 's3_q_krebs', 's3_q_radus'],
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

    // === 쿼다 마도단 (게르다) & 왕실 근위기사단 (라듀스) ===
    createBattalion({
      id: 's3_q_gerda',
      name: '쿼다 마도사단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'q_mage',
      divisionName: '쿼다 마도단',
      isDivisionHQ: false,
      hasIndependentAura: true,
      unitClass: 'mage',
      x: 11,
      y: 4,
      facing: 'W',
      troops: 30,
    }),
    createBattalion({
      id: 's3_q_radus',
      name: '근위 우익기동대대',
      commanderId: 'radus',
      faction: 'quauda',
      divisionId: 'q_guard',
      divisionName: '쿼다 근위기사단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 11,
      y: 5,
      facing: 'W',
      formation: 'column',
      troops: 780,
      morale: 120,
      maxMorale: 120,
    }),

    // === 라울 침공군 (시블 참모 기획 · 바이르 & 컨러트 & 엔리 선봉) ===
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
      name: '라울 마법사단 엔리 직영',
      commanderId: 'enri',
      faction: 'raul',
      divisionId: 'r_mage',
      divisionName: '라울 마법사단',
      isDivisionHQ: true,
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
      divisionLeaderId: 'enri',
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
      '후후… 동부 설원에 제3사단과 화룡 용기병을 빼돌린 순간, 너의 수는 이미 내 손바닥 위에 올라왔다, 에스크 건블레이드! 사관학교 병기연습 때의 굴욕과 콰이러스의 치욕—오늘 이 아스틸 철교에서 이자까지 쳐서 갚아주마!',
      { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'byle',
      '시블 참모, 말이 길군. 콰이러스에서 패퇴한 오명을 씻으려면 저 철교를 내 제1사단 중보병으로 부숴버리는 수밖에 없다. 전열 앞으로!',
      { scene: 'bridge', side: 'right' }
    ),
    line(
      'enri',
      '강 건너에 게르다 크루저드의 청백색 마력 파장이 느껴지는군요. 11명으로 우리 왕립 마법사단을 농락했던 빚, 오늘 이 빗속에서 깨끗이 정산하겠어요.',
      { scene: 'bridge', side: 'right' }
    ),
    line(
      'cassis',
      '…이 차가운 빗소리, 지난해 벨츠성 빗속에서 마그너스 장군님을 잃었던 그날과 똑같군요. 카리우트와 리시너는 아직 동부에서 돌아오는 길인데…',
      { scene: 'bridge', side: 'left' }
    ),
    line(
      'partia',
      '폐하, 약한 소리 하지 마세요! 지금 다리 끝에 서 있는 크랩스 장군님도, 라듀스 단장님도, 모두 폐하의 등만 바라보고 있습니다. 폐하께서 버티셔야 쿼다가 버팁니다!',
      { scene: 'bridge', side: 'left' }
    ),
    line(
      'radus',
      '하하, 파르티아 아가씨 말이 백번 옳다! 폐하, 기억나십니까? 1년 전 크랩스와 내가 라울 수도에서 폐하를 모시고 탈출할 때도 이런 억수 같은 비가 내렸지요. 그때도 못 뚫린 우리 두 사람의 방패가 여기서 뚫릴 리 없잖습니까!',
      { scene: 'bridge', side: 'left' }
    ),
    line(
      'krebs',
      '그렇습니다, 폐하. 제4사단 중보병과 근위기사단이 이 두 철교 끝에 서 있는 한, 단 한 명의 라울병도 요새 안으로 들이지 않겠습니다!',
      { scene: 'bridge', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'gerda',
      '강 건너에 엔리 나타르쥬가 직접 나왔군요. 저도 북쪽 철교 입구를 겨냥해 마력을 모으겠으니, 영창이 끝날 때까지 다리 어귀를 사수해 주세요. 류더스의 제1사단이 강행군으로 회군할 때까지만 버티면 우리의 승리입니다!',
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
          '폭우 속에서도 엔리의 라울 마법사단이 영창에 들어갔습니다! 다리 어귀에 밀집한 대대는 즉시 대열 간격을 넓혀 산개 진형으로 충격을 흘려내세요!',
          { scene: 'bridge', side: 'left' }
        ),
        line(
          'enri',
          '후후, 빗줄기가 아무리 거세도 왕립 마도학파의 뇌전은 흐려지지 않습니다! 철교 위의 방패째로 태워 드리죠!',
          { scene: 'bridge', side: 'right' }
        ),
      ],
    },
  ],
  unitDefeatEvents: [
    {
      id: 's3_defeat_byle',
      targetUnitId: 's3_r_byle',
      lines: [
        line(
          'byle',
          '크윽… 이 좁은 철교 위에서 크랩스와 라듀스의 방벽을 끝내 뚫지 못했단 말인가! 분하지만 부상병을 거두어 강 서안으로 물러나라!',
          { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
        ),
      ],
    },
    {
      id: 's3_defeat_conrat',
      targetUnitId: 's3_r_conrat',
      lines: [
        line(
          'conrat',
          '말도 안 돼… 철교 위 화망에 군마들이 발을 딛지 못해! 시블 참모, 기병사단을 더 밀어 넣는 건 무모한 소모전일 뿐이다! 후퇴한다!',
          { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
        ),
      ],
    },
    {
      id: 's3_defeat_enri',
      targetUnitId: 's3_r_mage1',
      lines: [
        line(
          'enri',
          '아앗… 마도 결계가 찢어졌어! 게르다 크루저드, 이 원한은 본군 회전에서 반드시 되갚겠어요!',
          { scene: 'bridge', side: 'right' }
        ),
      ],
    },
  ],
  victoryDialogue: [
    line(
      'sible',
      '말도 안 돼… 두 배가 넘는 병력과 엔리의 마법사단까지 쏟아부었는데 철교 하나를 뚫지 못하다니!! 크랩스의 방진과 게르다의 포격이 이토록 치밀할 줄이야… 전군 퇴각하라!!',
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
      '훌륭히 버텼어, 카시스. 시블 녀석, 교범대로 압박해 들어오다 철교 병목에 스스로 갇혔더군. 그리고 기다리던 소식이 도착했다—카리우트와 리시너가 동부 설원에서 선왕 암살의 결정적 물증을 확보했어.',
      { scene: 'palace', side: 'left' }
    ),
    line(
      'gerda',
      '암호 문서를 해독해 흑막인 코넬 특무마도단장 ‘발더스 카인’과 내통자 바르가스 일당의 은신처를 특정했습니다. 동부 황지의 크로노스 고대 유적입니다.',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'ryudas',
      '시시스 폐하를 그렇게 비열하게 해친 놈들과 배신자 무리가 거기 숨어 있단 말이지? 카시스 폐하, 이번 토벌전은 우리 세 고아—나와 카리우트, 리시너에게 맡겨 주십시오!',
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
          '늦어서 미안하다, 폐하! 제1사단 선봉대가 동부에서 밤낮없이 강행군으로 도착했다! 라울 놈들, 지금부터 반격이다!!',
          { scene: 'bridge', side: 'left', emphasis: 'dramatic' }
        ),
        line(
          'sible',
          '뭐라고?! 제1사단이 벌써 여기까지 돌아왔단 말인가?! 상식을 벗어난 행군 속도다!',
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
          isDivisionHQ: true,
          unitClass: 'infantry',
          x: 13,
          y: 3,
          facing: 'W',
          troops: 950,
          morale: 115,
        }),
      ],
    },
    {
      turn: 5,
      phase: 'enemy',
      lines: [
        line(
          'sible',
          '쿼다의 증원이 당도하기 전에 숨통을 끊어야 한다! 내 직속 강습예비대까지 북쪽 가도로 투입하라—단숨에 철교 방어선을 무너뜨려라!',
          { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
        ),
        line(
          'krebs',
          '시블 튜어가 예비대까지 직접 끌고 나왔군! 제1사단이 도착할 때까지 앞으로 두 호흡이다—방패를 단단히 맞대라!',
          { scene: 'bridge', side: 'left' }
        ),
      ],
      units: [
        createBattalion({
          id: 's3_r_sible_res',
          name: '시블 직속 강습보병대',
          commanderId: 'sible',
          faction: 'raul',
          divisionId: 'r_div5',
          divisionName: '라울 혼성 공성군단',
          divisionLeaderId: 'byle',
          unitClass: 'infantry',
          x: 1,
          y: 4,
          facing: 'E',
          formation: 'line',
          troops: 820,
          morale: 110,
          aiBehavior: 'engaged',
          aggroRange: 8,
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
    {
      id: 's3_radus_byle',
      commanderA: 'radus',
      commanderB: 'byle',
      lines: [
        line(
          'radus',
          '오호, 라울 최강이라던 바이르 1사단장 아니신가! 빗물에 투구 녹슬기 전에 우리 근위기사단과 검이나 한번 섞어 보자고!',
          { scene: 'bridge', side: 'left' }
        ),
        line(
          'byle',
          '경박한 주둥아리군, 쿼다 근위대장! 그 여유가 언제까지 가나 보자!',
          { scene: 'bridge', side: 'right' }
        ),
      ],
    },
    {
      id: 's3_gerda_enri',
      commanderA: 'gerda',
      commanderB: 'enri',
      lines: [
        line(
          'enri',
          '드디어 마주 섰군요, 게르다 크루저드! 왕립 마도원 수석의 자존심을 걸고 당신의 술식을 깨뜨려 보이겠어요!',
          { scene: 'bridge', side: 'right' }
        ),
        line(
          'gerda',
          '학원의 교리만 외운 온실 속 마법으로 실전 마도단을 이길 수 있을 리 없지. 덤벼 봐라, 엔리!',
          { scene: 'bridge', side: 'left' }
        ),
      ],
    },
  ],
};
