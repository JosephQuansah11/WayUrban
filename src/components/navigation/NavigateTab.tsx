import React, {useMemo} from 'react';
import {
  ArrowUpDown,
  Bike,
  Bus,
  Car,
  Footprints,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {RoutePreset} from '../../constants/mobility';
import type {
  ComputedRouteOption,
  StreetViewPoint,
  TimeMode,
  TransitSubMode,
  TravelModeKey,
  VoiceLanguage,
} from '../../types/mobility';
import {findBestRerouteAlternative} from '../../utils/transit';
import {
  PlaceSearchInput,
  type SelectedPlaceValue,
} from '../PlaceSearchInput';
import {TransitHoursComparison} from '../TransitHoursComparison';
import {TransitLegsPanel} from '../TransitLegsPanel';
import {SegmentedControl} from '../ui/SegmentedControl';
import {RerouteBanner} from './RerouteBanner';
import {RouteOptionsList} from './RouteOptionsList';
import {RoutePresetList} from './RoutePresetList';
import {TimeAdjustControl} from './TimeAdjustControl';
import {TurnByTurnSteps} from './TurnByTurnSteps';

interface NavigateTabProps {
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
  isLocating: boolean;
  mapCenter: {lat: number; lng: number};
  liveTimeMs: number;
  timeOffsetMs: number;
  timeMode: TimeMode;
  routeDepartureTimeMs: number | null;
  tracePreviewActive: boolean;
  isDriving: boolean;
  voiceAnnounceEnabled: boolean;
  voiceLanguage: VoiceLanguage;
  onSetTimeToNow: () => void;
  onAdjustTimeMinutes: (deltaMinutes: number) => void;
  onSetCustomDateTimeMs: (targetMs: number) => void;
  onToggleTracePreview: () => void;
  onResetTracePreview: () => void;
  onStartDrive: (simulate?: boolean) => void;
  onStopDrive: () => void;
  onToggleVoiceAnnounce: () => void;
  onVoiceLanguageChange: (lang: VoiceLanguage) => void;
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
}

export const NavigateTab: React.FC<NavigateTabProps> = ({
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
  isLocating,
  mapCenter,
  liveTimeMs,
  timeOffsetMs,
  timeMode,
  routeDepartureTimeMs,
  tracePreviewActive,
  isDriving,
  voiceAnnounceEnabled,
  voiceLanguage,
  onSetTimeToNow,
  onAdjustTimeMinutes,
  onSetCustomDateTimeMs,
  onToggleTracePreview,
  onResetTracePreview,
  onStartDrive,
  onStopDrive,
  onToggleVoiceAnnounce,
  onVoiceLanguageChange,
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
}) => {
  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

  const betterAlternative = useMemo(
    () => findBestRerouteAlternative(routes, selectedRoute),
    [routes, selectedRoute]
  );

  return (
    <div className="space-y-4">
      <SegmentedControl<TravelModeKey>
        value={travelMode}
        onChange={onTravelModeChange}
        options={[
          {id: 'DRIVING', label: 'Drive', icon: <Car className="h-4 w-4" />},
          {
            id: 'BICYCLING',
            label: 'City Bike',
            icon: <Bike className="h-4 w-4" />,
            activeClassName: 'bg-emerald-600 text-white shadow-sm',
          },
          {id: 'TRANSIT', label: 'Transit', icon: <Bus className="h-4 w-4" />},
          {
            id: 'WALKING',
            label: 'Walk',
            icon: <Footprints className="h-4 w-4" />,
          },
        ]}
      />

      {travelMode === 'TRANSIT' && (
        <SegmentedControl<TransitSubMode>
          value={transitSubMode}
          onChange={onTransitSubModeChange}
          variant="bordered"
          size="sm"
          defaultActiveClassName="bg-purple-600 text-white shadow-sm"
          options={[
            {id: 'ALL', label: 'All Transit'},
            {id: 'BUS', label: 'Bus'},
            {id: 'TRAM', label: 'Tram'},
            {id: 'TRAIN', label: 'Train'},
          ]}
        />
      )}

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

      <TimeAdjustControl
        effectiveLiveTimeMs={liveTimeMs}
        timeOffsetMs={timeOffsetMs}
        timeMode={timeMode}
        onSetNow={onSetTimeToNow}
        onAdjustMinutes={onAdjustTimeMinutes}
        onSetCustomDateTimeMs={onSetCustomDateTimeMs}
      />

      {travelMode === 'DRIVING' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onToggleAutoReroute}
            className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 font-medium transition-colors ${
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
            className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 font-medium transition-colors ${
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
            className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 font-medium transition-colors ${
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

      {!origin && !destination && (
        <RoutePresetList onApplyPreset={onApplyPreset} />
      )}

      <TransitHoursComparison
        origin={origin}
        destination={destination}
        activeTravelMode={travelMode}
        activeTransitSubMode={transitSubMode}
        departureTimeMs={routeDepartureTimeMs}
        liveTimeMs={liveTimeMs}
        onSelectMode={onSelectComparisonMode}
      />

      {routesLoading && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          <span>
            Computing traffic-aware routes &amp; scanning live hazards...
          </span>
        </div>
      )}

      {routesError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {routesError}
        </div>
      )}

      {betterAlternative && selectedRoute && (
        <RerouteBanner
          currentRoute={selectedRoute}
          alternative={betterAlternative}
          onSelectAlternative={onSelectRouteIndex}
        />
      )}

      <RouteOptionsList
        routes={routes}
        selectedRouteIndex={selectedRouteIndex}
        travelMode={travelMode}
        liveTimeMs={liveTimeMs}
        isDriving={isDriving}
        onSelectRouteIndex={onSelectRouteIndex}
        onInspect360={onInspect360}
        onStartDrive={onStartDrive}
        onStopDrive={onStopDrive}
      />

      {selectedRoute && selectedRoute.transitSegments.length > 0 && (
        <TransitLegsPanel
          route={selectedRoute}
          liveTimeMs={liveTimeMs}
          tracePreviewActive={tracePreviewActive}
          onToggleTracePreview={onToggleTracePreview}
          onResetTracePreview={onResetTracePreview}
          voiceAnnounceEnabled={voiceAnnounceEnabled}
          voiceLanguage={voiceLanguage}
          onToggleVoiceAnnounce={onToggleVoiceAnnounce}
          onVoiceLanguageChange={onVoiceLanguageChange}
          onFocusLocation={onFocusLocation}
          onInspect360={onInspect360}
        />
      )}

      {selectedRoute && (
        <TurnByTurnSteps
          steps={selectedRoute.steps}
          onFocusLocation={onFocusLocation}
          onInspect360={onInspect360}
        />
      )}
    </div>
  );
};
