import React, { useState } from 'react';
import { CHAPTERS } from '../game/chapters';
import { GameMode, SaveData } from '../game/types';
import { Check, Lock, Play, Star, X } from 'lucide-react';

interface LevelSelectModalProps {
  mode: GameMode;
  saveData: SaveData;
  onSelectLevel: (mode: GameMode, levelNumber: number) => void;
  onClose: () => void;
}

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  mode,
  saveData,
  onSelectLevel,
  onClose,
}) => {
  const maxUnlocked =
    saveData.settings.unlockAllLevels
      ? 100
      : mode === 'nightmare'
        ? saveData.nightmareHighestLevel
        : saveData.highestUnlockedStoryLevel;

  const initialChapter = Math.max(1, Math.min(10, Math.ceil(maxUnlocked / 10)));
  const [activeChapterId, setActiveChapterId] = useState(initialChapter);
  const [selectedMode, setSelectedMode] = useState<GameMode>(
    mode === 'endless' ? 'story' : mode
  );

  const chapter = CHAPTERS.find((c) => c.id === activeChapterId) || CHAPTERS[0];
  const startLvl = chapter.levelRange[0];
  const levels = Array.from({ length: 10 }, (_, i) => startLvl + i);

  const effectiveMax =
    saveData.settings.unlockAllLevels
      ? 100
      : selectedMode === 'nightmare'
        ? saveData.nightmareHighestLevel
        : saveData.highestUnlockedStoryLevel;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#0d0d12] border border-white/15 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Level Select (1–100)</h2>
            <p className="text-xs text-zinc-400">
              10 Chapters · Select a chapter milestone and level
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-zinc-900 p-1 rounded-lg border border-white/10">
              {(['story', 'timetrial', 'nightmare'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setSelectedMode(m)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedMode === m
                      ? 'bg-red-700 text-white'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {m === 'story' ? 'Story' : m === 'timetrial' ? 'Time Trial' : 'Nightmare'}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              aria-label="Close level select"
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto horror-scroll grid grid-cols-1 md:grid-cols-12">
          {/* Chapter List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 p-3 space-y-1">
            {CHAPTERS.map((ch) => {
              const isActive = ch.id === activeChapterId;
              const unlockedInCh = effectiveMax >= ch.levelRange[0];
              return (
                <button
                  key={ch.id}
                  onClick={() => setActiveChapterId(ch.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    isActive
                      ? 'bg-zinc-800 text-white border border-white/15'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono-tabular text-zinc-500">
                      Chapter {ch.id} · {ch.levelRange[0]}–{ch.levelRange[1]}
                    </div>
                    <div className="text-sm font-medium truncate">{ch.name}</div>
                  </div>
                  {!unlockedInCh && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Levels Grid */}
          <div className="md:col-span-8 p-6 space-y-5">
            <div className="border-b border-white/10 pb-4">
              <div className="text-xs font-mono-tabular text-zinc-400">
                Chapter {chapter.id} · Levels {chapter.levelRange[0]}–{chapter.levelRange[1]}
              </div>
              <h3 className="font-display text-2xl font-bold text-white mt-0.5">{chapter.name}</h3>
              <p className="text-sm text-zinc-400 mt-1">{chapter.summary}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {levels.map((lvl) => {
                const unlocked = lvl <= effectiveMax;
                const rec = saveData.storyRecords[lvl];
                const ttBest = saveData.timeTrialBestTimes[lvl];
                return (
                  <button
                    key={lvl}
                    disabled={!unlocked}
                    onClick={() => onSelectLevel(selectedMode, lvl)}
                    className={`p-3.5 rounded-lg border text-left transition-colors flex flex-col justify-between min-h-[92px] ${
                      unlocked
                        ? 'bg-zinc-900/90 hover:bg-zinc-800 border-white/15 hover:border-red-500/60 cursor-pointer'
                        : 'bg-zinc-950/60 border-white/5 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-mono-tabular text-base font-bold text-white">
                        {lvl}
                      </span>
                      {!unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-zinc-600" />
                      ) : rec?.completed ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-red-400" />
                      )}
                    </div>

                    <div className="mt-2">
                      {selectedMode === 'timetrial' && ttBest != null ? (
                        <div className="text-[11px] font-mono-tabular text-cyan-300">
                          {ttBest.toFixed(1)}s
                        </div>
                      ) : rec?.completed ? (
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                s <= rec.bestStars
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-zinc-700'
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-zinc-500">
                          {lvl === 100 ? 'Finale' : unlocked ? 'Play' : 'Locked'}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
