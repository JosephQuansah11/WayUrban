import React, {useMemo} from 'react';
import {Compass, Eye, Route as RouteIcon, ShieldAlert} from 'lucide-react';
import {ROUTE_PRESETS, type RoutePreset} from '../../constants/mobility';
import type {
  ComputedRouteOption,
  HazardReport,
  LayerVisibility,
  StreetViewPoint,
  TravelModeKey,
} from '../../types/mobility';
import {formatRelativeTime} from '../../utils/formatters';
import {computeBearingDegrees} from '../../utils/geo';
import type {SelectedPlaceValue} from '../PlaceSearchInput';
import {EmptyState} from '../ui/EmptyState';
import {SectionCard} from '../ui/SectionCard';

interface Bike360TabProps {
  origin: SelectedPlaceValue | null;
  destination: SelectedPlaceValue | null;
  travelMode: TravelModeKey;
  selectedRoute: ComputedRouteOption | null;
  hazards: HazardReport[];
  layers: LayerVisibility;
  mapCenter: {lat: number; lng: number};
  onTravelModeChange: (mode: TravelModeKey) => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onApplyPreset: (preset: RoutePreset) => void;
  onInspect360: (pt: StreetViewPoint) => void;
  onOpenReportModal: () => void;
}

export const Bike360Tab: React.FC<Bike360TabProps> = ({
  origin,
  destination,
  travelMode,
  selectedRoute,
  hazards,
  layers,
  mapCenter,
  onTravelModeChange,
  onToggleLayer,
  onApplyPreset,
  onInspect360,
  onOpenReportModal,
}) => {
  const bikeHazards = useMemo(
    () =>
      hazards.filter(
        (h) =>
          h.laneAffected === 'bike_lane' ||
          h.type === 'bike_hazard' ||
          h.type === 'pothole'
      ),
    [hazards]
  );

  const handleLaunchTour = () => {
    if (travelMode !== 'BICYCLING') {
      onTravelModeChange('BICYCLING');
    }
    if (!layers.bicycling) {
      onToggleLayer('bicycling');
    }
    if (selectedRoute && selectedRoute.steps.length > 0) {
      const first = selectedRoute.steps[0];
      onInspect360({
        lat: first.startLocation.lat,
        lng: first.startLocation.lng,
        heading: computeBearingDegrees(first.startLocation, first.endLocation),
        label: first.instruction,
        stepIndex: 0,
        frameIndex: 0,
        autoplay: true,
      });
    } else {
      onInspect360({
        lat: mapCenter.lat,
        lng: mapCenter.lng,
        heading: 0,
        label: 'Current Map Focus',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Compass className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bike Routes &amp; 360° Street Preview
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Inspect protected bike lanes, curb cuts, and intersections in 360°
              before you ride. Tap any street on the map or launch the guided
              bike route tour.
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleLaunchTour}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Eye className="h-4 w-4" />
            <span>
              {selectedRoute && selectedRoute.steps.length > 0
                ? 'Play 360° Trip Video'
                : 'Open 360° at Map Center'}
            </span>
          </button>
          {!origin && !destination && (
            <button
              type="button"
              onClick={() => onApplyPreset(ROUTE_PRESETS[2])}
              className="flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-600 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-300"
            >
              <RouteIcon className="h-3.5 w-3.5" />
              <span>Demo Bike Route</span>
            </button>
          )}
        </div>
      </div>

      <SectionCard className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Google Bike Network Layer
          </span>
          <button
            type="button"
            onClick={() => onToggleLayer('bicycling')}
            className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {layers.bicycling ? 'Visible' : 'Enable Layer'}
          </button>
        </div>
        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <span
              className="h-1.5 w-6 rounded-full bg-emerald-800"
              aria-hidden="true"
            />
            <span>Dedicated car-free bike trails &amp; paths</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className="h-1.5 w-6 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            <span>Streets with dedicated bike lanes</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className="h-1.5 w-6 border-b-2 border-dashed border-emerald-600"
              aria-hidden="true"
            />
            <span>Bicycle-friendly shared streets</span>
          </div>
        </div>
      </SectionCard>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>Active Bikeway Hazards ({bikeHazards.length})</span>
          <button
            type="button"
            onClick={onOpenReportModal}
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Report Bike Hazard
          </button>
        </div>

        {bikeHazards.length === 0 ? (
          <EmptyState message="All monitored bikeways are currently clear." />
        ) : (
          <div className="space-y-2">
            {bikeHazards.map((hz) => (
              <div
                key={hz.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {hz.title}
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {hz.address} · {formatRelativeTime(hz.createdAt)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onInspect360({lat: hz.lat, lng: hz.lng, label: hz.title})
                  }
                  className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>360°</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
