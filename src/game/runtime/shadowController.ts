import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import * as B from '../babylon';

export class ShadowController {
  private tick = 1;
  private lastBuildPos = new B.Vector3(Infinity, Infinity, Infinity);
  private readonly seen = new Set<AbstractMesh>();
  private readonly renderList: AbstractMesh[] = [];
  private readonly scaledRight = new B.Vector3();
  private readonly scaledUp = new B.Vector3();
  private readonly scaledDir = new B.Vector3();

  constructor(
    private readonly sun: B.DirectionalLight,
    private readonly shadow: B.ShadowGenerator,
    private readonly staticCasters: Set<AbstractMesh>,
    private readonly streamedCasters: Set<AbstractMesh>,
    private readonly shadowDirection: B.Vector3,
    private readonly shadowRight: B.Vector3,
    private readonly shadowUp: B.Vector3,
  ) {}

  private considerMesh(m: AbstractMesh, playerPos: B.Vector3) {
    if (this.seen.has(m)) return;
    this.seen.add(m);
    if (!m.isEnabled()) return;
    const sphere = m.getBoundingInfo().boundingSphere;
    if (
      B.Vector3.Distance(sphere.centerWorld, playerPos) - sphere.radiusWorld <
      60
    ) {
      this.renderList.push(m);
    }
  }

  update(
    dt: number,
    studioOpen: boolean,
    playerPos: B.Vector3,
    playerMeshes: AbstractMesh[],
    lifeCasters: () => AbstractMesh[],
    shadowsEnabled = true,
  ) {
    const map = this.shadow.getShadowMap();
    if (!shadowsEnabled) {
      if (map && map.renderList && map.renderList.length > 0) {
        map.renderList = [];
      }
      return;
    }

    this.tick += dt;
    const moved = B.Vector3.Distance(this.lastBuildPos, playerPos);
    if (!studioOpen && (this.tick > 0.65 || moved > 8)) {
      this.tick = 0;
      this.lastBuildPos.copyFrom(playerPos);
      if (map) {
        this.seen.clear();
        this.renderList.length = 0;
        for (const m of this.staticCasters) this.considerMesh(m, playerPos);
        for (const m of playerMeshes) this.considerMesh(m, playerPos);
        for (const m of this.streamedCasters) this.considerMesh(m, playerPos);
        for (const m of lifeCasters()) this.considerMesh(m, playerPos);
        map.renderList = this.renderList.slice();
      }
    }

    const texel = 72 / 1024;
    const alongRight =
      Math.round(B.Vector3.Dot(playerPos, this.shadowRight) / texel) * texel;
    const alongUp =
      Math.round(B.Vector3.Dot(playerPos, this.shadowUp) / texel) * texel;
    const alongDepth =
      Math.round(B.Vector3.Dot(playerPos, this.shadowDirection) / texel) *
        texel -
      80;

    this.shadowRight.scaleToRef(alongRight, this.scaledRight);
    this.shadowUp.scaleToRef(alongUp, this.scaledUp);
    this.shadowDirection.scaleToRef(alongDepth, this.scaledDir);
    this.sun.position
      .copyFrom(this.scaledRight)
      .addInPlace(this.scaledUp)
      .addInPlace(this.scaledDir);
  }
}
