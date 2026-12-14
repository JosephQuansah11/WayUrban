import React, {useEffect, useState} from 'react';
import {AdvancedMarker, InfoWindow, useMap} from '@vis.gl/react-google-maps';
import {AlertTriangle, Navigation} from 'lucide-react';
import type {
  ComputedRouteOption,
  SpeedSignPoint,
  TrafficIntervalSegment,
  TravelModeKey,
} from '../../types/mobility';
import {formatDistance} from '../../utils/formatters';

interface DriveMapOverlayProps {
  selectedRoute: ComputedRouteOption | null;
  travelMode: TravelModeKey;
  isDriving: boolean;
  followCamera: boolean;
  driverPosition: {lat: number; lng: number} | null;
  driverHeading: number;
}

export const DriveMapOverlay: React.FC<DriveMapOverlayProps> = ({
  selectedRoute,
  travelMode,
  isDriving,
  followCamera,
  driverPosition,
  driverHeading,
}) => {
  const map = useMap();
  const [activeSign, setActiveSign] = useState<SpeedSignPoint | null>(null);
  const [activeTraffic, setActiveTraffic] =
    useState<TrafficIntervalSegment | null>(null);

  useEffect(() => {
    if (!map || !isDriving || !followCamera || !driverPosition) return;
    map.panTo(driverPosition);
    const currentZoom = map.getZoom() ?? 13;
    if (currentZoom < 16) {
      map.setZoom(17);
    }
  }, [map, isDriving, followCamera, driverPosition]);

  if (!selectedRoute) return null;

  const showSigns = travelMode === 'DRIVING' && selectedRoute.speedSigns.length > 0;
  const nonNormalTraffic =
    travelMode === 'DRIVING'
      ? selectedRoute.trafficIntervals.filter((iv) => iv.speed !== 'NORMAL')
      : [];

  return (
    <>
      {showSigns &&
        selectedRoute.speedSigns.map((sign) => (
          <AdvancedMarker
            key={sign.id}
            position={sign.location}
            zIndex={26}
            onClick={() => {
              setActiveTraffic(null);
              setActiveSign(sign);
            }}
            title={`Speed limit ${sign.speedLimitKmh} km/h · ${sign.roadLabel}`}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full border-[3.5px] border-red-600 bg-white font-mono text-[11px] font-extrabold text-slate-950 shadow-md">
              {sign.speedLimitKmh}
            </div>
          </AdvancedMarker>
        ))}

      {nonNormalTraffic.map((iv) => {
        const isJam = iv.speed === 'TRAFFIC_JAM';
        return (
          <AdvancedMarker
            key={iv.id}
            position={iv.startLocation}
            zIndex={28}
            onClick={() => {
              setActiveSign(null);
              setActiveTraffic(iv);
            }}
            title={
              isJam
                ? `Heavy traffic jam (${formatDistance(iv.lengthMeters)})`
                : `Slow traffic (${formatDistance(iv.lengthMeters)})`
            }
          >
            <div
              className={`flex items-center gap-1 rounded-full border-2 border-white px-2 py-0.5 text-[10px] font-bold text-white shadow-md ${
                isJam ? 'bg-red-600' : 'bg-amber-500'
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              <span>{isJam ? 'Jam' : 'Slow'}</span>
            </div>
          </AdvancedMarker>
        );
      })}

      {isDriving && driverPosition && (
        <AdvancedMarker
          position={driverPosition}
          zIndex={60}
          title="Your live position"
        >
          <div className="relative flex h-11 w-11 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-blue-500/35" />
            <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-blue-600 text-white shadow-xl">
              <Navigation
                className="h-5 w-5 fill-white"
                style={{transform: `rotate(${driverHeading}deg)`}}
              />
            </div>
          </div>
        </AdvancedMarker>
      )}

      {activeSign && (
        <InfoWindow
          position={activeSign.location}
          onCloseClick={() => setActiveSign(null)}
        >
          <div className="min-w-[160px] space-y-1 p-1 text-slate-900">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-red-600 bg-white font-mono text-[10px] font-extrabold">
                {activeSign.speedLimitKmh}
              </span>
              <div>
                <div className="text-xs font-bold">
                  Speed Limit {activeSign.speedLimitKmh} km/h
                </div>
                <div className="text-[11px] text-slate-600">
                  {activeSign.roadLabel}
                </div>
              </div>
            </div>
          </div>
        </InfoWindow>
      )}

      {activeTraffic && (
        <InfoWindow
          position={activeTraffic.startLocation}
          onCloseClick={() => setActiveTraffic(null)}
        >
          <div className="min-w-[170px] space-y-1 p-1 text-slate-900">
            <div className="text-xs font-bold">
              {activeTraffic.speed === 'TRAFFIC_JAM'
                ? 'Heavy Traffic Jam'
                : 'Slow-Moving Traffic'}
            </div>
            <div className="text-[11px] text-slate-600">
              Stretch length: {formatDistance(activeTraffic.lengthMeters)}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};
