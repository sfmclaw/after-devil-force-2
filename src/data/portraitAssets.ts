import arkasUrl from '../assets/portraits/arkas.svg';
import baldusUrl from '../assets/portraits/baldus.svg';
import byleUrl from '../assets/portraits/byle.svg';
import cassisUrl from '../assets/portraits/cassis.jpg';
import conratUrl from '../assets/portraits/conrat.svg';
import ediusUrl from '../assets/portraits/edius.svg';
import eskUrl from '../assets/portraits/esk.jpg';
import gerdaUrl from '../assets/portraits/gerda.svg';
import kariutUrl from '../assets/portraits/kariut.jpg';
import krebsUrl from '../assets/portraits/krebs.svg';
import lirinaUrl from '../assets/portraits/lirina.svg';
import neyufUrl from '../assets/portraits/neyuf.svg';
import officerCornellUrl from '../assets/portraits/officer_cornell.svg';
import officerQuaudaUrl from '../assets/portraits/officer_quauda.svg';
import officerRaulUrl from '../assets/portraits/officer_raul.svg';
import partiaUrl from '../assets/portraits/partia.svg';
import radusUrl from '../assets/portraits/radus.jpg';
import risinaUrl from '../assets/portraits/risina.jpg';
import ryudasUrl from '../assets/portraits/ryudas.jpg';
import sibleUrl from '../assets/portraits/sible.svg';

import sceneBeltzUrl from '../assets/scenes/beltz.svg';
import sceneBridgeUrl from '../assets/scenes/bridge.svg';
import scenePalaceUrl from '../assets/scenes/palace.svg';
import scenePlainsUrl from '../assets/scenes/plains.svg';
import sceneRuinsUrl from '../assets/scenes/ruins.svg';
import sceneSnowfieldUrl from '../assets/scenes/snowfield.svg';

import titleBgUrl from '../assets/title-bg.svg';
import worldMapUrl from '../assets/world-map.svg';

export type EventSceneId =
  | 'palace'
  | 'beltz'
  | 'snowfield'
  | 'bridge'
  | 'ruins'
  | 'plains';

export const PORTRAIT_URLS: Record<string, string> = {
  cassis: cassisUrl,
  esk: eskUrl,
  ryudas: ryudasUrl,
  kariut: kariutUrl,
  risina: risinaUrl,
  radus: radusUrl,
  krebs: krebsUrl,
  gerda: gerdaUrl,
  edius: ediusUrl,
  partia: partiaUrl,
  lirina: lirinaUrl,
  sible: sibleUrl,
  conrat: conratUrl,
  neyuf: neyufUrl,
  byle: byleUrl,
  baldus: baldusUrl,
  arkas: arkasUrl,
  officer_quauda: officerQuaudaUrl,
  officer_raul: officerRaulUrl,
  officer_cornell: officerCornellUrl,
};

export const SCENE_URLS: Record<EventSceneId, string> = {
  palace: scenePalaceUrl,
  beltz: sceneBeltzUrl,
  snowfield: sceneSnowfieldUrl,
  bridge: sceneBridgeUrl,
  ruins: sceneRuinsUrl,
  plains: scenePlainsUrl,
};

export const TITLE_BG_URL = titleBgUrl;
export const WORLD_MAP_URL = worldMapUrl;
