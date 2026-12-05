import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { ColliderBox } from './types';

let rapierReady: Promise<void> | null = null;

export async function ensureRapier(): Promise<typeof RAPIER> {
  if (!rapierReady) {
    rapierReady = RAPIER.init();
  }
  await rapierReady;
  return RAPIER;
}

export class CollisionWorld {
  public readonly boxes: ColliderBox[] = [];
  private rapierWorld: RAPIER.World | null = null;
  private colliderHandles = new Map<string, RAPIER.Collider>();

  public async initRapier(): Promise<void> {
    const r = await ensureRapier();
    if (!this.rapierWorld) {
      this.rapierWorld = new r.World({ x: 0, y: -22, z: 0 });
    }
  }

  public getRapier(): RAPIER.World | null {
    return this.rapierWorld;
  }

  public clear(): void {
    this.boxes.length = 0;
    if (this.rapierWorld) {
      for (const col of this.colliderHandles.values()) {
        if (this.rapierWorld.getCollider(col.handle)) {
          this.rapierWorld.removeCollider(col, false);
        }
      }
      this.colliderHandles.clear();
    }
  }

  public addBox(box: ColliderBox): void {
    this.boxes.push(box);
    if (this.rapierWorld && (!box.isGate || !box.open)) {
      const cx = (box.minX + box.maxX) * 0.5;
      const cy = (box.minY + box.maxY) * 0.5;
      const cz = (box.minZ + box.maxZ) * 0.5;
      const hx = Math.max(0.05, (box.maxX - box.minX) * 0.5);
      const hy = Math.max(0.05, (box.maxY - box.minY) * 0.5);
      const hz = Math.max(0.05, (box.maxZ - box.minZ) * 0.5);
      const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz);
      const col = this.rapierWorld.createCollider(desc);
      this.colliderHandles.set(box.id, col);
    }
  }

  public setGateOpen(gateGroupId: string, open: boolean): void {
    for (const b of this.boxes) {
      if (b.isGate && b.gateGroupId === gateGroupId) {
        b.open = open;
        if (open && this.rapierWorld) {
          const col = this.colliderHandles.get(b.id);
          if (col && this.rapierWorld.getCollider(col.handle)) {
            this.rapierWorld.removeCollider(col, false);
          }
          this.colliderHandles.delete(b.id);
        }
      }
    }
  }

  public step(dt: number): void {
    if (this.rapierWorld) {
      this.rapierWorld.timestep = Math.min(0.05, Math.max(0.004, dt));
      this.rapierWorld.step();
    }
  }

  public isBoxActive(b: ColliderBox): boolean {
    return !(b.isGate && b.open);
  }

  public resolveCircleXZ(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
  ): { x: number; z: number; collided: boolean; hitNormalX: number; hitNormalZ: number } {
    let rx = x;
    let rz = z;
    let collided = false;
    let hitNormalX = 0;
    let hitNormalZ = 0;
    const minObjY = y + 0.08;
    const maxObjY = y + height;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (!this.isBoxActive(b)) continue;
        if (b.maxY <= minObjY || b.minY >= maxObjY) continue;

        const cx = THREE.MathUtils.clamp(rx, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(rz, b.minZ, b.maxZ);
        const dx = rx - cx;
        const dz = rz - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          collided = true;
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            const nx = dx / dist;
            const nz = dz / dist;
            rx += nx * push;
            rz += nz * push;
            hitNormalX = nx;
            hitNormalZ = nz;
          } else {
            const left = Math.abs(rx - b.minX);
            const right = Math.abs(b.maxX - rx);
            const front = Math.abs(rz - b.minZ);
            const back = Math.abs(b.maxZ - rz);
            const m = Math.min(left, right, front, back);
            if (m === left) {
              rx = b.minX - radius;
              hitNormalX = -1;
            } else if (m === right) {
              rx = b.maxX + radius;
              hitNormalX = 1;
            } else if (m === front) {
              rz = b.minZ - radius;
              hitNormalZ = -1;
            } else {
              rz = b.maxZ + radius;
              hitNormalZ = 1;
            }
          }
        }
      }
    }
    return { x: rx, z: rz, collided, hitNormalX, hitNormalZ };
  }

  public getFloorY(x: number, curY: number, z: number, radius = 0.34): number {
    let bestY = 0;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!this.isBoxActive(b)) continue;
      if (x + radius < b.minX || x - radius > b.maxX) continue;
      if (z + radius < b.minZ || z - radius > b.maxZ) continue;
      if (b.maxY <= curY + 0.65 && b.maxY > bestY) {
        bestY = b.maxY;
      }
    }
    return bestY;
  }

  public getCeilingY(x: number, curY: number, z: number, radius = 0.32): number {
    let bestCeil = 999;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!this.isBoxActive(b)) continue;
      if (x + radius < b.minX || x - radius > b.maxX) continue;
      if (z + radius < b.minZ || z - radius > b.maxZ) continue;
      if (b.minY > curY + 0.5 && b.minY < bestCeil) {
        bestCeil = b.minY;
      }
    }
    return bestCeil;
  }

  public raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): { hit: boolean; dist: number; point: THREE.Vector3; normal: THREE.Vector3; box?: ColliderBox } {
    let bestDist = maxDist;
    let bestBox: ColliderBox | undefined;
    let bestNx = 0;
    let bestNy = 0;
    let bestNz = 0;

    const invDx = Math.abs(dx) > 1e-7 ? 1 / dx : 1e9;
    const invDy = Math.abs(dy) > 1e-7 ? 1 / dy : 1e9;
    const invDz = Math.abs(dz) > 1e-7 ? 1 / dz : 1e9;

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!this.isBoxActive(b)) continue;

      let t1 = (b.minX - ox) * invDx;
      let t2 = (b.maxX - ox) * invDx;
      let nx = -Math.sign(dx);
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nx = Math.sign(dx);
      }

      let tMin = t1;
      let tMax = t2;
      let hitNx = nx;
      let hitNy = 0;
      let hitNz = 0;

      const ty1 = (b.minY - oy) * invDy;
      const ty2 = (b.maxY - oy) * invDy;
      const yMin = Math.min(ty1, ty2);
      const yMax = Math.max(ty1, ty2);
      if (yMin > tMin) {
        tMin = yMin;
        hitNx = 0;
        hitNy = ty1 < ty2 ? -1 : 1;
        hitNz = 0;
      }
      tMax = Math.min(tMax, yMax);
      if (tMin > tMax) continue;

      const tz1 = (b.minZ - oz) * invDz;
      const tz2 = (b.maxZ - oz) * invDz;
      const zMin = Math.min(tz1, tz2);
      const zMax = Math.max(tz1, tz2);
      if (zMin > tMin) {
        tMin = zMin;
        hitNx = 0;
        hitNy = 0;
        hitNz = tz1 < tz2 ? -1 : 1;
      }
      tMax = Math.min(tMax, zMax);
      if (tMin > tMax) continue;

      if (tMin >= 0 && tMin < bestDist) {
        bestDist = tMin;
        bestBox = b;
        bestNx = hitNx;
        bestNy = hitNy;
        bestNz = hitNz;
      }
    }

    return {
      hit: Boolean(bestBox),
      dist: bestDist,
      point: new THREE.Vector3(ox + dx * bestDist, oy + dy * bestDist, oz + dz * bestDist),
      normal: new THREE.Vector3(bestNx, bestNy, bestNz),
      box: bestBox,
    };
  }

  public hasLineOfSight3D(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
  ): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const res = this.raycast(x1, y1, z1, dx / dist, dy / dist, dz / dist, dist - 0.12);
    return !res.hit;
  }

  /** Checks left/right walls within wall-run contact distance (0.85m). */
  public detectWallRunSurface(
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdZ: number,
  ): { side: -1 | 0 | 1; normalX: number; normalZ: number } {
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const probeY = y + 1.05;
    const maxReach = 0.88;

    const rHit = this.raycast(x, probeY, z, rightX, 0, rightZ, maxReach);
    if (rHit.hit && rHit.box?.wallRunnable !== false && rHit.box && rHit.box.maxY >= y + 1.8) {
      return { side: 1, normalX: rHit.normal.x, normalZ: rHit.normal.z };
    }

    const lHit = this.raycast(x, probeY, z, -rightX, 0, -rightZ, maxReach);
    if (lHit.hit && lHit.box?.wallRunnable !== false && lHit.box && lHit.box.maxY >= y + 1.8) {
      return { side: -1, normalX: lHit.normal.x, normalZ: lHit.normal.z };
    }

    return { side: 0, normalX: 0, normalZ: 0 };
  }
}
