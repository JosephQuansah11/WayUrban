import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  Film,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
  ShieldAlert,
  ThumbsUp,
} from 'lucide-react';
import type {
  BusCorridor,
  BusLaneStatus,
  ComputedRouteOption,
  HazardReport,
  LayerVisibility,
  StreetViewPoint,
  TransitSubMode,
  TravelModeKey,
} from '../types/mobility';
import {
  computeBearingDegrees,
  formatArrivalClock,
  formatClockTime,
  formatDistance,
  formatDuration,
  formatHoursDecimal,
  formatRelativeTime,
  HAZARD_META,
} from '../utils/geo';
import {
  PlaceSearchInput,
  type SelectedPlaceValue,
} from './PlaceSearchInput';
import {TransitHoursComparison} from './TransitHoursComparison';
import {TransitLegsPanel} from './TransitLegsPanel';

export type WorkspaceTab = 'navigate' | 'alerts' | 'bus' | 'bike360';

export interface RoutePreset {
  id: string;
  label: string;
  subtitle: string;
  mode: TravelModeKey;
  transitSubMode?: TransitSubMode;
  origin: SelectedPlaceValue;
  destination: SelectedPlaceValue;
}

export const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: 'be-brussels-antwerp',
    label: 'Brussels Midi → Antwerp Central',
    subtitle: 'SNCB Train · Bus · City Bike Hours Comparison',
    mode: 'TRANSIT',
    transitSubMode: 'TRAIN',
    origin: {
      label: 'Brussels-South (Bruxelles-Midi)',
      address: 'Avenue Fonsny 47B, 1060 Brussels, Belgium',
      lat: 50.8357,
      lng: 4.3365,
    },
    destination: {
      label: 'Antwerpen-Centraal',
      address: 'Koningin Astridplein 27, 2018 Antwerpen, Belgium',
      lat: 51.2172,
      lng: 4.4211,
    },
  },
  {
    id: 'be-brussels-atomium',
    label: 'Brussels Grand-Place → Atomium',
    subtitle: 'STIB Tram & Bus · Villo! City Bike 360°',
    mode: 'TRANSIT',
    transitSubMode: 'TRAM',
    origin: {
      label: 'Grand-Place / Grote Markt, Brussels',
      address: 'Grote Markt, 1000 Brussels, Belgium',
      lat: 50.8467,
      lng: 4.3525,
    },
    destination: {
      label: 'Atomium, Brussels',
      address: "Square de l'Atomium, 1020 Brussels, Belgium",
      lat: 50.8949,
      lng: 4.3415,
    },
  },
  {
    id: 'be-ghent-bike-360',
    label: 'Ghent Sint-Pieters → Korenmarkt',
    subtitle: 'City Bike 360° Tour & De Lijn Tram Spine',
    mode: 'BICYCLING',
    origin: {
      label: 'Gent-Sint-Pieters Station',
      address: 'Koningin Maria Hendrikaplein 1, 9000 Gent, Belgium',
      lat: 51.0359,
      lng: 3.7107,
    },
    destination: {
      label: 'Korenmarkt, Ghent',
      address: 'Korenmarkt, 9000 Gent, Belgium',
      lat: 51.0543,
      lng: 3.7218,
    },
  },
];

interface MobilitySidebarContentProps {
  activeTab: WorkspaceTab;
  originText: string;
  destinationText: string;
  origin: SelectedPlaceValue | null;
  destination: SelectedPlaceValue | null;
  travelMode: TravelModeKey;
  transitSubMode: TransitSubMode;
  avoidTolls: boolean;
  avoidHighways: boolean;
  autoReroute: boolean;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  routesLoading: boolean;
  routesError: string | null;
  hazards: HazardReport[];
  busCorridors: BusCorridor[];
  layers: LayerVisibility;
  isLocating: boolean;
  mapCenter: {lat: number; lng: number};
  liveTimeMs: number;
  tracePreviewActive: boolean;
  voiceAnnounceEnabled: boolean;
  onToggleTracePreview: () => void;
  onResetTracePreview: () => void;
  onToggleVoiceAnnounce: () => void;
  onOriginTextChange: (val: string) => void;
  onDestinationTextChange: (val: string) => void;
  onOriginSelect: (place: SelectedPlaceValue) => void;
  onDestinationSelect: (place: SelectedPlaceValue) => void;
  onSwapEndpoints: () => void;
  onUseMyLocation: () => void;
  onTravelModeChange: (mode: TravelModeKey) => void;
  onTransitSubModeChange: (sub: TransitSubMode) => void;
  onSelectComparisonMode: (mode: TravelModeKey, sub: TransitSubMode) => void;
  onToggleAvoidTolls: () => void;
  onToggleAvoidHighways: () => void;
  onToggleAutoReroute: () => void;
  onRefreshRoutes: () => void;
  onSelectRouteIndex: (idx: number) => void;
  onApplyPreset: (preset: RoutePreset) => void;
  onInspect360: (pt: StreetViewPoint) => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onVoteHazard: (id: string, action: 'confirm' | 'clear') => Promise<void>;
  onUpdateBusStatus: (
    id: string,
    status: BusLaneStatus,
    note?: string
  ) => Promise<void>;
  onOpenReportModal: (coords?: {lat: number; lng: number}) => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
}

export const MobilitySidebarContent: React.FC<MobilitySidebarContentProps> = ({
  activeTab,
  originText,
  destinationText,
  origin,
  destination,
  travelMode,
  transitSubMode,
  avoidTolls,
  avoidHighways,
  autoReroute,
  routes,
  selectedRouteIndex,
  routesLoading,
  routesError,
  hazards,
  busCorridors,
  layers,
  isLocating,
  mapCenter,
  liveTimeMs,
  tracePreviewActive,
  voiceAnnounceEnabled,
  onToggleTracePreview,
  onResetTracePreview,
  onToggleVoiceAnnounce,
  onOriginTextChange,
  onDestinationTextChange,
  onOriginSelect,
  onDestinationSelect,
  onSwapEndpoints,
  onUseMyLocation,
  onTravelModeChange,
  onTransitSubModeChange,
  onSelectComparisonMode,
  onToggleAvoidTolls,
  onToggleAvoidHighways,
  onToggleAutoReroute,
  onRefreshRoutes,
  onSelectRouteIndex,
  onApplyPreset,
  onInspect360,
  onFocusLocation,
  onVoteHazard,
  onUpdateBusStatus,
  onOpenReportModal,
  onToggleLayer,
}) => {
  const [alertFilter, setAlertFilter] = useState<
    'all' | 'general' | 'bus_lane' | 'bike_lane'
  >('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

  // Find better congestion/hazard-avoiding alternative if available
  const betterAlternative = useMemo(() => {
    if (!selectedRoute || routes.length < 2) return null;
    const candidates = routes.filter((r) => r.index !== selectedRoute.index);
    if (candidates.length === 0) return null;
    const bestAlt = [...candidates].sort(
      (a, b) => a.congestionScore - b.congestionScore
    )[0];

    const savesHazard =
      selectedRoute.hazardsNearby.length > bestAlt.hazardsNearby.length;
    const savesTime =
      selectedRoute.durationMillis - bestAlt.durationMillis >= 60000;

    if (
      bestAlt.congestionScore < selectedRoute.congestionScore &&
      (savesHazard || savesTime)
    ) {
      return bestAlt;
    }
    return null;
  }, [routes, selectedRoute]);

  const filteredHazards = useMemo(() => {
    if (alertFilter === 'all') return hazards;
    return hazards.filter((h) => h.laneAffected === alertFilter);
  }, [hazards, alertFilter]);

  const bikeHazards = useMemo(
    () =>
      hazards.filter(
        (h) =>
          h.laneAffected === 'bike_lane' ||
          h.type === 'bike_hazard' ||
          h.type === 'pothole'
      ),
    [hazards]
  );

  const handleHazardVote = async (id: string, action: 'confirm' | 'clear') => {
    setBusyId(id);
    try {
      await onVoteHazard(id, action);
    } finally {
      setBusyId(null);
    }
  };

  const handleBusUpdate = async (id: string, status: BusLaneStatus) => {
    setBusyId(id);
    try {
      await onUpdateBusStatus(id, status);
    } finally {
      setBusyId(null);
    }
  };

  if (activeTab === 'navigate') {
    return (
      <div className="space-y-4">
        {/* Travel Mode Segmented Selector */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          {(
            [
              {mode: 'DRIVING', label: 'Drive', icon: <Car className="h-4 w-4" />},
              {
                mode: 'BICYCLING',
                label: 'City Bike',
                icon: <Bike className="h-4 w-4" />,
              },
              {
                mode: 'TRANSIT',
                label: 'Transit',
                icon: <Bus className="h-4 w-4" />,
              },
              {
                mode: 'WALKING',
                label: 'Walk',
                icon: <Footprints className="h-4 w-4" />,
              },
            ] as const
          ).map((item) => {
            const active = travelMode === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => onTravelModeChange(item.mode)}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? item.mode === 'BICYCLING'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Belgian Public Transit Filter (Bus / Tram / Train) */}
        {travelMode === 'TRANSIT' && (
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                {id: 'ALL', label: 'All Transit'},
                {id: 'BUS', label: 'Bus'},
                {id: 'TRAM', label: 'Tram'},
                {id: 'TRAIN', label: 'Train'},
              ] as const
            ).map((sub) => {
              const active = transitSubMode === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onTransitSubModeChange(sub.id)}
                  className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  {sub.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Origin & Destination Inputs */}
        <div className="relative space-y-2">
          <PlaceSearchInput
            placeholder="Start point or GPS"
            value={originText}
            onTextChange={onOriginTextChange}
            onPlaceSelected={onOriginSelect}
            onUseMyLocation={onUseMyLocation}
            isLocating={isLocating}
            locationBias={mapCenter}
            accentDotClass="bg-blue-600"
          />

          <div className="flex items-center justify-between gap-2">
            <PlaceSearchInput
              placeholder="Where to? Search destination"
              value={destinationText}
              onTextChange={onDestinationTextChange}
              onPlaceSelected={onDestinationSelect}
              locationBias={origin ?? mapCenter}
              accentDotClass="bg-slate-900 dark:bg-slate-100"
            />
            <button
              type="button"
              onClick={onSwapEndpoints}
              title="Swap origin and destination"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Swap origin and destination"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Driving Routing Options */}
        {travelMode === 'DRIVING' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onToggleAutoReroute}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                autoReroute
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
              }`}
            >
              Auto-reroute: {autoReroute ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={onToggleAvoidTolls}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                avoidTolls
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
              }`}
            >
              Avoid tolls
            </button>
            <button
              type="button"
              onClick={onToggleAvoidHighways}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                avoidHighways
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
              }`}
            >
              Avoid highways
            </button>
            {origin && destination && (
              <button
                type="button"
                onClick={onRefreshRoutes}
                disabled={routesLoading}
                className="ml-auto flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${routesLoading ? 'animate-spin' : ''}`}
                />
                <span>Recheck</span>
              </button>
            )}
          </div>
        )}

        {/* Quick Mobility Presets when no route or for instant testing */}
        {!origin && !destination && (
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Quick Belgium Mobility Routes
            </div>
            <div className="space-y-2">
              {ROUTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500 dark:hover:bg-slate-800/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {preset.label}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {preset.subtitle}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Multi-Transit Hours Comparison (Bus, Tram, Train, City Bike) */}
        <TransitHoursComparison
          origin={origin}
          destination={destination}
          activeTravelMode={travelMode}
          activeTransitSubMode={transitSubMode}
          onSelectMode={onSelectComparisonMode}
        />

        {/* Loading State */}
        {routesLoading && (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>Computing traffic-aware routes &amp; scanning live hazards...</span>
          </div>
        )}

        {/* Error State */}
        {routesError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            {routesError}
          </div>
        )}

        {/* Congestion-Based Reroute Recommendation Banner */}
        {betterAlternative && selectedRoute && (
          <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-800 dark:bg-amber-950/50">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                  Congestion Reroute Available
                </div>
                <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                  {selectedRoute.hazardsNearby.length >
                  betterAlternative.hazardsNearby.length
                    ? `Current route passes ${selectedRoute.hazardsNearby.length} active hazard(s). `
                    : 'Heavy live traffic detected ahead. '}
                  Switch to {betterAlternative.summaryLabel} (
                  {formatHoursDecimal(betterAlternative.durationMillis)} ·{' '}
                  {formatDuration(betterAlternative.durationMillis)} ·{' '}
                  {betterAlternative.hazardsNearby.length} hazards).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectRouteIndex(betterAlternative.index)}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Switch to {betterAlternative.summaryLabel}</span>
            </button>
          </div>
        )}

        {/* Computed Routes Comparison */}
        {routes.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Route Options ({routes.length})</span>
              {selectedRoute?.steps[0] && (
                <button
                  type="button"
                  onClick={() => {
                    const first = selectedRoute.steps[0];
                    const heading = computeBearingDegrees(
                      first.startLocation,
                      first.endLocation
                    );
                    onInspect360({
                      lat: first.startLocation.lat,
                      lng: first.startLocation.lng,
                      heading,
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
                          {routes.length > 1 &&
                            route.congestionScore ===
                              Math.min(...routes.map((r) => r.congestionScore)) && (
                              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                · Fastest &amp; easiest
                              </span>
                            )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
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
                      <div className="text-right shrink-0">
                        <div className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                          {formatHoursDecimal(route.durationMillis)}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {formatDuration(route.durationMillis)} · Arr{' '}
                          {formatArrivalClock(route.durationMillis)}
                        </div>
                      </div>
                    </button>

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
        )}

        {/* Color-Coded Transit Legs, Live Vehicle Trace & Last Stop Announcement */}
        {selectedRoute && selectedRoute.transitSegments.length > 0 && (
          <TransitLegsPanel
            route={selectedRoute}
            liveTimeMs={liveTimeMs}
            tracePreviewActive={tracePreviewActive}
            onToggleTracePreview={onToggleTracePreview}
            onResetTracePreview={onResetTracePreview}
            voiceAnnounceEnabled={voiceAnnounceEnabled}
            onToggleVoiceAnnounce={onToggleVoiceAnnounce}
            onFocusLocation={onFocusLocation}
            onInspect360={onInspect360}
          />
        )}

        {/* Turn-by-Turn Steps with 360° Preview on Each Step */}
        {selectedRoute && selectedRoute.steps.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Turn-by-Turn ({selectedRoute.steps.length} steps)</span>
              <span className="text-[11px] font-normal">
                Tap 360° to inspect any turn
              </span>
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {selectedRoute.steps.map((step, idx) => (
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
                        {step.transit.vehicleLabel} {step.transit.lineCode} ·
                        Arrives {formatClockTime(step.transit.departureTimeMs)}{' '}
                        · {step.transit.isLastTransitLeg ? 'Last Stop: ' : 'Get off: '}
                        {step.transit.arrivalStopName || 'Stop'} (
                        {formatClockTime(step.transit.arrivalTimeMs)})
                      </div>
                    )}
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                    onClick={() => {
                      const heading = computeBearingDegrees(
                        step.startLocation,
                        step.endLocation
                      );
                      onInspect360({
                        lat: step.startLocation.lat,
                        lng: step.startLocation.lng,
                        heading,
                        label: step.instruction,
                        stepIndex: idx,
                      });
                    }}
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
        )}
      </div>
    );
  }

  if (activeTab === 'alerts') {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Traffic & Hazard Feed
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hazards.length} active community alerts synced across devices
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenReportModal()}
            className="min-h-[38px] rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            + Report
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          {(
            [
              {id: 'all', label: 'All'},
              {id: 'general', label: 'Roads'},
              {id: 'bus_lane', label: 'Bus'},
              {id: 'bike_lane', label: 'Bike'},
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setAlertFilter(f.id)}
              className={`min-h-[34px] rounded-lg px-2 text-xs font-medium transition-colors ${
                alertFilter === f.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredHazards.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            No active hazards reported in this lane filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredHazards.map((hazard) => {
              const meta = HAZARD_META[hazard.type];
              return (
                <article
                  key={hazard.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className="font-semibold"
                          style={{color: meta.color}}
                        >
                          {meta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{hazard.severity}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatRelativeTime(hazard.createdAt)}
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {hazard.title}
                      </h4>
                    </div>
                  </div>

                  {hazard.description && (
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {hazard.description}
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{hazard.address}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">{hazard.confirmations} confirmed</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={busyId === hazard.id}
                      onClick={() => void handleHazardVote(hazard.id, 'confirm')}
                      className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>Confirm</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === hazard.id}
                      onClick={() => void handleHazardVote(hazard.id, 'clear')}
                      className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Cleared</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onFocusLocation({
                          lat: hazard.lat,
                          lng: hazard.lng,
                          zoom: 16,
                        })
                      }
                      className="ml-auto min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950"
                    >
                      Locate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onInspect360({
                          lat: hazard.lat,
                          lng: hazard.lng,
                          label: hazard.title,
                        })
                      }
                      className="flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>360°</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'bus') {
    const clearCount = busCorridors.filter((c) => c.status === 'clear').length;
    const delayedCount = busCorridors.length - clearCount;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bus Priority Lane Monitor
            </h3>
            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {clearCount} clear · {delayedCount} impacted corridors
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleLayer('busLanes')}
            className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
              layers.busLanes
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
            }`}
          >
            {layers.busLanes ? 'Corridors Shown' : 'Show Corridors'}
          </button>
        </div>

        <div className="space-y-3">
          {busCorridors.map((corridor) => {
            const statusText =
              corridor.status === 'blocked'
                ? 'Obstructed'
                : corridor.status === 'moderate'
                  ? 'Slow Flow'
                  : 'Clear Flow';
            const statusColor =
              corridor.status === 'blocked'
                ? 'text-red-600 dark:text-red-400'
                : corridor.status === 'moderate'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400';

            return (
              <article
                key={corridor.id}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-semibold ${statusColor}`}>
                        {statusText}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Routes {corridor.routeCodes.join(', ')}
                      </span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {corridor.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const mid =
                        corridor.path[Math.floor(corridor.path.length / 2)];
                      if (mid) {
                        onFocusLocation({lat: mid.lat, lng: mid.lng, zoom: 15});
                      }
                    }}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950 whitespace-nowrap shrink-0"
                  >
                    Focus
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-300">
                  <span>{corridor.avgSpeedKmh} km/h avg</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {corridor.delayMinutes > 0
                      ? `+${corridor.delayMinutes} min delay`
                      : 'On schedule'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {corridor.activeNote}
                </p>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{corridor.enforcementHours}</span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={busyId === corridor.id}
                    onClick={() => void handleBusUpdate(corridor.id, 'clear')}
                    className={`min-h-[36px] rounded-lg border px-2 text-xs font-medium transition-colors ${
                      corridor.status === 'clear'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    Mark Clear
                  </button>
                  <button
                    type="button"
                    disabled={busyId === corridor.id}
                    onClick={() => void handleBusUpdate(corridor.id, 'moderate')}
                    className={`min-h-[36px] rounded-lg border px-2 text-xs font-medium transition-colors ${
                      corridor.status === 'moderate'
                        ? 'border-amber-600 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    Slow Queue
                  </button>
                  <button
                    type="button"
                    disabled={busyId === corridor.id}
                    onClick={() => void handleBusUpdate(corridor.id, 'blocked')}
                    className={`min-h-[36px] rounded-lg border px-2 text-xs font-medium transition-colors ${
                      corridor.status === 'blocked'
                        ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    Blocked
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // Bike 360° Explorer Tab
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Compass className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bike Routes & 360° Street Preview
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Inspect protected bike lanes, curb cuts, and intersections in 360° before you ride. Tap any street on the map or launch the guided bike route tour.
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (travelMode !== 'BICYCLING') {
                onTravelModeChange('BICYCLING');
              }
              if (!layers.bicycling) {
                onToggleLayer('bicycling');
              }
              if (selectedRoute && selectedRoute.steps.length > 0) {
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
              } else {
                onInspect360({
                  lat: mapCenter.lat,
                  lng: mapCenter.lng,
                  heading: 0,
                  label: 'Current Map Focus',
                });
              }
            }}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Eye className="h-4 w-4" />
            <span>
              {selectedRoute && selectedRoute.steps.length > 0
                ? 'Play 360° Trip Video'
                : 'Open 360° at Map Center'}
            </span>
          </button>
          {!origin && !destination && (
            <button
              type="button"
              onClick={() => onApplyPreset(ROUTE_PRESETS[2])}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-300 whitespace-nowrap"
            >
              <RouteIcon className="h-3.5 w-3.5" />
              <span>Demo Bike Route</span>
            </button>
          )}
        </div>
      </div>

      {/* Bike Layer Legend */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Google Bike Network Layer
          </span>
          <button
            type="button"
            onClick={() => onToggleLayer('bicycling')}
            className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {layers.bicycling ? 'Visible' : 'Enable Layer'}
          </button>
        </div>
        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <span className="h-1.5 w-6 rounded-full bg-emerald-800" aria-hidden="true" />
            <span>Dedicated car-free bike trails & paths</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-1.5 w-6 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Streets with dedicated bike lanes</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-1.5 w-6 border-b-2 border-dashed border-emerald-600" aria-hidden="true" />
            <span>Bicycle-friendly shared streets</span>
          </div>
        </div>
      </div>

      {/* Active Bike Lane Hazards */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>Active Bikeway Hazards ({bikeHazards.length})</span>
          <button
            type="button"
            onClick={() => onOpenReportModal()}
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Report Bike Hazard
          </button>
        </div>
        {bikeHazards.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            All monitored bikeways are currently clear.
          </div>
        ) : (
          <div className="space-y-2">
            {bikeHazards.map((hz) => (
              <div
                key={hz.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {hz.title}
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {hz.address} · {formatRelativeTime(hz.createdAt)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onInspect360({
                      lat: hz.lat,
                      lng: hz.lng,
                      label: hz.title,
                    })
                  }
                  className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>360°</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
