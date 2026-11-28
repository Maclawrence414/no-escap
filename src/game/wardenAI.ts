import {
  DoorData,
  GameMode,
  GridCoord,
  LevelConfig,
  LockerData,
  WardenAIState,
  WardenType,
} from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WardenInstance {
  id: string;
  type: WardenType;
  position: Vec2;
  angle: number; // radians in 2D top-down plane (0 = +X, PI/2 = +Y)
  state: WardenAIState;
  patrolPoints: GridCoord[];
  patrolIndex: number;
  targetWorld: Vec2 | null;
  lastKnownPlayerPos: Vec2 | null;
  stateTimer: number;
  suspicion: number;
  cueCooldown: number;
  straightRunTime: number;
  riftCooldown: number;
  attackCooldown: number;
  pathCache: GridCoord[];
  pathTimer: number;
  stridePhase: number;
  headSweep: number;
}

export interface NoiseEvent {
  x: number;
  y: number;
  radius: number;
  priority: number;
  source: 'player' | 'noisemaker' | 'door' | 'camera';
}

export interface SmokeCloud {
  x: number;
  y: number;
  radius: number;
  remaining: number;
  maxDuration: number;
}

export function gridToWorld2D(gx: number, gz: number, tileSize: number): Vec2 {
  return {
    x: (gx + 0.5) * tileSize,
    y: (gz + 0.5) * tileSize,
  };
}

export function worldToGrid2D(x: number, y: number, tileSize: number): GridCoord {
  return {
    gx: Math.floor(x / tileSize),
    gz: Math.floor(y / tileSize),
  };
}

export function hasLineOfSight2D(
  level: LevelConfig,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tileSize: number,
  doors: DoorData[],
  smokeClouds: SmokeCloud[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return true;

  for (const s of smokeClouds) {
    const t = Math.max(0, Math.min(1, ((s.x - x1) * dx + (s.y - y1) * dy) / (dist * dist)));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    if (Math.hypot(px - s.x, py - s.y) < s.radius) {
      return false;
    }
  }

  const stepSize = Math.max(6, tileSize * 0.14);
  const steps = Math.ceil(dist / stepSize);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = x1 + dx * t;
    const sy = y1 + dy * t;
    const gx = Math.floor(sx / tileSize);
    const gz = Math.floor(sy / tileSize);
    if (gx < 0 || gx >= level.width || gz < 0 || gz >= level.height) return false;
    const cell = level.grid[gz][gx];
    if (cell === 'wall') return false;
    if (cell === 'moving_wall') {
      const mw = level.movingWalls.find((m) => m.gx === gx && m.gz === gz);
      if (mw && mw.liftProgress < 0.45) return false;
    }
    const door = doors.find((d) => d.gx === gx && d.gz === gz);
    if (door && !door.broken && door.openProgress < 0.55) {
      return false;
    }
  }
  return true;
}

function findGridPath2D(
  level: LevelConfig,
  start: GridCoord,
  goal: GridCoord,
  canPhaseDoors: boolean
): GridCoord[] {
  if (start.gx === goal.gx && start.gz === goal.gz) return [];
  const w = level.width;
  const h = level.height;
  const key = (x: number, z: number) => z * w + x;
  const visited = new Uint8Array(w * h);
  const parent = new Int32Array(w * h).fill(-1);

  const queue: number[] = [];
  const startKey = key(start.gx, start.gz);
  const goalKey = key(goal.gx, goal.gz);
  if (startKey < 0 || startKey >= w * h) return [];
  visited[startKey] = 1;
  queue.push(startKey);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    if (curr === goalKey) {
      found = true;
      break;
    }
    const cx = curr % w;
    const cz = Math.floor(curr / w);
    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx <= 0 || nx >= w - 1 || nz <= 0 || nz >= h - 1) continue;
      const nk = key(nx, nz);
      if (visited[nk]) continue;
      const cell = level.grid[nz][nx];
      if (cell === 'wall' || cell === 'vent') continue;
      if (cell === 'moving_wall') {
        const mw = level.movingWalls.find((m) => m.gx === nx && m.gz === nz);
        if (mw && mw.liftProgress < 0.45) continue;
      }
      if (!canPhaseDoors) {
        const door = level.doors.find((d) => d.gx === nx && d.gz === nz);
        if (door && door.jammedTimer > 0) continue;
      }
      visited[nk] = 1;
      parent[nk] = curr;
      queue.push(nk);
    }
  }

  if (!found) return [];
  const path: GridCoord[] = [];
  let trace = goalKey;
  while (trace !== startKey && trace !== -1) {
    path.push({ gx: trace % w, gz: Math.floor(trace / w) });
    trace = parent[trace];
  }
  path.reverse();
  return path;
}

export function getWardenStats2D(type: WardenType, levelNumber: number, mode: GameMode, tileSize: number) {
  const diffScale = 1 + Math.min(0.24, (levelNumber - 1) * 0.0024);
  const modeMult = mode === 'nightmare' ? 1.18 : mode === 'timetrial' ? 0.96 : 1.0;
  const introSlow = levelNumber === 1 && mode === 'story' ? 0.78 : 1.0;
  const pxScale = tileSize / 64;

  switch (type) {
    case 'stalker':
      return {
        patrolSpeed: 88 * pxScale * diffScale * introSlow,
        chaseSpeed: 162 * pxScale * diffScale * modeMult * introSlow,
        sightRange: 255 * pxScale * modeMult,
        fovRad: 1.35,
        hearingMult: 1.0,
        turnRate: 7.5,
      };
    case 'listener':
      return {
        patrolSpeed: 84 * pxScale * diffScale,
        chaseSpeed: 168 * pxScale * diffScale * modeMult,
        sightRange: 75 * pxScale,
        fovRad: 1.0,
        hearingMult: 2.2 * modeMult,
        turnRate: 8.5,
      };
    case 'brute':
      return {
        patrolSpeed: 92 * pxScale * diffScale,
        chaseSpeed: 192 * pxScale * diffScale * modeMult,
        sightRange: 230 * pxScale,
        fovRad: 1.1,
        hearingMult: 0.9,
        turnRate: 3.4,
      };
    case 'watcher':
      return {
        patrolSpeed: 76 * pxScale * diffScale,
        chaseSpeed: 142 * pxScale * diffScale * modeMult,
        sightRange: 315 * pxScale * modeMult,
        fovRad: 1.65,
        hearingMult: 0.85,
        turnRate: 5.5,
      };
    case 'phantom':
      return {
        patrolSpeed: 98 * pxScale * diffScale,
        chaseSpeed: 172 * pxScale * diffScale * modeMult,
        sightRange: 265 * pxScale,
        fovRad: 1.5,
        hearingMult: 1.25,
        turnRate: 9.0,
      };
    case 'executioner':
      return {
        patrolSpeed: 104 * pxScale * diffScale,
        chaseSpeed: 182 * pxScale * diffScale * modeMult,
        sightRange: 300 * pxScale * modeMult,
        fovRad: 1.6,
        hearingMult: 1.5,
        turnRate: 7.0,
      };
  }
}

export function updateWardenAI2D(
  warden: WardenInstance,
  allWardens: WardenInstance[],
  level: LevelConfig,
  tileSize: number,
  mode: GameMode,
  dt: number,
  elapsed: number,
  playerPos: Vec2,
  playerHidingLocker: LockerData | null,
  playerFlashlightOn: boolean,
  playerCloaked: boolean,
  noiseEvents: NoiseEvent[],
  smokeClouds: SmokeCloud[],
  onAlertTriggered: (type: WardenType) => void,
  onDoorSmash: (door: DoorData) => void,
  onPlayerStrike: (warden: WardenInstance) => void,
  onPlayCue: (type: WardenType, distTiles: number) => void
): void {
  const stats = getWardenStats2D(warden.type, level.levelNumber, mode, tileSize);
  const distToPlayer = Math.hypot(playerPos.x - warden.position.x, playerPos.y - warden.position.y);
  const distTiles = distToPlayer / tileSize;

  warden.cueCooldown = Math.max(0, warden.cueCooldown - dt);
  warden.attackCooldown = Math.max(0, warden.attackCooldown - dt);
  warden.riftCooldown = Math.max(0, warden.riftCooldown - dt);
  warden.pathTimer = Math.max(0, warden.pathTimer - dt);

  if (warden.cueCooldown <= 0 && distTiles < 7.5) {
    onPlayCue(warden.type, distTiles);
    warden.cueCooldown = warden.state === 'chase' ? 2.4 : 4.5 + Math.random() * 2.5;
  }

  // 1. Visual Detection
  let seesPlayer = false;
  if (!playerCloaked) {
    const effectiveSight =
      stats.sightRange * (playerFlashlightOn ? 1.38 : 1.0) * (playerHidingLocker ? 0.35 : 1.0);
    if (distToPlayer <= effectiveSight) {
      const angleToPlayer = Math.atan2(
        playerPos.y - warden.position.y,
        playerPos.x - warden.position.x
      );
      let diff = angleToPlayer - warden.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) <= stats.fovRad * 0.5 || distToPlayer < tileSize * 0.65) {
        if (
          hasLineOfSight2D(
            level,
            warden.position.x,
            warden.position.y,
            playerPos.x,
            playerPos.y,
            tileSize,
            level.doors,
            smokeClouds
          )
        ) {
          if (!playerHidingLocker || playerHidingLocker.useCount >= 3 || distToPlayer < tileSize * 0.6) {
            seesPlayer = true;
          }
        }
      }
    }
  }

  // 2. Acoustic Detection
  let heardEvent: NoiseEvent | null = null;
  for (const ev of noiseEvents) {
    const effectiveRadius = ev.radius * stats.hearingMult;
    const d = Math.hypot(ev.x - warden.position.x, ev.y - warden.position.y);
    if (d <= effectiveRadius) {
      if (!heardEvent || ev.priority > heardEvent.priority) {
        heardEvent = ev;
      }
    }
  }

  // 3. FSM Transitions
  const prevState = warden.state;
  if (seesPlayer) {
    warden.lastKnownPlayerPos = { x: playerPos.x, y: playerPos.y };
    warden.targetWorld = { x: playerPos.x, y: playerPos.y };
    warden.suspicion = 1;
    warden.state = 'chase';
    warden.stateTimer = 4.5;

    if (prevState !== 'chase') {
      onAlertTriggered(warden.type);
      if (warden.type === 'watcher' || warden.type === 'executioner') {
        for (const ally of allWardens) {
          if (ally.id !== warden.id && ally.state !== 'chase') {
            ally.state = 'investigate';
            ally.targetWorld = { x: playerPos.x, y: playerPos.y };
            ally.lastKnownPlayerPos = { x: playerPos.x, y: playerPos.y };
            ally.stateTimer = 6.0;
          }
        }
      }
    }
  } else if (heardEvent) {
    const heardPos = { x: heardEvent.x, y: heardEvent.y };
    if (heardEvent.source === 'noisemaker') {
      warden.state = 'investigate';
      warden.targetWorld = heardPos;
      warden.stateTimer = 5.5;
      warden.suspicion = Math.min(1, warden.suspicion + 0.45);
    } else if (warden.state !== 'chase') {
      warden.state = warden.type === 'listener' ? 'investigate' : 'suspicious';
      warden.targetWorld = heardPos;
      warden.stateTimer = 4.5;
      warden.suspicion = Math.min(1, warden.suspicion + 0.35);
    }
  }

  if (!seesPlayer) {
    warden.stateTimer -= dt;
    if (warden.state === 'chase') {
      if (warden.stateTimer <= 2.4) {
        warden.state = 'search';
        warden.stateTimer = 5.0;
      }
    } else if (warden.state === 'search' || warden.state === 'investigate' || warden.state === 'suspicious') {
      if (warden.stateTimer <= 0) {
        warden.state = 'return';
        warden.suspicion = Math.max(0, warden.suspicion - 0.5);
        const wp = warden.patrolPoints[warden.patrolIndex] || warden.patrolPoints[0];
        warden.targetWorld = gridToWorld2D(wp.gx, wp.gz, tileSize);
      }
    }
  }

  // Phantom rift teleportation
  if (
    warden.type === 'phantom' &&
    level.rifts.length >= 2 &&
    warden.riftCooldown <= 0 &&
    warden.state !== 'chase' &&
    distTiles > 4.5
  ) {
    const playerGrid = worldToGrid2D(playerPos.x, playerPos.y, tileSize);
    const candidates = level.rifts.filter((r) => {
      const d = Math.hypot(r.gx - playerGrid.gx, r.gz - playerGrid.gz);
      return d >= 3 && d <= 8;
    });
    if (candidates.length > 0 && Math.random() < 0.35) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      warden.position = gridToWorld2D(pick.gx, pick.gz, tileSize);
      warden.pathCache = [];
      warden.riftCooldown = 14;
    }
  }

  // Patrol cycling
  if (warden.state === 'patrol' || warden.state === 'return') {
    const wp = warden.patrolPoints[warden.patrolIndex] || warden.patrolPoints[0];
    const wpWorld = gridToWorld2D(wp.gx, wp.gz, tileSize);
    if (!warden.targetWorld) warden.targetWorld = { ...wpWorld };
    if (Math.hypot(wpWorld.x - warden.position.x, wpWorld.y - warden.position.y) < tileSize * 0.25) {
      warden.patrolIndex = (warden.patrolIndex + 1) % warden.patrolPoints.length;
      const nextWp = warden.patrolPoints[warden.patrolIndex];
      warden.targetWorld = gridToWorld2D(nextWp.gx, nextWp.gz, tileSize);
      warden.state = 'patrol';
      warden.pathCache = [];
    }
  }

  // Search wander
  if (warden.state === 'search' && warden.lastKnownPlayerPos) {
    if (
      !warden.targetWorld ||
      Math.hypot(warden.targetWorld.x - warden.position.x, warden.targetWorld.y - warden.position.y) < tileSize * 0.25
    ) {
      const baseG = worldToGrid2D(warden.lastKnownPlayerPos.x, warden.lastKnownPlayerPos.y, tileSize);
      const offsets = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const [ox, oz] = offsets[Math.floor(Math.random() * offsets.length)];
      const gx = Math.max(1, Math.min(level.width - 2, baseG.gx + ox));
      const gz = Math.max(1, Math.min(level.height - 2, baseG.gz + oz));
      if (level.grid[gz][gx] !== 'wall') {
        warden.targetWorld = gridToWorld2D(gx, gz, tileSize);
      } else {
        warden.targetWorld = { ...warden.lastKnownPlayerPos };
      }
      warden.pathCache = [];
    }
  }

  // 4. Pathfinding & Steering
  const goalPos = warden.targetWorld || warden.position;
  const startGrid = worldToGrid2D(warden.position.x, warden.position.y, tileSize);
  const goalGrid = worldToGrid2D(goalPos.x, goalPos.y, tileSize);
  const canPhaseDoors = warden.type === 'phantom';

  if (warden.pathTimer <= 0 || warden.pathCache.length === 0) {
    warden.pathCache = findGridPath2D(level, startGrid, goalGrid, canPhaseDoors);
    warden.pathTimer = warden.state === 'chase' ? 0.25 : 0.65;
  }

  let steerTarget = goalPos;
  if (warden.pathCache.length > 0) {
    const nextCell = warden.pathCache[0];
    const nextWorld = gridToWorld2D(nextCell.gx, nextCell.gz, tileSize);
    if (Math.hypot(nextWorld.x - warden.position.x, nextWorld.y - warden.position.y) < tileSize * 0.22) {
      warden.pathCache.shift();
      if (warden.pathCache.length > 0) {
        steerTarget = gridToWorld2D(warden.pathCache[0].gx, warden.pathCache[0].gz, tileSize);
      }
    } else {
      steerTarget = nextWorld;
    }
  }

  // Door interaction
  const aheadGrid = worldToGrid2D(
    warden.position.x + Math.cos(warden.angle) * (tileSize * 0.42),
    warden.position.y + Math.sin(warden.angle) * (tileSize * 0.42),
    tileSize
  );
  const blockingDoor = level.doors.find(
    (d) => d.gx === aheadGrid.gx && d.gz === aheadGrid.gz && !d.broken && !d.isOpen
  );
  let blockedByDoor = false;
  if (blockingDoor && !canPhaseDoors) {
    if (blockingDoor.jammedTimer > 0) {
      if (warden.type === 'brute' || warden.type === 'executioner') {
        blockingDoor.jammedTimer = Math.max(0, blockingDoor.jammedTimer - dt * 2.5);
      }
      blockedByDoor = true;
    } else if (warden.type === 'brute' || warden.type === 'executioner') {
      if (!blockingDoor.lockedColor) {
        blockingDoor.broken = true;
        blockingDoor.isOpen = true;
        blockingDoor.openProgress = 1;
        onDoorSmash(blockingDoor);
      } else {
        blockedByDoor = true;
      }
    } else if (!blockingDoor.lockedColor) {
      blockingDoor.isOpen = true;
    } else {
      blockedByDoor = true;
    }
  }

  const dx = steerTarget.x - warden.position.x;
  const dy = steerTarget.y - warden.position.y;
  const dLen = Math.hypot(dx, dy);

  let moveSpeed =
    warden.state === 'chase'
      ? stats.chaseSpeed
      : warden.state === 'investigate' || warden.state === 'search'
        ? (stats.patrolSpeed + stats.chaseSpeed) * 0.48
        : stats.patrolSpeed;

  if (dLen > 3 && !blockedByDoor) {
    const desiredAngle = Math.atan2(dy, dx);
    let diff = desiredAngle - warden.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const maxTurn = stats.turnRate * dt;
    warden.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));

    if (warden.type === 'brute' && Math.abs(diff) < 0.15 && warden.state === 'chase') {
      warden.straightRunTime = Math.min(2.0, warden.straightRunTime + dt);
      moveSpeed *= 1 + warden.straightRunTime * 0.12;
    } else {
      warden.straightRunTime = Math.max(0, warden.straightRunTime - dt * 2);
    }

    const step = Math.min(dLen, moveSpeed * dt);
    const nx = warden.position.x + (dx / dLen) * step;
    const ny = warden.position.y + (dy / dLen) * step;
    const ng = worldToGrid2D(nx, ny, tileSize);
    if (
      ng.gx > 0 &&
      ng.gx < level.width - 1 &&
      ng.gz > 0 &&
      ng.gz < level.height - 1 &&
      level.grid[ng.gz][ng.gx] !== 'wall'
    ) {
      warden.position.x = nx;
      warden.position.y = ny;
    }

    warden.stridePhase += dt * (warden.state === 'chase' ? 11 : 6);
  }

  if (warden.state === 'search' || warden.state === 'suspicious') {
    warden.headSweep = Math.sin(elapsed * 3.2) * 0.5;
  } else {
    warden.headSweep *= Math.max(0, 1 - dt * 6);
  }

  // 5. Strike / Capture
  const captureRadius =
    (warden.type === 'brute' || warden.type === 'executioner' ? 0.56 : 0.48) * tileSize;
  if (distToPlayer <= captureRadius && !playerCloaked && warden.attackCooldown <= 0) {
    if (!playerHidingLocker || playerHidingLocker.useCount >= 2 || warden.state === 'chase') {
      warden.attackCooldown = 1.8;
      onPlayerStrike(warden);
    }
  }
}
