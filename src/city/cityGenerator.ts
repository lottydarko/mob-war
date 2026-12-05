import * as THREE from 'three';
import type { CollisionWorld } from '../shared/physics';

export interface CityTerritory {
  id: string;
  name: string;
  landmarkType: 'warehouse' | 'tower';
  centerX: number;
  centerZ: number;
  state: 'hostile' | 'controlled';
  beaconMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight;
}

export interface CityBuildResult {
  group: THREE.Group;
  territories: CityTerritory[];
  towerBeacon: THREE.Group;
  groundTrains: THREE.Group[];
  skyTrain: THREE.Group;
  flyingTraffic: THREE.InstancedMesh;
  marketCenter: THREE.Vector3;
  garageSpawn: { x: number; y: number; z: number; yaw: number };
  teamVehicleSpawn: { x: number; y: number; z: number; yaw: number };
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function makeNeonSignTexture(title: string, bg: string, fg: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = fg;
  ctx.font = 'bold 48px Courier New, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 80);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWindowGridTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 12; y < 248; y += 28) {
    for (let x = 12; x < 248; x += 28) {
      const lit = ((x * 13 + y * 29) % 10) > 3;
      ctx.fillStyle = lit ? (((x + y) % 3 === 0) ? '#ffb95c' : '#ff6b42') : '#0b0d10';
      ctx.fillRect(x, y, 16, 18);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Builds Game Two — The Round Desert Casino Grid City:
 * - Circular ring wall & desert outside
 * - Strict 3D grid of streets, trashed fight alleys, casino neon
 * - Central Tower with sweeping rotating beacon
 * - 2 Floating City Slabs with finished undersides & Night Market level + spiral Inner Highway
 * - Кольцевая oval trains + spiral Sky Train + flying hover traffic
 * - Enterable Warehouses & Towers (real interiors) + Cozy Garage
 * - Abandoned/blown-up cars & dumpsters as real street cover
 */
export function buildGridCity(scene: THREE.Scene, col: CollisionWorld): CityBuildResult {
  const group = new THREE.Group();
  group.name = 'GridCityWorld';
  scene.add(group);

  const disposables: Array<{ dispose: () => void }> = [];
  const winTex = makeWindowGridTexture();
  disposables.push(winTex);

  const desertMat = new THREE.MeshStandardMaterial({ color: 0x3a2920, roughness: 0.95 });
  const streetMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.82, metalness: 0.12 });
  const buildingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: winTex,
    emissive: 0xffaa60,
    emissiveMap: winTex,
    emissiveIntensity: 0.45,
    roughness: 0.72,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b424b, metalness: 0.72, roughness: 0.4 });
  const burntHulkMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.92, metalness: 0.35 });
  const dumpsterMat = new THREE.MeshStandardMaterial({ color: 0x233b2a, roughness: 0.78 });
  disposables.push(desertMat, streetMat, buildingMat, concreteMat, steelMat, burntHulkMat, dumpsterMat);

  const CITY_R = 165;

  // 1. Desert floor outside + City grid asphalt inside ring
  const desertFloor = new THREE.Mesh(new THREE.CircleGeometry(420, 48), desertMat);
  desertFloor.rotation.x = -Math.PI / 2;
  desertFloor.position.y = -0.05;
  group.add(desertFloor);

  const cityGround = new THREE.Mesh(new THREE.CircleGeometry(CITY_R, 48), streetMat);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = 0;
  group.add(cityGround);

  // Ring perimeter wall
  const segs = 32;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const wx = Math.cos(a) * CITY_R;
    const wz = Math.sin(a) * CITY_R;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(34, 8, 3), concreteMat);
    wall.position.set(wx, 4, wz);
    wall.rotation.y = -a + Math.PI / 2;
    group.add(wall);
    col.addBox({
      id: `city_ring_${i}`,
      minX: wx - 5,
      maxX: wx + 5,
      minY: 0,
      maxY: 8,
      minZ: wz - 5,
      maxZ: wz + 5,
    });
  }

  // 2. Central Tower (0, 0) piercing all floating slabs + rotating beacon!
  const towerH = 92;
  const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11, towerH, 12), buildingMat);
  towerBody.position.set(0, towerH / 2, 0);
  group.add(towerBody);
  col.addBox({ id: 'central_tower', minX: -9, maxX: 9, minY: 0, maxY: towerH, minZ: -9, maxZ: 9 });

  const towerBeacon = new THREE.Group();
  towerBeacon.position.set(0, towerH + 2, 0);
  group.add(towerBeacon);
  const beaconBulb = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffaa44 }),
  );
  towerBeacon.add(beaconBulb);
  const beaconBeam = new THREE.Mesh(
    new THREE.ConeGeometry(8, 55, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffbb66,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconBeam.rotation.z = Math.PI / 2;
  beaconBeam.position.x = 27;
  towerBeacon.add(beaconBeam);

  // Spiraling Inner Highway wrapped around the Central Tower
  for (let i = 0; i < 48; i++) {
    const t = i / 48;
    const ang = t * Math.PI * 4;
    const r = 16.5;
    const y = 1.5 + t * 54;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 6.2), concreteMat);
    seg.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
    seg.rotation.y = -ang;
    group.add(seg);
  }

  // 3. Two Floating City Slabs with finished mechanical undersides + Night Market
  const buildFloatingSlab = (cx: number, y: number, cz: number, w: number, d: number, isMarket: boolean) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), concreteMat);
    slab.position.set(cx, y - 1.1, cz);
    group.add(slab);
    col.addBox({
      id: `slab_${y}`,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: y - 2.2,
      maxY: y,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });

    // Finished mechanical underside: pipes + glowing antigrav emitters!
    const underGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 1.8, 0.8, 12),
      new THREE.MeshBasicMaterial({ color: 0x22aaff }),
    );
    underGlow.position.set(cx, y - 2.6, cz);
    group.add(underGlow);

    for (let pi = -2; pi <= 2; pi++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, w * 0.85, 8), steelMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(cx, y - 2.5, cz + pi * 5);
      group.add(pipe);
    }

    // Landing pad markings on slab
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 3.8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb830, side: THREE.DoubleSide }),
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(cx - w * 0.28, y + 0.04, cz);
    group.add(padRing);

    if (isMarket) {
      // Night market stalls & warm string lights (emissive glow, Chromebook 60fps!)
      for (let s = -2; s <= 2; s++) {
        const stall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 3.2), concreteMat);
        stall.position.set(cx + s * 6.5, y + 1.4, cz + 6);
        group.add(stall);
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(4.6, 0.25, 3.8),
          new THREE.MeshBasicMaterial({ color: s % 2 === 0 ? 0xff4c2e : 0xffbe38 }),
        );
        awning.position.set(cx + s * 6.5, y + 3.0, cz + 6);
        group.add(awning);
      }
    }
  };
  buildFloatingSlab(34, 26, -34, 38, 38, false);
  buildFloatingSlab(-36, 52, 32, 42, 42, true);
  const marketCenter = new THREE.Vector3(-36, 52, 32);

  // 4. Grid City Blocks, Neon Casino Signs, Enterable Warehouses & Towers, Street Cover
  const territories: CityTerritory[] = [];
  const signDefs: Array<{ text: string; bg: string; fg: string }> = [
    { text: 'КАЗИНО ЗВЕЗДА', bg: '#160418', fg: '#ff4ad8' },
    { text: 'ОТЕЛЬ ПУСТЫНЯ', bg: '#180c04', fg: '#ff962a' },
    { text: 'РУЛЕТКА · 24/7', bg: '#04141c', fg: '#2ee6ff' },
    { text: 'СКЛАД · ВОСТОК', bg: '#141008', fg: '#ffd048' },
  ];

  const territorySeeds: Array<{
    id: string;
    name: string;
    landmarkType: 'warehouse' | 'tower';
    x: number;
    z: number;
  }> = [
    { id: 't_star_warehouse', name: 'ЗВЕЗДА СКЛАД', landmarkType: 'warehouse', x: 46, z: -46 },
    { id: 't_desert_tower', name: 'ОТЕЛЬ БАШНЯ', landmarkType: 'tower', x: -46, z: -46 },
    { id: 't_south_depot', name: 'ЮЖНЫЙ АНГАР', landmarkType: 'warehouse', x: 46, z: 46 },
    { id: 't_west_spires', name: 'ЗАПАД БАШНЯ', landmarkType: 'tower', x: -46, z: 46 },
    { id: 't_north_yard', name: 'СЕВЕРНЫЙ ДВОР', landmarkType: 'warehouse', x: 0, z: -92 },
    { id: 't_south_casino', name: 'КАЗИНО ЮГ', landmarkType: 'tower', x: 0, z: 92 },
  ];

  // Enterable Warehouse & Tower helper (real walkable interiors with doorway & stairs/crates!)
  const buildEnterableLandmark = (t: (typeof territorySeeds)[number], idx: number) => {
    const w = t.landmarkType === 'warehouse' ? 20 : 14;
    const d = t.landmarkType === 'warehouse' ? 20 : 14;
    const h = t.landmarkType === 'warehouse' ? 7.5 : 18;
    const cx = t.x;
    const cz = t.z;

    // Floor inside
    const fMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), steelMat);
    fMesh.position.set(cx, 0.1, cz);
    group.add(fMesh);

    // 4 walls with wide open doorway on South side (+Z)
    const wallT = 0.6;
    const addW = (id: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), concreteMat);
      m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      group.add(m);
      col.addBox({ id, minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 });
    };
    addW(`${t.id}_N`, cx - w / 2, cx + w / 2, 0, h, cz - d / 2, cz - d / 2 + wallT);
    addW(`${t.id}_W`, cx - w / 2, cx - w / 2 + wallT, 0, h, cz - d / 2, cz + d / 2);
    addW(`${t.id}_E`, cx + w / 2 - wallT, cx + w / 2, 0, h, cz - d / 2, cz + d / 2);
    // South wall split for 5m doorway
    addW(`${t.id}_SL`, cx - w / 2, cx - 2.6, 0, h, cz + d / 2 - wallT, cz + d / 2);
    addW(`${t.id}_SR`, cx + 2.6, cx + w / 2, 0, h, cz + d / 2 - wallT, cz + d / 2);
    // Roof
    addW(`${t.id}_R`, cx - w / 2, cx + w / 2, h, h + 0.5, cz - d / 2, cz + d / 2);

    // Interior crates & upper balcony/ramp for Tower
    addW(`${t.id}_crate1`, cx - 3, cx - 1, 0, 1.4, cz - 2, cz);
    addW(`${t.id}_crate2`, cx + 1.5, cx + 3.5, 0, 1.4, cz + 1, cz + 3);
    if (t.landmarkType === 'tower') {
      // Interior 2nd floor + ramp
      addW(`${t.id}_f2`, cx - w / 2 + 1, cx + w / 2 - 1, 4.2, 4.5, cz - d / 2 + 1, cz + 1);
    }

    // Neon sign on facade
    const sDef = signDefs[idx % signDefs.length];
    const sTex = makeNeonSignTexture(t.name, sDef.bg, sDef.fg);
    disposables.push(sTex);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 2.2),
      new THREE.MeshBasicMaterial({ map: sTex }),
    );
    sign.position.set(cx, h - 1.6, cz + d / 2 + 0.12);
    group.add(sign);

    // Territory beacon (red = hostile, green = controlled — emissive + bloom, zero per-beacon PointLight cost!)
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2818 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), beaconMat);
    beacon.position.set(cx, h + 1.6, cz);
    group.add(beacon);
    const beaconLight = new THREE.PointLight(0xff2818, 0, 1, 1); // disabled by default for Chromebook 60fps
    disposables.push(beaconMat);

    territories.push({
      id: t.id,
      name: t.name,
      landmarkType: t.landmarkType,
      centerX: cx,
      centerZ: cz,
      state: 'hostile',
      beaconMat,
      beaconLight,
    });
  };

  territorySeeds.forEach((t, i) => buildEnterableLandmark(t, i));

  const cachedSignMats = signDefs.map((sd) => {
    const st = makeNeonSignTexture(sd.text, sd.bg, sd.fg);
    const smat = new THREE.MeshBasicMaterial({ map: st });
    disposables.push(st, smat);
    return smat;
  });

  // Decorative/Cover City Blocks on grid (leaving wide street lanes & trashed fight alleys!)
  const blockCoords = [-92, -46, 46, 92];
  for (const bx of blockCoords) {
    for (const bz of blockCoords) {
      // Skip territory footprints
      if (territorySeeds.some((t) => Math.hypot(t.x - bx, t.z - bz) < 22)) continue;
      if (Math.hypot(bx, bz) > CITY_R - 20) continue;

      const h = 10 + ((Math.abs(bx * 7 + bz * 11)) % 18);
      // Split each block with a narrow fight alley!
      const leftH = h;
      const rightH = h * 0.75;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(9, leftH, 18), buildingMat);
      b1.position.set(bx - 6.5, leftH / 2, bz);
      group.add(b1);
      col.addBox({ id: `blk1_${bx}_${bz}`, minX: bx - 11, maxX: bx - 2, minY: 0, maxY: leftH, minZ: bz - 9, maxZ: bz + 9 });

      const b2 = new THREE.Mesh(new THREE.BoxGeometry(9, rightH, 18), buildingMat);
      b2.position.set(bx + 6.5, rightH / 2, bz);
      group.add(b2);
      col.addBox({ id: `blk2_${bx}_${bz}`, minX: bx + 2, maxX: bx + 11, minY: 0, maxY: rightH, minZ: bz - 9, maxZ: bz + 9 });

      const sm = new THREE.Mesh(
        new THREE.PlaneGeometry(7.5, 1.9),
        cachedSignMats[Math.abs(bx + bz) % cachedSignMats.length],
      );
      sm.position.set(bx - 6.5, 5.5, bz + 9.1);
      group.add(sm);
    }
  }

  // Street Tactical Cover: Abandoned / Blown-up Cars & Dumpsters
  const coverSpots: Array<[number, number, 'car_hulk' | 'dumpster']> = [
    [16, -24, 'car_hulk'],
    [-18, -24, 'dumpster'],
    [24, 18, 'car_hulk'],
    [-26, 22, 'car_hulk'],
    [32, -32, 'dumpster'],
    [-32, -32, 'car_hulk'],
    [0, -48, 'car_hulk'],
    [0, 48, 'dumpster'],
  ];
  for (let i = 0; i < coverSpots.length; i++) {
    const [cx, cz, kind] = coverSpots[i];
    if (kind === 'car_hulk') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 4.2), burntHulkMat);
      hull.position.set(cx, 0.52, cz);
      hull.rotation.y = (i % 3) * 0.4;
      group.add(hull);
      col.addBox({ id: `hulk_${i}`, minX: cx - 1.2, maxX: cx + 1.2, minY: 0, maxY: 1.2, minZ: cz - 1.8, maxZ: cz + 1.8 });
    } else {
      const dump = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 1.5), dumpsterMat);
      dump.position.set(cx, 0.67, cz);
      group.add(dump);
      col.addBox({ id: `dump_${i}`, minX: cx - 1.1, maxX: cx + 1.1, minY: 0, maxY: 1.35, minZ: cz - 0.8, maxZ: cz + 0.8 });
    }
  }

  // 5. The Cozy Garage near the Tower (player car starting bay)
  const gx = -22;
  const gz = 24;
  const gFloor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.16, 12), steelMat);
  gFloor.position.set(gx, 0.08, gz);
  group.add(gFloor);
  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.3, 12.5), concreteMat);
  gRoof.position.set(gx, 4.4, gz);
  group.add(gRoof);
  const gBack = new THREE.Mesh(new THREE.BoxGeometry(10, 4.4, 0.4), concreteMat);
  gBack.position.set(gx, 2.2, gz + 6);
  group.add(gBack);
  col.addBox({ id: 'garage_back', minX: gx - 5, maxX: gx + 5, minY: 0, maxY: 4.4, minZ: gz + 5.8, maxZ: gz + 6.2 });
  // Warm dusk hemisphere bounce + single cozy Garage lamp (Chromebook 60fps light budget)
  const cityHemi = new THREE.HemisphereLight(0x8870a8, 0x3b2c26, 0.85);
  group.add(cityHemi);

  const garageLight = new THREE.PointLight(0xffb45a, 4.5, 28, 1.3);
  garageLight.position.set(gx, 3.8, gz);
  group.add(garageLight);

  // Glowing streetlamp fixtures (emissive orbs, zero extra PointLight shader loops!)
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffc878 });
  disposables.push(lampBulbMat);
  const streetLampPositions: Array<[number, number]> = [
    [-12, 16],
    [18, 0],
    [46, -30],
    [-46, -30],
    [46, 30],
    [-46, 30],
  ];
  for (const [lx, lz] of streetLampPositions) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lampBulbMat);
    orb.position.set(lx, 7.2, lz);
    group.add(orb);
  }

  // 6. Кольцевая Oval Trains (2 opposing) + Spiral Sky Train + Flying Traffic
  const groundTrains: THREE.Group[] = [];
  const trainMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, emissive: 0xff9a3a, emissiveIntensity: 0.35 });
  disposables.push(trainMat);
  for (let t = 0; t < 2; t++) {
    const tr = new THREE.Group();
    for (let c = 0; c < 3; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 9.5), trainMat);
      car.position.z = c * 10.5;
      tr.add(car);
    }
    group.add(tr);
    groundTrains.push(tr);
  }

  const skyTrain = new THREE.Group();
  for (let c = 0; c < 2; c++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 8.5), trainMat);
    car.position.z = c * 9.5;
    skyTrain.add(car);
  }
  group.add(skyTrain);

  const trafficCount = 36;
  const trafficGeo = new THREE.BoxGeometry(1.8, 0.75, 4.0);
  const trafficMat = new THREE.MeshBasicMaterial({ color: 0xffaa55 });
  disposables.push(trafficGeo, trafficMat);
  const flyingTraffic = new THREE.InstancedMesh(trafficGeo, trafficMat, trafficCount);
  group.add(flyingTraffic);
  const dummy = new THREE.Object3D();

  return {
    group,
    territories,
    towerBeacon,
    groundTrains,
    skyTrain,
    flyingTraffic,
    marketCenter,
    garageSpawn: { x: gx, y: 0.45, z: gz, yaw: 0 },
    teamVehicleSpawn: { x: gx + 9.5, y: 0.45, z: gz - 7, yaw: 0.28 },
    update(dt: number, elapsed: number) {
      towerBeacon.rotation.y += dt * 0.55;

      // 2 opposing Кольцевая oval trains
      for (let t = 0; t < groundTrains.length; t++) {
        const dir = t === 0 ? 1 : -1;
        const ang = elapsed * 0.28 * dir + t * Math.PI;
        const rx = 68;
        const rz = 56;
        const px = Math.cos(ang) * rx;
        const pz = Math.sin(ang) * rz;
        groundTrains[t].position.set(px, 1.8, pz);
        groundTrains[t].rotation.y = -ang + (dir > 0 ? 0 : Math.PI);
      }

      // Spiral Sky Train climbing Tower
      const sPhase = (elapsed * 0.08) % 1;
      const sTri = sPhase < 0.5 ? sPhase * 2 : 2 - sPhase * 2;
      const sAng = sTri * Math.PI * 4;
      const sR = 22;
      skyTrain.position.set(Math.cos(sAng) * sR, 4 + sTri * 50, Math.sin(sAng) * sR);
      skyTrain.rotation.y = -sAng;

      // Flying hover traffic streams
      for (let i = 0; i < trafficCount; i++) {
        const laneY = 14 + (i % 4) * 14;
        const rad = 32 + (i % 6) * 18;
        const ang = elapsed * (0.22 + (i % 3) * 0.08) + i * 0.45;
        dummy.position.set(Math.cos(ang) * rad, laneY, Math.sin(ang) * rad);
        dummy.rotation.set(0, -ang, 0);
        dummy.updateMatrix();
        flyingTraffic.setMatrixAt(i, dummy.matrix);
      }
      flyingTraffic.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
