import * as THREE from 'three';
import type { CollisionWorld } from '../shared/physics';
import { createConcreteWallTextures, createRivetedSteelTextures } from '../shared/textures';
import type { CharacterManager } from '../shared/characters';
import { buildVostokShotgun } from '../shared/weapons';
import { generateMazeFloor, type MazeFloorLayout, type MazeNode } from './mazeGenerator';

export interface MazeGateRuntime {
  gateGroupId: string;
  meshGroup: THREE.Group;
  leftDoor: THREE.Mesh;
  rightDoor: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.PointLight;
  axis: 'X' | 'Z';
  pos: number;
  open: boolean;
  openProgress: number;
  anchorX: number;
  anchorZ: number;
}

export interface ElevatorRuntime {
  cabGroup: THREE.Group;
  leftDoor: THREE.Mesh;
  rightDoor: THREE.Mesh;
  stripsGroup: THREE.Group;
  cabLight: THREE.PointLight;
  doorClosed01: number; // 0 = open, 1 = closed
  state: 'waiting' | 'closing' | 'riding' | 'opening' | 'done';
  rideTimer: number;
  nextFloorReady: boolean;
  bellRungStart: boolean;
  bellRungEnd: boolean;
}

/**
 * Builds the playable 3D maze geometry, colliders, gates, VOSTOK chamber pickup,
 * enemy packs, and the seamless animated elevator for the Maze Campaign module.
 */
export class MazeLevelManager {
  public readonly group = new THREE.Group();
  public layout!: MazeFloorLayout;
  public gates: MazeGateRuntime[] = [];
  public elevator!: ElevatorRuntime;
  public vostokMeshGroup: THREE.Group | null = null;
  public vostokPickedUp = false;

  private readonly wallTex = createConcreteWallTextures(4);
  private readonly steelTex = createRivetedSteelTextures(4);
  private readonly wallMat: THREE.MeshStandardMaterial;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly ceilMat: THREE.MeshStandardMaterial;
  private readonly pipeMat: THREE.MeshStandardMaterial;
  private readonly steelMat: THREE.MeshStandardMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'MazeLevelGroup';
    scene.add(this.group);

    this.wallMat = new THREE.MeshStandardMaterial({
      color: 0x62666b,
      map: this.wallTex.map,
      roughnessMap: this.wallTex.roughnessMap,
      bumpMap: this.wallTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.88,
      metalness: 0.08,
    });
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x3b3e42,
      map: this.wallTex.map,
      roughnessMap: this.wallTex.roughnessMap,
      roughness: 0.84,
      metalness: 0.12,
    });
    this.ceilMat = new THREE.MeshStandardMaterial({
      color: 0x222428,
      roughness: 0.92,
      metalness: 0.1,
    });
    this.pipeMat = new THREE.MeshStandardMaterial({
      color: 0x454a50,
      metalness: 0.72,
      roughness: 0.42,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0x5c646d,
      map: this.steelTex.map,
      roughnessMap: this.steelTex.roughnessMap,
      bumpMap: this.steelTex.bumpMap,
      bumpScale: 0.02,
      metalness: 0.78,
      roughness: 0.36,
    });
    this.disposables.push(
      this.wallTex,
      this.steelTex,
      this.wallMat,
      this.floorMat,
      this.ceilMat,
      this.pipeMat,
      this.steelMat,
    );
  }

  public buildFloor(
    floorNumber: number,
    seed: number,
    col: CollisionWorld,
    chars: CharacterManager,
  ): MazeFloorLayout {
    this.clearLevel();
    col.clear();
    chars.clearAll();

    const layout = generateMazeFloor(floorNumber, seed);
    this.layout = layout;
    this.vostokPickedUp = false;
    this.vostokMeshGroup = null;

    // 1. Build each node's floor, ceiling, outer walls (excluding doorways between adjacent nodes!)
    for (let i = 0; i < layout.nodes.length; i++) {
      const node = layout.nodes[i];
      const prev = i > 0 ? layout.nodes[i - 1] : null;
      const next = i < layout.nodes.length - 1 ? layout.nodes[i + 1] : null;
      this.buildNodeGeometry(node, prev, next, col);

      // Spawn enemies for this node
      for (const sp of node.spawns) {
        if (sp.type === 'zombie') {
          chars.spawnZombie(sp.x, 0, sp.z, false, sp.gateGroupId);
        } else if (sp.type === 'sprinter') {
          chars.spawnZombie(sp.x, 0, sp.z, true, sp.gateGroupId);
        } else if (sp.type === 'shadow_walker') {
          chars.spawnShadowWalker(sp.x, 0, sp.z, sp.gateGroupId);
        } else if (sp.type === 'shooter') {
          chars.spawnShooter(sp.x, 0, sp.z, { gateGroupId: sp.gateGroupId, hp: 90 + floorNumber * 15 });
        }
      }

      // Gate cutting the path
      if (node.hasGate && node.gateGroupId && node.gateAxis && node.gatePos !== undefined) {
        this.buildGate(node, col);
      }
    }

    // 2. VOSTOK chamber scripted weapon pickup on Floor 1
    if (layout.vostokPickupPos) {
      const vp = layout.vostokPickupPos;
      const grp = new THREE.Group();
      grp.position.set(vp.x, vp.y, vp.z);
      const gunRig = buildVostokShotgun();
      gunRig.root.scale.setScalar(1.45);
      gunRig.root.rotation.y = Math.PI * 0.35;
      grp.add(gunRig.root);
      const spot = new THREE.PointLight(0xffa840, 2.8, 7, 1.8);
      spot.position.set(0, 1.4, 0);
      grp.add(spot);
      this.group.add(grp);
      this.vostokMeshGroup = grp;
    }

    // 3. Last-Room Freight Elevator
    this.buildElevator(layout, col);

    return layout;
  }

  private addWallSegment(
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material,
    col: CollisionWorld,
    wallRunnable = true,
  ): THREE.Mesh {
    const w = Math.max(0.08, maxX - minX);
    const h = Math.max(0.08, maxY - minY);
    const d = Math.max(0.08, maxZ - minZ);
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    col.addBox({ id, minX, maxX, minY, maxY, minZ, maxZ, wallRunnable });
    return mesh;
  }

  private buildNodeGeometry(
    n: MazeNode,
    prev: MazeNode | null,
    next: MazeNode | null,
    col: CollisionWorld,
  ): void {
    const w = n.maxX - n.minX;
    const d = n.maxZ - n.minZ;
    const cx = (n.minX + n.maxX) * 0.5;
    const cz = (n.minZ + n.maxZ) * 0.5;
    const t = 0.4;

    // Floor & ceiling
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), this.floorMat);
    floorMesh.position.set(cx, -0.15, cz);
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);

    const ceilMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), this.ceilMat);
    ceilMesh.position.set(cx, n.height + 0.15, cz);
    this.group.add(ceilMesh);

    // Overhead dark industrial conduit pipes in corridors
    if (n.kind === 'corridor' || n.kind === 'pitch_black') {
      const pipeLen = n.dir === 'N' || n.dir === 'S' ? d : w;
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, pipeLen, 8),
        this.pipeMat,
      );
      if (n.dir === 'N' || n.dir === 'S') pipe.rotation.x = Math.PI / 2;
      else pipe.rotation.z = Math.PI / 2;
      pipe.position.set(cx, n.height - 0.18, cz);
      this.group.add(pipe);
    }

    // Build each of the 4 outer edges, leaving open doorways where prev/next overlap!
    const neighbors = [prev, next].filter((nb): nb is MazeNode => Boolean(nb));

    // Helper: split an interval [a0, a1] by neighbor overlaps along the edge
    const buildEdgeX = (zWall: number, edgeMinX: number, edgeMaxX: number, sideName: string) => {
      const holes: Array<[number, number]> = [];
      for (const nb of neighbors) {
        const touches = Math.abs(nb.maxZ - zWall) < 0.15 || Math.abs(nb.minZ - zWall) < 0.15;
        if (!touches) continue;
        const oMin = Math.max(edgeMinX, nb.minX);
        const oMax = Math.min(edgeMaxX, nb.maxX);
        if (oMax - oMin > 0.2) holes.push([oMin, oMax]);
      }
      holes.sort((a, b) => a[0] - b[0]);
      let cursor = edgeMinX;
      for (const [h0, h1] of holes) {
        if (h0 - cursor > 0.1) {
          this.addWallSegment(
            `${n.id}_${sideName}_${cursor}`,
            cursor,
            h0,
            0,
            n.height,
            zWall - t * 0.5,
            zWall + t * 0.5,
            this.wallMat,
            col,
          );
        }
        cursor = Math.max(cursor, h1);
      }
      if (edgeMaxX - cursor > 0.1) {
        this.addWallSegment(
          `${n.id}_${sideName}_${cursor}`,
          cursor,
          edgeMaxX,
          0,
          n.height,
          zWall - t * 0.5,
          zWall + t * 0.5,
          this.wallMat,
          col,
        );
      }
    };

    const buildEdgeZ = (xWall: number, edgeMinZ: number, edgeMaxZ: number, sideName: string) => {
      const holes: Array<[number, number]> = [];
      for (const nb of neighbors) {
        const touches = Math.abs(nb.maxX - xWall) < 0.15 || Math.abs(nb.minX - xWall) < 0.15;
        if (!touches) continue;
        const oMin = Math.max(edgeMinZ, nb.minZ);
        const oMax = Math.min(edgeMaxZ, nb.maxZ);
        if (oMax - oMin > 0.2) holes.push([oMin, oMax]);
      }
      holes.sort((a, b) => a[0] - b[0]);
      let cursor = edgeMinZ;
      for (const [h0, h1] of holes) {
        if (h0 - cursor > 0.1) {
          this.addWallSegment(
            `${n.id}_${sideName}_${cursor}`,
            xWall - t * 0.5,
            xWall + t * 0.5,
            0,
            n.height,
            cursor,
            h0,
            this.wallMat,
            col,
          );
        }
        cursor = Math.max(cursor, h1);
      }
      if (edgeMaxZ - cursor > 0.1) {
        this.addWallSegment(
          `${n.id}_${sideName}_${cursor}`,
          xWall - t * 0.5,
          xWall + t * 0.5,
          0,
          n.height,
          cursor,
          edgeMaxZ,
          this.wallMat,
          col,
        );
      }
    };

    buildEdgeX(n.maxZ, n.minX, n.maxX, 'south');
    buildEdgeX(n.minZ, n.minX, n.maxX, 'north');
    buildEdgeZ(n.minX, n.minZ, n.maxZ, 'west');
    buildEdgeZ(n.maxX, n.minZ, n.maxZ, 'east');

    // Pillars & cover crates inside wide rooms / VOSTOK pedestal
    for (let pi = 0; pi < n.pillars.length; pi++) {
      const p = n.pillars[pi];
      this.addWallSegment(
        `${n.id}_pil_${pi}`,
        p.x - p.w * 0.5,
        p.x + p.w * 0.5,
        0,
        p.h,
        p.z - p.d * 0.5,
        p.z + p.d * 0.5,
        p.h > 2 ? this.wallMat : this.steelMat,
        col,
        p.h > 2,
      );
    }

    if (n.lampPos) {
      const l = new THREE.PointLight(n.lampPos.color, n.lampPos.intensity, 16, 1.8);
      l.position.set(n.lampPos.x, n.lampPos.y, n.lampPos.z);
      this.group.add(l);
    }
  }

  private buildGate(n: MazeNode, col: CollisionWorld): void {
    const groupId = n.gateGroupId!;
    const axis = n.gateAxis!;
    const pos = n.gatePos!;
    const cx = (n.minX + n.maxX) * 0.5;
    const cz = (n.minZ + n.maxZ) * 0.5;
    const span = axis === 'Z' ? n.maxX - n.minX : n.maxZ - n.minZ;
    const h = n.height;

    const grp = new THREE.Group();
    if (axis === 'Z') {
      grp.position.set(cx, 0, pos);
    } else {
      grp.position.set(pos, 0, cz);
      grp.rotation.y = Math.PI / 2;
    }
    this.group.add(grp);

    // Steel frame + red alarm lamp (matches maze-scene-3-locked-gate.png)
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.26, h, 0.34), this.steelMat);
    frameL.position.set(-span * 0.5 + 0.13, h * 0.5, 0);
    grp.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.26, h, 0.34), this.steelMat);
    frameR.position.set(span * 0.5 - 0.13, h * 0.5, 0);
    grp.add(frameR);

    const makeDoorLeaf = (side: -1 | 1) => {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(span * 0.46, h - 0.3, 0.14), this.steelMat);
      leaf.position.set(side * span * 0.23, (h - 0.3) * 0.5, 0);
      // Vertical steel bars look
      for (let bi = -2; bi <= 2; bi++) {
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, h - 0.4, 8),
          this.pipeMat,
        );
        bar.position.set(bi * 0.24, 0, 0.08);
        leaf.add(bar);
      }
      grp.add(leaf);
      return leaf;
    };

    const leftDoor = makeDoorLeaf(-1);
    const rightDoor = makeDoorLeaf(1);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff2218,
      emissive: 0xff1e12,
      emissiveIntensity: 3.5,
      roughness: 0.2,
    });
    const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), beaconMat);
    beaconMesh.position.set(0, h - 0.25, 0.18);
    grp.add(beaconMesh);

    const beaconLight = new THREE.PointLight(0xff2014, 2.4, 10, 1.8);
    beaconLight.position.set(0, h - 0.3, 0.35);
    grp.add(beaconLight);

    // Solid gate collider blocking path until pack dies!
    const colPad = 0.22;
    col.addBox({
      id: `gate_col_${groupId}`,
      minX: axis === 'Z' ? n.minX : pos - colPad,
      maxX: axis === 'Z' ? n.maxX : pos + colPad,
      minY: 0,
      maxY: h,
      minZ: axis === 'Z' ? pos - colPad : n.minZ,
      maxZ: axis === 'Z' ? pos + colPad : n.maxZ,
      isGate: true,
      gateGroupId: groupId,
      open: false,
      wallRunnable: false,
    });

    this.gates.push({
      gateGroupId: groupId,
      meshGroup: grp,
      leftDoor,
      rightDoor,
      beaconMat,
      beaconLight,
      axis,
      pos,
      open: false,
      openProgress: 0,
      anchorX: axis === 'Z' ? cx : pos,
      anchorZ: axis === 'Z' ? pos : cz,
    });
  }

  private buildElevator(layout: MazeFloorLayout, col: CollisionWorld): void {
    const eb = layout.elevatorBounds;
    const w = eb.maxX - eb.minX;
    const d = eb.maxZ - eb.minZ;
    const h = 3.2;

    const cabGroup = new THREE.Group();
    cabGroup.position.set(eb.centerX, 0, eb.centerZ);
    this.group.add(cabGroup);

    // Riveted steel cab enclosure (matches maze-scene-4-elevator.png)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), this.steelMat);
    backWall.position.set(0, h * 0.5, -d * 0.5);
    cabGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, d), this.steelMat);
    leftWall.position.set(-w * 0.5, h * 0.5, 0);
    cabGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, d), this.steelMat);
    rightWall.position.set(w * 0.5, h * 0.5, 0);
    cabGroup.add(rightWall);

    const ceil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), this.steelMat);
    ceil.position.set(0, h, 0);
    cabGroup.add(ceil);

    // Analog pressure/depth dial gauge on right wall (matches sketch!)
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: 0xdccbb0, emissive: 0x332818 }),
    );
    dial.rotation.z = Math.PI / 2;
    dial.position.set(w * 0.5 - 0.1, 1.75, 0.1);
    cabGroup.add(dial);

    // Overhead caged warm cab light
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bulbMat);
    bulb.position.set(0, h - 0.16, 0.35);
    cabGroup.add(bulb);

    const cabLight = new THREE.PointLight(0xffcb82, 7.5, 10, 1.2);
    cabLight.position.set(0, h - 0.35, 0.2);
    cabGroup.add(cabLight);

    // Sliding front elevator doors (narrower leaves so center + side shaft seams let light strips streak past!)
    const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.43, h - 0.1, 0.12), this.steelMat);
    leftDoor.position.set(-w * 0.72, h * 0.5, d * 0.5);
    cabGroup.add(leftDoor);

    const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.43, h - 0.1, 0.12), this.steelMat);
    rightDoor.position.set(w * 0.72, h * 0.5, d * 0.5);
    cabGroup.add(rightDoor);

    // Passing shaft light strips visible through the door seams during ride!
    const stripsGroup = new THREE.Group();
    stripsGroup.visible = false;
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xb8f0ff });
    for (let i = 0; i < 10; i++) {
      for (const sx of [-1, 1]) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.10), stripMat);
        st.position.set(sx * (w * 0.47), (i - 3) * 1.1, d * 0.5 + 0.16);
        stripsGroup.add(st);
      }
      // Center seam flash strip
      const cst = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.10), stripMat);
      cst.position.set(0, (i - 3) * 1.1 + 0.4, d * 0.5 + 0.16);
      stripsGroup.add(cst);
    }
    cabGroup.add(stripsGroup);

    // Solid side/back colliders for elevator cab
    col.addBox({
      id: 'elev_back',
      minX: eb.minX,
      maxX: eb.maxX,
      minY: 0,
      maxY: h,
      minZ: eb.minZ - 0.2,
      maxZ: eb.minZ + 0.1,
    });
    col.addBox({
      id: 'elev_left',
      minX: eb.minX - 0.2,
      maxX: eb.minX + 0.1,
      minY: 0,
      maxY: h,
      minZ: eb.minZ,
      maxZ: eb.maxZ,
    });
    col.addBox({
      id: 'elev_right',
      minX: eb.maxX - 0.1,
      maxX: eb.maxX + 0.2,
      minY: 0,
      maxY: h,
      minZ: eb.minZ,
      maxZ: eb.maxZ,
    });

    this.elevator = {
      cabGroup,
      leftDoor,
      rightDoor,
      stripsGroup,
      cabLight,
      doorClosed01: 0,
      state: 'waiting',
      rideTimer: 0,
      nextFloorReady: false,
      bellRungStart: false,
      bellRungEnd: false,
    };
  }

  public isPlayerInsideElevator(px: number, pz: number): boolean {
    const eb = this.layout.elevatorBounds;
    return px >= eb.minX + 0.25 && px <= eb.maxX - 0.25 && pz >= eb.minZ + 0.25 && pz <= eb.maxZ - 0.25;
  }

  public updateGatesAndPickups(
    dt: number,
    elapsed: number,
    px: number,
    pz: number,
    col: CollisionWorld,
    chars: CharacterManager,
    onUnlockGate: (gate: MazeGateRuntime) => void,
    onPickupVostok: () => void,
  ): void {
    // Gate lock checks (every enemy in gateGroupId must be dead!)
    for (const g of this.gates) {
      if (!g.open) {
        const aliveCount = chars.countLivingInGateGroup(g.gateGroupId);
        if (aliveCount === 0) {
          g.open = true;
          col.setGateOpen(g.gateGroupId, true);
          g.beaconMat.color.setHex(0x28ff66);
          g.beaconMat.emissive.setHex(0x18ff55);
          g.beaconLight.color.setHex(0x28ff66);
          onUnlockGate(g);
        }
      } else if (g.openProgress < 1) {
        g.openProgress = Math.min(1, g.openProgress + dt * 1.8);
        const slide = g.openProgress * 1.65;
        g.leftDoor.position.x = -0.82 - slide;
        g.rightDoor.position.x = 0.82 + slide;
      }
    }

    // VOSTOK scripted pickup beat
    if (this.vostokMeshGroup && !this.vostokPickedUp && this.layout.vostokPickupPos) {
      this.vostokMeshGroup.rotation.y = elapsed * 1.1;
      const vp = this.layout.vostokPickupPos;
      if (Math.hypot(px - vp.x, pz - vp.z) < 1.85) {
        this.vostokPickedUp = true;
        this.vostokMeshGroup.visible = false;
        onPickupVostok();
      }
    }
  }

  public updateElevatorDoorsVisual(elapsed: number): void {
    const eb = this.layout.elevatorBounds;
    const w = eb.maxX - eb.minX;
    const closed = this.elevator.doorClosed01;
    const openOffset = (1 - closed) * (w * 0.48);
    this.elevator.leftDoor.position.x = -w * 0.23 - openOffset;
    this.elevator.rightDoor.position.x = w * 0.23 + openOffset;

    if (this.elevator.state === 'riding') {
      this.elevator.stripsGroup.visible = true;
      for (const ch of this.elevator.stripsGroup.children) {
        ch.position.y += 0.28;
        if (ch.position.y > 4.2) ch.position.y -= 8.4;
      }
      // Subtle cab descent vibration feel
      this.elevator.cabGroup.position.y = Math.sin(elapsed * 42) * 0.008;
    } else {
      this.elevator.stripsGroup.visible = false;
      this.elevator.cabGroup.position.y = 0;
    }
  }

  public clearLevel(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.gates.length = 0;
  }

  public dispose(): void {
    this.clearLevel();
    for (const d of this.disposables) d.dispose();
  }
}
