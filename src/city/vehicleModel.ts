import * as THREE from 'three';
import { createGloveLeatherTexture, createRivetedSteelTextures } from '../shared/textures';

export type HoverCarVariant = 'player' | 'enemy' | 'team';

export interface HoverCarRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  cockpitGroup: THREE.Group;
  wheelPivot: THREE.Group;
  leftHandPivot: THREE.Group;
  rightHandPivot: THREE.Group;
  gearHandlePivot: THREE.Group;
  gearLampMat: THREE.MeshStandardMaterial;
  leftGunMuzzle: THREE.Object3D;
  rightGunMuzzle: THREE.Object3D;
  leftGunFlash: THREE.Mesh;
  rightGunFlash: THREE.Mesh;
  steamParticles: THREE.Group;
  breathFogMat: THREE.MeshBasicMaterial;
  needles: THREE.Mesh[];
  ledScreenCtx: CanvasRenderingContext2D;
  ledScreenTex: THREE.CanvasTexture;
  crewMounts: THREE.Object3D[];
  setCockpitVisible: (vis: boolean) => void;
  updateVisuals: (params: {
    dt: number;
    elapsed: number;
    steer: number;
    speedMps: number;
    altM: number;
    pitchG: number;
    rollG: number;
    leftFire01: number;
    rightFire01: number;
    gearShiftReady: boolean;
    gearPullAnim01: number;
    steam01: number;
    breathFog01: number;
  }) => void;
  dispose: () => void;
}

function makeDecalTexture(text: string, subText: string, bg: string, fg: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 160;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px Courier New, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 78);
  ctx.font = 'bold 26px Courier New, monospace';
  ctx.fillText(subText, 256, 124);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGaugeTexture(titleRu: string, maxVal: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 160;
  cv.height = 160;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#ddd2b5';
  ctx.beginPath();
  ctx.arc(80, 80, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222428';
  ctx.lineWidth = 6;
  ctx.stroke();

  for (let i = 0; i <= 10; i++) {
    const ang = (Math.PI * 0.75) + (i / 10) * (Math.PI * 1.5);
    const x1 = 80 + Math.cos(ang) * 56;
    const y1 = 80 + Math.sin(ang) * 56;
    const x2 = 80 + Math.cos(ang) * 66;
    const y2 = 80 + Math.sin(ang) * 66;
    ctx.strokeStyle = i >= 8 ? '#b32018' : '#181a1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = '#181a1c';
  ctx.font = 'bold 16px Courier New, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(titleRu, 80, 118);
  ctx.font = 'bold 13px Courier New, monospace';
  ctx.fillText(String(maxVal), 116, 108);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the Soviet Hover Sedan ПАРИТЕЛЬ-9 matching:
 * - vehicles/01-soviet-sedan-body.webp (boxy riveted Soviet steel sedan, blue antigrav wash, ВОСТОК / ПАРИТЕЛЬ-9 stencils)
 * - vehicles/02-cockpit-soviet-steel.webp (continuous top band of analog gauges, Cyrillic red LED readouts, switches/buttons, brass pipes, gloved hands on wheel)
 * - Stretched Team Vehicle variant with crew positions
 * - Enemy variant (same model, black + red emissive trim)
 */
export function buildHoverCar(variant: HoverCarVariant): HoverCarRig {
  const root = new THREE.Group();
  root.name = `SovietHoverCar_${variant}`;
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const isEnemy = variant === 'enemy';
  const isTeam = variant === 'team';
  const lengthScale = isTeam ? 1.38 : 1.0;

  const steelTex = createRivetedSteelTextures(4);
  const gloveTex = createGloveLeatherTexture(4);
  const disposables: Array<{ dispose: () => void }> = [steelTex, gloveTex];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const hullMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? 0x111216 : isTeam ? 0x3b4838 : 0x454c54,
    map: steelTex.map,
    roughnessMap: steelTex.roughnessMap,
    bumpMap: steelTex.bumpMap,
    bumpScale: 0.025,
    metalness: 0.78,
    roughness: 0.38,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x171a1e,
    metalness: 0.65,
    roughness: 0.52,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x8f6e3a,
    metalness: 0.85,
    roughness: 0.32,
  });
  const glowHex = isEnemy ? 0xff1c16 : 0x22b8ff;
  const thrusterGlowMat = new THREE.MeshBasicMaterial({ color: glowHex });
  const headlightMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff2820 : 0xffeed0 });
  const glassExtMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1824,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x23252a,
    map: gloveTex,
    roughness: 0.62,
    metalness: 0.12,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x242822, roughness: 0.86 });

  const sideDecalTex = makeDecalTexture(
    isTeam ? 'КОМАНДА-9' : 'ПАРИТЕЛЬ-9',
    isEnemy ? 'ОПАСНО · ВРАГ' : 'СССР · ПРОЕКТ №204',
    isEnemy ? '#121318' : isTeam ? '#323e2e' : '#3a4148',
    isEnemy ? '#ff3a2e' : '#dcd6c8',
  );
  const hoodDecalTex = makeDecalTexture('ВОСТОК', 'АНТИГРАВ', isEnemy ? '#121318' : '#3a4148', isEnemy ? '#ff2a20' : '#e6dfd0');
  const sideDecalMat = new THREE.MeshStandardMaterial({ map: sideDecalTex, roughness: 0.5, metalness: 0.4 });
  const hoodDecalMat = new THREE.MeshStandardMaterial({ map: hoodDecalTex, roughness: 0.5, metalness: 0.4 });

  disposables.push(
    hullMat,
    darkTrimMat,
    brassMat,
    thrusterGlowMat,
    headlightMat,
    glassExtMat,
    gloveMat,
    sleeveMat,
    sideDecalTex,
    hoodDecalTex,
    sideDecalMat,
    hoodDecalMat,
  );

  // =========================================================================
  // 1. EXTERIOR SOVIET HOVER SEDAN HULL (matches 01-soviet-sedan-body.webp)
  // =========================================================================
  const lowerHull = new THREE.Mesh(
    geo(new THREE.BoxGeometry(2.12, 0.72, 4.7 * lengthScale)),
    hullMat,
  );
  lowerHull.position.set(0, 0.72, 0);
  bodyTilt.add(lowerHull);

  // Sloped angular front hood + bumper
  const hood = new THREE.Mesh(geo(new THREE.BoxGeometry(2.04, 0.24, 1.35)), hoodDecalMat);
  hood.position.set(0, 1.04, -1.62 * lengthScale);
  hood.rotation.x = 0.08;
  bodyTilt.add(hood);

  // Side Cyrillic stencil panels
  for (const sx of [-1, 1]) {
    const panel = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.75, 0.56)), sideDecalMat);
    panel.position.set(sx * 1.07, 0.74, 0.1);
    panel.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyTilt.add(panel);

    if (isEnemy) {
      // Enemy red glowing trim stripe (matches city-mobwar-incar-chase.png!)
      const strip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.05, 0.06, 4.3)), thrusterGlowMat);
      strip.position.set(sx * 1.08, 0.62, 0);
      bodyTilt.add(strip);
    }
  }

  // Upper cabin roof & thin pillars (panoramic windshield frame)
  const roof = new THREE.Mesh(
    geo(new THREE.BoxGeometry(1.86, 0.12, 2.2 * lengthScale)),
    hullMat,
  );
  roof.position.set(0, 1.72, 0.25 * lengthScale);
  bodyTilt.add(roof);

  // 4 slender A/B/C pillars
  const pillarPositions: Array<[number, number, number]> = [
    [-0.9, -0.85 * lengthScale, 0.34],
    [0.9, -0.85 * lengthScale, 0.34],
    [-0.9, 1.3 * lengthScale, -0.25],
    [0.9, 1.3 * lengthScale, -0.25],
  ];
  for (const [px, pz, tilt] of pillarPositions) {
    const p = new THREE.Mesh(geo(new THREE.BoxGeometry(0.075, 0.68, 0.085)), darkTrimMat);
    p.position.set(px, 1.4, pz);
    p.rotation.x = tilt;
    bodyTilt.add(p);
  }

  // Twin rectangular headlights + rear taillights
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(geo(new THREE.BoxGeometry(0.38, 0.16, 0.08)), headlightMat);
    hl.position.set(sx * 0.68, 0.84, -2.35 * lengthScale);
    bodyTilt.add(hl);
    const tl = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.42, 0.14, 0.08)),
      new THREE.MeshBasicMaterial({ color: 0xff2218 }),
    );
    tl.position.set(sx * 0.68, 0.88, 2.35 * lengthScale);
    bodyTilt.add(tl);
  }

  // Underside anti-gravity emitter dome + glowing wash disc!
  const emitter = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.55, 0.32, 0.22, 16)), thrusterGlowMat);
  emitter.position.set(0, 0.32, 0);
  bodyTilt.add(emitter);

  const washDisc = new THREE.Mesh(
    geo(new THREE.CircleGeometry(1.45, 20)),
    new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  washDisc.rotation.x = -Math.PI / 2;
  washDisc.position.set(0, 0.06, 0);
  root.add(washDisc);

  // Left & Right side-mounted guns
  const makeSideGun = (side: -1 | 1) => {
    const gunGrp = new THREE.Group();
    gunGrp.position.set(side * 1.18, 0.84, -0.55);
    bodyTilt.add(gunGrp);
    const housing = new THREE.Mesh(geo(new THREE.BoxGeometry(0.18, 0.18, 0.72)), darkTrimMat);
    gunGrp.add(housing);
    const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.036, 0.04, 0.65, 10)), brassMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, -0.45);
    gunGrp.add(barrel);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, -0.8);
    gunGrp.add(muzzle);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const flash = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.16, 0)), flashMat);
    flash.position.set(0, 0, -0.84);
    flash.visible = false;
    gunGrp.add(flash);
    disposables.push(flashMat);
    return { muzzle, flash };
  };
  const lg = makeSideGun(-1);
  const rg = makeSideGun(1);

  // Crew mounts for Team Vehicle (3 riders: front passenger + 2 rear firing ports)
  const crewMounts: THREE.Object3D[] = [];
  const mountOffsets: Array<[number, number, number]> = [
    [0.52, 0.65, -0.15],
    [-0.55, 0.65, 0.85 * lengthScale],
    [0.55, 0.65, 0.85 * lengthScale],
  ];
  for (const [mx, my, mz] of mountOffsets) {
    const m = new THREE.Object3D();
    m.position.set(mx, my, mz);
    bodyTilt.add(m);
    crewMounts.push(m);
  }

  // Steam vent puffs outside windshield/sides
  const steamParticles = new THREE.Group();
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xd8e0e8,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  disposables.push(steamMat);
  for (let i = 0; i < 8; i++) {
    const puff = new THREE.Mesh(geo(new THREE.SphereGeometry(0.16, 8, 6)), steamMat);
    puff.position.set((i % 2 === 0 ? -1 : 1) * 0.92, 1.05, -1.35);
    steamParticles.add(puff);
  }
  steamParticles.visible = false;
  bodyTilt.add(steamParticles);

  // =========================================================================
  // 2. FIRST-PERSON SOVIET STEEL COCKPIT (matches 02-cockpit-soviet-steel.webp)
  // =========================================================================
  const cockpitGroup = new THREE.Group();
  cockpitGroup.position.set(-0.38, 1.15, -0.15); // Driver seat left-hand drive
  bodyTilt.add(cockpitGroup);

  // Solid steel floor with pulsing antigravity seam
  const floorPlate = new THREE.Mesh(geo(new THREE.BoxGeometry(1.7, 0.08, 1.5)), hullMat);
  floorPlate.position.set(0.38, -0.62, -0.25);
  cockpitGroup.add(floorPlate);
  const floorSeam = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.09, 1.4)), thrusterGlowMat);
  floorSeam.position.set(0.38, -0.615, -0.25);
  cockpitGroup.add(floorSeam);

  // Wraparound riveted steel dashboard
  const mainDash = new THREE.Mesh(geo(new THREE.BoxGeometry(1.75, 0.56, 0.36)), hullMat);
  mainDash.position.set(0.38, -0.16, -0.58);
  cockpitGroup.add(mainDash);

  // Side consoles & lower footwell panels (no empty surfaces!)
  for (const sx of [-1, 1]) {
    const sideConsole = new THREE.Mesh(geo(new THREE.BoxGeometry(0.24, 0.44, 0.95)), hullMat);
    sideConsole.position.set(0.38 + sx * 0.76, -0.24, -0.25);
    cockpitGroup.add(sideConsole);
  }

  // Brass exposed pipes & fittings (cleanly below red LED panel!)
  const pipe = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.015, 0.015, 1.65, 10)), brassMat);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0.38, -0.118, -0.39);
  cockpitGroup.add(pipe);

  // CONTINUOUS TOP BAND OF ANALOG GAUGES (shoulder-to-shoulder at top of dash!)
  const needles: THREE.Mesh[] = [];
  const gaugeTitles = ['ДАВЛЕНИЕ', 'ТОПЛИВО', 'ВЫСОТА', 'СКОРОСТЬ'];
  const gaugeMax = [12, 100, 160, 220];
  for (let i = 0; i < 4; i++) {
    const gx = -0.16 + i * 0.24;
    const gy = 0.06;
    const gz = -0.395;
    const bezel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.095, 0.098, 0.03, 18)), darkTrimMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(gx, gy, gz);
    cockpitGroup.add(bezel);

    const gTex = makeGaugeTexture(gaugeTitles[i], gaugeMax[i]);
    const gMat = new THREE.MeshStandardMaterial({
      map: gTex,
      emissive: 0xffe2a8,
      emissiveMap: gTex,
      emissiveIntensity: 0.72,
      roughness: 0.3,
    });
    disposables.push(gTex, gMat);
    const face = new THREE.Mesh(geo(new THREE.CircleGeometry(0.084, 18)), gMat);
    face.position.set(gx, gy, gz + 0.018);
    cockpitGroup.add(face);

    const needle = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.008, 0.064, 0.004)),
      new THREE.MeshBasicMaterial({ color: 0x181a1c }),
    );
    needle.position.set(gx, gy + 0.016, gz + 0.022);
    cockpitGroup.add(needle);
    needles.push(needle);
  }

  // Red Cyrillic LED Readout Screen directly under top gauge band
  const ledCv = document.createElement('canvas');
  ledCv.width = 512;
  ledCv.height = 128;
  const ledScreenCtx = ledCv.getContext('2d')!;
  const ledScreenTex = new THREE.CanvasTexture(ledCv);
  ledScreenTex.colorSpace = THREE.SRGBColorSpace;
  const ledMat = new THREE.MeshBasicMaterial({ map: ledScreenTex });
  disposables.push(ledScreenTex, ledMat);

  const ledPanel = new THREE.Mesh(geo(new THREE.PlaneGeometry(0.46, 0.11)), ledMat);
  ledPanel.position.set(0.18, -0.055, -0.39);
  cockpitGroup.add(ledPanel);

  // Glowing red/amber switch & button rows across lower & side dash
  const btnColors = [0xff241a, 0xff9d2e, 0xff241a, 0x26ff66, 0xff9d2e];
  for (let i = 0; i < 10; i++) {
    const col = btnColors[i % btnColors.length];
    const bm = new THREE.MeshBasicMaterial({ color: col });
    disposables.push(bm);
    const btn = new THREE.Mesh(geo(new THREE.SphereGeometry(0.014, 8, 8)), bm);
    btn.position.set(-0.26 + (i % 5) * 0.075, -0.15 - Math.floor(i / 5) * 0.055, -0.39);
    cockpitGroup.add(btn);
  }

  // Pull Gear Handle with ready lamp
  const gearHandlePivot = new THREE.Group();
  gearHandlePivot.position.set(0.54, -0.22, -0.34);
  cockpitGroup.add(gearHandlePivot);
  const stalk = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.01, 0.012, 0.18, 8)), brassMat);
  stalk.position.set(0, 0.08, 0);
  gearHandlePivot.add(stalk);
  const gearLampMat = new THREE.MeshStandardMaterial({
    color: 0xffaa33,
    emissive: 0xff6600,
    emissiveIntensity: 0.4,
  });
  disposables.push(gearLampMat);
  const knob = new THREE.Mesh(geo(new THREE.SphereGeometry(0.026, 10, 8)), gearLampMat);
  knob.position.set(0, 0.17, 0);
  gearHandlePivot.add(knob);

  // 3-Spoke Riveted Soviet Steel Steering Wheel + Red Center Horn Lamp (below LED band!)
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, -0.25, -0.24);
  wheelPivot.rotation.x = -0.38;
  cockpitGroup.add(wheelPivot);

  const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.165, 0.021, 10, 24)), darkTrimMat);
  wheelPivot.add(rim);
  const hub = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.055, 0.055, 0.036, 14)), hullMat);
  hub.rotation.x = Math.PI / 2;
  wheelPivot.add(hub);
  const hornLamp = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.022, 10, 8)),
    new THREE.MeshBasicMaterial({ color: 0xff2b1e }),
  );
  hornLamp.position.z = 0.02;
  wheelPivot.add(hornLamp);

  for (const ang of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
    const spoke = new THREE.Mesh(geo(new THREE.BoxGeometry(0.028, 0.13, 0.015)), hullMat);
    spoke.position.set(Math.cos(ang) * 0.08, Math.sin(ang) * 0.08, 0);
    spoke.rotation.z = ang - Math.PI / 2;
    wheelPivot.add(spoke);
  }

  // Gloved Hands Engine Hands gripping wheel at 9 and 3!
  const buildGlovedWheelHand = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.165, 0.01, 0.025);
    wheelPivot.add(pivot);
    const palm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.055, 0.068, 0.042)), gloveMat);
    pivot.add(palm);
    const sleeve = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.038, 0.044, 0.28, 10)), sleeveMat);
    sleeve.rotation.set(0.85, 0, side * -0.28);
    sleeve.position.set(side * 0.06, -0.1, 0.14);
    pivot.add(sleeve);
    return pivot;
  };
  const leftHandPivot = buildGlovedWheelHand(-1);
  const rightHandPivot = buildGlovedWheelHand(1);

  // Windshield glass (feathered presence + subtle breath fog at idle, never an opaque rectangle)
  const breathFogMat = new THREE.MeshBasicMaterial({
    color: 0xaac4dc,
    transparent: true,
    opacity: 0.035,
    depthWrite: false,
  });
  disposables.push(breathFogMat);
  const windshield = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.76, 0.68)), breathFogMat);
  windshield.position.set(0.38, 0.36, -0.56);
  windshield.rotation.x = 0.32;
  cockpitGroup.add(windshield);

  const cabinLight = new THREE.PointLight(0xff5a36, 2.8, 3.2, 1.4);
  cabinLight.position.set(0.1, 0.28, -0.1);
  cockpitGroup.add(cabinLight);

  const dashBounceLight = new THREE.PointLight(0xffb86a, 2.2, 2.6, 1.4);
  dashBounceLight.position.set(0.0, -0.05, -0.12);
  cockpitGroup.add(dashBounceLight);

  return {
    root,
    bodyTilt,
    cockpitGroup,
    wheelPivot,
    leftHandPivot,
    rightHandPivot,
    gearHandlePivot,
    gearLampMat,
    leftGunMuzzle: lg.muzzle,
    rightGunMuzzle: rg.muzzle,
    leftGunFlash: lg.flash,
    rightGunFlash: rg.flash,
    steamParticles,
    breathFogMat,
    needles,
    ledScreenCtx,
    ledScreenTex,
    crewMounts,
    setCockpitVisible(vis: boolean) {
      cockpitGroup.visible = vis;
      lowerHull.visible = !vis;
      roof.visible = !vis;
      hood.visible = true;
    },
    updateVisuals(p) {
      bodyTilt.rotation.set(p.pitchG, 0, p.rollG);
      wheelPivot.rotation.z = -p.steer * 0.72;

      // Gloved right hand darts to pull gear handle when active
      if (p.gearPullAnim01 > 0.01) {
        const pull = Math.sin(p.gearPullAnim01 * Math.PI);
        gearHandlePivot.rotation.x = pull * 0.48;
        rightHandPivot.position.set(
          THREE.MathUtils.lerp(0.165, 0.52, pull),
          THREE.MathUtils.lerp(0.01, -0.05, pull),
          THREE.MathUtils.lerp(0.025, -0.06, pull),
        );
      } else {
        gearHandlePivot.rotation.x = 0;
        rightHandPivot.position.set(0.165, 0.01, 0.025);
      }
      gearLampMat.emissiveIntensity = p.gearShiftReady
        ? 1.5 + Math.sin(p.elapsed * 12) * 1.2
        : 0.35;

      // Needles on top analog gauge band
      const speedNorm = THREE.MathUtils.clamp(p.speedMps / 42, 0, 1);
      const altNorm = THREE.MathUtils.clamp(p.altM / 80, 0, 1);
      needles[0].rotation.z = 1.8 - speedNorm * 1.6;
      needles[1].rotation.z = 0.6;
      needles[2].rotation.z = 2.0 - altNorm * 3.8;
      needles[3].rotation.z = 2.1 - speedNorm * 4.1;

      // Red Cyrillic LED screen update
      ledScreenCtx.fillStyle = '#180303';
      ledScreenCtx.fillRect(0, 0, 512, 128);
      ledScreenCtx.fillStyle = '#ff3b28';
      ledScreenCtx.font = 'bold 34px Courier New, monospace';
      ledScreenCtx.fillText(`РЕЖИМ: ПОЛЁТ   СКОР: ${Math.round(p.speedMps * 3.6)} КМ/Ч`, 16, 48);
      ledScreenCtx.fillText(`ВЫСОТА: ${p.altM.toFixed(1)}М  СТАБ: ВКЛ`, 16, 100);
      ledScreenTex.needsUpdate = true;

      // Side gun flashes
      const lfMat = lg.flash.material as THREE.MeshBasicMaterial;
      lg.flash.visible = p.leftFire01 > 0.02;
      lfMat.opacity = p.leftFire01;

      const rfMat = rg.flash.material as THREE.MeshBasicMaterial;
      rg.flash.visible = p.rightFire01 > 0.02;
      rfMat.opacity = p.rightFire01;

      // Exterior steam breath
      steamParticles.visible = p.steam01 > 0.04;
      if (steamParticles.visible) {
        for (let i = 0; i < steamParticles.children.length; i++) {
          const ch = steamParticles.children[i];
          const phase = (p.elapsed * 2.2 + i * 0.25) % 1;
          ch.position.z = -1.3 + phase * 2.4;
          ch.position.y = 1.0 + phase * 0.45;
          ch.scale.setScalar(0.6 + phase * 1.4);
        }
      }

      // Breath fog clears as car warms up (presence, not obstruction)
      breathFogMat.opacity = 0.02 + p.breathFog01 * 0.035;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
