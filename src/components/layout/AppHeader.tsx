import React from 'react';
import {LogIn, Moon, Plus, Sun} from 'lucide-react';
import type {AuthUser} from '../../hooks/useGoogleAuth';
import type {LayerVisibility} from '../../types/mobility';
import {PWAInstallButton} from '../pwa/PWAInstallButton';

interface AppHeaderProps {
  layers: LayerVisibility;
  hazardCount: number;
  isDark: boolean;
  user: AuthUser | null;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onToggleDark: () => void;
  onOpenReportModal: () => void;
  onOpenAuthModal: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  layers,
  hazardCount,
  isDark,
  user,
  onToggleLayer,
  onToggleDark,
  onOpenReportModal,
  onOpenAuthModal,
}) => {
  const navItems: Array<{
    key: keyof LayerVisibility;
    label: string;
    activeClass: string;
  }> = [
    {
      key: 'traffic',
      label: 'Live Traffic',
      activeClass:
        'font-semibold text-blue-600 underline decoration-2 underline-offset-4 dark:text-blue-400',
    },
    {
      key: 'busLanes',
      label: 'Bus Lanes',
      activeClass:
        'font-semibold text-blue-600 underline decoration-2 underline-offset-4 dark:text-blue-400',
    },
    {
      key: 'bicycling',
      label: 'Bike Network',
      activeClass:
        'font-semibold text-emerald-600 underline decoration-2 underline-offset-4 dark:text-emerald-400',
    },
    {
      key: 'hazards',
      label: `Hazards (${hazardCount})`,
      activeClass:
        'font-semibold text-blue-600 underline decoration-2 underline-offset-4 dark:text-blue-400',
    },
  ];

  return (
    <header className="pt-safe z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:h-14 lg:gap-8 lg:px-6 dark:border-slate-800 dark:bg-slate-900">
      <a
        href="/"
        className="shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 dark:text-white"
      >
        WayFlow
      </a>

      <nav
        aria-label="Map Layers"
        className="hidden items-center gap-6 text-sm font-medium lg:flex"
      >
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onToggleLayer(item.key)}
            className={`shrink-0 whitespace-nowrap transition-colors ${
              layers[item.key]
                ? item.activeClass
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}

        <button
          type="button"
          onClick={onToggleDark}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          aria-label="Toggle night drive theme"
        >
          {isDark ? (
            <>
              <Sun className="h-4 w-4" />
              <span>Daylight</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4" />
              <span>Night Map</span>
            </>
          )}
        </button>
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 lg:min-h-[40px] lg:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          aria-label={user ? `Account: ${user.name}` : 'Sign in with Google'}
        >
          {user ? (
            <>
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden max-w-[100px] truncate sm:inline">
                {user.name.split(' ')[0]}
              </span>
            </>
          ) : (
            <>
              <LogIn className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Sign in</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 lg:min-h-[40px] lg:px-4"
        >
          <Plus className="h-4 w-4" />
          <span>Report Hazard</span>
        </button>
      </div>
    </header>
  );
};
