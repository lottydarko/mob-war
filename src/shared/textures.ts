import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createConcreteWallTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const S = 256;
  const rng = mulberry32(4109);
  const cM = document.createElement('canvas');
  const cR = document.createElement('canvas');
  const cB = document.createElement('canvas');
  cM.width = cR.width = cB.width = S;
  cM.height = cR.height = cB.height = S;

  const ctxM = cM.getContext('2d')!;
  const ctxR = cR.getContext('2d')!;
  const ctxB = cB.getContext('2d')!;

  ctxM.fillStyle = '#36383c';
  ctxM.fillRect(0, 0, S, S);
  ctxR.fillStyle = 'rgb(208,208,208)';
  ctxR.fillRect(0, 0, S, S);
  ctxB.fillStyle = 'rgb(128,128,128)';
  ctxB.fillRect(0, 0, S, S);

  // Grime, concrete pitting, and damp streaks
  for (let i = 0; i < 1200; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const w = 1 + rng() * 6;
    const h = 1 + rng() * 14;
    const v = 32 + Math.floor(rng() * 44);
    ctxM.fillStyle = `rgba(${v},${v + 1},${v + 2},0.34)`;
    ctxM.fillRect(x, y, w, h);
    const rv = 155 + Math.floor(rng() * 85);
    ctxR.fillStyle = `rgba(${rv},${rv},${rv},0.4)`;
    ctxR.fillRect(x, y, w, h);
    const bv = 90 + Math.floor(rng() * 75);
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
    ctxB.fillRect(x, y, w, h);
  }

  // Horizontal concrete slab seam + grime drip
  ctxM.fillStyle = 'rgba(14,14,16,0.55)';
  ctxM.fillRect(0, 126, S, 4);
  ctxB.fillStyle = 'rgb(50,50,50)';
  ctxB.fillRect(0, 126, S, 4);

  // Subtle dried blood smear accents
  for (let i = 0; i < 6; i++) {
    const bx = rng() * S;
    const by = 40 + rng() * 180;
    ctxM.fillStyle = 'rgba(72, 10, 8, 0.28)';
    ctxM.fillRect(bx, by, 3 + rng() * 8, 12 + rng() * 34);
  }

  const wrap = (c: HTMLCanvasElement, color: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1.5);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, maxAnisotropy);
    return t;
  };
  const map = wrap(cM, true);
  const roughnessMap = wrap(cR, false);
  const bumpMap = wrap(cB, false);

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose() {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

export function createRivetedSteelTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const S = 256;
  const rng = mulberry32(9917);
  const cM = document.createElement('canvas');
  const cR = document.createElement('canvas');
  const cB = document.createElement('canvas');
  cM.width = cR.width = cB.width = S;
  cM.height = cR.height = cB.height = S;

  const ctxM = cM.getContext('2d')!;
  const ctxR = cR.getContext('2d')!;
  const ctxB = cB.getContext('2d')!;

  ctxM.fillStyle = '#3b4148';
  ctxM.fillRect(0, 0, S, S);
  ctxR.fillStyle = 'rgb(126,126,126)';
  ctxR.fillRect(0, 0, S, S);
  ctxB.fillStyle = 'rgb(128,128,128)';
  ctxB.fillRect(0, 0, S, S);

  // Scratches + rust flecks
  for (let i = 0; i < 650; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 4 + rng() * 24;
    const rust = rng() > 0.72;
    ctxM.strokeStyle = rust ? 'rgba(92,48,26,0.34)' : 'rgba(130,142,155,0.22)';
    ctxM.lineWidth = 1;
    ctxM.beginPath();
    ctxM.moveTo(x, y);
    ctxM.lineTo(x + (rng() - 0.5) * len, y + (rng() - 0.5) * len);
    ctxM.stroke();
  }

  // Panel seams + rivets
  ctxM.strokeStyle = '#181b1e';
  ctxM.lineWidth = 3;
  ctxM.strokeRect(4, 4, S - 8, S - 8);
  ctxM.beginPath();
  ctxM.moveTo(0, S * 0.5);
  ctxM.lineTo(S, S * 0.5);
  ctxM.stroke();

  for (let i = 16; i < S; i += 24) {
    for (const ry of [12, S * 0.5 - 8, S * 0.5 + 8, S - 12]) {
      ctxM.fillStyle = '#626b75';
      ctxM.beginPath();
      ctxM.arc(i, ry, 2.8, 0, Math.PI * 2);
      ctxM.fill();
      ctxB.fillStyle = '#e0e0e0';
      ctxB.beginPath();
      ctxB.arc(i, ry, 2.8, 0, Math.PI * 2);
      ctxB.fill();
    }
  }

  const wrap = (c: HTMLCanvasElement, color: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, maxAnisotropy);
    return t;
  };
  const map = wrap(cM, true);
  const roughnessMap = wrap(cR, false);
  const bumpMap = wrap(cB, false);

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose() {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

export function createBloodSplatterTexture(): THREE.CanvasTexture {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);
  const rng = mulberry32(1337);
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.pow(rng(), 0.75) * S * 0.24;
    const rx = S * (0.14 + rng() * 0.16);
    const ry = S * (0.12 + rng() * 0.18);
    const x = S * 0.5 + Math.cos(a) * dist;
    const y = S * 0.48 + Math.sin(a) * dist;
    const g = ctx.createRadialGradient(x, y, rx * 0.12, x, y, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(255,255,255,0.96)');
    g.addColorStop(0.65, 'rgba(235,235,235,0.72)');
    g.addColorStop(1, 'rgba(200,200,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 32; i++) {
    const a = rng() * Math.PI * 2;
    const dist = S * (0.2 + rng() * 0.27);
    const rad = S * (0.015 + rng() * 0.036);
    ctx.fillStyle = `rgba(255,255,255,${0.55 + rng() * 0.4})`;
    ctx.beginPath();
    ctx.arc(S * 0.5 + Math.cos(a) * dist, S * 0.5 + Math.sin(a) * dist, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGloveLeatherTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const S = 128;
  const rng = mulberry32(7731);
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#202226';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const v = 24 + Math.floor(rng() * 22);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = '#383a40';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(10, 10, S - 20, S - 20);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}
