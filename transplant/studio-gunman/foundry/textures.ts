import * as THREE from 'three';

export interface FoundryTextureSet {
  jacketMap: THREE.CanvasTexture;
  jacketBump: THREE.CanvasTexture;
  jacketRoughness: THREE.CanvasTexture;
  pantsMap: THREE.CanvasTexture;
  pantsBump: THREE.CanvasTexture;
  bootsMap: THREE.CanvasTexture;
  bootsBump: THREE.CanvasTexture;
  skinMap: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  faceStubbleMap: THREE.CanvasTexture;
  hairMap: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
  gunSteelMap: THREE.CanvasTexture;
  gunPolymerBump: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFoundryTextures(maxAnisotropy: number): FoundryTextureSet {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const textures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };

  // 1. Matte black waxed/pebbled jacket (albedo, bump, roughness)
  const [jCanvas, jCtx] = makeCanvas(256, 256);
  const [jbCanvas, jbCtx] = makeCanvas(256, 256);
  const [jrCanvas, jrCtx] = makeCanvas(256, 256);
  const randJ = seededNoise(1042);

  jCtx.fillStyle = '#1c1d21';
  jCtx.fillRect(0, 0, 256, 256);
  jbCtx.fillStyle = '#808080';
  jbCtx.fillRect(0, 0, 256, 256);
  jrCtx.fillStyle = '#b4b4b4';
  jrCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6500; i++) {
    const x = randJ() * 256;
    const y = randJ() * 256;
    const r = 0.7 + randJ() * 1.9;
    const v = Math.floor(22 + randJ() * 16);
    jCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    jCtx.beginPath();
    jCtx.arc(x, y, r, 0, Math.PI * 2);
    jCtx.fill();

    const bv = Math.floor(110 + randJ() * 44);
    jbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    jbCtx.beginPath();
    jbCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    jbCtx.fill();

    const rv = Math.floor(155 + randJ() * 55);
    jrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    jrCtx.fillRect(x, y, 2, 2);
  }

  // Subtle jacket seam / crease bands
  jbCtx.strokeStyle = 'rgba(40,40,40,0.45)';
  jbCtx.lineWidth = 1.5;
  for (let y = 32; y < 256; y += 64) {
    jbCtx.beginPath();
    jbCtx.moveTo(0, y);
    jbCtx.lineTo(256, y + (randJ() - 0.5) * 6);
    jbCtx.stroke();
  }

  const jacketMap = track(configureTex(jCanvas, true, aniso, 2, 2));
  const jacketBump = track(configureTex(jbCanvas, false, aniso, 2, 2));
  const jacketRoughness = track(configureTex(jrCanvas, false, aniso, 2, 2));

  // 2. Darker heavy twill pants (albedo + diagonal twill bump)
  const [pCanvas, pCtx] = makeCanvas(256, 256);
  const [pbCanvas, pbCtx] = makeCanvas(256, 256);
  const randP = seededNoise(2088);

  pCtx.fillStyle = '#0e0f13';
  pCtx.fillRect(0, 0, 256, 256);
  pbCtx.fillStyle = '#7c7c7c';
  pbCtx.fillRect(0, 0, 256, 256);

  // Diagonal twill lines
  pCtx.strokeStyle = 'rgba(26, 28, 34, 0.55)';
  pCtx.lineWidth = 1.5;
  pbCtx.strokeStyle = 'rgba(165, 165, 165, 0.45)';
  pbCtx.lineWidth = 1.2;
  for (let i = -256; i < 512; i += 4) {
    pCtx.beginPath();
    pCtx.moveTo(i, 0);
    pCtx.lineTo(i + 256, 256);
    pCtx.stroke();

    pbCtx.beginPath();
    pbCtx.moveTo(i, 0);
    pbCtx.lineTo(i + 256, 256);
    pbCtx.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    const x = randP() * 256;
    const y = randP() * 256;
    const c = Math.floor(11 + randP() * 11);
    pCtx.fillStyle = `rgba(${c},${c + 1},${c + 3},0.4)`;
    pCtx.fillRect(x, y, 2, 2);
  }

  const pantsMap = track(configureTex(pCanvas, true, aniso, 3, 3));
  const pantsBump = track(configureTex(pbCanvas, false, aniso, 3, 3));

  // 3. Worn scuffed leather boots
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  const [bbCanvas, bbCtx] = makeCanvas(256, 256);
  const randB = seededNoise(3199);

  bCtx.fillStyle = '#1b1613';
  bCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#808080';
  bbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = randB() * 256;
    const y = randB() * 256;
    const shade = Math.floor(22 + randB() * 18);
    bCtx.fillStyle = `rgba(${shade + 4},${shade},${shade - 2},0.5)`;
    bCtx.fillRect(x, y, 2, 1.5);
  }
  // Scuff scratches
  for (let i = 0; i < 90; i++) {
    const x = randB() * 256;
    const y = randB() * 256;
    const len = 6 + randB() * 24;
    const ang = (randB() - 0.5) * 0.8;
    bCtx.strokeStyle = 'rgba(58, 46, 38, 0.38)';
    bCtx.lineWidth = 1 + randB() * 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();

    bbCtx.strokeStyle = 'rgba(45, 45, 45, 0.6)';
    bbCtx.lineWidth = 1.2;
    bbCtx.beginPath();
    bbCtx.moveTo(x, y);
    bbCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bbCtx.stroke();
  }

  const bootsMap = track(configureTex(bCanvas, true, aniso, 1, 1));
  const bootsBump = track(configureTex(bbCanvas, false, aniso, 1, 1));

  // 4. Weathered skin & jaw stubble textures
  const [sCanvas, sCtx] = makeCanvas(256, 256);
  const [sbCanvas, sbCtx] = makeCanvas(256, 256);
  const [stCanvas, stCtx] = makeCanvas(256, 256);
  const randS = seededNoise(4411);

  sCtx.fillStyle = '#b48b74';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4500; i++) {
    const x = randS() * 256;
    const y = randS() * 256;
    const delta = (randS() - 0.5) * 16;
    sCtx.fillStyle = `rgb(${Math.floor(178 + delta)},${Math.floor(137 + delta * 0.8)},${Math.floor(114 + delta * 0.7)})`;
    sCtx.fillRect(x, y, 2, 2);

    const bv = Math.floor(120 + (randS() - 0.5) * 28);
    sbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    sbCtx.fillRect(x, y, 1.5, 1.5);
  }

  // Face texture with subtle five-o'clock stubble shadow & weathered under-eye tone
  stCtx.drawImage(sCanvas, 0, 0);
  const stubbleGrad = stCtx.createLinearGradient(0, 128, 0, 256);
  stubbleGrad.addColorStop(0, 'rgba(32, 26, 24, 0)');
  stubbleGrad.addColorStop(0.35, 'rgba(38, 32, 30, 0.22)');
  stubbleGrad.addColorStop(1, 'rgba(30, 26, 25, 0.36)');
  stCtx.fillStyle = stubbleGrad;
  stCtx.fillRect(0, 128, 256, 128);
  for (let i = 0; i < 3600; i++) {
    const x = randS() * 256;
    const y = 140 + randS() * 116;
    stCtx.fillStyle = 'rgba(22, 20, 20, 0.35)';
    stCtx.fillRect(x, y, 1.2, 1.4);
  }

  const skinMap = track(configureTex(sCanvas, true, aniso, 1, 1));
  const skinBump = track(configureTex(sbCanvas, false, aniso, 1, 1));
  const faceStubbleMap = track(configureTex(stCanvas, true, aniso, 1, 1));

  // 5. Short cropped dark hair
  const [hCanvas, hCtx] = makeCanvas(256, 256);
  const [hbCanvas, hbCtx] = makeCanvas(256, 256);
  const randH = seededNoise(5531);

  hCtx.fillStyle = '#181514';
  hCtx.fillRect(0, 0, 256, 256);
  hbCtx.fillStyle = '#707070';
  hbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const x = randH() * 256;
    const y = randH() * 256;
    const len = 3 + randH() * 6;
    const v = Math.floor(16 + randH() * 22);
    hCtx.strokeStyle = `rgb(${v + 3},${v},${v - 1})`;
    hCtx.lineWidth = 1;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + (randH() - 0.5) * 2, y + len);
    hCtx.stroke();

    const bv = Math.floor(90 + randH() * 90);
    hbCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    hbCtx.beginPath();
    hbCtx.moveTo(x, y);
    hbCtx.lineTo(x + (randH() - 0.5) * 2, y + len);
    hbCtx.stroke();
  }

  const hairMap = track(configureTex(hCanvas, true, aniso, 2, 2));
  const hairBump = track(configureTex(hbCanvas, false, aniso, 2, 2));

  // 6. Gunmetal brushed steel & stippled polymer
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  const [gpCanvas, gpCtx] = makeCanvas(256, 256);
  const randG = seededNoise(6677);

  gCtx.fillStyle = '#252930';
  gCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = Math.floor(32 + randG() * 14);
    gCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    gCtx.fillRect(0, y, 256, 1.5);
  }
  gpCtx.fillStyle = '#808080';
  gpCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const bv = (x + y) % 8 === 0 ? 155 : 95;
      gpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      gpCtx.fillRect(x, y, 3, 3);
    }
  }

  const gunSteelMap = track(configureTex(gCanvas, true, aniso, 2, 2));
  const gunPolymerBump = track(configureTex(gpCanvas, false, aniso, 4, 4));

  // 7. Plain dark foundry concrete floor (radial falloff + fine aggregate)
  const [fCanvas, fCtx] = makeCanvas(512, 512);
  const [frCanvas, frCtx] = makeCanvas(512, 512);
  const randF = seededNoise(7789);

  fCtx.fillStyle = '#121317';
  fCtx.fillRect(0, 0, 512, 512);
  frCtx.fillStyle = '#c8c8c8';
  frCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i++) {
    const x = randF() * 512;
    const y = randF() * 512;
    const v = Math.floor(14 + randF() * 12);
    fCtx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.45)`;
    fCtx.fillRect(x, y, 2, 2);

    const rv = Math.floor(175 + randF() * 55);
    frCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    frCtx.fillRect(x, y, 3, 3);
  }

  // Subtle floor vignette toward outer edges
  const fGrad = fCtx.createRadialGradient(256, 256, 40, 256, 256, 256);
  fGrad.addColorStop(0, 'rgba(18, 20, 25, 0)');
  fGrad.addColorStop(0.65, 'rgba(10, 10, 12, 0.55)');
  fGrad.addColorStop(1, 'rgba(10, 10, 12, 1)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 512, 512);

  const floorMap = track(configureTex(fCanvas, true, aniso, 1, 1));
  floorMap.wrapS = THREE.ClampToEdgeWrapping;
  floorMap.wrapT = THREE.ClampToEdgeWrapping;
  const floorRoughness = track(configureTex(frCanvas, false, aniso, 4, 4));

  // 8. Soft radial contact shadow under boots
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  csGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  csGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = track(configureTex(csCanvas, true, 1, 1, 1));
  contactShadowMap.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    jacketMap,
    jacketBump,
    jacketRoughness,
    pantsMap,
    pantsBump,
    bootsMap,
    bootsBump,
    skinMap,
    skinBump,
    faceStubbleMap,
    hairMap,
    hairBump,
    gunSteelMap,
    gunPolymerBump,
    floorMap,
    floorRoughness,
    contactShadowMap,
    dispose: () => {
      for (const tex of textures) {
        tex.dispose();
      }
    },
  };
}
