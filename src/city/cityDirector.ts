import * as THREE from 'three';
import type { CollisionWorld } from '../shared/physics';
import type { CharacterManager } from '../shared/characters';
import type { VehicleManager } from './vehiclePhysics';
import { buildGridCity, type CityBuildResult, type CityTerritory } from './cityGenerator';

export class CityDirector {
  public city: CityBuildResult | null = null;
  public escalationTier = 1;
  public controlledCount = 0;

  constructor(private readonly scene: THREE.Scene) {}

  public startCity(
    col: CollisionWorld,
    chars: CharacterManager,
    vehicles: VehicleManager,
  ): { spawnX: number; spawnY: number; spawnZ: number; spawnYaw: number } {
    this.clear(col, chars, vehicles);
    const city = buildGridCity(this.scene, col);
    this.city = city;
    this.escalationTier = 1;
    this.controlledCount = 0;

    // Player hover car inside Cozy Garage
    const gs = city.garageSpawn;
    const playerCar = vehicles.spawnVehicle('player', gs.x, gs.y, gs.z, gs.yaw, col);

    // Team Vehicle (crew carrier) parked right outside Garage with 3 AI teammates mounted!
    const ts = city.teamVehicleSpawn;
    const teamCar = vehicles.spawnVehicle('team', ts.x, ts.y, ts.z, ts.yaw, col);
    for (let i = 0; i < 3; i++) {
      const tm = chars.spawnTeammate(ts.x, 0, ts.z, i);
      tm.ridingVehicle = true;
      teamCar.rig.crewMounts[i].add(tm.body.root);
      tm.body.root.position.set(0, -0.55, 0);
      tm.body.root.rotation.set(0, 0, 0);
    }

    // Also 2 foot teammates near garage
    chars.spawnTeammate(gs.x - 3.5, 0, gs.z - 5, 0);
    chars.spawnTeammate(gs.x + 3.5, 0, gs.z - 5, 1);

    // Populate each Territory with shooters (inside + around landmark) and black+red enemy patrol car!
    for (const terr of city.territories) {
      this.populateTerritory(terr, col, chars, vehicles);
    }

    // Start player right beside / entering their car in the Garage
    void playerCar;
    return { spawnX: gs.x - 2.6, spawnY: 0, spawnZ: gs.z, spawnYaw: 0 };
  }

  private populateTerritory(
    terr: CityTerritory,
    col: CollisionWorld,
    chars: CharacterManager,
    vehicles: VehicleManager,
  ): void {
    const count = 3 + this.escalationTier;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const rad = i < 2 ? 3.5 : 13.5;
      chars.spawnShooter(
        terr.centerX + Math.cos(ang) * rad,
        0,
        terr.centerZ + Math.sin(ang) * rad,
        { territoryId: terr.id, hp: 90 + this.escalationTier * 15 },
      );
    }
    // Enemy black+red patrol hover car orbiting territory
    vehicles.spawnVehicle(
      'enemy',
      terr.centerX + 18,
      0.5,
      terr.centerZ + 18,
      Math.random() * Math.PI * 2,
      col,
      terr.id,
    );
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    col: CollisionWorld,
    chars: CharacterManager,
    vehicles: VehicleManager,
    onTerritoryTaken: (terr: CityTerritory) => void,
  ): { territorySummary: string; marketProximity01: number } {
    if (!this.city) return { territorySummary: '', marketProximity01: 0 };
    this.city.update(dt, elapsed);

    // Update mounted crew shooters inside Team Vehicle
    if (vehicles.teamVehicle) {
      const tv = vehicles.teamVehicle;
      for (const tm of chars.teammates) {
        if (!tm.ridingVehicle) continue;
        tm.x = tv.x;
        tm.y = tv.y;
        tm.z = tv.z;
      }
    }

    // Check Territory neutralization -> takeover
    let hostileTerrs = 0;
    let nearestHostileName = '';
    let nearestDist = Infinity;

    for (const terr of this.city.territories) {
      if (terr.state === 'controlled') continue;
      const shootersAlive = chars.countLivingInTerritory(terr.id);
      const carsAlive = vehicles.countLivingEnemiesInTerritory(terr.id);
      if (shootersAlive === 0 && carsAlive === 0) {
        terr.state = 'controlled';
        terr.beaconMat.color.setHex(0x28ff66);
        terr.beaconLight.color.setHex(0x28ff66);
        this.controlledCount++;
        this.escalationTier++;
        onTerritoryTaken(terr);

        // Escalate remaining hostile territories!
        const remaining = this.city.territories.filter((t) => t.state === 'hostile');
        if (remaining.length === 0) {
          // Endless war: flip furthest territory back to hostile warfront!
          const nextWave = this.city.territories[this.controlledCount % this.city.territories.length];
          nextWave.state = 'hostile';
          nextWave.beaconMat.color.setHex(0xff2818);
          nextWave.beaconLight.color.setHex(0xff2818);
          this.populateTerritory(nextWave, col, chars, vehicles);
        } else {
          // Spawn extra reinforcement wave in next nearest hostile territory
          const hot = remaining[0];
          chars.spawnShooter(hot.centerX + 5, 0, hot.centerZ + 12, {
            territoryId: hot.id,
            hp: 100 + this.escalationTier * 20,
          });
        }
      } else {
        hostileTerrs++;
        const d = Math.hypot(terr.centerX - playerPos.x, terr.centerZ - playerPos.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestHostileName = `${terr.name} (${shootersAlive} CREW, ${carsAlive} CAR)`;
        }
      }
    }

    const marketDist = playerPos.distanceTo(this.city.marketCenter);
    const marketProximity01 = THREE.MathUtils.clamp(1 - (marketDist - 15) / 95, 0.12, 1.0);

    return {
      territorySummary: `HELD: ${this.controlledCount}/${this.city.territories.length} · ESCALATION ${this.escalationTier} · TARGET: ${nearestHostileName || `${hostileTerrs} ACTIVE`}`,
      marketProximity01,
    };
  }

  public getNearestControlledRespawn(px: number, pz: number): { x: number; y: number; z: number; yaw: number } {
    if (!this.city) return { x: -24, y: 0, z: 24, yaw: 0 };
    let best = { x: this.city.garageSpawn.x - 2.6, y: 0, z: this.city.garageSpawn.z, yaw: 0 };
    let bestD = Math.hypot(best.x - px, best.z - pz);
    for (const terr of this.city.territories) {
      if (terr.state !== 'controlled') continue;
      const d = Math.hypot(terr.centerX - px, terr.centerZ - pz);
      if (d < bestD) {
        bestD = d;
        best = { x: terr.centerX, y: 0, z: terr.centerZ + 14, yaw: 0 };
      }
    }
    return best;
  }

  public clear(col: CollisionWorld, chars: CharacterManager, vehicles: VehicleManager): void {
    if (this.city) {
      this.scene.remove(this.city.group);
      this.city.dispose();
      this.city = null;
    }
    col.clear();
    chars.clearAll();
    vehicles.clearAll();
  }
}
