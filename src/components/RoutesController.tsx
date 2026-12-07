import {useEffect, useRef} from 'react';
import {useMap, useMapsLibrary} from '@vis.gl/react-google-maps';
import type {
  BusCorridor,
  ComputedRouteOption,
  FinalTransitStopInfo,
  HazardReport,
  RouteStepInfo,
  TransitSegmentInfo,
  TransitSubMode,
  TransitVehicleKind,
  TravelModeKey,
} from '../types/mobility';
import {
  checkAndDispatchQuotaError,
  classifyTransitVehicle,
  getTransitSegmentColor,
  minDistanceToPathMeters,
} from '../utils/geo';

interface RoutesControllerProps {
  origin: {lat: number; lng: number} | null;
  destination: {lat: number; lng: number} | null;
  travelMode: TravelModeKey;
  transitSubMode: TransitSubMode;
  avoidTolls: boolean;
  avoidHighways: boolean;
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

function toLatLngLiteral(
  pt:
    | google.maps.LatLng
    | google.maps.LatLngLiteral
    | google.maps.LatLngAltitude
    | google.maps.routes.DirectionalLocation
    | null
    | undefined
): {lat: number; lng: number} | null {
  if (!pt) return null;
  const anyPt = pt as unknown as {
    lat: number | (() => number);
    lng: number | (() => number);
  };
  const lat = typeof anyPt.lat === 'function' ? anyPt.lat() : Number(anyPt.lat);
  const lng = typeof anyPt.lng === 'function' ? anyPt.lng() : Number(anyPt.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {lat, lng};
}

export function RoutesController({
  origin,
  destination,
  travelMode,
  transitSubMode,
  avoidTolls,
  avoidHighways,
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

  const buildComputedOptions = (
    routes: google.maps.routes.Route[]
  ): ComputedRouteOption[] => {
    return routes.map((route, idx) => {
      const pathCoords = (route.path ?? [])
        .map((pt) => toLatLngLiteral(pt))
        .filter((pt): pt is {lat: number; lng: number} => pt !== null);

      const steps: RouteStepInfo[] = [];
      const transitSegments: TransitSegmentInfo[] = [];
      const kindCounts: Record<TransitVehicleKind, number> = {
        bus: 0,
        tram: 0,
        train: 0,
        metro: 0,
        other: 0,
      };

      (route.legs ?? []).forEach((leg) => {
        (leg.steps ?? []).forEach((step) => {
          const sLoc = toLatLngLiteral(step.startLocation);
          const eLoc = toLatLngLiteral(step.endLocation);
          if (!sLoc || !eLoc) return;

          const stepPath = (step.path ?? [])
            .map((pt) => toLatLngLiteral(pt))
            .filter((pt): pt is {lat: number; lng: number} => pt !== null);
          const resolvedStepPath = stepPath.length >= 2 ? stepPath : [sLoc, eLoc];

          let transitInfo: TransitSegmentInfo | null = null;
          if (step.transitDetails) {
            const td = step.transitDetails;
            const line = td.transitLine;
            const {kind, label} = classifyTransitVehicle(
              line?.vehicle?.vehicleType,
              line?.vehicle?.name
            );
            const occurrence = kindCounts[kind];
            kindCounts[kind] = occurrence + 1;
            const color = getTransitSegmentColor(kind, occurrence);
            const lineCode =
              line?.shortName || td.tripShortText || line?.name || label;
            const lineName = line?.name || `${label} ${lineCode}`;

            transitInfo = {
              id: `transit-${idx}-${steps.length}`,
              stepIndex: steps.length,
              vehicleKind: kind,
              vehicleLabel: label,
              lineCode,
              tripNumber: td.tripShortText ?? null,
              lineName,
              agencyName: line?.agencies?.[0]?.name ?? null,
              headsign: td.headsign ?? null,
              color,
              path: resolvedStepPath,
              departureStopName: td.departureStop?.name ?? null,
              departureStopLocation: toLatLngLiteral(td.departureStop?.location),
              arrivalStopName: td.arrivalStop?.name ?? null,
              arrivalStopLocation: toLatLngLiteral(td.arrivalStop?.location),
              departureTimeMs: td.departureTime
                ? td.departureTime.getTime()
                : null,
              arrivalTimeMs: td.arrivalTime ? td.arrivalTime.getTime() : null,
              headwayMinutes:
                td.headwayMillis && Number.isFinite(td.headwayMillis)
                  ? Math.max(1, Math.round(td.headwayMillis / 60000))
                  : null,
              stopCount: td.stopCount ?? 0,
              isLastTransitLeg: false,
            };
            transitSegments.push(transitInfo);
          }

          steps.push({
            instruction: step.instructions || 'Continue along route',
            maneuver: step.maneuver || 'STRAIGHT',
            distanceMeters: step.distanceMeters ?? 0,
            durationMillis: step.staticDurationMillis ?? 0,
            startLocation: sLoc,
            endLocation: eLoc,
            path: resolvedStepPath,
            travelMode: step.travelMode ?? undefined,
            transit: transitInfo,
          });
        });
      });

      let finalTransitStop: FinalTransitStopInfo | null = null;
      if (transitSegments.length > 0) {
        const lastSeg = transitSegments[transitSegments.length - 1];
        lastSeg.isLastTransitLeg = true;
        const trailingMs = steps
          .slice(lastSeg.stepIndex + 1)
          .reduce((acc, s) => acc + (s.durationMillis || 0), 0);
        finalTransitStop = {
          stopName: lastSeg.arrivalStopName || 'Final stop',
          lineLabel: `${lastSeg.vehicleLabel} ${lastSeg.lineCode}`,
          vehicleKind: lastSeg.vehicleKind,
          color: lastSeg.color,
          arrivalTimeMs: lastSeg.arrivalTimeMs,
          location: lastSeg.arrivalStopLocation,
          walkingMinutesAfter: Math.round(trailingMs / 60000),
        };
      }

      const durationMillis = route.durationMillis ?? route.staticDurationMillis ?? 0;
      const staticDurationMillis = route.staticDurationMillis ?? durationMillis;
      const trafficDelayMinutes = Math.max(
        0,
        Math.round((durationMillis - staticDurationMillis) / 60000)
      );

      const hazardsNearby = hazardsRef.current.filter((hz) => {
        if (hz.status !== 'active') return false;
        if (travelMode === 'BICYCLING' && hz.laneAffected === 'bus_lane') {
          return false;
        }
        return minDistanceToPathMeters({lat: hz.lat, lng: hz.lng}, pathCoords) <= 180;
      });

      const busCorridorAlerts = busCorridorsRef.current.filter((corridor) => {
        if (corridor.status === 'clear') return false;
        return corridor.path.some(
          (pt) => minDistanceToPathMeters(pt, pathCoords) <= 140
        );
      });

      const hazardPenalty = hazardsNearby.reduce((acc, h) => {
        return acc + (h.severity === 'severe' ? 8 : h.severity === 'moderate' ? 4 : 1);
      }, 0);

      const congestionScore =
        Math.round(durationMillis / 60000) + trafficDelayMinutes + hazardPenalty;

      const labels = (route.routeLabels ?? []).map(String);
      const summaryLabel =
        idx === 0
          ? 'Primary Route'
          : labels.includes('SHORTER_DISTANCE')
            ? 'Shorter Alternate'
            : `Alternate ${idx}`;

      return {
        index: idx,
        summaryLabel,
        routeLabels: labels,
        distanceMeters: route.distanceMeters ?? 0,
        durationMillis,
        staticDurationMillis,
        trafficDelayMinutes,
        path: pathCoords,
        steps,
        transitSegments,
        finalTransitStop,
        hazardsNearby,
        busCorridorAlerts,
        congestionScore,
        viewport: route.viewport ?? null,
        rawRoute: route,
      };
    });
  };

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

    // Draw inactive alternatives first, active route last so it sits on top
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
              const segColor = getTransitSegmentColor(kind, occ);
              return {
                ...defaults,
                strokeColor: segColor,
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
    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:${travelMode}:${effectiveSubMode}:${avoidTolls}:${avoidHighways}:${refreshNonce}`;

    if (lastFetchedKeyRef.current === requestKey && rawRoutesRef.current.length > 0) {
      renderPolylines(rawRoutesRef.current, selectedRouteIndexRef.current, false);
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

      const allowedTransitModes: google.maps.TransitModeString[] | null =
        travelMode === 'TRANSIT' && transitSubMode !== 'ALL'
          ? transitSubMode === 'BUS'
            ? ['BUS']
            : transitSubMode === 'TRAM'
              ? ['LIGHT_RAIL', 'SUBWAY']
              : ['TRAIN', 'RAIL']
          : null;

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
        ],
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        ...(travelMode === 'DRIVING'
          ? {
              routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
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
          onErrorRef.current('No route found between these points for this travel mode.');
          return;
        }

        rawRoutesRef.current = routes;
        const computed = buildComputedOptions(routes);
        onRoutesComputedRef.current(computed);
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
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to calculate routes right now.';
        onErrorRef.current(msg);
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
    refreshNonce,
  ]);

  // Re-evaluate hazard intersection & redraw active polyline highlight when selectedRouteIndex or hazards change (without re-calling Routes API!)
  useEffect(() => {
    if (rawRoutesRef.current.length === 0) return;
    renderPolylines(rawRoutesRef.current, selectedRouteIndex, false);
    const updated = buildComputedOptions(rawRoutesRef.current);
    onRoutesComputedRef.current(updated);
  }, [selectedRouteIndex, hazards, busCorridors]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}
