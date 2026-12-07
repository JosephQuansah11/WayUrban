import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type {Trip360Keyframe} from '../../types/mobility';

export type VideoPlaybackSpeed = 1 | 2 | 4;

interface Trip360TimelineControlsProps {
  keyframes: Trip360Keyframe[];
  currentFrameIndex: number;
  activeFrame: Trip360Keyframe | null;
  tramOrTransitCount: number;
  isPlayingVideo: boolean;
  speed: VideoPlaybackSpeed;
  sweep360: boolean;
  onGoToFrame: (index: number) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onToggleSweep: () => void;
}

export const Trip360TimelineControls: React.FC<
  Trip360TimelineControlsProps
> = ({
  keyframes,
  currentFrameIndex,
  activeFrame,
  tramOrTransitCount,
  isPlayingVideo,
  speed,
  sweep360,
  onGoToFrame,
  onTogglePlay,
  onCycleSpeed,
  onToggleSweep,
}) => {
  if (keyframes.length === 0) return null;

  return (
    <div className="flex flex-col gap-2.5 border-t border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
      {activeFrame && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
            {activeFrame.instruction}
          </span>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            Frame {currentFrameIndex + 1}/{keyframes.length}
            {tramOrTransitCount > 0 ? ` · ${tramOrTransitCount} transit` : ''}
          </span>
        </div>
      )}

      <div className="space-y-1">
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          {keyframes.map((kf, idx) => (
            <button
              key={`seg-${kf.index}`}
              type="button"
              onClick={() => onGoToFrame(idx)}
              title={`${kf.modeLabel}: ${kf.stopNote || kf.instruction}`}
              className="h-full flex-1 transition-opacity"
              style={{
                backgroundColor: kf.color,
                opacity: idx <= currentFrameIndex ? 1 : 0.28,
              }}
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, keyframes.length - 1)}
          value={Math.max(0, currentFrameIndex)}
          onChange={(e) => onGoToFrame(Number(e.target.value))}
          aria-label="Scrub 360 trip video timeline"
          className="h-1.5 w-full cursor-pointer accent-emerald-600"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onGoToFrame(0)}
            className="flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            title="Restart 360° trip video"
            aria-label="Restart 360° trip video"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onGoToFrame(currentFrameIndex <= 0 ? 0 : currentFrameIndex - 1)
            }
            disabled={currentFrameIndex <= 0}
            className="flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Previous 360 frame"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          className="flex min-h-[36px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          {isPlayingVideo ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              <span>Pause 360° Video</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>Play 360° Trip Video</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCycleSpeed}
            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            title="Change 360° video playback speed"
          >
            {speed}x
          </button>
          <button
            type="button"
            onClick={onToggleSweep}
            className={`flex min-h-[36px] items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
              sweep360
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
            title="Toggle automatic 360° camera panning"
          >
            <Compass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">360°</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onGoToFrame(
                currentFrameIndex < 0
                  ? 0
                  : Math.min(keyframes.length - 1, currentFrameIndex + 1)
              )
            }
            disabled={currentFrameIndex >= keyframes.length - 1}
            className="flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Next 360 frame"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
