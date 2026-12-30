import type {
  CombatActionType,
  Faction,
  RelativeFacing,
  StatMatrix2x3,
} from '../engine/types';
import { PORTRAIT_URLS } from './portraitAssets';

export interface DefenderShoutSet {
  /** 반격 개시 시 응수 대사 */
  counter?: string;
  /** 측면·후방 기습 피격 시 대사 */
  flanked?: string;
  /** 사기 급락·괴멸 직전 대사 */
  shattered?: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  title: string;
  faction: Faction;
  portraitUrl: string;
  divisionStats: StatMatrix2x3;
  battalionStats: StatMatrix2x3;
  bio: string;
  /** 엔딩 전후 인물 후일담 */
  epilogue?: string;
  /** 대기 요격 사격(Overwatch) 발동 대사 */
  overwatchShout?: string;
  /** 전투 컷인 필살 대사 */
  battleShouts?: Partial<Record<CombatActionType, string>>;
  /** 방어군 입장 피격/반격/와해 반응 대사 */
  defenderShouts?: DefenderShoutSet;
}

export const CHARACTERS: Record<string, CharacterProfile> = {
  // === 쿼다 왕국군 (13인) ===
  cassis: {
    id: 'cassis',
    name: '카시스 쿼다',
    title: '쿼다 제9대 국왕 · 제2사단장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['cassis'],
    divisionStats: {
      meleeAtk: 1.15,
      fireAtk: 1.2,
      magicAtk: 1.05,
      meleeDef: 1.28,
      fireDef: 1.28,
      magicDef: 1.18,
    },
    battalionStats: {
      meleeAtk: 1.14,
      fireAtk: 1.2,
      magicAtk: 1.0,
      meleeDef: 1.28,
      fireDef: 1.26,
      magicDef: 1.16,
    },
    bio: '선왕 시시스 8세의 적자(16세). 라울 사관학교에 볼모로 잡혀 있던 소년이었으나, 마그너스 컬트 장군의 희생 이후 제2사단을 친정(親征)하며 수도 콰이러스를 지켜냈다. “왕은 백성의 등 뒤가 아니라 가장 거센 총화 앞에 선다”는 신념으로 철벽 방어력을 발휘한다.',
    epilogue:
      '아크로디아 조약 체결 후 쿼다 제9대 국왕으로서 입헌 의회와 왕립 기술원을 창설했다. 평생 선왕의 용병 국가 체제를 자주 산업 국가로 전환하는 데 헌신하여 훗날 ‘성왕(聖王) 카시스’라 불렸다.',
    overwatchShout: '제2사단, 조준선 고정! 사거리 안으로 들어온 적에게 일제 응사하라!',
    battleShouts: {
      volley: '제2사단, 전열 정렬! 왕국의 미래를 걸고—일제 사격, 발사!!',
      melee: '물러서지 마라! 내가 선두에 선다—제2사단, 돌격하라!',
      fire: '호흡을 가다듬고 조준 유지! 적의 전의를 꺾어라!',
    },
    defenderShouts: {
      counter: '대열을 무너뜨리지 마라! 즉시 반격해 적을 밀어내라!',
      flanked: '측면이 뚫렸다…! 당황하지 말고 방진을 고쳐 세워라!',
      shattered: '크윽… 내가 여기서 흔들리면 쿼다가 무너진다… 버텨라!',
    },
  },
  esk: {
    id: 'esk',
    name: '에스크 건블레이드',
    title: '쿼다 왕국군 총참모',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['esk'],
    divisionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    bio: '라울 남부 이에루나 지방의 몰락 귀족 출신(23세이나 고생과 불면으로 나이에 비해 노안). 라울 사관학교의 낡은 교리를 조롱하다 낙제생 취급을 받았으나, 유일하게 자신의 진가를 알아본 벗 카시스를 따라 조국 라울을 등지고 쿼다의 총참모가 되었다.',
    epilogue:
      '종전 후 작위와 영지를 모두 사양하고 총참모장 직함만 유지한 채 왕립 사관학교 교범을 집필했다. 해마다 이에루나산 포도주 한 병을 사관학교 시절 책상 위에 올려두곤 했다고 전해진다.',
  },
  edius: {
    id: 'edius',
    name: '에디우스 쿼다',
    title: '쿼다 왕국 재상',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['edius'],
    divisionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    bio: '선왕 시시스의 서자이자 카시스의 이복형(29세). 스스로 전장의 재능이 없음을 인정하고 왕위 계승권을 포기한 채, 피폐해진 국고·화약 보급·외교 협상을 홀로 짊어진 냉철하고 헌신적인 재상.',
    epilogue:
      '라울·코넬 양국과의 아크로디아 통상·국경 조약을 실무 타결하여 쿼다의 관세 자주권을 완전히 회복했다. 평생 동생 카시스의 가장 든든한 그림자이자 명재상으로 남았다.',
  },
  partia: {
    id: 'partia',
    name: '파르티아',
    title: '국왕 전속 시녀장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['partia'],
    divisionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    bio: '라울 볼모 시절부터 카시스를 친동생처럼 돌봐온 시녀(23세). 천하의 독설가 에스크조차 꼼짝 못 하게 만드는 강단으로 소년 국왕의 마음과 왕궁의 기강을 함께 지킨다.',
    epilogue:
      '전후 왕궁 내무 시녀장에 임명되어 전란으로 부모를 잃은 아이들을 위한 시시스 기념 보육원을 설립했다. 여전히 밤늦게 집무실을 지키는 카시스와 에스크에게 따끔한 잔소리를 아끼지 않았다.',
  },
  ryudas: {
    id: 'ryudas',
    name: '류더스',
    title: '쿼다 제1사단장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['ryudas'],
    divisionStats: {
      meleeAtk: 1.25,
      fireAtk: 1.25,
      magicAtk: 1.0,
      meleeDef: 1.15,
      fireDef: 1.2,
      magicDef: 1.05,
    },
    battalionStats: {
      meleeAtk: 1.25,
      fireAtk: 1.25,
      magicAtk: 1.0,
      meleeDef: 1.2,
      fireDef: 1.2,
      magicDef: 1.05,
    },
    bio: '선왕 시시스가 전장 잿더미에서 거두어 기른 세 고아 중 맏형 격(23세). 시시스가 직접 조련한 용병 주력 제1사단(4,000명)을 물려받아, 대국 라울의 정규 사단과 정면에서 맞붙어 압도할 수 있는 쿼다 최강의 야전 사단장.',
    epilogue:
      '쿼다 왕국군 야전총사령관에 올라 남부 벨츠 요새와 국경 방위선을 총괄했다. 격식 없는 호쾌한 성품 그대로 평생 병사들과 같은 막사에서 식사하며 장병들의 절대적 신망을 받았다.',
    overwatchShout: '하하! 제 발로 화망에 들어왔군—제1사단, 요격 사격!!',
    battleShouts: {
      volley: '선왕 폐하의 제1사단 화력을 똑똑히 봐라! 전열 일제 사격!!',
      melee: '하하하! 길을 비켜라—제1사단이 정면으로 밀고 들어간다!',
      fire: '총구 낮춰! 한 발도 허투루 쓰지 말고 적의 숨통을 죄어라!',
    },
    defenderShouts: {
      counter: '어림없다! 제1사단을 얕본 대가를 치러라—반격!!',
      flanked: '칫, 옆구리를 찔렸나! 대열을 돌려 버텨내라!',
      shattered: '젠장… 이 정도로 선왕 폐하의 1사단이 물러설 성싶으냐…!',
    },
  },
  kariut: {
    id: 'kariut',
    name: '카리우트 웨그너',
    title: '쿼다 제3기병사단장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['kariut'],
    divisionStats: {
      meleeAtk: 1.16,
      fireAtk: 1.16,
      magicAtk: 1.05,
      meleeDef: 1.15,
      fireDef: 1.2,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.18,
      magicAtk: 1.0,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.15,
    },
    bio: '선왕 시시스가 거둔 세 고아 중 한 명으로 웨그너 가문에 입적된 쿼다 유일의 여성 사단장(22세). 수적으로 열세인 쿼다 기병대를 신출귀몰한 측면 기동과 기마 사격으로 지휘해 라울의 컨러트조차 질투하게 만든 명장.',
    epilogue:
      '동부·북부 기동기병군단을 창설하고 리리나 등 차세대 지휘관들을 양성했다. 훗날 라울 사절단 무관으로 콰이러스를 방문한 컨러트 로제와 마상 검술 시합을 벌였다는 일화가 유명하다.',
    overwatchShout: '기마 소총수, 측면 접근 적 포착—즉각 견제 사격!',
    battleShouts: {
      melee: '제3기병사단, 적의 흔들린 틈을 꿰뚫으세요—전속 돌격!',
      volley: '기마 일제 사격! 적 전열의 사기를 단숨에 흩뜨려 놓으세요!',
      fire: '사격 후 즉시 고삐를 돌립니다. 빈틈을 주지 마세요!',
    },
    defenderShouts: {
      counter: '기병의 기동을 얕보았군요—고삐를 당겨 즉각 역습하세요!',
      flanked: '측면 포위망…! 침착하게 마수를 돌려 돌파구를 여세요!',
      shattered: '말들이 놀라고 있습니다…! 대열을 수습해 사거리 밖으로!',
    },
  },
  lirina: {
    id: 'lirina',
    name: '리리나 하이라운드',
    title: '제3사단 좌익보병대대장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['lirina'],
    divisionStats: {
      meleeAtk: 1.15,
      fireAtk: 1.15,
      magicAtk: 1.05,
      meleeDef: 1.15,
      fireDef: 1.2,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.15,
      fireAtk: 1.12,
      magicAtk: 1.0,
      meleeDef: 1.13,
      fireDef: 1.12,
      magicDef: 1.08,
    },
    bio: '카리우트 웨그너를 동경하여 선왕 시시스에게 직접 간청해 제3사단 보병대대장으로 배속된 명문가 소녀 검사(18세). 기병 위주인 제3사단의 든든한 보병 화력 거점을 맡는다.',
    epilogue:
      '전후 제3기동기병사단의 정식 부사단장으로 승진하여 카리우트 웨그너를 보좌했다. 기병의 기동과 보병 화력 거점을 결합한 제병협동 교리를 확립하며 쿼다 차세대 지휘관의 기수로 성장했다.',
    overwatchShout: '접근 금지예요! 좌익보병대, 대기 사격 발사!',
    battleShouts: {
      volley: '카리우트 사단장님께 부끄럽지 않도록—일제 사격, 발사!',
      melee: '어리다고 얕보지 마세요! 하이라운드의 검으로 돌파합니다!',
    },
    defenderShouts: {
      counter: '아직 안 끝났어요! 총검 앞으로—반격하세요!',
      flanked: '앗, 옆쪽에서?! 대열을 좁혀 방어하세요!',
      shattered: '으윽… 카리우트 사단장님, 죄송해요… 전열이…!',
    },
  },
  risina: {
    id: 'risina',
    name: '리시너 칼라트',
    title: '장갑척탄기병지대장 (용기병)',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['risina'],
    divisionStats: {
      meleeAtk: 1.25,
      fireAtk: 1.25,
      magicAtk: 1.05,
      meleeDef: 1.1,
      fireDef: 1.1,
      magicDef: 1.1,
    },
    battalionStats: {
      meleeAtk: 1.28,
      fireAtk: 1.32,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.1,
      magicDef: 1.1,
    },
    bio: '선왕 시시스가 거둔 세 고아 중 막내 격(23세). 평소에는 누구에게나 정중한 경어를 쓰는 온화한 청년이나, 전장에서는 마갑을 두른 1,000명의 용기병과 흑색화약 척탄을 이끌고 적진을 초토화해 ‘은빛 설원의 화룡’이라 불린다.',
    epilogue:
      '왕립 근위용기병사단의 초대 사단장으로 승격되어 국경 기동방위 교리를 완성했다. 전쟁이 끝난 뒤에도 선왕의 묘소를 가장 자주 찾아 조용히 차를 올리던 인물로 기록되었다.',
    overwatchShout: '거기까지입니다—용기병대, 전방 견제 사격!',
    battleShouts: {
      grenade: '실례하겠습니다—척탄 도화선 점화, 일제 투척! 돌파합니다!!',
      melee: '화룡의 기세로 단숨에 적진을 가르고 지나가겠습니다!',
      volley: '장갑기병 사격 개시! 전방에 빈틈없는 화망을 여십시오!',
    },
    defenderShouts: {
      counter: '만만히 보셨군요. 마갑을 믿고 즉시 반격하십시오!',
      flanked: '측면 기습입니까…! 고삐를 당겨 대열을 가다듬으십시오!',
      shattered: '크윽… 화력에 말들이 동요하고 있습니다… 물러서서 재정비를!',
    },
  },
  radus: {
    id: 'radus',
    name: '라듀스 베르너',
    title: '왕실 근위기사단 우익대대장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['radus'],
    divisionStats: {
      meleeAtk: 1.25,
      fireAtk: 1.2,
      magicAtk: 1.0,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.05,
    },
    battalionStats: {
      meleeAtk: 1.38,
      fireAtk: 1.22,
      magicAtk: 1.0,
      meleeDef: 1.2,
      fireDef: 1.15,
      magicDef: 1.05,
    },
    bio: '전설적인 검사 가문 베르너의 후예이자 왕실 근위 중보병을 이끄는 쾌남 지휘관(24세). 중보병임에도 사격 솜씨가 뛰어나며, 사기가 꺾인 적에게 꽂아 넣는 종렬 백병 돌격은 일격필살의 위력을 자랑한다.',
    epilogue:
      '카시스 9세의 근위기사단장으로 취임하여 왕실 경호와 수도 방위를 책임졌다. 검술 대회마다 신병들과 거리낌 없이 목검을 맞대며 쿼다 무예의 상징으로 사랑받았다.',
    overwatchShout: '근위대 앞에서 무방비로 걷다니—요격 사격!!',
    battleShouts: {
      melee: '하하! 베르너의 검을 받을 자는 누구냐—근위대, 종렬 돌격!!',
      volley: '근위대라고 칼만 쓰는 줄 알았나? 일제 사격, 발사!',
    },
    defenderShouts: {
      counter: '좋은 기세다! 하지만 근위대의 칼날은 더 매섭다고—반격!',
      flanked: '어이쿠, 옆구리로 파고들다니 제법이군! 방패 돌려라!',
      shattered: '젠장, 화력이 너무 거세군…! 근위대, 방패를 맞대고 버텨라!',
    },
  },
  krebs: {
    id: 'krebs',
    name: '크랩스 라듀',
    title: '쿼다 제4사단장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['krebs'],
    divisionStats: {
      meleeAtk: 1.15,
      fireAtk: 1.05,
      magicAtk: 1.0,
      meleeDef: 1.32,
      fireDef: 1.3,
      magicDef: 1.16,
    },
    battalionStats: {
      meleeAtk: 1.2,
      fireAtk: 1.05,
      magicAtk: 1.0,
      meleeDef: 1.34,
      fireDef: 1.3,
      magicDef: 1.16,
    },
    bio: '선왕 서거 직후 적국 라울에 잠입해 어린 카시스를 구출해 낸 충신(28세). 중보병 주력인 제4사단을 이끌며, 어떤 폭우와 포격 속에서도 한 발짝도 물러서지 않는 쿼다의 ‘철벽’이다.',
    epilogue:
      '서남 국경 아스틸 철교 방위사령관을 겸임하며 난공불락의 국경 요새망을 완성했다. 과묵하고 청렴한 인품으로 젊은 사단장들의 정신적 지주 역할을 했다.',
    overwatchShout: '방패 너머로 총구를 내밀어라—접근하는 적을 사격하라!',
    battleShouts: {
      melee: '제4사단의 철벽을 뚫을 자는 없다! 방패 밀고 전진하라!',
      volley: '대열 고정, 방패 거치! 일제 사격으로 한 치도 내주지 마라!',
    },
    defenderShouts: {
      counter: '꿈쩍도 하지 마라! 방패로 받아내고 즉각 반격하라!',
      flanked: '측면이 열렸다! 제2열, 방패벽을 옆으로 돌려 막아라!',
      shattered: '크윽… 내 목이 떨어지기 전엔 이 방어선을 넘을 수 없다!',
    },
  },
  gerda: {
    id: 'gerda',
    name: '게르다 크루저드',
    title: '쿼다 마도사단장 · 왕실 첩보장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['gerda'],
    divisionStats: {
      meleeAtk: 0.9,
      fireAtk: 0.9,
      magicAtk: 1.34,
      meleeDef: 0.9,
      fireDef: 0.9,
      magicDef: 1.32,
    },
    battalionStats: {
      meleeAtk: 0.85,
      fireAtk: 0.85,
      magicAtk: 1.4,
      meleeDef: 0.85,
      fireDef: 0.85,
      magicDef: 1.32,
    },
    bio: '쿼다 왕국이 보유한 최정예 마도사 11인을 통솔하는 수석 마도사장이자 대외 첩보망의 총책임자(27세). 선왕 병기공장 폭사 현장의 잔류 마력 파장을 끝까지 추적해 코넬 특무마도단의 흑막을 밝혀냈다.',
    epilogue:
      '왕립 마도·정보국을 재편하여 강대국의 마도 병기 확산을 감시하는 평화 파수꾼이 되었다. 선왕 암살 사건의 전말을 기록한 비밀 백서를 왕실 서고에 봉인했다.',
    battleShouts: {
      magic: '영창 완료… 쿼다 11마도사의 이름으로, 창백의 뇌광이여 섬멸하라!!',
    },
    defenderShouts: {
      shattered: '접근을 허용했어…! 결계가 깨지기 전에 후방으로 물러나야 해!',
    },
  },
  sisis: {
    id: 'sisis',
    name: '시시스 쿼다 8세',
    title: '쿼다 제8대 선왕 · 「미치광이 왕」',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['sisis'],
    divisionStats: {
      meleeAtk: 1.32,
      fireAtk: 1.3,
      magicAtk: 1.15,
      meleeDef: 1.25,
      fireDef: 1.25,
      magicDef: 1.2,
    },
    battalionStats: {
      meleeAtk: 1.35,
      fireAtk: 1.32,
      magicAtk: 1.1,
      meleeDef: 1.25,
      fireDef: 1.25,
      magicDef: 1.2,
    },
    bio: '향년 52세. 빈곤한 산악 소국 쿼다의 국왕이면서 스스로 용병군 선두에 서서 대륙의 전장을 누벼 ‘미치광이 왕(狂王)’이라 불린 영걸. 용병 외화로 화기·광공업을 육성하고 신분과 성별을 가리지 않고 류더스·카리우트·리시너 등 인재를 발탁했으나, 월명력 216년 병기공장 폭발 테러로 비운에 서거했다.',
    epilogue:
      '아크로디아 자주 독립 조약 체결 뒤 왕립 기술원 정원에 그의 추모비가 세워졌다. 당대에는 ‘미치광이 왕’이라 조롱받았으나, 그가 피폐한 산악 소국에 심은 용병 외화와 화기·광공업 육성은 결국 후손이 두 대국을 물리친 백년대계였음이 사후 정사에 새겨졌다.',
  },

  // === 라울 연합왕국군 (6인) ===
  sible: {
    id: 'sible',
    name: '시블 튜어',
    title: '라울 원정군 총참모장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['sible'],
    divisionStats: {
      meleeAtk: 1.12,
      fireAtk: 1.2,
      magicAtk: 1.15,
      meleeDef: 1.15,
      fireDef: 1.16,
      magicDef: 1.12,
    },
    battalionStats: {
      meleeAtk: 1.1,
      fireAtk: 1.16,
      magicAtk: 1.0,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.1,
    },
    bio: '라울 왕립 사관학교 수석 졸업생이자 에스크 건블레이드의 숙적(24세). 정석과 병참, 압도적 화망 설계에 능한 수재 참모로, 조국을 등진 낙제생 에스크에게 패배한 굴욕을 씻기 위해 재침공 작전을 입안했다.',
    epilogue:
      '전후 네유프 장군과 함께 라울 군제 개혁파의 기수가 되어 무모한 팽창주의를 비판하고 쿼다와의 상호 불가침 조약 유지를 역설했다.',
    battleShouts: {
      volley: '계산 완료… 교차 화망으로 쿼다군의 숨통을 끊어라!',
      melee: '전술적 우위는 확정됐다—전열 돌격!',
    },
  },
  conrat: {
    id: 'conrat',
    name: '컨러트 로제',
    title: '라울 제2군단 제3기병사단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['conrat'],
    divisionStats: {
      meleeAtk: 1.2,
      fireAtk: 1.14,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.1,
      magicDef: 1.05,
    },
    battalionStats: {
      meleeAtk: 1.24,
      fireAtk: 1.16,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.1,
      magicDef: 1.05,
    },
    bio: '포연 자욱한 전장에서도 흐트러짐 없는 화장과 화려한 군복을 고수하는 라울의 맹장(26세). 세간에서 쿼다의 카리우트 웨그너보다 한 수 아래라 평하는 것에 자존심이 상해, 기필코 정면 승부로 결판을 내고자 한다.',
    epilogue:
      '종전 후 라울 평화 사절단의 수석 무관으로 콰이러스를 공식 방문하여, 숙적 카리우트 웨그너와 국왕 어전 마상 검술 친선 대련을 펼치며 오랜 경쟁심을 무인의 우정으로 승화시켰다.',
    overwatchShout: '호오, 제 발로 기병 총구 앞에 서다니—쏘아라!',
    battleShouts: {
      melee: '화려하게 짓밟아 주마! 라울 제3기병사단, 전속 돌격!!',
      volley: '제대로 겨냥해! 북방 촌뜨기들에게 대국 기병의 품격을 보여줘라!',
    },
    defenderShouts: {
      counter: '감히 내 얼굴에 흙먼지를 튀기다니—즉시 반격해 베어버려라!',
      flanked: '뭣이, 내 기병대의 측면을 잡았다고?! 고삐를 돌려라!',
      shattered: '크윽… 화장이 번지잖아! 잠깐 물러나 대열을 수습한다!',
    },
  },
  byle: {
    id: 'byle',
    name: '바이르 뷰이크',
    title: '라울 제2군단 제1사단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['byle'],
    divisionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.16,
      magicAtk: 1.0,
      meleeDef: 1.22,
      fireDef: 1.16,
      magicDef: 1.08,
    },
    battalionStats: {
      meleeAtk: 1.26,
      fireAtk: 1.15,
      magicAtk: 1.0,
      meleeDef: 1.22,
      fireDef: 1.16,
      magicDef: 1.08,
    },
    bio: '총군단장 네유프 위다이가 가장 신뢰하는 선봉장이자 라울 최정예 제1사단장. 지난 콰이러스 공방전에서 류더스의 제1사단에 막혀 퇴각한 한을 품고 다시 최전선에 섰다.',
    epilogue:
      '네유프 위다이와 함께 본국으로 귀환한 뒤 라울 서부 국경 방위사령관에 보임되었다. 중앙 원로원의 재침공 강경론을 일축하고, 류더스의 쿼다 제1사단과 마주한 국경의 기강을 평생 엄정하게 지켰다.',
    overwatchShout: '라울 제1사단 앞이다! 접근하는 놈들을 사격으로 저지하라!',
    battleShouts: {
      melee: '콰이러스의 빚을 오늘 이 자리에서 갚아주마! 제1사단, 돌격!!',
      volley: '전열 일제 사격! 쿼다 놈들의 방패벽을 박살 내라!',
    },
    defenderShouts: {
      counter: '라울 최강 제1사단이다! 물러서지 말고 맞받아쳐라!',
      flanked: '옆구리가 비었다! 제2열, 창끝을 측면으로 돌려라!',
      shattered: '크윽… 또다시 저 북방의 늑대 놈들에게 밀린단 말인가…!',
    },
  },
  neyuf: {
    id: 'neyuf',
    name: '네유프 위다이',
    title: '라울 북방 원정 총군단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['neyuf'],
    divisionStats: {
      meleeAtk: 1.24,
      fireAtk: 1.24,
      magicAtk: 1.12,
      meleeDef: 1.24,
      fireDef: 1.24,
      magicDef: 1.16,
    },
    battalionStats: {
      meleeAtk: 1.26,
      fireAtk: 1.22,
      magicAtk: 1.0,
      meleeDef: 1.26,
      fireDef: 1.24,
      magicDef: 1.16,
    },
    bio: '라울 연합왕국 제2군단을 이끄는 덕망 높은 명장(43세). 무리한 병합 전쟁의 이면에 코넬 제국의 그림자가 있음을 직감하고, 전쟁의 종지부를 찍기 위해 이번에는 후방 지휘소가 아닌 친위 중보병 선두에 직접 군기를 세웠다.',
    epilogue:
      '패전을 깨끗이 인정하고 라울 국왕과 원로원을 설득해 불평등 조약 폐기와 아크로디아 평화 협정을 관철시켰다. 적국인 쿼다에서도 진정한 무인으로 존경받았다.',
    overwatchShout: '조급해하지 마라. 사거리 안에 들어온 적부터 침착하게 사격하라!',
    battleShouts: {
      melee: '라울의 명예를 걸고 정면으로 승부하겠다! 총사령 직영대, 전진!',
      volley: '대열을 흩뜨리지 마라! 라울 정규군의 일제 사격을 보여주어라!',
    },
    defenderShouts: {
      counter: '과연 시시스 공의 후예답군—허나 라울의 본진도 쉽게 꺾이지 않는다!',
      flanked: '측면을 찔렀는가… 에스크 건블레이드, 날카로운 용병술이로군!',
      shattered: '전열이 무너지고 있다… 병사들의 목숨을 헛되이 버릴 수는 없는데…!',
    },
  },
  enri: {
    id: 'enri',
    name: '엔리 나타르쥬',
    title: '라울 제2군단 마법사단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['enri'],
    divisionStats: {
      meleeAtk: 0.92,
      fireAtk: 0.95,
      magicAtk: 1.28,
      meleeDef: 0.92,
      fireDef: 0.92,
      magicDef: 1.25,
    },
    battalionStats: {
      meleeAtk: 0.9,
      fireAtk: 0.9,
      magicAtk: 1.32,
      meleeDef: 0.9,
      fireDef: 0.9,
      magicDef: 1.26,
    },
    bio: '원작 콰이러스 전역부터 라울 제2군단의 마법 화력을 전담해 온 귀족 마도사단장. 소수 정예인 쿼다의 게르다 마도단과 달리 정규 편제된 군단 마도포격 교리를 신봉한다.',
    epilogue:
      '전후 라울 왕립 마도원 학장으로 취임하여 파괴 병기 대신 마도 통신·기상 관측 분야의 학술 교류를 주도했다. 훗날 쿼다의 게르다 크루저드와 정기적으로 학술 서신을 주고받은 일화가 전해진다.',
    battleShouts: {
      magic: '라울 왕립 마법사단, 홍련의 뇌화(雷火)로 전선을 불태워라!!',
    },
    defenderShouts: {
      shattered: '말도 안 돼, 호위선을 뚫고 내 마법진 코앞까지 치고 들어오다니?!',
    },
  },

  // === 코넬 제국군 & 구군부 내통자 (4인) ===
  baldus: {
    id: 'baldus',
    name: '발더스 카인',
    title: '코넬 제국 특무마도단장',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['baldus'],
    divisionStats: {
      meleeAtk: 1.18,
      fireAtk: 1.15,
      magicAtk: 1.34,
      meleeDef: 1.16,
      fireDef: 1.16,
      magicDef: 1.3,
    },
    battalionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.18,
      magicAtk: 1.4,
      meleeDef: 1.2,
      fireDef: 1.16,
      magicDef: 1.32,
    },
    bio: '2000년 역사를 자랑하는 동방 코넬 제국의 대외 공작·마도 특무기관 수장. 쿼다의 구군부 보신주의 잔당(포러스파)을 매수해 콰이러스 병기공장에 흑염 마도 폭약을 설치, 선왕 시시스를 암살하고 라울-쿼다 전쟁을 유발한 만악의 근원.',
    epilogue:
      '크로노스 고대 유적에서 패주한 직후 코넬 제국 헌병대에 체포되어 황실 군법회의에 회부되었다. 독단적인 암살 공작으로 제국의 외교를 파탄 낸 죄가 인정되어 특무마도단 해체와 함께 북방 영구 유배형에 처해졌다.',
    battleShouts: {
      magic: '흑염의 심판이여—시시스의 망령과 함께 잿더미로 돌아가라!!',
    },
    defenderShouts: {
      counter: '건방진 용병 고아 놈들! 특무 호위진의 결계로 되갚아 주어라!',
      flanked: '네 이놈들, 안개를 뚫고 내 마도진의 사각으로 파고들다니?!',
      shattered: '크아악…! 고작 변방 소국의 칼날에 제국 특무단이 무너지다니…!',
    },
  },
  arkas: {
    id: 'arkas',
    name: '아르카스 원수',
    title: '코넬 동부 원정군 총사령관',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['arkas'],
    divisionStats: {
      meleeAtk: 1.24,
      fireAtk: 1.16,
      magicAtk: 1.15,
      meleeDef: 1.25,
      fireDef: 1.2,
      magicDef: 1.16,
    },
    battalionStats: {
      meleeAtk: 1.26,
      fireAtk: 1.16,
      magicAtk: 1.0,
      meleeDef: 1.26,
      fireDef: 1.2,
      magicDef: 1.14,
    },
    bio: '2000년 대제국 코넬의 서부 국경군을 총괄하는 백전노장 원수. 발더스 카인의 비열한 암살 공작을 못마땅해하면서도, 제국의 국익을 위해 설원을 넘어 아크로디아 대평원으로 중장갑 본대를 진군시킨다.',
    epilogue:
      '철수 후 제국 황제에게 “쿼다는 더 이상 완충지대의 소국이 아닌 북방의 강철 요새”라 진언하여 동부 국경의 무력 충돌을 종식시켰다.',
    overwatchShout: '제국 보병대, 대열 유지! 접근하는 적에게 규율대로 사격하라!',
    battleShouts: {
      melee: '2000년 제국의 철갑 군단 앞에 무릎 꿇어라—전열 돌격!!',
      volley: '제국 전열보병, 일제 사격으로 북방의 반항을 잠재워라!',
    },
    defenderShouts: {
      counter: '제국의 철갑은 흔들리지 않는다! 대열을 가다듬고 즉시 반격하라!',
      flanked: '설원 기동으로 제국 본진의 측면을 찌르다니… 무서운 젊은이들이군!',
      shattered: '이토록 강인한 군대였단 말인가… 시시스 쿼다, 대단한 유산을 남겼군…!',
    },
  },
  vargas: {
    id: 'vargas',
    name: '바르가스 대령',
    title: '구군부 포러스파 망명 잔당장',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['vargas'],
    divisionStats: {
      meleeAtk: 1.08,
      fireAtk: 1.06,
      magicAtk: 1.0,
      meleeDef: 1.1,
      fireDef: 1.08,
      magicDef: 1.05,
    },
    battalionStats: {
      meleeAtk: 1.14,
      fireAtk: 1.08,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.1,
      magicDef: 1.05,
    },
    bio: '선왕 시시스의 급진적 군제개혁과 평민·고아 출신 사단장 등용에 반발했던 구군부 보신주의 귀족파(메흐메트 포러스 백작 일파)의 핵심 장교. 코넬 특무마도단의 금화와 작위 약속에 넘어가 병기공장 경비망을 열어준 뒤 동부로 망명했다.',
    epilogue:
      '크로노스 고대 유적 전투에서 쿼다군에 생포되어 수도 콰이러스 특별 군사법정에 회부되었다. 병기공장 경비망 내통의 전모가 만천하에 드러난 뒤 반역죄로 단죄되었고, 구군부 포러스파의 잔재는 왕국에서 완전히 소멸했다.',
    overwatchShout: '가까이 오지 마라! 근본 없는 천출 놈들에게 사격하라!',
    battleShouts: {
      melee: '시시스가 주워 온 고아 놈들 따위가! 구군부의 정통 검술을 봐라!',
      volley: '쏴라, 쏴! 코넬 제국의 녹봉을 값을 때다!',
    },
    defenderShouts: {
      counter: '이익… 나를 반역자라 부르지 마라! 나라를 망친 건 시시스였다!',
      flanked: '비겁한 놈들, 옆에서 덮치다니! 막아라, 내 목을 지켜라!',
      shattered: '안 돼… 여기서 잡히면 반역죄로 교수형이야… 살려다오!!',
    },
  },

  // === 3국 야전 대대장 (각국 고유 인물화 완비) ===
  officer_quauda: {
    id: 'officer_quauda',
    name: '쿼다 대대장',
    title: '쿼다 왕국군 역전 야전지휘관',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['officer_quauda'],
    divisionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.05,
      fireAtk: 1.05,
      magicAtk: 1.0,
      meleeDef: 1.05,
      fireDef: 1.05,
      magicDef: 1.0,
    },
    bio: '선왕 시시스의 용병 전역부터 생사고락을 함께해 온 쿼다 왕국군의 실전파 대대장들(로사부르츠, 헤이리스, 노엘, 키스 등). 사단장의 지휘 반경 안에서 일사불란한 전술 기동을 수행한다.',
    overwatchShout: '전방 적 진입 포착! 대기 화망—사격 개시!!',
    battleShouts: {
      volley: '전 대대, 횡렬 정렬—일제 사격, 발사!!',
      melee: '선왕 폐하와 국왕 폐하를 위하여—총검 돌격!!',
      fire: '침착하게 조준 사격! 탄약을 아끼며 사기를 깎아라!',
    },
    defenderShouts: {
      counter: '전열 유지! 적의 돌격을 받아치고 반격하라!',
      flanked: '측면 피격! 대오를 좁혀 사단장님 신호를 기다려라!',
      shattered: '피해가 막심합니다…! 사단 본대로 물러나 재정비해야 합니다!',
    },
  },
  officer_raul: {
    id: 'officer_raul',
    name: '라울 지휘관',
    title: '라울 연합왕국 정규군 대대장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['officer_raul'],
    divisionStats: {
      meleeAtk: 1.04,
      fireAtk: 1.02,
      magicAtk: 1.0,
      meleeDef: 1.05,
      fireDef: 1.04,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.04,
      fireAtk: 1.02,
      magicAtk: 1.0,
      meleeDef: 1.04,
      fireDef: 1.02,
      magicDef: 1.0,
    },
    bio: '서방 대국 라울 연합왕국의 사관학교를 거친 귀족·정규군 대대장들(고르돈 백작, 디트리히, 클로드 등). 두터운 병력과 중보병 정면 압박 교리에 자부심을 지닌다.',
    overwatchShout: '접근하는 쿼다군을 조준하라—경계 사격 발사!',
    battleShouts: {
      volley: '라울 정규군 일제 사격! 소국의 방진을 쓸어버려라!',
      melee: '중장갑 전열 앞으로! 단숨에 짓밟아라!',
      magic: '마도 지원대, 전방 표적에 마력 포격!',
    },
    defenderShouts: {
      counter: '건방진 소국 병사들! 대국의 반격을 맛보아라!',
      flanked: '측면이 뚫렸다?! 우익은 대체 무엇을 하고 있느냐!',
      shattered: '으아악! 사기가 무너졌다, 대열이 흩어진다—후퇴하라!!',
    },
  },
  officer_cornell: {
    id: 'officer_cornell',
    name: '코넬 장교',
    title: '코넬 제국 원정군 대대장',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['officer_cornell'],
    divisionStats: {
      meleeAtk: 1.05,
      fireAtk: 1.04,
      magicAtk: 1.08,
      meleeDef: 1.06,
      fireDef: 1.05,
      magicDef: 1.06,
    },
    battalionStats: {
      meleeAtk: 1.06,
      fireAtk: 1.04,
      magicAtk: 1.08,
      meleeDef: 1.06,
      fireDef: 1.05,
      magicDef: 1.06,
    },
    bio: '2000년 제국 코넬의 엄격한 군율과 마도·철갑 합동 교리로 무장한 동부 원정군 대대장들(제르만 대령, 베르그, 지크프리트 등).',
    overwatchShout: '제국 방진 전방 진입 확인—즉시 제압 사격!',
    battleShouts: {
      volley: '제국 보병대, 호령에 맞춰 일제 사격—발사!',
      melee: '코넬의 강철 창끝을 받아라! 대열 전진!',
      magic: '제국 특무 마도식 해방—포격 개시!',
    },
    defenderShouts: {
      counter: '군율을 어기지 마라! 침착히 맞받아쳐 적을 격퇴하라!',
      flanked: '사각에서 기습이라니…! 방패열을 측면으로 전환하라!',
      shattered: '제국의 철갑진이 뚫리다니… 전열 붕괴, 퇴각 신호를 올려라!',
    },
  },
};

export function getPortraitUrl(portraitId: string): string {
  return PORTRAIT_URLS[portraitId] ?? PORTRAIT_URLS['officer_quauda'];
}

export function getBattleShout(
  commanderId: string,
  actionType: CombatActionType,
  isOverwatch: boolean
): string | null {
  const ch = CHARACTERS[commanderId];
  if (isOverwatch) {
    return ch?.overwatchShout ?? '전방 적 접근 확인! 대기 요격 사격—발사!!';
  }
  const direct = ch?.battleShouts?.[actionType];
  if (direct) return direct;
  if (actionType === 'fire' && ch?.battleShouts?.volley) {
    return ch.battleShouts.volley;
  }
  return null;
}

/** 방어 지휘관의 피격/반격/측후방 기습/사기붕괴·괴멸 응수 컷인 대사 생성 */
export function getDefenderReactionShout(params: {
  commanderId: string;
  relativeFacing: RelativeFacing;
  defenderDestroyed: boolean;
  defenderMoraleBefore: number;
  defenderMoraleAfter: number;
  counterOccurred: boolean;
}): string | null {
  const ch = CHARACTERS[params.commanderId];
  const ds = ch?.defenderShouts;
  const moraleDrop = params.defenderMoraleBefore - params.defenderMoraleAfter;

  if (
    params.defenderDestroyed ||
    (params.defenderMoraleAfter <= 15 && moraleDrop >= 15)
  ) {
    return (
      ds?.shattered ??
      (params.defenderDestroyed
        ? '크윽… 대대가 와해된다! 전원 퇴각하라!!'
        : '전열이 무너지고 있다! 버텨라, 물러서면 끝이다!')
    );
  }
  if (params.relativeFacing !== 'front') {
    return (
      ds?.flanked ??
      (params.relativeFacing === 'rear'
        ? '배후를 찔렸다?! 즉시 대열을 돌려 방어하라!'
        : '측면 기습이다! 방패열을 옆으로 돌려라!')
    );
  }
  if (params.counterOccurred) {
    return ds?.counter ?? '밀리지 마라! 전열을 가다듬고 즉시 반격하라!';
  }
  if (moraleDrop >= 28) {
    return ds?.shattered ?? '화력이 매섭다! 고개를 숙이고 대열을 유지하라!';
  }
  return null;
}
