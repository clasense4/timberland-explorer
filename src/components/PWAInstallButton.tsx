import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  fullWidth = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/50 font-bold text-stone-950 transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0 ${
          compact
            ? 'h-10 min-w-[40px] px-2.5 text-xs sm:px-3'
            : 'min-h-[34px] px-3 py-1.5 text-xs'
        } ${fullWidth ? 'w-full' : ''}`}
        style={{ backgroundColor: '#facc15' }}
        aria-label={isIOS ? 'Install app on iOS' : 'Install app'}
        title={isIOS ? 'Add Timberland to Home Screen' : 'Install Timberland as an app'}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className={compact ? 'hidden md:inline' : ''}>Install</span>
      </button>

      {showIOSGuide && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 10, 8, 0.78)' }}
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-white/15 p-5 shadow-2xl"
            style={{ backgroundColor: '#111b16' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-base font-bold text-white">
                Install Timberland
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-stone-300 hover:bg-white/20"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-300">
              Play fullscreen like a native app right from your iPhone or iPad home screen:
            </p>
            <ol className="mt-3 space-y-2 text-xs text-stone-200">
              <li className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[11px] font-bold text-amber-300">
                  1
                </span>
                <span className="flex items-center gap-1">
                  Tap the <Share className="inline h-3.5 w-3.5 text-sky-300" />{' '}
                  <strong>Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[11px] font-bold text-amber-300">
                  2
                </span>
                <span>
                  Choose <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-xl bg-amber-400 py-2 text-xs font-bold text-stone-950 transition-colors hover:bg-amber-300"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
