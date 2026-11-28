import React from 'react';
import { LevelConfig } from '../game/types';
import { X } from 'lucide-react';

interface TacticalMapModalProps {
  level: LevelConfig;
  exploredCells: Set<string>;
  playerCoord: { gx: number; gz: number };
  detectorActive: boolean;
  wardenPositions: Array<{ gx: number; gz: number; type: string; state: string }>;
  onClose: () => void;
}

export const TacticalMapModal: React.FC<TacticalMapModalProps> = ({
  level,
  exploredCells,
  playerCoord,
  detectorActive,
  wardenPositions,
  onClose,
}) => {
  const cellPx = Math.max(12, Math.min(22, Math.floor(460 / Math.max(level.width, level.height))));

  return (
    <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-[#0d0d12] border border-white/15 rounded-xl p-5 max-w-2xl w-full space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Tactical Map — Level {level.levelNumber}
            </h2>
            <p className="text-xs text-zinc-400">
              Explored corridors, discovered objectives, and exit beacon
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-center overflow-auto py-2">
          <div
            className="grid bg-[#070709] border border-white/10 p-2 rounded"
            style={{
              gridTemplateColumns: `repeat(${level.width}, ${cellPx}px)`,
              gridTemplateRows: `repeat(${level.height}, ${cellPx}px)`,
              gap: '1px',
            }}
          >
            {level.grid.map((row, gz) =>
              row.map((cell, gx) => {
                const explored = exploredCells.has(`${gx},${gz}`);
                const isPlayer = playerCoord.gx === gx && playerCoord.gz === gz;
                const isExit = level.exitCoord.gx === gx && level.exitCoord.gz === gz;
                const keyItem = level.keys.find((k) => !k.collected && k.gx === gx && k.gz === gz);
                const breaker = level.breakers.find((b) => !b.activated && b.gx === gx && b.gz === gz);
                const locker = level.lockers.find((l) => l.gx === gx && l.gz === gz);
                const door = level.doors.find((d) => d.gx === gx && d.gz === gz && !d.broken);
                const wardenHere =
                  detectorActive && wardenPositions.find((w) => w.gx === gx && w.gz === gz);

                let bg = '#0b0b0f';
                if (!explored && !isExit) {
                  bg = '#070709';
                } else if (cell === 'wall') {
                  bg = '#27272a';
                } else if (cell === 'vent') {
                  bg = '#164e63';
                } else if (cell === 'chemical') {
                  bg = '#3f6212';
                } else {
                  bg = '#18181f';
                }

                return (
                  <div
                    key={`${gx}-${gz}`}
                    className="relative flex items-center justify-center"
                    style={{ width: cellPx, height: cellPx, backgroundColor: bg }}
                  >
                    {explored && door && (
                      <div className="w-2/3 h-1 bg-amber-600/80" />
                    )}
                    {explored && locker && (
                      <div className="w-2 h-2 bg-sky-400/70 rounded-xs" />
                    )}
                    {explored && keyItem && (
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    )}
                    {explored && breaker && (
                      <div className="w-2.5 h-2.5 bg-yellow-300 rotate-45" />
                    )}
                    {isExit && (
                      <div className="w-3 h-3 rounded-sm bg-emerald-500 border border-white" />
                    )}
                    {wardenHere && (
                      <div className="w-3 h-3 rounded-full bg-red-500 border border-white" />
                    )}
                    {isPlayer && (
                      <div className="w-3 h-3 rounded-full bg-white border-2 border-red-600" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-zinc-400 pt-2 border-t border-white/10">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-red-600 inline-block" /> You
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Exit
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Key
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-sky-400/80 inline-block" /> Locker
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-cyan-900 inline-block" /> Vent
          </span>
          {detectorActive && (
            <span className="flex items-center gap-1.5 text-red-400">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Warden (Radar)
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
