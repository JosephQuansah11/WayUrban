import React from 'react';
import {CheckCircle2, Eye, MapPin, ThumbsUp} from 'lucide-react';
import {HAZARD_META} from '../../constants/mobility';
import type {HazardReport, StreetViewPoint} from '../../types/mobility';
import {formatRelativeTime} from '../../utils/formatters';

interface HazardCardProps {
  hazard: HazardReport;
  busy: boolean;
  onVote: (id: string, action: 'confirm' | 'clear') => void;
  onFocusLocation: (coords: {lat: number; lng: number; zoom?: number}) => void;
  onInspect360: (pt: StreetViewPoint) => void;
}

export const HazardCard: React.FC<HazardCardProps> = ({
  hazard,
  busy,
  onVote,
  onFocusLocation,
  onInspect360,
}) => {
  const meta = HAZARD_META[hazard.type];

  return (
    <article className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold" style={{color: meta.color}}>
              {meta.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{hazard.severity}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {formatRelativeTime(hazard.createdAt)}
            </span>
          </div>
          <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {hazard.title}
          </h4>
        </div>
      </div>

      {hazard.description && (
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {hazard.description}
        </p>
      )}

      <div className="flex items-center gap-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
        <MapPin className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{hazard.address}</span>
        <span aria-hidden="true">·</span>
        <span className="shrink-0">{hazard.confirmations} confirmed</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => onVote(hazard.id, 'confirm')}
          className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ThumbsUp className="h-3.5 w-3.5" />
          <span>Confirm</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onVote(hazard.id, 'clear')}
          className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>Cleared</span>
        </button>
        <button
          type="button"
          onClick={() =>
            onFocusLocation({lat: hazard.lat, lng: hazard.lng, zoom: 16})
          }
          className="ml-auto min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950"
        >
          Locate
        </button>
        <button
          type="button"
          onClick={() =>
            onInspect360({
              lat: hazard.lat,
              lng: hazard.lng,
              label: hazard.title,
            })
          }
          className="flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>360°</span>
        </button>
      </div>
    </article>
  );
};
