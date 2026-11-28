import { getChapterForLevel } from './chapters';
import {
  BreakerData,
  CellType,
  CodeNoteData,
  DoorData,
  GameMode,
  GridCoord,
  ItemPickupData,
  ItemType,
  KeyColor,
  KeyPickupData,
  LevelConfig,
  LockerData,
  MovingWallData,
  RelicPickupData,
  RiftNodeData,
  SecurityCameraData,
  WardenType,
} from './types';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEVEL_TITLES: string[] = [
  // Ch 1 (1-10)
  'Awakening', 'Cold Corridor', 'First Lock', 'Shadow Step', 'Dead Bolt',
  'The Locker', 'Split Hall', 'Echoing Wing', 'Double Key', 'Threshold',
  // Ch 2 (11-20)
  'Rust Intake', 'Pipe Junction', 'Sealed Valve', 'Twin Locks', 'Boiler Maze',
  'Bypass Gate', 'Furnace Loop', 'Broken Catwalk', 'Iron Archive', 'Sector Exit',
  // Ch 3 (21-30)
  'Drainage Drop', 'Quiet Breath', 'Crawlspace', 'Wet Stone', 'Blind Ear',
  'Sump Tunnels', 'Acoustic Trap', 'Sub-Level Zero', 'Ventilation', 'Deep Conduit',
  // Ch 4 (31-40)
  'Triage Ward', 'False Hope', 'Dead Breaker', 'Quarantine', 'Surgical Wing',
  'Morgue Hall', 'Blackout', 'Mirage Door', 'ICU Labyrinth', 'Generator Core',
  // Ch 5 (41-50)
  'Cellblock A', 'Red Lens', 'Iron Bars', 'Keypad Lock', 'Watchtower',
  'Battering Ram', 'Solitary', 'Panopticon', 'Guard Shift', 'Lockdown Override',
  // Ch 6 (51-60)
  'Airlock Alpha', 'Acid Spill', 'Shifting Bulkhead', 'Cryo Storage', 'Keycard Vault',
  'Hazmat Loop', 'Piston Corridor', 'Containment Breach', 'Bio-Reactor', 'Decontamination',
  // Ch 7 (61-70)
  'Moonlit Alley', 'Shattered Plaza', 'Ruined Arcade', 'Ashen Courtyard', 'Clocktower Lane',
  'Collapsed Metro', 'Overpass Maze', 'Bell Square', 'Hollow Cathedral', 'Outer Gate',
  // Ch 8 (71-80)
  'Bleeding Wall', 'Rift Echo', 'Waking Dread', 'Phantom Step', 'Mirror Exit',
  'Crimson Spiral', 'Hollow Choir', 'Fractured Hall', 'Fever Dream', 'Abyssal Hinge',
  // Ch 9 (81-90)
  'Obsidian Entry', 'Crossfire', 'Four Eyes', 'Steel Gauntlet', 'No Shelter',
  'Silent Hunt', 'Crushing Walls', 'Black Vault', 'Apex Protocol', 'Point of No Return',
  // Ch 10 (91-100)
  'Sanctum Gate', 'Executioner’s Walk', 'Trial of Keys', 'Blood Conduit', 'Iron Liturgy',
  'Labyrinth Prime', 'Shattered Seal', 'Last Breath', 'The Antechamber', 'NO ESCAPE',
];

const RELIC_NAMES = [
  'Cracked Pocket Watch',
  'Bloodstained Badge',
  'Torn Blueprint',
  'Silver Locket',
  'Patient Wristband',
  'Warden Dog Tag',
  'Encrypted Tape',
  'Brass Compass',
  'Glass Vial',
  'Obsidian Key Fragment',
];

function coordKey(gx: number, gz: number): string {
  return `${gx},${gz}`;
}

function isPassableBase(cell: CellType): boolean {
  return cell !== 'wall';
}

function bfsDistances(
  grid: CellType[][],
  start: GridCoord,
  allowVents = true,
  blockedDoorCoords?: Set<string>
): Map<string, number> {
  const height = grid.length;
  const width = grid[0].length;
  const dist = new Map<string, number>();
  const queue: GridCoord[] = [start];
  dist.set(coordKey(start.gx, start.gz), 0);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const d = dist.get(coordKey(curr.gx, curr.gz))!;
    for (const [dx, dz] of dirs) {
      const nx = curr.gx + dx;
      const nz = curr.gz + dz;
      if (nx <= 0 || nx >= width - 1 || nz <= 0 || nz >= height - 1) continue;
      const cell = grid[nz][nx];
      if (!isPassableBase(cell)) continue;
      if (!allowVents && cell === 'vent') continue;
      const k = coordKey(nx, nz);
      if (blockedDoorCoords?.has(k)) continue;
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push({ gx: nx, gz: nz });
      }
    }
  }
  return dist;
}

function carveCorridor(grid: CellType[][], from: GridCoord, to: GridCoord) {
  let cx = from.gx;
  let cz = from.gz;
  while (cx !== to.gx) {
    cx += cx < to.gx ? 1 : -1;
    if (grid[cz][cx] === 'wall') grid[cz][cx] = 'floor';
  }
  while (cz !== to.gz) {
    cz += cz < to.gz ? 1 : -1;
    if (grid[cz][cx] === 'wall') grid[cz][cx] = 'floor';
  }
}

export function generateLevel(
  levelNumber: number,
  mode: GameMode = 'story',
  endlessSeedOffset = 0
): LevelConfig {
  const effectiveLevel =
    mode === 'endless' ? Math.min(100, 10 + (levelNumber - 1) * 4) : Math.max(1, Math.min(100, levelNumber));
  const chapter = getChapterForLevel(effectiveLevel);
  const chapterId = chapter.id;
  const seed =
    mode === 'endless'
      ? 900001 + levelNumber * 1337 + endlessSeedOffset
      : levelNumber * 7919 + (mode === 'nightmare' ? 50000 : mode === 'timetrial' ? 25000 : 101);
  const rand = mulberry32(seed);

  const isFinale = levelNumber === 100 && mode !== 'endless';

  // Varied dimensions across levels (always odd >= 9)
  let width = 11;
  let height = 11;
  if (isFinale) {
    width = 23;
    height = 23;
  } else {
    const baseSize = 9 + Math.floor((effectiveLevel - 1) / 14) * 2; // 9 -> 21
    const aspectChoice = (levelNumber + Math.floor(rand() * 3)) % 3;
    if (aspectChoice === 0) {
      width = baseSize;
      height = baseSize;
    } else if (aspectChoice === 1) {
      width = Math.min(23, baseSize + 2);
      height = Math.max(9, baseSize - 2);
    } else {
      width = Math.max(9, baseSize - 2);
      height = Math.min(23, baseSize + 2);
    }
    if (width % 2 === 0) width += 1;
    if (height % 2 === 0) height += 1;
  }

  const grid: CellType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'wall' as CellType)
  );

  // Recursive backtracker on odd cells
  const visited = new Set<string>();
  const stack: GridCoord[] = [{ gx: 1, gz: 1 }];
  grid[1][1] = 'floor';
  visited.add(coordKey(1, 1));

  const stepDirs = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors: Array<{ gx: number; gz: number; mx: number; mz: number }> = [];
    for (const [dx, dz] of stepDirs) {
      const nx = curr.gx + dx;
      const nz = curr.gz + dz;
      if (nx > 0 && nx < width - 1 && nz > 0 && nz < height - 1 && !visited.has(coordKey(nx, nz))) {
        neighbors.push({ gx: nx, gz: nz, mx: curr.gx + dx / 2, mz: curr.gz + dz / 2 });
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const pick = neighbors[Math.floor(rand() * neighbors.length)];
      grid[pick.mz][pick.mx] = 'floor';
      grid[pick.gz][pick.gx] = 'floor';
      visited.add(coordKey(pick.gx, pick.gz));
      stack.push({ gx: pick.gx, gz: pick.gz });
    }
  }

  // Braiding: open loops so players can juke Wardens (Pac-Man style looping corridors)
  const braidRate = chapterId === 3 || chapterId === 8 ? 0.24 : 0.36;
  for (let z = 1; z < height - 1; z += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const openNeighbors: Array<[number, number]> = [];
      const wallNeighbors: Array<[number, number]> = [];
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const wx = x + dx;
        const wz = z + dz;
        const nx = x + dx * 2;
        const nz = z + dz * 2;
        if (nx <= 0 || nx >= width - 1 || nz <= 0 || nz >= height - 1) continue;
        if (grid[wz][wx] === 'wall') wallNeighbors.push([wx, wz]);
        else openNeighbors.push([wx, wz]);
      }
      if (openNeighbors.length <= 1 && wallNeighbors.length > 0 && rand() < braidRate + 0.35) {
        const [wx, wz] = wallNeighbors[Math.floor(rand() * wallNeighbors.length)];
        grid[wz][wx] = 'floor';
      } else if (wallNeighbors.length > 0 && rand() < braidRate * 0.45) {
        const [wx, wz] = wallNeighbors[Math.floor(rand() * wallNeighbors.length)];
        grid[wz][wx] = 'floor';
      }
    }
  }

  // Carve small chambers / rooms in Chapter 2+ (and central sanctum arena on Level 100)
  const roomCount = isFinale ? 3 : chapterId >= 2 ? Math.min(3, 1 + Math.floor(chapterId / 3)) : 0;
  for (let r = 0; r < roomCount; r++) {
    const rx = 2 + Math.floor(rand() * Math.max(1, width - 6));
    const rz = 2 + Math.floor(rand() * Math.max(1, height - 6));
    for (let dz = 0; dz < 2; dz++) {
      for (let dx = 0; dx < 2; dx++) {
        if (rx + dx > 0 && rx + dx < width - 1 && rz + dz > 0 && rz + dz < height - 1) {
          grid[rz + dz][rx + dx] = 'floor';
        }
      }
    }
  }
  if (isFinale) {
    const midX = Math.floor(width / 2);
    const midZ = Math.floor(height / 2);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        grid[midZ + dz][midX + dx] = 'floor';
      }
    }
  }

  // Player spawn near top-left or varied corner
  const cornerIdx = levelNumber % 4;
  const candidateSpawns: GridCoord[] = [
    { gx: 1, gz: 1 },
    { gx: width - 2, gz: 1 },
    { gx: 1, gz: height - 2 },
    { gx: width - 2, gz: height - 2 },
  ];
  const playerSpawn = isFinale ? { gx: 1, gz: height - 2 } : candidateSpawns[cornerIdx];
  grid[playerSpawn.gz][playerSpawn.gx] = 'floor';

  // Compute distances from spawn to find farthest cell for Exit
  const distFromSpawn = bfsDistances(grid, playerSpawn);
  let exitCoord: GridCoord = { gx: width - 2, gz: height - 2 };
  let maxDist = -1;
  for (let z = 1; z < height - 1; z++) {
    for (let x = 1; x < width - 1; x++) {
      if (x === playerSpawn.gx && z === playerSpawn.gz) continue;
      const d = distFromSpawn.get(coordKey(x, z)) ?? -1;
      // Prefer edge-adjacent cells for Exit
      const edgeBonus = x === 1 || x === width - 2 || z === 1 || z === height - 2 ? 4 : 0;
      if (d + edgeBonus > maxDist) {
        maxDist = d + edgeBonus;
        exitCoord = { gx: x, gz: z };
      }
    }
  }
  grid[exitCoord.gz][exitCoord.gx] = 'exit';

  // Collect all walkable cells sorted by distance from spawn
  const walkableCells: Array<{ gx: number; gz: number; d: number }> = [];
  for (let z = 1; z < height - 1; z++) {
    for (let x = 1; x < width - 1; x++) {
      if (grid[z][x] !== 'floor') continue;
      if (x === playerSpawn.gx && z === playerSpawn.gz) continue;
      if (x === exitCoord.gx && z === exitCoord.gz) continue;
      const d = distFromSpawn.get(coordKey(x, z));
      if (d !== undefined && d >= 2) {
        walkableCells.push({ gx: x, gz: z, d });
      }
    }
  }
  walkableCells.sort((a, b) => a.d - b.d);

  const usedCells = new Set<string>([
    coordKey(playerSpawn.gx, playerSpawn.gz),
    coordKey(exitCoord.gx, exitCoord.gz),
  ]);

  const pickCell = (minRatio: number, maxRatio: number): GridCoord | null => {
    const startIdx = Math.floor(walkableCells.length * minRatio);
    const endIdx = Math.max(startIdx + 1, Math.floor(walkableCells.length * maxRatio));
    const pool = walkableCells.slice(startIdx, endIdx).filter((c) => !usedCells.has(coordKey(c.gx, c.gz)));
    if (pool.length === 0) {
      const fallback = walkableCells.filter((c) => !usedCells.has(coordKey(c.gx, c.gz)));
      if (fallback.length === 0) return null;
      const c = fallback[Math.floor(rand() * fallback.length)];
      usedCells.add(coordKey(c.gx, c.gz));
      return { gx: c.gx, gz: c.gz };
    }
    const c = pool[Math.floor(rand() * pool.length)];
    usedCells.add(coordKey(c.gx, c.gz));
    return { gx: c.gx, gz: c.gz };
  };

  // Fake Exits (Chapter 4 Hospital, Chapter 8 Nightmare, Level 100)
  const fakeExits: GridCoord[] = [];
  if (chapterId === 4 || chapterId === 8 || isFinale) {
    const fakeCount = isFinale ? 2 : 1;
    for (let i = 0; i < fakeCount; i++) {
      const fc = pickCell(0.45, 0.85);
      if (fc) {
        grid[fc.gz][fc.gx] = 'fake_exit';
        fakeExits.push(fc);
      }
    }
  }

  // Vent crawl shortcuts (Chapter 3 Underground, Chapter 6 Lab, Chapter 9-10)
  if (chapterId === 3 || chapterId === 6 || chapterId >= 9) {
    let ventsPlaced = 0;
    for (let z = 2; z < height - 2 && ventsPlaced < 3; z++) {
      for (let x = 2; x < width - 2 && ventsPlaced < 3; x++) {
        if (grid[z][x] !== 'wall') continue;
        const horiz = grid[z][x - 1] === 'floor' && grid[z][x + 1] === 'floor' && grid[z - 1][x] === 'wall' && grid[z + 1][x] === 'wall';
        const vert = grid[z - 1][x] === 'floor' && grid[z + 1][x] === 'floor' && grid[z][x - 1] === 'wall' && grid[z][x + 1] === 'wall';
        if ((horiz || vert) && rand() < 0.16) {
          grid[z][x] = 'vent';
          usedCells.add(coordKey(x, z));
          ventsPlaced++;
        }
      }
    }
  }

  // Moving bulkhead walls (Chapter 6, 9, 10)
  const movingWalls: MovingWallData[] = [];
  if (chapterId === 6 || chapterId >= 9) {
    const maxMoving = isFinale ? 4 : 2;
    for (const c of walkableCells) {
      if (movingWalls.length >= maxMoving) break;
      if (usedCells.has(coordKey(c.gx, c.gz))) continue;
      if (c.d < 4) continue;
      const horiz = grid[c.gz][c.gx - 1] === 'floor' && grid[c.gz][c.gx + 1] === 'floor' && grid[c.gz - 1][c.gx] === 'wall' && grid[c.gz + 1][c.gx] === 'wall';
      const vert = grid[c.gz - 1][c.gx] === 'floor' && grid[c.gz + 1][c.gx] === 'floor' && grid[c.gz][c.gx - 1] === 'wall' && grid[c.gz][c.gx + 1] === 'wall';
      if ((horiz || vert) && rand() < 0.25) {
        grid[c.gz][c.gx] = 'moving_wall';
        usedCells.add(coordKey(c.gx, c.gz));
        movingWalls.push({
          id: `mw-${movingWalls.length}`,
          gx: c.gx,
          gz: c.gz,
          period: 6 + rand() * 3,
          phase: rand() * Math.PI * 2,
          closed: false,
          liftProgress: 1,
        });
      }
    }
  }

  // Chemical floor hazards (Chapter 6, 8, 10)
  if (chapterId === 6 || chapterId === 8 || isFinale) {
    const chemCount = isFinale ? 5 : 3;
    for (let i = 0; i < chemCount; i++) {
      const cc = pickCell(0.25, 0.8);
      if (cc && grid[cc.gz][cc.gx] === 'floor') {
        grid[cc.gz][cc.gx] = 'chemical';
      }
    }
  }

  // Keys & Objectives
  const keys: KeyPickupData[] = [];
  let keyColors: KeyColor[] = ['brass'];
  if (isFinale) {
    keyColors = ['brass', 'crimson', 'keycard'];
  } else if (chapterId === 1) {
    keyColors = levelNumber >= 6 ? ['brass', 'crimson'] : ['brass'];
  } else if (chapterId === 2) {
    keyColors = ['brass', 'crimson'];
  } else if (chapterId <= 5) {
    keyColors = levelNumber % 2 === 0 ? ['brass', 'crimson', 'cobalt'] : ['brass', 'crimson'];
  } else if (chapterId === 6) {
    keyColors = ['keycard', 'cobalt'];
  } else {
    keyColors = ['brass', 'crimson', 'keycard'];
  }

  const keyLabels: Record<KeyColor, string> = {
    brass: 'Brass Key',
    crimson: 'Crimson Key',
    cobalt: 'Cobalt Key',
    keycard: 'Security Keycard',
  };

  keyColors.forEach((color, idx) => {
    const minR = 0.25 + idx * 0.2;
    const maxR = Math.min(0.95, minR + 0.28);
    const c = pickCell(minR, maxR);
    if (c) {
      keys.push({
        id: `key-${idx}`,
        gx: c.gx,
        gz: c.gz,
        color,
        collected: false,
        label: keyLabels[color],
      });
    }
  });

  // Emergency Power Breakers (Chapter 4, 7, 9, 10)
  const breakers: BreakerData[] = [];
  const requiresPower = chapterId === 4 || chapterId === 7 || chapterId >= 9;
  if (requiresPower) {
    const breakerCount = isFinale || chapterId === 9 ? 2 : 1;
    for (let i = 0; i < breakerCount; i++) {
      const bc = pickCell(0.35 + i * 0.2, 0.85);
      if (bc) {
        breakers.push({
          id: `breaker-${i}`,
          gx: bc.gx,
          gz: bc.gz,
          activated: false,
        });
      }
    }
  }

  // Keypad Override Puzzle (Chapter 5, 9, 10)
  let keypadCode: string | null = null;
  const codeNotes: CodeNoteData[] = [];
  if (chapterId === 5 || chapterId === 9 || isFinale) {
    const d1 = Math.floor(1 + rand() * 8);
    const d2 = Math.floor(rand() * 10);
    const d3 = Math.floor(rand() * 10);
    const d4 = Math.floor(1 + rand() * 8);
    keypadCode = `${d1}${d2}${d3}${d4}`;
    const noteCell = pickCell(0.3, 0.78);
    if (noteCell) {
      codeNotes.push({
        id: 'note-0',
        gx: noteCell.gx,
        gz: noteCell.gz,
        code: keypadCode,
        discovered: false,
      });
    }
  }

  // Doors at natural corridor bottlenecks (never blocking required path irreversibly)
  const doors: DoorData[] = [];
  const desiredDoors = Math.min(6, 2 + Math.floor(chapterId / 2));
  for (const c of walkableCells) {
    if (doors.length >= desiredDoors) break;
    if (usedCells.has(coordKey(c.gx, c.gz))) continue;
    if (grid[c.gz][c.gx] !== 'floor') continue;
    const horizCorridor =
      grid[c.gz][c.gx - 1] === 'floor' &&
      grid[c.gz][c.gx + 1] === 'floor' &&
      grid[c.gz - 1][c.gx] === 'wall' &&
      grid[c.gz + 1][c.gx] === 'wall';
    const vertCorridor =
      grid[c.gz - 1][c.gx] === 'floor' &&
      grid[c.gz + 1][c.gx] === 'floor' &&
      grid[c.gz][c.gx - 1] === 'wall' &&
      grid[c.gz][c.gx + 1] === 'wall';
    if ((horizCorridor || vertCorridor) && c.d >= 3 && rand() < 0.28) {
      usedCells.add(coordKey(c.gx, c.gz));
      // Most doors are unlocked swinging/sliding security doors to block/slow Wardens,
      // and up to 1 door can be an optional Master Key shortcut if not blocking critical path
      doors.push({
        id: `door-${doors.length}`,
        gx: c.gx,
        gz: c.gz,
        orientation: horizCorridor ? 'ew' : 'ns',
        isOpen: false,
        lockedColor: null,
        jammedTimer: 0,
        broken: false,
        openProgress: 0,
      });
    }
  }

  // Hiding Lockers placed along walls in walkable cells
  const lockers: LockerData[] = [];
  const targetLockers = Math.max(2, chapterId >= 9 ? 3 : 3 + Math.floor(width / 5));
  for (const c of walkableCells) {
    if (lockers.length >= targetLockers) break;
    if (usedCells.has(coordKey(c.gx, c.gz))) continue;
    if (grid[c.gz][c.gx] !== 'floor') continue;
    // Place in dead-end or wall-backed niche
    let wallCount = 0;
    let openDir: [number, number] | null = null;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (grid[c.gz + dz][c.gx + dx] === 'wall') wallCount++;
      else openDir = [dx, dz];
    }
    if (wallCount >= 2 && openDir && rand() < 0.45) {
      usedCells.add(coordKey(c.gx, c.gz));
      lockers.push({
        id: `locker-${lockers.length}`,
        gx: c.gx,
        gz: c.gz,
        facing: Math.atan2(openDir[0], openDir[1]),
        useCount: 0,
        lastUsedTime: -999,
      });
    }
  }
  // Ensure at least 2 lockers exist
  for (let i = lockers.length; i < 2; i++) {
    const lc = pickCell(0.15, 0.75);
    if (lc) {
      lockers.push({
        id: `locker-${i}`,
        gx: lc.gx,
        gz: lc.gz,
        facing: 0,
        useCount: 0,
        lastUsedTime: -999,
      });
    }
  }

  // Security Cameras (Chapter 5, 6, 9, 10)
  const cameras: SecurityCameraData[] = [];
  if (chapterId === 5 || chapterId === 6 || chapterId >= 9) {
    const camCount = isFinale ? 4 : chapterId >= 9 ? 3 : 2;
    for (let i = 0; i < camCount; i++) {
      const cc = pickCell(0.25, 0.85);
      if (cc) {
        cameras.push({
          id: `cam-${i}`,
          gx: cc.gx,
          gz: cc.gz,
          baseYaw: rand() * Math.PI * 2,
          sweepRange: Math.PI * 0.65,
          speed: 0.7 + rand() * 0.45,
          currentYaw: 0,
          disabledTimer: 0,
          alerting: false,
        });
      }
    }
  }

  // Phantom Rifts (Chapter 8, 10)
  const rifts: RiftNodeData[] = [];
  if (chapterId === 8 || chapterId === 10) {
    const riftCount = isFinale ? 4 : 3;
    for (let i = 0; i < riftCount; i++) {
      const rc = pickCell(0.2 + i * 0.18, 0.9);
      if (rc) {
        rifts.push({
          id: `rift-${i}`,
          gx: rc.gx,
          gz: rc.gz,
        });
      }
    }
  }

  // Items & Power-ups (fewer in Nightmare / Ch8-9)
  const items: ItemPickupData[] = [];
  const itemPool: ItemType[] = [
    'energy_drink',
    'noisemaker',
    'smoke',
    'jammer',
    'detector',
    'adrenaline',
    'master_key',
    'cloak',
  ];
  const itemCount =
    mode === 'nightmare'
      ? Math.max(1, 2 - Math.floor(chapterId / 5))
      : Math.max(2, 4 - Math.floor(chapterId / 4));
  for (let i = 0; i < itemCount; i++) {
    const ic = pickCell(0.15, 0.85);
    if (ic) {
      // Cloak is rare
      let chosen: ItemType;
      const roll = rand();
      if (roll < 0.08 && chapterId >= 4) chosen = 'cloak';
      else if (roll < 0.22) chosen = 'master_key';
      else chosen = itemPool[Math.floor(rand() * (itemPool.length - 2))];
      items.push({
        id: `item-${i}`,
        gx: ic.gx,
        gz: ic.gz,
        item: chosen,
        collected: false,
      });
    }
  }

  // Optional Collectible Memory Relics (1-2 per level)
  const relics: RelicPickupData[] = [];
  const relicCount = isFinale ? 3 : levelNumber % 3 === 0 ? 2 : 1;
  for (let i = 0; i < relicCount; i++) {
    const rc = pickCell(0.35, 0.92);
    if (rc) {
      relics.push({
        id: `relic-${i}`,
        gx: rc.gx,
        gz: rc.gz,
        collected: false,
        name: RELIC_NAMES[(levelNumber + i) % RELIC_NAMES.length],
      });
    }
  }

  // Verify full BFS reachability from playerSpawn to every key, breaker, codeNote, and exit
  const verifyMap = bfsDistances(grid, playerSpawn, true);
  const criticalCoords: GridCoord[] = [
    exitCoord,
    ...keys.map((k) => ({ gx: k.gx, gz: k.gz })),
    ...breakers.map((b) => ({ gx: b.gx, gz: b.gz })),
    ...codeNotes.map((n) => ({ gx: n.gx, gz: n.gz })),
  ];
  for (const target of criticalCoords) {
    if (!verifyMap.has(coordKey(target.gx, target.gz))) {
      carveCorridor(grid, playerSpawn, target);
    }
  }

  // Wardens Selection based on Chapter & Level
  const wardenTypes: WardenType[] = [];
  if (isFinale) {
    wardenTypes.push('executioner', 'stalker', 'phantom');
  } else if (chapterId === 1) {
    wardenTypes.push('stalker');
    if (levelNumber >= 8) wardenTypes.push('stalker');
  } else if (chapterId === 2) {
    wardenTypes.push('stalker');
    if (levelNumber >= 15) wardenTypes.push('stalker');
  } else if (chapterId === 3) {
    wardenTypes.push('listener');
    if (levelNumber >= 24) wardenTypes.push('stalker');
  } else if (chapterId === 4) {
    wardenTypes.push('stalker', 'listener');
  } else if (chapterId === 5) {
    wardenTypes.push('watcher', 'brute');
    if (levelNumber >= 47) wardenTypes.push('stalker');
  } else if (chapterId === 6) {
    wardenTypes.push('brute', 'watcher');
    if (levelNumber >= 56) wardenTypes.push('listener');
  } else if (chapterId === 7) {
    wardenTypes.push('stalker', 'brute', 'watcher');
  } else if (chapterId === 8) {
    wardenTypes.push('phantom', 'stalker');
    if (levelNumber >= 76) wardenTypes.push('listener');
  } else if (chapterId === 9) {
    wardenTypes.push('stalker', 'brute', 'watcher', 'phantom');
  } else {
    wardenTypes.push('executioner', 'stalker');
    if (levelNumber >= 95) wardenTypes.push('phantom');
  }

  if (mode === 'nightmare' && wardenTypes.length < 4) {
    wardenTypes.push(chapterId >= 5 ? 'brute' : 'stalker');
  }

  // Spawn Wardens safely away from Player Spawn (min distance >= 6 tiles)
  const farWalkable = walkableCells.filter((c) => c.d >= Math.min(7, Math.floor(width * 0.45)));
  const wardenSpawns = wardenTypes.map((wType, idx) => {
    const pool = farWalkable.length > 0 ? farWalkable : walkableCells;
    const chosen = pool[Math.floor((pool.length * ((idx + 1) / (wardenTypes.length + 1))) % pool.length)] || {
      gx: exitCoord.gx,
      gz: exitCoord.gz,
    };
    const patrolPoints: GridCoord[] = [{ gx: chosen.gx, gz: chosen.gz }];
    for (let p = 0; p < 3; p++) {
      const pt = walkableCells[Math.floor(rand() * walkableCells.length)];
      if (pt) patrolPoints.push({ gx: pt.gx, gz: pt.gz });
    }
    return {
      id: `warden-${idx}`,
      type: wType,
      spawn: { gx: chosen.gx, gz: chosen.gz },
      patrolPoints,
    };
  });

  const levelTitle =
    mode === 'endless'
      ? `Endless Sector ${levelNumber}`
      : LEVEL_TITLES[levelNumber - 1] || `Sector ${levelNumber}`;

  const subtitleParts: string[] = [];
  if (keys.length > 0) subtitleParts.push(`${keys.length} Key${keys.length > 1 ? 's' : ''}`);
  if (requiresPower) subtitleParts.push('Restore Power');
  if (keypadCode) subtitleParts.push('Keypad Code');
  subtitleParts.push(`${wardenSpawns.length} Warden${wardenSpawns.length > 1 ? 's' : ''}`);

  const parTimeSeconds = Math.round(45 + width * height * 0.32 + keys.length * 14 + (requiresPower ? 18 : 0));

  return {
    levelNumber,
    chapterId,
    title: levelTitle,
    subtitle: subtitleParts.join(' · '),
    width,
    height,
    cellSize: 4.0,
    wallHeight: 3.6,
    grid,
    playerSpawn,
    exitCoord,
    fakeExits,
    doors,
    lockers,
    keys,
    items,
    relics,
    breakers,
    requiresPower,
    keypadCode,
    codeNotes,
    exitKeypadUnlocked: keypadCode === null,
    cameras,
    movingWalls,
    rifts,
    wardenSpawns,
    parTimeSeconds,
    hasRoof: chapter.hasRoof,
    isFinale,
  };
}
