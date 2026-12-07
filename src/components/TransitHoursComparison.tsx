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
import type {
  TransitComparisonItem,
  TransitSubMode,
  TravelModeKey,
} from '../types/mobility';
import {
  checkAndDispatchQuotaError,
  formatArrivalClock,
  formatDistance,
  formatDuration,
  formatHoursDecimal,
} from '../utils/geo';

interface TransitHoursComparisonProps {
  origin: {lat: number; lng: number} | null;
  destination: {lat: number; lng: number} | null;
  activeTravelMode: TravelModeKey;
  activeTransitSubMode: TransitSubMode;
  onSelectMode: (travelMode: TravelModeKey, transitSubMode: TransitSubMode) => void;
}

interface ComparisonSpec {
  id: TransitComparisonItem['id'];
  label: string;
  operatorHint: string;
  travelMode: TravelModeKey;
  transitSubMode: TransitSubMode;
  allowedTransitModes?: google.maps.TransitModeString[];
}

const BELGIUM_MODE_SPECS: ComparisonSpec[] = [
  {
    id: 'bus',
    label: 'Bus',
    operatorHint: 'STIB · De Lijn · TEC',
    travelMode: 'TRANSIT',
    transitSubMode: 'BUS',
    allowedTransitModes: ['BUS'],
  },
  {
    id: 'tram',
    label: 'Tram',
    operatorHint: 'STIB · De Lijn Tram',
    travelMode: 'TRANSIT',
    transitSubMode: 'TRAM',
    allowedTransitModes: ['LIGHT_RAIL', 'SUBWAY'],
  },
  {
    id: 'train',
    label: 'Train',
    operatorHint: 'SNCB / NMBS Rail',
    travelMode: 'TRANSIT',
    transitSubMode: 'TRAIN',
    allowedTransitModes: ['TRAIN', 'RAIL'],
  },
  {
    id: 'city_bike',
    label: 'City Bike',
    operatorHint: 'Villo! · Velo · Blue-bike',
    travelMode: 'BICYCLING',
    transitSubMode: 'ALL',
  },
];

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

function extractTransitDetails(route: google.maps.routes.Route): {
  lineSummary: string | null;
  transferCount: number;
} {
  const lines: string[] = [];
  let transitLegCount = 0;

  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const line = step.transitDetails?.transitLine;
      if (!line) continue;
      transitLegCount += 1;
      const code = line.shortName || line.name;
      if (code && !lines.includes(code)) {
        lines.push(code);
      }
    }
  }

  return {
    lineSummary: lines.length > 0 ? lines.slice(0, 3).join(' → ') : null,
    transferCount: Math.max(0, transitLegCount - 1),
  };
}

function renderModeIcon(id: TransitComparisonItem['id']) {
  switch (id) {
    case 'bus':
      return <Bus className="h-4 w-4 text-[#EA580C]" />;
    case 'tram':
      return <TramFront className="h-4 w-4 text-[#9333EA]" />;
    case 'train':
      return <TrainFront className="h-4 w-4 text-[#1D4ED8]" />;
    case 'city_bike':
      return <Bike className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
  }
}

export const TransitHoursComparison: React.FC<TransitHoursComparisonProps> = ({
  origin,
  destination,
  activeTravelMode,
  activeTransitSubMode,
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

    const pairKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}`;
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

    const run = async () => {
      const settled = await Promise.allSettled(
        BELGIUM_MODE_SPECS.map(async (spec): Promise<TransitComparisonItem> => {
          const request: google.maps.routes.ComputeRoutesRequest = {
            origin: {lat: originLat, lng: originLng},
            destination: {lat: destLat, lng: destLng},
            travelMode: spec.travelMode,
            computeAlternativeRoutes: false,
            fields: [
              'distanceMeters',
              'durationMillis',
              'staticDurationMillis',
              'legs',
            ],
            internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
            ...(spec.allowedTransitModes
              ? {
                  transitPreference: {
                    allowedTransitModes: spec.allowedTransitModes,
                  },
                }
              : {}),
          };

          const {routes} = await routesLib.Route.computeRoutes(request);
          const first = routes?.[0];
          if (!first) {
            return {
              id: spec.id,
              label: spec.label,
              operatorHint: spec.operatorHint,
              travelMode: spec.travelMode,
              transitSubMode: spec.transitSubMode,
              status: 'unavailable',
              durationMillis: null,
              distanceMeters: null,
              lineSummary: null,
              transferCount: 0,
            };
          }

          const durationMillis =
            first.durationMillis ?? first.staticDurationMillis ?? null;
          const transitInfo =
            spec.travelMode === 'TRANSIT'
              ? extractTransitDetails(first)
              : {lineSummary: null, transferCount: 0};

          return {
            id: spec.id,
            label: spec.label,
            operatorHint: spec.operatorHint,
            travelMode: spec.travelMode,
            transitSubMode: spec.transitSubMode,
            status: durationMillis !== null ? 'ready' : 'unavailable',
            durationMillis,
            distanceMeters: first.distanceMeters ?? null,
            lineSummary: transitInfo.lineSummary,
            transferCount: transitInfo.transferCount,
          };
        })
      );

      if (cancelled) return;
      inFlightKeyRef.current = null;
      lastFetchedKeyRef.current = fullKey;

      const resolved: TransitComparisonItem[] = settled.map((res, idx) => {
        const spec = BELGIUM_MODE_SPECS[idx];
        if (res.status === 'fulfilled') {
          return res.value;
        }
        checkAndDispatchQuotaError(res.reason);
        return {
          id: spec.id,
          label: spec.label,
          operatorHint: spec.operatorHint,
          travelMode: spec.travelMode,
          transitSubMode: spec.transitSubMode,
          status: 'error',
          durationMillis: null,
          distanceMeters: null,
          lineSummary: null,
          transferCount: 0,
          errorMessage:
            res.reason instanceof Error
              ? res.reason.message
              : 'Transit lookup unavailable',
        };
      });

      const hasSuccess = resolved.some((item) => item.status === 'ready');
      if (hasSuccess) {
        cacheRef.current[pairKey] = resolved;
      }
      setItems(resolved);
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [routesLib, originLat, originLng, destLat, destLng, calcNonce]);

  const fastestEasiest = useMemo(() => {
    const ready = items.filter(
      (i) => i.status === 'ready' && i.durationMillis !== null
    );
    if (ready.length === 0) return null;
    // Rank by duration (minutes) + transfer ease penalty (6 min per transfer) + long bike distance penalty
    const scored = [...ready].sort((a, b) => {
      const aMins = (a.durationMillis ?? 0) / 60000;
      const bMins = (b.durationMillis ?? 0) / 60000;
      const aTransfers = (a.transferCount ?? 0) * 6;
      const bTransfers = (b.transferCount ?? 0) * 6;
      const aBikePenalty =
        a.id === 'city_bike' && (a.distanceMeters ?? 0) > 25000 ? 45 : 0;
      const bBikePenalty =
        b.id === 'city_bike' && (b.distanceMeters ?? 0) > 25000 ? 45 : 0;
      return aMins + aTransfers + aBikePenalty - (bMins + bTransfers + bBikePenalty);
    });
    return scored[0] ?? null;
  }, [items]);

  if (!origin || !destination) {
    return null;
  }

  const isLoadingAny = items.some((i) => i.status === 'loading');

  return (
    <section
      aria-label="Belgium Transit Arrival Hours"
      className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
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
          <RefreshCw className={`h-3 w-3 ${isLoadingAny ? 'animate-spin' : ''}`} />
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
            <div className="font-mono text-[11px] text-emerald-700 tabular-nums dark:text-emerald-400">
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
            className="min-h-[32px] shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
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
                  {renderModeIcon(item.id)}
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

                  {item.status === 'ready' && item.durationMillis !== null && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                  )}

                  {item.status === 'loading' && (
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Checking arrival hours...
                    </div>
                  )}

                  {item.status === 'unavailable' && (
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      No direct service for this trip
                    </div>
                  )}

                  {item.status === 'error' && (
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Schedule unavailable
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 text-right">
                {item.status === 'ready' && item.durationMillis !== null ? (
                  <>
                    <div className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                      {formatHoursDecimal(item.durationMillis)}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      Arr {formatArrivalClock(item.durationMillis)}
                    </div>
                  </>
                ) : (
                  <div className="font-mono text-xs text-slate-400 tabular-nums">
                    -- hrs
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
