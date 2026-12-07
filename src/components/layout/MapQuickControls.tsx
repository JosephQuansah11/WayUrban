import React from 'react';
import {Compass, Crosshair, Layers, X} from 'lucide-react';
import type {LayerVisibility, WorkspaceTab} from '../../types/mobility';

interface MapQuickControlsProps {
  click360Mode: boolean;
  activeTab: WorkspaceTab;
  isLocating: boolean;
  mobileLayersOpen: boolean;
  layers: LayerVisibility;
  isDark: boolean;
  geoNotice: string | null;
  onToggle360Mode: () => void;
  onLocateUser: () => void;
  onToggleMobileLayers: () => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onToggleDark: () => void;
  onDismissGeoNotice: () => void;
}

const LAYER_OPTIONS: ReadonlyArray<{key: keyof LayerVisibility; label: string}> =
  [
    {key: 'traffic', label: 'Live Traffic'},
    {key: 'busLanes', label: 'Bus Priority Lanes'},
    {key: 'transit', label: 'Public Transit Lines'},
    {key: 'bicycling', label: 'Bike Network'},
    {key: 'hazards', label: 'Hazard Pins'},
  ];

export const MapQuickControls: React.FC<MapQuickControlsProps> = ({
  click360Mode,
  activeTab,
  isLocating,
  mobileLayersOpen,
  layers,
  isDark,
  geoNotice,
  onToggle360Mode,
  onLocateUser,
  onToggleMobileLayers,
  onToggleLayer,
  onToggleDark,
  onDismissGeoNotice,
}) => {
  const is360Highlighted = click360Mode || activeTab === 'bike360';

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onToggle360Mode}
          className={`flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold shadow-md transition-colors ${
            is360Highlighted
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100'
          }`}
        >
          <Compass className="h-4 w-4" />
          <span className="hidden sm:inline">
            {is360Highlighted ? 'Tap Map for 360°' : '360° Inspect'}
          </span>
        </button>

        <button
          type="button"
          onClick={onLocateUser}
          disabled={isLocating}
          title="Center on my GPS location"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-800 shadow-md hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
          aria-label="Center on my GPS location"
        >
          <Crosshair
            className={`h-4 w-4 ${isLocating ? 'animate-spin text-blue-600' : ''}`}
          />
        </button>

        <button
          type="button"
          onClick={onToggleMobileLayers}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-800 shadow-md hover:bg-white lg:hidden dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
          aria-label="Toggle map layers"
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>

      {mobileLayersOpen && (
        <div className="pointer-events-auto flex w-48 flex-col gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl lg:hidden dark:border-slate-700 dark:bg-slate-900">
          {LAYER_OPTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggleLayer(item.key)}
              className={`flex min-h-[38px] items-center justify-between rounded-lg px-2.5 text-xs font-medium ${
                layers[item.key]
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <span>{item.label}</span>
              <span>{layers[item.key] ? 'On' : 'Off'}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onToggleDark}
            className="flex min-h-[38px] items-center justify-between rounded-lg px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            <span>Theme</span>
            <span>{isDark ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      )}

      {geoNotice && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <span>{geoNotice}</span>
          <button
            type="button"
            onClick={onDismissGeoNotice}
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
