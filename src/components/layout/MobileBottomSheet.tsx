import React from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  ChevronDown,
  ChevronUp,
  Navigation,
} from 'lucide-react';
import type {ComputedRouteOption, WorkspaceTab} from '../../types/mobility';
import {formatDuration, formatHoursDecimal} from '../../utils/formatters';

interface MobileBottomSheetProps {
  sheetState: 'collapsed' | 'half' | 'expanded';
  activeTab: WorkspaceTab;
  hazardCount: number;
  selectedRoute: ComputedRouteOption | null;
  onChangeSheetState: (state: 'collapsed' | 'half' | 'expanded') => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  children: React.ReactNode;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  sheetState,
  activeTab,
  hazardCount,
  selectedRoute,
  onChangeSheetState,
  onSelectTab,
  children,
}) => {
  const navTabs: ReadonlyArray<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {id: 'navigate', label: 'Navigate', icon: <Navigation className="h-5 w-5" />},
    {
      id: 'alerts',
      label: `Alerts (${hazardCount})`,
      icon: <AlertTriangle className="h-5 w-5" />,
    },
    {id: 'bus', label: 'Bus Lanes', icon: <Bus className="h-5 w-5" />},
    {id: 'bike360', label: 'Bike 360°', icon: <Bike className="h-5 w-5" />},
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col lg:hidden">
      {sheetState !== 'collapsed' && (
        <div
          className={`pointer-events-auto flex flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl transition-all dark:border-slate-800 dark:bg-slate-900 ${
            sheetState === 'expanded' ? 'h-[72dvh]' : 'h-[42dvh]'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                onChangeSheetState(
                  sheetState === 'expanded' ? 'half' : 'expanded'
                )
              }
              className="flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {sheetState === 'expanded' ? (
                <>
                  <ChevronDown className="h-4 w-4" />
                  <span>Compact View</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-4 w-4" />
                  <span>Expand Panel</span>
                </>
              )}
            </button>

            {selectedRoute && (
              <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {formatHoursDecimal(selectedRoute.durationMillis)} (
                {formatDuration(selectedRoute.durationMillis)}) ·{' '}
                {selectedRoute.hazardsNearby.length} alerts
              </span>
            )}

            <button
              type="button"
              onClick={() => onChangeSheetState('collapsed')}
              className="flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400"
            >
              <span>Map Only</span>
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </div>
      )}

      <nav
        aria-label="Mobile Navigation"
        className="pointer-events-auto pb-safe grid h-16 grid-cols-4 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        {navTabs.map((tab) => {
          const active = activeTab === tab.id && sheetState !== 'collapsed';
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (activeTab === tab.id && sheetState !== 'collapsed') {
                  onChangeSheetState('collapsed');
                } else {
                  onSelectTab(tab.id);
                  onChangeSheetState('half');
                }
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.icon}
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
