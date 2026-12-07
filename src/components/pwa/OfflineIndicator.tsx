import React from 'react';
import {useOnlineStatus} from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-3 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg lg:bottom-4 lg:left-4">
      <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
      <span>Offline Mode — Cached shell active.</span>
    </div>
  );
};
