/** Exploration health: genuine vehicle impacts, a short injury cooldown, and
 * slow safe recovery. Simulation time only; menus/background tabs cannot hurt
 * or heal the player. No combat or fall system is implied. */
export class PlayerVitals {
  health = 100;
  private sinceImpact = 15;
  reset() {
    this.health = 100;
    this.sinceImpact = 15;
  }
  step(dt: number, impactSpeed: number) {
    if (this.health <= 0) return;
    const elapsed = Math.max(0, Math.min(dt, 0.1));
    this.sinceImpact += elapsed;
    if (impactSpeed > 3 && this.sinceImpact >= 1.5) {
      this.health = Math.max(
        0,
        this.health - Math.min(70, (impactSpeed - 3) * 4),
      );
      this.sinceImpact = 0;
    } else if (this.sinceImpact > 12) {
      this.health = Math.min(100, this.health + elapsed * 1.8);
    }
  }
}
