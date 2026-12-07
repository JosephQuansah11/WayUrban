import {useCallback, useEffect, useState} from 'react';
import type {ComputedRouteOption} from '../types/mobility';

export function useLiveVehicleClock(selectedRoute: ComputedRouteOption | null) {
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const [tracePreviewActive, setTracePreviewActive] = useState(false);
  const [previewClockMs, setPreviewClockMs] = useState<number | null>(null);

  const hasTransitSegments = (selectedRoute?.transitSegments.length ?? 0) > 0;

  useEffect(() => {
    if (!hasTransitSegments) {
      setTracePreviewActive(false);
      setPreviewClockMs(null);
      return;
    }

    const firstDep = selectedRoute?.transitSegments[0]?.departureTimeMs ?? null;
    const lastArr =
      selectedRoute?.transitSegments[selectedRoute.transitSegments.length - 1]
        ?.arrivalTimeMs ?? null;

    if (tracePreviewActive && firstDep !== null && lastArr !== null) {
      setPreviewClockMs((prev) => prev ?? firstDep);
    }

    const timer = window.setInterval(() => {
      if (tracePreviewActive && firstDep !== null && lastArr !== null) {
        const span = Math.max(60000, lastArr - firstDep);
        const stepMs = Math.max(15000, Math.round(span / 24));
        setPreviewClockMs((prev) => {
          const current = prev ?? firstDep;
          const next = current + stepMs;
          return next > lastArr ? firstDep : next;
        });
      } else {
        setLiveNowMs(Date.now());
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hasTransitSegments, tracePreviewActive, selectedRoute]);

  const effectiveLiveTimeMs =
    tracePreviewActive && previewClockMs !== null ? previewClockMs : liveNowMs;

  const toggleTracePreview = useCallback(() => {
    setTracePreviewActive((prev) => {
      if (prev) {
        setPreviewClockMs(null);
        setLiveNowMs(Date.now());
        return false;
      }
      const firstDep =
        selectedRoute?.transitSegments[0]?.departureTimeMs ?? Date.now();
      setPreviewClockMs(firstDep);
      return true;
    });
  }, [selectedRoute]);

  const resetTracePreview = useCallback(() => {
    setTracePreviewActive(false);
    setPreviewClockMs(null);
    setLiveNowMs(Date.now());
  }, []);

  return {
    effectiveLiveTimeMs,
    tracePreviewActive,
    toggleTracePreview,
    resetTracePreview,
  };
}
