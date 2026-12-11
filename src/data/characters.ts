import type { CombatActionType, Faction, StatMatrix2x3 } from '../engine/types';
import { PORTRAIT_URLS } from './portraitAssets';

export interface CharacterProfile {
  id: string;
  name: string;
  title: string;
  faction: Faction;
  portraitUrl: string;
  divisionStats: StatMatrix2x3;
  battalionStats: StatMatrix2x3;
  bio: string;
  /** 전투 컷인 필살 대사 */
  battleShouts?: Partial<Record<CombatActionType, string>>;
}

export const CHARACTERS: Record<string, CharacterProfile> = {
  // === 쿼다 왕국군 ===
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
      meleeDef: 1.25,
      fireDef: 1.25,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.12,
      fireAtk: 1.2,
      magicAtk: 1.0,
      meleeDef: 1.25,
      fireDef: 1.25,
      magicDef: 1.15,
    },
    bio: '선왕 시시스의 적자(16세). 콰이러스 방위전을 승리로 이끈 뒤, 완전한 자주 독립을 위해 다시 전선에 선 젊은 국왕.',
    battleShouts: {
      volley: '제2사단, 전열 정렬! 일제 사격—발사!!',
      melee: '물러서지 마라! 내가 앞장선다, 돌격하라!',
      fire: '조준 유지! 적의 기세를 꺾어라!',
    },
  },
  esk: {
    id: 'esk',
    name: '에스크 건블레이드',
    title: '쿼다군 총참모',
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
    bio: '라울 사관학교 낙제생 출신의 희대의 군사 천재(23세). 냉소적인 독설로 전장의 본질을 꿰뚫는다.',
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
    bio: '선왕 시시스의 서자이자 카시스의 이복형(29세). 군사적 감각은 부족하나 탁월한 내정·외교로 전후 쿼다의 살림을 떠받친다.',
  },
  partia: {
    id: 'partia',
    name: '파르티아',
    title: '국왕 전속 시녀',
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
    bio: '라울 볼모 시절부터 카시스를 지켜온 누나 같은 시녀(23세). 흔들리는 에스크에게 일침을 날릴 만큼 강단이 있다.',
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
    bio: '선왕이 거둔 세 고아 중 첫째(23세). 쿼다 최강의 제1사단을 이끄는 타고난 야전 지휘관.',
    battleShouts: {
      volley: '제1사단 화력을 보여줘라! 일제 사격!!',
      melee: '하하하! 선왕 폐하의 제1사단이 밀고 들어간다!',
      fire: '총구 낮춰! 한 발도 헛되이 쏘지 마라!',
    },
  },
  kariut: {
    id: 'kariut',
    name: '카리우트 웨그너',
    title: '쿼다 제3사단장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['kariut'],
    divisionStats: {
      meleeAtk: 1.15,
      fireAtk: 1.15,
      magicAtk: 1.05,
      meleeDef: 1.15,
      fireDef: 1.2,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.2,
      fireAtk: 1.18,
      magicAtk: 1.0,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.15,
    },
    bio: '냉철하고 명석한 판단력으로 기병사단을 통솔하는 쿼다 유일의 여성 사단장(22세).',
    battleShouts: {
      melee: '제3기병사단, 적의 빈틈을 뚫어라—전속 돌격!',
      volley: '기마 일제 사격! 적 전열을 흩뜨려 놓으세요!',
      fire: '측면을 잡아 사격 후 즉시 이탈합니다.',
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
      meleeAtk: 1.14,
      fireAtk: 1.1,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.12,
      magicDef: 1.08,
    },
    bio: '카리우트를 동경해 입단한 18세의 소녀 지휘관. 귀족 가문 출신이지만 뛰어난 무술 실력을 지녔다.',
    battleShouts: {
      volley: '카리우트 사단장님께 부끄럽지 않게—일제 사격!',
      melee: '어리다고 얕보지 마세요! 전원 돌격!',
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
    bio: '선왕 시시스가 거둔 세 고아 중 한 명(23세). 온화하고 정중한 존댓말을 쓰는 청년이지만, 전장에서는 가장 먼저 척탄을 들고 돌파하는 비장의 용기병 지대장.',
    battleShouts: {
      grenade: '실례하겠습니다—척탄 일제 투척! 돌파합니다!!',
      melee: '화룡의 기세로 단숨에 뚫고 지나가겠습니다!',
      volley: '장갑기병 사격 개시! 전방 화망을 여십시오!',
    },
  },
  radus: {
    id: 'radus',
    name: '라듀스 베르너',
    title: '근위기사단 우익대대장',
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
    bio: '쿼다 제일의 검술과 사격 솜씨를 자랑하는 쾌남 근위대장(24세). 중보병 돌격의 화신.',
    battleShouts: {
      melee: '하하! 내 검을 받을 녀석은 누구냐—근위대 돌격!!',
      volley: '근위대라고 총 못 쏘는 줄 알았나? 일제 사격!',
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
      meleeDef: 1.3,
      fireDef: 1.28,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.2,
      fireAtk: 1.05,
      magicAtk: 1.0,
      meleeDef: 1.32,
      fireDef: 1.28,
      magicDef: 1.15,
    },
    bio: '카시스 구출을 지휘한 충신이자 중보병 주력 제4사단의 철벽 사단장(28세).',
    battleShouts: {
      melee: '제4사단의 철벽을 뚫을 자는 없다! 밀어붙여라!',
      volley: '방패 내리고 일제 사격! 한 치도 내주지 마라!',
    },
  },
  gerda: {
    id: 'gerda',
    name: '게르다 크루저드',
    title: '쿼다 마도사단장',
    faction: 'quauda',
    portraitUrl: PORTRAIT_URLS['gerda'],
    divisionStats: {
      meleeAtk: 0.9,
      fireAtk: 0.9,
      magicAtk: 1.32,
      meleeDef: 0.9,
      fireDef: 0.9,
      magicDef: 1.3,
    },
    battalionStats: {
      meleeAtk: 0.85,
      fireAtk: 0.85,
      magicAtk: 1.38,
      meleeDef: 0.85,
      fireDef: 0.85,
      magicDef: 1.3,
    },
    bio: '쿼다 최정예 11인 마도사를 통솔하는 마도사장이자 탁월한 첩보원(27세).',
    battleShouts: {
      magic: '영창 완료… 쿼다 11마도사의 이름으로, 섬멸하라!!',
    },
  },

  // === 라울 연합왕국군 ===
  sible: {
    id: 'sible',
    name: '시블 튜어',
    title: '라울 원정군 총참모장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['sible'],
    divisionStats: {
      meleeAtk: 1.1,
      fireAtk: 1.18,
      magicAtk: 1.12,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.1,
    },
    battalionStats: {
      meleeAtk: 1.1,
      fireAtk: 1.15,
      magicAtk: 1.0,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.1,
    },
    bio: '에스크에게 설욕하기 위해 라울 제5군단과 재편 제2군단을 통합 기획한 수재 참모(24세).',
    battleShouts: {
      volley: '계산 완료… 사격 화망을 겹쳐 쿼다군을 압박하라!',
      melee: '전술적 우위는 이미 확보했다—전면 돌파!',
    },
  },
  conrat: {
    id: 'conrat',
    name: '컨러트 로제',
    title: '라울 제3기병사단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['conrat'],
    divisionStats: {
      meleeAtk: 1.18,
      fireAtk: 1.12,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.1,
      magicDef: 1.05,
    },
    battalionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.15,
      magicAtk: 1.0,
      meleeDef: 1.12,
      fireDef: 1.1,
      magicDef: 1.05,
    },
    bio: '카리우트 웨그너에게 강한 라이벌 의식을 불태우는 라울의 정예 여성 기병 사단장(26세).',
    battleShouts: {
      melee: '화려하게 밟아주지! 라울 제3기병사단, 돌격!',
      volley: '제대로 겨냥해! 소국 촌뜨기들에게 본때를 보여줘라!',
    },
  },
  byle: {
    id: 'byle',
    name: '바이르 뷰이크',
    title: '라울 제1사단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['byle'],
    divisionStats: {
      meleeAtk: 1.2,
      fireAtk: 1.15,
      magicAtk: 1.0,
      meleeDef: 1.2,
      fireDef: 1.15,
      magicDef: 1.08,
    },
    battalionStats: {
      meleeAtk: 1.24,
      fireAtk: 1.14,
      magicAtk: 1.0,
      meleeDef: 1.2,
      fireDef: 1.15,
      magicDef: 1.08,
    },
    bio: '콰이러스 결전에서 네유프를 대신해 싸웠던 라울 최정예 1사단장. 명예 회복을 위해 선봉에 선다.',
    battleShouts: {
      melee: '콰이러스의 빚을 오늘 돌려주마! 제1사단 돌격!',
      volley: '전열 일제 사격! 놈들의 진형을 분쇄하라!',
    },
  },
  neyuf: {
    id: 'neyuf',
    name: '네유프 위다이',
    title: '라울 북방 총군단장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['neyuf'],
    divisionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.22,
      magicAtk: 1.1,
      meleeDef: 1.22,
      fireDef: 1.22,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.25,
      fireAtk: 1.2,
      magicAtk: 1.0,
      meleeDef: 1.25,
      fireDef: 1.22,
      magicDef: 1.15,
    },
    bio: '라울의 명장이자 덕장(43세). 전란을 끝내기 위해 이번에는 직접 북방 전선에 군기를 세운다.',
    battleShouts: {
      melee: '라울의 위신을 걸고 정면으로 맞서주마! 전군 돌격!',
      volley: '흐트러지지 마라! 라울 정규군의 일제 사격을 보라!',
    },
  },

  // === 코넬 제국군 ===
  baldus: {
    id: 'baldus',
    name: '발더스 카인',
    title: '코넬 제국 특무마도단장',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['baldus'],
    divisionStats: {
      meleeAtk: 1.18,
      fireAtk: 1.15,
      magicAtk: 1.32,
      meleeDef: 1.15,
      fireDef: 1.15,
      magicDef: 1.28,
    },
    battalionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.18,
      magicAtk: 1.38,
      meleeDef: 1.18,
      fireDef: 1.15,
      magicDef: 1.3,
    },
    bio: '2000년 대국 코넬의 동부 첩보·마도 원정군을 지휘하는 냉혹한 야심가. 시시스 선왕 암살의 진정한 배후.',
    battleShouts: {
      magic: '흑염의 심판이여—미치광이 왕의 핏줄을 불태워라!!',
    },
  },
  arkas: {
    id: 'arkas',
    name: '아르카스 원수',
    title: '코넬 동부 원정군 총사령관',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['arkas'],
    divisionStats: {
      meleeAtk: 1.22,
      fireAtk: 1.14,
      magicAtk: 1.15,
      meleeDef: 1.22,
      fireDef: 1.18,
      magicDef: 1.15,
    },
    battalionStats: {
      meleeAtk: 1.25,
      fireAtk: 1.15,
      magicAtk: 1.0,
      meleeDef: 1.24,
      fireDef: 1.18,
      magicDef: 1.12,
    },
    bio: '2000년 제국 코넬의 동부 전선을 총괄하는 백전노장. 철저한 규율과 철갑 중보병 전술로 정평이 나 있다.',
    battleShouts: {
      melee: '2000년 제국의 철갑 앞에 무릎 꿇어라! 돌격!',
      volley: '제국 보병대, 일제 사격으로 소국의 반항을 잠재워라!',
    },
  },

  // === 일반 대대장 ===
  officer_quauda: {
    id: 'officer_quauda',
    name: '쿼다 대대장',
    title: '쿼다 왕국군 야전 지휘관',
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
    bio: '선왕 시시스의 교범으로 단련된 쿼다 정규군 대대장.',
    battleShouts: {
      volley: '전 대대, 횡렬 일제 사격—발사!',
      melee: '선왕의 이름으로! 돌격하라!',
    },
  },
  officer_raul: {
    id: 'officer_raul',
    name: '라울 지휘관',
    title: '라울 연합왕국군 대대장',
    faction: 'raul',
    portraitUrl: PORTRAIT_URLS['officer_raul'],
    divisionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.02,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.02,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    bio: '대국 라울의 물량과 중보병 교리로 무장한 정규군 지휘관.',
    battleShouts: {
      volley: '라울군 일제 사격! 놈들을 쓸어버려라!',
      melee: '중보병 돌격! 소국 놈들을 짓밟아라!',
      magic: '마법사단 영창 개시—전방 포격!',
    },
  },
  officer_cornell: {
    id: 'officer_cornell',
    name: '코넬 장교',
    title: '코넬 제국 원정군 대대장',
    faction: 'cornell',
    portraitUrl: PORTRAIT_URLS['officer_cornell'],
    divisionStats: {
      meleeAtk: 1.0,
      fireAtk: 1.0,
      magicAtk: 1.0,
      meleeDef: 1.0,
      fireDef: 1.0,
      magicDef: 1.0,
    },
    battalionStats: {
      meleeAtk: 1.06,
      fireAtk: 1.04,
      magicAtk: 1.08,
      meleeDef: 1.04,
      fireDef: 1.04,
      magicDef: 1.06,
    },
    bio: '고대 마도 병기와 규율로 무장한 동방 코넬 제국의 선봉 장교.',
    battleShouts: {
      volley: '제국군 사격 개시! 규율을 유지하라!',
      melee: '코넬의 창끝을 받아라! 전진!',
      magic: '제국 특무 마도 포격—발사!',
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
  if (isOverwatch) {
    return '전방 적 접근 확인! 대기 요격 사격—발사!!';
  }
  const ch = CHARACTERS[commanderId];
  const direct = ch?.battleShouts?.[actionType];
  if (direct) return direct;
  if (actionType === 'fire' && ch?.battleShouts?.volley) {
    return ch.battleShouts.volley;
  }
  return null;
}
