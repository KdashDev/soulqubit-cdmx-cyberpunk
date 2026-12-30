export type CameraMode = 'chase' | 'hero' | 'side' | 'orbit';
export type QualityPreset = 'ultra' | 'high' | 'mobile';

export interface DroneEntity {
  id: number;
  active: boolean;
  x: number;
  y: number;
  z: number;
  baseLane: -1 | 0 | 1;
  phase: number;
  speedMul: number;
  radius: number;
  respawnTimer: number;
}

export interface HurdleEntity {
  id: number;
  active: boolean;
  lane: -1 | 0 | 1;
  x: number;
  z: number;
  width: number;
  height: number;
  respawnTimer: number;
}

export interface ExplosionEvent {
  x: number;
  y: number;
  z: number;
  color: string;
}

export interface GameRuntime {
  started: boolean;
  ended: boolean;
  paused: boolean;
  modelLoaded: boolean;
  modelError: string | null;

  lane: -1 | 0 | 1;
  playerX: number;
  playerY: number;
  velocityY: number;
  isJumping: boolean;
  landSquash: number;

  speed: number;
  distance: number;
  runPhase: number;

  cameraMode: CameraMode;
  quality: QualityPreset;
  autoLaser: boolean;

  score: number;
  combo: number;
  maxCombo: number;
  comboTimer: number;
  dronesDestroyed: number;
  shieldFlash: number;
  screenShake: number;

  pointerNDC: { x: number; y: number; active: boolean };

  muzzleWorldPos: [number, number, number];
  laser: {
    active: boolean;
    sustained: boolean;
    timer: number;
    charge: number;
    origin: [number, number, number];
    target: [number, number, number];
    hitActive: boolean;
    hitPos: [number, number, number];
    lockedDroneId: number | null;
    autoCooldown: number;
    sfxCooldown: number;
  };

  audio: {
    bass: number;
    mid: number;
    high: number;
    energy: number;
    beatPulse: number;
    isPlaying: boolean;
    muted: boolean;
    volume: number;
    bins: Uint8Array;
  };

  drones: DroneEntity[];
  hurdles: HurdleEntity[];
  pendingExplosions: ExplosionEvent[];
  hudListeners: Set<() => void>;
}

const LANE_WIDTH = 2.4;

function createInitialDrones(): DroneEntity[] {
  const lanes: (-1 | 0 | 1)[] = [-1, 0, 1];
  return Array.from({ length: 8 }, (_, i) => {
    const lane = lanes[i % 3];
    return {
      id: i,
      active: true,
      x: lane * LANE_WIDTH,
      y: 2.0 + (i % 3) * 0.65,
      z: -24 - i * 16,
      baseLane: lane,
      phase: i * 1.15,
      speedMul: 0.72 + (i % 4) * 0.08,
      radius: 0.85,
      respawnTimer: 0,
    };
  });
}

function createInitialHurdles(): HurdleEntity[] {
  const lanes: (-1 | 0 | 1)[] = [0, -1, 1];
  return Array.from({ length: 3 }, (_, i) => {
    const lane = lanes[i % 3];
    return {
      id: i,
      active: true,
      lane,
      x: lane * LANE_WIDTH,
      z: -32 - i * 38,
      width: 1.85,
      height: 0.92,
      respawnTimer: 0,
    };
  });
}

export const gameRuntime: GameRuntime = {
  started: false,
  ended: false,
  paused: false,
  modelLoaded: false,
  modelError: null,

  lane: 0,
  playerX: 0,
  playerY: 0,
  velocityY: 0,
  isJumping: false,
  landSquash: 0,

  speed: 18,
  distance: 0,
  runPhase: 0,

  cameraMode: 'chase',
  quality: 'high',
  autoLaser: true,

  score: 0,
  combo: 1,
  maxCombo: 1,
  comboTimer: 0,
  dronesDestroyed: 0,
  shieldFlash: 0,
  screenShake: 0,

  pointerNDC: { x: 0, y: 0, active: false },

  muzzleWorldPos: [0.06, 1.56, -0.15],
  laser: {
    active: false,
    sustained: false,
    timer: 0,
    charge: 0,
    origin: [0.06, 1.56, -0.15],
    target: [0.06, 1.56, -65],
    hitActive: false,
    hitPos: [0.06, 1.56, -65],
    lockedDroneId: null,
    autoCooldown: 1.4,
    sfxCooldown: 0,
  },

  audio: {
    bass: 0,
    mid: 0,
    high: 0,
    energy: 0,
    beatPulse: 0,
    isPlaying: false,
    muted: false,
    volume: 0.78,
    bins: new Uint8Array(64),
  },

  drones: createInitialDrones(),
  hurdles: createInitialHurdles(),
  pendingExplosions: [],
  hudListeners: new Set(),
};

export const LANE_OFFSET = LANE_WIDTH;
export const CAMERA_ORDER: CameraMode[] = ['chase', 'hero', 'side', 'orbit'];
export const QUALITY_ORDER: QualityPreset[] = ['ultra', 'high', 'mobile'];

let hudNotifyScheduled = false;

export function emitHudUpdate() {
  if (hudNotifyScheduled) return;
  hudNotifyScheduled = true;
  if (typeof window !== 'undefined') {
    window.requestAnimationFrame(() => {
      hudNotifyScheduled = false;
      gameRuntime.hudListeners.forEach((fn) => fn());
    });
  } else {
    hudNotifyScheduled = false;
    gameRuntime.hudListeners.forEach((fn) => fn());
  }
}

export function subscribeHud(listener: () => void): () => void {
  gameRuntime.hudListeners.add(listener);
  return () => {
    gameRuntime.hudListeners.delete(listener);
  };
}

export function moveLane(dir: -1 | 1): boolean {
  const next = Math.max(-1, Math.min(1, gameRuntime.lane + dir)) as -1 | 0 | 1;
  if (next === gameRuntime.lane) return false;
  gameRuntime.lane = next;
  emitHudUpdate();
  return true;
}

export function triggerJump(): boolean {
  if (gameRuntime.isJumping || gameRuntime.playerY > 0.08) return false;
  gameRuntime.velocityY = 10.2;
  gameRuntime.isJumping = true;
  return true;
}

export function fireLaserPulse(duration = 0.48) {
  gameRuntime.laser.active = true;
  gameRuntime.laser.timer = Math.max(gameRuntime.laser.timer, duration);
  gameRuntime.laser.charge = 1.0;
  gameRuntime.screenShake = Math.max(gameRuntime.screenShake, 0.14);
  emitHudUpdate();
}

export function setLaserSustained(on: boolean) {
  gameRuntime.laser.sustained = on;
  if (on) {
    gameRuntime.laser.active = true;
    gameRuntime.laser.timer = Math.max(gameRuntime.laser.timer, 0.22);
    gameRuntime.laser.charge = 1.0;
  }
  emitHudUpdate();
}

export function setCameraMode(mode: CameraMode) {
  gameRuntime.cameraMode = mode;
  emitHudUpdate();
}

export function cycleCameraMode() {
  const idx = CAMERA_ORDER.indexOf(gameRuntime.cameraMode);
  gameRuntime.cameraMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
  emitHudUpdate();
}

export function setQuality(preset: QualityPreset) {
  gameRuntime.quality = preset;
  emitHudUpdate();
}

export function cycleQuality() {
  const idx = QUALITY_ORDER.indexOf(gameRuntime.quality);
  gameRuntime.quality = QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
  emitHudUpdate();
}

export function toggleAutoLaser() {
  gameRuntime.autoLaser = !gameRuntime.autoLaser;
  emitHudUpdate();
}

export function registerDroneKill(x: number, y: number, z: number, color = '#e879f9') {
  gameRuntime.dronesDestroyed += 1;
  gameRuntime.combo = Math.min(12, gameRuntime.combo + 1);
  gameRuntime.maxCombo = Math.max(gameRuntime.maxCombo, gameRuntime.combo);
  gameRuntime.comboTimer = 4.5;
  gameRuntime.score += 100 * gameRuntime.combo;
  gameRuntime.screenShake = Math.max(gameRuntime.screenShake, 0.28);
  gameRuntime.pendingExplosions.push({ x, y, z, color });
  emitHudUpdate();
}

export function registerHurdleShatter(x: number, y: number, z: number) {
  gameRuntime.combo = Math.min(12, gameRuntime.combo + 1);
  gameRuntime.maxCombo = Math.max(gameRuntime.maxCombo, gameRuntime.combo);
  gameRuntime.comboTimer = 4.0;
  gameRuntime.score += 60 * gameRuntime.combo;
  gameRuntime.screenShake = Math.max(gameRuntime.screenShake, 0.18);
  gameRuntime.pendingExplosions.push({ x, y, z, color: '#a855f7' });
  emitHudUpdate();
}

export function endRun() {
  gameRuntime.started = false;
  gameRuntime.ended = true;
  gameRuntime.laser.active = false;
  gameRuntime.laser.sustained = false;
  gameRuntime.laser.timer = 0;
  gameRuntime.laser.hitActive = false;
  gameRuntime.laser.lockedDroneId = null;
  emitHudUpdate();
}

export function resetGameState() {
  gameRuntime.lane = 0;
  gameRuntime.playerX = 0;
  gameRuntime.playerY = 0;
  gameRuntime.velocityY = 0;
  gameRuntime.isJumping = false;
  gameRuntime.landSquash = 0;
  gameRuntime.distance = 0;
  gameRuntime.score = 0;
  gameRuntime.combo = 1;
  gameRuntime.maxCombo = 1;
  gameRuntime.comboTimer = 0;
  gameRuntime.dronesDestroyed = 0;
  gameRuntime.shieldFlash = 0;
  gameRuntime.screenShake = 0;
  gameRuntime.ended = false;
  gameRuntime.laser.active = false;
  gameRuntime.laser.sustained = false;
  gameRuntime.laser.timer = 0;
  gameRuntime.laser.autoCooldown = 1.4;
  gameRuntime.pendingExplosions.length = 0;

  const lanes: (-1 | 0 | 1)[] = [-1, 0, 1];
  gameRuntime.drones.forEach((d, i) => {
    d.active = true;
    d.baseLane = lanes[i % 3];
    d.x = d.baseLane * LANE_WIDTH;
    d.y = 2.0 + (i % 3) * 0.65;
    d.z = -24 - i * 16;
    d.respawnTimer = 0;
  });

  const hLanes: (-1 | 0 | 1)[] = [0, -1, 1];
  gameRuntime.hurdles.forEach((h, i) => {
    h.active = true;
    h.lane = hLanes[i % 3];
    h.x = h.lane * LANE_WIDTH;
    h.z = -32 - i * 38;
    h.respawnTimer = 0;
  });

  emitHudUpdate();
}
