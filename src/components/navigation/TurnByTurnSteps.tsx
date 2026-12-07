import React from 'react';
import {Eye} from 'lucide-react';
import type {RouteStepInfo, StreetViewPoint} from '../../types/mobility';
import {
  formatClockTime,
  formatDistance,
  formatDuration,
} from '../../utils/formatters';
import {computeBearingDegrees} from '../../utils/geo';

interface TurnByTurnStepsProps {
  steps: RouteStepInfo[];
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

export const TurnByTurnSteps: React.FC<TurnByTurnStepsProps> = ({
  steps,
  onFocusLocation,
  onInspect360,
}) => {
  if (steps.length === 0) return null;

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
        <span>Turn-by-Turn ({steps.length} steps)</span>
        <span className="text-[11px] font-normal">
          Tap 360° to inspect any turn
        </span>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {steps.map((step, idx) => (
          <div
            key={`${idx}-${step.startLocation.lat}`}
            className="flex items-center justify-between gap-2.5 px-3 py-2.5"
          >
            <button
              type="button"
              onClick={() =>
                onFocusLocation({
                  lat: step.startLocation.lat,
                  lng: step.startLocation.lng,
                  zoom: 17,
                })
              }
              className="min-w-0 flex-1 text-left"
            >
              <div className="flex items-start gap-2 text-xs font-medium leading-snug text-slate-900 dark:text-slate-100">
                {step.transit && (
                  <span
                    className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{backgroundColor: step.transit.color}}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {idx + 1}. {step.instruction}
                </span>
              </div>

              {step.transit && (
                <div
                  className="mt-1 text-[11px] font-semibold tabular-nums"
                  style={{color: step.transit.color}}
                >
                  {step.transit.vehicleLabel} {step.transit.lineCode} · Arrives{' '}
                  {formatClockTime(step.transit.departureTimeMs)} ·{' '}
                  {step.transit.isLastTransitLeg
                    ? 'Last Stop: '
                    : 'Get off: '}
                  {step.transit.arrivalStopName || 'Stop'} (
                  {formatClockTime(step.transit.arrivalTimeMs)})
                </div>
              )}

              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                <span>{formatDistance(step.distanceMeters)}</span>
                {step.durationMillis > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(step.durationMillis)}</span>
                  </>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onInspect360({
                  lat: step.startLocation.lat,
                  lng: step.startLocation.lng,
                  heading: computeBearingDegrees(
                    step.startLocation,
                    step.endLocation
                  ),
                  label: step.instruction,
                  stepIndex: idx,
                })
              }
              className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400 dark:hover:bg-emerald-950"
              aria-label={`Inspect step ${idx + 1} in 360 Street View`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>360°</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
