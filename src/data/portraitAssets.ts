// 23인 전 캐릭터 1998년 컴파일/OVA 셀 셰이딩 512px HD 초상화 (.webp)
import cassisPortrait from '../assets/portraits/cassis.webp';
import eskPortrait from '../assets/portraits/esk.webp';
import ediusPortrait from '../assets/portraits/edius.webp';
import partiaPortrait from '../assets/portraits/partia.webp';
import ryudasPortrait from '../assets/portraits/ryudas.webp';
import kariutPortrait from '../assets/portraits/kariut.webp';
import risinaPortrait from '../assets/portraits/risina.webp';
import radusPortrait from '../assets/portraits/radus.webp';
import krebsPortrait from '../assets/portraits/krebs.webp';
import gerdaPortrait from '../assets/portraits/gerda.webp';
import lirinaPortrait from '../assets/portraits/lirina.webp';
import sisisPortrait from '../assets/portraits/sisis.webp';
import officerQuaudaPortrait from '../assets/portraits/officer_quauda.webp';
import siblePortrait from '../assets/portraits/sible.webp';
import conratPortrait from '../assets/portraits/conrat.webp';
import neyufPortrait from '../assets/portraits/neyuf.webp';
import bylePortrait from '../assets/portraits/byle.webp';
import enriPortrait from '../assets/portraits/enri.webp';
import officerRaulPortrait from '../assets/portraits/officer_raul.webp';
import baldusPortrait from '../assets/portraits/baldus.webp';
import arkasPortrait from '../assets/portraits/arkas.webp';
import vargasPortrait from '../assets/portraits/vargas.webp';
import officerCornellPortrait from '../assets/portraits/officer_cornell.webp';

// 1998년 OVA 수채화·유화풍 고화질 타이틀 · 양피지 고지도 · 6종 이벤트/컷씬 배경 (.webp)
import titleBgUrl from '../assets/title-bg.webp';
import worldMapUrl from '../assets/world-map.webp';
import scenePalace from '../assets/scenes/palace.webp';
import sceneBeltz from '../assets/scenes/beltz.webp';
import sceneSnowfield from '../assets/scenes/snowfield.webp';
import sceneBridge from '../assets/scenes/bridge.webp';
import sceneRuins from '../assets/scenes/ruins.webp';
import scenePlains from '../assets/scenes/plains.webp';

export type EventSceneId =
  | 'palace'
  | 'beltz'
  | 'snowfield'
  | 'bridge'
  | 'ruins'
  | 'plains';

export const PORTRAIT_URLS: Record<string, string> = {
  cassis: cassisPortrait,
  esk: eskPortrait,
  edius: ediusPortrait,
  partia: partiaPortrait,
  ryudas: ryudasPortrait,
  kariut: kariutPortrait,
  risina: risinaPortrait,
  radus: radusPortrait,
  krebs: krebsPortrait,
  gerda: gerdaPortrait,
  lirina: lirinaPortrait,
  sisis: sisisPortrait,
  officer_quauda: officerQuaudaPortrait,
  sible: siblePortrait,
  conrat: conratPortrait,
  neyuf: neyufPortrait,
  byle: bylePortrait,
  enri: enriPortrait,
  officer_raul: officerRaulPortrait,
  baldus: baldusPortrait,
  arkas: arkasPortrait,
  vargas: vargasPortrait,
  officer_cornell: officerCornellPortrait,
};

export const SCENE_URLS: Record<EventSceneId, string> = {
  palace: scenePalace,
  beltz: sceneBeltz,
  snowfield: sceneSnowfield,
  bridge: sceneBridge,
  ruins: sceneRuins,
  plains: scenePlains,
};

export const TITLE_BG_URL = titleBgUrl;
export const WORLD_MAP_URL = worldMapUrl;
