import React, {useState} from 'react';
import {ChevronDown, ChevronUp, Film, LocateFixed} from 'lucide-react';
import type {StreetViewPoint, TransitSegmentInfo} from '../../types/mobility';
import {formatClockTime} from '../../utils/formatters';
import type {LiveVehicleState} from '../../utils/transit';
import {VehicleIcon} from '../ui/VehicleIcon';

interface TransitLegCardProps {
  seg: TransitSegmentInfo;
  index: number;
  live: LiveVehicleState | undefined;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

export const TransitLegCard: React.FC<TransitLegCardProps> = ({
  seg,
  index,
  live,
  onFocusLocation,
  onInspect360,
}) => {
  const [stopsExpanded, setStopsExpanded] = useState(false);
  const pct = live ? Math.round(live.progress01 * 100) : 0;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 text-white"
        style={{backgroundColor: seg.color}}
      >
        <div className="flex min-w-0 items-center gap-2">
          <VehicleIcon kind={seg.vehicleKind} className="h-4 w-4 shrink-0" />
          <span className="truncate text-xs font-bold">
            Leg {index + 1}: {seg.vehicleLabel} {seg.lineCode}
            {seg.tripNumber && seg.tripNumber !== seg.lineCode
              ? ` (#${seg.tripNumber})`
              : ''}
          </span>
          {seg.agencyName && (
            <span className="truncate text-[11px] opacity-85">
              · {seg.agencyName}
            </span>
          )}
        </div>
        {seg.departureTimeMs !== null && (
          <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold tabular-nums">
            Arrives {formatClockTime(seg.departureTimeMs)}
          </span>
        )}
      </div>

      <div className="space-y-2 p-3 text-xs">
        {live && (
          <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {live.status === 'en_route'
                  ? `Tracing live · ${pct}% complete`
                  : live.status === 'arrived'
                    ? 'Reached alighting stop'
                    : 'Approaching boarding stop'}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {live.countdownText}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onFocusLocation({
                      lat: live.position.lat,
                      lng: live.position.lng,
                      zoom: 15,
                    })
                  }
                  className="flex items-center gap-0.5 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  <LocateFixed className="h-3 w-3" />
                  <span>Trace</span>
                </button>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(4, pct)}%`,
                  backgroundColor: seg.color,
                }}
              />
            </div>
            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {live.currentStopLabel}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="truncate">
            {seg.headsign ? (
              <>
                Direction:{' '}
                <span className="text-slate-800 dark:text-slate-200">
                  {seg.headsign}
                </span>
                {seg.headwayMinutes && (
                  <span> · Every ~{seg.headwayMinutes} min</span>
                )}
              </>
            ) : seg.headwayMinutes ? (
              <span>Every ~{seg.headwayMinutes} min</span>
            ) : (
              <span>{seg.lineName}</span>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              const start = seg.path[0] ?? seg.departureStopLocation;
              if (!start) return;
              onInspect360({
                lat: start.lat,
                lng: start.lng,
                heading: 0,
                label: `${seg.vehicleLabel} ${seg.lineCode} toward ${seg.headsign ?? ''}`,
                stepIndex: seg.stepIndex,
                autoplay: true,
              });
            }}
            className="flex shrink-0 items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            <Film className="h-3 w-3" />
            <span>360° {seg.vehicleLabel}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Board at{' '}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {seg.departureStopName || 'Departure stop'}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                {formatClockTime(seg.departureTimeMs)}
              </span>
              {seg.departureStopLocation && (
                <button
                  type="button"
                  onClick={() =>
                    onFocusLocation({
                      lat: seg.departureStopLocation!.lat,
                      lng: seg.departureStopLocation!.lng,
                      zoom: 16,
                    })
                  }
                  className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Map
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-slate-800/70">
            <div className="min-w-0 flex-1">
              <span
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{color: seg.color}}
              >
                {seg.isLastTransitLeg ? 'Last Stop · ' : 'Transfer Off · '}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {seg.arrivalStopName || 'Arrival stop'}
              </span>
              {seg.stopCount > 0 && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {' '}
                  ({seg.stopCount} stops)
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatClockTime(seg.arrivalTimeMs)}
              </span>
              {seg.arrivalStopLocation && (
                <button
                  type="button"
                  onClick={() =>
                    onFocusLocation({
                      lat: seg.arrivalStopLocation!.lat,
                      lng: seg.arrivalStopLocation!.lng,
                      zoom: 16,
                    })
                  }
                  className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Map
                </button>
              )}
            </div>
          </div>
        </div>

        {seg.stops.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setStopsExpanded((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>
                Stop points &amp; arrival times ({seg.stops.length} stops incl.
                upstream)
              </span>
              {stopsExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {stopsExpanded && (
              <div className="mt-1.5 max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950/60">
                {seg.stops.map((st) => {
                  const isUpstream = st.kind === 'upstream';
                  const isBoard = st.kind === 'board';
                  const isEnd =
                    st.kind === 'alight' || st.kind === 'last_stop';
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        onFocusLocation({
                          lat: st.location.lat,
                          lng: st.location.lng,
                          zoom: 16,
                        })
                      }
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[11px] transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        isUpstream ? 'opacity-75' : ''
                      } ${
                        isBoard || isEnd
                          ? 'bg-slate-50 font-semibold dark:bg-slate-900'
                          : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: isUpstream
                              ? '#64748B'
                              : seg.color,
                          }}
                        />
                        <span className="truncate text-slate-800 dark:text-slate-200">
                          {isUpstream ? 'Upstream · ' : ''}
                          {isBoard ? 'Board · ' : ''}
                          {st.kind === 'last_stop' ? 'Last Stop · ' : ''}
                          {st.name}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        {formatClockTime(st.scheduledTimeMs)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
