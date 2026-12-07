import type {
  ComputedRouteOption,
  HazardType,
  TransitVehicleKind,
  Trip360Keyframe,
} from '../types/mobility';

export function haversineMeters(
  a: {lat: number; lng: number},
  b: {lat: number; lng: number}
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function minDistanceToPathMeters(
  point: {lat: number; lng: number},
  path: Array<{lat: number; lng: number}>
): number {
  if (path.length === 0) return Infinity;
  // Sample every Nth vertex for long routes so check stays sub-millisecond
  const stride = path.length > 250 ? Math.ceil(path.length / 250) : 1;
  let min = Infinity;
  for (let i = 0; i < path.length; i += stride) {
    const d = haversineMeters(point, path[i]);
    if (d < min) min = d;
  }
  const last = path[path.length - 1];
  const dLast = haversineMeters(point, last);
  return Math.min(min, dLast);
}

export function computeBearingDegrees(
  from: {lat: number; lng: number},
  to: {lat: number; lng: number}
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 min';
  const totalMins = Math.max(1, Math.round(ms / 60000));
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function formatHoursDecimal(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.00 hrs';
  const hours = ms / 3600000;
  if (hours < 1) {
    return `${hours.toFixed(2)} hrs`;
  }
  return `${hours.toFixed(1)} hrs`;
}

export function formatArrivalClock(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return '--:--';
  const arrival = new Date(Date.now() + durationMs);
  return arrival.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

export function formatClockTime(epochMs: number | null | undefined): string {
  if (epochMs === null || epochMs === undefined || !Number.isFinite(epochMs)) {
    return '--:--';
  }
  return new Date(epochMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(diffMs: number): string {
  if (!Number.isFinite(diffMs) || diffMs <= 0) return '0s';
  const totalSec = Math.round(diffMs / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (totalMin < 60) {
    return `${totalMin}m ${remSec.toString().padStart(2, '0')}s`;
  }
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${mins.toString().padStart(2, '0')}m`;
}

export function tracePathAtProgress(
  path: Array<{lat: number; lng: number}>,
  progress01: number
): {
  position: {lat: number; lng: number} | null;
  tracedPath: Array<{lat: number; lng: number}>;
} {
  if (path.length === 0) return {position: null, tracedPath: []};
  if (path.length === 1) return {position: path[0], tracedPath: [path[0]]};

  const clamped = Math.max(0, Math.min(1, progress01));
  if (clamped <= 0) return {position: path[0], tracedPath: [path[0]]};
  if (clamped >= 1) {
    return {position: path[path.length - 1], tracedPath: path};
  }

  let totalMeters = 0;
  const segLengths: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const len = haversineMeters(path[i], path[i + 1]);
    segLengths.push(len);
    totalMeters += len;
  }

  if (totalMeters <= 0) return {position: path[0], tracedPath: [path[0]]};

  const targetDist = totalMeters * clamped;
  let accum = 0;
  const traced: Array<{lat: number; lng: number}> = [path[0]];

  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (accum + segLen >= targetDist) {
      const ratio = segLen > 0 ? (targetDist - accum) / segLen : 0;
      const a = path[i];
      const b = path[i + 1];
      const interp = {
        lat: a.lat + (b.lat - a.lat) * ratio,
        lng: a.lng + (b.lng - a.lng) * ratio,
      };
      traced.push(interp);
      return {position: interp, tracedPath: traced};
    }
    accum += segLen;
    traced.push(path[i + 1]);
  }

  return {position: path[path.length - 1], tracedPath: path};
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

  // Ensure total frames stay crisp and bounded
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

const TRANSIT_COLOR_PALETTES: Record<TransitVehicleKind, string[]> = {
  bus: ['#EA580C', '#DC2626', '#D97706'],
  tram: ['#9333EA', '#DB2777', '#7C3AED'],
  train: ['#1D4ED8', '#0369A1', '#4338CA'],
  metro: ['#0D9488', '#059669', '#0F766E'],
  other: ['#475569', '#334155'],
};

export function getTransitSegmentColor(
  kind: TransitVehicleKind,
  occurrenceIndex: number
): string {
  const palette = TRANSIT_COLOR_PALETTES[kind];
  return palette[Math.abs(occurrenceIndex) % palette.length];
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const HAZARD_META: Record<
  HazardType,
  {label: string; shortLabel: string; color: string; bg: string}
> = {
  accident: {
    label: 'Collision / Accident',
    shortLabel: 'Accident',
    color: '#DC2626',
    bg: 'bg-red-600 text-white',
  },
  jam: {
    label: 'Heavy Congestion',
    shortLabel: 'Traffic Jam',
    color: '#EA580C',
    bg: 'bg-orange-600 text-white',
  },
  closure: {
    label: 'Road Closure',
    shortLabel: 'Closed',
    color: '#B91C1C',
    bg: 'bg-red-700 text-white',
  },
  construction: {
    label: 'Roadwork / Construction',
    shortLabel: 'Work Zone',
    color: '#D97706',
    bg: 'bg-amber-600 text-white',
  },
  police: {
    label: 'Enforcement / Radar',
    shortLabel: 'Enforcement',
    color: '#2563EB',
    bg: 'bg-blue-600 text-white',
  },
  bike_hazard: {
    label: 'Bike Lane Blocked',
    shortLabel: 'Bike Hazard',
    color: '#0D9488',
    bg: 'bg-teal-600 text-white',
  },
  bus_blockage: {
    label: 'Bus Lane Obstruction',
    shortLabel: 'Bus Blocked',
    color: '#9333EA',
    bg: 'bg-purple-600 text-white',
  },
  pothole: {
    label: 'Pothole / Debris',
    shortLabel: 'Pothole',
    color: '#64748B',
    bg: 'bg-slate-600 text-white',
  },
};

export function checkAndDispatchQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');
  const upper = msg.toUpperCase();
  if (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTA') ||
    upper.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}
