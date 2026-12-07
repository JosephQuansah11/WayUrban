import React from 'react';
import type {BusCorridor, BusLaneStatus} from '../../types/mobility';
import {BusCorridorCard} from './BusCorridorCard';

interface BusLanesTabProps {
  busCorridors: BusCorridor[];
  showBusLanes: boolean;
  busyId: string | null;
  onToggleBusLayer: () => void;
  onUpdateBusStatus: (id: string, status: BusLaneStatus) => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
}

export const BusLanesTab: React.FC<BusLanesTabProps> = ({
  busCorridors,
  showBusLanes,
  busyId,
  onToggleBusLayer,
  onUpdateBusStatus,
  onFocusLocation,
}) => {
  const clearCount = busCorridors.filter((c) => c.status === 'clear').length;
  const delayedCount = busCorridors.length - clearCount;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Bus Priority Lane Monitor
          </h3>
          <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {clearCount} clear · {delayedCount} impacted corridors
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleBusLayer}
          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium ${
            showBusLanes
              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
              : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
          }`}
        >
          {showBusLanes ? 'Corridors Shown' : 'Show Corridors'}
        </button>
      </div>

      <div className="space-y-3">
        {busCorridors.map((corridor) => (
          <BusCorridorCard
            key={corridor.id}
            corridor={corridor}
            busy={busyId === corridor.id}
            onUpdateStatus={onUpdateBusStatus}
            onFocusLocation={onFocusLocation}
          />
        ))}
      </div>
    </div>
  );
};
