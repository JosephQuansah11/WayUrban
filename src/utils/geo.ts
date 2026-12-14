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
  const stride = path.length > 250 ? Math.ceil(path.length / 250) : 1;
  let min = Infinity;
  for (let i = 0; i < path.length; i += stride) {
    const d = haversineMeters(point, path[i]);
    if (d < min) min = d;
  }
  const last = path[path.length - 1];
  return Math.min(min, haversineMeters(point, last));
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

export function offsetLatLng(
  origin: {lat: number; lng: number},
  bearingDeg: number,
  distanceMeters: number
): {lat: number; lng: number} {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(origin.lat);
  const lng1 = toRad(origin.lng);
  const brng = toRad(bearingDeg);
  const dByR = distanceMeters / R;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(dByR) +
      Math.cos(lat1) * Math.sin(dByR) * Math.cos(brng)
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(dByR) * Math.cos(lat1),
      Math.cos(dByR) - Math.sin(lat1) * Math.sin(lat2)
    );

  return {lat: toDeg(lat2), lng: toDeg(lng2)};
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

export function toLatLngLiteral(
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
