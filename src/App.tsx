import { useCallback, useEffect, useRef, useState } from 'react';
import { CaptureScreen, PauseModal, VictoryScreen } from './components/EndScreens';
import { GameHud } from './components/GameHud';
import { KeypadModal } from './components/KeypadModal';
import { LevelSelectModal } from './components/LevelSelectModal';
import { MainMenu } from './components/MainMenu';
import { SettingsModal } from './components/SettingsModal';
import { TacticalMapModal } from './components/TacticalMapModal';
import { audioEngine } from './game/audio';
import { Engine2D, TouchInputState } from './game/Engine2D';
import { generateLevel } from './game/levelGenerator';
import {
  createInitialSaveData,
  loadSaveData,
  recordLevelVictory,
  writeSaveData,
} from './game/storage';
import {
  GameMode,
  GameSettings,
  HudSnapshot,
  LevelConfig,
  SaveData,
  WardenType,
} from './game/types';

type ScreenState = 'menu' | 'playing';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [mode, setMode] = useState<GameMode>('story');
  const [currentLevelNum, setCurrentLevelNum] = useState(1);
  const [runNonce, setRunNonce] = useState(0);

  const [levelSelectMode, setLevelSelectMode] = useState<GameMode | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [activeLevel, setActiveLevel] = useState<LevelConfig | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [keypadCodeExpected, setKeypadCodeExpected] = useState<string | null>(null);

  const [captureResult, setCaptureResult] = useState<{
    caughtBy: WardenType;
    elapsedSeconds: number;
  } | null>(null);

  const [victoryResult, setVictoryResult] = useState<{
    elapsedSeconds: number;
    undetected: boolean;
    relicsFound: number;
    relicsTotal: number;
  } | null>(null);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Engine2D | null>(null);
  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  useEffect(() => {
    audioEngine.updateSettings(saveData.settings);
  }, [saveData.settings]);

  const startGame = useCallback((nextMode: GameMode, levelNumber: number) => {
    audioEngine.init();
    setMode(nextMode);
    setCurrentLevelNum(levelNumber);
    setLevelSelectMode(null);
    setPaused(false);
    setMapOpen(false);
    setKeypadCodeExpected(null);
    setCaptureResult(null);
    setVictoryResult(null);
    setRunNonce((n) => n + 1);
    setScreen('playing');
  }, []);

  // Initialize 2D Top-Down Horror Engine when playing a level
  useEffect(() => {
    if (screen !== 'playing' || !canvasContainerRef.current) return;

    const endlessOffset = mode === 'endless' ? runNonce * 31 : 0;
    const levelCfg = generateLevel(currentLevelNum, mode, endlessOffset);
    setActiveLevel(levelCfg);

    const engine = new Engine2D(
      canvasContainerRef.current,
      levelCfg,
      mode,
      saveRef.current.settings,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onCapture: (caughtBy, elapsedSeconds) => {
          setCaptureResult({ caughtBy, elapsedSeconds });
        },
        onVictory: (stats) => {
          setVictoryResult(stats);
          setSaveData((prev) =>
            recordLevelVictory(prev, {
              mode,
              levelNumber: levelCfg.levelNumber,
              elapsedSeconds: stats.elapsedSeconds,
              parTimeSeconds: levelCfg.parTimeSeconds,
              undetected: stats.undetected,
              relicsFound: stats.relicsFound,
            })
          );
        },
        onRequestKeypad: (expected) => {
          setKeypadCodeExpected(expected);
        },
        onToggleMap: () => {
          setMapOpen((prev) => {
            const next = !prev;
            engineRef.current?.setPaused(next);
            return next;
          });
        },
        onTogglePause: () => {
          setMapOpen((isMap) => {
            if (isMap) {
              engineRef.current?.setPaused(false);
              return false;
            }
            setKeypadCodeExpected((kp) => {
              if (kp) {
                engineRef.current?.setPaused(false);
                return null;
              }
              setPaused((p) => {
                const next = !p;
                engineRef.current?.setPaused(next);
                return next;
              });
              return null;
            });
            return false;
          });
        },
      }
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [screen, mode, currentLevelNum, runNonce]);

  const handleSettingsChange = (nextSettings: GameSettings) => {
    const nextSave: SaveData = { ...saveData, settings: nextSettings };
    setSaveData(nextSave);
    writeSaveData(nextSave);
    audioEngine.updateSettings(nextSettings);
    engineRef.current?.updateSettings(nextSettings);
  };

  const handleResetSave = () => {
    const fresh = createInitialSaveData();
    setSaveData(fresh);
    writeSaveData(fresh);
  };

  const handleTouchInput = (patch: Partial<TouchInputState>) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (patch.moveX !== undefined) eng.touchInput.moveX = patch.moveX;
    if (patch.moveY !== undefined) eng.touchInput.moveY = patch.moveY;
    if (patch.lookDeltaX !== undefined) eng.touchInput.lookDeltaX += patch.lookDeltaX;
    if (patch.lookDeltaY !== undefined) eng.touchInput.lookDeltaY += patch.lookDeltaY;
  };

  const quitToMenu = () => {
    audioEngine.updateAdaptive(0.016, 0, false, false);
    setScreen('menu');
    setPaused(false);
    setMapOpen(false);
    setCaptureResult(null);
    setVictoryResult(null);
  };

  return (
    <div className="relative w-full h-full bg-[#070709] overflow-hidden">
      {/* Dedicated WebGL Mount Container (isolated from React HUD re-renders) */}
      <div
        ref={canvasContainerRef}
        className={`fixed inset-0 z-0 ${screen === 'playing' ? 'block' : 'hidden'}`}
      />

      {/* Main Menu */}
      {screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          onStartGame={startGame}
          onOpenLevelSelect={(m) => setLevelSelectMode(m)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && hud && !captureResult && !victoryResult && (
        <GameHud
          hud={hud}
          settings={saveData.settings}
          onUseSlot={(i) => engineRef.current?.useSlot(i)}
          onInteract={() => engineRef.current?.interact()}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onOpenMap={() => {
            setMapOpen(true);
            engineRef.current?.setPaused(true);
          }}
          onPause={() => {
            setPaused(true);
            engineRef.current?.setPaused(true);
          }}
          onTouchInput={handleTouchInput}
          onSprintHold={(active) => engineRef.current?.setVirtualSprint(active)}
        />
      )}

      {/* Tactical Map Overlay */}
      {screen === 'playing' && mapOpen && activeLevel && engineRef.current && hud && (
        <TacticalMapModal
          level={activeLevel}
          exploredCells={engineRef.current.exploredCells}
          playerCoord={engineRef.current.getPlayerGridCoord()}
          detectorActive={hud.activeBuffs.detector > 0}
          wardenPositions={engineRef.current.getWardenGridPositions()}
          onClose={() => {
            setMapOpen(false);
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {/* Keypad Override Puzzle */}
      {screen === 'playing' && keypadCodeExpected && hud && (
        <KeypadModal
          expectedCode={keypadCodeExpected}
          discoveredCode={hud.discoveredCode}
          onUnlock={() => {
            setKeypadCodeExpected(null);
            engineRef.current?.unlockKeypad();
          }}
          onCancel={() => {
            setKeypadCodeExpected(null);
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {/* Pause Modal */}
      {screen === 'playing' && paused && !settingsOpen && activeLevel && (
        <PauseModal
          levelNumber={activeLevel.levelNumber}
          levelTitle={activeLevel.title}
          onResume={() => {
            setPaused(false);
            engineRef.current?.setPaused(false);
          }}
          onRestart={() => startGame(mode, currentLevelNum)}
          onOpenSettings={() => setSettingsOpen(true)}
          onQuitToMenu={quitToMenu}
        />
      )}

      {/* Capture / Death Screen */}
      {screen === 'playing' && captureResult && activeLevel && (
        <CaptureScreen
          caughtBy={captureResult.caughtBy}
          levelNumber={activeLevel.levelNumber}
          elapsedSeconds={captureResult.elapsedSeconds}
          mode={mode}
          onRetry={() => startGame(mode, currentLevelNum)}
          onMainMenu={quitToMenu}
        />
      )}

      {/* Victory Screen */}
      {screen === 'playing' && victoryResult && activeLevel && (
        <VictoryScreen
          mode={mode}
          levelNumber={activeLevel.levelNumber}
          levelTitle={activeLevel.title}
          elapsedSeconds={victoryResult.elapsedSeconds}
          parTimeSeconds={activeLevel.parTimeSeconds}
          undetected={victoryResult.undetected}
          relicsFound={victoryResult.relicsFound}
          relicsTotal={victoryResult.relicsTotal}
          onNextLevel={() => startGame(mode, currentLevelNum + 1)}
          onReplay={() => startGame(mode, currentLevelNum)}
          onMainMenu={quitToMenu}
        />
      )}

      {/* Level Select (1-100 across 10 Chapters) */}
      {levelSelectMode && (
        <LevelSelectModal
          mode={levelSelectMode}
          saveData={saveData}
          onSelectLevel={startGame}
          onClose={() => setLevelSelectMode(null)}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={saveData.settings}
          onChange={handleSettingsChange}
          onResetSave={handleResetSave}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
