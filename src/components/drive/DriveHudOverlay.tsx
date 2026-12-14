import React from 'react';
import {
  AlertTriangle,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Crosshair,
  Flag,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {DriveAheadState, ManeuverDirection} from '../../utils/driveTelemetry';
import {
  formatArrivalClock,
  formatDistance,
  formatDuration,
} from '../../utils/formatters';

interface DriveHudOverlayProps {
  aheadState: DriveAheadState;
  driverSpeedKmh: number;
  isSimulating: boolean;
  followCamera: boolean;
  voiceAnnounceEnabled: boolean;
  driveError: string | null;
  effectiveLiveTimeMs: number;
  onToggleSimulation: () => void;
  onRecenter: () => void;
  onToggleVoice: () => void;
  onStopDrive: () => void;
}

function renderTurnIcon(dir: ManeuverDirection) {
  switch (dir) {
    case 'LEFT':
      return <CornerUpLeft className="h-8 w-8 shrink-0 text-white" />;
    case 'SLIGHT_LEFT':
      return (
        <CornerUpLeft className="h-8 w-8 shrink-0 -rotate-12 text-white" />
      );
    case 'RIGHT':
      return <CornerUpRight className="h-8 w-8 shrink-0 text-white" />;
    case 'SLIGHT_RIGHT':
      return (
        <CornerUpRight className="h-8 w-8 shrink-0 rotate-12 text-white" />
      );
    case 'UTURN':
      return <RotateCcw className="h-8 w-8 shrink-0 text-white" />;
    case 'ROUNDABOUT':
      return <RotateCcw className="h-8 w-8 shrink-0 text-white" />;
    case 'ARRIVE':
      return <Flag className="h-8 w-8 shrink-0 text-emerald-300" />;
    default:
      return <ArrowUp className="h-8 w-8 shrink-0 text-white" />;
  }
}

export const DriveHudOverlay: React.FC<DriveHudOverlayProps> = ({
  aheadState,
  driverSpeedKmh,
  isSimulating,
  followCamera,
  voiceAnnounceEnabled,
  driveError,
  effectiveLiveTimeMs,
  onToggleSimulation,
  onRecenter,
  onToggleVoice,
  onStopDrive,
}) => {
  const isOverLimit = driverSpeedKmh > aheadState.currentSpeedLimitKmh + 2;
  const nextText =
    aheadState.nextTurnStep?.instruction.replace(/<[^>]*>/g, '') ??
    'Continue along route';
  const thenText = aheadState.followingStep?.instruction.replace(
    /<[^>]*>/g,
    ''
  );

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 bottom-3 z-30 flex flex-col justify-between">
      {/* Top Turn-by-Turn & Speed Limit HUD */}
      <div className="space-y-2">
        <div className="pointer-events-auto flex items-stretch gap-2.5">
          {/* Primary Turn Banner */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/95 text-white shadow-2xl backdrop-blur">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600">
                {renderTurnIcon(aheadState.nextTurnDirection)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-lg font-extrabold tracking-tight text-blue-300">
                  {aheadState.distanceToNextTurnMeters <= 30
                    ? 'Now'
                    : `In ${formatDistance(aheadState.distanceToNextTurnMeters)}`}
                </div>
                <div className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                  {nextText}
                </div>
              </div>
            </div>

            {thenText && (
              <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-1.5 text-[11px] text-slate-300">
                <span className="font-semibold text-slate-400">Then: </span>
                <span className="truncate">{thenText}</span>
              </div>
            )}
          </div>

          {/* Speed Limit Sign + Live Speed */}
          <div className="flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 text-slate-900 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-white">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full border-[4.5px] border-red-600 bg-white font-mono text-base font-black text-slate-950 shadow-inner"
              title="Current speed limit"
            >
              {aheadState.currentSpeedLimitKmh}
            </div>
            <div
              className={`font-mono text-xs font-extrabold tabular-nums ${
                isOverLimit
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              {driverSpeedKmh} km/h
            </div>
          </div>
        </div>

        {/* Ahead on Route Strip */}
        {aheadState.aheadItems.length > 0 && (
          <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-1">
            {aheadState.aheadItems.map((item) => (
              <div
                key={item.id}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-md backdrop-blur ${
                  item.kind === 'traffic_jam'
                    ? 'border-red-300 bg-red-600/95 text-white'
                    : item.kind === 'traffic_slow'
                      ? 'border-amber-300 bg-amber-500/95 text-slate-950'
                      : item.kind === 'speed_sign'
                        ? 'border-slate-300 bg-white/95 text-slate-900'
                        : 'border-orange-300 bg-orange-600/95 text-white'
                }`}
              >
                {item.kind === 'speed_sign' ? (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-red-600 bg-white font-mono text-[9px] font-black text-slate-950">
                    {item.speedLimitKmh}
                  </span>
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{item.title}</span>
                <span className="font-mono text-[11px] opacity-90">
                  · {formatDistance(item.distanceMeters)}
                </span>
              </div>
            ))}
          </div>
        )}

        {driveError && (
          <div className="pointer-events-auto rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs font-medium text-amber-900 shadow">
            {driveError}
          </div>
        )}
      </div>

      {/* Bottom Drive Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
            <span>{formatDuration(aheadState.remainingDurationMs)}</span>
            <span className="text-slate-400">·</span>
            <span>{formatDistance(aheadState.remainingDistanceMeters)}</span>
            <span className="text-slate-400">·</span>
            <span className="text-blue-600 dark:text-blue-400">
              ETA{' '}
              {formatArrivalClock(
                aheadState.remainingDurationMs,
                effectiveLiveTimeMs
              )}
            </span>
          </div>
          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            On {aheadState.currentRoadLabel}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSimulation}
            className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
              isSimulating
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
            title="Toggle simulated drive preview along route"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{isSimulating ? 'Simulating' : 'Simulate'}</span>
          </button>

          {!followCamera && (
            <button
              type="button"
              onClick={onRecenter}
              className="flex h-9 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Re-center</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleVoice}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title={voiceAnnounceEnabled ? 'Mute voice' : 'Unmute voice'}
            aria-label={voiceAnnounceEnabled ? 'Mute voice' : 'Unmute voice'}
          >
            {voiceAnnounceEnabled ? (
              <Volume2 className="h-4 w-4 text-blue-600" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onStopDrive}
            className="flex h-9 items-center gap-1 rounded-xl bg-red-600 px-3 text-xs font-bold text-white shadow hover:bg-red-700"
          >
            <Square className="h-3.5 w-3.5 fill-white" />
            <span>End Drive</span>
          </button>
        </div>
      </div>
    </div>
  );
};
