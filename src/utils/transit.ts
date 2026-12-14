import {TRANSIT_COLOR_PALETTES} from '../constants/mobility';
import type {
  ComputedRouteOption,
  TransitComparisonItem,
  TransitSegmentInfo,
  TransitStopPoint,
  TransitVehicleKind,
  Trip360Keyframe,
  VoiceLanguage,
} from '../types/mobility';
import {formatClockTime, formatCountdown} from './formatters';
import {computeBearingDegrees, offsetLatLng, tracePathAtProgress} from './geo';

export interface LiveVehicleState {
  segment: TransitSegmentInfo;
  status: 'approaching' | 'en_route' | 'arrived';
  progress01: number;
  position: {lat: number; lng: number};
  tracedPath: Array<{lat: number; lng: number}>;
  upstreamTracedPath: Array<{lat: number; lng: number}>;
  countdownText: string;
  vehicleNumberLabel: string;
  stopsAway: number;
  currentStopLabel: string;
}

export function classifyTransitVehicle(
  vehicleType?: string | null,
  vehicleName?: string | null
): {kind: TransitVehicleKind; label: string} {
  const upper = `${vehicleType ?? ''} ${vehicleName ?? ''}`.toUpperCase();
  if (
    upper.includes('TRAM') ||
    upper.includes('LIGHT_RAIL') ||
    upper.includes('STREETCAR') ||
    upper.includes('MONORAIL')
  ) {
    return {kind: 'tram', label: 'Tram'};
  }
  if (
    upper.includes('SUBWAY') ||
    upper.includes('METRO') ||
    upper.includes('UNDERGROUND')
  ) {
    return {kind: 'metro', label: 'Metro'};
  }
  if (
    upper.includes('RAIL') ||
    upper.includes('TRAIN') ||
    upper.includes('SNCB') ||
    upper.includes('NMBS')
  ) {
    return {kind: 'train', label: 'Train'};
  }
  if (
    upper.includes('BUS') ||
    upper.includes('TROLLEY') ||
    upper.includes('COACH')
  ) {
    return {kind: 'bus', label: 'Bus'};
  }
  return {kind: 'other', label: vehicleName || 'Transit'};
}

export function getTransitSegmentColor(
  kind: TransitVehicleKind,
  occurrenceIndex: number
): string {
  const palette = TRANSIT_COLOR_PALETTES[kind];
  return palette[Math.abs(occurrenceIndex) % palette.length];
}

export function extractTransitSummary(route: google.maps.routes.Route): {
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

export function rankFastestEasiestMode(
  items: TransitComparisonItem[]
): TransitComparisonItem | null {
  const ready = items.filter(
    (i) => i.status === 'ready' && i.durationMillis !== null
  );
  if (ready.length === 0) return null;

  const scored = [...ready].sort((a, b) => {
    const aMins = (a.durationMillis ?? 0) / 60000;
    const bMins = (b.durationMillis ?? 0) / 60000;
    const aTransfers = (a.transferCount ?? 0) * 6;
    const bTransfers = (b.transferCount ?? 0) * 6;
    const aBikePenalty =
      a.id === 'city_bike' && (a.distanceMeters ?? 0) > 25000 ? 45 : 0;
    const bBikePenalty =
      b.id === 'city_bike' && (b.distanceMeters ?? 0) > 25000 ? 45 : 0;
    return (
      aMins + aTransfers + aBikePenalty - (bMins + bTransfers + bBikePenalty)
    );
  });

  return scored[0] ?? null;
}

export function findBestRerouteAlternative(
  routes: ComputedRouteOption[],
  selectedRoute: ComputedRouteOption | null
): ComputedRouteOption | null {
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
}

export function buildTransitStopsAndUpstream(params: {
  segmentId: string;
  vehicleKind: TransitVehicleKind;
  lineCode: string;
  headsign: string | null;
  path: Array<{lat: number; lng: number}>;
  departureStopName: string | null;
  departureStopLocation: {lat: number; lng: number} | null;
  arrivalStopName: string | null;
  arrivalStopLocation: {lat: number; lng: number} | null;
  departureTimeMs: number | null;
  arrivalTimeMs: number | null;
  stopCount: number;
  isLastTransitLeg: boolean;
}): {
  stops: TransitStopPoint[];
  upstreamPath: Array<{lat: number; lng: number}>;
} {
  const {
    segmentId,
    vehicleKind,
    lineCode,
    headsign,
    path,
    departureStopName,
    departureStopLocation,
    arrivalStopName,
    arrivalStopLocation,
    departureTimeMs,
    arrivalTimeMs,
    stopCount,
    isLastTransitLeg,
  } = params;

  const boardLoc = departureStopLocation ?? path[0];
  const alightLoc = arrivalStopLocation ?? path[path.length - 1];
  if (!boardLoc || !alightLoc) {
    return {stops: [], upstreamPath: []};
  }

  const stops: TransitStopPoint[] = [];
  const upstreamPath: Array<{lat: number; lng: number}> = [];

  const legDurationMs =
    departureTimeMs !== null &&
    arrivalTimeMs !== null &&
    arrivalTimeMs > departureTimeMs
      ? arrivalTimeMs - departureTimeMs
      : Math.max(1, stopCount) * 180000;

  const rawPerStopMs = legDurationMs / Math.max(1, stopCount);
  const perStopMs =
    vehicleKind === 'train'
      ? Math.max(240000, Math.min(720000, rawPerStopMs))
      : Math.max(120000, Math.min(360000, rawPerStopMs));

  const upstreamSpacingMeters =
    vehicleKind === 'train'
      ? 1600
      : vehicleKind === 'metro'
        ? 600
        : vehicleKind === 'tram'
          ? 450
          : 420;

  const nextRef = path[Math.min(3, path.length - 1)] ?? alightLoc;
  const forwardBearing = computeBearingDegrees(boardLoc, nextRef);
  const reverseBearing = (forwardBearing + 180) % 360;

  const upstreamCount = 3;
  for (let i = upstreamCount; i >= 1; i--) {
    const loc = offsetLatLng(
      boardLoc,
      reverseBearing,
      upstreamSpacingMeters * i
    );
    upstreamPath.push(loc);
    stops.push({
      id: `${segmentId}-up-${i}`,
      name:
        i === upstreamCount
          ? `Upstream Terminus (${lineCode})`
          : `Upstream Stop -${i} (${lineCode})`,
      location: loc,
      scheduledTimeMs:
        departureTimeMs !== null ? departureTimeMs - i * perStopMs : null,
      kind: 'upstream',
      stopIndex: -i,
    });
  }
  upstreamPath.push(boardLoc);

  stops.push({
    id: `${segmentId}-board`,
    name: departureStopName || 'Boarding Stop',
    location: boardLoc,
    scheduledTimeMs: departureTimeMs,
    kind: 'board',
    stopIndex: 0,
  });

  const intermediateCount =
    stopCount > 1 ? Math.min(stopCount - 1, 24) : 0;
  for (let i = 1; i <= intermediateCount; i++) {
    const frac = i / (intermediateCount + 1);
    const traced = tracePathAtProgress(path, frac);
    const loc = traced.position ?? boardLoc;
    const schedMs =
      departureTimeMs !== null && arrivalTimeMs !== null
        ? Math.round(departureTimeMs + (arrivalTimeMs - departureTimeMs) * frac)
        : null;
    stops.push({
      id: `${segmentId}-mid-${i}`,
      name: `Stop ${i} (${lineCode}${headsign ? ` → ${headsign}` : ''})`,
      location: loc,
      scheduledTimeMs: schedMs,
      kind: 'intermediate',
      stopIndex: i,
    });
  }

  stops.push({
    id: `${segmentId}-alight`,
    name: arrivalStopName || 'Alighting Stop',
    location: alightLoc,
    scheduledTimeMs: arrivalTimeMs,
    kind: isLastTransitLeg ? 'last_stop' : 'alight',
    stopIndex: intermediateCount + 1,
  });

  return {stops, upstreamPath};
}

export function computeLiveVehicleStates(
  segments: TransitSegmentInfo[],
  liveTimeMs: number
): LiveVehicleState[] {
  return segments
    .map((seg): LiveVehicleState | null => {
      if (seg.path.length === 0) return null;
      const depMs = seg.departureTimeMs;
      const arrMs = seg.arrivalTimeMs;
      const vehicleNumberLabel = seg.tripNumber
        ? `${seg.vehicleLabel} ${seg.lineCode} (#${seg.tripNumber})`
        : `${seg.vehicleLabel} ${seg.lineCode}`;

      const startPos = seg.departureStopLocation ?? seg.path[0];

      if (depMs === null || arrMs === null || arrMs <= depMs) {
        return {
          segment: seg,
          status: 'approaching',
          progress01: 0,
          position: startPos,
          tracedPath: [startPos],
          upstreamTracedPath: seg.upstreamPath,
          countdownText: 'Scheduled',
          vehicleNumberLabel,
          stopsAway: 0,
          currentStopLabel: `Scheduled at ${seg.departureStopName || 'stop'}`,
        };
      }

      if (liveTimeMs < depMs) {
        const upstreamStops = seg.stops.filter((s) => s.kind === 'upstream');
        const upstreamStartMs =
          upstreamStops[0]?.scheduledTimeMs ?? depMs - 6 * 60000;
        const approachSpan = Math.max(60000, depMs - upstreamStartMs);
        const approachProgress = Math.max(
          0,
          Math.min(1, (liveTimeMs - upstreamStartMs) / approachSpan)
        );
        const upstreamPath =
          seg.upstreamPath.length >= 2 ? seg.upstreamPath : [startPos];
        const tracedUpstream = tracePathAtProgress(
          upstreamPath,
          approachProgress
        );
        const currentPos = tracedUpstream.position ?? upstreamPath[0] ?? startPos;
        const stopsAway = Math.max(
          1,
          Math.ceil((1 - approachProgress) * Math.max(1, upstreamStops.length))
        );
        const timeLeftText = formatCountdown(depMs - liveTimeMs);

        return {
          segment: seg,
          status: 'approaching',
          progress01: 0,
          position: currentPos,
          tracedPath: [startPos],
          upstreamTracedPath:
            tracedUpstream.tracedPath.length >= 2
              ? tracedUpstream.tracedPath
              : upstreamPath,
          countdownText: `In ${timeLeftText} · ${stopsAway} stop${stopsAway > 1 ? 's' : ''} away`,
          vehicleNumberLabel,
          stopsAway,
          currentStopLabel:
            liveTimeMs >= upstreamStartMs
              ? `En route to ${seg.departureStopName || 'your stop'} (${stopsAway} stop${stopsAway > 1 ? 's' : ''} away)`
              : `At upstream terminus · Departs in ${timeLeftText}`,
        };
      }

      if (liveTimeMs >= arrMs) {
        const endPos =
          seg.arrivalStopLocation ?? seg.path[seg.path.length - 1];
        return {
          segment: seg,
          status: 'arrived',
          progress01: 1,
          position: endPos,
          tracedPath: seg.path,
          upstreamTracedPath: [],
          countdownText: seg.isLastTransitLeg ? 'At Last Stop' : 'Arrived',
          vehicleNumberLabel,
          stopsAway: 0,
          currentStopLabel: `Arrived at ${seg.arrivalStopName || 'stop'}`,
        };
      }

      const progress01 = (liveTimeMs - depMs) / (arrMs - depMs);
      const {position, tracedPath} = tracePathAtProgress(seg.path, progress01);
      const nextStop = seg.stops.find(
        (s) =>
          s.kind !== 'upstream' &&
          s.scheduledTimeMs !== null &&
          s.scheduledTimeMs > liveTimeMs
      );
      return {
        segment: seg,
        status: 'en_route',
        progress01,
        position: position ?? seg.path[0],
        tracedPath,
        upstreamTracedPath: [],
        countdownText: `${formatCountdown(arrMs - liveTimeMs)} left`,
        vehicleNumberLabel,
        stopsAway: 0,
        currentStopLabel: nextStop
          ? `Next stop: ${nextStop.name} (${formatClockTime(nextStop.scheduledTimeMs)})`
          : `Approaching ${seg.arrivalStopName || 'stop'}`,
      };
    })
    .filter((v): v is LiveVehicleState => v !== null);
}

const TWI_VEHICLE_LABELS: Record<TransitVehicleKind, string> = {
  bus: 'bɔs',
  tram: 'tram',
  train: 'keteke',
  metro: 'mɛtro',
  other: 'kaa',
};

export function buildRouteAnnouncementText(
  route: ComputedRouteOption,
  language: VoiceLanguage = 'en'
): string {
  if (language === 'tw') {
    const legPhrases = route.transitSegments.map((seg) => {
      const boardTime = formatClockTime(seg.departureTimeMs);
      const alightTime = formatClockTime(seg.arrivalTimeMs);
      const vehicleTw = TWI_VEHICLE_LABELS[seg.vehicleKind] ?? 'kaa';
      const dir = seg.headsign ? ` a ɛrekɔ ${seg.headsign}` : '';
      const boardAt = seg.departureStopName
        ? ` firi ${seg.departureStopName}`
        : '';
      const timePart = boardTime !== '--:--' ? `, ɛbɛba ${boardTime}` : '';
      const endStop = seg.isLastTransitLeg
        ? `Wo gyinabea a ɛtwa toɔ ne ${seg.arrivalStopName || 'gyinabea a ɛtwa toɔ'}${alightTime !== '--:--' ? ` wɔ ${alightTime}` : ''}.`
        : `Sesa kɔ foforɔ wɔ ${seg.arrivalStopName || 'gyinabea a ɛdi hɔ'}${alightTime !== '--:--' ? ` wɔ ${alightTime}` : ''}.`;
      return `Fa ${vehicleTw} ${seg.lineCode}${dir}${boardAt}${timePart}. ${endStop}`;
    });

    const walkNote =
      route.finalTransitStop && route.finalTransitStop.walkingMinutesAfter > 0
        ? ` Afei nante simma ${route.finalTransitStop.walkingMinutesAfter} kɔ faako a worekɔ.`
        : '';

    return `${legPhrases.join(' ')}${walkNote}`;
  }

  const legPhrases = route.transitSegments.map((seg) => {
    const boardTime = formatClockTime(seg.departureTimeMs);
    const alightTime = formatClockTime(seg.arrivalTimeMs);
    const dir = seg.headsign ? ` toward ${seg.headsign}` : '';
    const boardAt = seg.departureStopName
      ? ` from ${seg.departureStopName}`
      : '';
    const timePart =
      boardTime !== '--:--' ? `, arriving at ${boardTime}` : '';
    const endStop = seg.isLastTransitLeg
      ? `Your last stop is ${seg.arrivalStopName || 'the final stop'}${alightTime !== '--:--' ? ` at ${alightTime}` : ''}.`
      : `Transfer at ${seg.arrivalStopName || 'next stop'}${alightTime !== '--:--' ? ` at ${alightTime}` : ''}.`;
    return `Take ${seg.vehicleLabel} ${seg.lineCode}${dir}${boardAt}${timePart}. ${endStop}`;
  });

  const walkNote =
    route.finalTransitStop && route.finalTransitStop.walkingMinutesAfter > 0
      ? ` Then walk ${route.finalTransitStop.walkingMinutesAfter} minutes to your destination.`
      : '';

  return `${legPhrases.join(' ')}${walkNote}`;
}

export function buildTrip360Keyframes(
  route: ComputedRouteOption | null,
  maxFrames = 26
): Trip360Keyframe[] {
  if (!route || route.steps.length === 0) return [];

  const totalDist = Math.max(
    1,
    route.steps.reduce((acc, s) => acc + Math.max(20, s.distanceMeters), 0)
  );

  const rawFrames: Omit<Trip360Keyframe, 'index' | 'progress01'>[] = [];

  route.steps.forEach((step, stepIdx) => {
    const stepPath =
      step.path && step.path.length >= 2
        ? step.path
        : [step.startLocation, step.endLocation];

    const stepDist = Math.max(20, step.distanceMeters);
    const minForStep = step.transit ? 3 : 1;
    const proportional = Math.round((stepDist / totalDist) * maxFrames);
    const frameCount = Math.max(minForStep, Math.min(10, proportional));

    const modeLabel = step.transit
      ? `${step.transit.vehicleLabel} ${step.transit.lineCode}`
      : step.travelMode === 'WALKING'
        ? 'Walk'
        : step.travelMode === 'BICYCLING'
          ? 'City Bike'
          : 'Route';

    const color = step.transit
      ? step.transit.color
      : step.travelMode === 'BICYCLING'
        ? '#16A34A'
        : step.travelMode === 'WALKING'
          ? '#475569'
          : '#2563EB';

    for (let i = 0; i < frameCount; i++) {
      const ratio = frameCount === 1 ? 0 : i / (frameCount - 1);
      const {position} = tracePathAtProgress(stepPath, ratio);
      const lookAhead = tracePathAtProgress(
        stepPath,
        Math.min(1, ratio + 0.08)
      ).position;

      if (!position) continue;
      const heading =
        lookAhead &&
        (lookAhead.lat !== position.lat || lookAhead.lng !== position.lng)
          ? computeBearingDegrees(position, lookAhead)
          : computeBearingDegrees(step.startLocation, step.endLocation);

      let stopNote: string | null = null;
      let isLastStop = false;
      if (step.transit) {
        if (i === 0 && step.transit.departureStopName) {
          stopNote = `Board ${step.transit.departureStopName} (${formatClockTime(step.transit.departureTimeMs)})`;
        } else if (i === frameCount - 1 && step.transit.arrivalStopName) {
          isLastStop = step.transit.isLastTransitLeg;
          stopNote = `${isLastStop ? 'LAST STOP: ' : 'Get off: '}${step.transit.arrivalStopName} (${formatClockTime(step.transit.arrivalTimeMs)})`;
        } else if (step.transit.headsign) {
          stopNote = `Toward ${step.transit.headsign}`;
        }
      }

      rawFrames.push({
        lat: position.lat,
        lng: position.lng,
        heading,
        instruction: step.instruction,
        stepIndex: stepIdx,
        modeLabel,
        color,
        isTramOrTransit: Boolean(step.transit),
        stopNote,
        isLastStop,
      });
    }
  });

  const stride =
    rawFrames.length > maxFrames ? Math.ceil(rawFrames.length / maxFrames) : 1;
  const sampled = rawFrames.filter(
    (_, idx) => idx === 0 || idx === rawFrames.length - 1 || idx % stride === 0
  );

  const count = sampled.length;
  return sampled.map((frame, idx) => ({
    ...frame,
    index: idx,
    progress01: count <= 1 ? 1 : idx / (count - 1),
  }));
}
