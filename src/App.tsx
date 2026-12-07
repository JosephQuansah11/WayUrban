import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  type MapCameraChangedEvent,
  type MapMouseEvent,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Bike,
  Bus,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Layers,
  Moon,
  Navigation,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import {BusCorridorsOverlay} from './components/BusCorridorsOverlay';
import {HazardMarkersLayer} from './components/HazardMarkersLayer';
import {HazardReportModal} from './components/HazardReportModal';
import {MapLayersController} from './components/MapLayersController';
import {
  MobilitySidebarContent,
  type RoutePreset,
  type WorkspaceTab,
} from './components/MobilitySidebarContent';
import type {SelectedPlaceValue} from './components/PlaceSearchInput';
import {RoutesController} from './components/RoutesController';
import {StreetView360Panel} from './components/StreetView360Panel';
import {TransitStopsOverlay} from './components/TransitStopsOverlay';
import {useMobilityStream} from './hooks/useMobilityStream';
import type {
  BusCorridor,
  ComputedRouteOption,
  HazardReport,
  LayerVisibility,
  StreetViewPoint,
  TransitSubMode,
  TravelModeKey,
} from './types/mobility';
import {formatDuration, formatHoursDecimal, HAZARD_META} from './utils/geo';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
const DEFAULT_CENTER = {lat: 50.8503, lng: 4.3517};

interface CameraFocusCommand {
  lat: number;
  lng: number;
  zoom?: number;
  nonce: number;
}

function MapCameraSync({command}: {command: CameraFocusCommand | null}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !command) return;
    map.panTo({lat: command.lat, lng: command.lng});
    if (command.zoom) {
      map.setZoom(command.zoom);
    }
  }, [map, command]);

  return null;
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('navigate');
  const [mobileSheetState, setMobileSheetState] = useState<
    'collapsed' | 'half' | 'expanded'
  >('half');

  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [cameraFocus, setCameraFocus] = useState<CameraFocusCommand | null>(
    null
  );
  const [userCoords, setUserCoords] = useState<{lat: number; lng: number} | null>(
    null
  );
  const [isLocating, setIsLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  // Route & Navigation State
  const [originText, setOriginText] = useState('');
  const [destinationText, setDestinationText] = useState('');
  const [origin, setOrigin] = useState<SelectedPlaceValue | null>(null);
  const [destination, setDestination] = useState<SelectedPlaceValue | null>(null);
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

  // Live Vehicle Tracking & Voice Last-Stop Announcements
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const [tracePreviewActive, setTracePreviewActive] = useState(false);
  const [previewClockMs, setPreviewClockMs] = useState<number | null>(null);
  const [voiceAnnounceEnabled, setVoiceAnnounceEnabled] = useState(true);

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

  // Tier 1 + Tier 2 Quota Exceeded listener
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Auto-dismiss live SSE toast after 6 seconds
  useEffect(() => {
    if (!liveAlert) return;
    const t = window.setTimeout(() => dismissLiveAlert(), 6000);
    return () => window.clearTimeout(t);
  }, [liveAlert, dismissLiveAlert]);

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

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is unavailable in this browser.');
      return;
    }
    setIsLocating(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(coords);
        const place: SelectedPlaceValue = {
          label: 'My Current Location',
          address: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
          lat: coords.lat,
          lng: coords.lng,
        };
        setOrigin(place);
        setOriginText(place.label);
        focusLocation({...coords, zoom: 15});
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setGeoNotice('Location permission denied or unavailable.');
      },
      {enableHighAccuracy: true, timeout: 8000}
    );
  }, [focusLocation]);

  const handleSwapEndpoints = useCallback(() => {
    const prevOrigin = origin;
    const prevOriginText = originText;
    setOrigin(destination);
    setOriginText(destinationText);
    setDestination(prevOrigin);
    setDestinationText(prevOriginText);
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

      // Congestion & hazard-based auto-reroute on initial computation if enabled
      if (autoReroute && computed.length > 1) {
        const key = `${origin?.lat},${origin?.lng}->${destination?.lat},${destination?.lng}:${travelMode}`;
        if (autoReroutedKeyRef.current !== key) {
          autoReroutedKeyRef.current = key;
          const primary = computed[0];
          const best = [...computed].sort(
            (a, b) => a.congestionScore - b.congestionScore
          )[0];
          if (
            best &&
            best.index !== 0 &&
            best.congestionScore < primary.congestionScore &&
            (primary.hazardsNearby.length > best.hazardsNearby.length ||
              primary.durationMillis - best.durationMillis >= 60000)
          ) {
            setSelectedRouteIndex(best.index);
            return;
          }
        }
      }

      setSelectedRouteIndex((prev) => (prev < computed.length ? prev : 0));
    },
    [autoReroute, origin?.lat, origin?.lng, destination?.lat, destination?.lng, travelMode]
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

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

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

  const handleToggleTracePreview = useCallback(() => {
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

  const handleResetTracePreview = useCallback(() => {
    setTracePreviewActive(false);
    setPreviewClockMs(null);
    setLiveNowMs(Date.now());
  }, []);

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={['places', 'routes', 'marker', 'streetView']}
      language="en"
      region="BE"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Mandatory Case A Quota Exceeded Top Banner */}
        {quotaExceeded && (
          <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-amber-950 underline hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Top Bar Contract: 3 Zones (Wordmark — Nav/Layer Links — Single Primary CTA) */}
        <header className="pt-safe z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:h-14 lg:gap-8 lg:px-6 dark:border-slate-800 dark:bg-slate-900">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="/"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
          >
            WayFlow
          </a>

          {/* Zone 2: Single-line navigation / layer toggles on desktop/laptop */}
          <nav
            aria-label="Map Layers"
            className="hidden items-center gap-6 text-sm font-medium lg:flex"
          >
            <button
              type="button"
              onClick={() => handleToggleLayer('traffic')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                layers.traffic
                  ? 'font-semibold text-blue-600 underline decoration-2 underline-offset-4 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Live Traffic
            </button>
            <button
              type="button"
              onClick={() => handleToggleLayer('busLanes')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                layers.busLanes
                  ? 'font-semibold text-blue-600 underline decoration-2 underline-offset-4 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Bus Lanes
            </button>
            <button
              type="button"
              onClick={() => handleToggleLayer('bicycling')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                layers.bicycling
                  ? 'font-semibold text-emerald-600 underline decoration-2 underline-offset-4 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Bike Network
            </button>
            <button
              type="button"
              onClick={() => handleToggleLayer('hazards')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                layers.hazards
                  ? 'font-semibold text-blue-600 underline decoration-2 underline-offset-4 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Hazards ({hazards.length})
            </button>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-100"
              aria-label="Toggle night drive theme"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4" />
                  <span>Daylight</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" />
                  <span>Night Map</span>
                </>
              )}
            </button>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenReportModal()}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4"
            >
              <Plus className="h-4 w-4" />
              <span>Report Hazard</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Split (Desktop/Laptop Left Drawer + Map; Mobile Full-Screen Map + Thumb Sheet) */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop & Laptop Docked Sidebar */}
          <aside className="hidden w-[390px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex xl:w-[420px] dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800">
              {(
                [
                  {
                    id: 'navigate',
                    label: 'Navigate',
                    icon: <Navigation className="h-4 w-4" />,
                  },
                  {
                    id: 'alerts',
                    label: `Alerts (${hazards.length})`,
                    icon: <AlertTriangle className="h-4 w-4" />,
                  },
                  {
                    id: 'bus',
                    label: 'Bus Lanes',
                    icon: <Bus className="h-4 w-4" />,
                  },
                  {
                    id: 'bike360',
                    label: 'Bike 360°',
                    icon: <Compass className="h-4 w-4" />,
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-1 border-b-2 px-1 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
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

            <div className="flex-1 overflow-y-auto p-4">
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
                tracePreviewActive={tracePreviewActive}
                voiceAnnounceEnabled={voiceAnnounceEnabled}
                onToggleTracePreview={handleToggleTracePreview}
                onResetTracePreview={handleResetTracePreview}
                onToggleVoiceAnnounce={() =>
                  setVoiceAnnounceEnabled((v) => !v)
                }
                onOriginTextChange={setOriginText}
                onDestinationTextChange={setDestinationText}
                onOriginSelect={(place) => {
                  setOrigin(place);
                  focusLocation({lat: place.lat, lng: place.lng, zoom: 14});
                }}
                onDestinationSelect={(place) => {
                  setDestination(place);
                }}
                onSwapEndpoints={handleSwapEndpoints}
                onUseMyLocation={handleUseMyLocation}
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
            </div>
          </aside>

          {/* Interactive Google Map Canvas */}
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
            </GoogleMap>

            {/* Floating Top-Right Map Quick Controls */}
            <div className="pointer-events-none absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setClick360Mode((v) => !v)}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-md transition-colors whitespace-nowrap ${
                    click360Mode || activeTab === 'bike360'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100'
                  }`}
                >
                  <Compass className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {click360Mode || activeTab === 'bike360'
                      ? 'Tap Map for 360°'
                      : '360° Inspect'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={isLocating}
                  title="Center on my GPS location"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-800 shadow-md hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
                  aria-label="Center on my GPS location"
                >
                  <Crosshair
                    className={`h-4 w-4 ${isLocating ? 'animate-spin text-blue-600' : ''}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setMobileLayersOpen((v) => !v)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-800 shadow-md hover:bg-white lg:hidden dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
                  aria-label="Toggle map layers"
                >
                  <Layers className="h-4 w-4" />
                </button>
              </div>

              {/* Mobile Compact Layer Switcher */}
              {mobileLayersOpen && (
                <div className="pointer-events-auto flex w-48 flex-col gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl lg:hidden dark:border-slate-700 dark:bg-slate-900">
                  {(
                    [
                      {key: 'traffic', label: 'Live Traffic'},
                      {key: 'busLanes', label: 'Bus Priority Lanes'},
                      {key: 'transit', label: 'Public Transit Lines'},
                      {key: 'bicycling', label: 'Bike Network'},
                      {key: 'hazards', label: 'Hazard Pins'},
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleToggleLayer(item.key)}
                      className={`flex min-h-[38px] items-center justify-between rounded-lg px-2.5 text-xs font-medium ${
                        layers[item.key]
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span>{layers[item.key] ? 'On' : 'Off'}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsDark((d) => !d)}
                    className="flex min-h-[38px] items-center justify-between rounded-lg px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    <span>Theme</span>
                    <span>{isDark ? 'Dark' : 'Light'}</span>
                  </button>
                </div>
              )}

              {/* Geolocation feedback */}
              {geoNotice && (
                <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <span>{geoNotice}</span>
                  <button
                    type="button"
                    onClick={() => setGeoNotice(null)}
                    aria-label="Dismiss message"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Real-Time SSE New Hazard Toast */}
            {liveAlert && (
              <div className="absolute left-3 right-3 top-16 z-20 mx-auto max-w-md lg:left-4 lg:right-auto lg:top-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{color: HAZARD_META[liveAlert.type].color}}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      New Live Alert · {HAZARD_META[liveAlert.type].shortLabel}
                    </div>
                    <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                      {liveAlert.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      focusLocation({
                        lat: liveAlert.lat,
                        lng: liveAlert.lng,
                        zoom: 16,
                      });
                      dismissLiveAlert();
                    }}
                    className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={dismissLiveAlert}
                    className="p-1 text-slate-400 hover:text-slate-700"
                    aria-label="Dismiss alert"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Desktop & Mobile 360° Street View Dock */}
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

          {/* Mobile & Tablet Bottom Sheet + Thumb-Zone Tab Bar (< lg) */}
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col lg:hidden">
            {/* Sheet Container (Hidden when collapsed except summary bar) */}
            {mobileSheetState !== 'collapsed' && (
              <div
                className={`pointer-events-auto flex flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl transition-all dark:border-slate-800 dark:bg-slate-900 ${
                  mobileSheetState === 'expanded' ? 'h-[72dvh]' : 'h-[42dvh]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      setMobileSheetState((s) =>
                        s === 'expanded' ? 'half' : 'expanded'
                      )
                    }
                    className="flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    {mobileSheetState === 'expanded' ? (
                      <>
                        <ChevronDown className="h-4 w-4" />
                        <span>Compact View</span>
                      </>
                    ) : (
                      <>
                        <ChevronUp className="h-4 w-4" />
                        <span>Expand Panel</span>
                      </>
                    )}
                  </button>

                  {selectedRoute && (
                    <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                      {formatHoursDecimal(selectedRoute.durationMillis)} (
                      {formatDuration(selectedRoute.durationMillis)}) ·{' '}
                      {selectedRoute.hazardsNearby.length} alerts
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setMobileSheetState('collapsed')}
                    className="flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400"
                  >
                    <span>Map Only</span>
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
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
                    tracePreviewActive={tracePreviewActive}
                    voiceAnnounceEnabled={voiceAnnounceEnabled}
                    onToggleTracePreview={handleToggleTracePreview}
                    onResetTracePreview={handleResetTracePreview}
                    onToggleVoiceAnnounce={() =>
                      setVoiceAnnounceEnabled((v) => !v)
                    }
                    onOriginTextChange={setOriginText}
                    onDestinationTextChange={setDestinationText}
                    onOriginSelect={(place) => {
                      setOrigin(place);
                      focusLocation({lat: place.lat, lng: place.lng, zoom: 14});
                    }}
                    onDestinationSelect={(place) => {
                      setDestination(place);
                    }}
                    onSwapEndpoints={handleSwapEndpoints}
                    onUseMyLocation={handleUseMyLocation}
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
                </div>
              </div>
            )}

            {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (64px) */}
            <nav
              aria-label="Mobile Navigation"
              className="pointer-events-auto pb-safe grid h-16 grid-cols-4 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
            >
              {(
                [
                  {
                    id: 'navigate',
                    label: 'Navigate',
                    icon: <Navigation className="h-5 w-5" />,
                  },
                  {
                    id: 'alerts',
                    label: `Alerts (${hazards.length})`,
                    icon: <AlertTriangle className="h-5 w-5" />,
                  },
                  {
                    id: 'bus',
                    label: 'Bus Lanes',
                    icon: <Bus className="h-5 w-5" />,
                  },
                  {
                    id: 'bike360',
                    label: 'Bike 360°',
                    icon: <Bike className="h-5 w-5" />,
                  },
                ] as const
              ).map((tab) => {
                const active =
                  activeTab === tab.id && mobileSheetState !== 'collapsed';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (
                        activeTab === tab.id &&
                        mobileSheetState !== 'collapsed'
                      ) {
                        setMobileSheetState('collapsed');
                      } else {
                        setActiveTab(tab.id);
                        setMobileSheetState('half');
                      }
                    }}
                    className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                      active
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Real-Time Hazard Reporting Modal */}
        <HazardReportModal
          isOpen={reportModalOpen}
          initialCoords={reportCoords}
          userCoords={userCoords}
          onClose={() => setReportModalOpen(false)}
          onSubmit={reportHazard}
        />
      </div>
    </APIProvider>
  );
}
