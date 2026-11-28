import React, { useState } from 'react';
import { audioEngine } from '../game/audio';
import { X } from 'lucide-react';

interface KeypadModalProps {
  expectedCode: string;
  discoveredCode: string | null;
  onUnlock: () => void;
  onCancel: () => void;
}

export const KeypadModal: React.FC<KeypadModalProps> = ({
  expectedCode,
  discoveredCode,
  onUnlock,
  onCancel,
}) => {
  const [entry, setEntry] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pressDigit = (d: string) => {
    if (entry.length >= 4) return;
    audioEngine.playBeep(true);
    const next = entry + d;
    setEntry(next);
    setErrorMsg(null);
    if (next.length === 4) {
      if (next === expectedCode) {
        onUnlock();
      } else {
        audioEngine.playBeep(false);
        setErrorMsg('INVALID OVERRIDE CODE');
        setTimeout(() => setEntry(''), 450);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-xs bg-[#0d0d12] border border-white/15 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-white">Exit Keypad</h3>
          <button
            onClick={onCancel}
            className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-black border border-white/15 rounded-lg py-3 text-center font-mono-tabular text-2xl tracking-[0.4em] text-emerald-400">
          {entry.padEnd(4, '_')}
        </div>

        {discoveredCode ? (
          <div className="text-xs text-center text-amber-300 font-mono-tabular">
            Recovered Note Code: {discoveredCode}
          </div>
        ) : (
          <div className="text-xs text-center text-zinc-500">
            Search the sector for the yellow security code note
          </div>
        )}

        {errorMsg && (
          <div className="text-xs text-center text-red-400 font-mono-tabular">{errorMsg}</div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ESC'].map((btn) => (
            <button
              key={btn}
              onClick={() => {
                if (btn === 'CLR') setEntry('');
                else if (btn === 'ESC') onCancel();
                else pressDigit(btn);
              }}
              className="py-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 font-mono-tabular text-sm font-semibold text-zinc-100 cursor-pointer"
            >
              {btn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
