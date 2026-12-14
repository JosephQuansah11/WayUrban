import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {
  Bike,
  Bus,
  RefreshCw,
  Sparkles,
  TrainFront,
  TramFront,
} from 'lucide-react';
import {BELGIUM_MODE_SPECS} from '../constants/mobility';
import {fetchTransitModeComparisons} from '../services/routesService';
import type {
  TransitComparisonItem,
  TransitSubMode,
  TravelModeKey,
} from '../types/mobility';
import {
  formatArrivalClock,
  formatDistance,
  formatDuration,
  formatHoursDecimal,
} from '../utils/formatters';
import {rankFastestEasiestMode} from '../utils/transit';
import {SectionCard} from './ui/SectionCard';

interface TransitHoursComparisonProps {
  origin: {lat: number; lng: number} | null;
  destination: {lat: number; lng: number} | null;
  activeTravelMode: TravelModeKey;
  activeTransitSubMode: TransitSubMode;
  departureTimeMs: number | null;
  liveTimeMs: number;
  onSelectMode: (
    travelMode: TravelModeKey,
    transitSubMode: TransitSubMode
  ) => void;
}

function buildLoadingItems(): TransitComparisonItem[] {
  return BELGIUM_MODE_SPECS.map((spec) => ({
    id: spec.id,
    label: spec.label,
    operatorHint: spec.operatorHint,
    travelMode: spec.travelMode,
    transitSubMode: spec.transitSubMode,
    status: 'loading',
    durationMillis: null,
    distanceMeters: null,
    lineSummary: null,
    transferCount: 0,
  }));
}

function renderComparisonIcon(id: TransitComparisonItem['id']) {
  switch (id) {
    case 'bus':
      return <Bus className="h-4 w-4 text-[#EA580C]" />;
    case 'tram':
      return <TramFront className="h-4 w-4 text-[#9333EA]" />;
    case 'train':
      return <TrainFront className="h-4 w-4 text-[#1D4ED8]" />;
    case 'city_bike':
      return (
        <Bike className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
      );
  }
}

export const TransitHoursComparison: React.FC<TransitHoursComparisonProps> = ({
  origin,
  destination,
  activeTravelMode,
  activeTransitSubMode,
  departureTimeMs,
  liveTimeMs,
  onSelectMode,
}) => {
  const routesLib = useMapsLibrary('routes');
  const [items, setItems] = useState<TransitComparisonItem[]>([]);
  const [calcNonce, setCalcNonce] = useState(0);

  const cacheRef = useRef<Record<string, TransitComparisonItem[]>>({});
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);

  const originLat = origin?.lat ?? null;
  const originLng = origin?.lng ?? null;
  const destLat = destination?.lat ?? null;
  const destLng = destination?.lng ?? null;

  useEffect(() => {
    if (
      originLat === null ||
      originLng === null ||
      destLat === null ||
      destLng === null
    ) {
      setItems([]);
      lastFetchedKeyRef.current = null;
      inFlightKeyRef.current = null;
      return;
    }

    if (!routesLib) return;

    const depKey = departureTimeMs ?? 'now';
    const pairKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:${depKey}`;
    const fullKey = `${pairKey}:${calcNonce}`;

    if (calcNonce === 0 && cacheRef.current[pairKey]) {
      setItems(cacheRef.current[pairKey]);
      lastFetchedKeyRef.current = fullKey;
      return;
    }

    if (
      lastFetchedKeyRef.current === fullKey ||
      inFlightKeyRef.current === fullKey
    ) {
      return;
    }

    let cancelled = false;
    inFlightKeyRef.current = fullKey;
    setItems(buildLoadingItems());

    void fetchTransitModeComparisons(
      routesLib,
      {lat: originLat, lng: originLng},
      {lat: destLat, lng: destLng},
      departureTimeMs
    ).then((resolved) => {
      if (cancelled) return;
      inFlightKeyRef.current = null;
      lastFetchedKeyRef.current = fullKey;
      if (resolved.some((item) => item.status === 'ready')) {
        cacheRef.current[pairKey] = resolved;
      }
      setItems(resolved);
    });

    return () => {
      cancelled = true;
    };
  }, [routesLib, originLat, originLng, destLat, destLng, departureTimeMs, calcNonce]);

  const fastestEasiest = useMemo(() => rankFastestEasiestMode(items), [items]);

  if (!origin || !destination) {
    return null;
  }

  const isLoadingAny = items.some((i) => i.status === 'loading');

  return (
    <SectionCard
      as="section"
      ariaLabel="Belgium Transit Arrival Hours"
      className="space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            Arrival Hours by Transit
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Bus, tram, train &amp; city bike speed &amp; ease
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCalcNonce((n) => n + 1)}
          disabled={isLoadingAny}
          className="flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Refresh transit arrival hours"
        >
          <RefreshCw
            className={`h-3 w-3 ${isLoadingAny ? 'animate-spin' : ''}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {fastestEasiest && fastestEasiest.durationMillis !== null && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 dark:border-emerald-900 dark:bg-emerald-950/40">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Fastest &amp; Easiest: {fastestEasiest.label}</span>
            </div>
            <div className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatHoursDecimal(fastestEasiest.durationMillis)} ·{' '}
              {(fastestEasiest.transferCount ?? 0) === 0
                ? 'Direct'
                : `${fastestEasiest.transferCount} transfer`}
              {fastestEasiest.lineSummary
                ? ` · ${fastestEasiest.lineSummary}`
                : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onSelectMode(
                fastestEasiest.travelMode,
                fastestEasiest.transitSubMode
              )
            }
            className="min-h-[32px] shrink-0 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
          >
            Choose
          </button>
        </div>
      )}

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item) => {
          const isSelected =
            (item.travelMode === 'BICYCLING' &&
              activeTravelMode === 'BICYCLING') ||
            (item.travelMode === 'TRANSIT' &&
              activeTravelMode === 'TRANSIT' &&
              activeTransitSubMode === item.transitSubMode);

          const isBest = fastestEasiest?.id === item.id;
          const isLongBikeTrip =
            item.id === 'city_bike' &&
            item.distanceMeters !== null &&
            item.distanceMeters > 25000;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMode(item.travelMode, item.transitSubMode)}
              className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors ${
                isSelected
                  ? 'bg-blue-50/80 dark:bg-blue-950/40'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                  {renderComparisonIcon(item.id)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </span>
                    <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {item.operatorHint}
                    </span>
                    {isBest && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        · Fastest &amp; easiest
                      </span>
                    )}
                  </div>

                  {item.status === 'ready' && item.durationMillis !== null ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      <span>{formatDuration(item.durationMillis)}</span>
                      {item.distanceMeters !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatDistance(item.distanceMeters)}</span>
                        </>
                      )}
                      {item.travelMode === 'TRANSIT' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {(item.transferCount ?? 0) === 0
                              ? 'Direct'
                              : `${item.transferCount} transfer`}
                          </span>
                        </>
                      )}
                      {item.lineSummary && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {item.lineSummary}
                          </span>
                        </>
                      )}
                      {isLongBikeTrip && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 dark:text-amber-400">
                            City leg best
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {item.status === 'loading'
                        ? 'Checking arrival hours...'
                        : item.status === 'unavailable'
                          ? 'No direct service for this trip'
                          : 'Schedule unavailable'}
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 text-right">
                {item.status === 'ready' && item.durationMillis !== null ? (
                  <>
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatHoursDecimal(item.durationMillis)}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      Arr {formatArrivalClock(item.durationMillis, liveTimeMs)}
                    </div>
                  </>
                ) : (
                  <div className="font-mono text-xs tabular-nums text-slate-400">
                    -- hrs
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </SectionCard>
  );
};
