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
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(x, y, z);
    wheelPivot.userData = { isWheel: true };

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 16),
      materials.rubberTire
    );
    tire.rotation.z = Math.PI * 0.5;
    tire.castShadow = true;

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.02, 12),
      materials.chromeMetal
    );
    hub.rotation.z = Math.PI * 0.5;

    const spokeBar = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.032, radius * 1.15, radius * 0.16),
      materials.darkSteel
    );
    const spokeBar2 = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.032, radius * 0.16, radius * 1.15),
      materials.darkSteel
    );

    wheelPivot.add(tire, hub, spokeBar, spokeBar2);
    group.add(wheelPivot);
  };

  const addBrakeLightPair = (halfSpanX: number, y: number, zRear: number, w = 0.16, h = 0.09) => {
    for (const sx of [-1, 1] as const) {
      const bl = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 0.05),
        materials.brakeLightDim
      );
      bl.position.set(sx * halfSpanX, y, zRear);
      bl.userData = { isBrakeLight: true };
      group.add(bl);
    }
  };

  const addTurnSignalPair = (halfSpanX: number, y: number, zFront: number, zRear: number) => {
    for (const sx of [-1, 1] as const) {
      for (const zPos of [zFront, zRear]) {
        const sig = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.08, 0.06),
          materials.signalLampOff
        );
        sig.position.set(sx * halfSpanX, y, zPos);
        sig.userData = { turnSignal: sx };
        group.add(sig);
      }
    }
  };

  // NOTE: Oncoming traffic moves toward player (+Z), so front bumper faces +Z unless parked/static
  if (kind === 'RICKSHAW_TRAFFIC' || kind === 'RICKSHAW_PROP') {
    const hoodPalette = ['#D92638', '#0D9488', '#D97706', '#1D4ED8'][variant % 4];
    const canopyMat = materials.getTintedStandard(hoodPalette, 0.72, 0.04);
    const frameMat = materials.darkSteel;

    // 3 spoked wheels (2 rear, 1 front) + wheel spokes & front mudguard
    addWheel(-0.52, 0.34, -0.58, 0.34, 0.065);
    addWheel(0.52, 0.34, -0.58, 0.34, 0.065);
    addWheel(0, 0.32, 0.74, 0.32, 0.06);

    const mudguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.09, 10, 1, true, -0.8, 1.6),
      canopyMat
    );
    mudguard.rotation.z = Math.PI * 0.5;
    mudguard.position.set(0, 0.34, 0.74);
    group.add(mudguard);

    // Tubular chassis & front fork
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.38), frameMat);
    chassis.position.set(0, 0.44, -0.1);
    group.add(chassis);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.84, 8), frameMat);
    fork.position.set(0, 0.73, 0.66);
    fork.rotation.x = 0.22;
    group.add(fork);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), materials.chromeMetal);
    handlebar.rotation.z = Math.PI * 0.5;
    handlebar.position.set(0, 1.12, 0.56);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), materials.nmvGoldLine);
    bell.position.set(0.18, 1.15, 0.56);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), materials.headlightGlow);
    lamp.position.set(0, 0.96, 0.7);
    group.add(handlebar, bell, lamp);

    // Passenger cabin + folk-art backrest & side panels
    const cabinBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.46, 0.78),
      materials.getTintedStandard('#FFFFFF', 0.65, 0.05, textures.rickshawArtAlbedo)
    );
    cabinBody.position.set(0, 0.71, -0.54);
    cabinBody.castShadow = true;
    group.add(cabinBody);

    const seatCushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.14, 0.52),
      materials.getTintedStandard('#B91C1C', 0.78, 0.02)
    );
    seatCushion.position.set(0, 0.8, -0.44);
    group.add(seatCushion);

    // Pleated folding hood canopy with golden fringe rib
    const hoodTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.53, 0.53, 0.98, 12, 1, false, 0, Math.PI),
      canopyMat
    );
    hoodTop.rotation.z = Math.PI * 0.5;
    hoodTop.rotation.y = Math.PI * 0.5;
    hoodTop.position.set(0, 1.24, -0.52);
    hoodTop.castShadow = true;
    group.add(hoodTop);

    const hoodTrim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.12), materials.nmvGoldLine);
    hoodTrim.position.set(0, 1.26, -0.05);
    group.add(hoodTrim);

    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.68, 0.08), canopyMat);
    hoodBack.position.set(0, 1.24, -0.92);
    hoodBack.castShadow = true;
    group.add(hoodBack);

    // Puller on saddle + seated passenger inside traffic rickshaw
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

      const passTorso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.42, 8),
        materials.getTintedStandard('#1D4ED8', 0.8, 0.02)
      );
      passTorso.position.set(0.14, 1.06, -0.46);
      const passHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        materials.getTintedStandard('#B7794A', 0.65, 0.02)
      );
      passHead.position.set(0.14, 1.35, -0.46);
      group.add(torso, head, gamcha, passTorso, passHead);
      addBrakeLightPair(0.36, 0.54, -0.95, 0.1, 0.07);
      addTurnSignalPair(0.46, 0.54, 0.42, -0.94);
    }

    shadowDisc.scale.set(1.05, 1.35, 1);
    return group;
  }

  if (kind === 'CNG_TRAFFIC') {
    // Authentic Bangladeshi green-steel & yellow-canvas CNG auto-rickshaw with side security grille
    const greenBody = materials.getTintedStandard('#15803D', 0.38, 0.22);
    const canvasTop = materials.getTintedStandard('#EAB308', 0.84, 0.02);
    addWheel(-0.52, 0.23, -0.68, 0.23, 0.13);
    addWheel(0.52, 0.23, -0.68, 0.23, 0.13);
    addWheel(0, 0.23, 0.84, 0.23, 0.13);

    // Tapered front cowling & wheel fender (signature Bajaj/Dhaka CNG snout)
    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.26, 0.22, 10, 1, false, -0.6, 1.8),
      greenBody
    );
    frontFender.rotation.z = Math.PI * 0.5;
    frontFender.position.set(0, 0.28, 0.86);
    group.add(frontFender);

    const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 1.72), greenBody);
    floorDeck.position.set(0, 0.34, -0.06);
    group.add(floorDeck);

    const frontSnout = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.68, 12), greenBody);
    frontSnout.position.set(0, 0.64, 0.78);
    frontSnout.scale.set(1.0, 1.0, 0.75);
    frontSnout.castShadow = true;
    group.add(frontSnout);

    const rearShell = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.78), greenBody);
    rearShell.position.set(0, 0.62, -0.58);
    rearShell.castShadow = true;
    group.add(rearShell);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.12), materials.chromeMetal);
    bumper.position.set(0, 0.36, 1.08);
    group.add(bumper);

    // Sloped windshield + frame
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.48, 0.05), materials.darkWindowGlass);
    windshield.position.set(0, 1.08, 0.62);
    windshield.rotation.x = -0.24;
    const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.54, 0.04), greenBody);
    wsFrame.position.set(0, 1.08, 0.6);
    wsFrame.rotation.x = -0.24;
    group.add(wsFrame, windshield);

    // Signature yellow/mustard curved soft-top canvas roof + rolled side flaps
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 1.48, 12, 1, false, 0, Math.PI),
      canvasTop
    );
    canopy.rotation.z = Math.PI * 0.5;
    canopy.rotation.y = Math.PI * 0.5;
    canopy.scale.set(1.0, 0.56, 1.0);
    canopy.position.set(0, 1.38, -0.18);
    canopy.castShadow = true;
    group.add(canopy);

    // Open-cage side security grilles (signature Dhaka CNG passenger cage!)
    for (const sx of [-0.53, 0.53]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 6), materials.darkSteel);
      post.position.set(sx, 0.88, 0.25);
      const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.72), materials.darkSteel);
      midBar.position.set(sx, 0.74, -0.05);
      const lowBar = midBar.clone();
      lowBar.position.y = 0.56;
      group.add(post, midBar, lowBar);
    }

    // Driver silhouette
    const driver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.15, 0.45, 8),
      materials.getTintedStandard('#334155', 0.8, 0.04)
    );
    driver.position.set(0, 0.9, 0.28);
    const dHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      materials.getTintedStandard('#A66E45', 0.65, 0.02)
    );
    dHead.position.set(0, 1.2, 0.28);
    group.add(driver, dHead);

    // Twin round headlamps
    const lampL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), materials.headlightGlow);
    lampL.rotation.x = Math.PI * 0.5;
    lampL.position.set(-0.24, 0.68, 1.06);
    const lampR = lampL.clone();
    lampR.position.x = 0.24;
    group.add(lampL, lampR);
    addBrakeLightPair(0.42, 0.52, -0.98, 0.14, 0.08);
    addTurnSignalPair(0.54, 0.62, 0.92, -0.96);

    shadowDisc.scale.set(0.95, 1.35, 1);
    return group;
  }

  if (kind === 'EASY_BIKE') {
    // Bangladeshi battery Easy-Bike (Tomtom / Mashuk): wide open-sided 3-wheeler with twin facing benches
    const bodyHex = ['#0284C7', '#0D9488', '#B91C1C', '#15803D'][variant % 4];
    const bodyMat = materials.getTintedStandard(bodyHex, 0.36, 0.25);
    const roofMat = materials.getTintedStandard('#F8FAFC', 0.72, 0.08);
    addWheel(-0.58, 0.25, -0.78, 0.25, 0.14);
    addWheel(0.58, 0.25, -0.78, 0.25, 0.14);
    addWheel(0, 0.25, 0.92, 0.25, 0.14);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 2.0), bodyMat);
    floor.position.set(0, 0.34, -0.02);
    group.add(floor);

    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.62, 0.48), bodyMat);
    frontApron.position.set(0, 0.68, 0.8);
    frontApron.rotation.x = -0.14;
    frontApron.castShadow = true;
    group.add(frontApron);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.56, 0.05), materials.darkWindowGlass);
    windshield.position.set(0, 1.22, 0.66);
    windshield.rotation.x = -0.18;
    group.add(windshield);

    // Facing passenger side benches + open tubular roof posts
    for (const bx of [-0.46, 0.46]) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.32, 1.15),
        materials.getTintedStandard('#991B1B', 0.75, 0.04)
      );
      bench.position.set(bx, 0.56, -0.35);
      const postRear = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), materials.darkSteel);
      postRear.position.set(bx * 1.18, 1.0, -0.92);
      const postMid = postRear.clone();
      postMid.position.z = 0.08;
      group.add(bench, postRear, postMid);
    }

    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 1.98), roofMat);
    canopyRoof.position.set(0, 1.56, -0.08);
    canopyRoof.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 0.08, 1.99),
      materials.getTintedStandard('#F59E0B', 0.5, 0.1)
    );
    stripe.position.set(0, 1.49, -0.08);
    group.add(canopyRoof, stripe);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), materials.headlightGlow);
    hlL.position.set(-0.32, 0.72, 1.05);
    const hlR = hlL.clone();
    hlR.position.x = 0.32;
    group.add(hlL, hlR);
    addBrakeLightPair(0.46, 0.44, -1.04, 0.15, 0.08);
    addTurnSignalPair(0.58, 0.68, 0.98, -1.02);

    shadowDisc.scale.set(1.08, 1.48, 1);
    return group;
  }

  if (kind === 'LEGUNA') {
    // Bangladeshi pickup-chassis Leguna passenger hauler with rear standing step & striped canopy cage
    const legunaHex = ['#1D4ED8', '#047857', '#0F766E', '#B45309'][variant % 4];
    const bodyMat = materials.getTintedStandard(legunaHex, 0.4, 0.22);
    const tarpMat = materials.getTintedStandard('#FDE047', 0.8, 0.04);

    addWheel(-0.74, 0.32, 0.98, 0.32, 0.18);
    addWheel(0.74, 0.32, 0.98, 0.32, 0.18);
    addWheel(-0.74, 0.32, -0.96, 0.32, 0.18);
    addWheel(0.74, 0.32, -0.96, 0.32, 0.18);

    // Pickup cab forward
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.18, 1.16), bodyMat);
    cab.position.set(0, 0.92, 0.92);
    cab.castShadow = true;
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.46, 0.06), materials.darkWindowGlass);
    cabGlass.position.set(0, 1.18, 1.5);
    cabGlass.rotation.x = -0.14;
    group.add(cab, cabGlass);

    // Rear passenger tub + high canopy cage + side window cutouts
    const rearTub = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 2.02), bodyMat);
    rearTub.position.set(0, 0.66, -0.66);
    rearTub.castShadow = true;
    const canopyCage = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.82, 2.0), tarpMat);
    canopyCage.position.set(0, 1.38, -0.66);
    canopyCage.castShadow = true;
    const sideWindowSlot = new THREE.Mesh(new THREE.BoxGeometry(1.63, 0.38, 1.55), materials.darkWindowGlass);
    sideWindowSlot.position.set(0, 1.32, -0.66);
    group.add(rearTub, canopyCage, sideWindowSlot);

    // Rear commuter standing step + twin chrome grab rails
    const rearStep = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.28), materials.chromeMetal);
    rearStep.position.set(0, 0.32, -1.78);
    for (const gx of [-0.52, 0.52]) {
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 6), materials.chromeMetal);
      grab.position.set(gx, 1.0, -1.72);
      group.add(grab);
    }
    group.add(rearStep);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), materials.headlightGlow);
    hlL.position.set(-0.52, 0.66, 1.52);
    const hlR = hlL.clone();
    hlR.position.x = 0.52;
    group.add(hlL, hlR);
    addBrakeLightPair(0.62, 0.52, -1.68, 0.18, 0.09);
    addTurnSignalPair(0.76, 0.68, 1.48, -1.66);

    shadowDisc.scale.set(1.12, 1.75, 1);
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

    // Rooftop luggage carrier + bundled travel sacks
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 3.2), materials.darkSteel);
    roofRack.position.set(0, 2.72, -0.2);
    const roofSack = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.34, 1.1),
      materials.getTintedStandard('#FFFFFF', 0.88, 0.02, textures.juteAlbedo)
    );
    roofSack.position.set(0, 2.94, -0.45);
    group.add(roofRack, roofSack);

    // Window mullions + passenger entry door
    const busDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.72), materials.darkSteel);
    busDoor.position.set(1.08, 1.25, 1.35);
    group.add(busDoor);

    // Bumper + glowing headlamps
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 0.16), materials.chromeMetal);
    bumper.position.set(0, 0.56, 2.18);
    group.add(bumper);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), materials.headlightGlow);
    hlL.position.set(-0.74, 0.82, 2.18);
    const hlR = hlL.clone();
    hlR.position.x = 0.74;
    group.add(hlL, hlR);
    addBrakeLightPair(0.78, 0.72, -2.19, 0.24, 0.12);
    addTurnSignalPair(1.04, 0.84, 2.16, -2.17);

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
    addBrakeLightPair(0.76, 0.84, -2.16, 0.22, 0.11);
    addTurnSignalPair(1.02, 0.76, 2.02, -2.14);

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
    addBrakeLightPair(0.58, 0.64, -1.56, 0.22, 0.1);
    addTurnSignalPair(0.79, 0.68, 1.54, -1.54);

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
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), materials.brakeLightDim);
    tailLamp.position.set(0, 0.72, -0.58);
    tailLamp.userData = { isBrakeLight: true };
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
    group.add(frame, tank, lamp, tailLamp, handlebars, riderTorso, helmet);
    addTurnSignalPair(0.24, 0.88, 0.48, -0.55);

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

  if (kind === 'SPEED_BREAKER') {
    shadowDisc.visible = false;
    // Raised Bangladeshi rumble speed hump across carriageway lane with yellow/black stripes + cat's-eye studs
    const hump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 2.08, 12, 1, false, 0, Math.PI),
      materials.speedBreakerMat
    );
    hump.rotation.z = Math.PI * 0.5;
    hump.scale.set(0.55, 1, 1.15);
    hump.position.set(0, 0.02, 0);
    hump.castShadow = true;
    hump.receiveShadow = true;
    group.add(hump);

    for (const sx of [-0.72, -0.24, 0.24, 0.72]) {
      const stud = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.04, 0.08),
        materials.warmLampGlow
      );
      stud.position.set(sx, 0.16, 0.28);
      group.add(stud);
    }
    return group;
  }

  if (kind === 'ROADWORK_BARRICADE') {
    const orangeMat = materials.getTintedStandard('#EA580C', 0.55, 0.08);
    const whiteMat = materials.curbWhite;
    // Twin striped A-frame steel/bamboo barrier legs + top & mid striped rails
    for (const lx of [-0.68, 0.68]) {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), materials.darkSteel);
      legF.position.set(lx, 0.44, 0.22);
      legF.rotation.x = -0.26;
      legF.castShadow = true;
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), materials.darkSteel);
      legB.position.set(lx, 0.44, -0.22);
      legB.rotation.x = 0.26;
      legB.castShadow = true;
      group.add(legF, legB);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 0.08), orangeMat);
    topRail.position.set(0, 0.78, 0.06);
    topRail.castShadow = true;
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.16, 0.08), whiteMat);
    midRail.position.set(0, 0.48, 0.12);
    midRail.castShadow = true;

    // Two reflective traffic cones + rubble mound + warning bamboo flag
    for (const cx of [-0.58, 0.58]) {
      const coneBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.28), materials.darkSteel);
      coneBase.position.set(cx, 0.025, 0.46);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.46, 10), orangeMat);
      cone.position.set(cx, 0.26, 0.46);
      cone.castShadow = true;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.1, 10), whiteMat);
      collar.position.set(cx, 0.28, 0.46);
      group.add(coneBase, cone, collar);
    }

    const rubble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      materials.brickWall
    );
    rubble.scale.set(1.6, 0.55, 0.95);
    rubble.position.set(0, 0.14, -0.26);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.25, 6), materials.bambooRaw);
    pole.position.set(0.76, 0.62, -0.1);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.03),
      materials.getTintedStandard('#DC2626', 0.8, 0)
    );
    flag.position.set(0.9, 1.16, -0.1);

    group.add(topRail, midRail, rubble, pole, flag);
    shadowDisc.scale.set(1.22, 0.85, 1);
    return group;
  }

  if (kind === 'VENDING_CART') {
    // 4-wheeled wooden thela pushcart with colorful shade umbrella & produce baskets
    addWheel(-0.58, 0.26, 0.56, 0.26, 0.07);
    addWheel(0.58, 0.26, 0.56, 0.26, 0.07);
    addWheel(-0.58, 0.26, -0.56, 0.26, 0.07);
    addWheel(0.58, 0.26, -0.56, 0.26, 0.07);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 1.48), materials.woodTimber);
    bed.position.set(0, 0.52, 0);
    bed.castShadow = true;
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.07), materials.woodTimber);
    rimF.position.set(0, 0.66, 0.72);
    const rimB = rimF.clone();
    rimB.position.z = -0.72;
    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.92, 8),
      materials.darkSteel
    );
    handleBar.rotation.z = Math.PI * 0.5;
    handleBar.position.set(0, 0.74, -0.92);

    const produceSpecs: Array<[number, number, string]> = [
      [-0.28, 0.28, '#F59E0B'], // mangoes
      [0.28, 0.26, '#65A30D'],  // guavas
      [-0.24, -0.28, '#16A34A'], // greens
      [0.26, -0.26, '#EA580C'],  // oranges/papaya
    ];
    for (const [bx, bz, col] of produceSpecs) {
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.17, 0.24, 10),
        materials.bambooFence
      );
      basket.position.set(bx, 0.7, bz);
      const fruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 6),
        materials.getTintedStandard(col, 0.78, 0.02)
      );
      fruit.scale.y = 0.65;
      fruit.position.set(bx, 0.84, bz);
      group.add(basket, fruit);
    }

    // Tall bamboo umbrella pole + striped conical canopy
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.75, 6), materials.bambooRaw);
    uPole.position.set(0, 1.38, 0);
    const umbrellaHex = variant % 2 === 0 ? '#D92638' : '#0D9488';
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 0.38, 8),
      materials.getTintedStandard(umbrellaHex, 0.72, 0.04)
    );
    canopy.position.set(0, 2.24, 0);
    canopy.castShadow = true;
    const canopyBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.96, 0.08, 8),
      materials.nmvGoldLine
    );
    canopyBand.position.set(0, 2.06, 0);

    group.add(bed, rimF, rimB, handleBar, uPole, canopy, canopyBand);
    shadowDisc.scale.set(1.12, 1.35, 1);
    return group;
  }

  if (kind === 'FALLEN_BRANCH') {
    const mainTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.17, 1.85, 8),
      materials.darkBark
    );
    mainTrunk.rotation.z = Math.PI * 0.48;
    mainTrunk.rotation.y = 0.24;
    mainTrunk.position.set(0, 0.2, 0);
    mainTrunk.castShadow = true;

    const forkBranch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.1, 1.15, 7),
      materials.woodTimber
    );
    forkBranch.rotation.z = Math.PI * 0.36;
    forkBranch.rotation.y = -0.52;
    forkBranch.position.set(0.28, 0.32, 0.24);
    forkBranch.castShadow = true;

    group.add(mainTrunk, forkBranch);
    const foliageOffsets: Array<[number, number, number, number, boolean]> = [
      [-0.55, 0.34, 0.1, 0.32, false],
      [0.45, 0.42, 0.34, 0.34, true],
      [0.12, 0.38, -0.26, 0.3, false],
      [0.68, 0.3, -0.05, 0.26, true],
    ];
    for (const [fx, fy, fz, rad, alt] of foliageOffsets) {
      const tuft = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad, 0),
        alt ? materials.foliageEmerald : materials.foliageForest
      );
      tuft.scale.set(1.2, 0.72, 1.1);
      tuft.position.set(fx, fy, fz);
      tuft.castShadow = true;
      group.add(tuft);
    }
    shadowDisc.scale.set(1.3, 0.78, 1);
    return group;
  }

  if (kind === 'OVERHEAD_BARRIER') {
    // Low-clearance overhead hazard bar: open [0..2.68m] underneath so ground hops pass cleanly,
    // high jumpers collide with the beam at y = 2.75..3.35m unless fast-falling or dodging.
    const yellowMat = materials.getTintedStandard('#F59E0B', 0.42, 0.18);
    const redMat = materials.getTintedStandard('#DC2626', 0.5, 0.08);
    for (const px of [-1.08, 1.08]) {
      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), materials.concretePole);
      baseFoot.position.set(px, 0.06, 0);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.45, 0.11), materials.darkSteel);
      post.position.set(px, 1.74, 0);
      post.castShadow = true;
      const postStripe = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.55, 0.125), yellowMat);
      postStripe.position.set(px, 1.35, 0);
      group.add(baseFoot, post, postStripe);
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.34, 0.16), yellowMat);
    crossBeam.position.set(0, 2.94, 0);
    crossBeam.castShadow = true;
    group.add(crossBeam);

    // Hazard chevron blocks & warning signboard on front (+Z facing player)
    for (const sx of [-0.78, -0.26, 0.26, 0.78]) {
      const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.18), materials.darkSteel);
      chevron.position.set(sx, 2.94, 0);
      group.add(chevron);
    }
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.08), redMat);
    signBoard.position.set(0, 3.28, 0.06);
    const beaconL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), materials.signalAmberOn);
    beaconL.position.set(-1.08, 3.52, 0);
    const beaconR = beaconL.clone();
    beaconR.position.x = 1.08;
    group.add(signBoard, beaconL, beaconR);

    shadowDisc.scale.set(1.28, 0.55, 1);
    return group;
  }

  if (kind === 'CONSTRUCTION_GANTRY') {
    // Authentic Bangladeshi bamboo scaffolding gantry with hanging red cloth warning strips
    const redCloth = materials.getTintedStandard('#DC2626', 0.85, 0.0);
    const tinMat = materials.tinRoof;
    for (const px of [-1.1, 1.1]) {
      const poleF = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.55, 8), materials.bambooRaw);
      poleF.position.set(px, 1.75, 0.28);
      poleF.rotation.x = -0.14;
      poleF.castShadow = true;
      const poleB = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.55, 8), materials.bambooRaw);
      poleB.position.set(px, 1.75, -0.28);
      poleB.rotation.x = 0.14;
      poleB.castShadow = true;
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.68, 6), materials.bambooRaw);
      brace.rotation.x = Math.PI * 0.5;
      brace.position.set(px, 2.55, 0);
      group.add(poleF, poleB, brace);
    }

    const topBamboo = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 2.55, 8), materials.bambooRaw);
    topBamboo.rotation.z = Math.PI * 0.5;
    topBamboo.position.set(0, 3.28, 0);
    topBamboo.castShadow = true;

    const lowBamboo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.48, 8), materials.bambooRaw);
    lowBamboo.rotation.z = Math.PI * 0.5;
    lowBamboo.position.set(0, 2.86, 0);
    lowBamboo.castShadow = true;

    const tinShield = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.22), tinMat);
    tinShield.position.set(0, 3.07, 0);
    tinShield.castShadow = true;
    group.add(topBamboo, lowBamboo, tinShield);

    for (const rx of [-0.72, -0.24, 0.24, 0.72]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.03), redCloth);
      strip.position.set(rx, 2.72, 0.12);
      group.add(strip);
    }

    shadowDisc.scale.set(1.3, 0.65, 1);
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
