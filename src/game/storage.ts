import { GameSettings, LevelRecord, SaveData } from './types';

const STORAGE_KEY = 'no_escape_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  mouseSensitivity: 1.0,
  fov: 75,
  touchControlsMode: 'auto',
  unlockAllLevels: false,
  invertedY: false,
};

export function createInitialSaveData(): SaveData {
  return {
    highestUnlockedStoryLevel: 1,
    storyRecords: {},
    timeTrialBestTimes: {},
    endlessBestFloor: 0,
    nightmareHighestLevel: 1,
    totalRelics: 0,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highestUnlockedStoryLevel: Math.max(1, Math.min(100, parsed.highestUnlockedStoryLevel ?? 1)),
      storyRecords: parsed.storyRecords ?? {},
      timeTrialBestTimes: parsed.timeTrialBestTimes ?? {},
      endlessBestFloor: parsed.endlessBestFloor ?? 0,
      nightmareHighestLevel: Math.max(1, Math.min(100, parsed.nightmareHighestLevel ?? 1)),
      totalRelics: parsed.totalRelics ?? 0,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createInitialSaveData();
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

export function recordLevelVictory(
  save: SaveData,
  opts: {
    mode: 'story' | 'endless' | 'timetrial' | 'nightmare';
    levelNumber: number;
    elapsedSeconds: number;
    parTimeSeconds: number;
    undetected: boolean;
    relicsFound: number;
  }
): SaveData {
  const next: SaveData = {
    ...save,
    storyRecords: { ...save.storyRecords },
    timeTrialBestTimes: { ...save.timeTrialBestTimes },
    settings: { ...save.settings },
  };

  if (opts.mode === 'story') {
    const prev: LevelRecord | undefined = next.storyRecords[opts.levelNumber];
    let stars = 1;
    if (opts.elapsedSeconds <= opts.parTimeSeconds) stars++;
    if (opts.undetected || opts.relicsFound > 0) stars++;

    const prevRelics = prev?.relicsFound ?? 0;
    if (opts.relicsFound > prevRelics) {
      next.totalRelics += opts.relicsFound - prevRelics;
    }

    next.storyRecords[opts.levelNumber] = {
      completed: true,
      bestTime:
        prev?.bestTime != null ? Math.min(prev.bestTime, opts.elapsedSeconds) : opts.elapsedSeconds,
      bestStars: Math.max(prev?.bestStars ?? 0, stars),
      undetected: Boolean(prev?.undetected || opts.undetected),
      relicsFound: Math.max(prevRelics, opts.relicsFound),
    };

    if (opts.levelNumber >= next.highestUnlockedStoryLevel && opts.levelNumber < 100) {
      next.highestUnlockedStoryLevel = opts.levelNumber + 1;
    }
  } else if (opts.mode === 'timetrial') {
    const prevTime = next.timeTrialBestTimes[opts.levelNumber];
    if (prevTime == null || opts.elapsedSeconds < prevTime) {
      next.timeTrialBestTimes[opts.levelNumber] = opts.elapsedSeconds;
    }
  } else if (opts.mode === 'endless') {
    if (opts.levelNumber > next.endlessBestFloor) {
      next.endlessBestFloor = opts.levelNumber;
    }
  } else if (opts.mode === 'nightmare') {
    if (opts.levelNumber >= next.nightmareHighestLevel && opts.levelNumber < 100) {
      next.nightmareHighestLevel = opts.levelNumber + 1;
    }
  }

  writeSaveData(next);
  return next;
}
