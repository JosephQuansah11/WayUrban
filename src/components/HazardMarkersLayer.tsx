import React, {useCallback, useState} from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Bike,
  Bus,
  CheckCircle2,
  Compass,
  Construction,
  Eye,
  OctagonAlert,
  ShieldAlert,
  ThumbsUp,
  TrafficCone,
} from 'lucide-react';
import {HAZARD_META} from '../constants/mobility';
import type {HazardReport, HazardType, StreetViewPoint} from '../types/mobility';
import {formatRelativeTime} from '../utils/formatters';

interface HazardMarkersLayerProps {
  hazards: HazardReport[];
  showHazards: boolean;
  origin: {lat: number; lng: number; label: string} | null;
  destination: {lat: number; lng: number; label: string} | null;
  streetViewPoint: StreetViewPoint | null;
  selectedHazardId: string | null;
  onSelectHazard: (hazard: HazardReport | null) => void;
  onVoteHazard: (id: string, action: 'confirm' | 'clear') => Promise<void>;
  onInspect360: (point: StreetViewPoint) => void;
}

function getHazardIcon(type: HazardType) {
  switch (type) {
    case 'accident':
      return <AlertTriangle className="h-3.5 w-3.5" />;
    case 'jam':
      return <TrafficCone className="h-3.5 w-3.5" />;
    case 'closure':
      return <OctagonAlert className="h-3.5 w-3.5" />;
    case 'construction':
      return <Construction className="h-3.5 w-3.5" />;
    case 'police':
      return <ShieldAlert className="h-3.5 w-3.5" />;
    case 'bike_hazard':
      return <Bike className="h-3.5 w-3.5" />;
    case 'bus_blockage':
      return <Bus className="h-3.5 w-3.5" />;
    default:
      return <AlertTriangle className="h-3.5 w-3.5" />;
  }
}

interface HazardPinProps {
  hazard: HazardReport;
  isSelected: boolean;
  onOpen: (
    hazard: HazardReport,
    marker: google.maps.marker.AdvancedMarkerElement
  ) => void;
}

const HazardMarkerItem: React.FC<HazardPinProps> = ({
  hazard,
  isSelected,
  onOpen,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = HAZARD_META[hazard.type];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{lat: hazard.lat, lng: hazard.lng}}
      zIndex={isSelected ? 1000 : hazard.severity === 'severe' ? 500 : 200}
      onClick={() => {
        if (marker) {
          onOpen(hazard, marker);
        }
      }}
      title={hazard.title}
    >
      <div
        className={`flex items-center gap-1 rounded-full border-2 border-white px-2 py-1 text-xs font-semibold shadow-md transition-transform ${meta.bg} ${isSelected ? 'scale-110 ring-2 ring-slate-900/40' : 'hover:scale-105'}`}
      >
        {getHazardIcon(hazard.type)}
        <span className="hidden whitespace-nowrap sm:inline">
          {meta.shortLabel}
        </span>
      </div>
    </AdvancedMarker>
  );
};

export const HazardMarkersLayer: React.FC<HazardMarkersLayerProps> = ({
  hazards,
  showHazards,
  origin,
  destination,
  streetViewPoint,
  selectedHazardId,
  onSelectHazard,
  onVoteHazard,
  onInspect360,
}) => {
  const [anchoredMarker, setAnchoredMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [activeHazard, setActiveHazard] = useState<HazardReport | null>(null);
  const [votingId, setVotingId] = useState<string | null>(null);

  const handleOpen = useCallback(
    (hazard: HazardReport, marker: google.maps.marker.AdvancedMarkerElement) => {
      setAnchoredMarker(marker);
      setActiveHazard(hazard);
      onSelectHazard(hazard);
    },
    [onSelectHazard]
  );

  const handleClose = useCallback(() => {
    setAnchoredMarker(null);
    setActiveHazard(null);
    onSelectHazard(null);
  }, [onSelectHazard]);

  const displayedHazard = activeHazard
    ? hazards.find((h) => h.id === activeHazard.id) ?? null
    : null;

  const handleVote = async (id: string, action: 'confirm' | 'clear') => {
    setVotingId(id);
    try {
      await onVoteHazard(id, action);
      if (action === 'clear') {
        handleClose();
      }
    } finally {
      setVotingId(null);
    }
  };

  return (
    <>
      {origin && (
        <AdvancedMarker position={{lat: origin.lat, lng: origin.lng}} zIndex={900}>
          <Pin
            background="#2563EB"
            borderColor="#1D4ED8"
            glyphColor="#FFFFFF"
            glyphText="A"
          />
        </AdvancedMarker>
      )}

      {destination && (
        <AdvancedMarker
          position={{lat: destination.lat, lng: destination.lng}}
          zIndex={900}
        >
          <Pin
            background="#0F172A"
            borderColor="#020617"
            glyphColor="#FFFFFF"
            glyphText="B"
          />
        </AdvancedMarker>
      )}

      {streetViewPoint && (
        <AdvancedMarker
          position={{lat: streetViewPoint.lat, lng: streetViewPoint.lng}}
          zIndex={950}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-white shadow-lg">
            <Compass className="h-4 w-4" />
          </div>
        </AdvancedMarker>
      )}

      {showHazards &&
        hazards.map((hazard) => (
          <HazardMarkerItem
            key={hazard.id}
            hazard={hazard}
            isSelected={selectedHazardId === hazard.id}
            onOpen={handleOpen}
          />
        ))}

      {displayedHazard && anchoredMarker && (
        <InfoWindow
          anchor={anchoredMarker}
          pixelOffset={[0, -6]}
          onCloseClick={handleClose}
        >
          <div className="max-w-[260px] space-y-2 p-1 text-slate-900">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span>{HAZARD_META[displayedHazard.type].label}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{displayedHazard.severity}</span>
            </div>

            <div className="text-sm font-semibold leading-snug text-slate-900">
              {displayedHazard.title}
            </div>

            {displayedHazard.description && (
              <p className="text-xs leading-relaxed text-slate-600">
                {displayedHazard.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums text-slate-500">
              <span>{formatRelativeTime(displayedHazard.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>{displayedHazard.confirmations} confirmed</span>
              <span aria-hidden="true">·</span>
              <span>
                {displayedHazard.laneAffected === 'bus_lane'
                  ? 'Bus lane'
                  : displayedHazard.laneAffected === 'bike_lane'
                    ? 'Bike lane'
                    : 'Main road'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                disabled={votingId === displayedHazard.id}
                onClick={() => void handleVote(displayedHazard.id, 'confirm')}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <ThumbsUp className="h-3 w-3" />
                <span>Still there</span>
              </button>
              <button
                type="button"
                disabled={votingId === displayedHazard.id}
                onClick={() => void handleVote(displayedHazard.id, 'clear')}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                <span>Cleared</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onInspect360({
                  lat: displayedHazard.lat,
                  lng: displayedHazard.lng,
                  label: displayedHazard.title,
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Eye className="h-3.5 w-3.5 text-emerald-600" />
              <span>View 360° Street Level</span>
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};
