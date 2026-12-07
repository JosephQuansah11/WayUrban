import React from 'react';
import {ArrowRight} from 'lucide-react';
import {ROUTE_PRESETS, type RoutePreset} from '../../constants/mobility';

interface RoutePresetListProps {
  onApplyPreset: (preset: RoutePreset) => void;
}

export const RoutePresetList: React.FC<RoutePresetListProps> = ({
  onApplyPreset,
}) => (
  <div className="space-y-2 pt-1">
    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
      Quick Belgium Mobility Routes
    </div>
    <div className="space-y-2">
      {ROUTE_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          onClick={() => onApplyPreset(preset)}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500 dark:hover:bg-slate-800/70"
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {preset.label}
            </div>
            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
              {preset.subtitle}
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      ))}
    </div>
  </div>
);
