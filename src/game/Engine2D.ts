import { audioEngine } from './audio';
import { getChapterForLevel, ITEM_INFO } from './chapters';
import { renderDarknessAndLighting2D } from './lighting2d';
import {
  drawBreaker2D,
  drawCamera2D,
  drawChemicalPool2D,
  drawCodeNote2D,
  drawDoor2D,
  drawExitPortal2D,
  drawItem2D,
  drawKey2D,
  drawLocker2D,
  drawMovingWall2D,
  drawPlayer2D,
  drawRelic2D,
  drawRift2D,
  drawSmokeClouds2D,
  drawSoundRipples2D,
  drawWarden2D,
  SoundRipple,
} from './sprites2d';
import { buildMazeBackdropCanvas } from './tileArt2d';
import {
  GameMode,
  GameSettings,
  HudSnapshot,
  InventorySlot,
  ItemType,
  KeyColor,
  LevelConfig,
  LockerData,
  WardenType,
} from './types';
import {
  gridToWorld2D,
  hasLineOfSight2D,
  NoiseEvent,
  SmokeCloud,
  updateWardenAI2D,
  Vec2,
  WardenInstance,
  worldToGrid2D,
} from './wardenAI';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCapture: (caughtBy: WardenType, elapsedSeconds: number) => void;
  onVictory: (stats: {
    elapsedSeconds: number;
    undetected: boolean;
    relicsFound: number;
    relicsTotal: number;
  }) => void;
  onRequestKeypad: (expectedCode: string) => void;
  onToggleMap: () => void;
  onTogglePause: () => void;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  lookDeltaX: number;
  lookDeltaY: number;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

export class Engine2D {
  private container: HTMLElement;
  private level: LevelConfig;
  private mode: GameMode;
  private settings: GameSettings;
  private callbacks: EngineCallbacks;

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private backdropCanvas: HTMLCanvasElement;

  private readonly tileSize = 64;

  // Camera
  private camX = 0;
  private camY = 0;
  private viewW = 1280;
  private viewH = 720;
  private cameraShake = 0;
  private transitionAlpha = 1.0;

  // Player
  private playerPos: Vec2 = { x: 0, y: 0 };
  private aimAngle = 0;
  private health = 100;
  private stamina = 100;
  private battery = 100;
  private flashlightOn = true;
  private crouching = false;
  private sprinting = false;
  private hidingLocker: LockerData | null = null;
  private preHidePos: Vec2 = { x: 0, y: 0 };
  private stridePhase = 0;
  private footstepAccum = 0;

  // Mouse aiming
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private hasMouseMoved = false;

  // Inventory & Buffs
  private inventory: InventorySlot[] = [];
  private selectedSlot = 0;
  private keysCollected = new Set<KeyColor>();
  private discoveredCode: string | null = null;
  private speedBoostTimer = 0;
  private cloakTimer = 0;
  private detectorTimer = 0;
  private damageFlash = 0;

  // Entities & FX
  private wardens: WardenInstance[] = [];
  private smokeClouds: SmokeCloud[] = [];
  private noiseEvents: NoiseEvent[] = [];
  private ripples: SoundRipple[] = [];
  private dust: DustParticle[] = [];

  public exploredCells = new Set<string>();

  // State & Loop
  private elapsedSeconds = 0;
  private timesDetected = 0;
  private paused = false;
  private ended = false;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private hudAccum = 0;
  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;

  // Input
  private keysDown = new Set<string>();
  public touchInput: TouchInputState = { moveX: 0, moveY: 0, lookDeltaX: 0, lookDeltaY: 0 };

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onResizeBound: () => void;

  constructor(
    container: HTMLElement,
    level: LevelConfig,
    mode: GameMode,
    settings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.level = level;
    this.mode = mode;
    this.settings = settings;
    this.callbacks = callbacks;

    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.ctx = this.canvas.getContext('2d')!;
    this.lightCanvas = document.createElement('canvas');

    container.innerHTML = '';
    container.appendChild(this.canvas);

    const theme = getChapterForLevel(level.chapterId);
    this.backdropCanvas = buildMazeBackdropCanvas(level, theme, this.tileSize);

    this.handleResize();
    this.spawnEntities();
    this.initDust();

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onResizeBound = this.handleResize.bind(this);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('resize', this.onResizeBound);

    this.lastTimestamp = performance.now();
    this.emitHud();
    this.loop();
  }

  private spawnEntities(): void {
    const start = gridToWorld2D(this.level.playerSpawn.gx, this.level.playerSpawn.gz, this.tileSize);
    this.playerPos = { ...start };
    this.exploredCells.add(`${this.level.playerSpawn.gx},${this.level.playerSpawn.gz}`);

    // Snap camera immediately on spawn
    this.camX = this.playerPos.x - this.viewW / 2;
    this.camY = this.playerPos.y - this.viewH / 2;

    // Face open corridor
    const { gx, gz } = this.level.playerSpawn;
    const dirs: Array<[number, number, number]> = [
      [1, 0, 0],
      [0, 1, Math.PI / 2],
      [-1, 0, Math.PI],
      [0, -1, -Math.PI / 2],
    ];
    for (const [dx, dz, ang] of dirs) {
      if (this.level.grid[gz + dz]?.[gx + dx] !== 'wall') {
        this.aimAngle = ang;
        break;
      }
    }

    for (const ws of this.level.wardenSpawns) {
      this.wardens.push({
        id: ws.id,
        type: ws.type,
        position: gridToWorld2D(ws.spawn.gx, ws.spawn.gz, this.tileSize),
        angle: Math.random() * Math.PI * 2,
        state: 'patrol',
        patrolPoints: ws.patrolPoints,
        patrolIndex: 0,
        targetWorld: null,
        lastKnownPlayerPos: null,
        stateTimer: 0,
        suspicion: 0,
        cueCooldown: 2 + Math.random() * 3,
        straightRunTime: 0,
        riftCooldown: 5,
        attackCooldown: 0,
        pathCache: [],
        pathTimer: 0,
        stridePhase: Math.random() * Math.PI * 2,
        headSweep: 0,
      });
    }
  }

  private initDust(): void {
    const worldW = this.level.width * this.tileSize;
    const worldH = this.level.height * this.tileSize;
    for (let i = 0; i < 90; i++) {
      this.dust.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10,
        size: 1 + Math.random() * 1.6,
        alpha: 0.12 + Math.random() * 0.25,
      });
    }
  }

  private loop(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.06, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (!this.paused && !this.ended) {
      this.updateGame(dt);
    }
    this.render();
    this.frameId = requestAnimationFrame(() => this.loop());
  }

  private updateGame(dt: number): void {
    this.elapsedSeconds += dt;
    this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.2);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 18);
    this.noiseEvents = [];

    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }

    this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    this.cloakTimer = Math.max(0, this.cloakTimer - dt);
    this.detectorTimer = Math.max(0, this.detectorTimer - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);

    // Update smoke clouds
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      this.smokeClouds[i].remaining -= dt;
      if (this.smokeClouds[i].remaining <= 0) this.smokeClouds.splice(i, 1);
    }

    // Update sound ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 6.5) + 40 * dt;
      r.alpha -= dt * 1.35;
      if (r.alpha <= 0 || r.radius >= r.maxRadius) this.ripples.splice(i, 1);
    }

    // Update dust
    const worldW = this.level.width * this.tileSize;
    const worldH = this.level.height * this.tileSize;
    for (const p of this.dust) {
      p.x = (p.x + p.vx * dt + worldW) % worldW;
      p.y = (p.y + p.vy * dt + worldH) % worldH;
    }

    // Player 2D Movement (W=Up, S=Down, A=Left, D=Right)
    let moveX =
      (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') ? 1 : 0) -
      (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') ? 1 : 0) +
      this.touchInput.moveX;
    let moveY =
      (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') ? 1 : 0) -
      (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') ? 1 : 0) -
      this.touchInput.moveY;

    const movingMag = Math.hypot(moveX, moveY);
    const wantSprint =
      (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) &&
      !this.crouching &&
      !this.hidingLocker &&
      movingMag > 0.1;

    if (wantSprint && (this.stamina > 3 || this.speedBoostTimer > 0)) {
      this.sprinting = true;
      if (this.speedBoostTimer <= 0) {
        this.stamina = Math.max(0, this.stamina - 24 * dt);
      }
    } else {
      this.sprinting = false;
      const regen = movingMag < 0.05 ? 24 : 13;
      this.stamina = Math.min(100, this.stamina + regen * dt);
    }

    let noiseLevel = 0;
    if (!this.hidingLocker && movingMag > 0.08) {
      if (movingMag > 1) {
        moveX /= movingMag;
        moveY /= movingMag;
      }

      const baseSpeed = this.crouching ? 96 : this.sprinting ? 235 : 150;
      const speedMult = this.speedBoostTimer > 0 ? 1.42 : 1.0;
      const cellHere = this.getCellAtWorld(this.playerPos.x, this.playerPos.y);
      const chemMult = cellHere === 'chemical' ? 0.62 : 1.0;

      if (cellHere === 'chemical') {
        this.health = Math.max(1, this.health - 9 * dt);
      }

      const speed = baseSpeed * speedMult * chemMult;
      this.movePlayerWithCollision(moveX * speed * dt, moveY * speed * dt);

      this.stridePhase += dt * (this.sprinting ? 14 : this.crouching ? 6 : 9.5);
      noiseLevel = this.crouching ? 0.15 : this.sprinting ? 1.0 : 0.45;

      this.footstepAccum += dt * (this.sprinting ? 2.9 : this.crouching ? 1.35 : 2.0);
      if (this.footstepAccum >= 1) {
        this.footstepAccum = 0;
        audioEngine.playFootstep(this.sprinting, this.crouching);
        if (this.sprinting) {
          this.spawnRipple(this.playerPos.x, this.playerPos.y, this.tileSize * 1.4, 'rgba(248, 113, 113, 0.45)');
        }
      }

      const noiseRadius = this.tileSize * (this.crouching ? 0.6 : this.sprinting ? 3.5 : 1.6);
      this.noiseEvents.push({
        x: this.playerPos.x,
        y: this.playerPos.y,
        radius: noiseRadius,
        priority: this.sprinting ? 2 : 1,
        source: 'player',
      });

      if (!this.hasMouseMoved && Math.abs(this.touchInput.lookDeltaX) < 0.1) {
        const targetAng = Math.atan2(moveY, moveX);
        let diff = targetAng - this.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.aimAngle += diff * Math.min(1, dt * 12);
      }
    }

    // Aim flashlight toward cursor or touch stick
    if (this.touchInput.lookDeltaX !== 0 || this.touchInput.lookDeltaY !== 0) {
      this.aimAngle += this.touchInput.lookDeltaX * 0.008 * this.settings.mouseSensitivity;
      this.touchInput.lookDeltaX = 0;
      this.touchInput.lookDeltaY = 0;
    } else if (this.hasMouseMoved && !this.hidingLocker) {
      const worldMouseX = this.mouseScreenX + this.camX;
      const worldMouseY = this.mouseScreenY + this.camY;
      this.aimAngle = Math.atan2(worldMouseY - this.playerPos.y, worldMouseX - this.playerPos.x);
    }

    // Explore cells
    const pGrid = worldToGrid2D(this.playerPos.x, this.playerPos.y, this.tileSize);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.exploredCells.add(`${pGrid.gx + dx},${pGrid.gz + dz}`);
      }
    }

    // Smooth camera tracking with slight aim look-ahead
    const lookAhead = this.hidingLocker ? 0 : 28;
    const targetCamX = this.playerPos.x + Math.cos(this.aimAngle) * lookAhead - this.viewW / 2;
    const targetCamY = this.playerPos.y + Math.sin(this.aimAngle) * lookAhead - this.viewH / 2;
    const camLerp = 1 - Math.exp(-8 * dt);
    this.camX += (targetCamX - this.camX) * camLerp;
    this.camY += (targetCamY - this.camY) * camLerp;

    // Flashlight battery
    if (this.flashlightOn) {
      this.battery = Math.max(0, this.battery - 1.15 * dt);
      if (this.battery <= 0) this.flashlightOn = false;
    } else {
      this.battery = Math.min(100, this.battery + 2.8 * dt);
    }

    // Doors animation
    for (const d of this.level.doors) {
      if (d.jammedTimer > 0) d.jammedTimer = Math.max(0, d.jammedTimer - dt);
      const target = d.isOpen ? 1 : 0;
      d.openProgress += (target - d.openProgress) * Math.min(1, dt * 8);
    }

    // Moving walls
    for (const mw of this.level.movingWalls) {
      const cycle = Math.sin((this.elapsedSeconds / mw.period) * Math.PI * 2 + mw.phase);
      const targetLift = cycle > -0.15 ? 1 : 0;
      mw.liftProgress += (targetLift - mw.liftProgress) * Math.min(1, dt * 4.5);
      mw.closed = mw.liftProgress < 0.45;
    }

    // Security Cameras
    for (const cam of this.level.cameras) {
      if (cam.disabledTimer > 0) cam.disabledTimer = Math.max(0, cam.disabledTimer - dt);
      cam.currentYaw = cam.baseYaw + Math.sin(this.elapsedSeconds * cam.speed) * cam.sweepRange * 0.5;

      if (cam.disabledTimer <= 0 && this.cloakTimer <= 0 && !this.hidingLocker) {
        const cw = gridToWorld2D(cam.gx, cam.gz, this.tileSize);
        const dist = Math.hypot(this.playerPos.x - cw.x, this.playerPos.y - cw.y);
        if (dist < this.tileSize * 2.5) {
          const ang = Math.atan2(this.playerPos.y - cw.y, this.playerPos.x - cw.x);
          let diff = ang - cam.currentYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (
            Math.abs(diff) < 0.5 &&
            hasLineOfSight2D(
              this.level,
              cw.x,
              cw.y,
              this.playerPos.x,
              this.playerPos.y,
              this.tileSize,
              this.level.doors,
              this.smokeClouds
            )
          ) {
            if (!cam.alerting) {
              cam.alerting = true;
              audioEngine.playAlertSting();
              this.showBanner('Security Camera spotted you — Wardens alerted!');
            }
            this.noiseEvents.push({
              x: this.playerPos.x,
              y: this.playerPos.y,
              radius: this.tileSize * 7,
              priority: 3,
              source: 'camera',
            });
          } else {
            cam.alerting = false;
          }
        } else {
          cam.alerting = false;
        }
      }
    }

    // Auto-collect pickups
    this.updatePickups();

    // Update Wardens
    let closestTiles = 999;
    let isAnyChasing = false;
    for (const w of this.wardens) {
      updateWardenAI2D(
        w,
        this.wardens,
        this.level,
        this.tileSize,
        this.mode,
        dt,
        this.elapsedSeconds,
        this.playerPos,
        this.hidingLocker,
        this.flashlightOn,
        this.cloakTimer > 0,
        this.noiseEvents,
        this.smokeClouds,
        (type) => {
          this.timesDetected++;
          audioEngine.playAlertSting();
          this.showBanner(`Detected by ${type.toUpperCase()}!`);
        },
        () => {
          audioEngine.playDoor(true, true);
          this.cameraShake = 7;
          this.showBanner('A Brute smashed through a door!');
        },
        (warden) => {
          this.handleWardenStrike(warden);
        },
        (type, distTiles) => {
          const prox = Math.max(0, 1 - distTiles / 7.5);
          audioEngine.playWardenCue(type, prox);
        }
      );

      const dTiles = Math.hypot(w.position.x - this.playerPos.x, w.position.y - this.playerPos.y) / this.tileSize;
      if (dTiles < closestTiles) closestTiles = dTiles;
      if (w.state === 'chase') isAnyChasing = true;
    }

    const dangerLevel = Math.max(0, Math.min(1, 1 - closestTiles / 5.5)) * (isAnyChasing ? 1.0 : 0.75);
    audioEngine.updateAdaptive(dt, dangerLevel, isAnyChasing, true);

    // Exit arrival check
    const exitW = gridToWorld2D(this.level.exitCoord.gx, this.level.exitCoord.gz, this.tileSize);
    if (Math.hypot(this.playerPos.x - exitW.x, this.playerPos.y - exitW.y) < this.tileSize * 0.42) {
      if (this.isExitUnlocked()) {
        this.ended = true;
        audioEngine.playVictory();
        audioEngine.updateAdaptive(dt, 0, false, false);
        const relicsFound = this.level.relics.filter((r) => r.collected).length;
        this.callbacks.onVictory({
          elapsedSeconds: this.elapsedSeconds,
          undetected: this.timesDetected === 0,
          relicsFound,
          relicsTotal: this.level.relics.length,
        });
        return;
      }
    }

    // Fake exits
    for (const fe of this.level.fakeExits) {
      const fw = gridToWorld2D(fe.gx, fe.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - fw.x, this.playerPos.y - fw.y) < this.tileSize * 0.45) {
        this.showBanner('DECOY EXIT — Door is welded shut!');
      }
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud(noiseLevel, dangerLevel);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const rx = this.camX + shakeX;
    const ry = this.camY + shakeY;

    ctx.save();
    ctx.translate(-rx, -ry);

    // 1. Static maze floor + beveled walls + vents
    ctx.drawImage(this.backdropCanvas, 0, 0);

    // 2. Chemical pools
    for (let z = 0; z < this.level.height; z++) {
      for (let x = 0; x < this.level.width; x++) {
        if (this.level.grid[z][x] === 'chemical') {
          drawChemicalPool2D(ctx, x, z, this.tileSize, this.elapsedSeconds);
        }
      }
    }

    // 3. Moving walls & Rifts
    for (const mw of this.level.movingWalls) {
      drawMovingWall2D(ctx, mw, this.tileSize);
    }
    for (const r of this.level.rifts) {
      drawRift2D(ctx, r, this.tileSize, this.elapsedSeconds);
    }

    // 4. Exits & Fake Exits
    const exitUnlocked = this.isExitUnlocked();
    drawExitPortal2D(
      ctx,
      this.level.exitCoord.gx,
      this.level.exitCoord.gz,
      this.tileSize,
      false,
      exitUnlocked,
      this.elapsedSeconds
    );
    for (const fe of this.level.fakeExits) {
      drawExitPortal2D(ctx, fe.gx, fe.gz, this.tileSize, true, false, this.elapsedSeconds);
    }

    // 5. Lockers, Breakers, Doors, Notes, Keys, Items, Relics
    for (const l of this.level.lockers) {
      drawLocker2D(ctx, l, this.tileSize, this.hidingLocker?.id === l.id);
    }
    for (const b of this.level.breakers) {
      drawBreaker2D(ctx, b, this.tileSize);
    }
    for (const d of this.level.doors) {
      drawDoor2D(ctx, d, this.tileSize);
    }
    for (const n of this.level.codeNotes) {
      drawCodeNote2D(ctx, n, this.tileSize);
    }
    for (const k of this.level.keys) {
      drawKey2D(ctx, k, this.tileSize, this.elapsedSeconds);
    }
    for (const it of this.level.items) {
      drawItem2D(ctx, it, this.tileSize, this.elapsedSeconds);
    }
    for (const r of this.level.relics) {
      drawRelic2D(ctx, r, this.tileSize, this.elapsedSeconds);
    }

    // 6. Sound Ripples
    drawSoundRipples2D(ctx, this.ripples);

    // 7. Player Sprite (hidden subtly inside locker if hiding)
    if (!this.hidingLocker) {
      drawPlayer2D(
        ctx,
        this.playerPos.x,
        this.playerPos.y,
        this.aimAngle,
        this.crouching,
        this.sprinting,
        this.cloakTimer > 0,
        this.stridePhase,
        this.flashlightOn
      );
    }

    // 8. Security Cameras & Wardens
    for (const cam of this.level.cameras) {
      drawCamera2D(ctx, cam, this.tileSize);
    }
    for (const w of this.wardens) {
      drawWarden2D(ctx, w, this.elapsedSeconds);
    }

    // 9. Smoke Clouds & Atmospheric Dust
    drawSmokeClouds2D(ctx, this.smokeClouds);
    ctx.fillStyle = '#e4e4e7';
    for (const p of this.dust) {
      ctx.globalAlpha = p.alpha;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 10. Real-Time 2D Raycasted Visibility Shadows & Flashlight Cone
    const lowBat = this.battery < 18 && Math.random() < 0.16;
    const flicker = lowBat ? 0.55 : 1.0;
    const darknessAlpha = this.mode === 'nightmare' ? 0.94 : this.level.chapterId === 3 ? 0.92 : 0.86;

    renderDarknessAndLighting2D(
      this.lightCanvas,
      ctx,
      this.level,
      this.tileSize,
      rx,
      ry,
      this.viewW,
      this.viewH,
      this.playerPos.x,
      this.playerPos.y,
      this.aimAngle,
      this.flashlightOn && !this.hidingLocker,
      flicker,
      darknessAlpha,
      exitUnlocked,
      this.elapsedSeconds
    );

    // 11. Smooth level entrance transition fade
    if (this.transitionAlpha > 0.01) {
      ctx.fillStyle = `rgba(5, 5, 8, ${this.transitionAlpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private spawnRipple(x: number, y: number, maxRadius: number, color: string): void {
    this.ripples.push({ x, y, radius: 10, maxRadius, alpha: 0.75, color });
  }

  private updatePickups(): void {
    const pickR = this.tileSize * 0.45;
    for (const k of this.level.keys) {
      if (k.collected) continue;
      const kw = gridToWorld2D(k.gx, k.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - kw.x, this.playerPos.y - kw.y) < pickR) {
        k.collected = true;
        this.keysCollected.add(k.color);
        audioEngine.playKeyPickup();
        this.showBanner(`Collected ${k.label}!`);
        this.emitHud();
      }
    }

    for (const it of this.level.items) {
      if (it.collected) continue;
      const iw = gridToWorld2D(it.gx, it.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - iw.x, this.playerPos.y - iw.y) < pickR) {
        it.collected = true;
        this.addItemToInventory(it.item);
        audioEngine.playSwitch();
        this.showBanner(`Picked up ${ITEM_INFO[it.item].name}`);
        this.emitHud();
      }
    }

    for (const r of this.level.relics) {
      if (r.collected) continue;
      const rw = gridToWorld2D(r.gx, r.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - rw.x, this.playerPos.y - rw.y) < pickR) {
        r.collected = true;
        audioEngine.playKeyPickup();
        this.showBanner(`Memory Relic Found: ${r.name}`);
        this.emitHud();
      }
    }

    for (const n of this.level.codeNotes) {
      if (n.discovered) continue;
      const nw = gridToWorld2D(n.gx, n.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - nw.x, this.playerPos.y - nw.y) < pickR) {
        n.discovered = true;
        this.discoveredCode = n.code;
        audioEngine.playBeep(true);
        this.showBanner(`Security Code Discovered: ${n.code}`);
        this.emitHud();
      }
    }
  }

  private handleWardenStrike(warden: WardenInstance): void {
    const dmg =
      this.mode === 'nightmare' || warden.type === 'executioner'
        ? 100
        : warden.type === 'brute'
          ? 65
          : 50;
    this.health = Math.max(0, this.health - dmg);
    this.hidingLocker = null;
    this.damageFlash = 1.0;
    this.cameraShake = 14;

    if (this.health <= 0) {
      this.ended = true;
      audioEngine.playCaptureScare();
      audioEngine.updateAdaptive(0.016, 0, false, false);
      this.callbacks.onCapture(warden.type, this.elapsedSeconds);
    } else {
      audioEngine.playCaptureScare();
      this.stamina = Math.min(100, this.stamina + 45);
      this.showBanner('STRUCK BY WARDEN — RUN!');
      this.emitHud();
    }
  }

  private getCellAtWorld(x: number, y: number): string {
    const g = worldToGrid2D(x, y, this.tileSize);
    return this.level.grid[g.gz]?.[g.gx] ?? 'wall';
  }

  private isPositionBlocked(x: number, y: number): boolean {
    const r = 13;
    const checks: Array<[number, number]> = [
      [x - r, y - r],
      [x + r, y - r],
      [x - r, y + r],
      [x + r, y + r],
    ];
    for (const [cx, cy] of checks) {
      const gx = Math.floor(cx / this.tileSize);
      const gz = Math.floor(cy / this.tileSize);
      if (gx < 0 || gx >= this.level.width || gz < 0 || gz >= this.level.height) return true;
      const cell = this.level.grid[gz][gx];
      if (cell === 'wall') return true;
      if (cell === 'vent' && !this.crouching) return true;
      if (cell === 'moving_wall') {
        const mw = this.level.movingWalls.find((m) => m.gx === gx && m.gz === gz);
        if (mw && mw.liftProgress < 0.45) return true;
      }
      const door = this.level.doors.find((d) => d.gx === gx && d.gz === gz);
      if (door && !door.broken && door.openProgress < 0.55) return true;
    }
    return false;
  }

  private movePlayerWithCollision(dx: number, dy: number): void {
    if (!this.isPositionBlocked(this.playerPos.x + dx, this.playerPos.y)) {
      this.playerPos.x += dx;
    }
    if (!this.isPositionBlocked(this.playerPos.x, this.playerPos.y + dy)) {
      this.playerPos.y += dy;
    }
  }

  private addItemToInventory(item: ItemType): void {
    const existing = this.inventory.find((s) => s.type === item);
    if (existing) existing.count++;
    else this.inventory.push({ type: item, count: 1 });
  }

  public isExitUnlocked(): boolean {
    const allKeys = this.level.keys.every((k) => k.collected);
    const allBreakers = !this.level.requiresPower || this.level.breakers.every((b) => b.activated);
    return allKeys && allBreakers && this.level.exitKeypadUnlocked;
  }

  private getContextInteraction(): { label: string; action: () => void } | null {
    if (this.hidingLocker) {
      return {
        label: 'Exit Locker',
        action: () => {
          this.playerPos = { ...this.preHidePos };
          this.hidingLocker = null;
          audioEngine.playDoor(true);
          this.emitHud();
        },
      };
    }

    const reach = this.tileSize * 0.85;

    for (const l of this.level.lockers) {
      const lw = gridToWorld2D(l.gx, l.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - lw.x, this.playerPos.y - lw.y) < reach) {
        return {
          label: 'Hide in Locker',
          action: () => {
            this.preHidePos = { ...this.playerPos };
            this.playerPos = { ...lw };
            l.useCount++;
            l.lastUsedTime = this.elapsedSeconds;
            this.hidingLocker = l;
            audioEngine.playDoor(false);
            if (l.useCount >= 3) {
              this.showBanner('Warning: Wardens may suspect this locker!');
            }
            this.emitHud();
          },
        };
      }
    }

    for (const b of this.level.breakers) {
      if (b.activated) continue;
      const bw = gridToWorld2D(b.gx, b.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - bw.x, this.playerPos.y - bw.y) < reach) {
        return {
          label: 'Restore Power Breaker',
          action: () => {
            b.activated = true;
            audioEngine.playSwitch();
            this.showBanner('Power Breaker Activated!');
            this.emitHud();
          },
        };
      }
    }

    for (const d of this.level.doors) {
      if (d.broken) continue;
      const dw = gridToWorld2D(d.gx, d.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - dw.x, this.playerPos.y - dw.y) < this.tileSize * 0.95) {
        if (d.jammedTimer > 0) {
          return { label: `Door Jammed (${Math.ceil(d.jammedTimer)}s)`, action: () => {} };
        }
        return {
          label: d.isOpen ? 'Close Door' : 'Open Door',
          action: () => {
            d.isOpen = !d.isOpen;
            audioEngine.playDoor(d.isOpen);
            this.spawnRipple(dw.x, dw.y, this.tileSize * 2.2, 'rgba(251, 191, 36, 0.5)');
            this.noiseEvents.push({
              x: dw.x,
              y: dw.y,
              radius: this.tileSize * 2.4,
              priority: 2,
              source: 'door',
            });
            this.emitHud();
          },
        };
      }
    }

    if (this.level.keypadCode && !this.level.exitKeypadUnlocked) {
      const ew = gridToWorld2D(this.level.exitCoord.gx, this.level.exitCoord.gz, this.tileSize);
      if (Math.hypot(this.playerPos.x - ew.x, this.playerPos.y - ew.y) < this.tileSize * 0.95) {
        return {
          label: 'Enter Keypad Override Code',
          action: () => {
            this.paused = true;
            this.callbacks.onRequestKeypad(this.level.keypadCode!);
          },
        };
      }
    }

    return null;
  }

  public interact(): void {
    if (this.paused || this.ended) return;
    const ctx = this.getContextInteraction();
    if (ctx) ctx.action();
  }

  public toggleFlashlight(): void {
    if (this.battery <= 0 && !this.flashlightOn) return;
    this.flashlightOn = !this.flashlightOn;
    audioEngine.playSwitch();
    this.emitHud();
  }

  public toggleCrouch(): void {
    this.crouching = !this.crouching;
    this.emitHud();
  }

  public useSlot(index: number): void {
    if (this.paused || this.ended) return;
    const slot = this.inventory[index];
    if (!slot || slot.count <= 0) return;
    this.selectedSlot = index;

    switch (slot.type) {
      case 'adrenaline':
        this.speedBoostTimer = 8.5;
        this.stamina = 100;
        audioEngine.playItemUse('boost');
        this.showBanner('Adrenaline Active: +42% Speed!');
        break;
      case 'energy_drink':
        this.stamina = 100;
        this.health = Math.min(100, this.health + 25);
        audioEngine.playItemUse('boost');
        this.showBanner('Stamina & +25 Health Restored');
        break;
      case 'noisemaker':
        this.spawnRipple(this.playerPos.x, this.playerPos.y, this.tileSize * 5.2, 'rgba(34, 211, 238, 0.8)');
        this.noiseEvents.push({
          x: this.playerPos.x,
          y: this.playerPos.y,
          radius: this.tileSize * 8,
          priority: 4,
          source: 'noisemaker',
        });
        audioEngine.playItemUse('noise');
        this.showBanner('Noise Maker Deployed — Wardens Lured!');
        break;
      case 'smoke':
        this.smokeClouds.push({
          x: this.playerPos.x,
          y: this.playerPos.y,
          radius: this.tileSize * 1.15,
          remaining: 10,
          maxDuration: 10,
        });
        audioEngine.playItemUse('smoke');
        this.showBanner('Smoke Screen Deployed');
        break;
      case 'jammer': {
        const nearest = this.level.doors.find((d) => {
          const dw = gridToWorld2D(d.gx, d.gz, this.tileSize);
          return !d.broken && Math.hypot(dw.x - this.playerPos.x, dw.y - this.playerPos.y) < this.tileSize * 1.4;
        });
        if (!nearest) {
          this.showBanner('Stand near a door to Jam it!');
          return;
        }
        nearest.isOpen = false;
        nearest.jammedTimer = 15;
        audioEngine.playItemUse('jam');
        this.showBanner('Door Jammed for 15s');
        break;
      }
      case 'detector':
        this.detectorTimer = 14;
        audioEngine.playBeep(true);
        this.showBanner('Motion Tracker Active (14s)');
        break;
      case 'master_key': {
        const missingKey = this.level.keys.find((k) => !k.collected);
        if (missingKey) {
          missingKey.collected = true;
          this.keysCollected.add(missingKey.color);
          audioEngine.playKeyPickup();
          this.showBanner(`Master Key bypassed ${missingKey.label}!`);
        } else {
          this.showBanner('All required keys already collected');
          return;
        }
        break;
      }
      case 'cloak':
        this.cloakTimer = 8.0;
        audioEngine.playItemUse('smoke');
        this.showBanner('Phase Cloak Active — Invisible for 8s');
        break;
    }

    slot.count--;
    if (slot.count <= 0) {
      this.inventory.splice(index, 1);
      this.selectedSlot = Math.max(0, Math.min(this.selectedSlot, this.inventory.length - 1));
    }
    this.emitHud();
  }

  public unlockKeypad(): void {
    this.level.exitKeypadUnlocked = true;
    this.paused = false;
    audioEngine.playKeyPickup();
    this.showBanner('Keypad Override Accepted!');
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    audioEngine.updateAdaptive(0.016, 0, false, !p);
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = settings;
  }

  public setVirtualSprint(active: boolean): void {
    if (active) this.keysDown.add('ShiftLeft');
    else this.keysDown.delete('ShiftLeft');
  }

  public getPlayerGridCoord() {
    return worldToGrid2D(this.playerPos.x, this.playerPos.y, this.tileSize);
  }

  public getWardenGridPositions() {
    return this.wardens.map((w) => ({
      ...worldToGrid2D(w.position.x, w.position.y, this.tileSize),
      type: w.type,
      state: w.state,
    }));
  }

  private showBanner(msg: string): void {
    this.statusBanner = msg;
    this.statusBannerTimer = 3.2;
  }

  private emitHud(noiseLevel = 0, dangerLevel = 0): void {
    const ctx = this.getContextInteraction();
    const radar: HudSnapshot['nearestWardenRadar'] = [];
    let worstState: HudSnapshot['alertState'] = 'clear';

    for (const w of this.wardens) {
      if (w.state === 'chase') worstState = 'chase';
      else if (w.state === 'search' && worstState !== 'chase') worstState = 'search';
      else if ((w.state === 'investigate' || w.state === 'suspicious') && worstState === 'clear') {
        worstState = w.state;
      }

      if (this.detectorTimer > 0) {
        const dx = w.position.x - this.playerPos.x;
        const dy = w.position.y - this.playerPos.y;
        const distTiles = Math.hypot(dx, dy) / this.tileSize;
        // Top-down map radar angle (0 = north / -Y)
        const angleRad = Math.atan2(dx, -dy);
        radar.push({
          angleRad,
          distance: distTiles * 3.5,
          type: w.type,
          state: w.state,
        });
      }
    }

    const chapter = getChapterForLevel(this.level.chapterId);

    this.callbacks.onHudUpdate({
      levelNumber: this.level.levelNumber,
      chapterName: chapter.name,
      levelTitle: this.level.title,
      mode: this.mode,
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      crouching: this.crouching,
      sprinting: this.sprinting,
      hiding: this.hidingLocker !== null,
      noiseLevel,
      dangerLevel: Math.max(dangerLevel, this.damageFlash),
      alertState: worstState,
      keysCollected: Array.from(this.keysCollected),
      keysRequired: this.level.keys.map((k) => k.color),
      breakersActivated: this.level.breakers.filter((b) => b.activated).length,
      breakersTotal: this.level.breakers.length,
      keypadRequired: this.level.keypadCode !== null,
      keypadUnlocked: this.level.exitKeypadUnlocked,
      discoveredCode: this.discoveredCode,
      exitUnlocked: this.isExitUnlocked(),
      relicsCollected: this.level.relics.filter((r) => r.collected).length,
      relicsTotal: this.level.relics.length,
      elapsedSeconds: this.elapsedSeconds,
      parTimeSeconds: this.level.parTimeSeconds,
      inventory: this.inventory.map((s) => ({ ...s })),
      selectedSlot: this.selectedSlot,
      activeBuffs: {
        speedBoost: this.speedBoostTimer,
        cloak: this.cloakTimer,
        detector: this.detectorTimer,
      },
      nearestWardenRadar: radar,
      interactionPrompt: ctx ? ctx.label : null,
      statusBanner: this.statusBanner,
      timesDetected: this.timesDetected,
      pointerLocked: true,
    });
  }

  private handleKeyDown(e: KeyboardEvent): void {
    audioEngine.init();
    this.keysDown.add(e.code);

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.callbacks.onTogglePause();
      return;
    }
    if (this.ended) return;

    if (e.code === 'KeyM' || e.code === 'Tab') {
      e.preventDefault();
      this.callbacks.onToggleMap();
      return;
    }
    if (this.paused) return;

    if (e.code === 'KeyF') {
      this.toggleFlashlight();
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.toggleCrouch();
    } else if (e.code === 'KeyE') {
      this.interact();
    } else if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < 8) this.useSlot(idx);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.hasMouseMoved = true;
  }

  private handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = this.container.clientWidth || window.innerWidth;
    this.viewH = this.container.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.container.innerHTML = '';
  }
}
