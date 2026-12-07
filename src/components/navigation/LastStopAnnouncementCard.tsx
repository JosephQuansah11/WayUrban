import React from 'react';
import {Film, Flag, MapPin, Volume2, VolumeX} from 'lucide-react';
import type {ComputedRouteOption, StreetViewPoint} from '../../types/mobility';
import {formatClockTime} from '../../utils/formatters';

interface LastStopAnnouncementCardProps {
  route: ComputedRouteOption;
  spokenNotice: string | null;
  voiceAnnounceEnabled: boolean;
  onAnnounceNow: () => void;
  onToggleVoiceAnnounce: () => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

export const LastStopAnnouncementCard: React.FC<
  LastStopAnnouncementCardProps
> = ({
  route,
  spokenNotice,
  voiceAnnounceEnabled,
  onAnnounceNow,
  onToggleVoiceAnnounce,
  onFocusLocation,
  onInspect360,
}) => {
  const finalStop = route.finalTransitStop;
  if (!finalStop) return null;

  return (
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
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-slate-300">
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
                <span>+{finalStop.walkingMinutesAfter} min walk after stop</span>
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
          onClick={onAnnounceNow}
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
  );
};
