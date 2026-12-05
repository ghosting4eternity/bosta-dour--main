import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BostaEngine } from '../engine';
import { getIntersectionAt, getSignalStateAt } from '../roadNetwork';
import {
  integrateLocalSpine,
  sampleLocalSpineAt,
  sampleRoadCurvatureAt,
  sampleRoadWidthScaleAt,
} from '../roadSpline';
import type { MapId } from '../types';
import { sampleEnvironmentAt } from '../worldSegments';
import {
  computeDesiredCameraPose,
  computeFullElevationY,
  computeHillProfileY,
  dampScalar,
  splineToThreeWorld,
  TILE_WORLD_LEN,
  VISIBLE_AHEAD_TILES,
  VISIBLE_BEHIND_TILES,
} from './coordinates';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { createPlayerRig, updatePlayerRig, type PlayerRig } from './playerBuilder';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { buildVehicleOrObstacleMesh } from './vehicleBuilder';
import {
  buildCoinMesh,
  buildLandmarkGateMesh,
  buildPropMesh,
  buildWireSpanPoints,
  createRegionalBackdropRig,
  createRoadSliceRig,
  resolvePropAnchorGroundX,
  updateRoadSliceRig,
  type RegionalBackdropRig,
  type RoadSliceRig,
} from './worldBuilder';

const SLICE_COUNT = VISIBLE_BEHIND_TILES + VISIBLE_AHEAD_TILES + 1;
const MAX_WIRE_LINES = 180;
const WIRE_SEGMENTS = 7; // 6 segments -> 7 vertices
const MAX_PARTICLES = 96;
const MAX_RAIN_DROPS = 240;
const MAX_HAZE_MOTES = 48;

export function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function disposeGroupGeometries(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
    }
  });
}

export class ThreeWorldRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly canvas: HTMLCanvasElement;
  public readonly isSoftwareGl: boolean;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremEnv: THREE.WebGLRenderTarget;
  private readonly textures: ProceduralTextureSet;
  private readonly materials: MaterialLibrary;
  private readonly playerRig: PlayerRig;
  private readonly backdrop: RegionalBackdropRig;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.Fog;

  private readonly roadSlices: RoadSliceRig[] = [];
  private readonly propMeshes = new Map<number, THREE.Group>();
  private readonly obstacleMeshes = new Map<number, THREE.Group>();
  private readonly coinMeshes = new Map<number, THREE.Group>();
  private readonly landmarkMeshes = new Map<string, THREE.Group>();
  private readonly wireLines: THREE.Line[] = [];

  private readonly particleMesh: THREE.InstancedMesh;
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainSeeds: Array<{ x: number; y: number; z: number; speed: number }> = [];
  private readonly hazeMesh: THREE.InstancedMesh;
  private readonly hazeSeeds: Array<{ x: number; y: number; z: number; vx: number; vy: number }> = [];

  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();
  private readonly _pos = { x: 0, y: 0, z: 0 };
  private readonly _keySunny = new THREE.Color('#FFF1D0');
  private readonly _keyDusk = new THREE.Color('#FFD1A1');
  private readonly _keyRain = new THREE.Color('#C4D6E0');
  private readonly _keyBlend = new THREE.Color();

  private camPos = new THREE.Vector3(0, 4.4, 8.2);
  private camLook = new THREE.Vector3(0, 1.6, -15);
  private camFov = 52;
  private camInitialized = false;
  private lastMapId: MapId | null = null;
  private aspect = 16 / 9;

  constructor(container: HTMLElement) {
    // Probe software GL before creating final renderer options
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    this.isSoftwareGl = probeGl ? detectSoftwareWebGL(probeGl) : false;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );

    this.canvas = this.renderer.domElement;
    this.canvas.className = 'block w-full h-full outline-none touch-none';
    this.canvas.tabIndex = 0;
    this.canvas.dataset.testid = 'game-canvas';
    container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog('#EFE4CE', 62, 185);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color('#EFE4CE');

    this.camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.25, 320);

    // PBR Environment IBL via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremEnv = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.pmremEnv.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Lighting rig: warm golden-afternoon Bengal sun + balanced sky/earth fill for crisp shadow depth
    this.hemiLight = new THREE.HemisphereLight('#C6E6FB', '#74634F', 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF1D0', 2.45);
    this.keyLight.position.set(22, 34, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 110;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 34;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.0006;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#BCE3FF', 0.55);
    this.rimLight.position.set(-20, 14, -30);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterialLibrary(this.textures);

    this.backdrop = createRegionalBackdropRig(this.materials);
    this.scene.add(this.backdrop.group);

    this.playerRig = createPlayerRig(this.textures, this.materials);
    this.scene.add(this.playerRig.root);
    this.scene.add(this.playerRig.contactShadow);

    // Pre-allocate road slice ring buffer
    for (let i = 0; i < SLICE_COUNT; i++) {
      const slice = createRoadSliceRig(this.materials);
      this.roadSlices.push(slice);
      this.scene.add(slice.group);
    }

    // Pre-allocate pooled overhead wire Lines
    for (let i = 0; i < MAX_WIRE_LINES; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(WIRE_SEGMENTS * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geo, this.materials.wireElectrical);
      line.visible = false;
      line.frustumCulled = false;
      this.wireLines.push(line);
      this.scene.add(line);
    }

    // Pre-allocate particle InstancedMesh
    const pGeo = new THREE.SphereGeometry(0.11, 7, 6);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.1,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);

    // Pre-allocate rain streak InstancedMesh
    const rGeo = new THREE.BoxGeometry(0.022, 0.95, 0.022);
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rGeo, rMat, MAX_RAIN_DROPS);
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      this.rainSeeds.push({
        x: ((i * 73) % 100) / 100 * 34 - 17,
        y: ((i * 41) % 100) / 100 * 14 + 1,
        z: -(((i * 29) % 100) / 100) * 58 + 6,
        speed: 18 + (i % 5) * 2.5,
      });
    }
    this.scene.add(this.rainMesh);

    // Pre-allocate pooled ambient dust/exhaust/coastal mist motes (lightweight climate atmosphere)
    const hazeCap = this.isSoftwareGl ? 18 : MAX_HAZE_MOTES;
    const hGeo = new THREE.BoxGeometry(0.11, 0.08, 0.11);
    const hMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.hazeMesh = new THREE.InstancedMesh(hGeo, hMat, hazeCap);
    this.hazeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hazeMesh.frustumCulled = false;
    this.hazeMesh.visible = false;
    for (let i = 0; i < hazeCap; i++) {
      this.hazeSeeds.push({
        x: (((i * 67) % 100) / 100) * 24 - 12,
        y: (((i * 31) % 100) / 100) * 3.4 + 0.5,
        z: -((((i * 53) % 100) / 100) * 36 + 3),
        vx: ((i % 3) - 1) * 0.45 + 0.2,
        vy: ((i % 2) === 0 ? 1 : -1) * 0.18,
      });
    }
    this.scene.add(this.hazeMesh);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(320, Math.round(width));
    const h = Math.max(240, Math.round(height));
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  private clearDynamicPools(): void {
    for (const grp of this.propMeshes.values()) {
      this.scene.remove(grp);
      disposeGroupGeometries(grp);
    }
    this.propMeshes.clear();

    for (const grp of this.obstacleMeshes.values()) {
      this.scene.remove(grp);
      disposeGroupGeometries(grp);
    }
    this.obstacleMeshes.clear();

    for (const grp of this.coinMeshes.values()) {
      this.scene.remove(grp);
      disposeGroupGeometries(grp);
    }
    this.coinMeshes.clear();

    for (const grp of this.landmarkMeshes.values()) {
      this.scene.remove(grp);
      disposeGroupGeometries(grp);
    }
    this.landmarkMeshes.clear();

    for (const slice of this.roadSlices) {
      slice.lastSignature = '';
    }
  }

  public render(engine: BostaEngine, dt: number, elapsedSec: number): void {
    const mapId = engine.currentMap.id;
    if (this.lastMapId !== mapId) {
      this.clearDynamicPools();
      this.lastMapId = mapId;
      this.camInitialized = false;
    }

    const activeX = engine.phase === 'title' ? engine.titleScrollX : engine.playerX;
    const env = sampleEnvironmentAt(mapId, Math.max(0, activeX));
    const baseTile = Math.floor(activeX);
    const spine = integrateLocalSpine({
      mapId,
      activeS: activeX,
      minS: baseTile - VISIBLE_BEHIND_TILES - 3,
      maxS: baseTile + VISIBLE_AHEAD_TILES + 3,
      step: 0.5,
      baseElevationFn: computeHillProfileY,
      activeBranch: engine.activeBranch,
    });
    const baseTerrainY = computeFullElevationY(mapId, activeX, engine.activeBranch);
    const activeWScale = sampleRoadWidthScaleAt(
      mapId,
      Math.max(0, activeX),
      env.roadScale,
      engine.activeBranch
    );

    // 1. Atmosphere, Sky Dome, Fog, Water Ripple & Backdrop
    this.backdrop.skyDomeMat.uniforms.uTopColor.value.set(env.skyTop);
    this.backdrop.skyDomeMat.uniforms.uBottomColor.value.set(env.skyBottom);
    this.fog.color.set(env.fogColor);
    const isDenseUrbanHaze =
      env.district.archTheme === 'commercial' ||
      env.district.archTheme === 'flyover' ||
      env.district.archTheme === 'old_town';
    this.fog.near = env.rainIntensity > 0.15 ? 48 : isDenseUrbanHaze ? 55 : 66;
    this.fog.far = env.rainIntensity > 0.15 ? 155 : isDenseUrbanHaze ? 168 : 192;
    (this.scene.background as THREE.Color).set(env.fogColor);
    this.backdrop.group.position.set(0, baseTerrainY, 0);

    this.backdrop.dhakaSkyline.visible = mapId === 'dhaka';
    this.backdrop.ctgCoastShips.visible =
      mapId === 'chattogram' &&
      (env.district.archTheme === 'coastal' || env.district.archTheme === 'port');
    this.backdrop.ctgHills.visible =
      mapId === 'chattogram' && env.district.archTheme === 'hills';
    this.backdrop.sylhetHills.visible =
      mapId === 'sylhet' &&
      env.roadSurface !== 'haor_embankment' &&
      (env.district.archTheme === 'hills' ||
        env.district.archTheme === 'tea_valley' ||
        env.isRural);

    this.textures.waterNormal.offset.y = -(elapsedSec * 0.28) % 1;
    this.textures.waterNormal.offset.x = Math.sin(elapsedSec * 0.35) * 0.08;

    // Atmospheric rain / golden-hour dusk lighting modulation (zero per-frame allocations)
    const isDusk =
      (mapId === 'dhaka' && env.district.id === 'dhaka_uttara') ||
      (mapId === 'chattogram' && env.district.id === 'ctg_foys_lake');
    this._keyBlend.copy(isDusk ? this._keyDusk : this._keySunny);
    if (env.rainIntensity > 0) {
      this._keyBlend.lerp(this._keyRain, Math.min(0.85, env.rainIntensity));
    }
    this.keyLight.color.copy(this._keyBlend);
    this.keyLight.intensity =
      (isDusk ? 2.15 : 2.45) * (1 - Math.min(0.35, env.rainIntensity * 0.35));
    this.hemiLight.intensity = 0.78 + Math.min(0.18, env.rainIntensity * 0.18);

    // Anchor directional shadow box around active player/runner area
    this.keyLight.position.set(22, baseTerrainY + 34, 14);
    this.keyLight.target.position.set(0, baseTerrainY, -16);
    this.keyLight.target.updateMatrixWorld();

    // 2. Road Slice Ring Buffer
    for (let i = 0; i < SLICE_COUNT; i++) {
      const gx = baseTile - VISIBLE_BEHIND_TILES + i;
      updateRoadSliceRig(
        this.roadSlices[i],
        gx,
        activeX,
        mapId,
        this.materials,
        spine,
        engine.activeBranch
      );
    }

    // 3. Player Rig
    const activeCurvature = sampleRoadCurvatureAt(
      mapId,
      Math.max(0, activeX),
      engine.activeBranch
    );
    updatePlayerRig(
      this.playerRig,
      engine,
      baseTerrainY,
      elapsedSec,
      this.textures,
      this.materials,
      activeWScale,
      activeCurvature
    );

    // 4. Sync Props (Buildings, Trees, Poles, Rickshaws, Rural Ponds/Paddies, Boats, Pedestrians)
    const minVisX = activeX - VISIBLE_BEHIND_TILES - 2.5;
    const maxVisX = activeX + VISIBLE_AHEAD_TILES + 1.5;
    const activePropIds = new Set<number>();

    for (const prop of engine.props) {
      if (prop.groundX < minVisX || prop.groundX > maxVisX) continue;
      activePropIds.add(prop.id);

      let mesh = this.propMeshes.get(prop.id);
      if (!mesh) {
        mesh = buildPropMesh(prop, this.materials, this.textures);
        mesh.rotation.order = 'YXZ';
        this.propMeshes.set(prop.id, mesh);
        this.scene.add(mesh);
      }

      const anchorGX = resolvePropAnchorGroundX(prop);
      const propEnv = sampleEnvironmentAt(mapId, Math.max(0, anchorGX));
      const wScale = sampleRoadWidthScaleAt(
        mapId,
        Math.max(0, anchorGX),
        propEnv.roadScale,
        engine.activeBranch
      );
      const signedLat =
        prop.side * ((prop.lateralOffset ?? 3.48) + (prop.recessedSetback ?? 0));
      const heading = splineToThreeWorld(
        spine,
        anchorGX,
        signedLat,
        0,
        wScale,
        this._pos
      );

      const isCrossingRoad =
        prop.kind === 'PEDESTRIAN' &&
        Boolean(prop.pedAnim?.isCrossing) &&
        Math.abs(prop.lateralOffset ?? 2.7) < 2.05;
      let zoneLiftY = 0;
      if (prop.kind === 'BOAT') {
        zoneLiftY = -0.42 + Math.sin(elapsedSec * 2.2 + prop.id) * 0.06;
      } else if (isCrossingRoad) {
        zoneLiftY = 0.02;
      } else if (
        prop.zone === 'footpath' ||
        prop.zone === 'shop_frontage' ||
        prop.zone === 'stall_bay' ||
        prop.kind === 'PEDESTRIAN' ||
        prop.kind === 'FRIENDS_GROUP' ||
        prop.kind === 'TEA_VENDOR' ||
        prop.kind === 'STREET_VENDOR' ||
        prop.kind === 'BUS_STOP' ||
        prop.kind === 'TRAFFIC_SIGNAL' ||
        prop.kind === 'DIRECTION_BOARD' ||
        prop.kind === 'SCHOOL_BAGS' ||
        prop.kind === 'TEA_STALL' ||
        prop.kind === 'MARKET_STALL' ||
        prop.kind === 'BILLBOARD'
      ) {
        zoneLiftY = 0.14;
      } else if (prop.zone === 'shoulder') {
        zoneLiftY = 0.02;
      }
      mesh.position.set(this._pos.x, this._pos.y + zoneLiftY, this._pos.z);
      mesh.rotation.y = -heading;

      // Live traffic signal lamp states
      if (prop.kind === 'TRAFFIC_SIGNAL') {
        const inter = getIntersectionAt(mapId, prop.groundX, 1.5);
        const sigColor = inter ? getSignalStateAt(inter, engine.simTimeSec) : 'green';
        for (let c = 0; c < mesh.children.length; c++) {
          const ch = mesh.children[c];
          const role = ch.userData?.signalRole;
          if (!role || !(ch instanceof THREE.Mesh)) continue;
          if (role === 'red') {
            ch.material =
              sigColor === 'red' ? this.materials.signalRedOn : this.materials.signalLampOff;
          } else if (role === 'amber') {
            ch.material =
              sigColor === 'amber' ? this.materials.signalAmberOn : this.materials.signalLampOff;
          } else if (role === 'green') {
            ch.material =
              sigColor === 'green' ? this.materials.signalGreenOn : this.materials.signalLampOff;
          }
        }
      }

      // Articulated pedestrian limb swing & facing orientation (LOD-culled beyond 40m)
      if (prop.pedAnim && Math.abs(this._pos.z) <= 40) {
        const anim = prop.pedAnim;
        const swingPhase = Math.sin(anim.walkPhase);
        const isWalking = prop.kind === 'PEDESTRIAN' && (anim.walkSpeed > 0 || anim.isCrossing);
        if (prop.kind === 'PEDESTRIAN') {
          if (anim.isCrossing) {
            const inter = getIntersectionAt(mapId, anim.baseGroundX, 1.2);
            const sig = inter?.signalized ? getSignalStateAt(inter, engine.simTimeSec) : 'red';
            const forwardCross = sig === 'red';
            mesh.rotation.y =
              -heading +
              (prop.side === -1 ? 1 : -1) * (forwardCross ? Math.PI * 0.5 : -Math.PI * 0.5);
          } else {
            mesh.rotation.y = -heading + (anim.walkDir > 0 ? Math.PI : 0);
          }
        }

        const legAmp = isWalking ? 0.48 : 0;
        const armAmp = isWalking ? 0.36 : 0.08;
        for (let pIdx = 0; pIdx < mesh.children.length; pIdx++) {
          const personGroup = mesh.children[pIdx];
          for (let j = 0; j < personGroup.children.length; j++) {
            const part = personGroup.children[j];
            const limb = part.userData?.limb;
            if (!limb) continue;
            if (limb === 'legL') part.rotation.x = swingPhase * legAmp;
            else if (limb === 'legR') part.rotation.x = -swingPhase * legAmp;
            else if (limb === 'armL') part.rotation.x = -swingPhase * armAmp;
            else if (limb === 'armR') part.rotation.x = swingPhase * armAmp;
          }
        }
      }

      // Gentle breeze sway on kites and trees
      if (prop.kind === 'ROOFTOP_KITE') {
        mesh.rotation.z = Math.sin(elapsedSec * 2.4 + prop.id) * 0.14;
      } else if (
        prop.kind === 'COCONUT_TREE' ||
        prop.kind === 'PALM_TREE' ||
        prop.kind === 'BAMBOO_GROVE'
      ) {
        mesh.rotation.z = Math.sin(elapsedSec * 1.4 + prop.groundX * 0.4) * 0.025;
      }
    }

    for (const [id, mesh] of this.propMeshes) {
      if (!activePropIds.has(id)) {
        this.scene.remove(mesh);
        disposeGroupGeometries(mesh);
        this.propMeshes.delete(id);
      }
    }

    // 5. Sync Overhead Wire Spans
    let wireCursor = 0;
    for (const span of engine.wireSpans) {
      if (wireCursor >= MAX_WIRE_LINES) break;
      const maxX = Math.max(span.fromX, span.toX);
      const minX = Math.min(span.fromX, span.toX);
      if (maxX < minVisX || minX > maxVisX) continue;

      const spanEnv = sampleEnvironmentAt(mapId, Math.max(0, span.depthX));
      const spanScale = sampleRoadWidthScaleAt(
        mapId,
        Math.max(0, span.depthX),
        spanEnv.roadScale,
        engine.activeBranch
      );
      const pts = buildWireSpanPoints(
        span,
        activeX,
        mapId,
        spanScale,
        spine,
        engine.activeBranch
      );
      const line = this.wireLines[wireCursor++];
      const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pts.length; i++) {
        posAttr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
      }
      posAttr.needsUpdate = true;
      line.material =
        span.layer === 'telecom' ? this.materials.wireTelecom : this.materials.wireElectrical;
      line.visible = true;
    }
    for (let i = wireCursor; i < MAX_WIRE_LINES; i++) {
      this.wireLines[i].visible = false;
    }

    // 6. Sync Landmarks
    const activeLandmarkIds = new Set<string>();
    for (const gate of engine.landmarks) {
      if (gate.groundX < minVisX || gate.groundX > maxVisX + 6) continue;
      activeLandmarkIds.add(gate.checkpointId);
      let mesh = this.landmarkMeshes.get(gate.checkpointId);
      if (!mesh) {
        mesh = buildLandmarkGateMesh(gate, this.materials, this.textures);
        this.landmarkMeshes.set(gate.checkpointId, mesh);
        this.scene.add(mesh);
      }
      const gateHeading = splineToThreeWorld(spine, gate.groundX, 0, 0, 1, this._pos);
      mesh.position.set(this._pos.x, this._pos.y, this._pos.z);
      mesh.rotation.y = -gateHeading;
    }
    for (const [key, mesh] of this.landmarkMeshes) {
      if (!activeLandmarkIds.has(key)) {
        this.scene.remove(mesh);
        disposeGroupGeometries(mesh);
        this.landmarkMeshes.delete(key);
      }
    }

    // 7. Sync Vehicles & Road Obstacles
    const activeObsIds = new Set<number>();
    for (const obs of engine.obstacles) {
      if (obs.groundX < minVisX || obs.groundX > maxVisX) continue;
      activeObsIds.add(obs.id);
      let mesh = this.obstacleMeshes.get(obs.id);
      if (!mesh) {
        mesh = buildVehicleOrObstacleMesh(
          obs.kind,
          obs.variant ?? 0,
          this.materials,
          this.textures
        );
        mesh.rotation.order = 'YXZ';
        this.obstacleMeshes.set(obs.id, mesh);
        this.scene.add(mesh);
      }
      const obsEnv = sampleEnvironmentAt(mapId, Math.max(0, obs.groundX));
      const obsWScale = sampleRoadWidthScaleAt(
        mapId,
        Math.max(0, obs.groundX),
        obsEnv.roadScale,
        engine.activeBranch
      );
      const obsLat = obs.lanePos ?? obs.lane;
      const roadHeading = splineToThreeWorld(
        spine,
        obs.groundX,
        obsLat,
        0,
        obsWScale,
        this._pos
      );
      mesh.position.set(this._pos.x, this._pos.y, this._pos.z);

      // Pitch vehicles along local slope + orient along road curve & lane-merge yaw
      const sBack = sampleLocalSpineAt(spine, obs.groundX - 0.5);
      const sFwd = sampleLocalSpineAt(spine, obs.groundX + 0.5);
      const obsSegLen = Math.hypot(sFwd.x - sBack.x, sFwd.z - sBack.z) || TILE_WORLD_LEN;
      mesh.rotation.x = Math.atan2(sFwd.y - sBack.y, obsSegLen);
      mesh.rotation.y = -roadHeading + (obs.headingRad ?? 0);

      // Spin wheels, toggle rear brake taillights, and flash lane-merge turn signals
      const wheelSpin = obs.wheelSpin ?? 0;
      const brakeMat = obs.braking ? this.materials.brakeLightBright : this.materials.brakeLightDim;
      const cueDir = obs.laneCueDir ?? 0;
      const blinkOn = cueDir !== 0 && Math.sin(elapsedSec * 15) > 0;
      for (let c = 0; c < mesh.children.length; c++) {
        const ch = mesh.children[c];
        if (ch.userData?.isWheel) {
          ch.rotation.x = wheelSpin;
        } else if (ch.userData?.isBrakeLight && ch instanceof THREE.Mesh) {
          ch.material = brakeMat;
        } else if (typeof ch.userData?.turnSignal === 'number' && ch instanceof THREE.Mesh) {
          ch.material =
            blinkOn && ch.userData.turnSignal === cueDir
              ? this.materials.signalAmberOn
              : this.materials.signalLampOff;
        }
      }
    }
    for (const [id, mesh] of this.obstacleMeshes) {
      if (!activeObsIds.has(id)) {
        this.scene.remove(mesh);
        disposeGroupGeometries(mesh);
        this.obstacleMeshes.delete(id);
      }
    }

    // 8. Sync Coins & Power-Ups
    const activeCoinIds = new Set<number>();
    for (const coin of engine.coinItems) {
      if (coin.collected || coin.groundX < minVisX || coin.groundX > maxVisX) continue;
      activeCoinIds.add(coin.id);
      let mesh = this.coinMeshes.get(coin.id);
      if (!mesh) {
        mesh = buildCoinMesh(coin.kind, this.materials);
        this.coinMeshes.set(coin.id, mesh);
        this.scene.add(mesh);
      }
      const lat = coin.lanePos ?? coin.lane;
      const cEnv = sampleEnvironmentAt(mapId, Math.max(0, coin.groundX));
      const cWScale = sampleRoadWidthScaleAt(
        mapId,
        Math.max(0, coin.groundX),
        cEnv.roadScale,
        engine.activeBranch
      );
      const hover = Math.sin(elapsedSec * 4.5 + coin.id * 0.7) * 0.1;
      splineToThreeWorld(spine, coin.groundX, lat, coin.z, cWScale, this._pos);
      mesh.position.set(this._pos.x, this._pos.y + 0.35 + hover, this._pos.z);
      mesh.rotation.y = elapsedSec * (coin.kind === 'HISTORICAL' ? 1.9 : 3.2) + coin.id;
    }
    for (const [id, mesh] of this.coinMeshes) {
      if (!activeCoinIds.has(id)) {
        this.scene.remove(mesh);
        disposeGroupGeometries(mesh);
        this.coinMeshes.delete(id);
      }
    }

    // 9. Update Particle InstancedMesh
    let pCount = 0;
    for (const p of engine.particles) {
      if (!p.active || pCount >= MAX_PARTICLES) continue;
      splineToThreeWorld(spine, p.groundX, p.groundY, p.z, 1, this._pos);
      const lifeRatio = Math.max(0.1, p.life / p.maxLife);
      this._dummy.position.set(this._pos.x, this._pos.y, this._pos.z);
      this._dummy.scale.setScalar((p.size / 6) * lifeRatio);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(pCount, this._dummy.matrix);
      this._color.set(p.color);
      this.particleMesh.setColorAt(pCount, this._color);
      pCount++;
    }
    this.particleMesh.count = pCount;
    if (pCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 10. Rain Streaks during Sylhet rainy_village / Chattogram drizzle
    if (env.rainIntensity > 0.08) {
      this.rainMesh.visible = true;
      const activeDrops = Math.min(
        MAX_RAIN_DROPS,
        Math.floor(MAX_RAIN_DROPS * Math.min(1, env.rainIntensity))
      );
      this.rainMesh.count = activeDrops;
      for (let i = 0; i < activeDrops; i++) {
        const drop = this.rainSeeds[i];
        const yFall = ((drop.y - elapsedSec * drop.speed) % 15 + 15) % 15;
        this._dummy.position.set(drop.x, baseTerrainY + yFall, drop.z);
        this._dummy.rotation.set(0.18, 0, -0.06);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.rainMesh.visible = false;
    }

    // 10b. Ambient Afternoon Dust / Urban Diesel Exhaust / Coastal Mist Motes (disabled during heavy rain)
    if (env.rainIntensity <= 0.12 && this.hazeSeeds.length > 0) {
      this.hazeMesh.visible = true;
      const hazeMat = this.hazeMesh.material as THREE.MeshBasicMaterial;
      if (env.district.archTheme === 'coastal' || env.district.archTheme === 'port') {
        hazeMat.color.setHex(0xdbeafe);
        hazeMat.opacity = 0.2;
      } else if (isDenseUrbanHaze) {
        hazeMat.color.setHex(0xe5d3b3);
        hazeMat.opacity = 0.24;
      } else {
        hazeMat.color.setHex(0xfef3c7);
        hazeMat.opacity = 0.18;
      }
      this.hazeMesh.count = this.hazeSeeds.length;
      for (let i = 0; i < this.hazeSeeds.length; i++) {
        const mote = this.hazeSeeds[i];
        const mx = ((((mote.x + elapsedSec * mote.vx) % 24) + 24) % 24) - 12;
        const my = baseTerrainY + 0.5 + ((((mote.y + elapsedSec * mote.vy) % 3.6) + 3.6) % 3.6);
        const mz = -((((Math.abs(mote.z) + elapsedSec * 1.6) % 36) + 36) % 36) - 3;
        this._dummy.position.set(mx, my, mz);
        this._dummy.rotation.set(0, elapsedSec * 0.5 + i, 0);
        const s = 0.75 + (i % 3) * 0.35;
        this._dummy.scale.set(s, s, s);
        this._dummy.updateMatrix();
        this.hazeMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.hazeMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.hazeMesh.visible = false;
    }

    // 11. Smooth Damped Third-Person / Flyover Camera + Trauma Shake
    const desired = computeDesiredCameraPose({
      phase: engine.phase,
      mapId,
      activeX,
      lanePos: engine.lanePos,
      playerZ: engine.z,
      speedMult: engine.speedMult,
      aspect: this.aspect,
      elapsedSec,
      spine,
      activeBranch: engine.activeBranch,
      roadWidthScale: activeWScale,
    });

    if (!this.camInitialized) {
      this.camPos.set(desired.posX, desired.posY, desired.posZ);
      this.camLook.set(desired.lookX, desired.lookY, desired.lookZ);
      this.camFov = desired.fov;
      this.camInitialized = true;
    } else {
      const smoothLambda = 8.4;
      this.camPos.x = dampScalar(this.camPos.x, desired.posX, smoothLambda, dt);
      this.camPos.y = dampScalar(this.camPos.y, desired.posY, smoothLambda, dt);
      this.camPos.z = dampScalar(this.camPos.z, desired.posZ, smoothLambda, dt);
      this.camLook.x = dampScalar(this.camLook.x, desired.lookX, smoothLambda, dt);
      this.camLook.y = dampScalar(this.camLook.y, desired.lookY, smoothLambda, dt);
      this.camLook.z = dampScalar(this.camLook.z, desired.lookZ, smoothLambda, dt);
      this.camFov = dampScalar(this.camFov, desired.fov, 6.5, dt);
    }

    if (Math.abs(this.camera.fov - this.camFov) > 0.03) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    const shake = engine.trauma * engine.trauma * 0.42;
    const shakeX = shake > 0.002 ? Math.sin(elapsedSec * 47) * shake : 0;
    const shakeY = shake > 0.002 ? Math.cos(elapsedSec * 53) * shake * 0.75 : 0;

    this.camera.position.set(
      this.camPos.x + shakeX,
      this.camPos.y + shakeY,
      this.camPos.z
    );
    this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.clearDynamicPools();
    for (const slice of this.roadSlices) {
      disposeGroupGeometries(slice.group);
      this.scene.remove(slice.group);
    }
    for (const line of this.wireLines) {
      line.geometry.dispose();
      this.scene.remove(line);
    }
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.hazeMesh.geometry.dispose();
    (this.hazeMesh.material as THREE.Material).dispose();
    this.backdrop.dispose();
    this.playerRig.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.pmremEnv.dispose();
    this.renderer.dispose();
    if (this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
