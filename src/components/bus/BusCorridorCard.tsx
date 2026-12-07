import React from 'react';
import {Clock} from 'lucide-react';
import {BUS_CORRIDOR_STATUS_META} from '../../constants/mobility';
import type {BusCorridor, BusLaneStatus} from '../../types/mobility';

interface BusCorridorCardProps {
  corridor: BusCorridor;
  busy: boolean;
  onUpdateStatus: (id: string, status: BusLaneStatus) => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
}

const STATUS_ACTIONS: ReadonlyArray<{
  status: BusLaneStatus;
  label: string;
  activeClass: string;
}> = [
  {
    status: 'clear',
    label: 'Mark Clear',
    activeClass:
      'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  {
    status: 'moderate',
    label: 'Slow Queue',
    activeClass:
      'border-amber-600 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  },
  {
    status: 'blocked',
    label: 'Blocked',
    activeClass:
      'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  },
];

export const BusCorridorCard: React.FC<BusCorridorCardProps> = ({
  corridor,
  busy,
  onUpdateStatus,
  onFocusLocation,
}) => {
  const statusMeta = BUS_CORRIDOR_STATUS_META[corridor.status];

  return (
    <article className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className={`font-semibold ${statusMeta.textClass}`}>
              {statusMeta.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Routes {corridor.routeCodes.join(', ')}
            </span>
          </div>
          <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {corridor.name}
          </h4>
        </div>
        <button
          type="button"
          onClick={() => {
            const mid = corridor.path[Math.floor(corridor.path.length / 2)];
            if (mid) {
              onFocusLocation({lat: mid.lat, lng: mid.lng, zoom: 15});
            }
          }}
          className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950"
        >
          Focus
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
        <span>{corridor.avgSpeedKmh} km/h avg</span>
        <span aria-hidden="true">·</span>
        <span>
          {corridor.delayMinutes > 0
            ? `+${corridor.delayMinutes} min delay`
            : 'On schedule'}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {corridor.activeNote}
      </p>

      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>{corridor.enforcementHours}</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 pt-1">
        {STATUS_ACTIONS.map((btn) => (
          <button
            key={btn.status}
            type="button"
            disabled={busy}
            onClick={() => onUpdateStatus(corridor.id, btn.status)}
            className={`min-h-[36px] rounded-lg border px-2 text-xs font-medium transition-colors ${
              corridor.status === btn.status
                ? btn.activeClass
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </article>
  );
};
