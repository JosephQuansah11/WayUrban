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
  return hours < 1 ? `${hours.toFixed(2)} hrs` : `${hours.toFixed(1)} hrs`;
}

export function formatArrivalClock(
  durationMs: number,
  baseTimeMs?: number
): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return '--:--';
  const base =
    baseTimeMs !== undefined && Number.isFinite(baseTimeMs)
      ? baseTimeMs
      : Date.now();
  const arrival = new Date(base + durationMs);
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

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
