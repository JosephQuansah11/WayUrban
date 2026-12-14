import {useCallback, useEffect, useState} from 'react';
import type {ComputedRouteOption, TimeMode} from '../types/mobility';

export function useLiveVehicleClock(selectedRoute: ComputedRouteOption | null) {
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const [timeOffsetMs, setTimeOffsetMs] = useState(0);
  const [timeMode, setTimeMode] = useState<TimeMode>('now');
  const [previewClockMs, setPreviewClockMs] = useState<number | null>(null);

  const hasTransitSegments = (selectedRoute?.transitSegments.length ?? 0) > 0;
  const tracePreviewActive = timeMode === 'fast_trace';

  useEffect(() => {
    if (!hasTransitSegments && timeMode === 'fast_trace') {
      setTimeMode(timeOffsetMs === 0 ? 'now' : 'adjusted');
      setPreviewClockMs(null);
    }
  }, [hasTransitSegments, timeMode, timeOffsetMs]);

  useEffect(() => {
    const firstSeg = selectedRoute?.transitSegments[0];
    const lastSeg =
      selectedRoute?.transitSegments[selectedRoute.transitSegments.length - 1];
    const firstUpstreamOrDep =
      firstSeg?.stops[0]?.scheduledTimeMs ?? firstSeg?.departureTimeMs ?? null;
    const lastArr = lastSeg?.arrivalTimeMs ?? null;

    if (
      timeMode === 'fast_trace' &&
      firstUpstreamOrDep !== null &&
      lastArr !== null
    ) {
      setPreviewClockMs((prev) => prev ?? firstUpstreamOrDep);
    }

    const timer = window.setInterval(() => {
      if (
        timeMode === 'fast_trace' &&
        firstUpstreamOrDep !== null &&
        lastArr !== null
      ) {
        const span = Math.max(60000, lastArr - firstUpstreamOrDep);
        const stepMs = Math.max(15000, Math.round(span / 28));
        setPreviewClockMs((prev) => {
          const current = prev ?? firstUpstreamOrDep;
          const next = current + stepMs;
          return next > lastArr ? firstUpstreamOrDep : next;
        });
      } else {
        setLiveNowMs(Date.now());
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [timeMode, selectedRoute]);

  const effectiveLiveTimeMs =
    timeMode === 'fast_trace' && previewClockMs !== null
      ? previewClockMs
      : liveNowMs + timeOffsetMs;

  // Quantize adjusted departure time to the nearest minute so route queries
  // don't re-fire every second.
  const routeDepartureTimeMs =
    timeMode === 'adjusted'
      ? Math.round((liveNowMs + timeOffsetMs) / 60000) * 60000
      : null;

  const setTimeToNow = useCallback(() => {
    setTimeOffsetMs(0);
    setPreviewClockMs(null);
    setLiveNowMs(Date.now());
    setTimeMode('now');
  }, []);

  const adjustTimeByMinutes = useCallback((deltaMinutes: number) => {
    setPreviewClockMs(null);
    setLiveNowMs(Date.now());
    setTimeOffsetMs((prev) => {
      const next = prev + deltaMinutes * 60000;
      setTimeMode(next === 0 ? 'now' : 'adjusted');
      return next;
    });
  }, []);

  const setCustomDateTimeMs = useCallback((targetMs: number) => {
    if (!Number.isFinite(targetMs)) return;
    const now = Date.now();
    const diff = targetMs - now;
    setPreviewClockMs(null);
    setLiveNowMs(now);
    if (Math.abs(diff) < 30000) {
      setTimeOffsetMs(0);
      setTimeMode('now');
    } else {
      setTimeOffsetMs(diff);
      setTimeMode('adjusted');
    }
  }, []);

  const toggleTracePreview = useCallback(() => {
    setTimeMode((prev) => {
      if (prev === 'fast_trace') {
        setPreviewClockMs(null);
        setLiveNowMs(Date.now());
        return timeOffsetMs === 0 ? 'now' : 'adjusted';
      }
      const firstSeg = selectedRoute?.transitSegments[0];
      const startAt =
        firstSeg?.stops[0]?.scheduledTimeMs ??
        firstSeg?.departureTimeMs ??
        Date.now();
      setPreviewClockMs(startAt);
      return 'fast_trace';
    });
  }, [selectedRoute, timeOffsetMs]);

  const resetTracePreview = useCallback(() => {
    setPreviewClockMs(null);
    setLiveNowMs(Date.now());
    setTimeMode(timeOffsetMs === 0 ? 'now' : 'adjusted');
  }, [timeOffsetMs]);

  return {
    effectiveLiveTimeMs,
    routeDepartureTimeMs,
    timeOffsetMs,
    timeMode,
    tracePreviewActive,
    setTimeToNow,
    adjustTimeByMinutes,
    setCustomDateTimeMs,
    toggleTracePreview,
    resetTracePreview,
  };
}
