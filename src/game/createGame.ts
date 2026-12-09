import '@babylonjs/loaders/glTF';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { loadingStage } from '../graphics/loadingProgress';
import { installRenderAudit } from '../graphics/renderAudit';
import { checkAborted } from '../graphics/rendererPolicy';
import * as B from './babylon';
import { createCharacterSystem } from './characterSystem';
import { createCityArt, createFrontageArt } from './cityArt';
import { districtAt, type DistrictName } from './cityLayout';
import { createCityLife } from './cityLife';
import { createCoastalLandscape } from './coastalLandscape';
import { CODING_CHALLENGES } from './codingChallenges';
import { CITY_ARRIVAL, DriveObjective } from './driveObjective';
import {
  checkpointSpawn,
  readCheckpoint,
  saveCheckpoint,
} from './explorationSave';
import { createGameAudio } from './gameAudio';
import { gameBridge } from './gameBridge';
import { clearInteractionRay } from './interactionSight';
import {
  CITY_SEATS,
  InteractionRegistry,
  PlayerSeating,
  SeatReservations,
  type Interaction,
} from './interactions';
import { stepLocomotion } from './locomotion';
import {
  groundHeight,
  moveWithCollision,
  nearEntrance,
  SPAWN,
} from './movement';
import { readPlayerIdentity } from './playerIdentity';
import { PlayerProgression } from './progression';
import {
  AnimationController,
  type PlayerAsset,
} from './runtime/animationController';
import { CameraController } from './runtime/cameraController';
import { ShadowController } from './runtime/shadowController';
import {
  setupAtmosphere,
  setupLeonidaWorldProps,
  setupPlanting,
  setupPlazaMarkers,
  setupPostProcessing,
} from './runtime/worldSetup';
import { LeonidaWorldManager } from './leonidaEvents';
import {
  loadAcademyState,
  saveAcademyState,
  type AcademyLessonId,
  type GarageUpgradeId,
} from './beginnerAcademy';
import { CombatManager } from './combatSystem';
import { LAB_FACILITIES, RADAR_JAMMERS } from './labHeists';
import { createAcademyInterior } from './runtime/academyInterior';
import { createLeonidaLabsVisuals } from './runtime/leonidaLabsVisuals';
import { clearWalkSegment } from './sidewalks';
import {
  INITIAL_GAME_STATE,
  NEON_THEMES,
  RADIO_STATIONS,
  type GameState,
} from './state';
import {
  qualitySetting,
  resolveQualityProfile,
  type QualityPreset,
  type ResolvedQualityTier,
} from '../graphics/graphicsSettings';
import { dayPhaseLabel, daylightAt, formatClock, gameHour } from './dayCycle';
import { WantedSystem } from './wantedSystem';
import { WeatherSystem } from './weatherSystem';
import { loadStreamedAsset } from './streamedAsset';
import { selectRayTarget, type InteractionContext } from './targeting';
import { createTerminalSystem } from './terminalSystem';
import { createTrafficInfrastructure } from './trafficInfrastructure';
import { PlayerVitals } from './vitals';
import { createWorldStreaming } from './worldStreaming';
import { DRIVING_VIEWS } from './drivingCamera';

type ActionSummary = GameState['actions'][number];

function actionsEqual(a: ActionSummary[], b: ActionSummary[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].label !== b[i].label ||
      a[i].disabled !== b[i].disabled ||
      a[i].hint !== b[i].hint
    ) {
      return false;
    }
  }
  return true;
}

export async function createGame(
  scene: B.Scene,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
): Promise<() => void> {
  let disposed = false;
  let ownedDiagnostics: object | undefined;
  let overlayOpen = false;
  let opening = 'intro';
  try {
    if (localStorage.getItem('codeverse:visited')) opening = 'menu';
  } catch {
    /* Optional browser storage. */
  }
  let menuIsPause = false;
  let openingStarted = performance.now();
  let gameplayBlend = 1;
  let openingEnd = { x: 0, y: 10, z: 39 };
  let openingTarget = { x: 0, y: 2, z: -3 };

  const keys = new Set<string>();
  const listeners: Array<() => void> = [];
  const on = (target: EventTarget, name: string, fn: EventListener) => {
    target.addEventListener(name, fn);
    listeners.push(() => target.removeEventListener(name, fn));
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    listeners.splice(0).forEach((f) => f());
    keys.clear();
    if (window.__CODEVERSE__ === ownedDiagnostics) delete window.__CODEVERSE__;
  };

  signal.addEventListener('abort', dispose, { once: true });
  listeners.push(() => signal.removeEventListener('abort', dispose));
  listeners.push(gameBridge.installWindowCommandRelay(window));

  try {
    checkAborted(signal);

    const oldCamera = scene.activeCamera;
    const camera = new B.ArcRotateCamera(
      'third-person',
      Math.PI / 2,
      1.61,
      7.4,
      new B.Vector3(SPAWN.x, 1.6, SPAWN.z),
      scene,
    );
    scene.activeCamera = camera;
    oldCamera?.dispose();
    camera.fov = (68 * Math.PI) / 180;
    camera.minZ = 0.25;
    camera.maxZ = 900;
    camera.lowerRadiusLimit = 0.035;
    camera.upperRadiusLimit = null;
    camera.lowerBetaLimit = 0.5;
    camera.upperBetaLimit = 1.67;
    camera.wheelPrecision = 30;
    camera.panningSensibility = 0;
    camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
    // ArcRotate supplies projection/view only; CameraController owns camera state.
    camera.detachControl();

    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'CodeVerse playable third-person world');

    const atmosphere = await setupAtmosphere(scene, signal);
    const { shadow, daylight, sun, shadowDirection, shadowRight, shadowUp } =
      atmosphere;

    const load = async (file: string) => {
      loadingStage('Loading ' + file);
      const container = await loadStreamedAsset(
        '/assets/world/' + file,
        scene,
        signal,
      );
      if (signal.aborted || disposed) {
        container.dispose();
        checkAborted(signal);
        throw new Error('Scene loading cancelled');
      }
      container.addAllToScene();
      return container;
    };

    const renovation = await load('city.glb');
    scene.skipPointerMovePicking = true;
    const coastal = createCoastalLandscape(scene, shadow);
    listeners.push(() => coastal.dispose());

    const audio = createGameAudio();
    listeners.push(() => audio.dispose());

    const progression = new PlayerProgression();
    gameBridge.publishProgression(progression.snapshot());

    for (const m of renovation.meshes) {
      m.freezeWorldMatrix();
      m.doNotSyncBoundingInfo = true;
      m.cullingStrategy = B.Mesh.CULLINGSTRATEGY_BOUNDINGSPHERE_ONLY;
      m.receiveShadows = true;
      const landscape = m.name.includes('landscape context');
      m.isPickable =
        !landscape &&
        !/paving|stone units|wearing course|road|carriageway|sidewalk|coursing|substrate|landform/.test(
          m.name,
        );
      const contextOrGround =
        /^(context |contoured |aggregate road|continuous road|north sidewalk|south sidewalk|approach stone|limestone paving|pedestrian crossing|city aggregate carriageway|city sawn sidewalk|city distant landform|market parking pad|River Gardens raised lawn)/.test(
          m.name,
        );
      if (m.getTotalVertices() && !landscape && !contextOrGround)
        shadow.addShadowCaster(m);
    }

    const streamedCasters = new Set<AbstractMesh>();
    const streaming = await createWorldStreaming(
      scene,
      signal,
      (container) => {
        for (const m of container.meshes) {
          m.freezeWorldMatrix();
          m.doNotSyncBoundingInfo = true;
          m.cullingStrategy = B.Mesh.CULLINGSTRATEGY_BOUNDINGSPHERE_ONLY;
          m.receiveShadows = true;
          m.isPickable = m.getTotalVertices() > 0;
          if (m.material instanceof B.PBRMaterial && m.material.alpha < 1) {
            m.material.indexOfRefraction = 1.5;
            m.material.useRadianceOverAlpha = true;
            m.material.useSpecularOverAlpha = true;
          } else if (m.getTotalVertices()) {
            shadow.addShadowCaster(m);
            streamedCasters.add(m);
          }
        }
      },
      (container) => {
        for (const m of container.meshes) {
          shadow.removeShadowCaster(m);
          streamedCasters.delete(m);
        }
      },
    );
    listeners.push(() => streaming.dispose());
    await streaming.prime(SPAWN);

    scene.metadata = {
      ...scene.metadata,
      streaming: streaming.diagnostics,
      inspectDistrict: new URLSearchParams(window.location.search).has(
        'renderAudit',
      )
        ? streaming.prime
        : undefined,
    };

    const markers = setupPlazaMarkers(scene, shadow);
    listeners.push(() => markers.dispose());
    const leonidaProps = setupLeonidaWorldProps(scene);
    listeners.push(() => leonidaProps.dispose());

    const { crowns, plantedRoots } = await setupPlanting(scene, shadow, load);

    const cameraController = new CameraController(camera, scene, crowns);
    const { rig, driving: drivingCamera } = cameraController;

    let drag: { id: number; x: number; y: number } | undefined;
    on(canvas, 'pointerdown', ((e: PointerEvent) => {
      if (e.button !== 0 || overlayOpen) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
      canvas.focus();
      e.preventDefault();
    }) as EventListener);
    on(canvas, 'pointermove', ((e: PointerEvent) => {
      if (overlayOpen || !drag || drag.id !== e.pointerId) return;
      rig.drag(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }) as EventListener);
    const releaseDrag = () => {
      drag = undefined;
    };
    on(canvas, 'pointerup', releaseDrag);
    on(canvas, 'pointercancel', releaseDrag);
    on(canvas, 'lostpointercapture', releaseDrag);
    on(canvas, 'wheel', ((e: WheelEvent) => {
      e.preventDefault();
      if (!overlayOpen) rig.zoom(e.deltaY);
    }) as EventListener);

    const hero = await load('hero.glb');
    let player: PlayerAsset = hero;

    const claims = new SeatReservations();
    const seating = new PlayerSeating(claims);
    const interactions = new InteractionRegistry();
    loadingStage('Preparing resident rigs and vehicles');
    const life = await createCityLife(scene, hero, shadow, signal, claims);
    listeners.push(() => life.dispose());
    const roadSignals = createTrafficInfrastructure(scene);
    listeners.push(() => roadSignals.dispose());

    const playerRoot = new B.TransformNode('player-controller', scene);
    for (const n of [...player.rootNodes]) n.parent = playerRoot;
    playerRoot.position.set(SPAWN.x, 0, SPAWN.z);
    playerRoot.rotation.y = Math.PI;

    const driveObjective = new DriveObjective();
    const completedSet = () =>
      new Set(progression.snapshot().completedChallenges);

    const terminals = createTerminalSystem(
      scene,
      shadow,
      (id) => completedSet().has(id),
      (challenge) => {
        state.interacting = true;
        keys.clear();
        audio.terminalBeep();
        gameBridge.publishTerminal(challenge);
        publish();
      },
    );
    listeners.push(() => terminals.dispose());

    let selectedAction: string | null = null;
    let cycledAction: string | null = null;
    let lastPublishedActions: ActionSummary[] = [];
    let lastPublishedSelected: string | null = null;
    let lastPublishedObjectiveStage = driveObjective.progress.stage;

    interactions.register(() =>
      life.driving || seating.active
        ? []
        : life.residentInteractions(playerRoot.position).map((action) => ({
            ...action,
            perform: () => {
              if (action.perform()) {
                state.interacting = true;
                keys.clear();
                publish();
              }
            },
          })),
    );

    interactions.register(() =>
      life.driving || seating.active ? [] : terminals.interactions(),
    );

    interactions.register(() =>
      life.driving || seating.active
        ? []
        : CITY_SEATS.map((seat) => {
            const owner = claims.owner(seat.id);
            const dx = playerRoot.position.x - seat.x;
            const dz = playerRoot.position.z - seat.z;
            const behind =
              dx * Math.sin(seat.yaw) + dz * Math.cos(seat.yaw) < -0.4;
            return {
              id: seat.id,
              kind: 'seat' as const,
              hint: 'Approach the front · E to sit',
              directional: true,
              position: seat,
              radius: 2.1,
              priority: 4,
              label: 'Sit',
              disabled: owner
                ? 'Seat occupied'
                : behind
                  ? 'Approach the front of the bench'
                  : !clearWalkSegment(playerRoot.position, {
                        x: seat.x + Math.sin(seat.yaw) * 1.1,
                        z: seat.z + Math.cos(seat.yaw) * 1.1,
                      })
                    ? 'Approach from a clear path'
                    : undefined,
              perform: () => {
                seating.enter(seat, playerRoot.position, playerRoot.rotation.y);
              },
            };
          }),
    );

    interactions.register(() => {
      if (seating.active)
        return [
          {
            id: 'stand',
            mode: 'seated' as const,
            kind: 'seat',
            position: playerRoot.position,
            radius: 1,
            priority: 10,
            label: 'Stand up',
            disabled:
              seating.phase !== 'seated'
                ? 'Please wait'
                : seating.standTarget((p) => life.blocks(p))
                  ? undefined
                  : 'Stand area obstructed',
            hint: 'E to stand when the exit is clear',
            perform: () => seating.stand((p) => life.blocks(p)),
          },
        ];
      if (life.driving)
        return [
          {
            id: 'exit-vehicle',
            mode: 'vehicle' as const,
            kind: 'vehicle',
            position: playerRoot.position,
            radius: 1,
            priority: 10,
            label: 'Exit vehicle',
            disabled: life.exitUnavailable(),
            hint: 'Stop in a clear space · E to exit',
            perform: () => life.interact(playerRoot),
          },
        ];
      return life
        .availableVehicles(playerRoot.position)
        .filter(
          (car) =>
            Math.hypot(
              car.x - playerRoot.position.x,
              car.z - playerRoot.position.z,
            ) < 4.4,
        )
        .map((car) => ({
          id: 'vehicle-' + car.id,
          kind: 'vehicle' as const,
          position: car,
          radius: 4.4,
          priority: 2,
          label: car.label,
          disabled: life.entryUnavailable(playerRoot.position, car.id),
          hint: car.hijack
            ? 'Driver present · E to commandeer (adds Heat)'
            : 'Driver seat · E to enter',
          perform: () =>
            life.interact(playerRoot, car.id, () => {
              wanted.recordHijack();
              audio.uiSuccess();
              gameBridge.publishToast(
                'Vehicle Commandeered',
                'Patrol alert · 2-Star Heat triggered',
              );
            }),
        }));
    });

    interactions.register(() => {
      if (life.driving || seating.active) return [];
      return labsVisuals.interactions(
        playerRoot.position,
        () => {
          academyOpen = true;
          overlayOpen = true;
          keys.clear();
          academyInterior.open();
          audio.door();
          publish();
        },
        (challenge) => {
          gameBridge.publishTerminal(challenge);
          state.interacting = true;
          publish();
        },
      );
    });

    interactions.register(() =>
      [
        {
          id: 'plaza-information',
          kind: 'location' as const,
          hint: 'Welcome and place information',
          position: { x: 0, z: 1.8 },
          radius: 18,
          priority: 0,
          label: 'Discover CodeVerse',
          disabled: !nearEntrance(playerRoot.position) ? '' : undefined,
          perform: () => {
            if (nearEntrance(playerRoot.position)) state.interacting = true;
          },
        },
      ].filter(
        () =>
          !life.driving && !seating.active && nearEntrance(playerRoot.position),
      ),
    );

    const forward = () => ({
      x: Math.sin(playerRoot.rotation.y),
      z: Math.cos(playerRoot.rotation.y),
    });

    const visibility = new Map<string, boolean>();
    const scratchEye = new B.Vector3();
    const scratchTarget = new B.Vector3();
    const anchor = (i: Interaction) => ({
      x: i.position.x,
      y:
        groundHeight(i.position.z, i.position.x) +
        (i.targetHeight ?? (i.kind === 'resident' ? 1.4 : 1)),
      z: i.position.z,
    });
    const interactionContext = (): InteractionContext => ({
      mode: life.driving ? 'vehicle' : seating.active ? 'seated' : 'on-foot',
      visible: (i) => {
        if (i.mode === 'vehicle' || i.mode === 'seated') return true;
        const to = anchor(i);
        const key = `${i.id}:${to.x}:${to.z}:${playerRoot.position.x}:${playerRoot.position.z}`;
        let clear = visibility.get(key);
        if (clear === undefined) {
          scratchEye.set(
            playerRoot.position.x,
            playerRoot.position.y + 1.5,
            playerRoot.position.z,
          );
          scratchTarget.set(to.x, to.y, to.z);
          clear =
            clearInteractionRay(scene, scratchEye, scratchTarget) &&
            clearInteractionRay(scene, camera.position, scratchTarget);
          visibility.set(key, clear);
        }
        return clear;
      },
    });

    let aimedTarget: string | null = null;
    let lastAimed: string | null = null;
    const contextualActions = () =>
      state.health > 0 &&
      !state.interacting &&
      !overlayOpen &&
      !state.paused &&
      opening === 'playing'
        ? interactions.available(
            playerRoot.position,
            forward(),
            interactionContext(),
          )
        : [];

    const currentAction = (precomputed?: Interaction[]) => {
      const choices = precomputed ?? contextualActions();
      const aimed =
        !life.driving && !seating.active
          ? selectRayTarget(choices, camera.getForwardRay(30), anchor)
          : undefined;
      aimedTarget = aimed?.id ?? null;
      if (cycledAction && !choices.some((i) => i.id === cycledAction))
        cycledAction = null;
      if (!cycledAction && aimedTarget && aimedTarget !== lastAimed)
        selectedAction = aimedTarget;
      lastAimed = aimedTarget;
      if (!choices.some((i) => i.id === selectedAction))
        selectedAction = choices[0]?.id ?? null;
      return choices.find((i) => i.id === selectedAction);
    };

    const useAction = (id?: string) => {
      if (
        overlayOpen ||
        opening !== 'playing' ||
        state.paused ||
        state.interacting ||
        state.health <= 0
      ) {
        return;
      }
      visibility.clear();
      interactions.trigger(
        id ?? state.selectedAction ?? '',
        playerRoot.position,
        forward(),
        interactionContext(),
      );
      keys.clear();
      publish();
    };

    for (const m of player.meshes) {
      shadow.addShadowCaster(m);
      m.receiveShadows = true;
      m.isPickable = false;
    }

    const animController = new AnimationController(player);
    const characters = createCharacterSystem(
      scene,
      canvas,
      signal,
      life.characterSource,
      playerRoot,
      hero,
      shadow,
      (next) => {
        player = next;
        animController.replacePlayer(next);
      },
    );
    // Borrowed avatar materials must outlive every active/preview copy.
    listeners.unshift(() => characters.dispose());
    await characters.restore();

    listeners.push(createCityArt(scene));
    const frontage = createFrontageArt(scene);
    listeners.push(() => frontage.dispose());
    for (const mesh of frontage.meshes) shadow.addShadowCaster(mesh);

    const staticCasters = new Set(shadow.getShadowMap()?.renderList ?? []);
    const shadowController = new ShadowController(
      sun,
      shadow,
      staticCasters,
      streamedCasters,
      shadowDirection,
      shadowRight,
      shadowUp,
    );

    const post = setupPostProcessing(
      scene,
      camera,
      daylight,
      player.meshes,
      shadow,
      staticCasters,
    );
    listeners.push(() => post.dispose());

    const vitals = new PlayerVitals();
    const wanted = new WantedSystem();
    const weather = new WeatherSystem();
    const leonida = new LeonidaWorldManager();
    const combat = new CombatManager(
      LAB_FACILITIES.flatMap((lab) =>
        lab.guards.map((g) => ({
          ...g,
          labId: lab.id,
          homeX: g.x,
          homeZ: g.z,
          maxHp: g.hp,
        })),
      ),
    );
    const labsVisuals = createLeonidaLabsVisuals(scene, signal, combat.guards);
    listeners.push(() => labsVisuals.dispose());
    const academyInterior = createAcademyInterior(scene, canvas);
    listeners.push(() => academyInterior.dispose());
    let academyState = loadAcademyState();
    let academyOpen = false;
    const labsHacked: string[] = [];
    let alarmTimer = 0;
    let timeOffsetHours = 0;
    let headlights = true;
    let radioIdx = 0;
    let neonIdx = 0;
    try {
      const savedNeon = localStorage.getItem('codeverse:neon');
      const found = NEON_THEMES.findIndex((t) => t.id === savedNeon);
      if (found >= 0) neonIdx = found;
    } catch {
      /* optional storage */
    }
    life.setNeonColor(NEON_THEMES[neonIdx].hex);
    let jumpY = 0;
    let jumpVelY = 0;
    let impactFlash = 0;
    let qualityPreset: QualityPreset = 'auto';
    try {
      qualityPreset = qualitySetting(localStorage.getItem('codeverse:quality'));
    } catch {
      /* optional storage */
    }
    let autoTier: ResolvedQualityTier = 'balanced';
    let fpsSampleTimer = 0;
    let highFpsStreak = 0;
    let lowFpsStreak = 0;
    let cachedTriangles = 0;
    let triangleTimer = 2;
    let currentFps = 60;
    post.applyQuality(resolveQualityProfile(qualityPreset, autoTier));
    let playerIdentity = readPlayerIdentity();
    let plantingTick = 1;
    let state: GameState = { ...INITIAL_GAME_STATE };
    let phase = 0;
    let lastNotify = 0;
    let footstepDistance = 0;
    let impactCooldown = 0;
    let lastDistrict: DistrictName | null = null;
    let locomotion = { vx: 0, vz: 0 };

    const computeGear = (speedMps: number, driving: boolean): string => {
      if (!driving) return 'N';
      if (speedMps < -0.5) return 'R';
      const kmh = Math.abs(speedMps) * 3.6;
      if (kmh < 2) return 'N';
      if (kmh < 32) return '1';
      if (kmh < 68) return '2';
      if (kmh < 108) return '3';
      if (kmh < 152) return '4';
      if (kmh < 195) return '5';
      return '6';
    };

    const publish = () => {
      visibility.clear();
      const action = currentAction();
      const actions = contextualActions().map(
        ({ id, label, disabled, hint }) => ({
          id,
          label,
          disabled,
          hint,
        }),
      );
      state = {
        ...state,
        playerIdentity,
        driving: life.driving,
        cameraView: life.driving
          ? DRIVING_VIEWS[drivingCamera.mode]
          : 'On foot',
        motion: life.driving
          ? 'Driving'
          : state.motion === 'Driving'
            ? 'Idle'
            : state.motion,
        speed: life.driving
          ? Math.abs(life.vehicle.speed)
          : state.driving
            ? 0
            : state.speed,
        nearVehicle: !life.driving && life.nearby(playerRoot.position),
        availableVehicle: life.driving
          ? null
          : (life.availableVehicles(playerRoot.position)[0] ?? null),
        seated: seating.active,
        interactionMode: life.driving
          ? 'vehicle'
          : seating.active
            ? 'seated'
            : 'on-foot',
        aimedTarget,
        selectedAction,
        interactionLabel: action?.label ?? null,
        interactionDisabled: action?.disabled ?? null,
        actions,
        wanted: wanted.snapshot(),
        cash: leonida.cash,
        stamina: Math.round(combat.stamina),
        academyOpen,
        academy: academyState,
        labsHacked: [...labsHacked],
        alarmActive: alarmTimer > 0,
      };
      lastPublishedActions = actions;
      lastPublishedSelected = selectedAction;
      lastPublishedObjectiveStage = state.objective.stage;
      gameBridge.publishState(state);
    };

    const reset = () => {
      life.endConversation();
      gameBridge.publishTerminal(null);
      cycledAction = null;
      seating.reset();
      life.reset(playerRoot);
      vitals.reset();
      wanted.reset();
      impactFlash = 0;
      playerRoot.position.set(SPAWN.x, 0, SPAWN.z);
      playerRoot.rotation.y = Math.PI;
      locomotion = { vx: 0, vz: 0 };
      state = { ...INITIAL_GAME_STATE };
      saveCheckpoint(SPAWN.x, SPAWN.z, Math.PI);
      rig.reset(playerRoot.position);
      camera.setTarget(new B.Vector3(SPAWN.x, 1.6, SPAWN.z), false, true, true);
      camera.alpha = rig.yaw.value;
      camera.beta = rig.pitch.value;
      camera.radius = rig.arm.value;
      camera.getViewMatrix(true);
      keys.clear();
      publish();
    };

    const checkpoint = checkpointSpawn(readCheckpoint(), (p) => life.blocks(p));
    playerRoot.position.set(
      checkpoint.x,
      groundHeight(checkpoint.z, checkpoint.x),
      checkpoint.z,
    );
    playerRoot.rotation.y = checkpoint.heading;
    state.x = checkpoint.x;
    state.z = checkpoint.z;
    state.heading = checkpoint.heading;
    rig.reset(playerRoot.position);

    let saveElapsed = 0;
    let lightElapsed = 1;
    const saveExploration = () => {
      if (
        !life.driving &&
        !seating.active &&
        !state.interacting &&
        state.health > 0
      ) {
        saveCheckpoint(
          playerRoot.position.x,
          playerRoot.position.z,
          playerRoot.rotation.y,
        );
      }
    };
    on(window, 'pagehide', saveExploration);

    listeners.push(
      gameBridge.onCommand((cmd) => {
        switch (cmd.type) {
          case 'action':
            useAction(cmd.id);
            break;
          case 'objective-start':
            if (opening === 'playing' && !state.interacting) {
              driveObjective.start();
              publish();
            }
            break;
          case 'conversation-action':
            if (!state.interacting) return;
            state.interacting = life.conversationAction(
              cmd.action,
              playerRoot.position,
            );
            keys.clear();
            publish();
            break;
          case 'opening': {
            const previous = opening;
            opening = cmd.phase;
            if (opening === 'menu' && previous === 'playing') {
              life.endConversation();
              gameBridge.publishTerminal(null);
              state.interacting = false;
              saveExploration();
              menuIsPause = true;
              openingEnd = {
                x: camera.position.x,
                y: camera.position.y,
                z: camera.position.z,
              };
              openingTarget = {
                x: camera.target.x,
                y: camera.target.y,
                z: camera.target.z,
              };
            }
            if (opening === 'intro') menuIsPause = false;
            keys.clear();
            if (opening === 'intro') openingStarted = performance.now();
            if (opening === 'playing' && previous !== 'playing') {
              openingEnd = {
                x: camera.position.x,
                y: camera.position.y,
                z: camera.position.z,
              };
              openingTarget = {
                x: camera.target.x,
                y: camera.target.y,
                z: camera.target.z,
              };
              gameplayBlend = 0;
            }
            publish();
            break;
          }
          case 'exposure':
            if (Number.isFinite(cmd.value)) {
              scene.imageProcessingConfiguration.exposure = Math.max(
                0.75,
                Math.min(1.3, cmd.value),
              );
            }
            break;
          case 'quality':
            qualityPreset = cmd.preset;
            lowFpsStreak = 0;
            highFpsStreak = 0;
            post.applyQuality(resolveQualityProfile(qualityPreset, autoTier));
            publish();
            break;
          case 'overlay':
            if (overlayOpen === cmd.open) return;
            overlayOpen = cmd.open;
            keys.clear();
            drag = undefined;
            locomotion.vx = locomotion.vz = 0;
            if (!overlayOpen) canvas.focus();
            publish();
            break;
          case 'resume':
            state.paused = false;
            state.interacting = false;
            gameBridge.publishTerminal(null);
            keys.clear();
            canvas.focus();
            publish();
            break;
          case 'reset':
            reset();
            break;
          case 'player-identity':
            playerIdentity = readPlayerIdentity();
            publish();
            break;
          case 'dismiss':
          case 'terminal-close':
            life.endConversation();
            gameBridge.publishTerminal(null);
            state.interacting = false;
            keys.clear();
            canvas.focus();
            publish();
            break;
          case 'terminal-draft':
            progression.saveDraft(cmd.challengeId, cmd.code);
            break;
          case 'cycle-weather': {
            const next = weather.cycle();
            gameBridge.publishToast(
              'Leonida Weather',
              weather.snapshot().label,
            );
            void next;
            publish();
            break;
          }
          case 'cycle-time': {
            timeOffsetHours = (timeOffsetHours + 3) % 24;
            const hr = gameHour(life.clock, timeOffsetHours);
            gameBridge.publishToast(
              `Time · ${formatClock(hr)}`,
              dayPhaseLabel(hr),
            );
            publish();
            break;
          }
          case 'toggle-headlights':
            headlights = !headlights;
            publish();
            break;
          case 'cycle-radio': {
            radioIdx = (radioIdx + 1) % RADIO_STATIONS.length;
            const st = RADIO_STATIONS[radioIdx];
            audio.setRadio(st.id);
            gameBridge.publishToast(
              'Vice FM Radio',
              `${st.label} · ${st.freq}`,
            );
            publish();
            break;
          }
          case 'cycle-neon': {
            neonIdx = (neonIdx + 1) % NEON_THEMES.length;
            const theme = NEON_THEMES[neonIdx];
            life.setNeonColor(theme.hex);
            try {
              localStorage.setItem('codeverse:neon', theme.id);
            } catch {
              /* optional storage */
            }
            gameBridge.publishToast('Garage Underglow', theme.label);
            publish();
            break;
          }
          case 'repair-vehicle': {
            if (!life.driving) break;
            if (life.vehicleIntegrity >= 100) {
              gameBridge.publishToast('Garage', 'Vehicle already at 100%');
              break;
            }
            if (!leonida.spendCash(50)) {
              gameBridge.publishToast('Garage', 'Need $50 for quick repair');
              break;
            }
            life.repairVehicle();
            audio.uiSuccess();
            gameBridge.publishToast(
              'Vehicle Repaired',
              '$-50 · 100% integrity',
            );
            publish();
            break;
          }
          case 'honk-horn': {
            if (life.driving && !state.paused) {
              audio.horn();
              life.honkHorn(playerRoot.position);
            }
            break;
          }
          case 'swap-protagonist': {
            if (
              life.driving ||
              seating.active ||
              state.interacting ||
              state.paused
            ) {
              gameBridge.publishToast(
                'Protagonist Swap',
                'Exit vehicle or dialog to swap',
              );
              break;
            }
            const next = leonida.swapProtagonist(
              playerRoot.position,
              playerRoot.rotation.y,
            );
            const safe = checkpointSpawn(
              {
                version: 1,
                x: next.x,
                z: next.z,
                heading: next.heading,
                savedAt: Date.now(),
              },
              (p) => life.blocks(p),
            );
            jumpY = 0;
            jumpVelY = 0;
            playerRoot.position.set(
              safe.x,
              groundHeight(safe.z, safe.x),
              safe.z,
            );
            playerRoot.rotation.y = safe.heading;
            rig.reset(playerRoot.position);
            audio.uiSuccess();
            gameBridge.publishToast(`Switched to ${next.name}`, next.tagline);
            publish();
            break;
          }
          case 'start-race': {
            const race = leonida.startRace(cmd.raceId);
            audio.uiSuccess();
            gameBridge.publishToast(
              race.title,
              `Reach ${race.totalCheckpoints} checkpoints · $${race.rewardCash} prize`,
            );
            publish();
            break;
          }
          case 'cancel-race':
            leonida.cancelRace();
            publish();
            break;
          case 'terminal-complete': {
            const challenge =
              CODING_CHALLENGES.find((c) => c.id === cmd.challengeId) ??
              LAB_FACILITIES.find((l) => l.challenge.id === cmd.challengeId)
                ?.challenge ??
              RADAR_JAMMERS.find((j) => j.challenge.id === cmd.challengeId)
                ?.challenge;
            if (!challenge) break;
            const reward = progression.completeChallenge(
              challenge.id,
              challenge.xp,
              cmd.code,
            );
            gameBridge.publishProgression(reward.snapshot);

            const lab = LAB_FACILITIES.find(
              (l) => l.challenge.id === cmd.challengeId,
            );
            const jammer = RADAR_JAMMERS.find(
              (j) => j.challenge.id === cmd.challengeId,
            );
            if (lab) {
              if (!labsHacked.includes(lab.id)) labsHacked.push(lab.id);
              leonida.addCash(lab.rewardCash);
              alarmTimer = 28;
              audio.alarm();
              wanted.reportOffense(
                'Resisting Patrol',
                lab.wantedStarsOnBreach * 24,
                lab.wantedStarsOnBreach,
              );
              if (
                lab.kind === 'army-lab' &&
                !academyState.upgrades.includes('vice-apc-spawn')
              ) {
                academyState = {
                  ...academyState,
                  upgrades: [...academyState.upgrades, 'vice-apc-spawn'],
                };
                saveAcademyState(academyState);
                labsVisuals.spawnApcOutsideHq();
              }
              gameBridge.publishToast(
                `BREACH ALARM · +$${lab.rewardCash}`,
                `${lab.name} hacked · ${lab.wantedStarsOnBreach}★ Pursuit!`,
                reward.xpAwarded,
              );
              publish();
              break;
            }
            if (jammer) {
              wanted.heat = Math.max(0, wanted.heat - 55);
              wanted.stars =
                wanted.heat >= 15 ? Math.max(0, wanted.stars - 2) : 0;
              audio.uiLevelUp();
              gameBridge.publishToast(
                'Police Radar Scrambled',
                'Dispatch feed disrupted — Wanted Heat dropped!',
                reward.xpAwarded,
              );
              publish();
              break;
            }
            if (reward.newlyCompleted) {
              leonida.addCash(200);
              if (reward.leveledUp) audio.uiLevelUp();
              else audio.uiSuccess();
              gameBridge.publishToast(
                reward.leveledUp
                  ? `Level ${reward.snapshot.level} · ${reward.snapshot.rank}`
                  : 'Terminal Solved · +$200',
                challenge.title,
                reward.xpAwarded,
              );
            } else {
              audio.uiSuccess();
            }
            break;
          }
          case 'open-academy':
            if (opening === 'playing' && !life.driving) {
              academyOpen = true;
              overlayOpen = true;
              keys.clear();
              academyInterior.open();
              audio.door();
              publish();
            }
            break;
          case 'close-academy':
            if (academyOpen) {
              academyOpen = false;
              overlayOpen = false;
              academyInterior.close();
              audio.door();
              canvas.focus();
              publish();
            }
            break;
          case 'focus-academy-pod':
            academyInterior.focusPod(cmd.index);
            break;
          case 'academy-complete': {
            const lessonId = cmd.lessonId as AcademyLessonId;
            if (!academyState.completedLessons.includes(lessonId)) {
              academyState = {
                ...academyState,
                completedLessons: [...academyState.completedLessons, lessonId],
              };
              saveAcademyState(academyState);
              leonida.addCash(cmd.reward);
              audio.uiLevelUp();
              gameBridge.publishToast(
                `Lesson Mastered · +$${cmd.reward}`,
                'New coding skill unlocked!',
              );
              publish();
            }
            break;
          }
          case 'buy-upgrade': {
            const upId = cmd.upgradeId as GarageUpgradeId;
            if (
              !academyState.upgrades.includes(upId) &&
              leonida.spendCash(cmd.cost)
            ) {
              academyState = {
                ...academyState,
                upgrades: [...academyState.upgrades, upId],
              };
              saveAcademyState(academyState);
              if (upId === 'vice-apc-spawn') labsVisuals.spawnApcOutsideHq();
              audio.uiLevelUp();
              gameBridge.publishToast(
                'Garage Upgrade Installed',
                `-$${cmd.cost} · ${upId}`,
              );
              publish();
            }
            break;
          }
          case 'spawn-apc':
            labsVisuals.spawnApcOutsideHq();
            gameBridge.publishToast(
              'APC 8x8 Deployed',
              'Parked outside CodeVerse HQ (Meridian Campus)',
            );
            break;
          case 'combat-punch':
          case 'combat-kick': {
            if (
              life.driving ||
              seating.active ||
              state.paused ||
              state.interacting ||
              academyOpen ||
              state.health <= 0
            )
              break;
            const heavy = cmd.type === 'combat-kick';
            const hit = combat.performStrike(playerRoot.position, heavy);
            if (!hit) break;
            if (heavy) audio.kick();
            else audio.punch();
            if (hit.hitGuard) {
              if (hit.critical) audio.criticalHit();
              if (hit.knockedOut) {
                leonida.addCash(hit.cashDrop);
                vitals.health = Math.min(100, vitals.health + hit.healDrop);
                gameBridge.publishToast(
                  `Guard KO · +$${hit.cashDrop}`,
                  `+${hit.healDrop} HP medkit collected`,
                );
              }
            }
            publish();
            break;
          }
          case 'combat-dodge':
            if (!life.driving && !state.paused && !state.interacting) {
              combat.triggerDodge();
              publish();
            }
            break;
        }
      }),
    );

    on(canvas, 'pointerdown', () => canvas.focus());
    let clickStart: { x: number; y: number; moved: boolean } | undefined;
    on(canvas, 'pointerdown', ((e: PointerEvent) => {
      clickStart =
        e.button === 0
          ? { x: e.clientX, y: e.clientY, moved: false }
          : undefined;
    }) as EventListener);
    on(canvas, 'pointermove', ((e: PointerEvent) => {
      if (
        clickStart &&
        Math.hypot(e.clientX - clickStart.x, e.clientY - clickStart.y) > 4
      ) {
        clickStart.moved = true;
        cycledAction = null;
      }
    }) as EventListener);
    on(canvas, 'pointercancel', () => {
      clickStart = undefined;
    });
    on(window, 'blur', () => {
      clickStart = undefined;
      keys.clear();
      state.paused = true;
      publish();
    });
    on(canvas, 'pointerup', ((e: PointerEvent) => {
      const start = clickStart;
      clickStart = undefined;
      if (
        !start ||
        start.moved ||
        life.driving ||
        seating.active ||
        Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4
      ) {
        return;
      }
      visibility.clear();
      const choices = contextualActions();
      const aimed = selectRayTarget(choices, camera.getForwardRay(30), anchor);
      if (aimed) useAction(aimed.id);
    }) as EventListener);

    on(document, 'visibilitychange', () => {
      keys.clear();
      if (document.hidden) {
        state.paused = true;
        publish();
      }
    });

    on(window, 'keydown', ((event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (overlayOpen || event.defaultPrevented) return;
      const key = event.key.toLowerCase();
      if (/^(w|a|s|d|arrowup|arrowdown|arrowleft|arrowright)$/.test(key))
        cycledAction = null;
      if (
        [
          'w',
          'a',
          's',
          'd',
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
          ' ',
          'shift',
          'e',
          'q',
          'escape',
          'r',
          'v',
          'j',
          't',
          'l',
          'n',
          'k',
          'g',
          'f',
          'c',
        ].includes(key)
      ) {
        event.preventDefault();
      }
      if (!event.repeat) {
        if (key === 'r') reset();
        if (key === 'v' && life.driving && !state.paused) drivingCamera.cycle();
        if (key === 'j' && !state.paused && !state.interacting) {
          gameBridge.sendCommand({ type: 'cycle-weather' });
        }
        if (key === 't' && !state.paused && !state.interacting) {
          gameBridge.sendCommand({ type: 'cycle-time' });
        }
        if (key === 'l' && life.driving && !state.paused) {
          gameBridge.sendCommand({ type: 'toggle-headlights' });
        }
        if (key === 'n' && !state.paused && !state.interacting) {
          gameBridge.sendCommand({ type: 'cycle-radio' });
        }
        if (key === 'k' && life.driving && !state.paused) {
          gameBridge.sendCommand({ type: 'cycle-neon' });
        }
        if (key === 'g' && !state.paused && !state.interacting) {
          gameBridge.sendCommand({
            type: life.driving ? 'repair-vehicle' : 'combat-kick',
          });
        }
        if (key === 'f' && !state.paused && !state.interacting) {
          gameBridge.sendCommand({
            type: life.driving ? 'honk-horn' : 'combat-punch',
          });
        }
        if (key === 'c' && !state.paused && !state.interacting) {
          gameBridge.sendCommand({ type: 'swap-protagonist' });
        }
        if (
          key === ' ' &&
          !life.driving &&
          !seating.active &&
          !state.paused &&
          !state.interacting &&
          jumpY <= 0.02
        ) {
          jumpVelY = 7.1;
        }
        if (key === 'escape') {
          if (state.interacting) {
            life.endConversation();
            gameBridge.publishTerminal(null);
            state.interacting = false;
          } else {
            state.paused = !state.paused;
          }
          keys.clear();
          publish();
        }
        if (key === 'q' && !state.paused && !state.interacting) {
          const choices = contextualActions();
          const i = choices.findIndex((a) => a.id === selectedAction);
          selectedAction = choices[(i + 1) % choices.length]?.id ?? null;
          cycledAction = selectedAction;
          state = {
            ...state,
            selectedAction,
            actions: choices.map(({ id, label, disabled, hint }) => ({
              id,
              label,
              disabled,
              hint,
            })),
          };
          publish();
        }
        if (key === 'e' && !state.paused && state.health > 0) {
          if (state.interacting) {
            life.endConversation();
            gameBridge.publishTerminal(null);
            state.interacting = false;
          } else {
            useAction();
          }
          publish();
        }
      }
      keys.add(key);
    }) as EventListener);

    on(window, 'keyup', ((e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    }) as EventListener);

    const scratchBefore = new B.Vector3();
    const collectDynamicVolumes = (
      out: Parameters<typeof life.cameraVolumes>[0],
    ) => life.cameraVolumes(out);

    const update = () => {
      if (disposed) return;
      visibility.clear();
      const rawDt = scene.getEngine().getDeltaTime() / 1000;
      const dt = Math.min(rawDt, 0.05);
      scene.animationTimeScale = dt / Math.max(0.001, rawDt);

      const worldActive =
        !state.paused &&
        !state.interacting &&
        !overlayOpen &&
        opening === 'playing' &&
        state.health > 0;

      if (
        !state.paused &&
        !overlayOpen &&
        opening === 'playing' &&
        !state.interacting
      ) {
        phase += dt;
        coastal.update(phase);
        terminals.update(phase, playerRoot.position.x, playerRoot.position.z);
        saveElapsed += dt;
        if (saveElapsed > 10) {
          saveElapsed = 0;
          saveExploration();
        }
      }

      const simulating =
        !characters.studioOpen &&
        !overlayOpen &&
        !state.paused &&
        !state.interacting &&
        opening === 'playing';

      const quality = resolveQualityProfile(qualityPreset, autoTier);
      if (simulating) {
        fpsSampleTimer += dt;
        if (fpsSampleTimer >= 1.5) {
          fpsSampleTimer = 0;
          const rawFps = scene.getEngine().getFps();
          if (Number.isFinite(rawFps) && rawFps > 0) {
            currentFps = Math.round(rawFps);
            if (qualityPreset === 'auto') {
              if (currentFps < 34) {
                lowFpsStreak++;
                highFpsStreak = 0;
                if (lowFpsStreak >= 2 && autoTier !== 'performance') {
                  autoTier = autoTier === 'high' ? 'balanced' : 'performance';
                  lowFpsStreak = 0;
                }
              } else if (currentFps >= 55) {
                highFpsStreak++;
                lowFpsStreak = 0;
                if (highFpsStreak >= 4 && autoTier === 'performance') {
                  autoTier = 'balanced';
                  highFpsStreak = 0;
                }
              } else {
                lowFpsStreak = 0;
                highFpsStreak = 0;
              }
            }
          }
        }
      }

      const currentHour = gameHour(life.clock, timeOffsetHours);
      const weatherState = weather.snapshot();
      const dayInfo = daylightAt(currentHour);
      const neonGlow = Math.max(
        0,
        Math.min(1, dayInfo.night * 1.15 + weatherState.rainIntensity * 0.25),
      );

      if (simulating) {
        const wEvent = weather.step(dt);
        if (wEvent.thunder) audio.thunder();
      }

      lightElapsed += dt;
      if (!characters.studioOpen && lightElapsed > 0.16) {
        lightElapsed = 0;
        atmosphere.updateDaylight(
          currentHour,
          weatherState,
          characters.studioOpen,
        );
      }
      post.updateAtmosphereEffects(
        playerRoot.position,
        weatherState.rainIntensity,
        neonGlow,
        !simulating,
        quality,
      );
      audio.updateWeather(simulating ? weatherState.rainIntensity : 0);

      if (simulating) streaming.update(playerRoot.position);

      plantingTick += dt;
      if (simulating && plantingTick > 0.5) {
        plantingTick = 0;
        for (const p of plantedRoots) {
          p.root.setEnabled(
            Math.hypot(
              p.x - playerRoot.position.x,
              p.z - playerRoot.position.z,
            ) < p.range,
          );
        }
      }

      life.update(
        dt,
        keys,
        playerRoot,
        state.paused ||
          state.interacting ||
          opening === 'menu' ||
          opening === 'exit' ||
          (overlayOpen && opening === 'playing') ||
          state.health <= 0,
        {
          roadGrip: weatherState.roadGrip,
          headlights,
          nightFactor: dayInfo.night,
          wantedStars: wanted.stars,
          hour: currentHour,
          npcCap: quality.npcCap,
          spotLights: quality.spotLights,
        },
      );
      if (simulating) roadSignals.update(dt, life.clock, playerRoot.position);

      if (!state.paused && !state.interacting && !overlayOpen) {
        vitals.step(dt, life.impactSpeed);
        if (life.impactSpeed > 4.5) {
          impactFlash = Math.min(1, life.impactSpeed / 16);
        }
        wanted.recordVehicleImpact(life.impactSpeed);
        const policeDist = life.nearestPoliceDistance(playerRoot.position);
        const wantedOutcome = wanted.step(dt, {
          nearestPoliceDist: policeDist,
          playerSpeedMps: life.driving ? Math.abs(life.vehicle.speed) : 0,
          driving: life.driving,
          health: vitals.health,
        });
        if (wantedOutcome.escaped) {
          leonida.addCash(100);
          audio.uiSuccess();
          gameBridge.publishToast(
            'Heat Cleared · +$100',
            'Evaded City Police pursuit',
            50,
          );
        }
        const eventResult = leonida.step(
          dt,
          playerRoot.position,
          life.driving,
          life.driving ? life.vehicle.speed : 0,
        );
        if (eventResult.stuntTriggered) {
          life.launchVehicle(eventResult.stuntTriggered.launchVelY);
          audio.uiLevelUp();
          gameBridge.publishToast(
            `Stunt Bonus · +$${eventResult.stuntTriggered.reward}`,
            eventResult.stuntTriggered.label,
          );
        }
        if (eventResult.raceCheckpoint !== undefined) {
          audio.terminalBeep();
        }
        if (eventResult.raceWon) {
          audio.uiLevelUp();
          gameBridge.publishToast(
            `Race Won · +$${eventResult.raceWon.reward}`,
            eventResult.raceWon.title,
          );
        }
        if (eventResult.raceFailed) {
          gameBridge.publishToast('Time Trial Expired', eventResult.raceFailed);
        }
        leonidaProps.update(
          neonGlow,
          leonida.activeRace?.target ?? null,
          phase,
        );
        alarmTimer = Math.max(0, alarmTimer - dt);
        const dmgScale = academyState.upgrades.includes('armored-hull')
          ? 0.65
          : 1;
        const combatRes = combat.step(
          dt,
          playerRoot.position,
          life.driving,
          wanted.stars,
          dmgScale,
        );
        if (combatRes.playerDamage > 0) {
          vitals.health = Math.max(0, vitals.health - combatRes.playerDamage);
          impactFlash = Math.max(impactFlash, 0.72);
          audio.hurt();
        }
        if (combatRes.spottedByGuard && wanted.stars === 0) {
          wanted.reportOffense('Resisting Patrol', 16, 1);
        }
        labsVisuals.update(phase, alarmTimer > 0);
        audio.updateSiren(worldActive && wanted.stars > 0, policeDist, phase);
      } else {
        labsVisuals.update(phase, alarmTimer > 0);
        audio.updateSiren(false, Infinity, phase);
      }
      impactFlash = Math.max(0, impactFlash - dt * 2.2);
      state.health = vitals.health;

      impactCooldown = Math.max(0, impactCooldown - dt);
      if (worldActive && life.impactSpeed > 1.2 && impactCooldown <= 0) {
        audio.impact(life.impactSpeed);
        impactCooldown = 0.35;
      }
      audio.updateVehicle(
        worldActive && life.driving,
        life.driving ? life.vehicle.speed : 0,
        keys.has('w') || keys.has('arrowup'),
        keys.has(' '),
        life.driving && !!life.vehicle.boosting,
        life.driving && !!life.vehicle.drifting,
      );

      let inputX = 0;
      let inputZ = 0;
      if (worldActive && !life.driving && !seating.active) {
        inputZ =
          Number(keys.has('w') || keys.has('arrowup')) -
          Number(keys.has('s') || keys.has('arrowdown'));
        inputX =
          Number(keys.has('d') || keys.has('arrowright')) -
          Number(keys.has('a') || keys.has('arrowleft'));
      }

      scratchBefore.copyFrom(playerRoot.position);
      if (!worldActive || life.driving || seating.active) {
        locomotion.vx = locomotion.vz = 0;
      } else {
        const delta = stepLocomotion(
          locomotion,
          inputX,
          inputZ,
          keys.has('shift'),
          rig.yaw.value,
          dt,
        );
        const next = moveWithCollision(playerRoot.position, delta.x, delta.z);
        if (!life.blocks(next)) {
          playerRoot.position.x = next.x;
          playerRoot.position.z = next.z;
        }
        if (Math.hypot(delta.x, delta.z) > 0.0005) {
          const desired = Math.atan2(delta.x, delta.z);
          const turn = Math.atan2(
            Math.sin(desired - playerRoot.rotation.y),
            Math.cos(desired - playerRoot.rotation.y),
          );
          playerRoot.rotation.y += turn * (1 - Math.exp(-dt * 16));
        }
        if (Math.abs(next.x - scratchBefore.x) < 0.0001) locomotion.vx = 0;
        if (Math.abs(next.z - scratchBefore.z) < 0.0001) locomotion.vz = 0;
      }

      if (seating.active) {
        const pose = seating.update(state.paused || overlayOpen ? 0 : dt);
        if (pose) {
          playerRoot.position.set(pose.x, pose.y, pose.z);
          playerRoot.rotation.y = pose.yaw;
        }
      }

      const travelled = B.Vector3.Distance(scratchBefore, playerRoot.position);
      const actual = travelled / Math.max(dt, 0.001);
      if (!life.driving && !seating.active && worldActive && actual > 0.2) {
        footstepDistance += travelled;
        if (footstepDistance > (keys.has('shift') ? 1.4 : 0.85)) {
          footstepDistance = 0;
          audio.step();
        }
      } else {
        footstepDistance = 0;
      }

      if (!life.driving && !seating.active) {
        if (worldActive && (jumpY > 0 || jumpVelY !== 0)) {
          jumpY += jumpVelY * dt;
          jumpVelY -= 19.5 * dt;
          if (jumpY <= 0) {
            jumpY = 0;
            jumpVelY = 0;
          }
        }
        playerRoot.position.y =
          groundHeight(playerRoot.position.z, playerRoot.position.x) + jumpY;
      } else {
        jumpY = 0;
        jumpVelY = 0;
      }

      const motion = life.driving
        ? life.seatPose
        : seating.active
          ? seating.pose
          : actual > 0.15
            ? keys.has('shift')
              ? 'Run'
              : 'Walk'
            : 'Idle';

      animController.update({
        dt,
        motion,
        actualSpeed: actual,
        paused: state.paused,
        interacting: state.interacting,
        overlayOpen,
        health: state.health,
        driving: life.driving,
        seatPose: life.seatPose,
        steering: life.steering,
        cockpitView: drivingCamera.mode === 2,
        playerMeshes: player.meshes,
      });

      shadowController.update(
        dt,
        characters.studioOpen,
        playerRoot.position,
        player.meshes,
        () => life.casters(),
        quality.shadows,
      );

      gameplayBlend = cameraController.update({
        dt,
        playerPos: playerRoot.position,
        isDriving: life.driving,
        vehicle: life.vehicle,
        vehicleModel: life.model,
        vehicleGround: life.vehicleGround,
        collectDynamicVolumes,
        opening,
        openingStarted,
        menuIsPause,
        openingEnd,
        openingTarget,
        gameplayBlend,
      });

      const liveActions = contextualActions();
      const nearbyAction = currentAction(liveActions);
      markers.arrivalRing.setEnabled(
        driveObjective.progress.stage !== 'available' &&
          Math.hypot(
            playerRoot.position.x - CITY_ARRIVAL.x,
            playerRoot.position.z - CITY_ARRIVAL.z,
          ) < 110,
      );
      if (driveObjective.progress.stage === 'complete') {
        markers.arrivalMaterial.emissiveColor.set(0.28, 0.65, 0.46);
      } else {
        markers.arrivalMaterial.emissiveColor.set(0.7, 0.5, 0.22);
      }

      driveObjective.update(
        playerRoot.position,
        life.driving,
        life.driving ? life.vehicle.speed : 0,
        dt,
        worldActive,
      );

      if (
        driveObjective.progress.stage === 'complete' &&
        !progression.snapshot().driveAwarded
      ) {
        const reward = progression.awardDriveObjective();
        if (reward.awarded) {
          gameBridge.publishProgression(reward.snapshot);
          if (reward.leveledUp) audio.uiLevelUp();
          else audio.uiSuccess();
          gameBridge.publishToast(
            reward.leveledUp
              ? `Level ${reward.snapshot.level} · ${reward.snapshot.rank}`
              : 'Orientation Drive Complete',
            'River Gardens reached by vehicle',
            reward.xpAwarded,
          );
        }
      }

      const currentDistrict = districtAt(
        playerRoot.position.x,
        playerRoot.position.z,
      );
      if (worldActive && currentDistrict !== lastDistrict) {
        lastDistrict = currentDistrict;
        const reward = progression.discoverDistrict(currentDistrict);
        if (reward.newlyDiscovered) {
          gameBridge.publishProgression(reward.snapshot);
          if (reward.leveledUp) audio.uiLevelUp();
          else audio.uiSuccess();
          gameBridge.publishToast(
            reward.leveledUp
              ? `Level ${reward.snapshot.level} · ${reward.snapshot.rank}`
              : 'District Discovered',
            currentDistrict,
            reward.xpAwarded,
          );
        }
      }

      const nextActions = liveActions.map(({ id, label, disabled, hint }) => ({
        id,
        label,
        disabled,
        hint,
      }));
      state = {
        ...state,
        x: playerRoot.position.x,
        z: playerRoot.position.z,
        speed: life.driving ? Math.abs(life.vehicle.speed) : actual,
        near: nearEntrance(playerRoot.position),
        motion: life.driving ? 'Driving' : motion,
        driving: life.driving,
        cameraView: life.driving
          ? DRIVING_VIEWS[drivingCamera.mode]
          : 'On foot',
        interactionMode: life.driving
          ? 'vehicle'
          : seating.active
            ? 'seated'
            : 'on-foot',
        aimedTarget,
        nearVehicle: !life.driving && life.nearby(playerRoot.position),
        seated: seating.active,
        interactionLabel: nearbyAction?.label ?? null,
        interactionDisabled: nearbyAction?.disabled ?? null,
        actions: nextActions,
        selectedAction,
        objective: { ...driveObjective.progress },
        availableVehicle: life.driving
          ? null
          : (life.availableVehicles(playerRoot.position)[0] ?? null),
        heading: life.driving ? life.vehicle.yaw : playerRoot.rotation.y,
        district: currentDistrict,
        wanted: wanted.snapshot(),
        weather: weatherState,
        hour: currentHour,
        timeLabel: formatClock(currentHour),
        dayPhase: dayPhaseLabel(currentHour),
        nitro: life.driving ? Math.round(life.vehicle.nitro ?? 100) : 100,
        boosting: life.driving && !!life.vehicle.boosting,
        drifting: life.driving && !!life.vehicle.drifting,
        headlights,
        radioStation: RADIO_STATIONS[radioIdx].id,
        gear: computeGear(life.driving ? life.vehicle.speed : 0, life.driving),
        impactFlash,
        fps: currentFps,
        qualityPreset,
        qualityTier: quality.tier,
        neonTheme: NEON_THEMES[neonIdx].id,
        vehicleHealth: life.driving ? life.vehicleIntegrity : 100,
        cash: leonida.cash,
        protagonistId: leonida.activeProtagonist,
        protagonistName: leonida.protagonists[leonida.activeProtagonist].name,
        activeRace: leonida.activeRace ? { ...leonida.activeRace } : null,
        stuntsCompleted: leonida.stuntsCompleted,
        racesWon: leonida.racesWon,
        policeBlips: life.policeRadarBlips(playerRoot.position),
        stamina: Math.round(combat.stamina),
        academyOpen,
        academy: academyState,
        labsHacked: [...labsHacked],
        alarmActive: alarmTimer > 0,
      };
      markers.ring.scaling.setAll(1 + Math.sin(phase * 2) * 0.04);

      const contextChanged =
        selectedAction !== lastPublishedSelected ||
        state.objective.stage !== lastPublishedObjectiveStage ||
        !actionsEqual(lastPublishedActions, nextActions);
      if (phase - lastNotify > 0.15 || contextChanged) {
        lastNotify = phase;
        lastPublishedActions = nextActions;
        lastPublishedSelected = selectedAction;
        lastPublishedObjectiveStage = state.objective.stage;
        gameBridge.publishState(state);
      }

      if (import.meta.env.DEV) {
        triangleTimer += dt;
        if (triangleTimer >= 1.5) {
          triangleTimer = 0;
          let sum = 0;
          for (let i = 0; i < scene.meshes.length; i++) {
            sum += scene.meshes[i].getTotalIndices() / 3;
          }
          cachedTriangles = sum;
        }
        window.__CODEVERSE__ = {
          ...state,
          playerY: playerRoot.position.y,
          city: life.diagnostics(),
          interactionTarget: nearbyAction
            ? {
                id: nearbyAction.id,
                owner: claims.owner(nearbyAction.id) ?? null,
                position: nearbyAction.position,
                disabled: nearbyAction.disabled ?? null,
              }
            : null,
          frameDt: rawDt,
          cameraAlpha: camera.alpha,
          cameraRadius: camera.radius,
          meshes: scene.meshes.length,
          skeletons: scene.skeletons.length,
          animationGroups: scene.animationGroups.length,
          triangles: cachedTriangles,
        };
        ownedDiagnostics = window.__CODEVERSE__;
      }
    };

    const observer = scene.onBeforeAnimationsObservable.add(update);
    listeners.push(() => scene.onBeforeAnimationsObservable.remove(observer));
    checkAborted(signal);
    listeners.push(installRenderAudit(scene));
    loadingStage('World ready');
    publish();
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}

declare global {
  interface Window {
    __CODEVERSE__?: GameState & {
      city: ReturnType<
        Awaited<ReturnType<typeof createCityLife>>['diagnostics']
      >;
      interactionTarget: {
        id: string;
        owner: string | null;
        position: { x: number; z: number };
        disabled: string | null;
      } | null;
      frameDt: number;
      playerY: number;
      cameraAlpha: number;
      cameraRadius: number;
      meshes: number;
      skeletons: number;
      animationGroups: number;
      triangles: number;
    };
  }
}
