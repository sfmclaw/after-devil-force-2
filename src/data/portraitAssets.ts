import arkasUrl from '../assets/portraits/arkas.jpg';
import baldusUrl from '../assets/portraits/baldus.jpg';
import byleUrl from '../assets/portraits/byle.jpg';
import cassisUrl from '../assets/portraits/cassis.jpg';
import conratUrl from '../assets/portraits/conrat.jpg';
import ediusUrl from '../assets/portraits/edius.jpg';
import eskUrl from '../assets/portraits/esk.jpg';
import gerdaUrl from '../assets/portraits/gerda.jpg';
import kariutUrl from '../assets/portraits/kariut.jpg';
import krebsUrl from '../assets/portraits/krebs.jpg';
import lirinaUrl from '../assets/portraits/lirina.jpg';
import neyufUrl from '../assets/portraits/neyuf.jpg';
import officerCornellUrl from '../assets/portraits/officer_cornell.jpg';
import officerQuaudaUrl from '../assets/portraits/officer_quauda.jpg';
import officerRaulUrl from '../assets/portraits/officer_raul.jpg';
import partiaUrl from '../assets/portraits/partia.jpg';
import radusUrl from '../assets/portraits/radus.jpg';
import risinaUrl from '../assets/portraits/risina.jpg';
import ryudasUrl from '../assets/portraits/ryudas.jpg';
import sibleUrl from '../assets/portraits/sible.jpg';

import sceneBeltzUrl from '../assets/scenes/beltz.jpg';
import sceneBridgeUrl from '../assets/scenes/bridge.jpg';
import scenePalaceUrl from '../assets/scenes/palace.jpg';
import scenePlainsUrl from '../assets/scenes/plains.jpg';
import sceneRuinsUrl from '../assets/scenes/ruins.jpg';
import sceneSnowfieldUrl from '../assets/scenes/snowfield.jpg';

import titleBgUrl from '../assets/title-bg.jpg';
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
