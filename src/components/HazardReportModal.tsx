import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  Construction,
  Crosshair,
  Loader2,
  MapPin,
  OctagonAlert,
  ShieldAlert,
  TrafficCone,
  X,
} from 'lucide-react';
import type {
  HazardSeverity,
  HazardType,
  LaneAffected,
} from '../types/mobility';
import type {CreateHazardInput} from '../hooks/useMobilityStream';
import {HAZARD_META} from '../utils/geo';

interface HazardReportModalProps {
  isOpen: boolean;
  initialCoords: {lat: number; lng: number};
  userCoords: {lat: number; lng: number} | null;
  onClose: () => void;
  onSubmit: (input: CreateHazardInput) => Promise<unknown>;
}

const HAZARD_OPTIONS: Array<{
  type: HazardType;
  label: string;
  defaultLane: LaneAffected;
  defaultSeverity: HazardSeverity;
  icon: React.ReactNode;
}> = [
  {
    type: 'accident',
    label: 'Accident',
    defaultLane: 'general',
    defaultSeverity: 'severe',
    icon: <AlertTriangle className="h-5 w-5" />,
  },
  {
    type: 'jam',
    label: 'Traffic Jam',
    defaultLane: 'general',
    defaultSeverity: 'moderate',
    icon: <TrafficCone className="h-5 w-5" />,
  },
  {
    type: 'closure',
    label: 'Road Closed',
    defaultLane: 'general',
    defaultSeverity: 'severe',
    icon: <OctagonAlert className="h-5 w-5" />,
  },
  {
    type: 'construction',
    label: 'Work Zone',
    defaultLane: 'general',
    defaultSeverity: 'moderate',
    icon: <Construction className="h-5 w-5" />,
  },
  {
    type: 'bus_blockage',
    label: 'Bus Lane Blocked',
    defaultLane: 'bus_lane',
    defaultSeverity: 'moderate',
    icon: <Bus className="h-5 w-5" />,
  },
  {
    type: 'bike_hazard',
    label: 'Bike Lane Hazard',
    defaultLane: 'bike_lane',
    defaultSeverity: 'moderate',
    icon: <Bike className="h-5 w-5" />,
  },
  {
    type: 'police',
    label: 'Enforcement',
    defaultLane: 'general',
    defaultSeverity: 'low',
    icon: <ShieldAlert className="h-5 w-5" />,
  },
  {
    type: 'pothole',
    label: 'Pothole / Debris',
    defaultLane: 'bike_lane',
    defaultSeverity: 'low',
    icon: <AlertTriangle className="h-5 w-5" />,
  },
];

export const HazardReportModal: React.FC<HazardReportModalProps> = ({
  isOpen,
  initialCoords,
  userCoords,
  onClose,
  onSubmit,
}) => {
  const [type, setType] = useState<HazardType>('jam');
  const [severity, setSeverity] = useState<HazardSeverity>('moderate');
  const [laneAffected, setLaneAffected] = useState<LaneAffected>('general');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coords, setCoords] = useState(initialCoords);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCoords(initialCoords);
      setError(null);
    }
  }, [isOpen, initialCoords]);

  if (!isOpen) return null;

  const handleSelectType = (opt: (typeof HAZARD_OPTIONS)[number]) => {
    setType(opt.type);
    setLaneAffected(opt.defaultLane);
    setSeverity(opt.defaultSeverity);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const effectiveTitle =
      title.trim() ||
      `${HAZARD_META[type].label} reported near ${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`;

    try {
      await onSubmit({
        type,
        severity,
        laneAffected,
        title: effectiveTitle,
        description: description.trim(),
        address: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
        lat: coords.lat,
        lng: coords.lng,
        reportedBy: 'Live Reporter',
      });
      setTitle('');
      setDescription('');
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit hazard report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-hazard-title"
    >
      <div className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2
              id="report-hazard-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Report Live Hazard
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Broadcasts immediately to nearby drivers, transit riders, and cyclists
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Close report dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Incident Type
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {HAZARD_OPTIONS.map((opt) => {
                const active = type === opt.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => handleSelectType(opt)}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.icon}
                    <span className="leading-tight">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Lane Affected
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    {id: 'general', label: 'Traffic'},
                    {id: 'bus_lane', label: 'Bus'},
                    {id: 'bike_lane', label: 'Bike'},
                  ] as const
                ).map((lane) => (
                  <button
                    key={lane.id}
                    type="button"
                    onClick={() => setLaneAffected(lane.id)}
                    className={`min-h-[36px] rounded-lg px-2 text-xs font-medium transition-colors ${
                      laneAffected === lane.id
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {lane.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Severity
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(['low', 'moderate', 'severe'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverity(sev)}
                    className={`min-h-[36px] rounded-lg px-2 text-xs font-medium capitalize transition-colors ${
                      severity === sev
                        ? sev === 'severe'
                          ? 'bg-red-600 text-white shadow-sm'
                          : sev === 'moderate'
                            ? 'bg-amber-600 text-white shadow-sm'
                            : 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="hazard-summary"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Quick Summary
            </label>
            <input
              id="hazard-summary"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. ${HAZARD_META[type].label} near intersection`}
              maxLength={120}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="hazard-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Details (Optional)
            </label>
            <textarea
              id="hazard-notes"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Which lane is blocked, estimated delay, or detour tip..."
              maxLength={280}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <MapPin className="h-4 w-4 text-blue-600" />
              <span className="font-mono tabular-nums">
                {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </span>
            </div>
            {userCoords && (
              <button
                type="button"
                onClick={() => setCoords(userCoords)}
                className="flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Snap to GPS</span>
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <span>Broadcast Alert</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
