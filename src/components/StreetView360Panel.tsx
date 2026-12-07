import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Expand,
  Film,
  Loader2,
  MapPinOff,
  Minimize2,
  X,
} from 'lucide-react';
import type {
  ComputedRouteOption,
  HazardReport,
  StreetViewPoint,
} from '../types/mobility';
import {checkAndDispatchQuotaError, haversineMeters} from '../utils/geo';
import {buildTrip360Keyframes} from '../utils/transit';
import {
  Trip360TimelineControls,
  type VideoPlaybackSpeed,
} from './streetview/Trip360TimelineControls';

interface StreetView360PanelProps {
  point: StreetViewPoint | null;
  activeRoute: ComputedRouteOption | null;
  hazards: HazardReport[];
  onPointChange: (pt: StreetViewPoint) => void;
  onClose: () => void;
}

export const StreetView360Panel: React.FC<StreetView360PanelProps> = ({
  point,
  activeRoute,
  hazards,
  onPointChange,
  onClose,
}) => {
  const streetViewLib = useMapsLibrary('streetView');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const serviceRef = useRef<google.maps.StreetViewService | null>(null);
  const panoCacheRef = useRef<Record<string, {pano: string; desc: string}>>({});

  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>(
    'loading'
  );
  const [panoAddress, setPanoAddress] = useState('');
  const [isPlayingVideo, setIsPlayingVideo] = useState(
    Boolean(point?.autoplay)
  );
  const [speed, setSpeed] = useState<VideoPlaybackSpeed>(2);
  const [sweep360, setSweep360] = useState(true);
  const [isCinema, setIsCinema] = useState(false);

  const keyframes = useMemo(
    () => buildTrip360Keyframes(activeRoute, 26),
    [activeRoute]
  );

  const currentFrameIndex = useMemo(() => {
    if (keyframes.length === 0) return -1;
    if (
      typeof point?.frameIndex === 'number' &&
      point.frameIndex >= 0 &&
      point.frameIndex < keyframes.length
    ) {
      return point.frameIndex;
    }
    if (typeof point?.stepIndex === 'number') {
      const match = keyframes.findIndex(
        (kf) => kf.stepIndex === point.stepIndex
      );
      if (match >= 0) return match;
    }
    return 0;
  }, [keyframes, point?.frameIndex, point?.stepIndex]);

  const activeFrame =
    currentFrameIndex >= 0 ? keyframes[currentFrameIndex] ?? null : null;

  useEffect(() => {
    if (point?.autoplay && keyframes.length > 0) {
      setIsPlayingVideo(true);
    }
  }, [point?.autoplay, point?.frameIndex, point?.stepIndex, keyframes.length]);

  const nearbyHazards = useMemo(() => {
    if (!point) return [];
    return hazards.filter(
      (h) =>
        h.status === 'active' &&
        haversineMeters(
          {lat: point.lat, lng: point.lng},
          {lat: h.lat, lng: h.lng}
        ) <= 180
    );
  }, [point, hazards]);

  const goToFrame = useCallback(
    (idx: number) => {
      if (keyframes.length === 0) return;
      const clamped = Math.max(0, Math.min(keyframes.length - 1, idx));
      const frame = keyframes[clamped];
      onPointChange({
        lat: frame.lat,
        lng: frame.lng,
        heading: frame.heading,
        label: frame.instruction,
        stepIndex: frame.stepIndex,
        frameIndex: clamped,
      });
    },
    [keyframes, onPointChange]
  );

  useEffect(() => {
    if (!isPlayingVideo || keyframes.length === 0) return;
    const intervalMs = speed === 4 ? 1200 : speed === 2 ? 2000 : 3400;

    const timer = window.setInterval(() => {
      if (currentFrameIndex >= keyframes.length - 1) {
        setIsPlayingVideo(false);
        return;
      }
      goToFrame(currentFrameIndex + 1);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlayingVideo, speed, keyframes.length, currentFrameIndex, goToFrame]);

  useEffect(() => {
    if (!isPlayingVideo || !sweep360 || status !== 'ready') return;
    const panTimer = window.setInterval(() => {
      const pano = panoramaRef.current;
      if (!pano) return;
      const pov = pano.getPov();
      pano.setPov({
        heading: (pov.heading + 2.2) % 360,
        pitch: pov.pitch ?? 2,
      });
    }, 90);
    return () => window.clearInterval(panTimer);
  }, [isPlayingVideo, sweep360, status]);

  useEffect(() => {
    if (!streetViewLib || !containerRef.current) return;

    if (!serviceRef.current) {
      serviceRef.current = new streetViewLib.StreetViewService();
    }
    if (!panoramaRef.current) {
      panoramaRef.current = new streetViewLib.StreetViewPanorama(
        containerRef.current,
        {
          visible: false,
          addressControl: false,
          linksControl: true,
          panControl: true,
          zoomControl: true,
          fullscreenControl: true,
          enableCloseButton: false,
          motionTracking: false,
          motionTrackingControl: true,
        }
      );
    }

    return () => {
      if (panoramaRef.current) {
        panoramaRef.current.setVisible(false);
        panoramaRef.current = null;
      }
    };
  }, [streetViewLib]);

  const pointLat = point?.lat ?? null;
  const pointLng = point?.lng ?? null;
  const pointHeading = point?.heading ?? 0;

  useEffect(() => {
    if (
      pointLat === null ||
      pointLng === null ||
      !streetViewLib ||
      !serviceRef.current ||
      !panoramaRef.current
    ) {
      return;
    }

    let cancelled = false;
    const cacheKey = `${pointLat.toFixed(4)},${pointLng.toFixed(4)}`;
    const cached = panoCacheRef.current[cacheKey];

    if (cached) {
      const pano = panoramaRef.current;
      if (pano.getPano() !== cached.pano) pano.setPano(cached.pano);
      pano.setPov({heading: pointHeading, pitch: 2});
      pano.setVisible(true);
      setPanoAddress(cached.desc || point?.label || 'Street View 360°');
      setStatus('ready');
      return;
    }

    setStatus('loading');

    const loadPanorama = async () => {
      const sv = serviceRef.current!;
      const pano = panoramaRef.current!;
      try {
        const res = await sv
          .getPanorama({
            location: {lat: pointLat, lng: pointLng},
            radius: 75,
            source: streetViewLib.StreetViewSource.OUTDOOR,
            preference: streetViewLib.StreetViewPreference.NEAREST,
          })
          .catch(() =>
            sv.getPanorama({
              location: {lat: pointLat, lng: pointLng},
              radius: 220,
              source: streetViewLib.StreetViewSource.DEFAULT,
              preference: streetViewLib.StreetViewPreference.NEAREST,
            })
          );

        if (cancelled) return;
        const loc = res?.data?.location;
        if (!loc?.pano) {
          setStatus('unavailable');
          pano.setVisible(false);
          return;
        }

        const desc = loc.description || point?.label || 'Street View 360°';
        panoCacheRef.current[cacheKey] = {pano: loc.pano, desc};
        if (pano.getPano() !== loc.pano) pano.setPano(loc.pano);
        pano.setPov({heading: pointHeading, pitch: 2});
        pano.setVisible(true);
        setPanoAddress(desc);
        setStatus('ready');
      } catch (err: unknown) {
        if (cancelled) return;
        checkAndDispatchQuotaError(err);
        setStatus('unavailable');
        panoramaRef.current?.setVisible(false);
      }
    };

    void loadPanorama();
    return () => {
      cancelled = true;
    };
  }, [streetViewLib, pointLat, pointLng, pointHeading, point?.label]);

  useEffect(() => {
    if (
      !isPlayingVideo ||
      status !== 'unavailable' ||
      keyframes.length === 0 ||
      currentFrameIndex >= keyframes.length - 1
    ) {
      return;
    }
    const skipTimer = window.setTimeout(() => {
      goToFrame(currentFrameIndex + 1);
    }, 650);
    return () => window.clearTimeout(skipTimer);
  }, [isPlayingVideo, status, keyframes.length, currentFrameIndex, goToFrame]);

  if (!point) return null;

  const tramOrTransitCount = keyframes.filter(
    (k) => k.isTramOrTransit
  ).length;

  return (
    <section
      aria-label="360° Full-Trip Video Player"
      className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 ${
        isCinema ? 'lg:w-[560px] xl:w-[640px]' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
            style={{backgroundColor: activeFrame?.color || '#059669'}}
          >
            <Film className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>360° Whole-Trip Video</span>
              {activeFrame && (
                <span
                  className="text-xs font-bold"
                  style={{color: activeFrame.color}}
                >
                  · {activeFrame.modeLabel}
                </span>
              )}
            </div>
            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
              {panoAddress ||
                point.label ||
                `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setIsCinema((c) => !c)}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:flex dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label={isCinema ? 'Compact 360 player' : 'Expand 360 player'}
            title={isCinema ? 'Compact size' : 'Expand 360° video'}
          >
            {isCinema ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Expand className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlayingVideo(false);
              onClose();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="Close 360° trip video"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className={`relative w-full bg-slate-950 ${
          isCinema ? 'h-64 sm:h-80 lg:h-96' : 'h-52 sm:h-60 lg:h-68'
        }`}
      >
        <div ref={containerRef} className="h-full min-h-[200px] w-full" />

        {status === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 text-white">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
            <span className="text-xs font-medium">
              Loading 360° street &amp; tram view...
            </span>
          </div>
        )}

        {status === 'unavailable' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900 p-4 text-center text-slate-200">
            <MapPinOff className="h-7 w-7 text-slate-400" />
            <div className="text-sm font-medium">
              Tunnel or off-street segment (no 360° panorama)
            </div>
            <p className="max-w-xs text-xs text-slate-400">
              {isPlayingVideo
                ? 'Advancing automatically to next surface tram or street frame...'
                : 'Underground premetro or park paths may lack Street View. Use Next or scrub timeline.'}
            </p>
          </div>
        )}

        {activeFrame?.stopNote && (
          <div
            className={`pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md ${
              activeFrame.isLastStop ? 'bg-slate-950/90' : 'bg-slate-900/80'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{backgroundColor: activeFrame.color}}
              />
              <span className="truncate">{activeFrame.stopNote}</span>
            </div>
            <span className="shrink-0 font-mono text-[11px] tabular-nums opacity-90">
              {Math.round(activeFrame.progress01 * 100)}%
            </span>
          </div>
        )}

        {nearbyHazards.length > 0 && (
          <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-center gap-2 rounded-xl bg-amber-950/90 px-3 py-2 text-xs font-medium text-amber-100 backdrop-blur-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="truncate">
              {nearbyHazards[0].title} ({nearbyHazards.length} hazard nearby)
            </span>
          </div>
        )}
      </div>

      <Trip360TimelineControls
        keyframes={keyframes}
        currentFrameIndex={currentFrameIndex}
        activeFrame={activeFrame}
        tramOrTransitCount={tramOrTransitCount}
        isPlayingVideo={isPlayingVideo}
        speed={speed}
        sweep360={sweep360}
        onGoToFrame={goToFrame}
        onTogglePlay={() => {
          if (currentFrameIndex >= keyframes.length - 1) goToFrame(0);
          setIsPlayingVideo((p) => !p);
        }}
        onCycleSpeed={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
        onToggleSweep={() => setSweep360((v) => !v)}
      />
    </section>
  );
};
