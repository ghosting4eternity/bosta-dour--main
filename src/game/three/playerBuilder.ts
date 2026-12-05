import * as THREE from 'three';
import { getCosmeticById, type EquippedCosmetics } from '../cosmetics';
import type { BostaEngine } from '../engine';
import { ENGINE_Z_TO_METERS, LANE_WORLD_WIDTH } from './coordinates';
import type { MaterialLibrary } from './materials';
import type { ProceduralTextureSet } from './textures';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  sackMesh: THREE.Mesh;
  sackRimMesh: THREE.Mesh;
  torsoMesh: THREE.Mesh;
  collarMesh: THREE.Mesh;
  flagDiscMesh: THREE.Mesh;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh;
  hatGroup: THREE.Group;
  hatCrownMesh: THREE.Mesh;
  hatBrimMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  appliedKey: string;
  dispose: () => void;
}

function createSackGeometry(): THREE.LatheGeometry {
  // Bottom-center grounded at y = 0, height = 0.72m, rolled hem collar at top
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.01),
    new THREE.Vector2(0.32, 0.08),
    new THREE.Vector2(0.35, 0.28),
    new THREE.Vector2(0.33, 0.52),
    new THREE.Vector2(0.27, 0.68),
    new THREE.Vector2(0.30, 0.72),
    new THREE.Vector2(0.24, 0.72),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

export function createPlayerRig(
  textures: ProceduralTextureSet,
  materials: MaterialLibrary
): PlayerRig {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 1. Sculpted burlap/nakshi/river sack
  const sackGeo = trackGeo(createSackGeometry());
  const sackMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.juteAlbedo,
    bumpMap: textures.juteBump,
    bumpScale: 0.03,
    roughness: 0.9,
    metalness: 0.02,
  });
  const sackMesh = new THREE.Mesh(sackGeo, sackMat);
  sackMesh.castShadow = true;
  sackMesh.receiveShadow = true;
  bodyGroup.add(sackMesh);

  // Rolled sack waist rim
  const sackRimGeo = trackGeo(new THREE.TorusGeometry(0.275, 0.042, 10, 20));
  const sackRimMesh = new THREE.Mesh(
    sackRimGeo,
    materials.getTintedStandard('#9C7245', 0.9, 0.02)
  );
  sackRimMesh.rotation.x = Math.PI * 0.5;
  sackRimMesh.position.y = 0.71;
  sackRimMesh.castShadow = true;
  bodyGroup.add(sackRimMesh);

  // 2. Child Torso & Shirt emerging from sack
  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.44, 14));
  const torsoMesh = new THREE.Mesh(
    torsoGeo,
    materials.getTintedStandard('#C83C3C', 0.78, 0.02)
  );
  torsoMesh.position.y = 0.89;
  torsoMesh.castShadow = true;
  bodyGroup.add(torsoMesh);

  const collarGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.028, 8, 14));
  const collarMesh = new THREE.Mesh(
    collarGeo,
    materials.getTintedStandard('#9E2A2A', 0.75, 0.02)
  );
  collarMesh.rotation.x = Math.PI * 0.5;
  collarMesh.position.y = 1.11;
  bodyGroup.add(collarMesh);

  const flagDiscGeo = trackGeo(new THREE.CircleGeometry(0.085, 16));
  const flagDiscMesh = new THREE.Mesh(
    flagDiscGeo,
    materials.getTintedStandard('#C83C3C', 0.72, 0.02)
  );
  flagDiscMesh.position.set(0, 0.92, -0.205);
  flagDiscMesh.rotation.y = Math.PI;
  flagDiscMesh.visible = false;
  bodyGroup.add(flagDiscMesh);

  // 3. Articulated Left & Right Arms gripping sack edges
  const armUpperGeo = trackGeo(new THREE.CapsuleGeometry(0.052, 0.2, 6, 10));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.056, 10, 10));

  const buildArm = (side: -1 | 1): THREE.Group => {
    const armGrp = new THREE.Group();
    armGrp.position.set(side * 0.23, 1.04, 0.01);
    const sleeve = new THREE.Mesh(
      armUpperGeo,
      materials.getTintedStandard('#C83C3C', 0.78, 0.02)
    );
    sleeve.position.set(side * 0.04, -0.14, -0.04);
    sleeve.rotation.z = side * 0.28;
    sleeve.rotation.x = -0.32;
    sleeve.castShadow = true;
    armGrp.add(sleeve);

    const hand = new THREE.Mesh(
      handGeo,
      materials.getTintedStandard('#B7794A', 0.65, 0.02)
    );
    hand.position.set(side * 0.06, -0.31, -0.11);
    hand.castShadow = true;
    armGrp.add(hand);
    armGrp.userData = { sleeve, hand };
    return armGrp;
  };

  const leftArmGroup = buildArm(-1);
  const rightArmGroup = buildArm(1);
  bodyGroup.add(leftArmGroup, rightArmGroup);

  // 4. Head, Face, Hair & Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.28, 0);
  bodyGroup.add(headGroup);

  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10));
  const neckMesh = new THREE.Mesh(
    neckGeo,
    materials.getTintedStandard('#B7794A', 0.66, 0.02)
  );
  neckMesh.position.y = -0.12;
  headGroup.add(neckMesh);

  const headGeo = trackGeo(new THREE.SphereGeometry(0.165, 18, 16));
  const headMesh = new THREE.Mesh(
    headGeo,
    materials.getTintedStandard('#B7794A', 0.64, 0.02)
  );
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Dark hair dome (visible from behind & sides)
  const hairGeo = trackGeo(new THREE.SphereGeometry(0.172, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const hairMat = materials.getTintedStandard('#1C1917', 0.85, 0.04);
  const hairMesh = new THREE.Mesh(hairGeo, hairMat);
  hairMesh.position.y = 0.015;
  hairMesh.rotation.x = 0.18;
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);

  // Eyes & warm smile facing forward (-Z) & slightly visible during title sway
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));
  const eyeMat = materials.getTintedStandard('#18181B', 0.25, 0.05);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.055, 0.02, -0.148);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.055, 0.02, -0.148);
  headGroup.add(leftEye, rightEye);

  // Hat assembly (cricket cap / nakshi topi)
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.075, 0);
  const hatCrownGeo = trackGeo(
    new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)
  );
  const hatCrownMesh = new THREE.Mesh(
    hatCrownGeo,
    materials.getTintedStandard('#FFF8E8', 0.72, 0.02)
  );
  hatCrownMesh.castShadow = true;
  hatGroup.add(hatCrownMesh);

  const hatBrimGeo = trackGeo(new THREE.CylinderGeometry(0.175, 0.18, 0.024, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84));
  const hatBrimMesh = new THREE.Mesh(
    hatBrimGeo,
    materials.getTintedStandard('#176B45', 0.7, 0.02)
  );
  hatBrimMesh.position.set(0, 0.005, -0.095);
  hatBrimMesh.rotation.y = Math.PI;
  hatGroup.add(hatBrimMesh);
  headGroup.add(hatGroup);

  // 5. Grounded Contact Shadow Disc (stays at terrain height)
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.46, 20));
  const contactShadow = new THREE.Mesh(shadowGeo, materials.contactShadow.clone());
  contactShadow.rotation.x = -Math.PI * 0.5;

  const rig: PlayerRig = {
    root,
    bodyGroup,
    sackMesh,
    sackRimMesh,
    torsoMesh,
    collarMesh,
    flagDiscMesh,
    leftArmGroup,
    rightArmGroup,
    headGroup,
    headMesh,
    hatGroup,
    hatCrownMesh,
    hatBrimMesh,
    contactShadow,
    appliedKey: '',
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      sackMat.dispose();
      (contactShadow.material as THREE.Material).dispose();
    },
  };

  return rig;
}

function applyCosmeticsToRig(
  rig: PlayerRig,
  equipped: EquippedCosmetics,
  textures: ProceduralTextureSet,
  materials: MaterialLibrary
): void {
  const key = `${equipped.sack}|${equipped.character}|${equipped.shirt}|${equipped.hat}`;
  if (rig.appliedKey === key) return;
  rig.appliedKey = key;

  const sackItem = getCosmeticById(equipped.sack);
  const charItem = getCosmeticById(equipped.character);
  const shirtItem = getCosmeticById(equipped.shirt);
  const hatItem = getCosmeticById(equipped.hat);

  const sackMat = rig.sackMesh.material as THREE.MeshStandardMaterial;
  const pattern = sackItem?.visual.pattern ?? 'jute';
  sackMat.map =
    pattern === 'nakshi'
      ? textures.nakshiAlbedo
      : pattern === 'gold'
        ? textures.goldSackAlbedo
        : pattern === 'river'
          ? textures.riverSackAlbedo
          : textures.juteAlbedo;
  sackMat.needsUpdate = true;
  rig.sackRimMesh.material = materials.getTintedStandard(
    sackItem?.visual.secondary ?? '#8C6239',
    0.88,
    0.02
  );

  const skinHex = charItem?.visual.primary ?? '#B7794A';
  const skinMat = materials.getTintedStandard(skinHex, 0.64, 0.02);
  rig.headMesh.material = skinMat;
  (rig.leftArmGroup.userData.hand as THREE.Mesh).material = skinMat;
  (rig.rightArmGroup.userData.hand as THREE.Mesh).material = skinMat;

  const shirtPrimary = shirtItem?.visual.primary ?? '#C83C3C';
  const shirtSecondary = shirtItem?.visual.secondary ?? '#9E2A2A';
  const shirtMat = materials.getTintedStandard(shirtPrimary, 0.78, 0.02);
  rig.torsoMesh.material = shirtMat;
  (rig.leftArmGroup.userData.sleeve as THREE.Mesh).material = shirtMat;
  (rig.rightArmGroup.userData.sleeve as THREE.Mesh).material = shirtMat;
  rig.collarMesh.material = materials.getTintedStandard(shirtSecondary, 0.75, 0.02);
  rig.flagDiscMesh.visible = shirtItem?.visual.pattern === 'flag';

  if (equipped.hat === 'hat_none' || !hatItem) {
    rig.hatGroup.visible = false;
  } else {
    rig.hatGroup.visible = true;
    rig.hatCrownMesh.material = materials.getTintedStandard(hatItem.visual.primary, 0.72, 0.02);
    rig.hatBrimMesh.material = materials.getTintedStandard(hatItem.visual.accent, 0.72, 0.02);
  }
}

export function updatePlayerRig(
  rig: PlayerRig,
  engine: BostaEngine,
  terrainY: number,
  elapsedSec: number,
  textures: ProceduralTextureSet,
  materials: MaterialLibrary,
  roadWidthScale = 1,
  roadCurvatureKappa = 0
): void {
  applyCosmeticsToRig(rig, engine.equippedCosmetics, textures, materials);

  const worldX = engine.phase === 'title' ? 0 : engine.lanePos * LANE_WORLD_WIDTH * roadWidthScale;
  const jumpMeters = engine.z * ENGINE_Z_TO_METERS;

  rig.root.position.set(worldX, terrainY + jumpMeters, 0);

  // Squash & stretch around grounded sack base
  rig.bodyGroup.scale.set(engine.scaleX, engine.scaleY, engine.scaleX);

  // Smooth continuous steering yaw & bank + subtle curve alignment, returning upright on release
  const steerAngle = engine.phase === 'title' ? 0 : engine.steerAngleRad;
  const curveLookYaw =
    engine.phase === 'title'
      ? 0
      : -Math.max(-0.14, Math.min(0.14, roadCurvatureKappa * 3.0));
  const yawY = -steerAngle + curveLookYaw;
  const rollZ = -steerAngle * 0.68;
  const hopPitch = Math.max(-0.18, Math.min(0.2, engine.vz * 0.00024));

  if (engine.playerState === 'DEAD') {
    rig.bodyGroup.rotation.set(0.55, Math.sin(elapsedSec * 14) * 0.2, 0.45);
  } else if (engine.playerState === 'STUMBLE') {
    rig.bodyGroup.rotation.set(
      hopPitch + 0.14,
      yawY + Math.sin(elapsedSec * 16) * 0.14,
      rollZ + Math.sin(elapsedSec * 18) * 0.16
    );
  } else {
    rig.bodyGroup.rotation.set(hopPitch, yawY, rollZ);
  }

  // Cheerful arm & head bob synchronized to hop
  const armWave = Math.sin(elapsedSec * 10) * 0.08 + (engine.z > 20 ? -0.18 : 0);
  rig.leftArmGroup.rotation.x = armWave;
  rig.rightArmGroup.rotation.x = -armWave * 0.5 + (engine.z > 20 ? -0.18 : 0);
  rig.headGroup.rotation.z = -rollZ * 0.35;

  // Invulnerability flicker after revive or stumble
  rig.bodyGroup.visible =
    engine.invulnTimer <= 0 || Math.floor(elapsedSec * 18) % 2 === 0;

  // Contact shadow remains pinned on road terrain underneath player
  rig.contactShadow.position.set(worldX, terrainY + 0.025, 0);
  const shadowScale = Math.max(0.45, 1 - jumpMeters * 0.22);
  rig.contactShadow.scale.setScalar(shadowScale);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
    0.1,
    0.34 - jumpMeters * 0.09
  );
}
