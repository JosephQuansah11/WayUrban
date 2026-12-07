import {useEffect} from 'react';
import {useMap} from '@vis.gl/react-google-maps';
import type {CameraFocusCommand} from '../../types/mobility';

export function MapCameraSync({command}: {command: CameraFocusCommand | null}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !command) return;
    map.panTo({lat: command.lat, lng: command.lng});
    if (command.zoom) {
      map.setZoom(command.zoom);
    }
  }, [map, command]);

  return null;
}
