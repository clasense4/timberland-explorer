import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="pointer-events-none fixed left-3 top-3 z-40 flex items-center gap-1.5 rounded-lg border border-amber-300/40 px-2.5 py-1 text-[11px] font-semibold text-amber-100 shadow-lg"
      style={{ backgroundColor: 'rgba(120, 53, 15, 0.92)' }}
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
      <span>Offline Mode — Playing from cache</span>
    </div>
  );
};
