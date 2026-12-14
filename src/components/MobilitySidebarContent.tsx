import React, {useState} from 'react';
import type {RoutePreset} from '../constants/mobility';
import type {
  BusCorridor,
  BusLaneStatus,
  ComputedRouteOption,
  HazardReport,
  LayerVisibility,
  StreetViewPoint,
  TimeMode,
  TransitSubMode,
  TravelModeKey,
  VoiceLanguage,
  WorkspaceTab,
} from '../types/mobility';
import {AlertsTab} from './alerts/AlertsTab';
import {BusLanesTab} from './bus/BusLanesTab';
import {NavigateTab} from './navigation/NavigateTab';
import type {SelectedPlaceValue} from './PlaceSearchInput';
import {Bike360Tab} from './streetview/Bike360Tab';

export type {RoutePreset, WorkspaceTab};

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
  onVoteHazard: (id: string, action: 'confirm' | 'clear') => Promise<void>;
  onUpdateBusStatus: (
    id: string,
    status: BusLaneStatus,
    note?: string
  ) => Promise<void>;
  onOpenReportModal: (coords?: {lat: number; lng: number}) => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
}

export const MobilitySidebarContent: React.FC<MobilitySidebarContentProps> = (
  props
) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const selectedRoute =
    props.routes[props.selectedRouteIndex] ?? props.routes[0] ?? null;

  const handleHazardVote = async (id: string, action: 'confirm' | 'clear') => {
    setBusyId(id);
    try {
      await props.onVoteHazard(id, action);
    } finally {
      setBusyId(null);
    }
  };

  const handleBusUpdate = async (id: string, status: BusLaneStatus) => {
    setBusyId(id);
    try {
      await props.onUpdateBusStatus(id, status);
    } finally {
      setBusyId(null);
    }
  };

  if (props.activeTab === 'navigate') {
    return (
      <NavigateTab
        originText={props.originText}
        destinationText={props.destinationText}
        origin={props.origin}
        destination={props.destination}
        travelMode={props.travelMode}
        transitSubMode={props.transitSubMode}
        avoidTolls={props.avoidTolls}
        avoidHighways={props.avoidHighways}
        autoReroute={props.autoReroute}
        routes={props.routes}
        selectedRouteIndex={props.selectedRouteIndex}
        routesLoading={props.routesLoading}
        routesError={props.routesError}
        isLocating={props.isLocating}
        mapCenter={props.mapCenter}
        liveTimeMs={props.liveTimeMs}
        timeOffsetMs={props.timeOffsetMs}
        timeMode={props.timeMode}
        routeDepartureTimeMs={props.routeDepartureTimeMs}
        tracePreviewActive={props.tracePreviewActive}
        isDriving={props.isDriving}
        voiceAnnounceEnabled={props.voiceAnnounceEnabled}
        voiceLanguage={props.voiceLanguage}
        onSetTimeToNow={props.onSetTimeToNow}
        onAdjustTimeMinutes={props.onAdjustTimeMinutes}
        onSetCustomDateTimeMs={props.onSetCustomDateTimeMs}
        onToggleTracePreview={props.onToggleTracePreview}
        onResetTracePreview={props.onResetTracePreview}
        onStartDrive={props.onStartDrive}
        onStopDrive={props.onStopDrive}
        onToggleVoiceAnnounce={props.onToggleVoiceAnnounce}
        onVoiceLanguageChange={props.onVoiceLanguageChange}
        onOriginTextChange={props.onOriginTextChange}
        onDestinationTextChange={props.onDestinationTextChange}
        onOriginSelect={props.onOriginSelect}
        onDestinationSelect={props.onDestinationSelect}
        onSwapEndpoints={props.onSwapEndpoints}
        onUseMyLocation={props.onUseMyLocation}
        onTravelModeChange={props.onTravelModeChange}
        onTransitSubModeChange={props.onTransitSubModeChange}
        onSelectComparisonMode={props.onSelectComparisonMode}
        onToggleAvoidTolls={props.onToggleAvoidTolls}
        onToggleAvoidHighways={props.onToggleAvoidHighways}
        onToggleAutoReroute={props.onToggleAutoReroute}
        onRefreshRoutes={props.onRefreshRoutes}
        onSelectRouteIndex={props.onSelectRouteIndex}
        onApplyPreset={props.onApplyPreset}
        onInspect360={props.onInspect360}
        onFocusLocation={props.onFocusLocation}
      />
    );
  }

  if (props.activeTab === 'alerts') {
    return (
      <AlertsTab
        hazards={props.hazards}
        busyId={busyId}
        onVoteHazard={(id, action) => void handleHazardVote(id, action)}
        onOpenReportModal={() => props.onOpenReportModal()}
        onFocusLocation={props.onFocusLocation}
        onInspect360={props.onInspect360}
      />
    );
  }

  if (props.activeTab === 'bus') {
    return (
      <BusLanesTab
        busCorridors={props.busCorridors}
        showBusLanes={props.layers.busLanes}
        busyId={busyId}
        onToggleBusLayer={() => props.onToggleLayer('busLanes')}
        onUpdateBusStatus={(id, status) => void handleBusUpdate(id, status)}
        onFocusLocation={props.onFocusLocation}
      />
    );
  }

  return (
    <Bike360Tab
      origin={props.origin}
      destination={props.destination}
      travelMode={props.travelMode}
      selectedRoute={selectedRoute}
      hazards={props.hazards}
      layers={props.layers}
      mapCenter={props.mapCenter}
      onTravelModeChange={props.onTravelModeChange}
      onToggleLayer={props.onToggleLayer}
      onApplyPreset={props.onApplyPreset}
      onInspect360={props.onInspect360}
      onOpenReportModal={() => props.onOpenReportModal()}
    />
  );
};
