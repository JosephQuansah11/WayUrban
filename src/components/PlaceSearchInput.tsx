import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {Crosshair, Loader2, MapPin, Search, X} from 'lucide-react';
import {useAutocompleteSuggestions} from '../hooks/useAutocompleteSuggestions';
import {checkAndDispatchQuotaError} from '../utils/geo';

export interface SelectedPlaceValue {
  label: string;
  address: string;
  lat: number;
  lng: number;
}

interface PlaceSearchInputProps {
  label?: string;
  placeholder: string;
  value: string;
  onTextChange: (text: string) => void;
  onPlaceSelected: (place: SelectedPlaceValue) => void;
  onUseMyLocation?: () => void;
  isLocating?: boolean;
  locationBias?: {lat: number; lng: number};
  accentDotClass?: string;
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  label,
  placeholder,
  value,
  onTextChange,
  onPlaceSelected,
  onUseMyLocation,
  isLocating = false,
  locationBias,
  accentDotClass = 'bg-blue-600',
}) => {
  const placesLib = useMapsLibrary('places');
  const [isFocused, setIsFocused] = useState(false);
  const [suppressFetch, setSuppressFetch] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const {suggestions, isLoading, error, retry, resetSession} =
    useAutocompleteSuggestions(
      value,
      locationBias
        ? {
            locationBias: {
              center: locationBias,
              radius: 25000,
            },
          }
        : {},
      isFocused && !suppressFetch
    );

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const pred = suggestion.placePrediction;
      const place = pred.toPlace();

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (!loc) return;
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const displayLabel =
          place.displayName || pred.text?.text || place.formattedAddress || '';

        setSuppressFetch(true);
        setIsFocused(false);
        onTextChange(displayLabel);
        onPlaceSelected({
          label: displayLabel,
          address: place.formattedAddress || displayLabel,
          lat,
          lng,
        });
        resetSession();
      } catch (err: unknown) {
        checkAndDispatchQuotaError(err);
        console.error('Place detail fetch failed:', err);
      }
    },
    [placesLib, onPlaceSelected, onTextChange, resetSession]
  );

  const showDropdown =
    isFocused && !suppressFetch && (suggestions.length > 0 || error || isLoading);

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accentDotClass}`} aria-hidden="true" />
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            setIsFocused(true);
            setSuppressFetch(false);
          }}
          onChange={(e) => {
            setSuppressFetch(false);
            onTextChange(e.target.value);
          }}
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          aria-label={label || placeholder}
        />
        {isLoading && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" />
        )}
        {value && !isLoading && (
          <button
            type="button"
            onClick={() => {
              onTextChange('');
              setSuppressFetch(false);
              resetSession();
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {onUseMyLocation && (
          <button
            type="button"
            onClick={onUseMyLocation}
            disabled={isLocating}
            title="Use current GPS location"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-600 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-blue-950 dark:hover:text-blue-400"
            aria-label="Use current GPS location"
          >
            {isLocating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Crosshair className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {error && (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-red-600 dark:text-red-400">
              <span>Unable to fetch place suggestions.</span>
              <button
                type="button"
                onClick={retry}
                className="font-semibold underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}
          {suggestions.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {suggestions.map((suggestion, idx) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || `${pred.text.text}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => void handleSelectSuggestion(suggestion)}
                      className="flex min-h-[44px] w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {pred.mainText?.text || pred.text.text}
                        </div>
                        {pred.secondaryText?.text && (
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {pred.secondaryText.text}
                          </div>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {!isLoading && !error && suggestions.length === 0 && (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-500">
              <Search className="h-3.5 w-3.5" />
              <span>Keep typing to search places...</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
