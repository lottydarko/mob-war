export interface MazeNode {
  id: string;
  kind: 'corridor' | 'wide_room' | 'vostok_chamber' | 'pitch_black' | 'elevator_room';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  dir: 'N' | 'S' | 'E' | 'W';
  hasGate?: boolean;
  gateGroupId?: string;
  gateAxis?: 'X' | 'Z';
  gatePos?: number; // world X or Z coordinate of gate plane
  spawns: Array<{
    type: 'zombie' | 'sprinter' | 'shooter' | 'shadow_walker';
    x: number;
    z: number;
    gateGroupId?: string;
  }>;
  pillars: Array<{ x: number; z: number; w: number; d: number; h: number }>;
  lampPos?: { x: number; y: number; z: number; color: number; intensity: number };
}

export interface MazeFloorLayout {
  floorNumber: number;
  seed: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
  spawnYaw: number;
  vostokPickupPos: { x: number; y: number; z: number } | null;
  elevatorBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    doorZ: number;
    doorAxis: 'Z';
    centerX: number;
    centerZ: number;
  };
  nodes: MazeNode[];
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a strict 1-way serpentine maze floor with:
 * - Zero branches, zero shortcuts
 * - Width rhythm: tight wall-run corridors <-> wide gunfight rooms
 * - Locked gates bound to enemy packs
 * - Designated pitch-black Shadow Walker zones
 * - Floor 1 VOSTOK chamber
 * - Last-room elevator
 */
export function generateMazeFloor(floorNumber: number, seed: number): MazeFloorLayout {
  const rng = makeRng(seed + floorNumber * 7919);
  const flipX = floorNumber % 2 === 0 ? -1 : 1;
  const nodes: MazeNode[] = [];

  // Helper to push connected axis-aligned boxes along a serpentine path
  // Floor 1 goes: N -> E -> N(wide1) -> N(vostok) -> W(pitch_black) -> N(wide2) -> N(elevator)
  // Floor 2 flips East/West serpentine with denser hordes & pitch-black zones.
  const cw = 3.6; // tight wall-runnable / grab-range corridor width
  const ch = 3.8; // ceiling height in corridors
  const rh = 5.4; // ceiling height in wide gunfight rooms

  let curX = 0;
  let curZ = 0;

  // Node 0: Entry corridor heading North (-Z)
  nodes.push({
    id: 'n0_entry',
    kind: 'corridor',
    minX: curX - cw / 2,
    maxX: curX + cw / 2,
    minZ: curZ - 16,
    maxZ: curZ + 2,
    height: ch,
    dir: 'N',
    lampPos: { x: curX, y: ch - 0.3, z: curZ - 2, color: 0xffaa66, intensity: 0.9 },
    pillars: [],
    spawns: [
      { type: 'zombie', x: curX - 0.5, z: curZ - 9 },
      { type: 'zombie', x: curX + 0.6, z: curZ - 12 },
      { type: 'sprinter', x: curX, z: curZ - 14.5 },
    ],
  });
  curZ -= 16;

  // Node 1: Serpentine turn East/West with Gate 1 cutting the corridor
  const turn1Sign = 1 * flipX;
  const seg1Len = 15;
  const n1MinX = turn1Sign > 0 ? curX - cw / 2 : curX - seg1Len;
  const n1MaxX = turn1Sign > 0 ? curX + seg1Len : curX + cw / 2;
  const gate1X = curX + turn1Sign * 11.5;
  nodes.push({
    id: 'n1_gate1_corridor',
    kind: 'corridor',
    minX: n1MinX,
    maxX: n1MaxX,
    minZ: curZ - cw,
    maxZ: curZ,
    height: ch,
    dir: turn1Sign > 0 ? 'E' : 'W',
    hasGate: true,
    gateGroupId: `f${floorNumber}_gate_1`,
    gateAxis: 'X',
    gatePos: gate1X,
    lampPos: { x: gate1X - turn1Sign * 1.4, y: ch - 0.35, z: curZ - cw / 2, color: 0xff2a1e, intensity: 1.4 },
    pillars: [],
    spawns: [
      { type: 'zombie', x: curX + turn1Sign * 5.5, z: curZ - cw * 0.35, gateGroupId: `f${floorNumber}_gate_1` },
      { type: 'zombie', x: curX + turn1Sign * 7.5, z: curZ - cw * 0.65, gateGroupId: `f${floorNumber}_gate_1` },
      { type: 'sprinter', x: curX + turn1Sign * 9.5, z: curZ - cw * 0.5, gateGroupId: `f${floorNumber}_gate_1` },
      { type: 'zombie', x: curX + turn1Sign * 8.5, z: curZ - cw * 0.4, gateGroupId: `f${floorNumber}_gate_1` },
    ],
  });
  curX = turn1Sign > 0 ? n1MaxX - cw / 2 : n1MinX + cw / 2;
  curZ -= cw;

  // Node 2: Wide Gunfight Room 1 (Shooters hold far side while Zombies flood in!)
  const w1 = 15;
  const d1 = 15;
  const w1MinX = curX - w1 / 2;
  const w1MaxX = curX + w1 / 2;
  const w1MinZ = curZ - d1;
  const w1MaxZ = curZ;
  const w1Spawns: MazeNode['spawns'] = [
    { type: 'shooter', x: curX - 4.5, z: w1MinZ + 2.4, gateGroupId: `f${floorNumber}_gate_2` },
    { type: 'shooter', x: curX + 4.5, z: w1MinZ + 2.4, gateGroupId: `f${floorNumber}_gate_2` },
    { type: 'shooter', x: curX, z: w1MinZ + 3.2, gateGroupId: `f${floorNumber}_gate_2` },
    { type: 'zombie', x: curX - 3.5, z: w1MaxZ - 5.5, gateGroupId: `f${floorNumber}_gate_2` },
    { type: 'zombie', x: curX + 3.5, z: w1MaxZ - 6.0, gateGroupId: `f${floorNumber}_gate_2` },
    { type: 'sprinter', x: curX - 1.5, z: w1MinZ + 6.5, gateGroupId: `f${floorNumber}_gate_2` },
    { type: 'zombie', x: curX + 2.0, z: w1MinZ + 7.5, gateGroupId: `f${floorNumber}_gate_2` },
  ];
  if (floorNumber >= 2) {
    w1Spawns.push(
      { type: 'shooter', x: curX - 5.2, z: w1MinZ + 5.0, gateGroupId: `f${floorNumber}_gate_2` },
      { type: 'sprinter', x: curX + 1.0, z: w1MinZ + 5.0, gateGroupId: `f${floorNumber}_gate_2` },
    );
  }
  nodes.push({
    id: 'n2_wide_room_1',
    kind: 'wide_room',
    minX: w1MinX,
    maxX: w1MaxX,
    minZ: w1MinZ,
    maxZ: w1MaxZ,
    height: rh,
    dir: 'N',
    lampPos: { x: curX, y: rh - 0.5, z: (w1MinZ + w1MaxZ) / 2, color: 0x8bb8cc, intensity: 3.4 },
    pillars: [
      { x: curX - 3.8, z: (w1MinZ + w1MaxZ) / 2 - 1, w: 1.3, d: 1.3, h: rh },
      { x: curX + 3.8, z: (w1MinZ + w1MaxZ) / 2 - 1, w: 1.3, d: 1.3, h: rh },
      { x: curX - 2.2, z: w1MinZ + 5.2, w: 1.6, d: 0.9, h: 1.15 },
      { x: curX + 2.2, z: w1MinZ + 5.2, w: 1.6, d: 0.9, h: 1.15 },
    ],
    spawns: w1Spawns,
  });
  curZ = w1MinZ;

  // Node 3: Tightens into VOSTOK Chamber + Gate 2
  const vostokPos = floorNumber === 1 ? { x: curX, y: 0.95, z: curZ - 4.5 } : null;
  nodes.push({
    id: 'n3_vostok_corridor',
    kind: floorNumber === 1 ? 'vostok_chamber' : 'corridor',
    minX: curX - cw / 2,
    maxX: curX + cw / 2,
    minZ: curZ - 12,
    maxZ: curZ,
    height: ch,
    dir: 'N',
    hasGate: true,
    gateGroupId: `f${floorNumber}_gate_2`,
    gateAxis: 'Z',
    gatePos: curZ - 10.5,
    lampPos: floorNumber === 1
      ? { x: curX, y: ch - 0.35, z: curZ - 4.5, color: 0xffb347, intensity: 2.0 }
      : { x: curX, y: ch - 0.35, z: curZ - 8.5, color: 0xff2a1e, intensity: 1.3 },
    pillars: floorNumber === 1 ? [{ x: curX, z: curZ - 4.5, w: 0.9, d: 0.9, h: 0.85 }] : [],
    spawns: [],
  });
  curZ -= 12;

  // Node 4: Pitch-Black Zone with Shadow Walkers (West/East serpentine turn)
  const turn2Sign = -1 * flipX;
  const seg4Len = 18;
  const n4MinX = turn2Sign > 0 ? curX - cw / 2 : curX - seg4Len;
  const n4MaxX = turn2Sign > 0 ? curX + seg4Len : curX + cw / 2;
  const gate3X = curX + turn2Sign * 15.0;
  nodes.push({
    id: 'n4_pitch_black',
    kind: 'pitch_black',
    minX: n4MinX,
    maxX: n4MaxX,
    minZ: curZ - cw,
    maxZ: curZ,
    height: ch,
    dir: turn2Sign > 0 ? 'E' : 'W',
    hasGate: true,
    gateGroupId: `f${floorNumber}_gate_3`,
    gateAxis: 'X',
    gatePos: gate3X,
    // ZERO overhead lamp in pitch_black zone — weapon light & glowing red walker eyes rule!
    pillars: [],
    spawns: [
      { type: 'shadow_walker', x: curX + turn2Sign * 5.5, z: curZ - cw * 0.5, gateGroupId: `f${floorNumber}_gate_3` },
      { type: 'shadow_walker', x: curX + turn2Sign * 9.5, z: curZ - cw * 0.35, gateGroupId: `f${floorNumber}_gate_3` },
      { type: 'shadow_walker', x: curX + turn2Sign * 12.5, z: curZ - cw * 0.65, gateGroupId: `f${floorNumber}_gate_3` },
      ...(floorNumber >= 2
        ? [{ type: 'shadow_walker' as const, x: curX + turn2Sign * 7.5, z: curZ - cw * 0.7, gateGroupId: `f${floorNumber}_gate_3` }]
        : []),
    ],
  });
  curX = turn2Sign > 0 ? n4MaxX - cw / 2 : n4MinX + cw / 2;
  curZ -= cw;

  // Node 5: Wall-run sprint corridor heading North into Wide Room 2
  nodes.push({
    id: 'n5_wallrun_corridor',
    kind: 'corridor',
    minX: curX - cw / 2,
    maxX: curX + cw / 2,
    minZ: curZ - 14,
    maxZ: curZ,
    height: ch,
    dir: 'N',
    lampPos: { x: curX, y: ch - 0.35, z: curZ - 7, color: 0x99aabb, intensity: 0.65 },
    pillars: [],
    spawns: [
      { type: 'zombie', x: curX - 0.5, z: curZ - 6 },
      { type: 'sprinter', x: curX + 0.5, z: curZ - 11 },
    ],
  });
  curZ -= 14;

  // Node 6: Wide Gunfight Room 2 (Final Horde + Shooters + Final Gate)
  const w2 = 16;
  const d2 = 16;
  const w2MinX = curX - w2 / 2;
  const w2MaxX = curX + w2 / 2;
  const w2MinZ = curZ - d2;
  const w2MaxZ = curZ;
  const w2Spawns: MazeNode['spawns'] = [
    { type: 'shooter', x: curX - 5.2, z: w2MinZ + 2.2, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'shooter', x: curX + 5.2, z: w2MinZ + 2.2, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'shooter', x: curX, z: w2MinZ + 2.6, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'zombie', x: curX - 4.0, z: w2MaxZ - 5.0, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'zombie', x: curX + 4.0, z: w2MaxZ - 5.0, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'sprinter', x: curX - 2.0, z: w2MinZ + 7.5, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'sprinter', x: curX + 2.0, z: w2MinZ + 7.5, gateGroupId: `f${floorNumber}_gate_final` },
    { type: 'zombie', x: curX, z: w2MinZ + 9.0, gateGroupId: `f${floorNumber}_gate_final` },
  ];
  nodes.push({
    id: 'n6_wide_room_2',
    kind: 'wide_room',
    minX: w2MinX,
    maxX: w2MaxX,
    minZ: w2MinZ,
    maxZ: w2MaxZ,
    height: rh,
    dir: 'N',
    lampPos: { x: curX, y: rh - 0.5, z: (w2MinZ + w2MaxZ) / 2, color: 0xc28a70, intensity: 1.0 },
    pillars: [
      { x: curX - 4.2, z: (w2MinZ + w2MaxZ) / 2, w: 1.4, d: 1.4, h: rh },
      { x: curX + 4.2, z: (w2MinZ + w2MaxZ) / 2, w: 1.4, d: 1.4, h: rh },
      { x: curX, z: w2MinZ + 4.8, w: 2.2, d: 0.9, h: 1.15 },
    ],
    spawns: w2Spawns,
  });
  curZ = w2MinZ;

  // Node 7: Final Gate corridor -> Last Room containing the Elevator
  const lastRoomMinZ = curZ - 14;
  nodes.push({
    id: 'n7_elevator_room',
    kind: 'elevator_room',
    minX: curX - 4.2,
    maxX: curX + 4.2,
    minZ: lastRoomMinZ,
    maxZ: curZ,
    height: 4.4,
    dir: 'N',
    hasGate: true,
    gateGroupId: `f${floorNumber}_gate_final`,
    gateAxis: 'Z',
    gatePos: curZ - 1.4,
    lampPos: { x: curX, y: 4.0, z: lastRoomMinZ + 4.5, color: 0xddeeff, intensity: 1.4 },
    pillars: [],
    spawns: [],
  });

  const elevDoorZ = lastRoomMinZ + 2.8;
  void rng();

  return {
    floorNumber,
    seed,
    spawnX: 0,
    spawnY: 0,
    spawnZ: 0,
    spawnYaw: 0,
    vostokPickupPos: vostokPos,
    elevatorBounds: {
      minX: curX - 1.65,
      maxX: curX + 1.65,
      minZ: lastRoomMinZ + 0.35,
      maxZ: elevDoorZ,
      doorZ: elevDoorZ,
      doorAxis: 'Z',
      centerX: curX,
      centerZ: (lastRoomMinZ + 0.35 + elevDoorZ) * 0.5,
    },
    nodes,
  };
}
