import React from 'react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  activeClassName?: string;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
  variant?: 'muted' | 'bordered';
  size?: 'sm' | 'md';
  defaultActiveClassName?: string;
  className?: string;
}

const GRID_COLUMNS: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  columns = 4,
  variant = 'muted',
  size = 'md',
  defaultActiveClassName = 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white',
  className = '',
}: SegmentedControlProps<T>) {
  const containerClass =
    variant === 'bordered'
      ? 'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      : 'bg-slate-100 dark:bg-slate-800/80';

  const buttonMinHeight = size === 'sm' ? 'min-h-[34px]' : 'min-h-[40px]';

  return (
    <div
      className={`grid gap-1 rounded-xl p-1 ${GRID_COLUMNS[columns]} ${containerClass} ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        const activeStyle = opt.activeClassName || defaultActiveClassName;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex ${buttonMinHeight} items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              active
                ? activeStyle
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
