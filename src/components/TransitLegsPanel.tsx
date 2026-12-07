import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bus,
  Film,
  Flag,
  LocateFixed,
  MapPin,
  Play,
  RotateCcw,
  TrainFront,
  TramFront,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ComputedRouteOption,
  StreetViewPoint,
  TransitVehicleKind,
} from '../types/mobility';
import {formatClockTime} from '../utils/geo';
import {computeLiveVehicleStates} from './TransitStopsOverlay';

interface TransitLegsPanelProps {
  route: ComputedRouteOption;
  liveTimeMs: number;
  tracePreviewActive: boolean;
  onToggleTracePreview: () => void;
  onResetTracePreview: () => void;
  voiceAnnounceEnabled: boolean;
  onToggleVoiceAnnounce: () => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

function VehicleIcon({
  kind,
  className = 'h-4 w-4',
}: {
  kind: TransitVehicleKind;
  className?: string;
}) {
  switch (kind) {
    case 'tram':
      return <TramFront className={className} />;
    case 'train':
      return <TrainFront className={className} />;
    case 'metro':
      return <TrainFront className={className} />;
    default:
      return <Bus className={className} />;
  }
}

export const TransitLegsPanel: React.FC<TransitLegsPanelProps> = ({
  route,
  liveTimeMs,
  tracePreviewActive,
  onToggleTracePreview,
  onResetTracePreview,
  voiceAnnounceEnabled,
  onToggleVoiceAnnounce,
  onFocusLocation,
  onInspect360,
}) => {
  const [spokenNotice, setSpokenNotice] = useState<string | null>(null);
  const lastAutoAnnouncedRouteRef = useRef<string | null>(null);

  const liveVehicles = useMemo(
    () => computeLiveVehicleStates(route.transitSegments, liveTimeMs),
    [route.transitSegments, liveTimeMs]
  );

  const buildAnnouncementText = useCallback((r: ComputedRouteOption): string => {
    const legPhrases = r.transitSegments.map((seg) => {
      const boardTime = formatClockTime(seg.departureTimeMs);
      const alightTime = formatClockTime(seg.arrivalTimeMs);
      const dir = seg.headsign ? ` toward ${seg.headsign}` : '';
      const boardAt = seg.departureStopName
        ? ` from ${seg.departureStopName}`
        : '';
      const timePart =
        boardTime !== '--:--' ? `, arriving at ${boardTime}` : '';
      const endStop = seg.isLastTransitLeg
        ? `Your last stop is ${seg.arrivalStopName || 'the final stop'}${alightTime !== '--:--' ? ` at ${alightTime}` : ''}.`
        : `Transfer at ${seg.arrivalStopName || 'next stop'}${alightTime !== '--:--' ? ` at ${alightTime}` : ''}.`;
      return `Take ${seg.vehicleLabel} ${seg.lineCode}${dir}${boardAt}${timePart}. ${endStop}`;
    });

    const walkNote =
      r.finalTransitStop && r.finalTransitStop.walkingMinutesAfter > 0
        ? ` Then walk ${r.finalTransitStop.walkingMinutesAfter} minutes to your destination.`
        : '';
    return `${legPhrases.join(' ')}${walkNote}`;
  }, []);

  const speakAnnouncement = useCallback(
    (r: ComputedRouteOption, forceVoice: boolean) => {
      const text = buildAnnouncementText(r);
      setSpokenNotice(text);

      if (!forceVoice && !voiceAnnounceEnabled) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-GB';
        utterance.rate = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore browser speech synthesis restrictions safely
      }
    },
    [buildAnnouncementText, voiceAnnounceEnabled]
  );

  useEffect(() => {
    if (route.transitSegments.length === 0) return;
    const signature = route.transitSegments
      .map(
        (s) =>
          `${s.lineCode}:${s.departureStopName ?? ''}:${s.arrivalStopName ?? ''}:${s.arrivalTimeMs ?? ''}`
      )
      .join('|');

    if (lastAutoAnnouncedRouteRef.current !== signature) {
      lastAutoAnnouncedRouteRef.current = signature;
      setSpokenNotice(buildAnnouncementText(route));
      if (voiceAnnounceEnabled) {
        speakAnnouncement(route, false);
      }
    }
  }, [route, voiceAnnounceEnabled, buildAnnouncementText, speakAnnouncement]);

  if (route.transitSegments.length === 0) {
    return null;
  }

  const finalStop = route.finalTransitStop;

  return (
    <section
      aria-label="Transit Lines, Live Vehicle Trace, and Last Stop Announcement"
      className="space-y-2.5"
    >
      {/* Prominent Last Stop Announcement Card */}
      {finalStop && (
        <div className="space-y-2 rounded-xl border border-slate-300 bg-slate-900 p-3.5 text-white dark:border-slate-700 dark:bg-slate-800/90">
          <div className="flex items-start gap-2.5">
            <span
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
              style={{backgroundColor: finalStop.color}}
            >
              <Flag className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                Last Stop Announcement · Get Off At
              </div>
              <div className="mt-0.5 text-sm font-bold leading-snug text-white">
                {finalStop.stopName}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-300 tabular-nums">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{backgroundColor: finalStop.color}}
                />
                <span className="font-semibold text-white">
                  {finalStop.lineLabel}
                </span>
                {finalStop.arrivalTimeMs !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-emerald-300">
                      Arrives {formatClockTime(finalStop.arrivalTimeMs)}
                    </span>
                  </>
                )}
                {finalStop.walkingMinutesAfter > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      +{finalStop.walkingMinutesAfter} min walk after stop
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {finalStop.location && (
              <button
                type="button"
                onClick={() =>
                  onFocusLocation({
                    lat: finalStop.location!.lat,
                    lng: finalStop.location!.lng,
                    zoom: 16,
                  })
                }
                className="flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Show Last Stop</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => speakAnnouncement(route, true)}
              className="flex min-h-[34px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 hover:bg-slate-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Announce</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const firstStep = route.steps[0];
                if (!firstStep) return;
                onInspect360({
                  lat: firstStep.startLocation.lat,
                  lng: firstStep.startLocation.lng,
                  heading: 0,
                  label: firstStep.instruction,
                  stepIndex: 0,
                  frameIndex: 0,
                  autoplay: true,
                });
              }}
              className="flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-600"
            >
              <Film className="h-3.5 w-3.5" />
              <span>360° Trip Video</span>
            </button>
            <button
              type="button"
              onClick={onToggleVoiceAnnounce}
              className="ml-auto flex min-h-[34px] items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10"
              title="Toggle automatic voice announcement for last stop"
            >
              {voiceAnnounceEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Voice On</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                  <span>Voice Off</span>
                </>
              )}
            </button>
          </div>

          {spokenNotice && (
            <p className="border-t border-white/10 pt-2 text-[11px] leading-relaxed text-slate-300">
              {spokenNotice}
            </p>
          )}
        </div>
      )}

      {/* Color-Coded Transit Legs & Real-Time Vehicle Number Tracer */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>
            Live Vehicle Trace ({route.transitSegments.length})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTracePreview}
              className={`flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                tracePreviewActive
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
              title="Preview vehicle movement along route in fast-forward or return to real-time clock"
            >
              <Play className="h-3 w-3" />
              <span>{tracePreviewActive ? 'Fast Trace' : 'Live Clock'}</span>
            </button>
            {tracePreviewActive && (
              <button
                type="button"
                onClick={onResetTracePreview}
                className="flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                title="Reset to live wall clock"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
            Bus
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#9333EA]" />
            Tram
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
            Train
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0D9488]" />
            Metro
          </span>
        </div>

        <div className="space-y-2">
          {route.transitSegments.map((seg, idx) => {
            const live = liveVehicles.find((v) => v.segment.id === seg.id);
            const pct = live ? Math.round(live.progress01 * 100) : 0;

            return (
              <div
                key={seg.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Colored header matching map polyline */}
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2 text-white"
                  style={{backgroundColor: seg.color}}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <VehicleIcon
                      kind={seg.vehicleKind}
                      className="h-4 w-4 shrink-0"
                    />
                    <span className="truncate text-xs font-bold">
                      Leg {idx + 1}: {seg.vehicleLabel} {seg.lineCode}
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
                    <span className="font-mono text-xs font-bold tabular-nums whitespace-nowrap shrink-0">
                      Arrives {formatClockTime(seg.departureTimeMs)}
                    </span>
                  )}
                </div>

                <div className="space-y-2 p-3 text-xs">
                  {/* Live Traced Vehicle Progress Row */}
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
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-slate-900 tabular-nums dark:text-white">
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
                      className="flex items-center gap-1 font-semibold text-emerald-700 hover:underline shrink-0 dark:text-emerald-400"
                    >
                      <Film className="h-3 w-3" />
                      <span>360° {seg.vehicleLabel}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {/* Boarding Stop */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Board at{' '}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {seg.departureStopName || 'Departure stop'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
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

                    {/* Alighting / Last Stop */}
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-slate-800/70">
                      <div className="min-w-0 flex-1">
                        <span
                          className="text-[11px] font-bold uppercase tracking-wide"
                          style={{color: seg.color}}
                        >
                          {seg.isLastTransitLeg
                            ? 'Last Stop · '
                            : 'Transfer Off · '}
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
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-slate-900 tabular-nums dark:text-slate-100">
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
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
