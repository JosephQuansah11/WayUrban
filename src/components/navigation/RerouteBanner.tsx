import React from 'react';
import {AlertTriangle, Navigation} from 'lucide-react';
import type {ComputedRouteOption} from '../../types/mobility';
import {formatDuration, formatHoursDecimal} from '../../utils/formatters';

interface RerouteBannerProps {
  currentRoute: ComputedRouteOption;
  alternative: ComputedRouteOption;
  onSelectAlternative: (index: number) => void;
}

export const RerouteBanner: React.FC<RerouteBannerProps> = ({
  currentRoute,
  alternative,
  onSelectAlternative,
}) => (
  <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-800 dark:bg-amber-950/50">
    <div className="flex items-start gap-2.5">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-amber-950 dark:text-amber-200">
          Congestion Reroute Available
        </div>
        <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
          {currentRoute.hazardsNearby.length > alternative.hazardsNearby.length
            ? `Current route passes ${currentRoute.hazardsNearby.length} active hazard(s). `
            : 'Heavy live traffic detected ahead. '}
          Switch to {alternative.summaryLabel} (
          {formatHoursDecimal(alternative.durationMillis)} ·{' '}
          {formatDuration(alternative.durationMillis)} ·{' '}
          {alternative.hazardsNearby.length} hazards).
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={() => onSelectAlternative(alternative.index)}
      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
    >
      <Navigation className="h-3.5 w-3.5" />
      <span>Switch to {alternative.summaryLabel}</span>
    </button>
  </div>
);
