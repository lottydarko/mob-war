import * as THREE from 'three';
import type { PrimaryGunId } from './types';

export interface WeaponSpec {
  id: PrimaryGunId;
  label: string;
  magSize: number;
  fireIntervalSec: number;
  damage: number;
  pellets: number;
  spreadRad: number;
  knockbackSpeed: number;
  upwardLaunch: number;
  dismemberForce: number;
  cost: number;
}

export const WEAPON_SPECS: Record<PrimaryGunId, WeaponSpec> = {
  pistol_only: {
    id: 'pistol_only',
    label: 'PM-9 PISTOL',
    magSize: 15,
    fireIntervalSec: 0.19,
    damage: 34,
    pellets: 1,
    spreadRad: 0.014,
    knockbackSpeed: 5.5,
    upwardLaunch: 1.4,
    dismemberForce: 0.25,
    cost: 0,
  },
  buria: {
    id: 'buria',
    label: 'PP-41 "BURIA"',
    magSize: 71,
    fireIntervalSec: 0.072,
    damage: 28,
    pellets: 1,
    spreadRad: 0.032,
    knockbackSpeed: 9.2,
    upwardLaunch: 2.8,
    dismemberForce: 0.55,
    cost: 250,
  },
  vostok: {
    id: 'vostok',
    label: 'KS-23 "VOSTOK"',
    magSize: 6,
    fireIntervalSec: 0.78,
    damage: 32,
    pellets: 8,
    spreadRad: 0.088,
    knockbackSpeed: 17.5,
    upwardLaunch: 5.4,
    dismemberForce: 1.0,
    cost: 600,
  },
  carbine: {
    id: 'carbine',
    label: 'AK-74M "MOLOT"',
    magSize: 30,
    fireIntervalSec: 0.098,
    damage: 42,
    pellets: 1,
    spreadRad: 0.018,
    knockbackSpeed: 11.4,
    upwardLaunch: 3.4,
    dismemberForce: 0.72,
    cost: 900,
  },
};

export interface BuiltGunRig {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  pumpGroup?: THREE.Group;
  slideGroup?: THREE.Group;
  flashMesh: THREE.Mesh;
  flashLight: THREE.PointLight;
  setFlash: (intensity01: number) => void;
  setPumpOffset?: (zOffset: number) => void;
  dispose: () => void;
}

function makeMuzzleFlash(
  parent: THREE.Object3D,
  zPos: number,
  yPos: number,
  scale: number,
): { flashMesh: THREE.Mesh; flashLight: THREE.PointLight } {
  const geo = new THREE.OctahedronGeometry(0.055 * scale, 0);
  geo.scale(0.85, 0.85, 2.2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashMesh = new THREE.Mesh(geo, mat);
  flashMesh.position.set(0, yPos, zPos);
  flashMesh.visible = false;
  parent.add(flashMesh);

  const flashLight = new THREE.PointLight(0xffa64d, 0, 14, 1.7);
  flashLight.position.set(0, yPos, zPos - 0.06);
  parent.add(flashLight);

  return { flashMesh, flashLight };
}

/**
 * PP-41 "BURIA" Russian drum-fed automatic SMG (start weapon in the Maze).
 */
export function buildBuriaSmg(): BuiltGunRig {
  const root = new THREE.Group();
  root.name = 'PP41_BURIA';
  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    metalness: 0.84,
    roughness: 0.36,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    metalness: 0.72,
    roughness: 0.48,
  });
  const birchMat = new THREE.MeshStandardMaterial({
    color: 0x6b4328,
    metalness: 0.05,
    roughness: 0.68,
  });
  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xff9f40,
    emissive: 0xff5a10,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });
  disposables.push(steelMat, darkMat, birchMat, coilMat);

  // Receiver tube
  const rec = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.021, 0.022, 0.24, 14)), steelMat);
  rec.rotation.x = Math.PI / 2;
  rec.position.set(0, 0.016, -0.04);
  root.add(rec);

  // Lower frame
  const lower = new THREE.Mesh(geo(new THREE.BoxGeometry(0.036, 0.03, 0.22)), darkMat);
  lower.position.set(0, -0.004, -0.03);
  root.add(lower);

  // Birch wood stock + forend
  const stock = new THREE.Mesh(geo(new THREE.BoxGeometry(0.028, 0.045, 0.16)), birchMat);
  stock.position.set(0, -0.018, 0.13);
  stock.rotation.x = 0.16;
  root.add(stock);

  const fore = new THREE.Mesh(geo(new THREE.BoxGeometry(0.038, 0.028, 0.14)), birchMat);
  fore.position.set(0, -0.012, -0.17);
  root.add(fore);

  // Perforated barrel shroud + amber thermal coils
  const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 12)), darkMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.016, -0.26);
  root.add(barrel);

  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(geo(new THREE.TorusGeometry(0.018, 0.003, 6, 12)), steelMat);
    ring.position.set(0, 0.016, -0.16 - i * 0.032);
    root.add(ring);
    const coil = new THREE.Mesh(geo(new THREE.TorusGeometry(0.011, 0.002, 5, 10)), coilMat);
    coil.position.set(0, 0.016, -0.175 - i * 0.032);
    root.add(coil);
  }

  // Iconic PPSh-style 71-round drum magazine
  const drum = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.056, 0.056, 0.036, 18)), darkMat);
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0, -0.068, -0.09);
  root.add(drum);
  const drumRim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.044, 0.004, 6, 16)), steelMat);
  drumRim.position.set(0, -0.068, -0.108);
  root.add(drumRim);

  // Pistol grip
  const grip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.026, 0.075, 0.032)), birchMat);
  grip.position.set(0, -0.05, 0.025);
  grip.rotation.x = 0.26;
  root.add(grip);

  // Underbarrel tactical weapon flashlight housing
  const lightBody = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.012, 0.012, 0.075, 10)), darkMat);
  lightBody.rotation.x = Math.PI / 2;
  lightBody.position.set(0.022, -0.01, -0.26);
  root.add(lightBody);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.016, -0.40);
  root.add(muzzlePoint);

  const { flashMesh, flashLight } = makeMuzzleFlash(root, -0.41, 0.016, 1.0);
  disposables.push(flashMesh.geometry, flashMesh.material as THREE.Material);

  return {
    root,
    muzzlePoint,
    flashMesh,
    flashLight,
    setFlash(v: number) {
      const m = flashMesh.material as THREE.MeshBasicMaterial;
      flashMesh.visible = v > 0.02;
      m.opacity = v * 0.92;
      flashMesh.rotation.z += 0.7;
      flashLight.intensity = v * 10.0;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * KS-23 "VOSTOK" heavy 23mm Russian pump shotgun (found in Floor 1 chamber).
 */
export function buildVostokShotgun(): BuiltGunRig {
  const root = new THREE.Group();
  root.name = 'KS23_VOSTOK';
  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x565e68,
    metalness: 0.88,
    roughness: 0.28,
  });
  const cerakoteMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    metalness: 0.6,
    roughness: 0.45,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xff6218,
    emissive: 0x8a2400,
    emissiveIntensity: 0.6,
    metalness: 0.55,
    roughness: 0.3,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4e301d,
    roughness: 0.72,
    metalness: 0.05,
  });
  disposables.push(titaniumMat, cerakoteMat, orangeMat, woodMat);

  // Heavy receiver
  const rec = new THREE.Mesh(geo(new THREE.BoxGeometry(0.044, 0.058, 0.23)), cerakoteMat);
  rec.position.set(0, 0.012, -0.02);
  root.add(rec);

  // Heavy 23mm upper barrel + lower mag tube
  const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.017, 0.018, 0.38, 16)), titaniumMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.024, -0.32);
  root.add(barrel);

  const magTube = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 14)), cerakoteMat);
  magTube.rotation.x = Math.PI / 2;
  magTube.position.set(0, -0.011, -0.30);
  root.add(magTube);

  const tubeCap = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.0165, 0.0165, 0.022, 14)), orangeMat);
  tubeCap.rotation.x = Math.PI / 2;
  tubeCap.position.set(0, -0.011, -0.475);
  root.add(tubeCap);

  // Vented heatshield vents
  for (let i = 0; i < 6; i++) {
    const vent = new THREE.Mesh(geo(new THREE.BoxGeometry(0.026, 0.005, 0.024)), orangeMat);
    vent.position.set(0, 0.044, -0.18 - i * 0.045);
    root.add(vent);
  }

  // Sliding pump forend
  const pumpGroup = new THREE.Group();
  root.add(pumpGroup);
  const pumpCore = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.031, 0.032, 0.165, 14)), cerakoteMat);
  pumpCore.rotation.x = Math.PI / 2;
  pumpCore.position.set(0, -0.014, -0.29);
  pumpGroup.add(pumpCore);
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.Mesh(
      geo(new THREE.TorusGeometry(0.032, 0.003, 6, 14)),
      i === 0 || i === 6 ? orangeMat : titaniumMat,
    );
    rib.position.set(0, -0.014, -0.22 - i * 0.022);
    pumpGroup.add(rib);
  }

  // Stock & grip
  const stock = new THREE.Mesh(geo(new THREE.BoxGeometry(0.034, 0.06, 0.18)), woodMat);
  stock.position.set(0, -0.018, 0.16);
  stock.rotation.x = 0.15;
  root.add(stock);
  const grip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.028, 0.08, 0.034)), woodMat);
  grip.position.set(0, -0.048, 0.04);
  grip.rotation.x = 0.28;
  root.add(grip);

  // Holo ring sight
  const sightHood = new THREE.Mesh(geo(new THREE.BoxGeometry(0.036, 0.028, 0.034)), cerakoteMat);
  sightHood.position.set(0, 0.056, -0.02);
  root.add(sightHood);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.024, -0.52);
  root.add(muzzlePoint);

  const { flashMesh, flashLight } = makeMuzzleFlash(root, -0.53, 0.024, 1.65);
  disposables.push(flashMesh.geometry, flashMesh.material as THREE.Material);

  return {
    root,
    muzzlePoint,
    pumpGroup,
    flashMesh,
    flashLight,
    setFlash(v: number) {
      const m = flashMesh.material as THREE.MeshBasicMaterial;
      flashMesh.visible = v > 0.02;
      m.opacity = v * 0.96;
      flashMesh.rotation.z += 0.9;
      flashLight.intensity = v * 15.0;
    },
    setPumpOffset(zOffset: number) {
      pumpGroup.position.z = zOffset;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * AK-74M "MOLOT" heavy carbine (money-gated top tier in City mode).
 */
export function buildCarbine(): BuiltGunRig {
  const root = new THREE.Group();
  root.name = 'AK74M_MOLOT';
  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.85, roughness: 0.34 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.2, roughness: 0.72 });
  disposables.push(metalMat, polymerMat);

  const rec = new THREE.Mesh(geo(new THREE.BoxGeometry(0.038, 0.054, 0.24)), metalMat);
  rec.position.set(0, 0.01, -0.03);
  root.add(rec);
  const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.01, 0.011, 0.36, 12)), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.016, -0.32);
  root.add(barrel);
  const gasTube = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 10)), metalMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.032, -0.24);
  root.add(gasTube);
  const handguard = new THREE.Mesh(geo(new THREE.BoxGeometry(0.04, 0.044, 0.17)), polymerMat);
  handguard.position.set(0, 0.01, -0.23);
  root.add(handguard);
  const mag = new THREE.Mesh(geo(new THREE.BoxGeometry(0.028, 0.14, 0.052)), polymerMat);
  mag.position.set(0, -0.078, -0.09);
  mag.rotation.x = -0.24;
  root.add(mag);
  const stock = new THREE.Mesh(geo(new THREE.BoxGeometry(0.032, 0.055, 0.19)), polymerMat);
  stock.position.set(0, -0.012, 0.17);
  root.add(stock);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.016, -0.51);
  root.add(muzzlePoint);
  const { flashMesh, flashLight } = makeMuzzleFlash(root, -0.52, 0.016, 1.25);
  disposables.push(flashMesh.geometry, flashMesh.material as THREE.Material);

  return {
    root,
    muzzlePoint,
    flashMesh,
    flashLight,
    setFlash(v: number) {
      const m = flashMesh.material as THREE.MeshBasicMaterial;
      flashMesh.visible = v > 0.02;
      m.opacity = v * 0.94;
      flashMesh.rotation.z += 0.8;
      flashLight.intensity = v * 12.0;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Compact 9mm Pistol for secondary Sword + Pistol stance (drawn on LT/RMB, holstered on release).
 */
export function buildTacticalPistol(): BuiltGunRig {
  const root = new THREE.Group();
  root.name = 'PM9_PISTOL';
  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const slideMat = new THREE.MeshStandardMaterial({ color: 0x2d323a, metalness: 0.88, roughness: 0.3 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x16181c, metalness: 0.35, roughness: 0.65 });
  disposables.push(slideMat, frameMat);

  const slideGroup = new THREE.Group();
  root.add(slideGroup);
  const slide = new THREE.Mesh(geo(new THREE.BoxGeometry(0.026, 0.028, 0.165)), slideMat);
  slide.position.set(0, 0.02, -0.045);
  slideGroup.add(slide);

  const frame = new THREE.Mesh(geo(new THREE.BoxGeometry(0.024, 0.022, 0.15)), frameMat);
  frame.position.set(0, 0.0, -0.035);
  root.add(frame);

  const grip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.024, 0.088, 0.036)), frameMat);
  grip.position.set(0, -0.046, 0.015);
  grip.rotation.x = 0.24;
  root.add(grip);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, -0.135);
  root.add(muzzlePoint);
  const { flashMesh, flashLight } = makeMuzzleFlash(root, -0.145, 0.02, 0.72);
  disposables.push(flashMesh.geometry, flashMesh.material as THREE.Material);

  return {
    root,
    muzzlePoint,
    slideGroup,
    flashMesh,
    flashLight,
    setFlash(v: number) {
      const m = flashMesh.material as THREE.MeshBasicMaterial;
      flashMesh.visible = v > 0.02;
      m.opacity = v * 0.9;
      slideGroup.position.z = v * 0.032;
      flashLight.intensity = v * 7.5;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface TacticalSwordRig {
  root: THREE.Group;
  bladeGroup: THREE.Group;
  tipAnchor: THREE.Object3D;
  midAnchor: THREE.Object3D;
  guardAnchor: THREE.Object3D;
  setSlashTrail: (intensity: number) => void;
  setBloodOnBlade: (amount01: number) => void;
  dispose: () => void;
}

/**
 * КЛИНОК Tactical Sword rig (imported directly from full-island-engine/src/fps/sword.ts).
 */
export function buildTacticalSword(): TacticalSwordRig {
  const root = new THREE.Group();
  root.name = 'TacticalKatana';
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const bladeSpineMat = new THREE.MeshPhysicalMaterial({
    color: 0xb8c2ce,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.35,
  });
  const bladeEdgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef4fa,
    metalness: 0.99,
    roughness: 0.08,
    clearcoat: 0.5,
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.72,
    roughness: 0.36,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x8e96a2,
    metalness: 0.92,
    roughness: 0.26,
  });
  const wrapMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    metalness: 0.06,
    roughness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xff5a10,
    metalness: 0.62,
    roughness: 0.28,
  });
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xdceeff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bloodOverlayMat = new THREE.MeshPhysicalMaterial({
    color: 0x45060b,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  disposables.push(
    bladeSpineMat,
    bladeEdgeMat,
    guardMat,
    collarMat,
    wrapMat,
    accentMat,
    trailMat,
    bloodOverlayMat,
  );

  const bladeGroup = new THREE.Group();
  root.add(bladeGroup);

  const segs = 24;
  const positions: number[] = [];
  const indices: number[] = [];
  const ringPts = 5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = 0.018 + t * 0.785;
    const curveZ = t * t * 0.044;
    let width = THREE.MathUtils.lerp(0.031, 0.023, t);
    let halfThick = THREE.MathUtils.lerp(0.0044, 0.0024, t);
    if (t > 0.86) {
      const taper = Math.pow(1 - (t - 0.86) / 0.14, 0.72);
      width *= Math.max(0.02, taper);
      halfThick *= Math.max(0.05, taper);
    }
    const zSpine = curveZ + width * 0.42;
    const zRidge = curveZ + width * 0.12;
    const zEdge = curveZ - width * 0.58;
    const ring: Array<[number, number, number]> = [
      [0, y, zSpine],
      [halfThick, y, zRidge],
      [0, y, zEdge],
      [-halfThick, y, zRidge],
      [0, y, zSpine],
    ];
    for (let j = 0; j < ringPts; j++) {
      positions.push(ring[j][0], ring[j][1], ring[j][2]);
    }
  }
  for (let i = 0; i < segs; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < ringPts - 1; j++) {
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + j + 1;
      const d = rowA + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const bladeGeo = trackGeo(new THREE.BufferGeometry());
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bladeGeo.setIndex(indices);
  bladeGeo.computeVertexNormals();
  bladeGroup.add(new THREE.Mesh(bladeGeo, bladeSpineMat));

  const bloodMesh = new THREE.Mesh(bladeGeo, bloodOverlayMat);
  bloodMesh.scale.set(1.06, 1.0, 1.04);
  bladeGroup.add(bloodMesh);

  // Trail ribbon
  const trailPos: number[] = [];
  const trailIdx: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = 0.12 + t * 0.68;
    const zEdge = t * t * 0.044 - 0.018;
    const trailW = Math.sin(t * Math.PI) * 0.11 + t * 0.06;
    trailPos.push(0, y, zEdge, 0, y, zEdge + trailW);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2;
    const b = (i + 1) * 2;
    trailIdx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const trailGeo = trackGeo(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(trailPos, 3));
  trailGeo.setIndex(trailIdx);
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.visible = false;
  bladeGroup.add(trailMesh);

  const habaki = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0135, 0.026, 0.036)), collarMat);
  habaki.position.set(0, 0.016, -0.002);
  bladeGroup.add(habaki);

  const tsuba = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 8)), guardMat);
  tsuba.position.set(0, 0.004, 0);
  bladeGroup.add(tsuba);

  const seppa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.023, 0.0032, 0.036)), accentMat);
  seppa.position.set(0, -0.0055, 0);
  bladeGroup.add(seppa);

  const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0135, 0.0145, 0.24, 14)), wrapMat);
  hilt.position.set(0, -0.125, 0.002);
  bladeGroup.add(hilt);

  const tipAnchor = new THREE.Object3D();
  tipAnchor.position.set(0, 0.79, 0.02);
  bladeGroup.add(tipAnchor);
  const midAnchor = new THREE.Object3D();
  midAnchor.position.set(0, 0.42, 0);
  bladeGroup.add(midAnchor);
  const guardAnchor = new THREE.Object3D();
  guardAnchor.position.set(0, 0.03, -0.015);
  bladeGroup.add(guardAnchor);

  return {
    root,
    bladeGroup,
    tipAnchor,
    midAnchor,
    guardAnchor,
    setSlashTrail(intensity: number) {
      const v = THREE.MathUtils.clamp(intensity, 0, 1);
      trailMesh.visible = v > 0.02;
      trailMat.opacity = v * 0.48;
    },
    setBloodOnBlade(amount01: number) {
      bloodOverlayMat.opacity = THREE.MathUtils.clamp(amount01, 0, 0.85);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
