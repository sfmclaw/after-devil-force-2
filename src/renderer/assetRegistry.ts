import {
  PORTRAIT_URLS,
  SCENE_URLS,
  TITLE_BG_URL,
  WORLD_MAP_URL,
  type EventSceneId,
} from '../data/portraitAssets';
import type { Faction, TerrainType, UnitClass, WeatherType } from '../engine/types';

// === 15종 전장용 3D 프리렌더링 병사 스프라이트 (112x112 WebP) ===
import mapQuaudaInf from '../assets/sprites/map/quauda_infantry.webp';
import mapQuaudaHvy from '../assets/sprites/map/quauda_heavy_infantry.webp';
import mapQuaudaCav from '../assets/sprites/map/quauda_cavalry.webp';
import mapQuaudaDrg from '../assets/sprites/map/quauda_dragoon.webp';
import mapQuaudaMag from '../assets/sprites/map/quauda_mage.webp';

import mapRaulInf from '../assets/sprites/map/raul_infantry.webp';
import mapRaulHvy from '../assets/sprites/map/raul_heavy_infantry.webp';
import mapRaulCav from '../assets/sprites/map/raul_cavalry.webp';
import mapRaulDrg from '../assets/sprites/map/raul_dragoon.webp';
import mapRaulMag from '../assets/sprites/map/raul_mage.webp';

import mapCornellInf from '../assets/sprites/map/cornell_infantry.webp';
import mapCornellHvy from '../assets/sprites/map/cornell_heavy_infantry.webp';
import mapCornellCav from '../assets/sprites/map/cornell_cavalry.webp';
import mapCornellDrg from '../assets/sprites/map/cornell_dragoon.webp';
import mapCornellMag from '../assets/sprites/map/cornell_mage.webp';

// === 15종 전투 컷씬용 초고화질 3D 프리렌더링 병사 스프라이트 (256x256 WebP) ===
import batQuaudaInf from '../assets/sprites/battle/quauda_infantry.webp';
import batQuaudaHvy from '../assets/sprites/battle/quauda_heavy_infantry.webp';
import batQuaudaCav from '../assets/sprites/battle/quauda_cavalry.webp';
import batQuaudaDrg from '../assets/sprites/battle/quauda_dragoon.webp';
import batQuaudaMag from '../assets/sprites/battle/quauda_mage.webp';

import batRaulInf from '../assets/sprites/battle/raul_infantry.webp';
import batRaulHvy from '../assets/sprites/battle/raul_heavy_infantry.webp';
import batRaulCav from '../assets/sprites/battle/raul_cavalry.webp';
import batRaulDrg from '../assets/sprites/battle/raul_dragoon.webp';
import batRaulMag from '../assets/sprites/battle/raul_mage.webp';

import batCornellInf from '../assets/sprites/battle/cornell_infantry.webp';
import batCornellHvy from '../assets/sprites/battle/cornell_heavy_infantry.webp';
import batCornellCav from '../assets/sprites/battle/cornell_cavalry.webp';
import batCornellDrg from '../assets/sprites/battle/cornell_dragoon.webp';
import batCornellMag from '../assets/sprites/battle/cornell_mage.webp';

// === 11종 고화질 회화 아이소메트릭 지형 타일 (224x112 WebP) ===
import tilePlain0 from '../assets/tiles/tile_plain_0.webp';
import tilePlain1 from '../assets/tiles/tile_plain_1.webp';
import tilePlain2 from '../assets/tiles/tile_plain_2.webp';
import tileRoad from '../assets/tiles/tile_road.webp';
import tileForest from '../assets/tiles/tile_forest.webp';
import tileSnow from '../assets/tiles/tile_snow.webp';
import tileWasteland from '../assets/tiles/tile_wasteland.webp';
import tileWater from '../assets/tiles/tile_water.webp';
import tileBridge from '../assets/tiles/tile_bridge.webp';
import tileCastle from '../assets/tiles/tile_castle.webp';
import tileDepot from '../assets/tiles/tile_depot.webp';

// === 6종 3D 프리렌더링 아이소메트릭 랜드마크 (224~256px WebP) ===
import landmarkCastle from '../assets/tiles/landmark_castle.webp';
import landmarkForest from '../assets/tiles/landmark_forest.webp';
import landmarkSnowForest from '../assets/tiles/landmark_snow_forest.webp';
import landmarkDepot from '../assets/tiles/landmark_depot.webp';
import landmarkRuinrock from '../assets/tiles/landmark_ruinrock.webp';
import landmarkBridge from '../assets/tiles/landmark_bridge.webp';

export type LandmarkKey =
  | 'castle'
  | 'forest'
  | 'snow_forest'
  | 'depot'
  | 'ruinrock'
  | 'bridge';

export const MAP_UNIT_SPRITE_URLS: Record<`${Faction}_${UnitClass}`, string> = {
  quauda_infantry: mapQuaudaInf,
  quauda_heavy_infantry: mapQuaudaHvy,
  quauda_cavalry: mapQuaudaCav,
  quauda_dragoon: mapQuaudaDrg,
  quauda_mage: mapQuaudaMag,
  raul_infantry: mapRaulInf,
  raul_heavy_infantry: mapRaulHvy,
  raul_cavalry: mapRaulCav,
  raul_dragoon: mapRaulDrg,
  raul_mage: mapRaulMag,
  cornell_infantry: mapCornellInf,
  cornell_heavy_infantry: mapCornellHvy,
  cornell_cavalry: mapCornellCav,
  cornell_dragoon: mapCornellDrg,
  cornell_mage: mapCornellMag,
};

export const BATTLE_UNIT_SPRITE_URLS: Record<`${Faction}_${UnitClass}`, string> = {
  quauda_infantry: batQuaudaInf,
  quauda_heavy_infantry: batQuaudaHvy,
  quauda_cavalry: batQuaudaCav,
  quauda_dragoon: batQuaudaDrg,
  quauda_mage: batQuaudaMag,
  raul_infantry: batRaulInf,
  raul_heavy_infantry: batRaulHvy,
  raul_cavalry: batRaulCav,
  raul_dragoon: batRaulDrg,
  raul_mage: batRaulMag,
  cornell_infantry: batCornellInf,
  cornell_heavy_infantry: batCornellHvy,
  cornell_cavalry: batCornellCav,
  cornell_dragoon: batCornellDrg,
  cornell_mage: batCornellMag,
};

export const TERRAIN_TILE_URLS: Record<string, string> = {
  plain_0: tilePlain0,
  plain_1: tilePlain1,
  plain_2: tilePlain2,
  road: tileRoad,
  forest: tileForest,
  snow: tileSnow,
  wasteland: tileWasteland,
  water: tileWater,
  bridge: tileBridge,
  castle: tileCastle,
  depot: tileDepot,
};

export const LANDMARK_URLS: Record<LandmarkKey, string> = {
  castle: landmarkCastle,
  forest: landmarkForest,
  snow_forest: landmarkSnowForest,
  depot: landmarkDepot,
  ruinrock: landmarkRuinrock,
  bridge: landmarkBridge,
};

export function getStageSceneUrl(stageId: number): string {
  switch (stageId) {
    case 1:
      return SCENE_URLS.beltz;
    case 2:
      return SCENE_URLS.snowfield;
    case 3:
      return SCENE_URLS.bridge;
    case 4:
      return SCENE_URLS.ruins;
    case 5:
    default:
      return SCENE_URLS.plains;
  }
}

const imageCache = new Map<string, HTMLImageElement>();
const inflight = new Map<string, Promise<HTMLImageElement | null>>();

function loadSingleImage(url: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  const existing = imageCache.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  const pending = inflight.get(url);
  if (pending) return pending;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      imageCache.set(url, img);
      inflight.delete(url);
      resolve(img);
    };
    img.onerror = () => {
      inflight.delete(url);
      resolve(null);
    };
    img.src = url;
  });
  inflight.set(url, promise);
  return promise;
}

export interface PreloadProgress {
  loaded: number;
  total: number;
  percent: number;
  stageLabel: string;
}

/**
 * 게임 최초 진입 시 핵심 고화질 에셋(3D 병사 30종, 지형 타일 11종, 3D 랜드마크 5종,
 * 타이틀/고지도, 핵심 6인 초상화)을 병렬로 사전 디코딩합니다.
 */
export async function preloadCoreAssets(
  onProgress?: (p: PreloadProgress) => void
): Promise<void> {
  const batches: Array<{ label: string; urls: string[] }> = [
    {
      label: '3D 프리렌더링 병사 아틀라스 (전장·컷씬 30종) 디코딩 중...',
      urls: [
        ...Object.values(MAP_UNIT_SPRITE_URLS),
        ...Object.values(BATTLE_UNIT_SPRITE_URLS),
      ],
    },
    {
      label: '고화질 회화 지형 타일 및 3D 성채·삼림·병참 랜드마크 로딩 중...',
      urls: [
        ...Object.values(TERRAIN_TILE_URLS),
        ...Object.values(LANDMARK_URLS),
      ],
    },
    {
      label: '타이틀 키비주얼 · 아대륙 훠리스 양피지 고지도 및 주요 원화 준비 중...',
      urls: [
        TITLE_BG_URL,
        WORLD_MAP_URL,
        PORTRAIT_URLS.cassis,
        PORTRAIT_URLS.esk,
        PORTRAIT_URLS.ryudas,
        PORTRAIT_URLS.kariut,
        PORTRAIT_URLS.risina,
        PORTRAIT_URLS.radus,
        SCENE_URLS.palace,
        SCENE_URLS.beltz,
      ],
    },
  ];

  const total = batches.reduce((acc, b) => acc + b.urls.length, 0);
  let loaded = 0;

  onProgress?.({
    loaded: 0,
    total,
    percent: 0,
    stageLabel: batches[0].label,
  });

  for (const batch of batches) {
    await Promise.all(
      batch.urls.map(async (url) => {
        await loadSingleImage(url);
        loaded++;
        onProgress?.({
          loaded,
          total,
          percent: Math.round((loaded / total) * 100),
          stageLabel: batch.label,
        });
      })
    );
  }
}

/**
 * 타이틀 진입 이후 백그라운드에서 나머지 OVA 배경 6종 및 20인 초상화를 점진적으로 프리워밍합니다.
 */
export function prewarmSecondaryAssets(): void {
  if (typeof window === 'undefined') return;
  const secondary = [
    ...Object.values(SCENE_URLS),
    ...Object.values(PORTRAIT_URLS),
  ];
  for (const url of secondary) {
    void loadSingleImage(url);
  }
}

function getCachedOrTrigger(url: string): HTMLImageElement | null {
  const img = imageCache.get(url);
  if (img && img.complete && img.naturalWidth > 0) return img;
  if (typeof window !== 'undefined') {
    void loadSingleImage(url);
  }
  return null;
}

export function getMapUnitSprite(
  faction: Faction,
  unitClass: UnitClass
): HTMLImageElement | null {
  return getCachedOrTrigger(MAP_UNIT_SPRITE_URLS[`${faction}_${unitClass}`]);
}

export function getBattleUnitSprite(
  faction: Faction,
  unitClass: UnitClass
): HTMLImageElement | null {
  return getCachedOrTrigger(BATTLE_UNIT_SPRITE_URLS[`${faction}_${unitClass}`]);
}

export function getTerrainTileImage(
  terrain: TerrainType,
  variantHash = 0
): HTMLImageElement | null {
  const key =
    terrain === 'plain' ? `plain_${Math.abs(variantHash) % 3}` : terrain;
  const url = TERRAIN_TILE_URLS[key];
  return url ? getCachedOrTrigger(url) : null;
}

export function getLandmarkImage(key: LandmarkKey): HTMLImageElement | null {
  return getCachedOrTrigger(LANDMARK_URLS[key]);
}

export function getCutsceneBackdropImage(
  terrain: TerrainType,
  weather: WeatherType
): HTMLImageElement | null {
  let sceneId: EventSceneId = 'plains';
  if (terrain === 'bridge' || weather === 'rain') {
    sceneId = 'bridge';
  } else if (terrain === 'snow' || weather === 'snow') {
    sceneId = 'snowfield';
  } else if (terrain === 'castle') {
    sceneId = 'beltz';
  } else if (terrain === 'wasteland' || weather === 'fog') {
    sceneId = 'ruins';
  } else if (terrain === 'forest') {
    sceneId = 'beltz';
  }
  return getCachedOrTrigger(SCENE_URLS[sceneId]);
}

export function getAssetManifestStats() {
  return {
    mapUnitSprites: Object.keys(MAP_UNIT_SPRITE_URLS).length,
    battleUnitSprites: Object.keys(BATTLE_UNIT_SPRITE_URLS).length,
    terrainTiles: Object.keys(TERRAIN_TILE_URLS).length,
    landmarks: Object.keys(LANDMARK_URLS).length,
    portraits: Object.keys(PORTRAIT_URLS).length,
    scenes: Object.keys(SCENE_URLS).length,
  };
}
