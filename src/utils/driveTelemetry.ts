import type {
  ComputedRouteOption,
  HazardReport,
  RouteStepInfo,
  SpeedSignPoint,
  TrafficIntervalSegment,
  TrafficSpeedLevel,
  TravelModeKey,
} from '../types/mobility';
import {haversineMeters, tracePathAtProgress} from './geo';

export type ManeuverDirection =
  | 'LEFT'
  | 'RIGHT'
  | 'SLIGHT_LEFT'
  | 'SLIGHT_RIGHT'
  | 'UTURN'
  | 'ROUNDABOUT'
  | 'STRAIGHT'
  | 'ARRIVE';

export interface AheadAlertItem {
  id: string;
  kind: 'traffic_jam' | 'traffic_slow' | 'speed_sign' | 'hazard';
  title: string;
  subtitle: string;
  distanceMeters: number;
  location: {lat: number; lng: number};
  speedLimitKmh?: number;
}

export interface DriveAheadState {
  distanceAlongRouteMeters: number;
  totalRouteMeters: number;
  remainingDistanceMeters: number;
  remainingDurationMs: number;
  progress01: number;
  currentSpeedLimitKmh: number;
  currentRoadLabel: string;
  currentStepIndex: number;
  nextTurnStep: RouteStepInfo | null;
  followingStep: RouteStepInfo | null;
  distanceToNextTurnMeters: number;
  nextTurnDirection: ManeuverDirection;
  aheadItems: AheadAlertItem[];
}

export function inferStepSpeedLimitKmh(
  instruction: string,
  distanceMeters: number,
  travelMode: TravelModeKey
): number {
  if (travelMode === 'BICYCLING') return 25;
  if (travelMode === 'WALKING') return 5;

  const text = instruction.toLowerCase();
  if (
    /\b(e\d{2,3}|a\d{1,3}|r0|motorway|highway|autoroute|autosnelweg)\b/.test(
      text
    )
  ) {
    return 120;
  }
  if (/\b(zone 30|school|fietsstraat|erf|woonerf)\b/.test(text)) {
    return 30;
  }
  if (
    /\b(ring|r\d{1,2}|n\d{1,3}|chaussée|steenweg|boulevard|laan|avenue|express)\b/.test(
      text
    ) ||
    distanceMeters >= 2400
  ) {
    return distanceMeters >= 4500 ? 90 : 70;
  }
  if (distanceMeters < 180 && /\b(turn|roundabout|exit|ramp)\b/.test(text)) {
    return 30;
  }
  return 50;
}

export function extractRoadLabel(instruction: string): string {
  const cleaned = instruction.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const ontoMatch = cleaned.match(/\b(?:onto|on|toward|towards)\s+([^,.;]+)/i);
  if (ontoMatch?.[1]) {
    return ontoMatch[1].trim().slice(0, 40);
  }
  return cleaned.slice(0, 40) || 'Route';
}

export function buildRouteSpeedSigns(
  steps: RouteStepInfo[],
  travelMode: TravelModeKey
): SpeedSignPoint[] {
  if (travelMode !== 'DRIVING' || steps.length === 0) return [];

  const signs: SpeedSignPoint[] = [];
  let cumulativeMeters = 0;
  let prevLimit: number | null = null;

  steps.forEach((step, idx) => {
    const limit = inferStepSpeedLimitKmh(
      step.instruction,
      step.distanceMeters,
      travelMode
    );
    if (prevLimit === null || limit !== prevLimit) {
      signs.push({
        id: `speed-sign-${idx}-${limit}`,
        speedLimitKmh: limit,
        location: step.startLocation,
        distanceAlongRouteMeters: cumulativeMeters,
        roadLabel: extractRoadLabel(step.instruction),
      });
      prevLimit = limit;
    }
    cumulativeMeters += step.distanceMeters;
  });

  return signs;
}

export function buildTrafficIntervals(
  route: google.maps.routes.Route,
  pathCoords: Array<{lat: number; lng: number}>
): TrafficIntervalSegment[] {
  const rawIntervals = route.travelAdvisory?.speedReadingIntervals ?? [];
  if (rawIntervals.length === 0 || pathCoords.length < 2) return [];

  const cumulative: number[] = [0];
  for (let i = 1; i < pathCoords.length; i++) {
    cumulative.push(
      cumulative[i - 1] + haversineMeters(pathCoords[i - 1], pathCoords[i])
    );
  }

  return rawIntervals
    .map((iv, idx): TrafficIntervalSegment | null => {
      const startIdx = Math.max(
        0,
        Math.min(pathCoords.length - 1, iv.startPolylinePointIndex ?? 0)
      );
      const endIdx = Math.max(
        startIdx,
        Math.min(
          pathCoords.length - 1,
          iv.endPolylinePointIndex ?? pathCoords.length - 1
        )
      );
      const speed = (iv.speed ?? 'NORMAL') as TrafficSpeedLevel;
      const distStart = cumulative[startIdx] ?? 0;
      const distEnd = cumulative[endIdx] ?? distStart;

      return {
        id: `traffic-iv-${idx}`,
        speed,
        startPolylinePointIndex: startIdx,
        endPolylinePointIndex: endIdx,
        startLocation: pathCoords[startIdx],
        endLocation: pathCoords[endIdx],
        distanceAlongRouteMeters: distStart,
        lengthMeters: Math.max(0, distEnd - distStart),
      };
    })
    .filter((x): x is TrafficIntervalSegment => x !== null);
}

export function parseManeuverDirection(
  maneuver: string,
  instruction: string
): ManeuverDirection {
  const m = `${maneuver} ${instruction}`.toUpperCase();
  if (m.includes('ARRIVE') || m.includes('DESTINATION')) return 'ARRIVE';
  if (m.includes('UTURN') || m.includes('U-TURN')) return 'UTURN';
  if (m.includes('ROUNDABOUT') || m.includes('ROTARY')) return 'ROUNDABOUT';
  if (m.includes('SLIGHT_LEFT') || m.includes('KEEP_LEFT') || m.includes('SLIGHT LEFT')) {
    return 'SLIGHT_LEFT';
  }
  if (m.includes('SLIGHT_RIGHT') || m.includes('KEEP_RIGHT') || m.includes('SLIGHT RIGHT')) {
    return 'SLIGHT_RIGHT';
  }
  if (m.includes('LEFT')) return 'LEFT';
  if (m.includes('RIGHT')) return 'RIGHT';
  return 'STRAIGHT';
}

export function computeDriveAheadState(
  route: ComputedRouteOption,
  userPos: {lat: number; lng: number},
  travelMode: TravelModeKey
): DriveAheadState {
  const path = route.path;
  const totalRouteMeters = Math.max(1, route.distanceMeters);

  // Project userPos onto route path
  let bestIdx = 0;
  let bestDist = Infinity;
  let accumMeters = 0;
  let bestAlongMeters = 0;

  for (let i = 0; i < path.length; i++) {
    if (i > 0) {
      accumMeters += haversineMeters(path[i - 1], path[i]);
    }
    const d = haversineMeters(userPos, path[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
      bestAlongMeters = accumMeters;
    }
  }

  const progress01 = Math.max(
    0,
    Math.min(1, bestAlongMeters / totalRouteMeters)
  );
  const remainingDistanceMeters = Math.max(
    0,
    totalRouteMeters - bestAlongMeters
  );
  const remainingDurationMs = Math.max(
    0,
    Math.round(route.durationMillis * (1 - progress01))
  );

  // Find current step and next turn step
  let stepStartMeters = 0;
  let currentStepIndex = 0;
  for (let i = 0; i < route.steps.length; i++) {
    const stepEnd = stepStartMeters + route.steps[i].distanceMeters;
    if (bestAlongMeters <= stepEnd || i === route.steps.length - 1) {
      currentStepIndex = i;
      break;
    }
    stepStartMeters = stepEnd;
  }

  const currentStep = route.steps[currentStepIndex] ?? null;
  const nextTurnStep =
    route.steps[currentStepIndex + 1] ?? currentStep ?? null;
  const followingStep = route.steps[currentStepIndex + 2] ?? null;

  const currentStepEndMeters =
    stepStartMeters + (currentStep?.distanceMeters ?? 0);
  const distanceToNextTurnMeters =
    currentStepIndex + 1 < route.steps.length
      ? Math.max(0, Math.round(currentStepEndMeters - bestAlongMeters))
      : Math.round(remainingDistanceMeters);

  const nextTurnDirection = nextTurnStep
    ? parseManeuverDirection(nextTurnStep.maneuver, nextTurnStep.instruction)
    : 'ARRIVE';

  // Current speed limit
  let currentSpeedLimitKmh = currentStep
    ? inferStepSpeedLimitKmh(
        currentStep.instruction,
        currentStep.distanceMeters,
        travelMode
      )
    : 50;
  for (const sign of route.speedSigns) {
    if (sign.distanceAlongRouteMeters <= bestAlongMeters + 15) {
      currentSpeedLimitKmh = sign.speedLimitKmh;
    }
  }

  const currentRoadLabel = currentStep
    ? extractRoadLabel(currentStep.instruction)
    : route.summaryLabel;

  // Build ahead items (traffic jams/slowdowns, speed limit changes, hazards)
  const aheadItems: AheadAlertItem[] = [];

  for (const iv of route.trafficIntervals) {
    if (iv.speed === 'NORMAL') continue;
    const distAhead = iv.distanceAlongRouteMeters - bestAlongMeters;
    if (distAhead >= -80 && distAhead <= 5000) {
      aheadItems.push({
        id: iv.id,
        kind: iv.speed === 'TRAFFIC_JAM' ? 'traffic_jam' : 'traffic_slow',
        title:
          iv.speed === 'TRAFFIC_JAM'
            ? 'Heavy traffic jam ahead'
            : 'Slow-moving traffic ahead',
        subtitle: `${Math.round(iv.lengthMeters)} m stretch`,
        distanceMeters: Math.max(0, Math.round(distAhead)),
        location: iv.startLocation,
      });
    }
  }

  for (const sign of route.speedSigns) {
    const distAhead = sign.distanceAlongRouteMeters - bestAlongMeters;
    if (
      distAhead > 25 &&
      distAhead <= 3000 &&
      sign.speedLimitKmh !== currentSpeedLimitKmh
    ) {
      aheadItems.push({
        id: sign.id,
        kind: 'speed_sign',
        title: `Speed limit ${sign.speedLimitKmh} km/h`,
        subtitle: sign.roadLabel,
        distanceMeters: Math.round(distAhead),
        location: sign.location,
        speedLimitKmh: sign.speedLimitKmh,
      });
    }
  }

  for (const hz of route.hazardsNearby) {
    const hzPos = {lat: hz.lat, lng: hz.lng};
    // Find nearest point on route for hazard
    let hzAlong = 0;
    let hzAccum = 0;
    let hzMin = Infinity;
    for (let i = 0; i < path.length; i++) {
      if (i > 0) hzAccum += haversineMeters(path[i - 1], path[i]);
      const d = haversineMeters(hzPos, path[i]);
      if (d < hzMin) {
        hzMin = d;
        hzAlong = hzAccum;
      }
    }
    const distAhead = hzAlong - bestAlongMeters;
    if (distAhead >= -50 && distAhead <= 5000) {
      aheadItems.push({
        id: `hz-${hz.id}`,
        kind: 'hazard',
        title: hz.title,
        subtitle:
          hz.type === 'police'
            ? 'Speed camera / Enforcement'
            : hz.address || hz.type,
        distanceMeters: Math.max(0, Math.round(distAhead)),
        location: hzPos,
      });
    }
  }

  aheadItems.sort((a, b) => a.distanceMeters - b.distanceMeters);

  // Ensure bestIdx is referenced cleanly
  void bestIdx;

  return {
    distanceAlongRouteMeters: bestAlongMeters,
    totalRouteMeters,
    remainingDistanceMeters,
    remainingDurationMs,
    progress01,
    currentSpeedLimitKmh,
    currentRoadLabel,
    currentStepIndex,
    nextTurnStep,
    followingStep,
    distanceToNextTurnMeters,
    nextTurnDirection,
    aheadItems: aheadItems.slice(0, 6),
  };
}

export function getPointAlongRouteAtDistance(
  path: Array<{lat: number; lng: number}>,
  targetMeters: number,
  totalMeters: number
): {lat: number; lng: number} | null {
  if (path.length === 0) return null;
  const frac = totalMeters > 0 ? targetMeters / totalMeters : 0;
  return tracePathAtProgress(path, frac).position;
}
