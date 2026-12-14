import React from 'react';
import {Clock, RotateCcw} from 'lucide-react';
import type {TimeMode} from '../../types/mobility';
import {formatClockTime} from '../../utils/formatters';

interface TimeAdjustControlProps {
  effectiveLiveTimeMs: number;
  timeOffsetMs: number;
  timeMode: TimeMode;
  onSetNow: () => void;
  onAdjustMinutes: (deltaMinutes: number) => void;
  onSetCustomDateTimeMs: (targetMs: number) => void;
}

function toDatetimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const TimeAdjustControl: React.FC<TimeAdjustControlProps> = ({
  effectiveLiveTimeMs,
  timeOffsetMs,
  timeMode,
  onSetNow,
  onAdjustMinutes,
  onSetCustomDateTimeMs,
}) => {
  const offsetMins = Math.round(timeOffsetMs / 60000);
  const isNow = timeMode === 'now' || Math.abs(offsetMins) < 1;

  const statusLabel =
    timeMode === 'fast_trace'
      ? 'Fast Trace'
      : isNow
        ? 'Current Time'
        : offsetMins > 0
          ? `Later (+${offsetMins}m)`
          : `Earlier (${offsetMins}m)`;

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>{statusLabel}</span>
          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
            {formatClockTime(effectiveLiveTimeMs)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="datetime-local"
            aria-label="Set custom departure or live clock time"
            value={toDatetimeLocalValue(effectiveLiveTimeMs)}
            onChange={(e) => {
              if (!e.target.value) return;
              const parsed = new Date(e.target.value).getTime();
              if (Number.isFinite(parsed)) {
                onSetCustomDateTimeMs(parsed);
              }
            }}
            className="h-7 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          />
          {!isNow && (
            <button
              type="button"
              onClick={onSetNow}
              title="Reset to current time"
              className="flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Now</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1">
        {[
          {label: '-30m', delta: -30},
          {label: '-15m', delta: -15},
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={() => onAdjustMinutes(btn.delta)}
            className="h-7 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {btn.label}
          </button>
        ))}

        <button
          type="button"
          onClick={onSetNow}
          className={`h-7 rounded-lg border text-[11px] font-semibold transition-colors ${
            isNow
              ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          Now
        </button>

        {[
          {label: '+15m', delta: 15},
          {label: '+30m', delta: 30},
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={() => onAdjustMinutes(btn.delta)}
            className="h-7 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};
