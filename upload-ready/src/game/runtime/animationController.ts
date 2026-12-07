import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { fadeWeight, gaitFrame } from '../characterAnimation';
import { setCharacterHeadVisible } from '../characterSystem';

export type PlayerAsset = Pick<
  AssetContainer,
  'rootNodes' | 'meshes' | 'animationGroups'
>;

export class AnimationController {
  private clips: Record<string, PlayerAsset['animationGroups'][number]>;
  private active = 'Idle';
  private fading: PlayerAsset['animationGroups'][number] | undefined;
  private fadeElapsed = 0.16;

  constructor(player: PlayerAsset) {
    this.clips = Object.fromEntries(
      player.animationGroups.map((g) => [g.name, g]),
    );
    this.initClips();
  }

  private initClips() {
    for (const g of Object.values(this.clips)) {
      g.stop();
      g.enableBlending = true;
      g.blendingSpeed = 0.1;
    }
    if (this.clips.Idle) {
      this.clips.Idle.enableBlending = false;
      this.clips.Idle.start(true);
      this.clips.Idle.goToFrame(this.clips.Idle.from);
      this.clips.Idle.enableBlending = true;
    }
  }

  replacePlayer(next: PlayerAsset) {
    this.clips = Object.fromEntries(
      next.animationGroups.map((g) => [g.name, g]),
    );
    this.active = '';
    this.fading = undefined;
    this.fadeElapsed = 0.16;
  }

  update(params: {
    dt: number;
    motion: string;
    actualSpeed: number;
    paused: boolean;
    interacting: boolean;
    overlayOpen: boolean;
    health: number;
    driving: boolean;
    seatPose: string;
    steering: number;
    cockpitView: boolean;
    playerMeshes: PlayerAsset['meshes'];
  }) {
    const {
      dt,
      motion,
      actualSpeed,
      paused,
      interacting,
      overlayOpen,
      health,
      driving,
      seatPose,
      steering,
      cockpitView,
      playerMeshes,
    } = params;

    if (this.active !== motion) {
      const seatTransition =
        motion.startsWith('Sit') || this.active.startsWith('Sit');
      this.fading?.stop();
      this.fading = undefined;
      const outgoing = this.clips[this.active];
      const gait = !seatTransition && outgoing && this.clips[motion];
      const phase = outgoing?.animatables[0]?.masterFrame;
      if (gait) {
        this.fading = outgoing;
        this.fadeElapsed = 0;
      } else {
        outgoing?.stop();
      }
      const incoming = this.clips[motion];
      if (incoming) {
        incoming.enableBlending =
          motion === 'SitBench' || this.active === 'SitBench' || !seatTransition;
        incoming.start(true);
        incoming.setWeightForAllAnimatables(gait ? 0 : 1);
        if (
          gait &&
          phase !== undefined &&
          this.active !== 'Idle' &&
          motion !== 'Idle'
        ) {
          incoming.goToFrame(
            gaitFrame(
              phase,
              outgoing.from,
              outgoing.to,
              incoming.from,
              incoming.to,
            ),
          );
        }
        if (seatTransition) incoming.goToFrame(incoming.from);
        if (motion.startsWith('Sit') && motion !== 'SitBench') {
          incoming.pause();
        }
      }
      this.active = motion;
    }

    if (this.fading) {
      if (!paused && !overlayOpen) this.fadeElapsed += dt;
      const weight = fadeWeight(this.fadeElapsed);
      this.clips[this.active]?.setWeightForAllAnimatables(weight);
      this.fading.setWeightForAllAnimatables(1 - weight);
      if (weight === 1) {
        this.fading.stop();
        this.fading = undefined;
      }
    }

    const freezeRatio = paused || interacting || overlayOpen || health <= 0;
    for (const group of Object.values(this.clips)) {
      group.speedRatio = freezeRatio
        ? 0
        : group.name === 'Walk'
          ? Math.max(0.2, actualSpeed / 1.012)
          : group.name === 'Run'
            ? Math.max(0.2, actualSpeed / 2.88)
            : 1;
    }

    if (driving) {
      const drivingClip = this.clips[seatPose];
      if (drivingClip) {
        drivingClip.speedRatio = 0;
        const steer = Math.max(
          0,
          Math.min(1, ((steering * 2) / 0.9 + 1) / 2),
        );
        drivingClip.goToFrame(
          drivingClip.from + steer * (drivingClip.to - drivingClip.from),
        );
      }
    }

    setCharacterHeadVisible(playerMeshes, !(driving && cockpitView));
  }
}
