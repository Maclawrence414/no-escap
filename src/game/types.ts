export type GameMode = 'story' | 'endless' | 'timetrial' | 'nightmare';

export type WardenType =
  | 'stalker'
  | 'listener'
  | 'brute'
  | 'watcher'
  | 'phantom'
  | 'executioner';

export type WardenAIState =
  | 'patrol'
  | 'investigate'
  | 'suspicious'
  | 'chase'
  | 'search'
  | 'return';

export type KeyColor = 'brass' | 'crimson' | 'cobalt' | 'keycard';

export type ItemType =
  | 'adrenaline'
  | 'noisemaker'
  | 'smoke'
  | 'jammer'
  | 'detector'
  | 'energy_drink'
  | 'master_key'
  | 'cloak';

export type CellType =
  | 'wall'
  | 'floor'
  | 'vent'
  | 'chemical'
  | 'moving_wall'
  | 'exit'
  | 'fake_exit';

export interface GridCoord {
  gx: number;
  gz: number;
}

export interface DoorData {
  id: string;
  gx: number;
  gz: number;
  orientation: 'ns' | 'ew'; // ns = separates north/south cells, ew = separates east/west cells
  isOpen: boolean;
  lockedColor: KeyColor | null; // null = unlocked (can still be opened/closed or jammed)
  isOptionalSecret?: boolean; // can be opened with master_key
  isKeypadLocked?: boolean;
  jammedTimer: number; // >0 means player jammed it
  broken: boolean; // Brute can smash standard doors
  openProgress: number; // 0..1 smooth animation
}

export interface LockerData {
  id: string;
  gx: number;
  gz: number;
  facing: number; // radians
  useCount: number;
  lastUsedTime: number;
}

export interface KeyPickupData {
  id: string;
  gx: number;
  gz: number;
  color: KeyColor;
  collected: boolean;
  label: string;
}

export interface ItemPickupData {
  id: string;
  gx: number;
  gz: number;
  item: ItemType;
  collected: boolean;
}

export interface RelicPickupData {
  id: string;
  gx: number;
  gz: number;
  collected: boolean;
  name: string;
}

export interface BreakerData {
  id: string;
  gx: number;
  gz: number;
  activated: boolean;
}

export interface CodeNoteData {
  id: string;
  gx: number;
  gz: number;
  code: string;
  discovered: boolean;
}

export interface SecurityCameraData {
  id: string;
  gx: number;
  gz: number;
  baseYaw: number;
  sweepRange: number;
  speed: number;
  currentYaw: number;
  disabledTimer: number;
  alerting: boolean;
}

export interface MovingWallData {
  id: string;
  gx: number;
  gz: number;
  period: number;
  phase: number;
  closed: boolean; // true = blocks cell
  liftProgress: number; // 0 = down (blocking), 1 = raised (passable)
}

export interface RiftNodeData {
  id: string;
  gx: number;
  gz: number;
}

export interface LevelConfig {
  levelNumber: number; // 1..100 (or endless floor 1+)
  chapterId: number; // 1..10
  title: string;
  subtitle: string;
  width: number;
  height: number;
  cellSize: number;
  wallHeight: number;
  grid: CellType[][];
  playerSpawn: GridCoord;
  exitCoord: GridCoord;
  fakeExits: GridCoord[];
  doors: DoorData[];
  lockers: LockerData[];
  keys: KeyPickupData[];
  items: ItemPickupData[];
  relics: RelicPickupData[];
  breakers: BreakerData[];
  requiresPower: boolean;
  keypadCode: string | null;
  codeNotes: CodeNoteData[];
  exitKeypadUnlocked: boolean;
  cameras: SecurityCameraData[];
  movingWalls: MovingWallData[];
  rifts: RiftNodeData[];
  wardenSpawns: Array<{
    id: string;
    type: WardenType;
    spawn: GridCoord;
    patrolPoints: GridCoord[];
  }>;
  parTimeSeconds: number;
  hasRoof: boolean;
  isFinale?: boolean;
}

export interface ChapterTheme {
  id: number;
  name: string;
  levelRange: [number, number];
  summary: string;
  wallColor: number;
  wallAccent: number;
  floorColor: number;
  ceilingColor: number;
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  ambientIntensity: number;
  hemiSky: number;
  hemiGround: number;
  accentHex: string;
  wallStyle: 'concrete' | 'rust' | 'tunnel' | 'hospital' | 'prison' | 'lab' | 'city' | 'nightmare' | 'obsidian' | 'sanctum';
  hasRoof: boolean;
}

export interface InventorySlot {
  type: ItemType;
  count: number;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  mouseSensitivity: number;
  fov: number;
  touchControlsMode: 'auto' | 'always' | 'off';
  unlockAllLevels: boolean;
  invertedY: boolean;
}

export interface LevelRecord {
  completed: boolean;
  bestTime: number | null;
  bestStars: number; // 1..3
  undetected: boolean;
  relicsFound: number;
}

export interface SaveData {
  highestUnlockedStoryLevel: number; // 1..100
  storyRecords: Record<number, LevelRecord>;
  timeTrialBestTimes: Record<number, number>;
  endlessBestFloor: number;
  nightmareHighestLevel: number;
  totalRelics: number;
  settings: GameSettings;
}

export interface HudSnapshot {
  levelNumber: number;
  chapterName: string;
  levelTitle: string;
  mode: GameMode;
  health: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  crouching: boolean;
  sprinting: boolean;
  hiding: boolean;
  noiseLevel: number; // 0..1
  dangerLevel: number; // 0..1
  alertState: WardenAIState | 'clear';
  keysCollected: KeyColor[];
  keysRequired: KeyColor[];
  breakersActivated: number;
  breakersTotal: number;
  keypadRequired: boolean;
  keypadUnlocked: boolean;
  discoveredCode: string | null;
  exitUnlocked: boolean;
  relicsCollected: number;
  relicsTotal: number;
  elapsedSeconds: number;
  parTimeSeconds: number;
  inventory: InventorySlot[];
  selectedSlot: number;
  activeBuffs: {
    speedBoost: number;
    cloak: number;
    detector: number;
  };
  nearestWardenRadar: Array<{
    angleRad: number; // relative to player forward
    distance: number;
    type: WardenType;
    state: WardenAIState;
  }>;
  interactionPrompt: string | null;
  statusBanner: string | null;
  timesDetected: number;
  pointerLocked: boolean;
}
