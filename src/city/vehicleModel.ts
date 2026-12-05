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
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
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

function makeGaugeTexture(titleRu: string, maxVal: number, darkFace: boolean): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 160;
  cv.height = 160;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = darkFace ? '#14171c' : '#dfd4b6';
  ctx.beginPath();
  ctx.arc(80, 80, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a2c30';
  ctx.lineWidth = 6;
  ctx.stroke();

  for (let i = 0; i <= 12; i++) {
    const ang = Math.PI * 0.75 + (i / 12) * (Math.PI * 1.5);
    const x1 = 80 + Math.cos(ang) * 54;
    const y1 = 80 + Math.sin(ang) * 54;
    const x2 = 80 + Math.cos(ang) * 66;
    const y2 = 80 + Math.sin(ang) * 66;
    ctx.strokeStyle = i >= 9 ? '#e03528' : darkFace ? '#c8d6e0' : '#181a1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = darkFace ? '#d8e2ea' : '#181a1c';
  ctx.font = 'bold 15px Courier New, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(titleRu, 80, 118);
  ctx.font = 'bold 12px Courier New, monospace';
  ctx.fillText(String(maxVal), 114, 108);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeConsoleFaceTexture(
  labels: string[],
  screenTitle: string | null,
  screenColor: string,
): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#20242a';
  ctx.fillRect(0, 0, 512, 512);

  // Riveted plate grid
  ctx.strokeStyle = '#111317';
  ctx.lineWidth = 4;
  for (let y = 0; y < 512; y += 128) {
    ctx.strokeRect(4, y + 4, 504, 120);
    for (let x = 20; x < 500; x += 48) {
      ctx.fillStyle = '#5c646e';
      ctx.beginPath();
      ctx.arc(x, y + 14, 3.5, 0, Math.PI * 2);
      ctx.arc(x, y + 114, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cyrillic switch plaques
  ctx.font = 'bold 18px Courier New, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < labels.length; i++) {
    const px = 86 + (i % 3) * 168;
    const py = 290 + Math.floor(i / 3) * 90;
    ctx.fillStyle = '#0e1013';
    ctx.fillRect(px - 62, py - 18, 124, 28);
    ctx.strokeStyle = '#6a7078';
    ctx.lineWidth = 2;
    ctx.strokeRect(px - 62, py - 18, 124, 28);
    ctx.fillStyle = '#e2dcc8';
    ctx.fillText(labels[i], px, py + 2);
  }

  // Glowing cyan/green telemetry screen if present
  if (screenTitle) {
    ctx.fillStyle = '#061a20';
    ctx.fillRect(28, 28, 220, 145);
    ctx.strokeStyle = screenColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 220, 145);
    ctx.fillStyle = screenColor;
    ctx.font = 'bold 26px Courier New, monospace';
    ctx.textAlign = 'left';
    const lines = screenTitle.split('\n');
    lines.forEach((ln, idx) => ctx.fillText(ln, 44, 78 + idx * 36));
    // Scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let sy = 30; sy < 170; sy += 6) ctx.fillRect(30, sy, 216, 2);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorSeamTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#282c32';
  ctx.fillRect(0, 0, 512, 512);

  // Grates & tread plates
  ctx.fillStyle = '#181a1e';
  for (let y = 24; y < 490; y += 36) {
    ctx.fillRect(32, y, 130, 16);
    ctx.fillRect(350, y, 130, 16);
  }
  // Rivets flanking center channel
  for (let y = 16; y < 512; y += 28) {
    ctx.fillStyle = '#6d747e';
    ctx.beginPath();
    ctx.arc(204, y, 4, 0, Math.PI * 2);
    ctx.arc(308, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Electric cyan glowing antigravity seam down the center (matches 18-evo-closeup-floor-seam.webp!)
  const grad = ctx.createLinearGradient(212, 0, 300, 0);
  grad.addColorStop(0, 'rgba(0,170,255,0)');
  grad.addColorStop(0.28, 'rgba(30,210,255,0.85)');
  grad.addColorStop(0.5, '#d8fbff');
  grad.addColorStop(0.72, 'rgba(30,210,255,0.85)');
  grad.addColorStop(1, 'rgba(0,170,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(212, 0, 88, 512);

  // Crisp inner conduit lines inside the glowing seam
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWindshieldGlassTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);
  // Subtle edge tint + faint diagonal dusk glare band (no opaque center obstruction!)
  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, 'rgba(180,220,255,0.12)');
  grad.addColorStop(0.45, 'rgba(180,220,255,0.01)');
  grad.addColorStop(0.55, 'rgba(255,210,160,0.08)');
  grad.addColorStop(1, 'rgba(140,180,220,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rebuilt Soviet Hover Sedan ПАРИТЕЛЬ-9 matching ALL binding references in vehicles/:
 * - 10-cockpit-evolution-target.webp (wraparound machine, top gauge band, left/right consoles, solid steel floor + glowing cyan seam, overhead console, 4-spoke steel wheel + gloved hands)
 * - 15-evo-closeup-dials.webp (tight top band of gauge rings + red digital СКОРОСТЬ)
 * - 16-evo-closeup-hand-knob.webp / 17-evo-closeup-gear-pull.webp (stitched leather gloves + pull handle)
 * - 18-evo-closeup-floor-seam.webp (solid steel floor + glowing center cyan seam)
 * - 01-soviet-sedan-body.webp / 02-cockpit-soviet-steel.webp
 */
export function buildHoverCar(variant: HoverCarVariant): HoverCarRig {
  const root = new THREE.Group();
  root.name = `SovietHoverCar_${variant}`;
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const isEnemy = variant === 'enemy';
  const isTeam = variant === 'team';
  const buildFullCockpit = variant === 'player';
  const lengthScale = isTeam ? 1.38 : 1.0;

  const steelTex = createRivetedSteelTextures(4);
  const gloveTex = buildFullCockpit ? createGloveLeatherTexture(4) : null;
  const floorTex = buildFullCockpit ? makeFloorSeamTexture() : null;
  const leftFaceTex = buildFullCockpit
    ? makeConsoleFaceTexture(
        ['ТОПЛИВО', 'ДАВЛЕНИЕ', 'ПИТАНИЕ', 'НАСОС', 'ОБОГРЕВ', 'ТЯГА'],
        'СИСТЕМА\nАНТИГРАВ',
        '#44eaff',
      )
    : null;
  const rightFaceTex = buildFullCockpit
    ? makeConsoleFaceTexture(
        ['НАСОС', 'СТАБИЛ.', 'ОТОПЛ.', 'СДВИГ', 'АВАРИЯ', 'ПИТАНИЕ'],
        '349.650 МГЦ\nСТАБ: ВКЛ',
        '#4eff9a',
      )
    : null;
  const glassTex = buildFullCockpit ? makeWindshieldGlassTexture() : null;

  const disposables: Array<{ dispose: () => void }> = [steelTex];
  if (gloveTex) disposables.push(gloveTex);
  if (floorTex) disposables.push(floorTex);
  if (leftFaceTex) disposables.push(leftFaceTex);
  if (rightFaceTex) disposables.push(rightFaceTex);
  if (glassTex) disposables.push(glassTex);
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
    roughness: 0.36,
  });
  const dashSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3c424a,
    map: steelTex.map,
    roughnessMap: steelTex.roughnessMap,
    bumpMap: steelTex.bumpMap,
    bumpScale: 0.02,
    metalness: 0.72,
    roughness: 0.42,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    metalness: 0.65,
    roughness: 0.48,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb68a48,
    metalness: 0.86,
    roughness: 0.28,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xa66238,
    metalness: 0.84,
    roughness: 0.32,
  });
  const glowHex = isEnemy ? 0xff1c16 : 0x22c8ff;
  const thrusterGlowMat = new THREE.MeshBasicMaterial({ color: glowHex });
  const headlightMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff2820 : 0xffeed0 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x4c3f34,
    map: gloveTex,
    roughness: 0.62,
    metalness: 0.12,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x221e1a,
    roughness: 0.48,
    metalness: 0.22,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x262822, roughness: 0.88 });

  const sideDecalTex = makeDecalTexture(
    isTeam ? 'КОМАНДА-9' : 'ПАРИТЕЛЬ-9',
    isEnemy ? 'ОПАСНО · ВРАГ' : 'СССР · ПРОЕКТ №204',
    isEnemy ? '#121318' : isTeam ? '#323e2e' : '#3a4148',
    isEnemy ? '#ff3a2e' : '#dcd6c8',
  );
  const hoodDecalTex = makeDecalTexture(
    'ВОСТОК',
    'АНТИГРАВ',
    isEnemy ? '#121318' : '#3a4148',
    isEnemy ? '#ff2a20' : '#e6dfd0',
  );
  const sideDecalMat = new THREE.MeshStandardMaterial({ map: sideDecalTex, roughness: 0.5, metalness: 0.4 });
  const hoodDecalMat = new THREE.MeshStandardMaterial({ map: hoodDecalTex, roughness: 0.5, metalness: 0.4 });

  disposables.push(
    hullMat,
    dashSteelMat,
    darkTrimMat,
    brassMat,
    copperMat,
    thrusterGlowMat,
    headlightMat,
    gloveMat,
    knuckleMat,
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
    geo(new THREE.BoxGeometry(2.18, 0.74, 4.75 * lengthScale)),
    hullMat,
  );
  lowerHull.position.set(0, 0.72, 0);
  bodyTilt.add(lowerHull);

  const hood = new THREE.Mesh(geo(new THREE.BoxGeometry(2.08, 0.24, 1.38)), hoodDecalMat);
  hood.position.set(0, 1.03, -1.65 * lengthScale);
  hood.rotation.x = 0.08;
  bodyTilt.add(hood);

  for (const sx of [-1, 1]) {
    const panel = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.75, 0.56)), sideDecalMat);
    panel.position.set(sx * 1.1, 0.74, 0.1);
    panel.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyTilt.add(panel);

    if (isEnemy) {
      const strip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.05, 0.06, 4.35)), thrusterGlowMat);
      strip.position.set(sx * 1.11, 0.62, 0);
      bodyTilt.add(strip);
    }
  }

  const roof = new THREE.Mesh(
    geo(new THREE.BoxGeometry(1.9, 0.12, 2.25 * lengthScale)),
    hullMat,
  );
  roof.position.set(0, 1.74, 0.22 * lengthScale);
  bodyTilt.add(roof);

  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(geo(new THREE.BoxGeometry(0.38, 0.16, 0.08)), headlightMat);
    hl.position.set(sx * 0.68, 0.84, -2.38 * lengthScale);
    bodyTilt.add(hl);
    const tl = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.42, 0.14, 0.08)),
      new THREE.MeshBasicMaterial({ color: 0xff2218 }),
    );
    tl.position.set(sx * 0.68, 0.88, 2.38 * lengthScale);
    bodyTilt.add(tl);
  }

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

  // Left & Right side guns
  const makeSideGun = (side: -1 | 1) => {
    const gunGrp = new THREE.Group();
    gunGrp.position.set(side * 1.2, 0.84, -0.55);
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

  // Steam puffs outside & from hood vents (delicate locomotive wisps)
  const steamParticles = new THREE.Group();
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xd8e4f0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  disposables.push(steamMat);
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(geo(new THREE.SphereGeometry(0.065, 8, 6)), steamMat);
    puff.position.set((i % 2 === 0 ? -1 : 1) * 0.88, 1.04, -1.65);
    steamParticles.add(puff);
  }
  steamParticles.visible = false;
  bodyTilt.add(steamParticles);

  // =========================================================================
  // 2. FULL WRAPAROUND SOVIET COCKPIT (only instantiated for player-drivable car!)
  // =========================================================================
  const cockpitGroup = new THREE.Group();
  cockpitGroup.position.set(0, 1.14, 0.08);
  bodyTilt.add(cockpitGroup);

  const wheelPivot = new THREE.Group();
  const leftHandPivot = new THREE.Group();
  const rightHandPivot = new THREE.Group();
  const gearHandlePivot = new THREE.Group();
  const gearLampMat = new THREE.MeshStandardMaterial({ color: 0xffaa33 });
  const breathFogMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
  const needles: THREE.Mesh[] = [];
  const ledCv = document.createElement('canvas');
  ledCv.width = 512;
  ledCv.height = 192;
  const ledScreenCtx = ledCv.getContext('2d')!;
  const ledScreenTex = new THREE.CanvasTexture(ledCv);
  ledScreenTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(gearLampMat, breathFogMat, ledScreenTex);

  if (buildFullCockpit && floorTex && leftFaceTex && rightFaceTex && glassTex) {
    // --- A. SOLID RIVETED STEEL FLOOR + GLOWING CYAN ANTIGRAVITY SEAM ---
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      emissive: 0x16b8ff,
      emissiveMap: floorTex,
      emissiveIntensity: 0.72,
      metalness: 0.7,
      roughness: 0.4,
    });
    disposables.push(floorMat);
    const floorDeck = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.18, 1.35)), floorMat);
    floorDeck.rotation.x = -Math.PI / 2;
    floorDeck.position.set(0, -0.48, -0.14);
    cockpitGroup.add(floorDeck);

    for (const sx of [-1, 1]) {
      const fPipe = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.016, 0.016, 1.25, 8)), copperMat);
      fPipe.rotation.x = Math.PI / 2;
      fPipe.position.set(sx * 0.22, -0.455, -0.14);
      cockpitGroup.add(fPipe);
    }

    // --- B. FORWARD RIVETED STEEL DASHBOARD WALL ---
    const mainDash = new THREE.Mesh(geo(new THREE.BoxGeometry(1.48, 0.62, 0.28)), dashSteelMat);
    mainDash.position.set(0, -0.17, -0.62);
    cockpitGroup.add(mainDash);

    // --- C. ONE TIGHT CONTINUOUS TOP BAND OF GAUGES ---
    const gaugeDefs: Array<{ x: number; y: number; title: string; max: number; dark: boolean; brass: boolean }> = [
      { x: -0.58, y: 0.095, title: 'КУРС', max: 360, dark: false, brass: true },
      { x: -0.44, y: 0.095, title: 'ДАВЛ', max: 12, dark: false, brass: false },
      { x: -0.30, y: 0.095, title: 'ТОПЛ', max: 100, dark: false, brass: false },
      { x: -0.16, y: 0.095, title: 'ТЯГА', max: 180, dark: false, brass: false },
      { x: 0.16, y: 0.095, title: 'ВЫС', max: 160, dark: true, brass: false },
      { x: 0.30, y: 0.095, title: 'СКОР', max: 220, dark: true, brass: false },
      { x: 0.44, y: 0.095, title: 'ОБОР', max: 90, dark: true, brass: true },
      { x: 0.58, y: 0.095, title: 'ЗАРЯД', max: 100, dark: true, brass: true },
    ];

    const topBandBar = new THREE.Mesh(geo(new THREE.BoxGeometry(1.42, 0.16, 0.06)), darkTrimMat);
    topBandBar.position.set(0, 0.095, -0.495);
    cockpitGroup.add(topBandBar);

    for (const gd of gaugeDefs) {
      const bezel = new THREE.Mesh(
        geo(new THREE.CylinderGeometry(0.064, 0.066, 0.025, 16)),
        gd.brass ? brassMat : darkTrimMat,
      );
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(gd.x, gd.y, -0.448);
      cockpitGroup.add(bezel);

      const gTex = makeGaugeTexture(gd.title, gd.max, gd.dark);
      const gMat = new THREE.MeshStandardMaterial({
        map: gTex,
        emissive: gd.dark ? 0x9de0ff : 0xffe4b2,
        emissiveMap: gTex,
        emissiveIntensity: 0.78,
        roughness: 0.3,
      });
      disposables.push(gTex, gMat);
      const face = new THREE.Mesh(geo(new THREE.CircleGeometry(0.056, 16)), gMat);
      face.position.set(gd.x, gd.y, -0.433);
      cockpitGroup.add(face);

      const needle = new THREE.Mesh(
        geo(new THREE.BoxGeometry(0.005, 0.044, 0.004)),
        new THREE.MeshBasicMaterial({ color: gd.dark ? 0xff4422 : 0x14161a }),
      );
      needle.position.set(gd.x, gd.y + 0.01, -0.429);
      cockpitGroup.add(needle);
      needles.push(needle);
    }

    const ledMat = new THREE.MeshBasicMaterial({ map: ledScreenTex });
    disposables.push(ledMat);
    const ledPanel = new THREE.Mesh(geo(new THREE.PlaneGeometry(0.18, 0.11)), ledMat);
    ledPanel.position.set(0, 0.092, -0.430);
    cockpitGroup.add(ledPanel);

    const makeMiniScreen = (x: number, y: number, w: number, h: number, colHex: number, text: string) => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 128;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#041214';
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = `#${colHex.toString(16).padStart(6, '0')}`;
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 120);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = 'bold 24px Courier New, monospace';
      ctx.fillText(text, 18, 48);
      ctx.beginPath();
      for (let px = 18; px < 238; px += 8) {
        const py = 88 + Math.sin(px * 0.12) * 18;
        if (px === 18) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tx });
      disposables.push(tx, mat);
      const m = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, h)), mat);
      m.position.set(x, y, -0.465);
      cockpitGroup.add(m);
    };
    makeMiniScreen(-0.42, -0.05, 0.17, 0.11, 0x22ff88, 'РАДАР');
    makeMiniScreen(0.24, -0.04, 0.14, 0.09, 0x38ff9c, 'СТАБ');
    makeMiniScreen(0.41, -0.04, 0.15, 0.09, 0x38e8ff, '349.65 МГЦ');
    makeMiniScreen(0.58, -0.04, 0.15, 0.09, 0xffaa33, 'РЕЖИМ 1');

    // --- D. WRAPAROUND LEFT & RIGHT CONSOLES ---
    const leftConsoleMat = new THREE.MeshStandardMaterial({
      map: leftFaceTex,
      emissive: 0x38e4ff,
      emissiveMap: leftFaceTex,
      emissiveIntensity: 0.25,
      metalness: 0.6,
      roughness: 0.45,
    });
    const rightConsoleMat = new THREE.MeshStandardMaterial({
      map: rightFaceTex,
      emissive: 0x44ff99,
      emissiveMap: rightFaceTex,
      emissiveIntensity: 0.25,
      metalness: 0.6,
      roughness: 0.45,
    });
    disposables.push(leftConsoleMat, rightConsoleMat);

    for (const side of [-1, 1]) {
      const cMat = side < 0 ? leftConsoleMat : rightConsoleMat;
      const bench = new THREE.Mesh(geo(new THREE.BoxGeometry(0.44, 0.42, 1.24)), cMat);
      bench.position.set(side * 0.68, -0.26, -0.12);
      bench.rotation.z = side * 0.26;
      cockpitGroup.add(bench);

      const sideWall = new THREE.Mesh(geo(new THREE.BoxGeometry(0.14, 0.32, 1.15)), cMat);
      sideWall.position.set(side * 0.86, 0.02, -0.14);
      cockpitGroup.add(sideWall);

      const sidePipe = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.018, 0.018, 1.12, 8)), copperMat);
      sidePipe.rotation.x = Math.PI / 2;
      sidePipe.position.set(side * 0.52, -0.08, -0.12);
      cockpitGroup.add(sidePipe);

      for (let bi = 0; bi < 6; bi++) {
        const col = bi % 3 === 0 ? 0xff2c1e : bi % 3 === 1 ? 0x38e4ff : 0xffbe38;
        const bm = new THREE.MeshBasicMaterial({ color: col });
        disposables.push(bm);
        const btn = new THREE.Mesh(geo(new THREE.BoxGeometry(0.028, 0.018, 0.028)), bm);
        btn.position.set(side * (0.54 + (bi % 2) * 0.08), -0.05, -0.44 + bi * 0.13);
        cockpitGroup.add(btn);
      }

      const aPillar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.09, 0.72, 0.09)), darkTrimMat);
      aPillar.position.set(side * 0.76, 0.42, -0.46);
      aPillar.rotation.set(0.26, 0, side * 0.22);
      cockpitGroup.add(aPillar);

      const aPipe = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8)), brassMat);
      aPipe.position.set(side * 0.71, 0.42, -0.44);
      aPipe.rotation.set(0.26, 0, side * 0.22);
      cockpitGroup.add(aPipe);

      const browLed = new THREE.Mesh(
        geo(new THREE.BoxGeometry(0.26, 0.02, 0.03)),
        new THREE.MeshBasicMaterial({ color: 0xff281a }),
      );
      browLed.position.set(side * 0.44, 0.62, -0.34);
      cockpitGroup.add(browLed);
    }

    for (const sx of [-1, 1]) {
      const mullion = new THREE.Mesh(geo(new THREE.BoxGeometry(0.045, 0.56, 0.045)), darkTrimMat);
      mullion.position.set(sx * 0.28, 0.40, -0.52);
      mullion.rotation.x = 0.28;
      cockpitGroup.add(mullion);
    }

    const overheadBox = new THREE.Mesh(geo(new THREE.BoxGeometry(0.95, 0.14, 0.36)), darkTrimMat);
    overheadBox.position.set(0, 0.68, -0.26);
    cockpitGroup.add(overheadBox);
    const ovLed = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.24, 0.045, 0.02)),
      new THREE.MeshBasicMaterial({ color: 0xff3b22 }),
    );
    ovLed.position.set(0, 0.65, -0.07);
    cockpitGroup.add(ovLed);

    gearHandlePivot.position.set(0.28, -0.18, -0.26);
    cockpitGroup.add(gearHandlePivot);
    const stalk = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.011, 0.013, 0.18, 8)), brassMat);
    stalk.position.set(0, 0.08, 0);
    gearHandlePivot.add(stalk);
    gearLampMat.emissive.setHex(0xff6600);
    gearLampMat.emissiveIntensity = 0.6;
    const gearKnob = new THREE.Mesh(geo(new THREE.SphereGeometry(0.026, 10, 8)), gearLampMat);
    gearKnob.position.set(0, 0.17, 0);
    gearHandlePivot.add(gearKnob);

    wheelPivot.position.set(0, -0.08, -0.26);
    wheelPivot.rotation.x = -0.32;
    cockpitGroup.add(wheelPivot);

    const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.165, 0.022, 10, 28)), darkTrimMat);
    wheelPivot.add(rim);
    const hub = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.052, 0.052, 0.034, 16)), brassMat);
    hub.rotation.x = Math.PI / 2;
    wheelPivot.add(hub);
    const centerHorn = new THREE.Mesh(
      geo(new THREE.CylinderGeometry(0.036, 0.036, 0.038, 16)),
      new THREE.MeshBasicMaterial({ color: 0xe8c47a }),
    );
    centerHorn.rotation.x = Math.PI / 2;
    wheelPivot.add(centerHorn);

    for (const ang of [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75]) {
      const spoke = new THREE.Mesh(geo(new THREE.BoxGeometry(0.026, 0.125, 0.014)), dashSteelMat);
      spoke.position.set(Math.cos(ang) * 0.09, Math.sin(ang) * 0.09, 0);
      spoke.rotation.z = ang - Math.PI / 2;
      wheelPivot.add(spoke);
    }

    const buildGlovedWheelHand = (side: -1 | 1, pivot: THREE.Group) => {
      pivot.position.set(side * 0.162, 0.01, 0.02);
      wheelPivot.add(pivot);
      const palm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.058, 0.072, 0.044)), gloveMat);
      pivot.add(palm);
      const knuckle = new THREE.Mesh(geo(new THREE.BoxGeometry(0.056, 0.022, 0.028)), knuckleMat);
      knuckle.position.set(-side * 0.008, 0.02, -0.015);
      pivot.add(knuckle);
      for (let f = 0; f < 4; f++) {
        const fMesh = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.009, 0.034, 4, 8)), gloveMat);
        fMesh.rotation.z = side * 1.1;
        fMesh.position.set(-side * 0.024, -0.02 + f * 0.014, -0.022);
        pivot.add(fMesh);
      }
      const wrist = new THREE.Vector3(0, -0.008, 0.028);
      const shoulder = new THREE.Vector3(side * 0.20, -0.22, 0.34);
      const armDir = shoulder.clone().sub(wrist);
      const armLen = armDir.length();
      const sleeve = new THREE.Mesh(
        geo(new THREE.CapsuleGeometry(0.036, Math.max(0.05, armLen - 0.05), 5, 10)),
        sleeveMat,
      );
      sleeve.position.copy(wrist).add(shoulder).multiplyScalar(0.5);
      sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armDir.normalize());
      pivot.add(sleeve);
    };
    buildGlovedWheelHand(-1, leftHandPivot);
    buildGlovedWheelHand(1, rightHandPivot);

    breathFogMat.map = glassTex;
    breathFogMat.opacity = 0.75;
    const windshield = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.44, 0.56)), breathFogMat);
    windshield.position.set(0, 0.40, -0.52);
    windshield.rotation.x = 0.28;
    cockpitGroup.add(windshield);

    const cabinWarm = new THREE.PointLight(0xff9c54, 3.2, 3.6, 1.3);
    cabinWarm.position.set(0, 0.35, 0.0);
    cockpitGroup.add(cabinWarm);

    const floorCyan = new THREE.PointLight(0x28c8ff, 2.2, 2.2, 1.4);
    floorCyan.position.set(0, -0.22, -0.08);
    cockpitGroup.add(floorCyan);
  }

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

      // Gloved right hand either pulls gear lever, or fiddles subtly on console, or grips wheel at 3!
      if (p.gearPullAnim01 > 0.01) {
        const pull = Math.sin(p.gearPullAnim01 * Math.PI);
        gearHandlePivot.rotation.x = pull * 0.48;
        rightHandPivot.position.set(
          THREE.MathUtils.lerp(0.162, 0.28, pull),
          THREE.MathUtils.lerp(0.01, -0.02, pull),
          THREE.MathUtils.lerp(0.02, -0.02, pull),
        );
      } else {
        gearHandlePivot.rotation.x = 0;
        rightHandPivot.position.set(0.162, 0.01, 0.02);
      }
      gearLampMat.emissiveIntensity = p.gearShiftReady
        ? 1.5 + Math.sin(p.elapsed * 12) * 1.2
        : 0.45;

      // Live needles on all 8 top gauges!
      if (needles.length >= 8) {
        const speedNorm = THREE.MathUtils.clamp(p.speedMps / 42, 0, 1);
        const altNorm = THREE.MathUtils.clamp(p.altM / 80, 0, 1);
        needles[0].rotation.z = 1.6 - Math.sin(p.elapsed * 0.8) * 0.4;
        needles[1].rotation.z = 1.8 - speedNorm * 1.6;
        needles[2].rotation.z = 0.5;
        needles[3].rotation.z = 1.9 - speedNorm * 2.8;
        needles[4].rotation.z = 2.0 - altNorm * 3.8;
        needles[5].rotation.z = 2.1 - speedNorm * 4.1;
        needles[6].rotation.z = 1.8 - speedNorm * 3.2;
        needles[7].rotation.z = 0.4;
      }

      if (buildFullCockpit) {
        // Red digital СКОРОСТЬ / ВЫСОТА readout inside top band (matches 15-evo-closeup-dials.webp!)
        ledScreenCtx.fillStyle = '#0c0303';
        ledScreenCtx.fillRect(0, 0, 512, 192);
        ledScreenCtx.strokeStyle = '#602018';
        ledScreenCtx.lineWidth = 6;
        ledScreenCtx.strokeRect(4, 4, 504, 184);
        ledScreenCtx.fillStyle = '#ff6a3d';
        ledScreenCtx.font = 'bold 28px Courier New, monospace';
        ledScreenCtx.fillText('СКОРОСТЬ · КМ/Ч', 24, 38);
        ledScreenCtx.fillStyle = '#ff2e1c';
        ledScreenCtx.font = 'bold 92px Courier New, monospace';
        ledScreenCtx.fillText(String(Math.round(p.speedMps * 3.6)).padStart(3, '0'), 24, 128);
        ledScreenCtx.fillStyle = '#ff6a3d';
        ledScreenCtx.font = 'bold 34px Courier New, monospace';
        ledScreenCtx.fillText(`ВЫС ${p.altM.toFixed(1)}М`, 260, 122);
        ledScreenCtx.fillText('КУРС 339° · СТАБ ВКЛ', 24, 172);
        ledScreenTex.needsUpdate = true;
      }

      const lfMat = lg.flash.material as THREE.MeshBasicMaterial;
      lg.flash.visible = p.leftFire01 > 0.02;
      lfMat.opacity = p.leftFire01;

      const rfMat = rg.flash.material as THREE.MeshBasicMaterial;
      rg.flash.visible = p.rightFire01 > 0.02;
      rfMat.opacity = p.rightFire01;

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

      breathFogMat.opacity = 0.48 + p.breathFog01 * 0.35;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
