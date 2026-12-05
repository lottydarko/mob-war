import * as THREE from 'three';
import type { CollisionWorld } from './physics';
import type { PlayerInputState } from './types';

export class FirstPersonMovementController {
  public readonly pos = new THREE.Vector3(0, 0, 0);
  public readonly vel = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public pitch = 0;
  public roll = 0;
  public isGrounded = true;
  public stridePhase = 0;
  public horizSpeed = 0;
  public eyeHeight = 1.66;

  // Wall run state
  public wallSide: -1 | 0 | 1 = 0;
  public wallRunBlend = 0;
  public wallNormalX = 0;
  public wallNormalZ = 0;
  private wallRunTimer = 0;
  private wallCooldown = 0;

  // Camera jolt
  private joltPitch = 0;
  private joltRoll = 0;

  public addJolt(pitch: number, roll: number): void {
    this.joltPitch = THREE.MathUtils.clamp(this.joltPitch + pitch, -0.25, 0.25);
    this.joltRoll = THREE.MathUtils.clamp(this.joltRoll + roll, -0.22, 0.22);
  }

  public teleport(x: number, y: number, z: number, yaw: number, pitch = 0): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = pitch;
    this.roll = 0;
    this.wallSide = 0;
    this.wallRunBlend = 0;
    this.wallRunTimer = 0;
    this.isGrounded = true;
  }

  public update(
    dt: number,
    input: PlayerInputState,
    col: CollisionWorld,
    lockedByExec: boolean,
    airStompDiving: boolean,
    camera: THREE.PerspectiveCamera,
  ): void {
    const stepDt = Math.min(dt, 0.05);
    this.wallCooldown = Math.max(0, this.wallCooldown - stepDt);
    this.joltPitch = THREE.MathUtils.damp(this.joltPitch, 0, 10, stepDt);
    this.joltRoll = THREE.MathUtils.damp(this.joltRoll, 0, 10, stepDt);

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    if (lockedByExec) {
      this.vel.set(0, 0, 0);
      this.horizSpeed = 0;
      this.wallRunBlend = THREE.MathUtils.damp(this.wallRunBlend, 0, 12, stepDt);
    } else {
      const wantX = fwdX * input.forward + rightX * input.right;
      const wantZ = fwdZ * input.forward + rightZ * input.right;
      const wLen = Math.hypot(wantX, wantZ);
      const dirX = wLen > 0.01 ? wantX / wLen : 0;
      const dirZ = wLen > 0.01 ? wantZ / wLen : 0;

      const maxSpeed = input.crouchHeld ? 4.2 : input.sprintHeld ? 10.2 : 7.4;

      if (this.isGrounded) {
        const accel = wLen > 0.01 ? 38 : 26;
        this.vel.x = THREE.MathUtils.damp(this.vel.x, dirX * maxSpeed, accel * 0.45, stepDt);
        this.vel.z = THREE.MathUtils.damp(this.vel.z, dirZ * maxSpeed, accel * 0.45, stepDt);
        this.wallSide = 0;
        this.wallRunTimer = 0;
        if (input.jumpPressed) {
          this.vel.y = 8.4;
          this.isGrounded = false;
        }
      } else {
        // Check corridor wall running!
        const surf = col.detectWallRunSurface(this.pos.x, this.pos.y, this.pos.z, fwdX, fwdZ);
        const horizMag = Math.hypot(this.vel.x, this.vel.z);
        if (
          surf.side !== 0 &&
          this.wallCooldown <= 0 &&
          horizMag > 3.6 &&
          input.forward > 0.1 &&
          !airStompDiving
        ) {
          this.wallSide = surf.side;
          this.wallNormalX = surf.normalX;
          this.wallNormalZ = surf.normalZ;
          this.wallRunTimer += stepDt;
          // Project velocity along the wall for smooth corner-to-corner chaining
          const dot = this.vel.x * surf.normalX + this.vel.z * surf.normalZ;
          if (dot < 0) {
            this.vel.x -= surf.normalX * dot;
            this.vel.z -= surf.normalZ * dot;
          }
          // Sustain forward glide along wall
          const wallSpeed = Math.max(9.2, Math.hypot(this.vel.x, this.vel.z));
          const tanX = fwdX - surf.normalX * (fwdX * surf.normalX + fwdZ * surf.normalZ);
          const tanZ = fwdZ - surf.normalZ * (fwdX * surf.normalX + fwdZ * surf.normalZ);
          const tLen = Math.hypot(tanX, tanZ) || 1;
          this.vel.x = (tanX / tLen) * wallSpeed;
          this.vel.z = (tanZ / tLen) * wallSpeed;
          this.vel.y = Math.max(-0.9, Math.min(2.0, this.vel.y + (this.wallRunTimer < 0.9 ? 4.5 * stepDt : -2.5 * stepDt)));

          if (input.jumpPressed) {
            // Wall jump off wall (chains corner-to-corner!)
            this.vel.x += surf.normalX * 7.8 + fwdX * 3.0;
            this.vel.z += surf.normalZ * 7.8 + fwdZ * 3.0;
            this.vel.y = 8.0;
            this.wallSide = 0;
            this.wallCooldown = 0.22;
            this.wallRunTimer = 0;
          }
        } else {
          this.wallSide = 0;
          this.vel.x += dirX * 14 * stepDt;
          this.vel.z += dirZ * 14 * stepDt;
        }

        const grav = airStompDiving ? 52 : 22;
        this.vel.y -= grav * stepDt;
      }

      // Integrate XZ with collision
      const nextX = this.pos.x + this.vel.x * stepDt;
      const nextZ = this.pos.z + this.vel.z * stepDt;
      const res = col.resolveCircleXZ(nextX, this.pos.y, nextZ, 0.36, 1.72);
      this.pos.x = res.x;
      this.pos.z = res.z;
      if (res.collided) {
        const dot = this.vel.x * res.hitNormalX + this.vel.z * res.hitNormalZ;
        if (dot < 0) {
          this.vel.x -= res.hitNormalX * dot;
          this.vel.z -= res.hitNormalZ * dot;
        }
      }

      // Integrate Y with floor & ceiling
      this.pos.y += this.vel.y * stepDt;
      const floorY = col.getFloorY(this.pos.x, this.pos.y, this.pos.z, 0.34);
      const ceilY = col.getCeilingY(this.pos.x, this.pos.y, this.pos.z, 0.3);
      if (this.pos.y + 1.75 > ceilY) {
        this.pos.y = ceilY - 1.75;
        if (this.vel.y > 0) this.vel.y = 0;
      }
      if (this.pos.y <= floorY + 0.01) {
        this.pos.y = floorY;
        this.vel.y = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }

      this.horizSpeed = Math.hypot(this.vel.x, this.vel.z);
      if (this.horizSpeed > 0.3 && (this.isGrounded || this.wallSide !== 0)) {
        this.stridePhase += stepDt * this.horizSpeed * 1.9;
      }
    }

    const targetEye = input.crouchHeld ? 1.05 : 1.66;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 14, stepDt);
    this.wallRunBlend = THREE.MathUtils.damp(this.wallRunBlend, this.wallSide !== 0 ? 1 : 0, 12, stepDt);
    const targetRoll = this.wallSide * this.wallRunBlend * 0.22;
    this.roll = THREE.MathUtils.damp(this.roll, targetRoll, 12, stepDt);

    camera.position.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(
      THREE.MathUtils.clamp(this.pitch + this.joltPitch, -1.48, 1.48),
      this.yaw,
      this.roll + this.joltRoll,
    );
  }
}
