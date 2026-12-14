import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {speakAnnouncementText, stopAnnouncementPlayback} from '../services/routesService';
import type {
  ComputedRouteOption,
  TravelModeKey,
  VoiceLanguage,
} from '../types/mobility';
import {
  computeDriveAheadState,
  type DriveAheadState,
} from '../utils/driveTelemetry';
import {computeBearingDegrees, tracePathAtProgress} from '../utils/geo';

interface UseDriveModeParams {
  selectedRoute: ComputedRouteOption | null;
  travelMode: TravelModeKey;
  initialUserCoords: {lat: number; lng: number} | null;
  voiceAnnounceEnabled: boolean;
  voiceLanguage: VoiceLanguage;
}

export function useDriveMode({
  selectedRoute,
  travelMode,
  initialUserCoords,
  voiceAnnounceEnabled,
  voiceLanguage,
}: UseDriveModeParams) {
  const [isDriving, setIsDriving] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [followCamera, setFollowCamera] = useState(true);
  const [driverPosition, setDriverPosition] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [driverHeading, setDriverHeading] = useState<number>(0);
  const [driverSpeedKmh, setDriverSpeedKmh] = useState<number>(0);
  const [driveError, setDriveError] = useState<string | null>(null);

  const simProgressRef = useRef(0);
  const lastAnnouncedStepRef = useRef<number>(-1);
  const prevPosRef = useRef<{lat: number; lng: number} | null>(null);

  const stopDrive = useCallback(() => {
    setIsDriving(false);
    setIsSimulating(false);
    setDriveError(null);
    simProgressRef.current = 0;
    lastAnnouncedStepRef.current = -1;
    stopAnnouncementPlayback();
  }, []);

  const startDrive = useCallback(
    (simulate = false) => {
      if (!selectedRoute || selectedRoute.path.length === 0) return;
      const startPos =
        (!simulate && initialUserCoords) ||
        selectedRoute.path[0] ||
        selectedRoute.steps[0]?.startLocation;
      if (!startPos) return;

      const nextPos = selectedRoute.path[1] ?? selectedRoute.path[0];
      const initialHeading = computeBearingDegrees(startPos, nextPos);

      simProgressRef.current = 0;
      lastAnnouncedStepRef.current = -1;
      prevPosRef.current = startPos;
      setDriverPosition(startPos);
      setDriverHeading(initialHeading);
      setDriverSpeedKmh(0);
      setFollowCamera(true);
      setDriveError(null);
      setIsSimulating(simulate);
      setIsDriving(true);
    },
    [selectedRoute, initialUserCoords]
  );

  const toggleSimulation = useCallback(() => {
    setIsSimulating((prev) => {
      const next = !prev;
      if (next && selectedRoute && selectedRoute.path.length > 0) {
        simProgressRef.current = 0;
        const p0 = selectedRoute.path[0];
        const p1 = selectedRoute.path[1] ?? p0;
        setDriverPosition(p0);
        setDriverHeading(computeBearingDegrees(p0, p1));
      }
      setFollowCamera(true);
      return next;
    });
  }, [selectedRoute]);

  // Stop drive if route disappears
  useEffect(() => {
    if (!selectedRoute && isDriving) {
      stopDrive();
    }
  }, [selectedRoute, isDriving, stopDrive]);

  // Real GPS watchPosition when driving without simulation
  useEffect(() => {
    if (!isDriving || isSimulating) return;
    if (!navigator.geolocation) {
      setDriveError('Live GPS is unavailable; switch to Simulate Drive.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        if (pos.coords.heading !== null && Number.isFinite(pos.coords.heading)) {
          setDriverHeading(pos.coords.heading);
        } else if (prevPosRef.current) {
          const moved =
            Math.abs(coords.lat - prevPosRef.current.lat) +
            Math.abs(coords.lng - prevPosRef.current.lng);
          if (moved > 0.00003) {
            setDriverHeading(computeBearingDegrees(prevPosRef.current, coords));
          }
        }
        prevPosRef.current = coords;
        setDriverPosition(coords);

        if (pos.coords.speed !== null && Number.isFinite(pos.coords.speed)) {
          setDriverSpeedKmh(Math.max(0, Math.round(pos.coords.speed * 3.6)));
        }
        setDriveError(null);
      },
      (err) => {
        setDriveError(
          err.code === 1
            ? 'GPS permission denied — you can use Simulate Drive instead.'
            : 'Waiting for GPS signal...'
        );
      },
      {enableHighAccuracy: true, maximumAge: 1000, timeout: 10000}
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isDriving, isSimulating]);

  // Smooth simulation loop along route path
  useEffect(() => {
    if (!isDriving || !isSimulating || !selectedRoute) return;
    const path = selectedRoute.path;
    if (path.length < 2) return;

    const totalMeters = Math.max(100, selectedRoute.distanceMeters);
    const timer = window.setInterval(() => {
      const currentTrace = tracePathAtProgress(path, simProgressRef.current);
      const currPos = currentTrace.position ?? path[0];

      // Determine simulated speed from route's speed limit & traffic
      const ahead = computeDriveAheadState(selectedRoute, currPos, travelMode);
      const inJam = ahead.aheadItems.some(
        (a) => a.kind === 'traffic_jam' && a.distanceMeters < 120
      );
      const inSlow = ahead.aheadItems.some(
        (a) => a.kind === 'traffic_slow' && a.distanceMeters < 120
      );

      const targetKmh = inJam
        ? Math.min(22, ahead.currentSpeedLimitKmh)
        : inSlow
          ? Math.min(40, ahead.currentSpeedLimitKmh)
          : Math.max(25, ahead.currentSpeedLimitKmh - 2);

      // Advance simulation (4x real-time speed so user can preview turns & signs smoothly)
      const metersPerTick = (targetKmh / 3.6) * 0.5 * 4;
      const nextProgress = Math.min(
        1,
        simProgressRef.current + metersPerTick / totalMeters
      );
      simProgressRef.current = nextProgress;

      const nextTrace = tracePathAtProgress(path, nextProgress);
      const nextPos = nextTrace.position ?? path[path.length - 1];

      if (nextPos.lat !== currPos.lat || nextPos.lng !== currPos.lng) {
        setDriverHeading(computeBearingDegrees(currPos, nextPos));
      }
      setDriverPosition(nextPos);
      setDriverSpeedKmh(nextProgress >= 1 ? 0 : Math.round(targetKmh));

      if (nextProgress >= 1) {
        simProgressRef.current = 0;
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [isDriving, isSimulating, selectedRoute, travelMode]);

  const aheadState: DriveAheadState | null = useMemo(() => {
    if (!isDriving || !selectedRoute || !driverPosition) return null;
    return computeDriveAheadState(selectedRoute, driverPosition, travelMode);
  }, [isDriving, selectedRoute, driverPosition, travelMode]);

  // Voice turn-by-turn announcement when approaching next turn
  useEffect(() => {
    if (!isDriving || !voiceAnnounceEnabled || !aheadState) return;
    const stepIdx = aheadState.currentStepIndex;
    const nextTurn = aheadState.nextTurnStep;
    if (!nextTurn) return;

    if (
      lastAnnouncedStepRef.current !== stepIdx &&
      aheadState.distanceToNextTurnMeters <= 250
    ) {
      lastAnnouncedStepRef.current = stepIdx;
      const cleanInstruction = nextTurn.instruction.replace(/<[^>]*>/g, '');
      const distText =
        aheadState.distanceToNextTurnMeters <= 40
          ? 'Now'
          : `In ${aheadState.distanceToNextTurnMeters} meters`;
      void speakAnnouncementText(
        `${distText}, ${cleanInstruction}`,
        voiceLanguage
      ).catch(() => {});
    }
  }, [isDriving, voiceAnnounceEnabled, voiceLanguage, aheadState]);

  return {
    isDriving,
    isSimulating,
    followCamera,
    driverPosition,
    driverHeading,
    driverSpeedKmh,
    aheadState,
    driveError,
    setFollowCamera,
    startDrive,
    stopDrive,
    toggleSimulation,
  };
}
