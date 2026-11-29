export interface Footprint {
  x: number;
  z: number;
  w: number;
  d: number;
}
/** Immutable broadphase. Insert the padded bounds, not just object centres, so
 * large buildings spanning cell boundaries cannot disappear from collision. */
export class FootprintIndex<T extends Footprint> {
  private bins = new Map<string, T[]>();
  constructor(
    items: readonly T[],
    padding = 0,
    private size = 24,
  ) {
    for (const p of items)
      for (
        let x = Math.floor((p.x - p.w / 2 - padding) / size);
        x <= Math.floor((p.x + p.w / 2 + padding) / size);
        x++
      )
        for (
          let z = Math.floor((p.z - p.d / 2 - padding) / size);
          z <= Math.floor((p.z + p.d / 2 + padding) / size);
          z++
        ) {
          const key = `${x},${z}`;
          const bin = this.bins.get(key) ?? [];
          bin.push(p);
          this.bins.set(key, bin);
        }
  }
  at(x: number, z: number): readonly T[] {
    return (
      this.bins.get(
        `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`,
      ) ?? []
    );
  }
}
