import type { StageDefinition } from '../../engine/types';
import { createBattalion, line, parseTerrainGrid } from './helpers';

/**
 * 제2장: 은빛 설원의 화룡
 * - 리시너 용기병(18AP·척탄 5회) + 카리우트 제3사단 + 리리나 보병대대의 동부 설원 병참 습격전
 * - 병참기지 연쇄 폭파 과정에서 구군부 포러스파 배신자 바르가스와 발더스 카인의 암살 공모 장부 발견
 */
const MAP_ROWS = [
  'SSSSFFFF..SSSFSS',
  'SS..SSFF..SS.RDS',
  'S..RRSSSS.SS.R.S',
  '..RR..SS..S.RR.S',
  '.RR..FFSS...R..S',
  '.R..FF.SSSS.RR.S',
  'RR....SSSSS..RDS',
  'S..FF..SS..FFR.S',
  'S..SSS.RRS..FR.S',
  'SS.SS..DRR...R.S',
  'SSS..SSSSRR.RDS.',
  'SSSS...SSSS...SS',
];

export const STAGE_2: StageDefinition = {
  id: 2,
  chapterLabel: '제2장',
  title: '은빛 설원의 화룡',
  subtitle: '코넬 동부 보급선 유격전',
  dateText: '월명력 217년 늦봄',
  locationText: '동부 국경 · 루벨 설원 협로',
  mapPin: { x: 584, y: 170 },
  defaultScene: 'snowfield',
  parTurns: 12,
  weather: 'snow',
  width: 16,
  height: 12,
  grid: parseTerrainGrid(MAP_ROWS),
  briefingSummary:
    '라울과의 전쟁으로 피폐해진 쿼다의 빈틈을 노려 동방 2000년 대국 코넬 제국이 동부 루벨 설원에 보급 거점 4곳을 구축했다. 본대의 발을 묶고 선왕 암살 폭약의 출처를 확보하기 위해, 리시너의 장갑척탄기병지대(용기병)와 카리우트·리리나의 제3사단 기동대가 은빛 눈보라 속으로 출격한다.',
  tacticalHint:
    '① 북방국 쿼다군은 [설원] 타일에서 적군보다 이동 AP가 1 덜 소모됩니다.\n② 아군 부대가 [병참기지(황금 텐트)] 타일에 진입하면 즉시 폭파됩니다. 3번째 기지 폭파 시 적 전군에 추격 경보가 내려지니 기동로를 확보하세요.\n③ 리시너 용기병의 [척탄 돌격(5회)]은 반격 불가·초고화력이며, 코넬 마도병은 카리우트 기병으로 충전 전에 급습하면 일격에 처치할 수 있습니다.',
  tacticalFeat: {
    id: 's2_feat',
    title: '설원 선견사령부 궤멸',
    description: '코넬 동부선견 지휘대대(제르만 대령)를 격파하고 병참기지 4곳 모두 폭파',
    type: 'kill_all_targets',
    targetUnitIds: ['s2_c_hq'],
  },
  victory: {
    type: 'destroy_depots',
    description: '설원 내 코넬군 병참기지 4곳 전부 습격·파괴',
    requiredDepotCount: 4,
  },
  defeat: {
    description: '리시너 용기병 또는 카리우트 직영대대 괴멸, 또는 20턴 초과',
    turnLimit: 20,
    protectUnitIds: ['s2_q_risina', 's2_q_kariut'],
  },
  initialUnits: [
    // === 쿼다군 설원 고속 유격대 ===
    createBattalion({
      id: 's2_q_risina',
      name: '장갑척탄기병지대',
      commanderId: 'risina',
      faction: 'quauda',
      divisionId: 'q_dragoon',
      divisionName: '쿼다 용기병지대',
      isDivisionHQ: true,
      unitClass: 'dragoon',
      x: 1,
      y: 5,
      facing: 'E',
      troops: 1000,
      morale: 115,
      maxMorale: 115,
    }),
    createBattalion({
      id: 's2_q_kariut',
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
      troops: 780,
    }),
    createBattalion({
      id: 's2_q_kref',
      name: '제3사단 좌익기병대대',
      commanderId: 'officer_quauda',
      commanderName: '크레프 바턴',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      divisionLeaderId: 'kariut',
      unitClass: 'cavalry',
      x: 1,
      y: 3,
      facing: 'E',
      troops: 650,
    }),
    createBattalion({
      id: 's2_q_brim',
      name: '제3사단 우익기병대대',
      commanderId: 'officer_quauda',
      commanderName: '브림 초이서',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      divisionLeaderId: 'kariut',
      unitClass: 'cavalry',
      x: 2,
      y: 6,
      facing: 'E',
      troops: 650,
    }),
    createBattalion({
      id: 's2_q_lirina',
      name: '제3사단 좌익보병대대',
      commanderId: 'lirina',
      faction: 'quauda',
      divisionId: 'q_div3',
      divisionName: '쿼다 제3사단',
      divisionLeaderId: 'kariut',
      unitClass: 'infantry',
      x: 3,
      y: 4,
      facing: 'E',
      troops: 650,
      morale: 110,
      maxMorale: 110,
    }),

    // === 코넬 제국 동부 선견 수비대 ===
    createBattalion({
      id: 's2_c_hq',
      name: '코넬 동부선견 지휘대대',
      commanderId: 'officer_cornell',
      commanderName: '제르만 대령',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      isDivisionHQ: true,
      unitClass: 'heavy_infantry',
      x: 11,
      y: 5,
      facing: 'W',
      troops: 920,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's2_c_inf1',
      name: '코넬 제1수비보병',
      commanderId: 'officer_cornell',
      commanderName: '바실리 소령',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      unitClass: 'infantry',
      x: 7,
      y: 8,
      facing: 'W',
      troops: 740,
      aiBehavior: 'guard',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's2_c_inf2',
      name: '코넬 제2수비보병',
      commanderId: 'officer_cornell',
      commanderName: '칼리스 소령',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      unitClass: 'infantry',
      x: 12,
      y: 2,
      facing: 'W',
      troops: 740,
      aiBehavior: 'guard',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's2_c_inf3',
      name: '코넬 제3수비보병',
      commanderId: 'officer_cornell',
      commanderName: '테오도르 대위',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      unitClass: 'infantry',
      x: 12,
      y: 9,
      facing: 'W',
      troops: 740,
      aiBehavior: 'guard',
      aggroRange: 4,
    }),
    createBattalion({
      id: 's2_c_cav1',
      name: '코넬 순찰기병 제1대대',
      commanderId: 'officer_cornell',
      commanderName: '라울프 소령',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      unitClass: 'cavalry',
      x: 8,
      y: 3,
      facing: 'W',
      troops: 780,
      aiBehavior: 'advance',
      aggroRange: 5,
    }),
    createBattalion({
      id: 's2_c_mage1',
      name: '코넬 특무마도 제1분대',
      commanderId: 'officer_cornell',
      commanderName: '마도장교 이그니스',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      unitClass: 'mage',
      x: 11,
      y: 7,
      facing: 'W',
      troops: 25,
      aiBehavior: 'guard',
      aggroRange: 6,
    }),
    createBattalion({
      id: 's2_c_hvy2',
      name: '코넬 철갑수비대대',
      commanderId: 'officer_cornell',
      commanderName: '돌프 소령',
      faction: 'cornell',
      divisionId: 'c_van',
      divisionName: '코넬 동부선견대',
      unitClass: 'heavy_infantry',
      x: 13,
      y: 6,
      facing: 'W',
      troops: 840,
      aiBehavior: 'guard',
      aggroRange: 3,
    }),
  ],
  openingDialogue: [
    line(
      'kariut',
      '능선 너머 루벨 설원에 코넬 제국의 녹색 군기와 보급 텐트 4곳이 확인되었습니다. 게르다 씨의 첩보대로군요.',
      { scene: 'snowfield', side: 'left' }
    ),
    line(
      'lirina',
      '카리우트 사단장님! 코넬 제국이라면 2000년 역사를 자랑하는 동방의 거인 아닌가요? 정말 우리 제3사단과 용기병만으로 뚫을 수 있을까요…?',
      { scene: 'snowfield', side: 'right' }
    ),
    line(
      'risina',
      '걱정하지 마십시오, 리리나 양. 코넬의 철갑병들은 따뜻한 남부 평원에서는 강할지 몰라도, 이 무릎까지 빠지는 북방의 눈밭에서는 우리 쿼다군만큼 기동하지 못합니다.',
      { scene: 'snowfield', side: 'left' }
    ),
    line(
      'kariut',
      '맞습니다. 그리고 선왕 시시스 폐하께서 우리에게 남기신 장갑척탄기병—‘화룡’의 진가는 바로 이런 기습 유격전에서 빛을 발하죠. 류더스가 부러워할 만한 무대네요.',
      { scene: 'snowfield', side: 'left' }
    ),
    line(
      'risina',
      '후후, 류더스가 알면 또 자기도 데려가라며 투정을 부렸을 겁니다. …하지만 카리우트 사단장님, 이번 원정은 단순한 보급 차단이 아닙니다. 선왕 폐하의 서거에 정말 코넬이 개입했다면, 그 증거를 반드시 찾아내야 합니다.',
      { scene: 'snowfield', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'officer_cornell',
      '경계하라! 서쪽 눈보라 속에서 정체불명의 기병 부대가 접근 중이다! 설마 쿼다의 잔존 병력이 감히 제국 보급선을 노린단 말인가?!',
      { scene: 'snowfield', side: 'right' }
    ),
    line(
      'kariut',
      '남동쪽 수비대 사이에 코넬 특무마도병이 보입니다. 주문을 외우기 전에 제3기병대로 단숨에 목을 베겠습니다. 리리나는 보병대로 적 순찰대의 발을 묶으세요!',
      { scene: 'snowfield', side: 'left' }
    ),
    line(
      'risina',
      '전 용기병, 척탄 안전핀 확인—화룡, 은빛 설원으로 강림합니다!',
      { scene: 'snowfield', side: 'left', emphasis: 'dramatic' }
    ),
  ],
  turnEvents: [
    {
      id: 's2_turn5_snow',
      turn: 5,
      lines: [
        line(
          'risina',
          '보십시오, 코넬 중보병들이 눈밭에 발이 묶여 진형이 흩어졌습니다! 이 틈에 외곽 보급 거점부터 연쇄적으로 폭파합시다.',
          { scene: 'snowfield', side: 'left' }
        ),
        line(
          'lirina',
          '네! 카리우트 사단장님과 리시너 지대장님의 퇴로는 제 좌익보병대가 확실히 엄호하겠습니다!',
          { scene: 'snowfield', side: 'left' }
        ),
      ],
    },
  ],
  depotEvents: [
    {
      id: 's2_depot_2_clue',
      depotsDestroyedCount: 2,
      lines: [
        line(
          'lirina',
          '사단장님! 방금 터뜨린 두 번째 보급창 탄약고에서 검은 유황 가루와 함께 낯익은 쿼다 옛 군부 인장이 찍힌 수령증이 나왔어요!',
          { scene: 'snowfield', side: 'left', emphasis: 'dramatic' }
        ),
        line(
          'risina',
          '…이 서명은 구군부 귀족파의 바르가스 대령?! 콰이러스 쿠데타가 실패한 뒤 자취를 감췄던 포러스파 잔당이 코넬 특무마도단과 내통하고 있었던 거군요…!',
          { scene: 'snowfield', side: 'left', emphasis: 'dramatic' }
        ),
      ],
    },
    {
      id: 's2_depot_3_alarm',
      depotsDestroyedCount: 3,
      engageAllEnemies: true,
      lines: [
        line(
          'officer_cornell',
          '보급 거점이 벌써 세 곳이나 불탔다!! 특무단 기밀 문서까지 넘어가면 끝장이다—전 수비대, 진지 고수를 해제하고 쿼다 유격대를 포위 섬멸하라!!',
          { scene: 'snowfield', side: 'right', emphasis: 'dramatic' }
        ),
        line(
          'kariut',
          '적 전군이 총추격 태세로 전환했습니다! 남은 보급 기지는 단 한 곳—포위망이 닫히기 전에 속전속결로 끝냅시다!',
          { scene: 'snowfield', side: 'left' }
        ),
      ],
    },
  ],
  unitDefeatEvents: [
    {
      id: 's2_defeat_german',
      targetUnitId: 's2_c_hq',
      lines: [
        line(
          'officer_cornell',
          '크윽… 무릎까지 빠지는 눈밭에서 저 장갑기병들의 화력을 당해낼 수가 없다! 발더스 단장님께 쿼다의 화룡이 움직였다고 급보를 띄워라…!',
          { scene: 'snowfield', side: 'right', emphasis: 'dramatic' }
        ),
      ],
    },
  ],
  victoryDialogue: [
    line(
      'risina',
      '설원 내 병참 거점 4곳 모두 완전히 불태웠습니다. 이로써 코넬 본대는 당분간 동부 산맥을 넘을 엄두를 내지 못할 겁니다.',
      { scene: 'snowfield', side: 'left' }
    ),
    line(
      'lirina',
      '사단장님! 마지막 본부 텐트 금고에서 철제 암호 서류함까지 온전히 건져냈어요! 코넬 제국 특무마도단 직인이 찍혀 있습니다!',
      { scene: 'snowfield', side: 'right' }
    ),
    line(
      'kariut',
      '…이럴 수가. 읽어 보십시오, 리시너. “월명력 216년 콰이러스 병기공장 흑염 폭파 공작 완료—집행 책임: 특무마도단장 발더스 카인. 안내역 구군부 바르가스 대령 일파 크로노스 유적 합류.”',
      { scene: 'snowfield', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'risina',
      '…시시스 폐하를 앗아간 그 폭발이 코넬 특무마도단과 포러스파 배신자들의 합작품이었다니…! 라울과 쿼다를 서로 피 흘리게 만들고 어부지리를 노린 거였군요!',
      { scene: 'snowfield', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'gerda',
      '(긴급 전서) 카리우트, 리시너—즉시 서쪽으로 회군하세요! 우리가 동부에 묶인 틈을 시블 튜어가 찔렀습니다. 라울 대군이 폭우를 뚫고 아스틸 철교로 밀려들고 있습니다!',
      { scene: 'bridge', side: 'right', emphasis: 'dramatic' }
    ),
    line(
      'kariut',
      '시블 튜어… 역시 한 치의 빈틈도 놓치지 않는 참모군요. 동부 설원에서 서남쪽 철교까지는 거리상 류더스의 제1사단이 가장 먼저 닿을 겁니다. 전군, 서쪽으로 강행군합니다!',
      { scene: 'snowfield', side: 'left' }
    ),
  ],
  defeatDialogue: [
    line(
      'kariut',
      '눈보라 속에서 포위망을 뚫지 못했군요… 병참선을 끊지 못하면 쿼다는 동서 양면에서 짓눌리고 맙니다.',
      { scene: 'snowfield', side: 'left', emphasis: 'dramatic' }
    ),
    line(
      'risina',
      '카리우트 사단장님, 제가 후위를 막겠습니다! 우선 설원 밖으로 물러나 재정비하신 뒤 다시 기습하시죠.',
      { scene: 'snowfield', side: 'right' }
    ),
  ],
  reinforcements: [],
  specialEncounters: [
    {
      id: 's2_kariut_cornell',
      commanderA: 'kariut',
      commanderB: 'officer_cornell',
      lines: [
        line(
          'officer_cornell',
          '변방 소국의 여장군이 감히 제국 선견대에 칼을 겨누느냐!',
          { scene: 'snowfield', side: 'right' }
        ),
        line(
          'kariut',
          '설원 지형 파악도 못 한 채 보급선을 노출한 오만함—제국의 규율도 별것 아니군요. 제3사단, 돌파하라!',
          { scene: 'snowfield', side: 'left' }
        ),
      ],
    },
    {
      id: 's2_risina_cornell',
      commanderA: 'risina',
      commanderB: 'officer_cornell',
      lines: [
        line(
          'risina',
          '실례하겠습니다만, 선왕 폐하의 명예를 더럽힌 대가는 여기서 치르고 가셔야겠습니다.',
          { scene: 'snowfield', side: 'left' }
        ),
        line(
          'officer_cornell',
          '저 기병대… 말에 장갑을 두르고 척탄까지?! 화룡 부대가 실존했단 말인가!',
          { scene: 'snowfield', side: 'right' }
        ),
      ],
    },
  ],
};
