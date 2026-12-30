import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제4장: 흑염의 진상
 * - 선왕 시시스 8세와 세 고아(류더스·카리우트·리시너)의 과거 회상 및 암살 원흉 '발더스 카인'·내통자 '바르가스 대령' 심판전!
 */
const MAP_ROWS = [
  'WWFF....WWWWW.FF',
  'W..RR..FF...W..F',
  '...WRR..W..RRR..',
  '..FF.RR.W.RR.W..',
  '.....WRRRWR..W..',
  '.WW..W...W..FF..',
  'RRRRRR..WW..RC.W',
  '.WW..W...W..FF..',
  '.....WRRRWR..W..',
  '..FF.RR.W.RR.W..',
  '...WRR..W..RRR..',
  'W..RR..FF...W..F',
  'WWFF....WWWWW.FF',
];

export const STAGE_4: StageDefinition = {
  id: 4,
  chapterLabel: '제4장',
  title: '흑염의 진상',
  subtitle: '고대 유적 특무마도단 섬멸전',
  dateText: '월명력 217년 초가을',
  locationText: '동부 황지 · 크로노스 고대 유적 성채',
  mapPin: { x: 616, y: 312 },
  defaultScene: 'ruins',
  parTurns: 13,
  weather: 'fog',
  width: 16,
  height: 13,
  grid: parseTerrainGrid(MAP_ROWS),
  briefingSummary:
    '설원 병참기지에서 확보한 암호 문서와 게르다의 추적으로, 선왕 시시스 쿼다 폭사 사건의 진짜 배후가 코넬 제국 특무마도단장 발더스 카인과 구군부 포러스파 잔당 바르가스 대령임이 밝혀졌다. 안개 낀 동부 황지 유적에 포진한 다수의 마도병과 철갑 호위대를 뚫고, 암살의 원흉 발더스 카인의 직영 마도대대를 격멸하라.',
  tacticalHint:
    '① 적 마도병 3개 부대가 6칸 마름모 사거리로 중앙 통로를 노립니다. 상단 [위협] 버튼으로 사거리를 파악하고 [산개 대열]로 피해를 최소화하세요.\n② 카리우트 제3사단 기병대와 리시너 용기병으로 좌우 측면을 돌파해 충전 중인 적 마도병을 먼저 각개격파하세요.\n③ 보스 발더스 카인은 정예 호위 마도사(240명)를 거느려 일격에 쓰러지지 않습니다. 사기를 깎은 뒤 종렬 돌격이나 척탄으로 마무리하세요.',
  tacticalFeat: {
    id: 's4_feat',
    title: '암살 공범 완전 숙청',
    description: '구군부 내통자 바르가스 대대와 특무마도 포격대 2개 분대, 발더스 본대를 모두 격멸',
    type: 'kill_all_targets',
    targetUnitIds: ['s4_c_inf1', 's4_c_mage1', 's4_c_mage2', 's4_c_baldus'],
  },
  victory: {
    type: 'kill_targets',
    description: '코넬 특무마도단장 발더스 카인 직영대대 격멸',
    targetUnitIds: ['s4_c_baldus'],
  },
  defeat: {
    description: '아군 사단 직영대대 괴멸 또는 22턴 초과',
    turnLimit: 22,
    protectUnitIds: ['s4_q_ryudas', 's4_q_kariut', 's4_q_risina', 's4_q_radus'],
    protectAllDivisionHQ: true,
  },
  initialUnits: [
    // === 쿼다 추격 정예군 ===
    createBattalion({
      id: 's4_q_ryudas',
      name: '제1사단 직영대대',
      commanderId: 'ryudas',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      isDivisionHQ: true,
      unitClass: 'infantry',
      x: 2,
      y: 6,
      facing: 'E',
      troops: 1000,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's4_q_rosaburtz',
      name: '제1사단 전위대대',
      commanderId: 'officer_quauda',
      commanderName: '로사부르츠',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'infantry',
      x: 3,
      y: 5,
      facing: 'E',
      troops: 950,
      battalionStats: { meleeAtk: 1.2, fireAtk: 1.15 },
    }),
    createBattalion({
      id: 's4_q_hayris',
      name: '제1사단 후위중보병',
      commanderId: 'officer_quauda',
      commanderName: '헤이리스 가제트',
      faction: 'quauda',
      divisionId: 'q_div1',
      divisionName: '쿼다 제1사단',
      divisionLeaderId: 'ryudas',
      unitClass: 'heavy_infantry',
      x: 3,
      y: 7,
      facing: 'E',
      formation: 'column',
      troops: 700,
    }),
    createBattalion({
      id: 's4_q_radus',
      name: '근위 우익대대',
      commanderId: 'radus',
      faction: 'quauda',
      divisionId: 'q_guard',
      divisionName: '쿼다 근위기사단',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 4,
      y: 6,
      facing: 'E',
      formation: 'wedge',
      troops: 840,
      morale: 120,
      maxMorale: 120,
    }),
    createBattalion({
      id: 's4_q_risina',
      name: '장갑척탄기병지대',
      commanderId: 'risina',
      faction: 'quauda',
      divisionId: 'q_dragoon',
      divisionName: '쿼다 용기병지대',
      isDivisionHQ: true,
      unitClass: 'dragoon',
      x: 2,
      y: 9,
      facing: 'E',
      troops: 1000,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's4_q_kariut',
      name: '제3사단 직영기병대대',
      commanderId: 'kariut',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      isDivisionHQ: true,
      unitClass: 'cavalry',
      x: 2,
      y: 3,
      facing: 'E',
      troops: 800,
    }),
    createBattalion({
      id: 's4_q_kref',
      name: '제3사단 좌익기병대대',
      commanderId: 'officer_quauda',
      commanderName: '크레프 바턴',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      divisionLeaderId: 'kariut',
      unitClass: 'cavalry',
      x: 3,
      y: 2,
      facing: 'E',
      troops: 680,
    }),
    createBattalion({
      id: 's4_q_gerda',
      name: '쿼다 마도사단',
      commanderId: 'gerda',
      faction: 'quauda',
      divisionId: 'q_mage',
      divisionName: '쿼다 마도단',
      isDivisionHQ: false,
      hasIndependentAura: true,
      unitClass: 'mage',
      x: 1,
      y: 6,
      facing: 'E',
      troops: 30,
    }),

    // === 코넬 특무마도단 (발더스 카인) & 포러스파 망명 배신자 (바르가스) ===
    createBattalion({
      id: 's4_c_baldus',
      name: '발더스 특무마도 직영대',
      commanderId: 'baldus',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      isDivisionHQ: true,
      unitClass: 'mage',
      x: 13,
      y: 6,
      facing: 'W',
      formation: 'square',
      troops: 240,
      morale: 120,
      maxMorale: 120,
      aiBehavior: 'guard',
      aggroRange: 6,
      isObjectiveTarget: true,
    }),
    createBattalion({
      id: 's4_c_mage1',
      name: '특무마도 북부포격대',
      commanderId: 'officer_cornell',
      commanderName: '마도장교 켈베르',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'mage',
      x: 10,
      y: 3,
      facing: 'W',
      troops: 30,
      aiBehavior: 'guard',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's4_c_mage2',
      name: '특무마도 남부포격대',
      commanderId: 'officer_cornell',
      commanderName: '마도장교 네로',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'mage',
      x: 10,
      y: 9,
      facing: 'W',
      troops: 30,
      aiBehavior: 'guard',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's4_c_hvy1',
      name: '특무 철갑호위 제1대대',
      commanderId: 'officer_cornell',
      commanderName: '베르그 대령',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'heavy_infantry',
      x: 11,
      y: 6,
      facing: 'W',
      formation: 'square',
      troops: 980,
      aiBehavior: 'guard',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's4_c_hvy2',
      name: '특무 철갑호위 제2대대',
      commanderId: 'officer_cornell',
      commanderName: '그레고르 중령',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'heavy_infantry',
      x: 8,
      y: 4,
      facing: 'W',
      formation: 'column',
      troops: 920,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's4_c_hvy3',
      name: '특무 철갑호위 제3대대',
      commanderId: 'officer_cornell',
      commanderName: '하르트만 중령',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'heavy_infantry',
      x: 8,
      y: 8,
      facing: 'W',
      formation: 'column',
      troops: 920,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's4_c_inf1',
      name: '구군부 포러스파 배신대대',
      commanderId: 'vargas',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'infantry',
      x: 7,
      y: 6,
      facing: 'W',
      troops: 840,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's4_c_cav1',
      name: '제국 유격기병 제1대대',
      commanderId: 'officer_cornell',
      commanderName: '발터 소령',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'cavalry',
      x: 9,
      y: 1,
      facing: 'W',
      troops: 820,
      aiBehavior: 'advance',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's4_c_cav2',
      name: '제국 유격기병 제2대대',
      commanderId: 'officer_cornell',
      commanderName: '에리히 소령',
      faction: 'cornell',
      divisionId: 'c_spec',
      divisionName: '코넬 특무마도단',
      divisionLeaderId: 'baldus',
      unitClass: 'cavalry',
      x: 9,
      y: 11,
      facing: 'W',
      troops: 820,
      aiBehavior: 'advance',
      aggroRange: 6,
    }),
  ],
  openingDialogue: [
    line(
      'sisis',
      '…류더스, 카리우트, 리시너. 귀족 놈들은 혈통도 없는 전장의 고아들에게 사단기와 신형 화룡을 맡긴 나를 미치광이라 부른다. 허나 낡은 가문 따위가 아니라, 같은 진흙탕을 구르며 살아남은 너희 셋이야말로 내 자랑이자 쿼다의 미래다.',
      { scene: 'palace', side: 'left', emphasis: 'memory' }
    ),
    line(
      'ryudas',
      '폐하, 저희 셋의 목숨은 그날 폐하께서 거두어 주신 날부터 이미 쿼다의 것입니다! 누가 뭐래도 폐하의 뜻은 저희가 끝까지 지켜 보이겠습니다!',
      { scene: 'palace', side: 'right', emphasis: 'memory' }
    ),
    line(
      'sisis',
      '하하, 든든하구나. 혹여 내가 그날을 보지 못하고 먼저 눈을 감더라도… 어린 카시스를 잘 부탁한다. 누구도 홀로 죽게 두지 마라.',
      { scene: 'palace', side: 'left', emphasis: 'memory' }
    ),
    line(
      'baldus',
      '미치광이 왕이 길바닥에서 주워 키운 고아들이 안개를 뚫고 여기까지 냄새를 맡아 찾아왔군. …그래, 지난해 병기공장을 흑염으로 불태워 시시스 쿼다를 지워버린 건 바로 나다.',
      { scene: 'ruins', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'vargas',
      '흥, 시시스 따위는 자업자득이었다! 천한 길거리 고아들과 외국 용병들에게 사단장 자리를 퍼주며 우리 귀족 군부의 전통을 짓밟은 대가지! 포러스 장군님의 숙원을 이루기 위해 내가 친히 병기창 뒷문을 열어 드렸다!',
      { scene: 'ruins', side: 'right' }
    ),
    line(
      'ryudas',
      '바르가스 대령… 역시 네놈이었구나!! 조국의 국왕을 적국 마도사에게 팔아넘기고도 군인이라 자처하느냐! 너도, 저 발더스 카인도 오늘 단 한 놈도 살아서 이 유적을 나가지 못한다!',
      { scene: 'ruins', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'baldus',
      '천박한 용병 따위가 대륙의 이치를 알겠느냐? 용병으로 외화를 쓸어 담고 산업을 일으키는 소국 따위가 양대 강대국 사이에 버티고 서 있는 건 훠리스 질서에 대한 모독이다. 라울과 쿼다가 서로 피를 말린 뒤, 코넬이 산맥의 관문을 접수하는 것이 역사의 순리지.',
      { scene: 'ruins', side: 'right' }
    ),
    line(
      'kariut',
      '…역사의 순리라니, 오만하기 짝이 없군요. 우리가 살아온 세월과 시시스 폐하의 가르침을 제국의 계산기 따위로 재단하지 마십시오.',
      { scene: 'ruins', side: 'left' }
    ),
    line(
      'risina',
      '류더스, 카리우트—어린 시절 폐하 앞에서 함께 다짐했던 맹세대로입니다. 오늘 셋이 나란히, 폐하의 원한을 이 유적에 묻고 돌아갑시다.',
      { scene: 'ruins', side: 'left' }
    ),
    line(
      'radus',
      '어이, 세 고아끼리만 분위기 잡지 말라고! 선왕 폐하를 지키지 못한 건 근위대장인 내 평생의 한이기도 하니까. 설형 대열로 중앙 배신자 놈들부터 꿰뚫어 버리마!',
      { scene: 'ruins', side: 'left' }
    ),
    line(
      'gerda',
      '유적 좌우 고지에 코넬 특무마도병들이 포진해 있습니다. 좁은 중앙 통로에서 밀집한 채 포격을 맞으면 치명적입니다. 대열을 넓게 산개해 마법 충격을 줄이고, 측면 기병대로 마도병들의 숨통을 먼저 끊은 뒤 발더스를 포위하세요!',
      { scene: 'ruins', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  turnEvents: [
    {
      id: 's4_turn5_baldus',
      turn: 5,
      lines: [
        line(
          'baldus',
          '호오… 마도 화망을 산개 기동으로 흘려내며 여기까지 파고들다니. 시시스의 군제개혁이 헛된 소문은 아니었군. 특무 철갑호위대, 유적 내성 앞을 봉쇄하라!',
          { scene: 'ruins', side: 'right' }
        ),
        line(
          'gerda',
          '발더스 본대의 흑염 마력이 요동치고 있습니다! 측면에서 용기병 척탄이나 보병 일제사격으로 호위 마도사들의 사기를 먼저 무너뜨리세요!',
          { scene: 'ruins', side: 'left' }
        ),
      ],
    },
  ],
  unitDefeatEvents: [
    {
      id: 's4_defeat_vargas',
      targetUnitId: 's4_c_inf1',
      lines: [
        line(
          'vargas',
          '크아악…! 이럴 리가 없다… 발더스 님, 구원해 주십시오! …으윽, 네놈들이 날 베어도 소용없다… 이미 북방 고갯길로 아르카스 원수의 코넬 본대가 넘어오고 있단 말이다…!',
          { scene: 'ruins', side: 'right', emphasis: 'dramatic' }
        ),
        line(
          'kariut',
          '배신자의 말로는 거기까지입니다, 바르가스. 이제 남은 것은 원흉 발더스 카인 하나뿐이군요!',
          { scene: 'ruins', side: 'left' }
        ),
      ],
    },
  ],
  victoryDialogue: [
    line(
      'baldus',
      '크윽… 소국의 용병 고아들에게 코넬의 흑염이 꺾이다니…! 하지만 비웃지 마라… 이미 주사위는 던져졌다! 서쪽에선 라울 총군단장 네유프가, 북쪽에선 우리 코넬의 아르카스 원수가 동시에 아크로디아 관문 대평원으로 집결했다…!',
      { scene: 'ruins', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'ryudas',
      '…선왕 폐하, 이제 편히 쉬십시오. 내통자들과 암살자의 숨통을 끊어 원수는 깨끗이 갚았습니다.',
      { scene: 'ruins', side: 'left' }
    ),
    line(
      'kariut',
      '하지만 발더스와 바르가스의 마지막 말이 사실이라면… 라울과 코넬 본대가 동시에 콰이러스 남동부 평원으로 쏟아져 내려온다는 뜻입니다.',
      { scene: 'ruins', side: 'left' }
    ),
    line(
      'edius',
      '폐하, 양대 강대국 본대를 동시에 상대할 병력은 쿼다에 남아 있지 않습니다! 차라리 라울과 급히 강화 교섭을 열어…',
      { scene: 'palace', side: 'right' }
    ),
    line(
      'esk',
      '아니, 재상. 지금이야말로 천년에 한 번 올까 말까 한 기회다. 라울과 코넬은 서로를 가장 두려워한다. 두 대국이 한 평원에서 눈치를 보며 진격할 때, 우리가 양쪽의 총사령 대대를 동시에 꺾어 보이면 어떻게 될까?',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'cassis',
      '…어느 대국도 다른 대국의 배후를 의식해 추가 출병을 감행하지 못하겠죠. 그리고 두 강대국 모두 쿼다를 완전한 자주 독립국으로 인정할 수밖에 없게 됩니다!',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'esk',
      '정답이야, 카시스. 1년 전 볼모였던 소년이 이젠 대륙의 판을 읽는군. 전 사단 총동원—최후의 결전, 『철의 요람』 작전을 개시한다!',
      { scene: 'palace', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  defeatDialogue: [
    line(
      'baldus',
      '어리석은 북방의 개들이여, 미치광이 왕과 함께 흑염 속으로 사라져라!',
      { scene: 'ruins', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'ryudas',
      '젠장… 마도 포격망에 갇히고 말았어! 게르다, 모두를 데리고 협곡 밖으로 후퇴해—다시 산개 진형으로 뚫고 들어오자!',
      { scene: 'ruins', side: 'left' }
    ),
  ],
  reinforcements: [],
  specialEncounters: [
    {
      id: 's4_ryudas_vargas',
      commanderA: 'ryudas',
      commanderB: 'vargas',
      lines: [
        line(
          'vargas',
          '천한 고아 놈이 사단장 견장을 달고 내 앞에 서다니! 구군부의 이름으로 네놈 버릇을 고쳐 놓겠다!',
          { scene: 'ruins', side: 'right' }
        ),
        line(
          'ryudas',
          '코넬 군복으로 갈아입은 매국노가 무슨 얼어 죽을 군부 타령이냐! 시시스 폐하께 받은 이 검으로 심판해 주마!',
          { scene: 'ruins', side: 'left' }
        ),
      ],
    },
    {
      id: 's4_kariut_vargas',
      commanderA: 'kariut',
      commanderB: 'vargas',
      lines: [
        line(
          'kariut',
          '바르가스 대령, 웨그너 가문 역시 옛 귀족이지만 당신처럼 사리사욕으로 조국과 국왕을 팔아넘기지는 않았습니다!',
          { scene: 'ruins', side: 'left' }
        ),
        line(
          'vargas',
          '닥쳐라, 시시스에게 빌붙은 계집! 코넬 제국이 이 땅을 평정하면 구군부야말로 다시 권력을 쥘 것이다!',
          { scene: 'ruins', side: 'right' }
        ),
      ],
    },
    {
      id: 's4_ryudas_baldus',
      commanderA: 'ryudas',
      commanderB: 'baldus',
      lines: [
        line(
          'ryudas',
          '드디어 사정거리에 들어왔구나, 발더스 카인! 시시스 폐하의 제1사단이 어떤 부대인지 똑똑히 기억해라!',
          { scene: 'ruins', side: 'left' }
        ),
        line(
          'baldus',
          '짐승처럼 돌진하는 무식한 용병 녀석… 마도의 불길 앞에 잿더미가 되어라!',
          { scene: 'ruins', side: 'right' }
        ),
      ],
    },
    {
      id: 's4_kariut_baldus',
      commanderA: 'kariut',
      commanderB: 'baldus',
      lines: [
        line(
          'kariut',
          '당신의 음모는 여기서 끝입니다, 발더스 카인. 웨그너 가문의 이름과 선왕 폐하의 은혜에 걸고, 당신을 살려 돌려보내지 않겠습니다.',
          { scene: 'ruins', side: 'left' }
        ),
        line(
          'baldus',
          '냉철한 척하지만 눈빛은 분노로 흔들리는군. 기병 따위가 마도 갑주를 뚫을 수 있을까?',
          { scene: 'ruins', side: 'right' }
        ),
      ],
    },
    {
      id: 's4_risina_baldus',
      commanderA: 'risina',
      commanderB: 'baldus',
      lines: [
        line(
          'risina',
          '죄송하지만 이번만큼은 예의를 차리지 않겠습니다. 선왕 폐하께서 남겨주신 척탄의 불꽃으로, 당신의 흑염을 꺼드리겠습니다.',
          { scene: 'ruins', side: 'left' }
        ),
        line(
          'baldus',
          '네 녀석이 설원의 보급선을 태운 화룡인가… 귀찮은 쥐새끼로군!',
          { scene: 'ruins', side: 'right' }
        ),
      ],
    },
    {
      id: 's4_gerda_baldus',
      commanderA: 'gerda',
      commanderB: 'baldus',
      lines: [
        line(
          'gerda',
          '병기공장의 잔류 마력 파장은 네 술식과 완전히 일치했어. 같은 마도사로서 그 추악한 암살극을 용서할 수 없다!',
          { scene: 'ruins', side: 'left' }
        ),
        line(
          'baldus',
          '고작 소수 정예뿐인 변방 마도사가 제국 특무단에 감히 도전하겠다고? 재미있군!',
          { scene: 'ruins', side: 'right' }
        ),
      ],
    },
  ],
};
