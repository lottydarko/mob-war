import * as THREE from 'three';
import { createBloodSplatterTexture } from './textures';
import type { CollisionWorld } from './physics';
import type { ExecutionVictimView, GoreFinisher } from './types';

interface BloodParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SeveredLimbProj {
  mesh: THREE.Object3D;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  life: number;
}

/**
 * Velocity-following blood particles, persistent floor/wall splatter decals,
 * and severed flying limb projectiles.
 */
export class GoreFxSystem {
  public readonly group = new THREE.Group();
  private readonly droplets: BloodParticle[] = [];
  private readonly decals: THREE.Mesh[] = [];
  private readonly severedLimbs: SeveredLimbProj[] = [];
  private readonly decalTex: THREE.CanvasTexture;
  private readonly dropletGeo: THREE.SphereGeometry;
  private readonly dropletMat: THREE.MeshBasicMaterial;
  private readonly decalGeo: THREE.PlaneGeometry;
  private readonly decalMat: THREE.MeshStandardMaterial;
  private decalCursor = 0;
  private readonly maxDecals = 96;

  constructor(scene: THREE.Scene) {
    this.group.name = 'GoreFxSystem';
    scene.add(this.group);

    this.decalTex = createBloodSplatterTexture();
    this.dropletGeo = new THREE.SphereGeometry(0.036, 5, 5);
    this.dropletMat = new THREE.MeshBasicMaterial({ color: 0xa30b08 });

    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(this.dropletGeo, this.dropletMat);
      m.visible = false;
      this.group.add(m);
      this.droplets.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6, active: false });
    }

    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decalMat = new THREE.MeshStandardMaterial({
      color: 0x7c0806,
      map: this.decalTex,
      alphaMap: this.decalTex,
      transparent: true,
      opacity: 0.9,
      roughness: 0.16,
      metalness: 0.04,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }

  /**
   * Emits blood droplets whose velocity follows the struck body's velocity!
   */
  public spawnVelocityBlood(
    x: number,
    y: number,
    z: number,
    bodyVx: number,
    bodyVy: number,
    bodyVz: number,
    count: number,
    spread = 2.6,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.droplets.length && spawned < count; i++) {
      const d = this.droplets[i];
      if (d.active) continue;
      d.active = true;
      d.life = 0;
      d.maxLife = 0.42 + Math.random() * 0.45;
      d.mesh.position.set(
        x + (Math.random() - 0.5) * 0.18,
        y + (Math.random() - 0.5) * 0.18,
        z + (Math.random() - 0.5) * 0.18,
      );
      d.mesh.scale.setScalar(0.65 + Math.random() * 1.15);
      d.mesh.visible = true;
      // Blood follows the body's velocity + radial spray
      d.vx = bodyVx * 0.85 + (Math.random() - 0.5) * spread;
      d.vy = bodyVy * 0.75 + 1.1 + Math.random() * 2.4;
      d.vz = bodyVz * 0.85 + (Math.random() - 0.5) * spread;
      spawned++;
    }
  }

  public spawnFloorDecal(x: number, y: number, z: number, size: number): void {
    this.placeDecal(x, y + 0.012, z, -Math.PI / 2, Math.random() * Math.PI * 2, 0, size);
  }

  public spawnWallDecal(
    x: number,
    y: number,
    z: number,
    nx: number,
    nz: number,
    size: number,
  ): void {
    const yaw = Math.atan2(nx, nz);
    this.placeDecal(x + nx * 0.018, y, z + nz * 0.018, 0, yaw, Math.random() * Math.PI * 2, size);
  }

  private placeDecal(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    size: number,
  ): void {
    let mesh: THREE.Mesh;
    if (this.decals.length < this.maxDecals) {
      mesh = new THREE.Mesh(this.decalGeo, this.decalMat);
      this.group.add(mesh);
      this.decals.push(mesh);
    } else {
      mesh = this.decals[this.decalCursor % this.maxDecals];
      this.decalCursor++;
    }
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.setScalar(size);
    mesh.visible = true;
  }

  public spawnSeveredLimb(
    limbMesh: THREE.Object3D,
    worldPos: THREE.Vector3,
    vx: number,
    vy: number,
    vz: number,
  ): void {
    limbMesh.position.copy(worldPos);
    this.group.add(limbMesh);
    this.severedLimbs.push({
      mesh: limbMesh,
      vx,
      vy,
      vz,
      rx: (Math.random() - 0.5) * 14,
      rz: (Math.random() - 0.5) * 14,
      life: 0,
    });
    if (this.severedLimbs.length > 24) {
      const old = this.severedLimbs.shift()!;
      this.group.remove(old.mesh);
    }
  }

  public update(dt: number, col: CollisionWorld): void {
    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vy -= 18 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      const floorY = col.getFloorY(d.mesh.position.x, d.mesh.position.y, d.mesh.position.z, 0.05);
      if (d.mesh.position.y <= floorY + 0.02) {
        this.spawnFloorDecal(d.mesh.position.x, floorY, d.mesh.position.z, 0.35 + Math.random() * 0.45);
        d.active = false;
        d.mesh.visible = false;
      }
    }

    for (let i = this.severedLimbs.length - 1; i >= 0; i--) {
      const sl = this.severedLimbs[i];
      sl.life += dt;
      if (sl.life > 12) {
        this.group.remove(sl.mesh);
        this.severedLimbs.splice(i, 1);
        continue;
      }
      const floorY = col.getFloorY(sl.mesh.position.x, sl.mesh.position.y, sl.mesh.position.z, 0.1);
      if (sl.mesh.position.y > floorY + 0.08 || sl.vy > 0) {
        sl.vy -= 20 * dt;
        sl.mesh.position.x += sl.vx * dt;
        sl.mesh.position.y += sl.vy * dt;
        sl.mesh.position.z += sl.vz * dt;
        sl.mesh.rotation.x += sl.rx * dt;
        sl.mesh.rotation.z += sl.rz * dt;
        if (sl.mesh.position.y <= floorY + 0.08) {
          sl.mesh.position.y = floorY + 0.08;
          sl.vy = -sl.vy * 0.25;
          sl.vx *= 0.4;
          sl.vz *= 0.4;
          if (Math.abs(sl.vy) < 0.6) sl.vy = 0;
        }
        // Velocity-following blood trail while airborne
        if (Math.hypot(sl.vx, sl.vy, sl.vz) > 2.2 && Math.random() < dt * 24) {
          this.spawnVelocityBlood(
            sl.mesh.position.x,
            sl.mesh.position.y,
            sl.mesh.position.z,
            sl.vx * 0.4,
            sl.vy * 0.4,
            sl.vz * 0.4,
            2,
            0.9,
          );
        }
      }
    }
  }

  public clear(): void {
    for (const d of this.droplets) {
      d.active = false;
      d.mesh.visible = false;
    }
    for (const dm of this.decals) {
      dm.visible = false;
    }
    for (const sl of this.severedLimbs) {
      this.group.remove(sl.mesh);
    }
    this.severedLimbs.length = 0;
  }

  public dispose(): void {
    this.decalTex.dispose();
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.decalGeo.dispose();
    this.decalMat.dispose();
  }
}

export const GRAB_REACH_M = 2.2;
export const GRAB_PICK_WINDOW_SEC = 0.9;
export const MAX_STOMPS_PER_VICTIM = 20;
export const AIR_STOMP_HEAD_DROP_M = 0.78;
export const AIR_STOMP_GRAB_PULL_M = 1.65;

export type ExecPhase =
  | 'none'
  | 'grab_hold'
  | 'head_bash'
  | 'punch_flurry'
  | 'knife'
  | 'choke'
  | 'face_stomp'
  | 'corpse_throw'
  | 'air_stomp_dive';

export interface ExecutionCallbacks {
  findNearestVictim: (maxDist: number, includeDowned: boolean, includeFreshCorpse: boolean) => ExecutionVictimView | null;
  setVictimExecPose: (key: string, kind: ExecutionVictimView['kind'], mode: string, progress01: number) => void;
  damageVictim: (key: string, kind: ExecutionVictimView['kind'], dmg: number, headShot: boolean, killMethod: string) => void;
  incrementVictimStomp: (key: string, kind: ExecutionVictimView['kind']) => number;
  throwVictimBody: (key: string, kind: ExecutionVictimView['kind'], dirX: number, dirZ: number, speed: number, upSpeed: number) => void;
  onCameraJolt: (pitch: number, roll: number) => void;
  onBloodSplatter: (amount: number) => void;
  onAudio: (kind: 'stomp' | 'bash' | 'punch' | 'knife' | 'throw' | 'dismember') => void;
  onMovePlayerToward: (tx: number, tz: number, stopDist: number) => void;
}

/**
 * Gore & Execution controller following the island engine's exact numbers:
 * - Grab reach 2.2m, pick window 0.9s, HEAD BASH default finisher
 * - Flick RS (up=choke, down/none=head bash, left=punch flurry, right=knife)
 * - Press melee during hold = full-power THROW
 * - Face stomp: RS click / V on downed enemy -> 1 stomp, repeatable up to 20 cap, legs VISIBLE
 * - Corpse throw: tap melee near fresh corpse
 * - Air stomp: drop off wall / jump above enemy -> <=0.78m head stomp, else grab bash
 */
export class GoreExecutionController {
  public phase: ExecPhase = 'none';
  public targetKey = '';
  public targetKind: ExecutionVictimView['kind'] = 'zombie';
  public timer = 0;
  public duration = 0.5;
  public impactDone = false;
  public beatsDone = 0;
  public victimX = 0;
  public victimY = 0;
  public victimZ = 0;
  public stompProgress01 = 0;
  public airStompDive01 = 0;

  public get isActive(): boolean {
    return this.phase !== 'none';
  }

  public get locksMovement(): boolean {
    return (
      this.phase === 'grab_hold' ||
      this.phase === 'head_bash' ||
      this.phase === 'punch_flurry' ||
      this.phase === 'knife' ||
      this.phase === 'choke' ||
      this.phase === 'face_stomp'
    );
  }

  public triggerGrab(cb: ExecutionCallbacks): boolean {
    if (this.phase !== 'none') return false;
    const v = cb.findNearestVictim(GRAB_REACH_M, false, false);
    if (!v || !v.alive) return false;
    this.phase = 'grab_hold';
    this.targetKey = v.key;
    this.targetKind = v.kind;
    this.timer = 0;
    this.duration = GRAB_PICK_WINDOW_SEC;
    this.impactDone = false;
    this.beatsDone = 0;
    this.victimX = v.x;
    this.victimY = v.y;
    this.victimZ = v.z;
    cb.onMovePlayerToward(v.x, v.z, 0.72);
    cb.setVictimExecPose(v.key, v.kind, 'grab', 0);
    return true;
  }

  public triggerMeleeOrStomp(
    isGrounded: boolean,
    playerPos: THREE.Vector3,
    fwdX: number,
    fwdZ: number,
    cb: ExecutionCallbacks,
  ): boolean {
    // Pressing melee during an active hold -> full-power THROW of the grabbed enemy!
    if (
      this.phase === 'grab_hold' ||
      this.phase === 'head_bash' ||
      this.phase === 'punch_flurry' ||
      this.phase === 'knife' ||
      this.phase === 'choke'
    ) {
      cb.throwVictimBody(this.targetKey, this.targetKind, fwdX, fwdZ, 16.5, 4.4);
      cb.onAudio('throw');
      cb.onCameraJolt(-0.08, 0.04);
      this.phase = 'corpse_throw';
      this.timer = 0;
      this.duration = 0.28;
      return true;
    }

    if (this.phase !== 'none') return false;

    // Airborne -> Air Stomp dive!
    if (!isGrounded) {
      this.phase = 'air_stomp_dive';
      this.timer = 0;
      this.duration = 1.5;
      this.airStompDive01 = 0.2;
      return true;
    }

    // Grounded: check for DOWNED victim for Face Stomp (boot on face, max 20 stomps)
    const downed = cb.findNearestVictim(GRAB_REACH_M, true, false);
    if (downed && downed.downed && downed.stompCount < MAX_STOMPS_PER_VICTIM) {
      this.phase = 'face_stomp';
      this.targetKey = downed.key;
      this.targetKind = downed.kind;
      this.timer = 0;
      this.duration = 0.46;
      this.impactDone = false;
      this.victimX = downed.x;
      this.victimY = downed.y;
      this.victimZ = downed.z;
      cb.onMovePlayerToward(downed.x, downed.z, 0.62);
      cb.setVictimExecPose(downed.key, downed.kind, 'downed_stomp', 0);
      return true;
    }

    // Grounded: check for fresh corpse -> Corpse Throw
    const corpse = cb.findNearestVictim(GRAB_REACH_M, false, true);
    if (corpse && corpse.freshCorpse) {
      cb.throwVictimBody(corpse.key, corpse.kind, fwdX, fwdZ, 15.0, 4.0);
      cb.onAudio('throw');
      cb.onCameraJolt(-0.07, 0.03);
      this.phase = 'corpse_throw';
      this.targetKey = corpse.key;
      this.targetKind = corpse.kind;
      this.timer = 0;
      this.duration = 0.28;
      return true;
    }

    // Also allow tapping near live staggered/close enemy to grab-bash? No standing punch combo!
    void playerPos;
    return false;
  }

  /**
   * Sets up a face stomp at a deterministic progress (for proof stills).
   */
  private initFaceStompAtProgress(v: ExecutionVictimView, progress01: number, cb: ExecutionCallbacks): void {
    const duration = 0.46;
    const clamped = THREE.MathUtils.clamp(progress01, 0, 1);
    this.phase = 'face_stomp';
    this.targetKey = v.key;
    this.targetKind = v.kind;
    this.timer = clamped * duration;
    this.duration = duration;
    this.impactDone = false;
    this.victimX = v.x;
    this.victimY = v.y;
    this.victimZ = v.z;
    this.stompProgress01 = clamped;
    cb.setVictimExecPose(v.key, v.kind, 'downed_stomp', clamped);
  }

  /**
   * Forces a face stomp state immediately at the mid-swing boot-raised frame (for proof).
   */
  public beginFaceStompAtMidSwing(v: ExecutionVictimView, cb: ExecutionCallbacks): void {
    this.initFaceStompAtProgress(v, 0.39, cb);
  }

  /**
   * Forces a face stomp state immediately at the boot-on-face impact frame (for proof or scripted beat).
   */
  public beginFaceStompAtImpact(v: ExecutionVictimView, cb: ExecutionCallbacks): void {
    this.initFaceStompAtProgress(v, 0.48, cb);
    cb.incrementVictimStomp(v.key, v.kind);
    cb.damageVictim(v.key, v.kind, 45, true, 'stomp');
    cb.onAudio('stomp');
    cb.onBloodSplatter(0.65);
    this.impactDone = true;
  }

  private startFinisher(finisher: GoreFinisher, cb: ExecutionCallbacks): void {
    this.phase = finisher;
    this.timer = 0;
    this.impactDone = false;
    this.beatsDone = 0;
    this.duration =
      finisher === 'head_bash'
        ? 0.72
        : finisher === 'punch_flurry'
          ? 0.78
          : finisher === 'knife'
            ? 0.75
            : 0.92;
    cb.setVictimExecPose(this.targetKey, this.targetKind, finisher, 0);
  }

  public update(
    dt: number,
    isGrounded: boolean,
    grabHeld: boolean,
    flickDir: 'none' | 'up' | 'down' | 'left' | 'right',
    fwdX: number,
    fwdZ: number,
    cb: ExecutionCallbacks,
  ): void {
    if (this.phase === 'none') {
      this.stompProgress01 = 0;
      this.airStompDive01 = 0;
      return;
    }

    this.timer += dt;

    if (this.phase === 'air_stomp_dive') {
      this.airStompDive01 = Math.min(1, this.timer / 0.2);
      if (isGrounded) {
        this.airStompDive01 = 0;
        const target = cb.findNearestVictim(AIR_STOMP_GRAB_PULL_M, true, false);
        if (!target) {
          this.phase = 'none';
          return;
        }
        if (target.dist <= AIR_STOMP_HEAD_DROP_M) {
          // <= 0.78m drop -> direct air head stomp!
          this.phase = 'face_stomp';
          this.targetKey = target.key;
          this.targetKind = target.kind;
          this.timer = 0.16;
          this.duration = 0.46;
          this.impactDone = true;
          cb.onMovePlayerToward(target.x, target.z, 0.55);
          cb.incrementVictimStomp(target.key, target.kind);
          cb.damageVictim(target.key, target.kind, 999, true, 'stomp');
          cb.onAudio('stomp');
          cb.onCameraJolt(-0.14, 0.04);
          cb.onBloodSplatter(0.7);
        } else {
          // Else flows into grab bash!
          this.targetKey = target.key;
          this.targetKind = target.kind;
          cb.onMovePlayerToward(target.x, target.z, 0.68);
          this.startFinisher('head_bash', cb);
        }
      }
      return;
    }

    if (this.phase === 'grab_hold') {
      cb.setVictimExecPose(this.targetKey, this.targetKind, 'grab', this.timer / this.duration);
      if (!grabHeld) {
        cb.setVictimExecPose(this.targetKey, this.targetKind, 'none', 0);
        this.phase = 'none';
        return;
      }
      if (flickDir === 'down') {
        this.startFinisher('head_bash', cb);
      } else if (flickDir === 'left') {
        this.startFinisher('punch_flurry', cb);
      } else if (flickDir === 'right') {
        this.startFinisher('knife', cb);
      } else if (flickDir === 'up') {
        this.startFinisher('choke', cb);
      } else if (this.timer >= GRAB_PICK_WINDOW_SEC) {
        // Default finisher = HEAD BASH
        this.startFinisher('head_bash', cb);
      }
      return;
    }

    if (this.phase === 'face_stomp') {
      const u = THREE.MathUtils.clamp(this.timer / this.duration, 0, 1);
      this.stompProgress01 = u;
      cb.setVictimExecPose(this.targetKey, this.targetKind, 'downed_stomp', u);
      if (!this.impactDone && u >= 0.45) {
        this.impactDone = true;
        const count = cb.incrementVictimStomp(this.targetKey, this.targetKind);
        cb.damageVictim(this.targetKey, this.targetKind, count >= 2 ? 999 : 60, true, 'stomp');
        cb.onAudio('stomp');
        cb.onCameraJolt(-0.12, 0.035);
        cb.onBloodSplatter(0.55);
      }
      if (u >= 1) {
        this.stompProgress01 = 0;
        this.phase = 'none';
        cb.setVictimExecPose(this.targetKey, this.targetKind, 'none', 0);
      }
      return;
    }

    if (this.phase === 'corpse_throw') {
      if (this.timer >= this.duration) {
        this.phase = 'none';
      }
      return;
    }

    // Active finisher (head_bash, punch_flurry, knife, choke)
    const u = THREE.MathUtils.clamp(this.timer / this.duration, 0, 1);
    cb.setVictimExecPose(this.targetKey, this.targetKind, this.phase, u);

    const beatStep = this.phase === 'choke' ? 0.35 : 0.22;
    if (this.timer >= (this.beatsDone + 1) * beatStep && this.beatsDone < 3) {
      this.beatsDone++;
      const audioKind =
        this.phase === 'head_bash'
          ? 'bash'
          : this.phase === 'punch_flurry'
            ? 'punch'
            : this.phase === 'knife'
              ? 'knife'
              : 'punch';
      cb.onAudio(audioKind);
      cb.onCameraJolt(-0.06, (this.beatsDone % 2 === 0 ? 1 : -1) * 0.04);
      cb.onBloodSplatter(0.28);
      cb.damageVictim(this.targetKey, this.targetKind, 42, this.phase !== 'choke', this.phase);
    }

    if (u >= 1) {
      cb.damageVictim(this.targetKey, this.targetKind, 999, this.phase !== 'choke', this.phase);
      cb.setVictimExecPose(this.targetKey, this.targetKind, 'none', 0);
      this.phase = 'none';
      void fwdX;
      void fwdZ;
    }
  }
}
