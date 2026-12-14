import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  type MapCameraChangedEvent,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {AlertTriangle, Bus, Compass, Navigation} from 'lucide-react';
import {AuthModal} from './components/auth/AuthModal';
import {BusCorridorsOverlay} from './components/BusCorridorsOverlay';
import {DriveHudOverlay} from './components/drive/DriveHudOverlay';
import {DriveMapOverlay} from './components/drive/DriveMapOverlay';
import {HazardMarkersLayer} from './components/HazardMarkersLayer';
import {HazardReportModal} from './components/HazardReportModal';
import {AppHeader} from './components/layout/AppHeader';
import {LiveAlertToast} from './components/layout/LiveAlertToast';
import {MapQuickControls} from './components/layout/MapQuickControls';
import {MobileBottomSheet} from './components/layout/MobileBottomSheet';
import {QuotaBanner} from './components/layout/QuotaBanner';
import {MapCameraSync} from './components/map/MapCameraSync';
import {MapLayersController} from './components/MapLayersController';
import {
  MobilitySidebarContent,
  type RoutePreset,
  type WorkspaceTab,
} from './components/MobilitySidebarContent';
import type {SelectedPlaceValue} from './components/PlaceSearchInput';
import {OfflineIndicator} from './components/pwa/OfflineIndicator';
import {RoutesController} from './components/RoutesController';
import {StreetView360Panel} from './components/StreetView360Panel';
import {TransitStopsOverlay} from './components/TransitStopsOverlay';
import {DEFAULT_CENTER} from './constants/mobility';
import {useDarkTheme} from './hooks/useDarkTheme';
import {useDriveMode} from './hooks/useDriveMode';
import {useGeolocation} from './hooks/useGeolocation';
import {useGoogleAuth} from './hooks/useGoogleAuth';
import {useLiveVehicleClock} from './hooks/useLiveVehicleClock';
import {useMobilityStream} from './hooks/useMobilityStream';
import {useQuotaMonitor} from './hooks/useQuotaMonitor';
import type {
  BusCorridor,
  CameraFocusCommand,
  ComputedRouteOption,
  HazardReport,
  LayerVisibility,
  StreetViewPoint,
  TransitSubMode,
  TravelModeKey,
  VoiceLanguage,
} from './types/mobility';
import {stopAnnouncementPlayback} from './services/routesService';
import {findBestRerouteAlternative} from './utils/transit';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

export default function App() {
  const quotaExceeded = useQuotaMonitor();
  const {isDark, toggleDark} = useDarkTheme(false);
  const auth = useGoogleAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mapsLoadError, setMapsLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('navigate');
  const [mobileSheetState, setMobileSheetState] = useState<
    'collapsed' | 'half' | 'expanded'
  >('half');

  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [cameraFocus, setCameraFocus] = useState<CameraFocusCommand | null>(
    null
  );

  // Route & Navigation State
  const [originText, setOriginText] = useState('');
  const [destinationText, setDestinationText] = useState('');
  const [origin, setOrigin] = useState<SelectedPlaceValue | null>(null);
  const [destination, setDestination] = useState<SelectedPlaceValue | null>(
    null
  );
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [transitSubMode, setTransitSubMode] = useState<TransitSubMode>('ALL');
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [avoidHighways, setAvoidHighways] = useState(false);
  const [autoReroute, setAutoReroute] = useState(true);
  const [routes, setRoutes] = useState<ComputedRouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routesLoading, setRoutesLoading] = useState(false);
  const [routesError, setRoutesError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Layers & Overlays
  const [layers, setLayers] = useState<LayerVisibility>({
    traffic: true,
    transit: false,
    bicycling: false,
    busLanes: true,
    hazards: true,
  });

  const [streetViewPoint, setStreetViewPoint] =
    useState<StreetViewPoint | null>(null);
  const [click360Mode, setClick360Mode] = useState(false);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);

  // Hazard & Bus Corridor Interactions
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(
    null
  );
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportCoords, setReportCoords] = useState(DEFAULT_CENTER);
  const [voiceAnnounceEnabled, setVoiceAnnounceEnabled] = useState(true);
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>(() => {
    if (typeof window === 'undefined') return 'en';
    return window.localStorage.getItem('wayflow-voice-language') === 'tw'
      ? 'tw'
      : 'en';
  });

  const handleVoiceLanguageChange = useCallback((lang: VoiceLanguage) => {
    setVoiceLanguage(lang);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('wayflow-voice-language', lang);
    }
  }, []);

  const autoReroutedKeyRef = useRef<string | null>(null);

  const {
    hazards,
    busCorridors,
    liveAlert,
    dismissLiveAlert,
    reportHazard,
    voteHazard,
    updateBusCorridorStatus,
  } = useMobilityStream();

  const focusLocation = useCallback(
    (coords: {lat: number; lng: number; zoom?: number}) => {
      setCameraFocus({
        lat: coords.lat,
        lng: coords.lng,
        zoom: coords.zoom,
        nonce: Date.now(),
      });
    },
    []
  );

  const handleLocated = useCallback(
    (coords: {lat: number; lng: number}, place: SelectedPlaceValue) => {
      setOrigin(place);
      setOriginText(place.label);
      focusLocation({...coords, zoom: 15});
    },
    [focusLocation]
  );

  const {userCoords, isLocating, geoNotice, locateUser, dismissGeoNotice} =
    useGeolocation(handleLocated);

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

  const {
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
  } = useLiveVehicleClock(selectedRoute);

  const {
    isDriving,
    isSimulating,
    followCamera,
    driverPosition,
    driverHeading,
    driverSpeedKmh,
    aheadState,
    driveError,
    setFollowCamera,
    startDrive,
    stopDrive,
    toggleSimulation,
  } = useDriveMode({
    selectedRoute,
    travelMode,
    initialUserCoords: userCoords,
    voiceAnnounceEnabled,
    voiceLanguage,
  });

  useEffect(() => {
    if (!liveAlert) return;
    const t = window.setTimeout(() => dismissLiveAlert(), 6000);
    return () => window.clearTimeout(t);
  }, [liveAlert, dismissLiveAlert]);

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    setMapCenter({
      lat: ev.detail.center.lat,
      lng: ev.detail.center.lng,
    });
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({...prev, [key]: !prev[key]}));
  }, []);

  const handleTravelModeChange = useCallback((mode: TravelModeKey) => {
    setTravelMode(mode);
    setSelectedRouteIndex(0);
    setLayers((prev) => ({
      ...prev,
      traffic: mode === 'DRIVING' ? true : prev.traffic,
      bicycling: mode === 'BICYCLING' ? true : prev.bicycling,
      transit: mode === 'TRANSIT' ? true : prev.transit,
    }));
    if (mode !== 'BICYCLING') {
      setClick360Mode(false);
    }
  }, []);

  const handleSwapEndpoints = useCallback(() => {
    setOrigin(destination);
    setOriginText(destinationText);
    setDestination(origin);
    setDestinationText(originText);
    setSelectedRouteIndex(0);
  }, [origin, originText, destination, destinationText]);

  const handleApplyPreset = useCallback(
    (preset: RoutePreset) => {
      setOrigin(preset.origin);
      setOriginText(preset.origin.label);
      setDestination(preset.destination);
      setDestinationText(preset.destination.label);
      setTransitSubMode(preset.transitSubMode ?? 'ALL');
      handleTravelModeChange(preset.mode);
      setSelectedRouteIndex(0);
      autoReroutedKeyRef.current = null;
    },
    [handleTravelModeChange]
  );

  const handleSelectComparisonMode = useCallback(
    (mode: TravelModeKey, sub: TransitSubMode) => {
      setTransitSubMode(sub);
      handleTravelModeChange(mode);
      setSelectedRouteIndex(0);
    },
    [handleTravelModeChange]
  );

  const handleRoutesComputed = useCallback(
    (computed: ComputedRouteOption[]) => {
      setRoutes(computed);
      if (computed.length === 0) {
        setSelectedRouteIndex(0);
        return;
      }

      if (autoReroute && computed.length > 1) {
        const key = `${origin?.lat},${origin?.lng}->${destination?.lat},${destination?.lng}:${travelMode}`;
        if (autoReroutedKeyRef.current !== key) {
          autoReroutedKeyRef.current = key;
          const bestAlt = findBestRerouteAlternative(computed, computed[0]);
          if (bestAlt) {
            setSelectedRouteIndex(bestAlt.index);
            return;
          }
        }
      }

      setSelectedRouteIndex((prev) => (prev < computed.length ? prev : 0));
    },
    [
      autoReroute,
      origin?.lat,
      origin?.lng,
      destination?.lat,
      destination?.lng,
      travelMode,
    ]
  );

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;

      if (click360Mode || activeTab === 'bike360') {
        setStreetViewPoint({
          lat: latLng.lat,
          lng: latLng.lng,
          heading: 0,
          label: 'Street View 360° Inspection',
        });
      }
    },
    [click360Mode, activeTab]
  );

  const handleOpenReportModal = useCallback(
    (coords?: {lat: number; lng: number}) => {
      setReportCoords(coords ?? userCoords ?? mapCenter);
      setReportModalOpen(true);
    },
    [userCoords, mapCenter]
  );

  const handleInspect360 = useCallback((pt: StreetViewPoint) => {
    setStreetViewPoint(pt);
    setCameraFocus({
      lat: pt.lat,
      lng: pt.lng,
      zoom: pt.frameIndex !== undefined && !pt.autoplay ? undefined : 16,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectCorridor = useCallback(
    (corridor: BusCorridor) => {
      setSelectedCorridorId(corridor.id);
      setActiveTab('bus');
      setMobileSheetState('half');
      const mid = corridor.path[Math.floor(corridor.path.length / 2)];
      if (mid) focusLocation({...mid, zoom: 15});
    },
    [focusLocation]
  );

  const handleSelectHazard = useCallback((hazard: HazardReport | null) => {
    setSelectedHazardId(hazard ? hazard.id : null);
  }, []);

  const sidebarContent = (
    <MobilitySidebarContent
      activeTab={activeTab}
      originText={originText}
      destinationText={destinationText}
      origin={origin}
      destination={destination}
      travelMode={travelMode}
      transitSubMode={transitSubMode}
      avoidTolls={avoidTolls}
      avoidHighways={avoidHighways}
      autoReroute={autoReroute}
      routes={routes}
      selectedRouteIndex={selectedRouteIndex}
      routesLoading={routesLoading}
      routesError={routesError}
      hazards={hazards}
      busCorridors={busCorridors}
      layers={layers}
      isLocating={isLocating}
      mapCenter={mapCenter}
      liveTimeMs={effectiveLiveTimeMs}
      timeOffsetMs={timeOffsetMs}
      timeMode={timeMode}
      routeDepartureTimeMs={routeDepartureTimeMs}
      tracePreviewActive={tracePreviewActive}
      isDriving={isDriving}
      voiceAnnounceEnabled={voiceAnnounceEnabled}
      voiceLanguage={voiceLanguage}
      onSetTimeToNow={setTimeToNow}
      onAdjustTimeMinutes={adjustTimeByMinutes}
      onSetCustomDateTimeMs={setCustomDateTimeMs}
      onToggleTracePreview={toggleTracePreview}
      onResetTracePreview={resetTracePreview}
      onStartDrive={startDrive}
      onStopDrive={stopDrive}
      onToggleVoiceAnnounce={() =>
        setVoiceAnnounceEnabled((prev) => {
          if (prev) stopAnnouncementPlayback();
          return !prev;
        })
      }
      onVoiceLanguageChange={handleVoiceLanguageChange}
      onOriginTextChange={setOriginText}
      onDestinationTextChange={setDestinationText}
      onOriginSelect={(place) => {
        setOrigin(place);
        focusLocation({lat: place.lat, lng: place.lng, zoom: 14});
      }}
      onDestinationSelect={setDestination}
      onSwapEndpoints={handleSwapEndpoints}
      onUseMyLocation={locateUser}
      onTravelModeChange={handleTravelModeChange}
      onTransitSubModeChange={(sub) => {
        setTransitSubMode(sub);
        setSelectedRouteIndex(0);
      }}
      onSelectComparisonMode={handleSelectComparisonMode}
      onToggleAvoidTolls={() => setAvoidTolls((v) => !v)}
      onToggleAvoidHighways={() => setAvoidHighways((v) => !v)}
      onToggleAutoReroute={() => setAutoReroute((v) => !v)}
      onRefreshRoutes={() => setRefreshNonce((n) => n + 1)}
      onSelectRouteIndex={setSelectedRouteIndex}
      onApplyPreset={handleApplyPreset}
      onInspect360={handleInspect360}
      onFocusLocation={focusLocation}
      onVoteHazard={voteHazard}
      onUpdateBusStatus={updateBusCorridorStatus}
      onOpenReportModal={handleOpenReportModal}
      onToggleLayer={handleToggleLayer}
    />
  );

  const desktopTabs: ReadonlyArray<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {id: 'navigate', label: 'Navigate', icon: <Navigation className="h-4 w-4" />},
    {
      id: 'alerts',
      label: `Alerts (${hazards.length})`,
      icon: <AlertTriangle className="h-4 w-4" />,
    },
    {id: 'bus', label: 'Bus Lanes', icon: <Bus className="h-4 w-4" />},
    {id: 'bike360', label: 'Bike 360°', icon: <Compass className="h-4 w-4" />},
  ];

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={['places', 'routes', 'marker', 'streetView']}
      language="en"
      region="BE"
      onError={() =>
        setMapsLoadError(
          'Google Maps failed to load. Check VITE_GOOGLE_MAPS_API_KEY, enabled APIs (Maps JS, Places, Routes, Street View), and billing/referrer restrictions.'
        )
      }
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <QuotaBanner visible={quotaExceeded} />

        {(!GOOGLE_MAPS_API_KEY || mapsLoadError) && (
          <div className="z-50 border-b border-red-200 bg-red-50 px-4 py-2 text-center text-xs text-red-900 dark:border-red-900 dark:bg-red-950/70 dark:text-red-200">
            {mapsLoadError ||
              'VITE_GOOGLE_MAPS_API_KEY is missing in .env — Google Maps cannot initialize without an API key.'}
          </div>
        )}

        <AppHeader
          layers={layers}
          hazardCount={hazards.length}
          isDark={isDark}
          user={auth.user}
          onToggleLayer={handleToggleLayer}
          onToggleDark={toggleDark}
          onOpenReportModal={() => handleOpenReportModal()}
          onOpenAuthModal={() => setAuthModalOpen(true)}
        />

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <aside className="hidden w-[390px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex xl:w-[420px] dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800">
              {desktopTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 py-2 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                        : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex-1 overflow-y-auto p-4">{sidebarContent}</div>
          </aside>

          <main className="relative h-full min-w-0 flex-1">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={DEFAULT_CENTER}
              defaultZoom={13}
              gestureHandling="greedy"
              disableDefaultUI={false}
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={false}
              colorScheme={isDark ? 'DARK' : 'LIGHT'}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onCameraChanged={handleCameraChanged}
              onDragstart={() => {
                if (isDriving) setFollowCamera(false);
              }}
              onClick={handleMapClick}
              style={{width: '100%', height: '100%'}}
            >
              <MapCameraSync command={cameraFocus} />
              <MapLayersController layers={layers} />
              <BusCorridorsOverlay
                corridors={busCorridors}
                visible={layers.busLanes}
                selectedCorridorId={selectedCorridorId}
                onSelectCorridor={handleSelectCorridor}
              />
              <RoutesController
                origin={origin}
                destination={destination}
                travelMode={travelMode}
                transitSubMode={transitSubMode}
                avoidTolls={avoidTolls}
                avoidHighways={avoidHighways}
                departureTimeMs={routeDepartureTimeMs}
                selectedRouteIndex={selectedRouteIndex}
                refreshNonce={refreshNonce}
                hazards={hazards}
                busCorridors={busCorridors}
                onRoutesComputed={handleRoutesComputed}
                onSelectRouteIndex={setSelectedRouteIndex}
                onLoadingChange={setRoutesLoading}
                onError={setRoutesError}
              />
              <HazardMarkersLayer
                hazards={hazards}
                showHazards={layers.hazards}
                origin={origin}
                destination={destination}
                streetViewPoint={streetViewPoint}
                selectedHazardId={selectedHazardId}
                onSelectHazard={handleSelectHazard}
                onVoteHazard={voteHazard}
                onInspect360={handleInspect360}
              />
              <TransitStopsOverlay
                selectedRoute={selectedRoute}
                liveTimeMs={effectiveLiveTimeMs}
              />
              <DriveMapOverlay
                selectedRoute={selectedRoute}
                travelMode={travelMode}
                isDriving={isDriving}
                followCamera={followCamera}
                driverPosition={driverPosition}
                driverHeading={driverHeading}
              />
            </GoogleMap>

            {isDriving && aheadState && (
              <DriveHudOverlay
                aheadState={aheadState}
                driverSpeedKmh={driverSpeedKmh}
                isSimulating={isSimulating}
                followCamera={followCamera}
                voiceAnnounceEnabled={voiceAnnounceEnabled}
                driveError={driveError}
                effectiveLiveTimeMs={effectiveLiveTimeMs}
                onToggleSimulation={toggleSimulation}
                onRecenter={() => setFollowCamera(true)}
                onToggleVoice={() =>
                  setVoiceAnnounceEnabled((prev) => {
                    if (prev) stopAnnouncementPlayback();
                    return !prev;
                  })
                }
                onStopDrive={stopDrive}
              />
            )}

            <MapQuickControls
              click360Mode={click360Mode}
              activeTab={activeTab}
              isLocating={isLocating}
              mobileLayersOpen={mobileLayersOpen}
              layers={layers}
              isDark={isDark}
              geoNotice={geoNotice}
              onToggle360Mode={() => setClick360Mode((v) => !v)}
              onLocateUser={locateUser}
              onToggleMobileLayers={() => setMobileLayersOpen((v) => !v)}
              onToggleLayer={handleToggleLayer}
              onToggleDark={toggleDark}
              onDismissGeoNotice={dismissGeoNotice}
            />

            <LiveAlertToast
              alert={liveAlert}
              onFocus={focusLocation}
              onDismiss={dismissLiveAlert}
            />

            {streetViewPoint && (
              <div className="absolute bottom-20 left-3 right-3 z-30 lg:bottom-4 lg:left-auto lg:right-4 lg:w-[440px] xl:w-[500px]">
                <StreetView360Panel
                  point={streetViewPoint}
                  activeRoute={selectedRoute}
                  hazards={hazards}
                  onPointChange={handleInspect360}
                  onClose={() => setStreetViewPoint(null)}
                />
              </div>
            )}
          </main>

          <MobileBottomSheet
            sheetState={mobileSheetState}
            activeTab={activeTab}
            hazardCount={hazards.length}
            selectedRoute={selectedRoute}
            onChangeSheetState={setMobileSheetState}
            onSelectTab={setActiveTab}
          >
            {sidebarContent}
          </MobileBottomSheet>
        </div>

        <OfflineIndicator />

        <HazardReportModal
          isOpen={reportModalOpen}
          initialCoords={reportCoords}
          userCoords={userCoords}
          reporterName={auth.user?.name}
          onClose={() => setReportModalOpen(false)}
          onSubmit={reportHazard}
        />

        <AuthModal
          isOpen={authModalOpen}
          user={auth.user}
          isNewUser={auth.isNewUser}
          isDark={isDark}
          signingIn={auth.signingIn}
          error={auth.error}
          googleClientId={auth.googleClientId}
          gisReady={auth.gisReady}
          hasMapsApiKey={Boolean(GOOGLE_MAPS_API_KEY)}
          onClose={() => setAuthModalOpen(false)}
          onRenderGoogleButton={auth.renderGoogleButton}
          onSignOut={auth.signOut}
          onClearError={auth.clearError}
        />
      </div>
    </APIProvider>
  );
}
