import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Play, RotateCcw} from 'lucide-react';
import {TRANSIT_LEGEND_ITEMS} from '../constants/mobility';
import {
  speakAnnouncementText,
  stopAnnouncementPlayback,
} from '../services/routesService';
import type {
  ComputedRouteOption,
  StreetViewPoint,
  VoiceLanguage,
} from '../types/mobility';
import {
  buildRouteAnnouncementText,
  computeLiveVehicleStates,
} from '../utils/transit';
import {LastStopAnnouncementCard} from './navigation/LastStopAnnouncementCard';
import {TransitLegCard} from './navigation/TransitLegCard';

interface TransitLegsPanelProps {
  route: ComputedRouteOption;
  liveTimeMs: number;
  tracePreviewActive: boolean;
  onToggleTracePreview: () => void;
  onResetTracePreview: () => void;
  voiceAnnounceEnabled: boolean;
  voiceLanguage: VoiceLanguage;
  onToggleVoiceAnnounce: () => void;
  onVoiceLanguageChange: (lang: VoiceLanguage) => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

export const TransitLegsPanel: React.FC<TransitLegsPanelProps> = ({
  route,
  liveTimeMs,
  tracePreviewActive,
  onToggleTracePreview,
  onResetTracePreview,
  voiceAnnounceEnabled,
  voiceLanguage,
  onToggleVoiceAnnounce,
  onVoiceLanguageChange,
  onFocusLocation,
  onInspect360,
}) => {
  const [spokenNotice, setSpokenNotice] = useState<string | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const lastAutoAnnouncedRouteRef = useRef<string | null>(null);

  const liveVehicles = useMemo(
    () => computeLiveVehicleStates(route.transitSegments, liveTimeMs),
    [route.transitSegments, liveTimeMs]
  );

  const runVoiceSynthesis = useCallback(
    async (text: string, lang: VoiceLanguage) => {
      setVoiceError(null);
      setVoiceLoading(lang === 'tw');
      try {
        await speakAnnouncementText(text, lang);
      } catch (err) {
        setVoiceError(
          err instanceof Error
            ? err.message
            : 'Voice playback unavailable right now.'
        );
      } finally {
        setVoiceLoading(false);
      }
    },
    []
  );

  const announceRoute = useCallback(
    (targetRoute: ComputedRouteOption, forceVoice: boolean) => {
      const text = buildRouteAnnouncementText(targetRoute, voiceLanguage);
      setSpokenNotice(text);
      if (forceVoice || voiceAnnounceEnabled) {
        void runVoiceSynthesis(text, voiceLanguage);
      }
    },
    [voiceAnnounceEnabled, voiceLanguage, runVoiceSynthesis]
  );

  useEffect(() => {
    if (route.transitSegments.length === 0) return;
    const signature = `${voiceLanguage}|${route.transitSegments
      .map(
        (s) =>
          `${s.lineCode}:${s.departureStopName ?? ''}:${s.arrivalStopName ?? ''}:${s.arrivalTimeMs ?? ''}`
      )
      .join('|')}`;

    if (lastAutoAnnouncedRouteRef.current !== signature) {
      lastAutoAnnouncedRouteRef.current = signature;
      const text = buildRouteAnnouncementText(route, voiceLanguage);
      setSpokenNotice(text);
      if (voiceAnnounceEnabled) {
        void runVoiceSynthesis(text, voiceLanguage);
      }
    }
  }, [route, voiceAnnounceEnabled, voiceLanguage, runVoiceSynthesis]);

  useEffect(() => {
    return () => {
      stopAnnouncementPlayback();
    };
  }, []);

  if (route.transitSegments.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Transit Lines, Live Vehicle Trace, and Last Stop Announcement"
      className="space-y-2.5"
    >
      <LastStopAnnouncementCard
        route={route}
        spokenNotice={spokenNotice}
        voiceAnnounceEnabled={voiceAnnounceEnabled}
        voiceLanguage={voiceLanguage}
        voiceLoading={voiceLoading}
        voiceError={voiceError}
        onAnnounceNow={() => announceRoute(route, true)}
        onToggleVoiceAnnounce={onToggleVoiceAnnounce}
        onVoiceLanguageChange={onVoiceLanguageChange}
        onFocusLocation={onFocusLocation}
        onInspect360={onInspect360}
      />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>Live Vehicle Trace ({route.transitSegments.length})</span>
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

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {TRANSIT_LEGEND_ITEMS.map((item) => (
            <span key={item.label} className="flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{backgroundColor: item.color}}
              />
              {item.label}
            </span>
          ))}
        </div>

        <div className="space-y-2">
          {route.transitSegments.map((seg, idx) => (
            <TransitLegCard
              key={seg.id}
              seg={seg}
              index={idx}
              live={liveVehicles.find((v) => v.segment.id === seg.id)}
              onFocusLocation={onFocusLocation}
              onInspect360={onInspect360}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
