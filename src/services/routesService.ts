import {BELGIUM_MODE_SPECS} from '../constants/mobility';
import type {
  BusCorridor,
  ComputedRouteOption,
  FinalTransitStopInfo,
  HazardReport,
  RouteStepInfo,
  TransitComparisonItem,
  TransitSegmentInfo,
  TransitSubMode,
  TransitVehicleKind,
  TravelModeKey,
  VoiceLanguage,
} from '../types/mobility';
import {
  checkAndDispatchQuotaError,
  minDistanceToPathMeters,
  toLatLngLiteral,
} from '../utils/geo';
import {
  buildRouteSpeedSigns,
  buildTrafficIntervals,
} from '../utils/driveTelemetry';
import {
  buildTransitStopsAndUpstream,
  classifyTransitVehicle,
  extractTransitSummary,
  getTransitSegmentColor,
} from '../utils/transit';

export function buildComputedRouteOptions(
  routes: google.maps.routes.Route[],
  travelMode: TravelModeKey,
  hazards: HazardReport[],
  busCorridors: BusCorridor[]
): ComputedRouteOption[] {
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

          const segId = `transit-${idx}-${steps.length}`;
          const depLoc = toLatLngLiteral(td.departureStop?.location);
          const arrLoc = toLatLngLiteral(td.arrivalStop?.location);
          const depTimeMs = td.departureTime
            ? td.departureTime.getTime()
            : null;
          const arrTimeMs = td.arrivalTime ? td.arrivalTime.getTime() : null;
          const stopCountVal = td.stopCount ?? 0;

          transitInfo = {
            id: segId,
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
            upstreamPath: [],
            stops: [],
            departureStopName: td.departureStop?.name ?? null,
            departureStopLocation: depLoc,
            arrivalStopName: td.arrivalStop?.name ?? null,
            arrivalStopLocation: arrLoc,
            departureTimeMs: depTimeMs,
            arrivalTimeMs: arrTimeMs,
            headwayMinutes:
              td.headwayMillis && Number.isFinite(td.headwayMillis)
                ? Math.max(1, Math.round(td.headwayMillis / 60000))
                : null,
            stopCount: stopCountVal,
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
      transitSegments.forEach((seg) => {
        const built = buildTransitStopsAndUpstream({
          segmentId: seg.id,
          vehicleKind: seg.vehicleKind,
          lineCode: seg.lineCode,
          headsign: seg.headsign,
          path: seg.path,
          departureStopName: seg.departureStopName,
          departureStopLocation: seg.departureStopLocation,
          arrivalStopName: seg.arrivalStopName,
          arrivalStopLocation: seg.arrivalStopLocation,
          departureTimeMs: seg.departureTimeMs,
          arrivalTimeMs: seg.arrivalTimeMs,
          stopCount: seg.stopCount,
          isLastTransitLeg: seg.isLastTransitLeg,
        });
        seg.stops = built.stops;
        seg.upstreamPath = built.upstreamPath;
      });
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

    const durationMillis =
      route.durationMillis ?? route.staticDurationMillis ?? 0;
    const staticDurationMillis = route.staticDurationMillis ?? durationMillis;
    const trafficDelayMinutes = Math.max(
      0,
      Math.round((durationMillis - staticDurationMillis) / 60000)
    );

    const hazardsNearby = hazards.filter((hz) => {
      if (hz.status !== 'active') return false;
      if (travelMode === 'BICYCLING' && hz.laneAffected === 'bus_lane') {
        return false;
      }
      return minDistanceToPathMeters({lat: hz.lat, lng: hz.lng}, pathCoords) <= 180;
    });

    const busCorridorAlerts = busCorridors.filter((corridor) => {
      if (corridor.status === 'clear') return false;
      return corridor.path.some(
        (pt) => minDistanceToPathMeters(pt, pathCoords) <= 140
      );
    });

    const hazardPenalty = hazardsNearby.reduce((acc, h) => {
      return (
        acc + (h.severity === 'severe' ? 8 : h.severity === 'moderate' ? 4 : 1)
      );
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

    const trafficIntervals = buildTrafficIntervals(route, pathCoords);
    const speedSigns = buildRouteSpeedSigns(steps, travelMode);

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
      trafficIntervals,
      speedSigns,
      congestionScore,
      viewport: route.viewport ?? null,
      rawRoute: route,
    };
  });
}

export function getAllowedTransitModes(
  travelMode: TravelModeKey,
  transitSubMode: TransitSubMode
): google.maps.TransitModeString[] | null {
  if (travelMode !== 'TRANSIT' || transitSubMode === 'ALL') return null;
  if (transitSubMode === 'BUS') return ['BUS'];
  if (transitSubMode === 'TRAM') return ['LIGHT_RAIL', 'SUBWAY'];
  return ['TRAIN', 'RAIL'];
}

export async function fetchTransitModeComparisons(
  routesLib: google.maps.RoutesLibrary,
  origin: {lat: number; lng: number},
  destination: {lat: number; lng: number},
  departureTimeMs?: number | null
): Promise<TransitComparisonItem[]> {
  const settled = await Promise.allSettled(
    BELGIUM_MODE_SPECS.map(async (spec): Promise<TransitComparisonItem> => {
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin,
        destination,
        travelMode: spec.travelMode,
        computeAlternativeRoutes: false,
        fields: [
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'legs',
        ],
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        ...(departureTimeMs && spec.travelMode === 'TRANSIT'
          ? {departureTime: new Date(departureTimeMs)}
          : {}),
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
          ? extractTransitSummary(first)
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

  return settled.map((res, idx) => {
    const spec = BELGIUM_MODE_SPECS[idx];
    if (res.status === 'fulfilled') return res.value;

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
}

let activeTtsAudio: HTMLAudioElement | null = null;
let activeTtsObjectUrl: string | null = null;
let activeTtsAbortController: AbortController | null = null;

export function stopAnnouncementPlayback(): void {
  if (activeTtsAbortController) {
    activeTtsAbortController.abort();
    activeTtsAbortController = null;
  }
  if (activeTtsAudio) {
    activeTtsAudio.pause();
    activeTtsAudio.src = '';
    activeTtsAudio = null;
  }
  if (activeTtsObjectUrl) {
    URL.revokeObjectURL(activeTtsObjectUrl);
    activeTtsObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore restricted speech synthesis environments
    }
  }
}

export async function speakAnnouncementText(
  text: string,
  language: VoiceLanguage = 'en'
): Promise<void> {
  if (typeof window === 'undefined' || !text.trim()) return;

  stopAnnouncementPlayback();

  if (language === 'tw') {
    const controller = new AbortController();
    activeTtsAbortController = controller;
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({text, language: 'tw'}),
        signal: controller.signal,
      });
      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          errPayload?.error || 'Asante Twi voice synthesis failed.'
        );
      }

      const blob = await response.blob();
      if (controller.signal.aborted) return;

      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeTtsObjectUrl = url;
      activeTtsAudio = audio;

      const cleanup = () => {
        if (activeTtsAudio === audio) {
          activeTtsAudio = null;
        }
        if (activeTtsObjectUrl === url) {
          URL.revokeObjectURL(url);
          activeTtsObjectUrl = null;
        }
      };

      audio.addEventListener('ended', cleanup, {once: true});
      audio.addEventListener('error', cleanup, {once: true});
      await audio.play();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      throw err;
    } finally {
      if (activeTtsAbortController === controller) {
        activeTtsAbortController = null;
      }
    }
    return;
  }

  if (!('speechSynthesis' in window)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore restricted speech synthesis environments
  }
}
