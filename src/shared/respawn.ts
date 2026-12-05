/**
 * Immediate Manual Respawn (shared law across Maze & Grid City):
 * Death is a blink — no timer, no death screen.
 * Waits for player's respawn input, then respawns instantly at checkpoint.
 */
export interface RespawnAnchor {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export class ImmediateRespawnSystem {
  public dead = false;
  public anchor: RespawnAnchor = { x: 0, y: 0, z: 0, yaw: 0 };

  public setAnchor(x: number, y: number, z: number, yaw: number): void {
    this.anchor = { x, y, z, yaw };
  }

  public triggerDeath(): void {
    this.dead = true;
  }

  public tryManualRespawn(respawnPressed: boolean): RespawnAnchor | null {
    if (!this.dead || !respawnPressed) return null;
    this.dead = false;
    return { ...this.anchor };
  }
}
