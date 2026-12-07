import React, {useMemo, useState} from 'react';
import type {HazardReport, StreetViewPoint} from '../../types/mobility';
import {EmptyState} from '../ui/EmptyState';
import {SegmentedControl} from '../ui/SegmentedControl';
import {HazardCard} from './HazardCard';

interface AlertsTabProps {
  hazards: HazardReport[];
  busyId: string | null;
  onVoteHazard: (id: string, action: 'confirm' | 'clear') => void;
  onOpenReportModal: () => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

type LaneFilter = 'all' | 'general' | 'bus_lane' | 'bike_lane';

export const AlertsTab: React.FC<AlertsTabProps> = ({
  hazards,
  busyId,
  onVoteHazard,
  onOpenReportModal,
  onFocusLocation,
  onInspect360,
}) => {
  const [alertFilter, setAlertFilter] = useState<LaneFilter>('all');

  const filteredHazards = useMemo(() => {
    if (alertFilter === 'all') return hazards;
    return hazards.filter((h) => h.laneAffected === alertFilter);
  }, [hazards, alertFilter]);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Traffic &amp; Hazard Feed
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hazards.length} active community alerts synced across devices
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          + Report
        </button>
      </div>

      <SegmentedControl<LaneFilter>
        value={alertFilter}
        onChange={setAlertFilter}
        size="sm"
        options={[
          {id: 'all', label: 'All'},
          {id: 'general', label: 'Roads'},
          {id: 'bus_lane', label: 'Bus'},
          {id: 'bike_lane', label: 'Bike'},
        ]}
      />

      {filteredHazards.length === 0 ? (
        <EmptyState message="No active hazards reported in this lane filter." />
      ) : (
        <div className="space-y-2.5">
          {filteredHazards.map((hazard) => (
            <HazardCard
              key={hazard.id}
              hazard={hazard}
              busy={busyId === hazard.id}
              onVote={onVoteHazard}
              onFocusLocation={onFocusLocation}
              onInspect360={onInspect360}
            />
          ))}
        </div>
      )}
    </div>
  );
};
