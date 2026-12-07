import {useCallback, useState} from 'react';
import type {SelectedPlaceValue} from '../components/PlaceSearchInput';

export function useGeolocation(
  onLocated: (coords: {lat: number; lng: number}, place: SelectedPlaceValue) => void
) {
  const [userCoords, setUserCoords] = useState<{lat: number; lng: number} | null>(
    null
  );
  const [isLocating, setIsLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const locateUser = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is unavailable in this browser.');
      return;
    }
    setIsLocating(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(coords);
        const place: SelectedPlaceValue = {
          label: 'My Current Location',
          address: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
          lat: coords.lat,
          lng: coords.lng,
        };
        onLocated(coords, place);
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setGeoNotice('Location permission denied or unavailable.');
      },
      {enableHighAccuracy: true, timeout: 8000}
    );
  }, [onLocated]);

  const dismissGeoNotice = useCallback(() => {
    setGeoNotice(null);
  }, []);

  return {
    userCoords,
    isLocating,
    geoNotice,
    locateUser,
    dismissGeoNotice,
  };
}
