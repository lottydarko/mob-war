import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { CollisionWorld } from '../shared/physics';
import type { PlayerInputState } from '../shared/types';
import { buildHoverCar, type HoverCarRig, type HoverCarVariant } from './vehicleModel';

export interface VehicleEntity {
  id: string;
  variant: HoverCarVariant;
  territoryId?: string;
  rig: HoverCarRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  driverIsPlayer: boolean;
  leftCd: number;
  rightCd: number;
  leftFlash: number;
  rightFlash: number;
  steerSmooth: number;
  gearPullAnim: number;
  gearShiftReady: boolean;
  steamTimer: number;
  warmth: number;
  rapierBody: RAPIER.RigidBody | null;
  patrolWpIdx: number;
}

export interface VehicleTracer {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  fromEnemy: boolean;
}

export class VehicleManager {
  public readonly group = new THREE.Group();
  public readonly vehicles: VehicleEntity[] = [];
  public readonly tracers: VehicleTracer[] = [];
  public thirdPersonCamera = false;
  public activeVehicle: VehicleEntity | null = null;
  public teamVehicle: VehicleEntity | null = null;

  private readonly tracerGeo = new THREE.BoxGeometry(0.08, 0.08, 1.35);
  private readonly playerTracerMat = new THREE.MeshBasicMaterial({ color: 0xffbe55 });
  private readonly enemyTracerMat = new THREE.MeshBasicMaterial({ color: 0xff2818 });
  private nextId = 1;

  constructor(scene: THREE.Scene) {
    this.group.name = 'VehicleManager';
    scene.add(this.group);
  }

  public spawnVehicle(
    variant: HoverCarVariant,
    x: number,
    y: number,
    z: number,
    yaw: number,
    col: CollisionWorld,
    territoryId?: string,
  ): VehicleEntity {
    const id = `veh_${variant}_${this.nextId++}`;
    const rig = buildHoverCar(variant);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    rig.setCockpitVisible(false);
    this.group.add(rig.root);

    let rapierBody: RAPIER.RigidBody | null = null;
    const rw = col.getRapier();
    if (rw) {
      const desc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.75, z);
      rapierBody = rw.createRigidBody(desc);
      rw.createCollider(RAPIER.ColliderDesc.cuboid(1.1, 0.55, 2.3), rapierBody);
    }

    const v: VehicleEntity = {
      id,
      variant,
      territoryId,
      rig,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      hp: variant === 'enemy' ? 180 : 320,
      maxHp: variant === 'enemy' ? 180 : 320,
      alive: true,
      driverIsPlayer: false,
      leftCd: 0,
      rightCd: 0,
      leftFlash: 0,
      rightFlash: 0,
      steerSmooth: 0,
      gearPullAnim: 0,
      gearShiftReady: false,
      steamTimer: 0,
      warmth: 0,
      rapierBody,
      patrolWpIdx: Math.floor(Math.random() * 4),
    };
    this.vehicles.push(v);
    if (variant === 'team') this.teamVehicle = v;
    return v;
  }

  public enterNearestVehicle(px: number, py: number, pz: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = 4.6;
    for (const v of this.vehicles) {
      if (!v.alive || v.variant === 'enemy') continue;
      const d = Math.hypot(v.x - px, v.y - py, v.z - pz);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    if (!best) return null;
    this.activeVehicle = best;
    best.driverIsPlayer = true;
    best.rig.setCockpitVisible(!this.thirdPersonCamera);
    return best;
  }

  public exitVehicle(): { x: number; y: number; z: number; yaw: number } | null {
    if (!this.activeVehicle) return null;
    const v = this.activeVehicle;
    v.driverIsPlayer = false;
    v.rig.setCockpitVisible(false);
    this.activeVehicle = null;
    // Step out onto left side of car
    const sideX = -Math.cos(v.yaw) * 2.2;
    const sideZ = Math.sin(v.yaw) * 2.2;
    return { x: v.x + sideX, y: Math.max(0, v.y), z: v.z + sideZ, yaw: v.yaw };
  }

  public toggleCamera(): void {
    this.thirdPersonCamera = !this.thirdPersonCamera;
    if (this.activeVehicle) {
      this.activeVehicle.rig.setCockpitVisible(!this.thirdPersonCamera);
    }
  }

  public countLivingEnemiesInTerritory(territoryId: string): number {
    let c = 0;
    for (const v of this.vehicles) {
      if (v.variant === 'enemy' && v.territoryId === territoryId && v.alive) c++;
    }
    return c;
  }

  public update(params: {
    dt: number;
    elapsed: number;
    input: PlayerInputState;
    col: CollisionWorld;
    camera: THREE.PerspectiveCamera;
    playerYawOffset: number;
    playerPitchOffset: number;
    onFireSound: (muffled: boolean) => void;
    onGearFoley: () => void;
    onSteamFoley: () => void;
    onHitEnemyAt: (x: number, y: number, z: number, dmg: number) => void;
    onHitPlayerCar: (dmg: number) => void;
    onCrewSpawnFromEnemyCar: (x: number, y: number, z: number, territoryId?: string) => void;
  }): void {
    const dt = Math.min(params.dt, 0.05);
    const { input, col } = params;

    for (const v of this.vehicles) {
      if (!v.alive) continue;
      v.leftCd = Math.max(0, v.leftCd - dt);
      v.rightCd = Math.max(0, v.rightCd - dt);
      v.leftFlash = Math.max(0, v.leftFlash - dt * 10);
      v.rightFlash = Math.max(0, v.rightFlash - dt * 10);
      v.steamTimer = Math.max(0, v.steamTimer - dt);

      if (v.driverIsPlayer) {
        // Player hover driving/flying!
        v.warmth = Math.min(1, v.warmth + dt * 0.08);
        const steerInput = -input.right;
        v.steerSmooth = THREE.MathUtils.damp(v.steerSmooth, steerInput, 10, dt);

        const speed = Math.hypot(v.vx, v.vz);
        const turnRate = (input.driftHeld ? 2.4 : 1.75) * (0.45 + Math.min(1, speed / 12) * 0.65);
        v.yaw += v.steerSmooth * turnRate * dt;

        const fwdX = -Math.sin(v.yaw);
        const fwdZ = -Math.cos(v.yaw);
        const thrust = input.forward * (input.sprintHeld ? 44 : 32);
        v.vx += fwdX * thrust * dt;
        v.vz += fwdZ * thrust * dt;

        // Lateral grip vs smooth forgiving drift
        const rightX = Math.cos(v.yaw);
        const rightZ = -Math.sin(v.yaw);
        const latVel = v.vx * rightX + v.vz * rightZ;
        const latDamp = input.driftHeld ? 1.8 : 6.2;
        v.vx -= rightX * latVel * Math.min(1, latDamp * dt);
        v.vz -= rightZ * latVel * Math.min(1, latDamp * dt);

        // Gentle forward drag (space in the glide)
        const fwdDamp = Math.exp((Math.abs(input.forward) > 0.05 ? -0.55 : -1.25) * dt);
        v.vx *= fwdDamp;
        v.vz *= fwdDamp;

        // Altitude / Hover flight (E/RB rise, Q/LB or liftDelta)
        const groundFloor = col.getFloorY(v.x, v.y + 0.3, v.z, 1.2);
        const targetLift = input.liftDelta * 18;
        if (Math.abs(targetLift) > 0.2) {
          v.vy = THREE.MathUtils.damp(v.vy, targetLift, 6, dt);
          if (targetLift > 2 && Math.random() < dt * 0.8) {
            v.steamTimer = Math.max(v.steamTimer, 0.7);
          }
        } else {
          // Gentle hover spring above floor (min cruise 0.45m)
          const desiredHoverY = Math.max(v.y, groundFloor + 0.45);
          if (v.y < groundFloor + 0.5) {
            v.vy = THREE.MathUtils.damp(v.vy, (desiredHoverY - v.y) * 5, 8, dt);
          } else {
            v.vy = THREE.MathUtils.damp(v.vy, 0, 5, dt);
          }
        }

        v.y = THREE.MathUtils.clamp(v.y + v.vy * dt, groundFloor + 0.35, 84);

        // Gear shift prompt & pull handle
        v.gearShiftReady = speed > 14 && speed < 19;
        if (input.gearPullPressed || (v.gearShiftReady && input.reloadPressed)) {
          v.gearPullAnim = 0.01;
          v.steamTimer = 0.85;
          params.onGearFoley();
          params.onSteamFoley();
        }
        if (v.gearPullAnim > 0) {
          v.gearPullAnim += dt * 2.8;
          if (v.gearPullAnim >= 1) v.gearPullAnim = 0;
        }

        // Side guns: LB / LMB fires left, RB / RMB fires right!
        if (input.leftGunHeld && v.leftCd <= 0) {
          v.leftCd = 0.13;
          v.leftFlash = 1;
          this.fireSideGun(v, -1, false);
          params.onFireSound(!this.thirdPersonCamera);
        }
        if (input.rightGunHeld && v.rightCd <= 0) {
          v.rightCd = 0.13;
          v.rightFlash = 1;
          this.fireSideGun(v, 1, false);
          params.onFireSound(!this.thirdPersonCamera);
        }

        // Forgiving bump-and-slide collision
        const res = col.resolveCircleXZ(v.x + v.vx * dt, v.y, v.z + v.vz * dt, 1.45, 1.6);
        v.x = res.x;
        v.z = res.z;
        if (res.collided) {
          const dot = v.vx * res.hitNormalX + v.vz * res.hitNormalZ;
          if (dot < 0) {
            v.vx -= res.hitNormalX * dot * 1.15;
            v.vz -= res.hitNormalZ * dot * 1.15;
          }
        }

        // Visual G-force lean & bob
        const bob = Math.sin(params.elapsed * 2.6) * 0.035;
        const accelG = input.forward * -0.045;
        const rollG = v.steerSmooth * Math.min(0.14, speed * 0.008);
        v.rig.root.position.set(v.x, v.y + bob, v.z);
        v.rig.root.rotation.set(0, v.yaw, 0);
        v.rig.updateVisuals({
          dt,
          elapsed: params.elapsed,
          steer: v.steerSmooth,
          speedMps: speed,
          altM: v.y,
          pitchG: accelG,
          rollG,
          leftFire01: v.leftFlash,
          rightFire01: v.rightFlash,
          gearShiftReady: v.gearShiftReady,
          gearPullAnim01: v.gearPullAnim,
          steam01: v.steamTimer > 0 ? 1 : 0,
          breathFog01: 1 - v.warmth,
        });

        // Camera placement (1st-person cockpit default, or 3rd-person option!)
        if (this.thirdPersonCamera) {
          const camBack = 7.4;
          const camUp = 3.1;
          cameraSetChase(params.camera, v.x, v.y + bob, v.z, v.yaw, camBack, camUp);
          params.camera.fov = 75;
          params.camera.updateProjectionMatrix();
        } else {
          // Seat camera matching 10-cockpit-evolution-target.webp (FOV ~105°, wraparound consoles + top gauges + floor seam visible)
          const seatLocal = new THREE.Vector3(0, 1.44 + bob, 0.42);
          seatLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
          params.camera.position.set(v.x + seatLocal.x, v.y + seatLocal.y, v.z + seatLocal.z);
          params.camera.rotation.order = 'YXZ';
          params.camera.rotation.set(
            THREE.MathUtils.clamp(params.playerPitchOffset - 0.14 + accelG * 0.5, -0.8, 0.8),
            v.yaw + params.playerYawOffset,
            rollG * 0.55,
          );
          params.camera.fov = Math.min(112, 104 + speed * 0.25);
          params.camera.updateProjectionMatrix();
        }
      } else if (v.variant === 'enemy') {
        // Enemy black+red patrol car cruising grid & engaging player!
        const target = this.activeVehicle ?? null;
        const tx = target ? target.x : 0;
        const tz = target ? target.z : 0;
        const dx = tx - v.x;
        const dz = tz - v.z;
        const dist = Math.hypot(dx, dz);
        const orbitAngle = Math.atan2(-dx, -dz) + (dist < 22 ? 0.65 : 0);
        let diff = orbitAngle - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.yaw += THREE.MathUtils.clamp(diff, -1.6 * dt, 1.6 * dt);

        const spd = dist < 14 ? 10 : 18;
        v.vx = -Math.sin(v.yaw) * spd;
        v.vz = -Math.cos(v.yaw) * spd;
        const res = col.resolveCircleXZ(v.x + v.vx * dt, v.y, v.z + v.vz * dt, 1.5, 1.6);
        v.x = res.x;
        v.z = res.z;
        if (res.collided) v.yaw += 0.9;

        if (dist < 42 && v.leftCd <= 0) {
          v.leftCd = 0.65;
          v.leftFlash = 1;
          this.fireSideGun(v, dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw) > 0 ? 1 : -1, true);
        }

        const bob = Math.sin(params.elapsed * 2.4 + v.x) * 0.04;
        v.rig.root.position.set(v.x, v.y + bob, v.z);
        v.rig.root.rotation.set(0, v.yaw, 0);
        v.rig.updateVisuals({
          dt,
          elapsed: params.elapsed,
          steer: 0,
          speedMps: spd,
          altM: v.y,
          pitchG: 0,
          rollG: 0,
          leftFire01: v.leftFlash,
          rightFire01: v.rightFlash,
          gearShiftReady: false,
          gearPullAnim01: 0,
          steam01: 0,
          breathFog01: 0,
        });
      } else {
        // Idle player car or Team Vehicle
        const bob = Math.sin(params.elapsed * 2.1 + v.z) * 0.03;
        v.rig.root.position.set(v.x, v.y + bob, v.z);
        v.rig.root.rotation.set(0, v.yaw, 0);
      }

      if (v.rapierBody) {
        v.rapierBody.setNextKinematicTranslation({ x: v.x, y: v.y + 0.75, z: v.z });
      }
    }

    // Update vehicle gun tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      tr.z += tr.vz * dt;
      tr.mesh.position.set(tr.x, tr.y, tr.z);

      let hitSomething = false;
      if (!tr.fromEnemy) {
        for (const v of this.vehicles) {
          if (!v.alive || v.variant !== 'enemy') continue;
          if (Math.hypot(tr.x - v.x, tr.z - v.z) < 2.1 && Math.abs(tr.y - (v.y + 0.85)) < 1.3) {
            v.hp -= 24;
            hitSomething = true;
            if (v.hp <= 0) {
              v.alive = false;
              v.rig.root.visible = false;
              params.onCrewSpawnFromEnemyCar(v.x, 0, v.z, v.territoryId);
            }
            break;
          }
        }
        if (!hitSomething) {
          params.onHitEnemyAt(tr.x, tr.y, tr.z, 28);
        }
      } else if (this.activeVehicle) {
        const av = this.activeVehicle;
        if (Math.hypot(tr.x - av.x, tr.z - av.z) < 2.0 && Math.abs(tr.y - (av.y + 0.85)) < 1.3) {
          params.onHitPlayerCar(7);
          hitSomething = true;
        }
      }

      if (hitSomething || tr.life <= 0) {
        this.group.remove(tr.mesh);
        this.tracers.splice(i, 1);
      }
    }
  }

  private fireSideGun(v: VehicleEntity, side: -1 | 1, fromEnemy: boolean): void {
    const muzzle = side < 0 ? v.rig.leftGunMuzzle : v.rig.rightGunMuzzle;
    const pos = new THREE.Vector3();
    muzzle.getWorldPosition(pos);
    const fwdX = -Math.sin(v.yaw);
    const fwdZ = -Math.cos(v.yaw);
    const mesh = new THREE.Mesh(
      this.tracerGeo,
      fromEnemy ? this.enemyTracerMat : this.playerTracerMat,
    );
    mesh.position.copy(pos);
    mesh.lookAt(pos.x + fwdX * 10, pos.y, pos.z + fwdZ * 10);
    this.group.add(mesh);
    this.tracers.push({
      mesh,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      vx: fwdX * 85,
      vy: 0,
      vz: fwdZ * 85,
      life: 1.4,
      fromEnemy,
    });
  }

  public clearAll(): void {
    for (const v of this.vehicles) {
      this.group.remove(v.rig.root);
      v.rig.dispose();
    }
    for (const tr of this.tracers) {
      this.group.remove(tr.mesh);
    }
    this.vehicles.length = 0;
    this.tracers.length = 0;
    this.activeVehicle = null;
    this.teamVehicle = null;
  }
}

function cameraSetChase(
  cam: THREE.PerspectiveCamera,
  vx: number,
  vy: number,
  vz: number,
  yaw: number,
  back: number,
  up: number,
): void {
  const cx = vx + Math.sin(yaw) * back;
  const cz = vz + Math.cos(yaw) * back;
  cam.position.set(cx, vy + up, cz);
  cam.lookAt(vx - Math.sin(yaw) * 4, vy + 1.2, vz - Math.cos(yaw) * 4);
}
