import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface MaterialLibrary {
  asphalt: THREE.MeshStandardMaterial;
  wetAsphalt: THREE.MeshStandardMaterial;
  brickLane: THREE.MeshStandardMaterial;
  hbbBrick: THREE.MeshStandardMaterial;
  bfsBrick: THREE.MeshStandardMaterial;
  concreteRoad: THREE.MeshStandardMaterial;
  mudRoad: THREE.MeshStandardMaterial;
  wetMudRoad: THREE.MeshStandardMaterial;
  bambooDeck: THREE.MeshStandardMaterial;
  bambooRaw: THREE.MeshStandardMaterial;
  bambooFence: THREE.MeshStandardMaterial;
  footpath: THREE.MeshStandardMaterial;
  curbRed: THREE.MeshStandardMaterial;
  curbWhite: THREE.MeshStandardMaterial;
  curbTeal: THREE.MeshStandardMaterial;
  laneDashWhite: THREE.MeshStandardMaterial;
  nmvGoldLine: THREE.MeshStandardMaterial;
  shoulderEarth: THREE.MeshStandardMaterial;
  grassGreen: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  drainGrate: THREE.MeshStandardMaterial;
  drainWater: THREE.MeshStandardMaterial;
  brickWall: THREE.MeshStandardMaterial;
  weatheredPlaster: THREE.MeshStandardMaterial;
  wroughtIronGrille: THREE.MeshStandardMaterial;
  tinRoof: THREE.MeshStandardMaterial;
  darkWindowGlass: THREE.MeshStandardMaterial;
  shutterSteel: THREE.MeshStandardMaterial;
  concretePole: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chromeMetal: THREE.MeshStandardMaterial;
  rubberTire: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshStandardMaterial;
  taillightGlow: THREE.MeshStandardMaterial;
  warmLampGlow: THREE.MeshStandardMaterial;
  woodTimber: THREE.MeshStandardMaterial;
  darkBark: THREE.MeshStandardMaterial;
  foliageEmerald: THREE.MeshStandardMaterial;
  foliageForest: THREE.MeshStandardMaterial;
  foliageLime: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  crosswalkMat: THREE.MeshStandardMaterial;
  speedBreakerMat: THREE.MeshStandardMaterial;
  asphaltPatchMat: THREE.MeshStandardMaterial;
  signalRedOn: THREE.MeshStandardMaterial;
  signalAmberOn: THREE.MeshStandardMaterial;
  signalGreenOn: THREE.MeshStandardMaterial;
  signalLampOff: THREE.MeshStandardMaterial;
  brakeLightDim: THREE.MeshStandardMaterial;
  brakeLightBright: THREE.MeshStandardMaterial;
  wireElectrical: THREE.LineBasicMaterial;
  wireTelecom: THREE.LineBasicMaterial;
  getTintedStandard: (
    hex: string,
    roughness?: number,
    metalness?: number,
    map?: THREE.Texture
  ) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(textures: ProceduralTextureSet): MaterialLibrary {
  const disposable: THREE.Material[] = [];
  const tintedCache = new Map<string, THREE.MeshStandardMaterial>();

  const track = <T extends THREE.Material>(mat: T): T => {
    disposable.push(mat);
    return mat;
  };

  // Textured surfaces keep color = 0xffffff so albedo texture colors aren't muddied
  const asphalt = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltAlbedo,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.025,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const wetAsphalt = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9e2ec,
      map: textures.asphaltAlbedo,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.015,
      roughness: 0.24,
      metalness: 0.14,
    })
  );

  const brickLane = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brickLaneAlbedo,
      bumpMap: textures.brickLaneBump,
      bumpScale: 0.035,
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  const hbbBrick = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.hbbBrickAlbedo,
      bumpMap: textures.hbbBrickBump,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const bfsBrick = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bfsBrickAlbedo,
      bumpMap: textures.bfsBrickBump,
      bumpScale: 0.035,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const concreteRoad = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.concreteRoadAlbedo,
      bumpMap: textures.concreteRoadBump,
      bumpScale: 0.028,
      roughness: 0.86,
      metalness: 0.03,
    })
  );

  const mudRoad = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.mudRoadAlbedo,
      bumpMap: textures.mudRoadBump,
      bumpScale: 0.04,
      roughness: 0.94,
      metalness: 0.0,
    })
  );

  const wetMudRoad = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2b29b,
      map: textures.mudRoadAlbedo,
      bumpMap: textures.mudRoadBump,
      bumpScale: 0.025,
      roughness: 0.22,
      metalness: 0.12,
    })
  );

  const bambooDeck = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bambooDeckAlbedo,
      bumpMap: textures.bambooDeckBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  const bambooRaw = track(
    new THREE.MeshStandardMaterial({
      color: 0xb7944b,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const bambooFence = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bambooFenceAlbedo,
      bumpMap: textures.bambooFenceBump,
      bumpScale: 0.035,
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  const footpath = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.footpathAlbedo,
      bumpMap: textures.footpathBump,
      bumpScale: 0.022,
      roughness: 0.86,
      metalness: 0.03,
    })
  );

  const curbRed = track(new THREE.MeshStandardMaterial({ color: 0xc84b31, roughness: 0.82 }));
  const curbWhite = track(new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.78 }));
  const curbTeal = track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.82 }));
  const laneDashWhite = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));
  const nmvGoldLine = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 }));
  const shoulderEarth = track(new THREE.MeshStandardMaterial({ color: 0x86745b, roughness: 0.94 }));
  const grassGreen = track(new THREE.MeshStandardMaterial({ color: 0x5d8d4c, roughness: 0.92 }));

  const water = track(
    new THREE.MeshStandardMaterial({
      color: 0x267486,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.92,
    })
  );

  const drainGrate = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.drainGrateAlbedo,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const drainWater = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b483f,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.12,
      metalness: 0.18,
    })
  );

  const brickWall = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brickWallAlbedo,
      bumpMap: textures.brickWallBump,
      bumpScale: 0.03,
      roughness: 0.88,
    })
  );

  const weatheredPlaster = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.weatheredPlasterAlbedo,
      bumpMap: textures.weatheredPlasterBump,
      bumpScale: 0.03,
      roughness: 0.9,
    })
  );

  const wroughtIronGrille = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      map: textures.wroughtIronGrille,
      alphaMap: textures.wroughtIronGrille,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0.65,
    })
  );

  const tinRoof = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0d7df,
      map: textures.tinRoofAlbedo,
      bumpMap: textures.tinRoofBump,
      bumpScale: 0.04,
      roughness: 0.42,
      metalness: 0.52,
    })
  );

  const darkWindowGlass = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c4356,
      emissive: 0x101e2b,
      emissiveIntensity: 0.28,
      roughness: 0.14,
      metalness: 0.34,
    })
  );

  const shutterSteel = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c8794,
      map: textures.tinRoofAlbedo,
      bumpMap: textures.tinRoofBump,
      bumpScale: 0.025,
      roughness: 0.48,
      metalness: 0.46,
    })
  );

  const concretePole = track(new THREE.MeshStandardMaterial({ color: 0xa2a4a8, roughness: 0.88 }));
  const darkSteel = track(
    new THREE.MeshStandardMaterial({ color: 0x272a30, roughness: 0.45, metalness: 0.72 })
  );
  const chromeMetal = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 })
  );
  const rubberTire = track(
    new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9, metalness: 0.05 })
  );

  const headlightGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );

  const taillightGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    })
  );

  const warmLampGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );

  const woodTimber = track(new THREE.MeshStandardMaterial({ color: 0x785032, roughness: 0.85 }));
  const darkBark = track(new THREE.MeshStandardMaterial({ color: 0x5c412c, roughness: 0.92 }));
  const foliageEmerald = track(new THREE.MeshStandardMaterial({ color: 0x16803d, roughness: 0.84 }));
  const foliageForest = track(new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.86 }));
  const foliageLime = track(new THREE.MeshStandardMaterial({ color: 0x4d9c39, roughness: 0.82 }));

  const contactShadow = track(
    new THREE.MeshBasicMaterial({
      color: 0x141311,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );

  const crosswalkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crosswalkAlbedo,
      roughness: 0.82,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const speedBreakerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.speedBreakerAlbedo,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const asphaltPatchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltPatchAlbedo,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.84,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const signalRedOn = track(
    new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );

  const signalAmberOn = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    })
  );

  const signalGreenOn = track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    })
  );

  const signalLampOff = track(
    new THREE.MeshStandardMaterial({
      color: 0x27272a,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.55,
    })
  );

  const brakeLightDim = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    })
  );

  const brakeLightBright = track(
    new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  const wireElectrical = track(new THREE.LineBasicMaterial({ color: 0x18181b }));
  const wireTelecom = track(new THREE.LineBasicMaterial({ color: 0x292524 }));

  const getTintedStandard = (
    hex: string,
    roughness = 0.78,
    metalness = 0.04,
    map?: THREE.Texture
  ): THREE.MeshStandardMaterial => {
    const key = `${hex}_${roughness.toFixed(2)}_${metalness.toFixed(2)}_${map ? map.id : 'none'}`;
    const existing = tintedCache.get(key);
    if (existing) return existing;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness,
        metalness,
        map: map ?? null,
      })
    );
    tintedCache.set(key, mat);
    return mat;
  };

  return {
    asphalt,
    wetAsphalt,
    brickLane,
    hbbBrick,
    bfsBrick,
    concreteRoad,
    mudRoad,
    wetMudRoad,
    bambooDeck,
    bambooRaw,
    bambooFence,
    footpath,
    curbRed,
    curbWhite,
    curbTeal,
    laneDashWhite,
    nmvGoldLine,
    shoulderEarth,
    grassGreen,
    water,
    drainGrate,
    drainWater,
    brickWall,
    weatheredPlaster,
    wroughtIronGrille,
    tinRoof,
    darkWindowGlass,
    shutterSteel,
    concretePole,
    darkSteel,
    chromeMetal,
    rubberTire,
    headlightGlow,
    taillightGlow,
    warmLampGlow,
    woodTimber,
    darkBark,
    foliageEmerald,
    foliageForest,
    foliageLime,
    contactShadow,
    crosswalkMat,
    speedBreakerMat,
    asphaltPatchMat,
    signalRedOn,
    signalAmberOn,
    signalGreenOn,
    signalLampOff,
    brakeLightDim,
    brakeLightBright,
    wireElectrical,
    wireTelecom,
    getTintedStandard,
    dispose: () => {
      for (const m of disposable) {
        m.dispose();
      }
      tintedCache.clear();
    },
  };
}
