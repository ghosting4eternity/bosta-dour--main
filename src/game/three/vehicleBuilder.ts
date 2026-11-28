import * as THREE from 'three';
import type { ObstacleKind } from '../types';
import type { MaterialLibrary } from './materials';
import type { ProceduralTextureSet } from './textures';

/**
 * Builds authentic composite 3D Bangladeshi vehicles & road hazards.
 * Every vehicle is bottom-center grounded (tires tangent at y = 0) with multi-part silhouettes,
 * realistic roughness/metalness contrast, headlights/taillights, and folk art accents.
 */
export function buildVehicleOrObstacleMesh(
  kind: ObstacleKind | 'RICKSHAW_PROP' | 'PARKED_BICYCLE_PROP',
  variant: number,
  materials: MaterialLibrary,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(kind === 'BUS' || kind === 'TRUCK' ? 1.35 : 0.85, 16),
    materials.contactShadow
  );
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  const addWheel = (x: number, y: number, z: number, radius: number, width: number) => {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 16),
      materials.rubberTire
    );
    tire.rotation.z = Math.PI * 0.5;
    tire.position.set(x, y, z);
    tire.castShadow = true;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.02, 12),
      materials.chromeMetal
    );
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(x, y, z);
    group.add(tire, hub);
  };

  // NOTE: Oncoming traffic moves toward player (+Z), so front bumper faces +Z unless parked/static
  if (kind === 'RICKSHAW_TRAFFIC' || kind === 'RICKSHAW_PROP') {
    const hoodPalette = ['#D92638', '#0D9488', '#D97706', '#1D4ED8'][variant % 4];
    const canopyMat = materials.getTintedStandard(hoodPalette, 0.72, 0.04);
    const frameMat = materials.darkSteel;

    // 3 spoked wheels (2 rear, 1 front)
    addWheel(-0.52, 0.34, -0.58, 0.34, 0.07);
    addWheel(0.52, 0.34, -0.58, 0.34, 0.07);
    addWheel(0, 0.32, 0.72, 0.32, 0.065);

    // Tubular chassis & front fork
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 1.35), frameMat);
    chassis.position.set(0, 0.44, -0.1);
    group.add(chassis);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.82, 8), frameMat);
    fork.position.set(0, 0.72, 0.65);
    fork.rotation.x = 0.22;
    group.add(fork);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), materials.chromeMetal);
    handlebar.rotation.z = Math.PI * 0.5;
    handlebar.position.set(0, 1.1, 0.56);
    group.add(handlebar);

    // Passenger cabin + folk-art backrest panel
    const cabinBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.48, 0.78),
      materials.getTintedStandard('#FFFFFF', 0.65, 0.05, textures.rickshawArtAlbedo)
    );
    cabinBody.position.set(0, 0.72, -0.54);
    cabinBody.castShadow = true;
    group.add(cabinBody);

    const seatCushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.14, 0.52),
      materials.getTintedStandard('#B91C1C', 0.78, 0.02)
    );
    seatCushion.position.set(0, 0.8, -0.44);
    group.add(seatCushion);

    // Pleated folding hood canopy
    const hoodTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.98, 12, 1, false, 0, Math.PI),
      canopyMat
    );
    hoodTop.rotation.z = Math.PI * 0.5;
    hoodTop.rotation.y = Math.PI * 0.5;
    hoodTop.position.set(0, 1.24, -0.52);
    hoodTop.castShadow = true;
    group.add(hoodTop);

    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.68, 0.08), canopyMat);
    hoodBack.position.set(0, 1.24, -0.92);
    hoodBack.castShadow = true;
    group.add(hoodBack);

    // Puller on saddle (unless parked static prop)
    if (kind === 'RICKSHAW_TRAFFIC') {
      const shirtHex = ['#FFFDF7', '#38BDF8', '#F59E0B', '#10B981'][variant % 4];
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.48, 10),
        materials.getTintedStandard(shirtHex, 0.82, 0.02)
      );
      torso.position.set(0, 1.12, 0.25);
      torso.rotation.x = 0.25;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 12, 10),
        materials.getTintedStandard('#A66E45', 0.65, 0.02)
      );
      head.position.set(0, 1.44, 0.34);
      const gamcha = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.032, 6, 12),
        materials.getTintedStandard('#D92638', 0.85, 0.02)
      );
      gamcha.rotation.x = Math.PI * 0.5;
      gamcha.position.set(0, 1.46, 0.34);
      group.add(torso, head, gamcha);
    }

    shadowDisc.scale.set(1.05, 1.35, 1);
    return group;
  }

  if (kind === 'CNG_TRAFFIC') {
    const greenBody = materials.getTintedStandard('#15803D', 0.42, 0.18);
    const canvasTop = materials.getTintedStandard('#EAB308', 0.86, 0.02);
    addWheel(-0.56, 0.24, -0.68, 0.24, 0.14);
    addWheel(0.56, 0.24, -0.68, 0.24, 0.14);
    addWheel(0, 0.24, 0.84, 0.24, 0.14);

    // Lower body tub
    const baseTub = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 1.85), greenBody);
    baseTub.position.set(0, 0.54, -0.05);
    baseTub.castShadow = true;
    group.add(baseTub);

    // Angled front cowling + bumper guard
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.52), greenBody);
    nose.position.set(0, 0.56, 0.84);
    nose.rotation.x = -0.18;
    nose.castShadow = true;
    group.add(nose);

    const grillCage = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.14), materials.chromeMetal);
    grillCage.position.set(0, 0.38, 1.12);
    group.add(grillCage);

    // Windshield frame + dark glass
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.48, 0.06), materials.darkWindowGlass);
    windshield.position.set(0, 1.04, 0.66);
    windshield.rotation.x = -0.22;
    group.add(windshield);

    // Yellow/tan soft-top canopy + steel cage posts
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.54, 1.56), canvasTop);
    canopy.position.set(0, 1.38, -0.18);
    canopy.castShadow = true;
    group.add(canopy);

    // Twin round glowing headlamps
    const lampL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), materials.headlightGlow);
    lampL.rotation.x = Math.PI * 0.5;
    lampL.position.set(-0.28, 0.64, 1.1);
    const lampR = lampL.clone();
    lampR.position.x = 0.28;
    group.add(lampL, lampR);

    shadowDisc.scale.set(1.0, 1.4, 1);
    return group;
  }

  if (kind === 'BUS') {
    const busColors = ['#047857', '#B91C1C', '#1D4ED8', '#0F766E'][variant % 4];
    const bodyMat = materials.getTintedStandard(busColors, 0.42, 0.18);
    const stripeMat = materials.getTintedStandard('#F59E0B', 0.45, 0.1);

    addWheel(-0.96, 0.44, 1.35, 0.44, 0.24);
    addWheel(0.96, 0.44, 1.35, 0.44, 0.24);
    addWheel(-0.96, 0.44, -1.35, 0.44, 0.24);
    addWheel(0.96, 0.44, -1.35, 0.44, 0.24);

    // Main coach chassis
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.25, 4.35), bodyMat);
    hull.position.set(0, 1.52, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Marigold livery band
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 4.37), stripeMat);
    band.position.set(0, 1.15, 0);
    group.add(band);

    // Side & front windows
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.17, 0.66, 3.85), materials.darkWindowGlass);
    sideWin.position.set(0, 1.94, -0.05);
    group.add(sideWin);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.08), materials.darkWindowGlass);
    frontGlass.position.set(0, 1.9, 2.16);
    group.add(frontGlass);

    // Bengali route destination board above windshield
    const destBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.26),
      new THREE.MeshBasicMaterial({ map: textures.busBoardTexture })
    );
    destBoard.position.set(0, 2.42, 2.19);
    group.add(destBoard);

    // Rooftop luggage carrier
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 3.2), materials.darkSteel);
    roofRack.position.set(0, 2.72, -0.2);
    group.add(roofRack);

    // Bumper + glowing headlamps
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 0.16), materials.chromeMetal);
    bumper.position.set(0, 0.56, 2.18);
    group.add(bumper);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), materials.headlightGlow);
    hlL.position.set(-0.74, 0.82, 2.18);
    const hlR = hlL.clone();
    hlR.position.x = 0.74;
    group.add(hlL, hlR);

    shadowDisc.scale.set(1.25, 2.1, 1);
    return group;
  }

  if (kind === 'TRUCK') {
    const cabHex = ['#D97706', '#1E3A8A', '#B91C1C', '#047857'][variant % 4];
    const cabMat = materials.getTintedStandard(cabHex, 0.44, 0.16);

    addWheel(-0.96, 0.46, 1.32, 0.46, 0.26);
    addWheel(0.96, 0.46, 1.32, 0.46, 0.26);
    addWheel(-0.96, 0.46, -1.25, 0.46, 0.26);
    addWheel(0.96, 0.46, -1.25, 0.46, 0.26);

    // Cab forward + folk-art nose panel
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.75, 1.42), cabMat);
    cab.position.set(0, 1.38, 1.32);
    cab.castShadow = true;
    group.add(cab);

    const artBumper = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 0.42, 0.08),
      materials.getTintedStandard('#FFFFFF', 0.55, 0.1, textures.truckArtAlbedo)
    );
    artBumper.position.set(0, 0.82, 2.04);
    group.add(artBumper);

    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 0.08), materials.darkWindowGlass);
    cabWin.position.set(0, 1.78, 2.02);
    group.add(cabWin);

    // Timber cargo bed + tarpaulin load
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.15, 2.75), materials.woodTimber);
    bed.position.set(0, 1.32, -0.78);
    bed.castShadow = true;
    group.add(bed);

    const tarp = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.08, 2.65, 10, 1, false, 0, Math.PI),
      materials.getTintedStandard('#1E40AF', 0.85, 0.02)
    );
    tarp.rotation.z = Math.PI * 0.5;
    tarp.rotation.y = Math.PI * 0.5;
    tarp.position.set(0, 1.88, -0.78);
    tarp.castShadow = true;
    group.add(tarp);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), materials.headlightGlow);
    hlL.position.set(-0.72, 0.72, 2.06);
    const hlR = hlL.clone();
    hlR.position.x = 0.72;
    group.add(hlL, hlR);

    shadowDisc.scale.set(1.25, 2.05, 1);
    return group;
  }

  if (kind === 'CAR') {
    const carHex = ['#F1F5F9', '#1E3A8A', '#991B1B', '#334155'][variant % 4];
    const bodyMat = materials.getTintedStandard(carHex, 0.28, 0.35);

    addWheel(-0.78, 0.31, 0.92, 0.31, 0.18);
    addWheel(0.78, 0.31, 0.92, 0.31, 0.18);
    addWheel(-0.78, 0.31, -0.92, 0.31, 0.18);
    addWheel(0.78, 0.31, -0.92, 0.31, 0.18);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.58, 3.1), bodyMat);
    lower.position.set(0, 0.62, 0);
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 1.65), bodyMat);
    cabin.position.set(0, 1.15, -0.1);
    cabin.castShadow = true;
    group.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 1.48), materials.darkWindowGlass);
    glass.position.set(0, 1.14, -0.1);
    group.add(glass);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.06), materials.headlightGlow);
    hlL.position.set(-0.56, 0.68, 1.56);
    const hlR = hlL.clone();
    hlR.position.x = 0.56;
    group.add(hlL, hlR);

    shadowDisc.scale.set(1.05, 1.65, 1);
    return group;
  }

  if (kind === 'MOTORCYCLE') {
    const tankHex = ['#DC2626', '#1D4ED8', '#18181B', '#059669'][variant % 4];
    addWheel(0, 0.3, 0.64, 0.3, 0.1);
    addWheel(0, 0.3, -0.64, 0.3, 0.11);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 1.08), materials.darkSteel);
    frame.position.set(0, 0.56, 0);
    frame.castShadow = true;
    const tank = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.24, 0.48),
      materials.getTintedStandard(tankHex, 0.3, 0.3)
    );
    tank.position.set(0, 0.82, 0.18);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), materials.headlightGlow);
    lamp.position.set(0, 0.92, 0.58);
    const handlebars = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.54, 8), materials.chromeMetal);
    handlebars.rotation.z = Math.PI * 0.5;
    handlebars.position.set(0, 1.0, 0.44);

    // Rider with helmet
    const riderTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.16, 0.52, 10),
      materials.getTintedStandard('#334155', 0.8, 0.05)
    );
    riderTorso.position.set(0, 1.15, -0.08);
    riderTorso.rotation.x = 0.24;
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 12, 10),
      materials.getTintedStandard('#F8FAFC', 0.25, 0.15)
    );
    helmet.position.set(0, 1.5, 0.04);
    group.add(frame, tank, lamp, handlebars, riderTorso, helmet);

    shadowDisc.scale.set(0.6, 1.1, 1);
    return group;
  }

  if (kind === 'VAN_CART') {
    addWheel(-0.56, 0.32, -0.62, 0.32, 0.07);
    addWheel(0.56, 0.32, -0.62, 0.32, 0.07);
    addWheel(0, 0.3, 0.78, 0.3, 0.06);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 1.18), materials.woodTimber);
    deck.position.set(0, 0.44, -0.52);
    deck.castShadow = true;
    const crate1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.36, 0.48),
      materials.getTintedStandard('#B45309', 0.85, 0.02)
    );
    crate1.position.set(-0.24, 0.68, -0.58);
    const sackLoad = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      materials.getTintedStandard('#FFFFFF', 0.9, 0.02, textures.juteAlbedo)
    );
    sackLoad.scale.set(1.1, 0.75, 1.2);
    sackLoad.position.set(0.22, 0.68, -0.45);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), materials.darkSteel);
    stem.position.set(0, 0.68, 0.68);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8), materials.chromeMetal);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 1.05, 0.62);
    const rider = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.15, 0.48, 10),
      materials.getTintedStandard('#0D9488', 0.82, 0.02)
    );
    rider.position.set(0, 1.05, 0.25);
    const rHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      materials.getTintedStandard('#B7794A', 0.65, 0.02)
    );
    rHead.position.set(0, 1.38, 0.3);
    group.add(deck, crate1, sackLoad, stem, bar, rider, rHead);
    shadowDisc.scale.set(1.0, 1.35, 1);
    return group;
  }

  if (kind === 'BICYCLE' || kind === 'PARKED_BICYCLE_PROP') {
    const bikeHex = ['#0F766E', '#B91C1C', '#1D4ED8', '#18181B'][variant % 4];
    const bikeMat = materials.getTintedStandard(bikeHex, 0.35, 0.55);
    addWheel(0, 0.3, 0.54, 0.3, 0.045);
    addWheel(0, 0.3, -0.54, 0.3, 0.045);

    const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.82, 8), bikeMat);
    bar1.rotation.x = Math.PI * 0.5;
    bar1.position.set(0, 0.66, 0);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), bikeMat);
    fork.position.set(0, 0.62, 0.48);
    fork.rotation.x = 0.2;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8), materials.chromeMetal);
    handle.rotation.z = Math.PI * 0.5;
    handle.position.set(0, 0.96, 0.42);
    group.add(bar1, fork, handle);

    if (kind === 'BICYCLE') {
      const shirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 0.44, 10),
        materials.getTintedStandard('#E2B43B', 0.82, 0.02)
      );
      shirt.position.set(0, 1.02, -0.05);
      shirt.rotation.x = 0.25;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        materials.getTintedStandard('#B7794A', 0.65, 0.02)
      );
      head.position.set(0, 1.32, 0.04);
      group.add(shirt, head);
    }
    shadowDisc.scale.set(0.45, 0.95, 1);
    return group;
  }

  if (kind === 'POTHOLE') {
    shadowDisc.visible = false;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.68, 14),
      materials.getTintedStandard('#4B5563', 0.92, 0.02)
    );
    rim.rotation.x = -Math.PI * 0.5;
    rim.position.y = 0.016;
    const pit = new THREE.Mesh(
      new THREE.CircleGeometry(0.43, 14),
      materials.getTintedStandard('#1F242B', 0.55, 0.06)
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.y = 0.022;
    const mudWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 12),
      materials.getTintedStandard('#4B3F33', 0.14, 0.12)
    );
    mudWater.rotation.x = -Math.PI * 0.5;
    mudWater.position.y = 0.026;
    group.add(rim, pit, mudWater);
    return group;
  }

  if (kind === 'RAIN_PUDDLE') {
    shadowDisc.visible = false;
    const puddle = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 16),
      materials.getTintedStandard('#4E6E78', 0.08, 0.18)
    );
    puddle.scale.set(1.15, 0.85, 1);
    puddle.rotation.x = -Math.PI * 0.5;
    puddle.position.y = 0.024;
    group.add(puddle);
    return group;
  }

  if (kind === 'MANHOLE') {
    shadowDisc.visible = false;
    const brickCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.6, 0.24, 16, 1, true),
      materials.brickWall
    );
    brickCollar.position.y = 0.12;
    brickCollar.castShadow = true;
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.075, 8, 18),
      materials.curbRed
    );
    rimRing.rotation.x = Math.PI * 0.5;
    rimRing.position.y = 0.24;
    const shaft = new THREE.Mesh(
      new THREE.CircleGeometry(0.51, 16),
      materials.getTintedStandard('#0B0C0E', 0.96, 0)
    );
    shaft.rotation.x = -Math.PI * 0.5;
    shaft.position.y = 0.04;
    // Warning bamboo stick planted by locals around open Dhaka manhole
    const warnStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.92, 6),
      materials.bambooRaw
    );
    warnStick.position.set(0.45, 0.46, 0.2);
    warnStick.rotation.z = -0.15;
    const redRag = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.03),
      materials.getTintedStandard('#DC2626', 0.85, 0)
    );
    redRag.position.set(0.56, 0.86, 0.2);
    group.add(brickCollar, rimRing, shaft, warnStick, redRag);
    return group;
  }

  // WOOD_LOG: stacked rural bamboo & timber logs
  const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.52, 10), materials.darkBark);
  log1.rotation.z = Math.PI * 0.5;
  log1.position.set(0, 0.19, 0.16);
  log1.castShadow = true;
  const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.44, 10), materials.woodTimber);
  log2.rotation.z = Math.PI * 0.5;
  log2.position.set(0.05, 0.18, -0.16);
  log2.castShadow = true;
  const topLog = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.38, 10), materials.bambooRaw);
  topLog.rotation.z = Math.PI * 0.5;
  topLog.position.set(-0.04, 0.44, 0);
  topLog.castShadow = true;
  group.add(log1, log2, topLog);
  shadowDisc.scale.set(1.15, 0.72, 1);
  return group;
}
