import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AdvancedMarker, InfoWindow, useMap} from '@vis.gl/react-google-maps';
import type {
  ComputedRouteOption,
  TransitSegmentInfo,
  TransitStopPoint,
} from '../types/mobility';
import {formatClockTime} from '../utils/formatters';
import {computeLiveVehicleStates} from '../utils/transit';

interface TransitStopsOverlayProps {
  selectedRoute: ComputedRouteOption | null;
  liveTimeMs: number;
}

interface StopMarkerItem {
  id: string;
  role: TransitStopPoint['kind'];
  position: {lat: number; lng: number};
  stopName: string;
  segment: TransitSegmentInfo;
  timeMs: number | null;
  stopIndex: number;
}

export const TransitStopsOverlay: React.FC<TransitStopsOverlayProps> = ({
  selectedRoute,
  liveTimeMs,
}) => {
  const map = useMap();
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [activeVehicleId, setActiveVehicleId] = useState<string | null>(null);
  const tracedPolylinesRef = useRef<google.maps.Polyline[]>([]);

  const segments = selectedRoute?.transitSegments ?? [];

  const liveVehicles = useMemo(
    () => computeLiveVehicleStates(segments, liveTimeMs),
    [segments, liveTimeMs]
  );

  useEffect(() => {
    tracedPolylinesRef.current.forEach((p) => p.setMap(null));
    tracedPolylinesRef.current = [];
    if (!map || liveVehicles.length === 0) return;

    const created: google.maps.Polyline[] = [];
    liveVehicles.forEach((veh) => {
      if (veh.status === 'approaching' && veh.segment.upstreamPath.length >= 2) {
        const upstreamGuide = new google.maps.Polyline({
          path: veh.segment.upstreamPath,
          strokeColor: veh.segment.color,
          strokeOpacity: 0,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.65,
                strokeWeight: 4,
                scale: 3,
              },
              offset: '0',
              repeat: '14px',
            },
          ],
          zIndex: 11,
          map,
        });
        created.push(upstreamGuide);

        if (veh.upstreamTracedPath.length >= 2) {
          const upstreamTrace = new google.maps.Polyline({
            path: veh.upstreamTracedPath,
            strokeColor: veh.segment.color,
            strokeOpacity: 0.95,
            strokeWeight: 5,
            zIndex: 13,
            map,
          });
          created.push(upstreamTrace);
        }
      }

      if (veh.tracedPath.length >= 2) {
        const halo = new google.maps.Polyline({
          path: veh.tracedPath,
          strokeColor: '#FFFFFF',
          strokeOpacity: 0.9,
          strokeWeight: 12,
          zIndex: 14,
          map,
        });
        const trace = new google.maps.Polyline({
          path: veh.tracedPath,
          strokeColor: veh.segment.color,
          strokeOpacity: 1,
          strokeWeight: 6,
          zIndex: 15,
          map,
        });
        created.push(halo, trace);
      }
    });

    tracedPolylinesRef.current = created;

    return () => {
      tracedPolylinesRef.current.forEach((p) => p.setMap(null));
      tracedPolylinesRef.current = [];
    };
  }, [map, liveVehicles]);

  if (!selectedRoute || segments.length === 0) {
    return null;
  }

  const stopMarkers: StopMarkerItem[] = [];
  segments.forEach((seg) => {
    if (seg.stops.length > 0) {
      seg.stops.forEach((st) => {
        stopMarkers.push({
          id: st.id,
          role: st.kind,
          position: st.location,
          stopName: st.name,
          segment: seg,
          timeMs: st.scheduledTimeMs,
          stopIndex: st.stopIndex,
        });
      });
    } else {
      if (seg.departureStopLocation) {
        stopMarkers.push({
          id: `${seg.id}-board`,
          role: 'board',
          position: seg.departureStopLocation,
          stopName: seg.departureStopName || 'Boarding stop',
          segment: seg,
          timeMs: seg.departureTimeMs,
          stopIndex: 0,
        });
      }
      if (seg.arrivalStopLocation) {
        stopMarkers.push({
          id: `${seg.id}-alight`,
          role: seg.isLastTransitLeg ? 'last_stop' : 'alight',
          position: seg.arrivalStopLocation,
          stopName: seg.arrivalStopName || 'Alighting stop',
          segment: seg,
          timeMs: seg.arrivalTimeMs,
          stopIndex: 1,
        });
      }
    }
  });

  const activeMarker =
    stopMarkers.find((item) => item.id === activeStopId) ?? null;
  const activeVehicle =
    liveVehicles.find((v) => v.segment.id === activeVehicleId) ?? null;

  return (
    <>
      {stopMarkers.map((marker) => {
        const isLast = marker.role === 'last_stop';
        const isBoard = marker.role === 'board';
        const isIntermediate = marker.role === 'intermediate';
        const isUpstream = marker.role === 'upstream';
        const timeLabel = formatClockTime(marker.timeMs);

        if (isIntermediate || isUpstream) {
          return (
            <AdvancedMarker
              key={marker.id}
              position={marker.position}
              zIndex={isUpstream ? 18 : 20}
              onClick={() => {
                setActiveVehicleId(null);
                setActiveStopId(marker.id);
              }}
              title={`${marker.stopName} · ${timeLabel}`}
            >
              <div className="flex flex-col items-center">
                <div
                  className={`flex items-center gap-1 rounded-full border-2 border-white px-1.5 py-0.5 text-[9px] font-bold shadow ${
                    isUpstream
                      ? 'bg-slate-700/90 text-white'
                      : 'bg-white text-slate-800'
                  }`}
                  style={
                    isUpstream
                      ? {borderColor: marker.segment.color}
                      : {borderColor: marker.segment.color}
                  }
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{backgroundColor: marker.segment.color}}
                  />
                  <span className="font-mono tabular-nums">{timeLabel}</span>
                </div>
              </div>
            </AdvancedMarker>
          );
        }

        return (
          <AdvancedMarker
            key={marker.id}
            position={marker.position}
            zIndex={isLast ? 35 : isBoard ? 25 : 22}
            onClick={() => {
              setActiveVehicleId(null);
              setActiveStopId(marker.id);
            }}
            title={`${isLast ? 'Last Stop: ' : ''}${marker.stopName}`}
          >
            <div className="flex flex-col items-center">
              <div
                className={`flex items-center gap-1 whitespace-nowrap rounded-full border-2 px-2 py-0.5 text-[11px] font-bold shadow-md ${
                  isLast
                    ? 'border-white bg-slate-950 text-white'
                    : 'border-white text-white'
                }`}
                style={
                  isLast
                    ? {boxShadow: `0 0 0 2px ${marker.segment.color}`}
                    : {backgroundColor: marker.segment.color}
                }
              >
                {isLast ? (
                  <>
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{backgroundColor: marker.segment.color}}
                    />
                    <span>LAST STOP</span>
                    <span className="font-mono">{timeLabel}</span>
                  </>
                ) : isBoard ? (
                  <>
                    <span>Board {marker.segment.lineCode}</span>
                    <span className="font-mono opacity-90">{timeLabel}</span>
                  </>
                ) : (
                  <>
                    <span>Transfer</span>
                    <span className="font-mono opacity-90">{timeLabel}</span>
                  </>
                )}
              </div>
              <div
                className="-mt-1 h-2 w-2 rotate-45 border-b border-r border-white"
                style={{
                  backgroundColor: isLast ? '#020617' : marker.segment.color,
                }}
              />
            </div>
          </AdvancedMarker>
        );
      })}

      {liveVehicles.map((veh) => {
        const pct = Math.round(veh.progress01 * 100);
        return (
          <AdvancedMarker
            key={`live-${veh.segment.id}`}
            position={veh.position}
            zIndex={45}
            onClick={() => {
              setActiveStopId(null);
              setActiveVehicleId(veh.segment.id);
            }}
            title={`Live ${veh.vehicleNumberLabel}`}
          >
            <div className="flex flex-col items-center">
              <div
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border-2 border-white px-2 py-1 text-[11px] font-bold text-white shadow-lg"
                style={{backgroundColor: veh.segment.color}}
              >
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
                <span>
                  {veh.segment.vehicleLabel} {veh.segment.lineCode}
                </span>
                <span className="font-mono text-[10px] opacity-95">
                  {veh.status === 'en_route' ? `${pct}%` : veh.countdownText}
                </span>
              </div>
            </div>
          </AdvancedMarker>
        );
      })}

      {activeMarker && (
        <InfoWindow
          position={activeMarker.position}
          onCloseClick={() => setActiveStopId(null)}
        >
          <div className="min-w-[190px] max-w-[240px] space-y-1 p-1 text-slate-900">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{backgroundColor: activeMarker.segment.color}}
              />
              <span>
                {activeMarker.role === 'last_stop'
                  ? 'Last Stop — Get Off Here'
                  : activeMarker.role === 'board'
                    ? `Board ${activeMarker.segment.vehicleLabel} ${activeMarker.segment.lineCode}`
                    : activeMarker.role === 'upstream'
                      ? `Upstream Stop (${activeMarker.segment.vehicleLabel} ${activeMarker.segment.lineCode})`
                      : activeMarker.role === 'intermediate'
                        ? `Stop Along Route (${activeMarker.segment.lineCode})`
                        : `Transfer Off ${activeMarker.segment.vehicleLabel} ${activeMarker.segment.lineCode}`}
              </span>
            </div>
            <div className="text-sm font-semibold text-slate-900">
              {activeMarker.stopName}
            </div>
            {activeMarker.segment.headsign && (
              <div className="text-xs text-slate-600">
                Direction: {activeMarker.segment.headsign}
              </div>
            )}
            <div className="font-mono text-xs font-semibold text-slate-800">
              {activeMarker.role === 'board'
                ? 'Arrives / Departs: '
                : 'Expected arrival: '}
              {formatClockTime(activeMarker.timeMs)}
            </div>
          </div>
        </InfoWindow>
      )}

      {activeVehicle && (
        <InfoWindow
          position={activeVehicle.position}
          onCloseClick={() => setActiveVehicleId(null)}
        >
          <div className="min-w-[210px] max-w-[260px] space-y-1 p-1 text-slate-900">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{backgroundColor: activeVehicle.segment.color}}
              />
              <span>De Lijn / Live Vehicle Trace</span>
            </div>
            <div className="text-sm font-bold text-slate-900">
              {activeVehicle.vehicleNumberLabel}
            </div>
            {activeVehicle.segment.headsign && (
              <div className="text-xs text-slate-600">
                To {activeVehicle.segment.headsign}
              </div>
            )}
            <div className="text-xs font-medium text-slate-700">
              {activeVehicle.currentStopLabel}
            </div>
            <div className="font-mono text-xs font-semibold text-slate-800">
              {activeVehicle.countdownText} · Last stop:{' '}
              {activeVehicle.segment.arrivalStopName || 'Final stop'}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};
