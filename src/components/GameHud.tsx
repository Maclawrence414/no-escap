import React, { useRef } from 'react';
import { ITEM_INFO } from '../game/chapters';
import { GameSettings, HudSnapshot, KeyColor } from '../game/types';
import {
  Battery,
  EyeOff,
  Flashlight,
  Footprints,
  Heart,
  KeyRound,
  Map as MapIcon,
  Pause,
  Radar,
  Volume2,
  Zap,
} from 'lucide-react';
import { TouchInputState } from '../game/Engine2D';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onUseSlot: (index: number) => void;
  onInteract: () => void;
  onToggleFlashlight: () => void;
  onToggleCrouch: () => void;
  onOpenMap: () => void;
  onPause: () => void;
  onTouchInput: (patch: Partial<TouchInputState>) => void;
  onSprintHold: (active: boolean) => void;
}

const KEY_COLORS: Record<KeyColor, string> = {
  brass: '#f59e0b',
  crimson: '#ef4444',
  cobalt: '#3b82f6',
  keycard: '#22d3ee',
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  onUseSlot,
  onInteract,
  onToggleFlashlight,
  onToggleCrouch,
  onOpenMap,
  onPause,
  onTouchInput,
  onSprintHold,
}) => {
  const isTouchDevice =
    settings.touchControlsMode === 'always' ||
    (settings.touchControlsMode === 'auto' &&
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0));

  const joyRef = useRef<{ id: number; sx: number; sy: number } | null>(null);
  const lookRef = useRef<{ id: number; lx: number; ly: number } | null>(null);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Danger Vignette */}
      {hud.dangerLevel > 0.15 && (
        <div
          className={`absolute inset-0 pointer-events-none transition-opacity duration-150 ${
            hud.alertState === 'chase' ? 'danger-vignette-active' : ''
          }`}
          style={{
            opacity: Math.min(0.9, hud.dangerLevel * 0.85),
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(127, 29, 29, 0.72) 100%)',
          }}
        />
      )}

      {/* Locker Hiding Slats Overlay */}
      {hud.hiding && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'repeating-linear-gradient(180deg, rgba(0,0,0,0.68) 0px, rgba(0,0,0,0.68) 18px, transparent 18px, transparent 42px)',
          }}
        />
      )}

      {/* Top Row: Objective Tracker (Left) + Timer & Quick Buttons (Right) */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-4">
        {/* Top-Left: Level & Objectives */}
        <div className="bg-[#0a0a0e]/85 border border-white/10 rounded-lg px-3.5 py-2.5 max-w-xs space-y-1.5">
          <div className="text-[11px] font-mono-tabular text-zinc-400">
            Lvl {hud.levelNumber} · {hud.chapterName}
          </div>
          <div className="text-sm font-display font-bold text-white leading-tight">
            {hud.levelTitle}
          </div>

          <div className="pt-1 space-y-1 text-xs">
            {/* Keys */}
            {hud.keysRequired.length > 0 && (
              <div className="flex items-center gap-2 text-zinc-300">
                <KeyRound className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="font-mono-tabular">
                  Keys {hud.keysCollected.length}/{hud.keysRequired.length}
                </span>
                <div className="flex items-center gap-1 ml-1">
                  {hud.keysRequired.map((kc, idx) => {
                    const has = hud.keysCollected.includes(kc);
                    return (
                      <span
                        key={`${kc}-${idx}`}
                        className="w-2.5 h-2.5 rounded-sm border border-white/25 inline-block"
                        style={{
                          backgroundColor: has ? KEY_COLORS[kc] : 'transparent',
                          borderColor: KEY_COLORS[kc],
                        }}
                        title={kc}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Breakers */}
            {hud.breakersTotal > 0 && (
              <div className="flex items-center gap-2 text-zinc-300">
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-mono-tabular">
                  Power Breakers {hud.breakersActivated}/{hud.breakersTotal}
                </span>
              </div>
            )}

            {/* Keypad */}
            {hud.keypadRequired && (
              <div className="flex items-center gap-2 text-zinc-300 font-mono-tabular">
                <span>
                  Keypad:{' '}
                  {hud.keypadUnlocked
                    ? 'Unlocked'
                    : hud.discoveredCode
                      ? `Code ${hud.discoveredCode}`
                      : 'Find Code Note'}
                </span>
              </div>
            )}

            {/* Exit status */}
            <div
              className={`text-[11px] font-mono-tabular font-semibold ${
                hud.exitUnlocked ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              Exit: {hud.exitUnlocked ? 'OPEN — REACH EXIT' : 'LOCKED'}
            </div>
          </div>
        </div>

        {/* Top-Right: Timer, Relics & Action Buttons */}
        <div className="flex items-start gap-2 pointer-events-auto">
          <div className="bg-[#0a0a0e]/85 border border-white/10 rounded-lg px-3.5 py-2 text-right space-y-0.5">
            <div className="font-mono-tabular text-sm font-semibold text-white">
              {formatTime(hud.elapsedSeconds)}
            </div>
            <div className="text-[11px] font-mono-tabular text-zinc-400">
              {hud.mode === 'timetrial'
                ? `Par ${formatTime(hud.parTimeSeconds)}`
                : `Relics ${hud.relicsCollected}/${hud.relicsTotal}`}
            </div>
            {hud.alertState !== 'clear' && (
              <div className="text-[11px] font-semibold text-red-400 uppercase tracking-wider">
                {hud.alertState === 'chase' ? 'BEING HUNTED' : `Warden ${hud.alertState}`}
              </div>
            )}
          </div>

          <button
            onClick={onOpenMap}
            title="Tactical Map (M)"
            className="p-2.5 bg-[#0a0a0e]/85 hover:bg-zinc-800 border border-white/15 rounded-lg text-zinc-200 cursor-pointer"
          >
            <MapIcon className="w-4 h-4" />
          </button>

          <button
            onClick={onPause}
            title="Pause (Esc)"
            className="p-2.5 bg-[#0a0a0e]/85 hover:bg-zinc-800 border border-white/15 rounded-lg text-zinc-200 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Motion Detector Radar Widget (only when active) */}
      {hud.activeBuffs.detector > 0 && (
        <div className="absolute top-28 right-3 bg-[#081310]/90 border border-emerald-500/40 rounded-lg p-2.5 w-32 flex flex-col items-center gap-1">
          <div className="text-[10px] font-mono-tabular text-emerald-400 flex items-center gap-1">
            <Radar className="w-3 h-3" />
            {hud.activeBuffs.detector.toFixed(0)}s
          </div>
          <div className="relative w-20 h-20 rounded-full border border-emerald-500/40 bg-emerald-950/30">
            <div className="absolute inset-3 rounded-full border border-emerald-500/20" />
            <div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400" />
            {hud.nearestWardenRadar.map((w, idx) => {
              const normDist = Math.min(1, w.distance / 28);
              const px = 40 + Math.sin(w.angleRad) * normDist * 34;
              const py = 40 - Math.cos(w.angleRad) * normDist * 34;
              return (
                <div
                  key={idx}
                  className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500"
                  style={{ left: `${px}px`, top: `${py}px` }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Center Interaction Prompt + Status Banner */}
      <div className="absolute inset-0 flex flex-col items-center justify-start pt-20 pointer-events-none">
        {hud.statusBanner && (
          <div className="mb-3 px-4 py-1.5 bg-[#0a0a0e]/92 border border-red-500/45 rounded-md text-xs font-medium text-zinc-100">
            {hud.statusBanner}
          </div>
        )}

        {hud.interactionPrompt && (
          <button
            onClick={onInteract}
            className="pointer-events-auto px-4 py-1.5 bg-[#0a0a0e]/92 border border-white/25 rounded-md text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
          >
            [E] {hud.interactionPrompt}
          </button>
        )}
      </div>

      {/* Bottom Dock: Vitals + Inventory Hotbar */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(640px,94vw)] bg-[#0a0a0e]/88 border border-white/12 rounded-xl px-4 py-2.5 space-y-2 pointer-events-auto">
        {/* Vitals Strip */}
        <div className="grid grid-cols-3 gap-3 items-center text-[11px] font-mono-tabular">
          <div className="flex items-center gap-2">
            <Heart className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <div className="flex-1 h-2 bg-zinc-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-red-600 transition-all duration-150"
                style={{ width: `${hud.health}%` }}
              />
            </div>
            <span className="text-zinc-300 w-7 text-right">{hud.health}</span>
          </div>

          <div className="flex items-center gap-2">
            <Footprints className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <div className="flex-1 h-2 bg-zinc-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-100"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
            <span className="text-zinc-300 w-7 text-right">{hud.stamina}</span>
          </div>

          <div className="flex items-center gap-2">
            <Battery className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <div className="flex-1 h-2 bg-zinc-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${hud.battery}%` }}
              />
            </div>
            <span className="text-zinc-300 w-7 text-right">{hud.battery}</span>
          </div>
        </div>

        {/* Status Indicators + Hotbar */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {hud.inventory.length === 0 ? (
              <span className="text-[11px] text-zinc-500 py-1">
                Inventory empty — scavenge canisters & tools
              </span>
            ) : (
              hud.inventory.map((slot, idx) => {
                const info = ITEM_INFO[slot.type];
                return (
                  <button
                    key={`${slot.type}-${idx}`}
                    onClick={() => onUseSlot(idx)}
                    title={`${info.name}: ${info.description}`}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-white/15 rounded text-xs font-mono-tabular flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="text-zinc-500">[{idx + 1}]</span>
                    <span style={{ color: info.color }} className="font-semibold">
                      {info.short}
                    </span>
                    <span className="text-zinc-300">×{slot.count}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-zinc-400 shrink-0">
            {hud.activeBuffs.cloak > 0 && (
              <span className="text-purple-400 font-mono-tabular flex items-center gap-1">
                <EyeOff className="w-3 h-3" /> {hud.activeBuffs.cloak.toFixed(0)}s
              </span>
            )}
            <span className="flex items-center gap-1 font-mono-tabular" title="Noise Level">
              <Volume2 className="w-3.5 h-3.5" />
              {Math.round(hud.noiseLevel * 100)}%
            </span>
            <button
              onClick={onToggleFlashlight}
              title="Toggle Flashlight (F)"
              className={`p-1.5 rounded border cursor-pointer ${
                hud.flashlightOn
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-zinc-900 border-white/10 text-zinc-500'
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleCrouch}
              title="Toggle Crouch (C)"
              className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                hud.crouching
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-zinc-900 border-white/10 text-zinc-400'
              }`}
            >
              {hud.crouching ? 'CROUCH' : 'STAND'}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls */}
      {isTouchDevice && (
        <>
          {/* Left Virtual Joystick */}
          <div
            className="absolute bottom-24 left-4 w-28 h-28 rounded-full border border-white/20 bg-black/45 pointer-events-auto flex items-center justify-center"
            onTouchStart={(e) => {
              const t = e.changedTouches[0];
              joyRef.current = { id: t.identifier, sx: t.clientX, sy: t.clientY };
            }}
            onTouchMove={(e) => {
              if (!joyRef.current) return;
              for (const t of Array.from(e.changedTouches)) {
                if (t.identifier === joyRef.current.id) {
                  const dx = Math.max(-42, Math.min(42, t.clientX - joyRef.current.sx));
                  const dy = Math.max(-42, Math.min(42, t.clientY - joyRef.current.sy));
                  onTouchInput({ moveX: dx / 42, moveY: -dy / 42 });
                }
              }
            }}
            onTouchEnd={() => {
              joyRef.current = null;
              onTouchInput({ moveX: 0, moveY: 0 });
            }}
          >
            <div className="w-10 h-10 rounded-full bg-white/25 border border-white/40" />
          </div>

          {/* Right Look Pad + Sprint Button */}
          <div
            className="absolute bottom-24 right-4 w-36 h-32 rounded-xl border border-white/10 bg-black/25 pointer-events-auto flex items-end justify-end p-2"
            onTouchStart={(e) => {
              const t = e.changedTouches[0];
              lookRef.current = { id: t.identifier, lx: t.clientX, ly: t.clientY };
            }}
            onTouchMove={(e) => {
              if (!lookRef.current) return;
              for (const t of Array.from(e.changedTouches)) {
                if (t.identifier === lookRef.current.id) {
                  const dx = t.clientX - lookRef.current.lx;
                  const dy = t.clientY - lookRef.current.ly;
                  lookRef.current.lx = t.clientX;
                  lookRef.current.ly = t.clientY;
                  onTouchInput({ lookDeltaX: dx * 1.4, lookDeltaY: dy * 1.4 });
                }
              }
            }}
            onTouchEnd={() => {
              lookRef.current = null;
            }}
          >
            <button
              onTouchStart={(e) => {
                e.stopPropagation();
                onSprintHold(true);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                onSprintHold(false);
              }}
              className="px-3 py-2 rounded-lg bg-red-700/80 text-white text-xs font-semibold"
            >
              SPRINT
            </button>
          </div>
        </>
      )}
    </div>
  );
};
