import {useEffect, useRef} from 'react';
import {useMap, useMapsLibrary} from '@vis.gl/react-google-maps';
import {
  buildComputedRouteOptions,
  getAllowedTransitModes,
} from '../services/routesService';
import type {
  BusCorridor,
  ComputedRouteOption,
  HazardReport,
  TransitSubMode,
  TransitVehicleKind,
  TravelModeKey,
} from '../types/mobility';
import {checkAndDispatchQuotaError} from '../utils/geo';
import {classifyTransitVehicle, getTransitSegmentColor} from '../utils/transit';

interface RoutesControllerProps {
  origin: {lat: number; lng: number} | null;
  destination: {lat: number; lng: number} | null;
  travelMode: TravelModeKey;
  transitSubMode: TransitSubMode;
  avoidTolls: boolean;
  avoidHighways: boolean;
  departureTimeMs: number | null;
  selectedRouteIndex: number;
  refreshNonce: number;
  hazards: HazardReport[];
  busCorridors: BusCorridor[];
  onRoutesComputed: (routes: ComputedRouteOption[]) => void;
  onSelectRouteIndex: (index: number) => void;
  onLoadingChange: (loading: boolean) => void;
  onError: (message: string | null) => void;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

export function RoutesController({
  origin,
  destination,
  travelMode,
  transitSubMode,
  avoidTolls,
  avoidHighways,
  departureTimeMs,
  selectedRouteIndex,
  refreshNonce,
  hazards,
  busCorridors,
  onRoutesComputed,
  onSelectRouteIndex,
  onLoadingChange,
  onError,
}: RoutesControllerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const rawRoutesRef = useRef<google.maps.routes.Route[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  const hazardsRef = useRef(hazards);
  const busCorridorsRef = useRef(busCorridors);
  const onRoutesComputedRef = useRef(onRoutesComputed);
  const onSelectRouteIndexRef = useRef(onSelectRouteIndex);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const onErrorRef = useRef(onError);
  const selectedRouteIndexRef = useRef(selectedRouteIndex);

  useEffect(() => {
    hazardsRef.current = hazards;
    busCorridorsRef.current = busCorridors;
    onRoutesComputedRef.current = onRoutesComputed;
    onSelectRouteIndexRef.current = onSelectRouteIndex;
    onLoadingChangeRef.current = onLoadingChange;
    onErrorRef.current = onError;
    selectedRouteIndexRef.current = selectedRouteIndex;
  });

  const originLat = origin?.lat ?? null;
  const originLng = origin?.lng ?? null;
  const destLat = destination?.lat ?? null;
  const destLng = destination?.lng ?? null;

  const renderPolylines = (
    routes: google.maps.routes.Route[],
    activeIdx: number,
    fitToViewport: boolean
  ) => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (!map || routes.length === 0) return;

    const primaryColor =
      travelMode === 'BICYCLING'
        ? '#16A34A'
        : travelMode === 'TRANSIT'
          ? '#7C3AED'
          : travelMode === 'WALKING'
            ? '#0F172A'
            : '#2563EB';

    const created: google.maps.Polyline[] = [];

    routes.forEach((route, idx) => {
      if (idx === activeIdx) return;
      const lines = route.createPolylines();
      lines.forEach((poly) => {
        poly.setOptions({
          strokeColor: '#94A3B8',
          strokeOpacity: 0.72,
          strokeWeight: 5,
          zIndex: 2,
          map,
        });
        poly.addListener('click', () => {
          onSelectRouteIndexRef.current(idx);
        });
        created.push(poly);
      });
    });

    const selected = routes[activeIdx] ?? routes[0];
    if (selected) {
      if (travelMode === 'TRANSIT') {
        const segmentCounts: Record<TransitVehicleKind, number> = {
          bus: 0,
          tram: 0,
          train: 0,
          metro: 0,
          other: 0,
        };
        const lines = selected.createPolylines({
          polylineOptions: (defaults, details) => {
            if (details.transitDetails) {
              const line = details.transitDetails.transitLine;
              const {kind} = classifyTransitVehicle(
                line?.vehicle?.vehicleType,
                line?.vehicle?.name
              );
              const occ = segmentCounts[kind];
              segmentCounts[kind] = occ + 1;
              return {
                ...defaults,
                strokeColor: getTransitSegmentColor(kind, occ),
                strokeOpacity: 0.96,
                strokeWeight: 8,
                zIndex: 12,
              };
            }
            if (details.travelMode === 'WALKING') {
              return {
                ...defaults,
                strokeColor: '#475569',
                strokeOpacity: 0.85,
                strokeWeight: 6,
                zIndex: 9,
              };
            }
            return {
              ...defaults,
              strokeColor: primaryColor,
              strokeOpacity: 0.94,
              strokeWeight: 7,
              zIndex: 10,
            };
          },
        });
        lines.forEach((poly) => {
          poly.setMap(map);
          created.push(poly);
        });
      } else if (travelMode === 'DRIVING') {
        const lines = selected.createPolylines({
          polylineOptions: (defaults, details) => {
            const speed = details.speed;
            const strokeColor =
              speed === 'TRAFFIC_JAM'
                ? '#DC2626'
                : speed === 'SLOW'
                  ? '#F59E0B'
                  : primaryColor;
            return {
              ...defaults,
              strokeColor,
              strokeOpacity: 0.96,
              strokeWeight: 8,
              zIndex: speed === 'TRAFFIC_JAM' ? 13 : speed === 'SLOW' ? 12 : 10,
            };
          },
        });
        lines.forEach((poly) => {
          poly.setMap(map);
          created.push(poly);
        });
      } else {
        const lines = selected.createPolylines();
        lines.forEach((poly) => {
          poly.setOptions({
            strokeColor: primaryColor,
            strokeOpacity: 0.96,
            strokeWeight: 7,
            zIndex: 10,
            map,
          });
          created.push(poly);
        });
      }

      if (fitToViewport && selected.viewport) {
        map.fitBounds(selected.viewport, {
          top: 72,
          right: 36,
          bottom: 72,
          left: 36,
        });
      }
    }

    polylinesRef.current = created;
  };

  useEffect(() => {
    if (
      originLat === null ||
      originLng === null ||
      destLat === null ||
      destLng === null
    ) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      rawRoutesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRoutesComputedRef.current([]);
      onErrorRef.current(null);
      onLoadingChangeRef.current(false);
      return;
    }

    if (!routesLib || !map) return;

    const effectiveSubMode = travelMode === 'TRANSIT' ? transitSubMode : 'ALL';
    const depKey = departureTimeMs ?? 'now';
    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:${travelMode}:${effectiveSubMode}:${avoidTolls}:${avoidHighways}:${depKey}:${refreshNonce}`;

    if (
      lastFetchedKeyRef.current === requestKey &&
      rawRoutesRef.current.length > 0
    ) {
      renderPolylines(
        rawRoutesRef.current,
        selectedRouteIndexRef.current,
        false
      );
      onLoadingChangeRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const allowedTransitModes = getAllowedTransitModes(
        travelMode,
        transitSubMode
      );

      const canPassDepartureTime =
        departureTimeMs !== null &&
        (travelMode === 'TRANSIT' || departureTimeMs > Date.now() + 60000);

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: {lat: originLat, lng: originLng},
        destination: {lat: destLat, lng: destLng},
        travelMode,
        computeAlternativeRoutes: travelMode !== 'TRANSIT',
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'viewport',
          'legs',
          'routeLabels',
          'travelAdvisory',
        ],
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        ...(canPassDepartureTime
          ? {departureTime: new Date(departureTimeMs)}
          : {}),
        ...(travelMode === 'DRIVING'
          ? {
              routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
              extraComputations: ['TRAFFIC_ON_POLYLINE'],
              routeModifiers: {
                avoidTolls,
                avoidHighways,
              },
            }
          : {}),
        ...(allowedTransitModes
          ? {
              transitPreference: {
                allowedTransitModes,
              },
            }
          : {}),
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    onErrorRef.current(null);
    onLoadingChangeRef.current(true);

    activePromise
      .then(({routes}) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);

        if (!routes || routes.length === 0) {
          rawRoutesRef.current = [];
          onRoutesComputedRef.current([]);
          onErrorRef.current(
            'No route found between these points for this travel mode.'
          );
          return;
        }

        rawRoutesRef.current = routes;
        onRoutesComputedRef.current(
          buildComputedRouteOptions(
            routes,
            travelMode,
            hazardsRef.current,
            busCorridorsRef.current
          )
        );
        renderPolylines(routes, 0, true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);
        rawRoutesRef.current = [];
        onRoutesComputedRef.current([]);
        checkAndDispatchQuotaError(err);
        onErrorRef.current(
          err instanceof Error
            ? err.message
            : 'Unable to calculate routes right now.'
        );
        console.error('Route calculation halted:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    map,
    originLat,
    originLng,
    destLat,
    destLng,
    travelMode,
    transitSubMode,
    avoidTolls,
    avoidHighways,
    departureTimeMs,
    refreshNonce,
  ]);

  useEffect(() => {
    if (rawRoutesRef.current.length === 0) return;
    renderPolylines(rawRoutesRef.current, selectedRouteIndex, false);
    onRoutesComputedRef.current(
      buildComputedRouteOptions(
        rawRoutesRef.current,
        travelMode,
        hazards,
        busCorridors
      )
    );
  }, [selectedRouteIndex, hazards, busCorridors]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}
