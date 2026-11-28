import React, { useState } from 'react';
import { GameSettings } from '../game/types';
import { RotateCcw, X } from 'lucide-react';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetSave,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#0d0d12] border border-white/15 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-xl font-bold text-white">Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto horror-scroll text-sm">
          {/* Audio */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-zinc-400">Audio</div>
            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-200">Master Volume</span>
              <div className="flex items-center gap-3 w-56">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => update('masterVolume', parseFloat(e.target.value))}
                  className="flex-1 accent-red-600"
                />
                <span className="font-mono-tabular text-xs text-zinc-400 w-9 text-right">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
            </label>

            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-200">Horror Ambience & Music</span>
              <div className="flex items-center gap-3 w-56">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => update('musicVolume', parseFloat(e.target.value))}
                  className="flex-1 accent-red-600"
                />
                <span className="font-mono-tabular text-xs text-zinc-400 w-9 text-right">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
            </label>

            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-200">SFX & Footsteps</span>
              <div className="flex items-center gap-3 w-56">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => update('sfxVolume', parseFloat(e.target.value))}
                  className="flex-1 accent-red-600"
                />
                <span className="font-mono-tabular text-xs text-zinc-400 w-9 text-right">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
            </label>
          </div>

          {/* Controls */}
          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="text-xs font-medium text-zinc-400">Controls</div>
            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-200">Touch Aim Sensitivity</span>
              <div className="flex items-center gap-3 w-56">
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) => update('mouseSensitivity', parseFloat(e.target.value))}
                  className="flex-1 accent-red-600"
                />
                <span className="font-mono-tabular text-xs text-zinc-400 w-9 text-right">
                  {settings.mouseSensitivity.toFixed(1)}
                </span>
              </div>
            </label>

            <div className="flex items-center justify-between gap-4">
              <span className="text-zinc-200">On-Screen Touch Controls</span>
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-white/10">
                {(['auto', 'always', 'off'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => update('touchControlsMode', m)}
                    className={`px-2.5 py-1 text-xs rounded-md capitalize cursor-pointer ${
                      settings.touchControlsMode === m
                        ? 'bg-red-700 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Progression Access */}
          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="text-xs font-medium text-zinc-400">Progression</div>
            <label className="flex items-center justify-between gap-4">
              <div>
                <div className="text-zinc-200">Unlock All 100 Levels</div>
                <div className="text-xs text-zinc-500">
                  Allow jumping directly to any chapter or Level 100 in Level Select
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.unlockAllLevels}
                onChange={(e) => update('unlockAllLevels', e.target.checked)}
                className="w-4 h-4 accent-red-600 cursor-pointer"
              />
            </label>

            <div className="pt-2">
              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs text-red-400 hover:text-red-300 bg-red-950/30 border border-red-900/40 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Save Progress
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onResetSave();
                      setConfirmReset(false);
                    }}
                    className="px-3.5 py-2 text-xs font-medium bg-red-700 hover:bg-red-600 text-white rounded-lg cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="px-3.5 py-2 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
