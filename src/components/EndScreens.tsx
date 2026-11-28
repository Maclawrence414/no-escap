import React from 'react';
import { WARDEN_INFO } from '../game/chapters';
import { GameMode, WardenType } from '../game/types';
import { ArrowRight, Home, RotateCcw, Settings, Star, Trophy } from 'lucide-react';

interface PauseModalProps {
  levelNumber: number;
  levelTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onQuitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelNumber,
  levelTitle,
  onResume,
  onRestart,
  onOpenSettings,
  onQuitToMenu,
}) => (
  <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
    <div className="w-full max-w-sm bg-[#0d0d12] border border-white/15 rounded-xl p-6 space-y-5 text-center">
      <div>
        <div className="text-xs font-mono-tabular text-zinc-400">Level {levelNumber}</div>
        <h2 className="font-display text-2xl font-bold text-white mt-0.5">{levelTitle}</h2>
        <p className="text-xs text-zinc-500 mt-1">Game Paused</p>
      </div>

      <div className="space-y-2.5">
        <button
          onClick={onResume}
          className="w-full py-3 bg-red-700 hover:bg-red-600 text-white font-semibold text-sm rounded-lg cursor-pointer"
        >
          Resume
        </button>
        <button
          onClick={onRestart}
          className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Restart Level
        </button>
        <button
          onClick={onOpenSettings}
          className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <Settings className="w-4 h-4" /> Settings
        </button>
        <button
          onClick={onQuitToMenu}
          className="w-full py-2.5 bg-zinc-950 hover:bg-zinc-900 border border-white/10 text-zinc-400 text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" /> Main Menu
        </button>
      </div>
    </div>
  </div>
);

interface CaptureScreenProps {
  caughtBy: WardenType;
  levelNumber: number;
  elapsedSeconds: number;
  mode: GameMode;
  onRetry: () => void;
  onMainMenu: () => void;
}

export const CaptureScreen: React.FC<CaptureScreenProps> = ({
  caughtBy,
  levelNumber,
  elapsedSeconds,
  mode,
  onRetry,
  onMainMenu,
}) => {
  const warden = WARDEN_INFO[caughtBy];
  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-red-950/90 via-[#090406] to-black flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0d0709] border border-red-800/50 rounded-xl p-8 text-center space-y-6">
        <div className="space-y-2">
          <div className="text-xs font-mono-tabular text-red-400 uppercase tracking-[0.2em]">
            Captured · {mode === 'endless' ? `Floor ${levelNumber}` : `Level ${levelNumber}`}
          </div>
          <h2 className="font-display text-4xl font-extrabold text-white tracking-wider">
            NO ESCAPE
          </h2>
          <p className="text-sm text-zinc-300">
            Terminated by <span className="text-red-400 font-semibold">{warden.name}</span> after{' '}
            <span className="font-mono-tabular text-white">{elapsedSeconds.toFixed(1)}s</span>
          </p>
          <p className="text-xs text-zinc-500">{warden.trait}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onRetry}
            className="flex-1 py-3 bg-red-700 hover:bg-red-600 text-white font-semibold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Try Again
          </button>
          <button
            onClick={onMainMenu}
            className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

interface VictoryScreenProps {
  mode: GameMode;
  levelNumber: number;
  levelTitle: string;
  elapsedSeconds: number;
  parTimeSeconds: number;
  undetected: boolean;
  relicsFound: number;
  relicsTotal: number;
  onNextLevel: () => void;
  onReplay: () => void;
  onMainMenu: () => void;
}

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  mode,
  levelNumber,
  levelTitle,
  elapsedSeconds,
  parTimeSeconds,
  undetected,
  relicsFound,
  relicsTotal,
  onNextLevel,
  onReplay,
  onMainMenu,
}) => {
  const isStoryFinale = mode === 'story' && levelNumber === 100;
  let stars = 1;
  if (elapsedSeconds <= parTimeSeconds) stars++;
  if (undetected || relicsFound > 0) stars++;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0d0d12] border border-emerald-700/40 rounded-xl p-8 text-center space-y-6">
        <div className="space-y-2">
          {isStoryFinale && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <Trophy className="w-4 h-4" /> All 100 Levels Conquered
            </div>
          )}
          <div className="text-xs font-mono-tabular text-emerald-400 uppercase tracking-widest">
            {mode === 'endless' ? `Floor ${levelNumber} Cleared` : `Level ${levelNumber} Escaped`}
          </div>
          <h2 className="font-display text-3xl font-bold text-white">{levelTitle}</h2>

          <div className="flex items-center justify-center gap-2 pt-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-6 h-6 ${
                  s <= stars ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-xs">
          <div>
            <div className="text-zinc-500">Time</div>
            <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
              {elapsedSeconds.toFixed(1)}s
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Stealth</div>
            <div className="font-semibold text-sm text-white mt-0.5">
              {undetected ? 'Ghost' : 'Spotted'}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Relics</div>
            <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
              {relicsFound}/{relicsTotal}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {!isStoryFinale && (
            <button
              onClick={onNextLevel}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {mode === 'endless' ? `Enter Floor ${levelNumber + 1}` : `Next: Level ${levelNumber + 1}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <div className="flex gap-2.5">
            <button
              onClick={onReplay}
              className="flex-1 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Replay
            </button>
            <button
              onClick={onMainMenu}
              className="flex-1 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" /> Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
