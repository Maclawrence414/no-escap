import React, { useState } from 'react';
import { CHAPTERS, ITEM_INFO, WARDEN_INFO } from '../game/chapters';
import { GameMode, SaveData } from '../game/types';
import { BookOpen, Flame, Play, Settings, Skull, Timer, Layers } from 'lucide-react';

interface MainMenuProps {
  saveData: SaveData;
  onStartGame: (mode: GameMode, levelNumber: number) => void;
  onOpenLevelSelect: (mode: GameMode) => void;
  onOpenSettings: () => void;
}

const BACKDROP_URL = '/src/assets/images/no_escape_menu_backdrop_1795884744328.jpg';

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onStartGame,
  onOpenLevelSelect,
  onOpenSettings,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const completedCount = Object.values(saveData.storyRecords).filter((r) => r.completed).length;

  return (
    <div className="relative w-full h-full overflow-y-auto horror-scroll bg-[#070709] text-zinc-100 flex flex-col justify-between">
      {/* Atmospheric Backdrop with Measured Scrim */}
      <div className="fixed inset-0 pointer-events-none">
        {!imgFailed ? (
          <img
            src={BACKDROP_URL}
            alt="Dark concrete labyrinth corridor"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#14090b] via-[#070709] to-[#0c1015]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#070709] via-[#070709]/80 to-[#070709]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070709] via-transparent to-[#070709]/70" />
      </div>

      {/* Top Navigation Row (3-zone contract) */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-6 md:px-12 py-6 border-b border-white/10">
        <span className="font-display text-lg font-bold tracking-[0.2em] text-zinc-100 whitespace-nowrap shrink-0">
          NO ESCAPE
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-400">
          <button
            onClick={() => onOpenLevelSelect('story')}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            100 Levels
          </button>
          <button
            onClick={() => onOpenLevelSelect('timetrial')}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Time Trial
          </button>
          <button
            onClick={() => setShowGuide((v) => !v)}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Field Guide
          </button>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-zinc-900/90 border border-white/15 rounded-lg text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Settings
          </button>
        </div>
      </header>

      {/* Main Focal Content */}
      <main className="relative z-10 flex-1 flex items-center px-6 md:px-12 py-8 max-w-6xl w-full mx-auto">
        {!showGuide ? (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            {/* Left Hero Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="text-xs text-zinc-400 font-mono-tabular tracking-wider flex flex-wrap items-center gap-2">
                <span>10 Chapters</span>
                <span aria-hidden="true">·</span>
                <span>100 Levels</span>
                <span aria-hidden="true">·</span>
                <span>6 Adaptive Wardens</span>
              </div>

              <h1 className="font-display text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-[0.14em] text-white leading-none">
                NO ESCAPE
              </h1>

              <p className="text-zinc-300 text-base md:text-lg max-w-xl leading-relaxed">
                Find the keys. Evade the Wardens. Restore failed breakers and crack security overrides to unlock the exit across 100 escalating 2D top-down labyrinths.
              </p>

              {/* Progress summary as unboxed typographic strip */}
              <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-zinc-400 font-mono-tabular">
                <div>
                  <span className="text-zinc-500">Story Progress: </span>
                  <span className="text-zinc-100 font-semibold">{completedCount} / 100</span>
                </div>
                <span aria-hidden="true" className="text-zinc-700">/</span>
                <div>
                  <span className="text-zinc-500">Endless Best: </span>
                  <span className="text-zinc-100 font-semibold">Floor {saveData.endlessBestFloor}</span>
                </div>
                <span aria-hidden="true" className="text-zinc-700">/</span>
                <div>
                  <span className="text-zinc-500">Relics: </span>
                  <span className="text-zinc-100 font-semibold">{saveData.totalRelics}</span>
                </div>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => onStartGame('story', saveData.highestUnlockedStoryLevel)}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-red-700 hover:bg-red-600 text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-red-950/50"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {saveData.highestUnlockedStoryLevel > 1
                    ? `Continue Level ${saveData.highestUnlockedStoryLevel}`
                    : 'Play Story Mode'}
                </button>

                <button
                  onClick={() => onOpenLevelSelect('story')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 bg-zinc-900/90 hover:bg-zinc-800 border border-white/15 text-zinc-100 font-medium text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  Select Level (1–100)
                </button>

                <button
                  onClick={() => setShowGuide(true)}
                  className="inline-flex items-center gap-2 px-5 py-3.5 bg-zinc-900/70 hover:bg-zinc-800 border border-white/10 text-zinc-300 font-medium text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Survival Guide
                </button>
              </div>
            </div>

            {/* Right Column: Game Modes */}
            <div className="lg:col-span-5 bg-[#0c0c10]/90 border border-white/10 rounded-xl p-6 space-y-3">
              <div className="text-xs font-medium text-zinc-400 pb-1 border-b border-white/10">
                Select Game Mode
              </div>

              <button
                onClick={() => onStartGame('story', saveData.highestUnlockedStoryLevel)}
                className="w-full text-left p-3.5 rounded-lg bg-zinc-900/75 hover:bg-zinc-800/90 border border-white/10 transition-colors flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                    <Play className="w-4 h-4 text-red-500" />
                    Story Mode
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    100 handcrafted chapters from Concrete Sector to Level 100
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-zinc-300 whitespace-nowrap">
                  Lvl {saveData.highestUnlockedStoryLevel}
                </span>
              </button>

              <button
                onClick={() => onStartGame('endless', 1)}
                className="w-full text-left p-3.5 rounded-lg bg-zinc-900/75 hover:bg-zinc-800/90 border border-white/10 transition-colors flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500" />
                    Endless Mode
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    Escalating procedural labyrinths until captured
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-zinc-300 whitespace-nowrap">
                  Best {saveData.endlessBestFloor}
                </span>
              </button>

              <button
                onClick={() => onOpenLevelSelect('timetrial')}
                className="w-full text-left p-3.5 rounded-lg bg-zinc-900/75 hover:bg-zinc-800/90 border border-white/10 transition-colors flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                    <Timer className="w-4 h-4 text-cyan-400" />
                    Time Trial
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    Beat par target times across unlocked levels
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-zinc-300 whitespace-nowrap">
                  Speedrun
                </span>
              </button>

              <button
                onClick={() => onStartGame('nightmare', saveData.nightmareHighestLevel)}
                className="w-full text-left p-3.5 rounded-lg bg-zinc-900/75 hover:bg-red-950/40 border border-red-900/35 transition-colors flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-red-300 flex items-center gap-2">
                    <Skull className="w-4 h-4 text-red-500" />
                    Nightmare Mode
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    Instant lethal capture, deeper fog, scarce items
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-red-300 whitespace-nowrap">
                  Lvl {saveData.nightmareHighestLevel}
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* Survival Guide Overlay Panel */
          <div className="w-full bg-[#0c0c10]/95 border border-white/10 rounded-xl p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Survival Field Guide</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Controls, Warden threat profiles, and tactical survival equipment
                </p>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Menu
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
              <div className="space-y-2">
                <h3 className="font-semibold text-zinc-100">Controls</h3>
                <div className="space-y-1.5 text-xs text-zinc-300">
                  <p><span className="font-mono-tabular text-zinc-100">W A S D</span> · Move in 2D</p>
                  <p><span className="font-mono-tabular text-zinc-100">Mouse</span> · Aim Flashlight</p>
                  <p><span className="font-mono-tabular text-zinc-100">Shift</span> · Sprint (consumes stamina, loud)</p>
                  <p><span className="font-mono-tabular text-zinc-100">C / Ctrl</span> · Crouch (quiet, fits in vents)</p>
                  <p><span className="font-mono-tabular text-zinc-100">E</span> · Open doors, hide in lockers, flip breakers</p>
                  <p><span className="font-mono-tabular text-zinc-100">F</span> · Toggle Flashlight (affects stealth)</p>
                  <p><span className="font-mono-tabular text-zinc-100">M / Tab</span> · Tactical Maze Map</p>
                  <p><span className="font-mono-tabular text-zinc-100">1 – 8</span> · Use Inventory Item</p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-zinc-100">The 6 Wardens</h3>
                <div className="space-y-2 text-xs">
                  {Object.entries(WARDEN_INFO).map(([k, w]) => (
                    <div key={k} className="border-b border-white/5 pb-1.5">
                      <div className="font-medium text-zinc-200 flex justify-between">
                        <span>{w.name}</span>
                        <span className="text-red-400">{w.threat}</span>
                      </div>
                      <p className="text-zinc-400">{w.trait}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-zinc-100">Equipment & Chapters</h3>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(ITEM_INFO).map(([k, item]) => (
                    <div key={k} className="text-zinc-400">
                      <span className="text-zinc-200 font-medium">{item.name}:</span> {item.description}
                    </div>
                  ))}
                </div>
                <div className="pt-2 text-xs text-zinc-400">
                  10 Chapters: {CHAPTERS.map((c) => c.name).join(' · ')}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 px-6 md:px-12 py-4 border-t border-white/10 flex items-center justify-between text-xs text-zinc-500">
        <span>Find the keys · Avoid the Wardens · Find the exit · Survive</span>
        <span className="font-mono-tabular">100 Levels</span>
      </footer>
    </div>
  );
};
