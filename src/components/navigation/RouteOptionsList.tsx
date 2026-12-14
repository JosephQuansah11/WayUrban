import React from 'react';
import {Film, Navigation, Play} from 'lucide-react';
import type {
  ComputedRouteOption,
  StreetViewPoint,
  TravelModeKey,
} from '../../types/mobility';
import {
  formatArrivalClock,
  formatDistance,
  formatDuration,
  formatHoursDecimal,
} from '../../utils/formatters';
import {computeBearingDegrees} from '../../utils/geo';

interface RouteOptionsListProps {
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  travelMode: TravelModeKey;
  liveTimeMs?: number;
  isDriving: boolean;
  onSelectRouteIndex: (index: number) => void;
  onInspect360: (pt: StreetViewPoint) => void;
  onStartDrive: (simulate?: boolean) => void;
  onStopDrive: () => void;
}

export const RouteOptionsList: React.FC<RouteOptionsListProps> = ({
  routes,
  selectedRouteIndex,
  travelMode,
  liveTimeMs,
  isDriving,
  onSelectRouteIndex,
  onInspect360,
  onStartDrive,
  onStopDrive,
}) => {
  if (routes.length === 0) return null;

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;
  const bestScore = Math.min(...routes.map((r) => r.congestionScore));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
        <span>Route Options ({routes.length})</span>
        {selectedRoute?.steps[0] && (
          <button
            type="button"
            onClick={() => {
              const first = selectedRoute.steps[0];
              onInspect360({
                lat: first.startLocation.lat,
                lng: first.startLocation.lng,
                heading: computeBearingDegrees(
                  first.startLocation,
                  first.endLocation
                ),
                label: first.instruction,
                stepIndex: 0,
                frameIndex: 0,
                autoplay: true,
              });
            }}
            className="flex items-center gap-1 font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
          >
            <Film className="h-3.5 w-3.5" />
            <span>360° Whole-Trip Video</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        {routes.map((route) => {
          const isSelected = route.index === selectedRouteIndex;
          return (
            <div
              key={route.index}
              className={`rounded-xl border transition-colors ${
                isSelected
                  ? travelMode === 'BICYCLING'
                    ? 'border-emerald-600 bg-emerald-50/60 dark:border-emerald-500 dark:bg-emerald-950/30'
                    : 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectRouteIndex(route.index)}
                className="flex w-full items-center justify-between gap-3 p-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {route.summaryLabel}
                    </span>
                    {routes.length > 1 && route.congestionScore === bestScore && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        · Fastest &amp; easiest
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    <span>{formatDistance(route.distanceMeters)}</span>
                    <span aria-hidden="true">·</span>
                    {route.trafficDelayMinutes > 0 ? (
                      <span className="font-medium text-amber-700 dark:text-amber-400">
                        +{route.trafficDelayMinutes} min traffic
                      </span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Clear flow
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        route.hazardsNearby.length > 0
                          ? 'font-medium text-red-600 dark:text-red-400'
                          : ''
                      }
                    >
                      {route.hazardsNearby.length} hazards
                    </span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatHoursDecimal(route.durationMillis)}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDuration(route.durationMillis)} · Arr{' '}
                    {formatArrivalClock(route.durationMillis, liveTimeMs)}
                  </div>
                </div>
              </button>

              {isSelected && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 px-3 py-2 dark:border-slate-800">
                  {isDriving ? (
                    <button
                      type="button"
                      onClick={onStopDrive}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-700"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>End Live Drive</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartDrive(false)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>
                          {travelMode === 'DRIVING'
                            ? 'Start Drive'
                            : 'Start Live Nav'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartDrive(true)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        title="Preview turn-by-turn drive, speed signs, and traffic ahead"
                      >
                        <Play className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Simulate</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {isSelected && route.busCorridorAlerts.length > 0 && (
                <div className="border-t border-slate-200/80 px-3 py-2 text-xs text-amber-800 dark:border-slate-800 dark:text-amber-300">
                  Bus corridor alert: {route.busCorridorAlerts[0].name} (
                  {route.busCorridorAlerts[0].status})
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
