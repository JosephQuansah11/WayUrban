import {TRANSIT_COLOR_PALETTES} from '../constants/mobility';
import type {
  ComputedRouteOption,
  TransitComparisonItem,
  TransitSegmentInfo,
  TransitVehicleKind,
  Trip360Keyframe,
  VoiceLanguage,
} from '../types/mobility';
import {formatClockTime, formatCountdown} from './formatters';
import {computeBearingDegrees, tracePathAtProgress} from './geo';

export interface LiveVehicleState {
  segment: TransitSegmentInfo;
  status: 'approaching' | 'en_route' | 'arrived';
  progress01: number;
  position: {lat: number; lng: number};
  tracedPath: Array<{lat: number; lng: number}>;
  countdownText: string;
  vehicleNumberLabel: string;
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

      if (depMs === null || arrMs === null || arrMs <= depMs) {
        const startPos = seg.departureStopLocation ?? seg.path[0];
        return {
          segment: seg,
          status: 'approaching',
          progress01: 0,
          position: startPos,
          tracedPath: [startPos],
          countdownText: 'Scheduled',
          vehicleNumberLabel,
        };
      }

      if (liveTimeMs < depMs) {
        const startPos = seg.departureStopLocation ?? seg.path[0];
        return {
          segment: seg,
          status: 'approaching',
          progress01: 0,
          position: startPos,
          tracedPath: [startPos],
          countdownText: `In ${formatCountdown(depMs - liveTimeMs)}`,
          vehicleNumberLabel,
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
          countdownText: seg.isLastTransitLeg ? 'At Last Stop' : 'Arrived',
          vehicleNumberLabel,
        };
      }

      const progress01 = (liveTimeMs - depMs) / (arrMs - depMs);
      const {position, tracedPath} = tracePathAtProgress(seg.path, progress01);
      return {
        segment: seg,
        status: 'en_route',
        progress01,
        position: position ?? seg.path[0],
        tracedPath,
        countdownText: `${formatCountdown(arrMs - liveTimeMs)} left`,
        vehicleNumberLabel,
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
