import React from 'react';
import {AlertTriangle, X} from 'lucide-react';
import {HAZARD_META} from '../../constants/mobility';
import type {HazardReport} from '../../types/mobility';

interface LiveAlertToastProps {
  alert: HazardReport | null;
  onFocus: (coords: {lat: number; lng: number; zoom: number}) => void;
  onDismiss: () => void;
}

export const LiveAlertToast: React.FC<LiveAlertToastProps> = ({
  alert,
  onFocus,
  onDismiss,
}) => {
  if (!alert) return null;

  const meta = HAZARD_META[alert.type];

  return (
    <div className="absolute left-3 right-3 top-16 z-20 mx-auto max-w-md lg:left-4 lg:right-auto lg:top-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0"
          style={{color: meta.color}}
        />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            New Live Alert · {meta.shortLabel}
          </div>
          <div className="truncate text-xs text-slate-600 dark:text-slate-300">
            {alert.title}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onFocus({lat: alert.lat, lng: alert.lng, zoom: 16});
            onDismiss();
          }}
          className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
        >
          View
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 text-slate-400 hover:text-slate-700"
          aria-label="Dismiss alert"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
