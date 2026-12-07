import {useEffect, useRef} from 'react';
import {useMap, useMapsLibrary} from '@vis.gl/react-google-maps';
import {BUS_CORRIDOR_STATUS_META} from '../constants/mobility';
import type {BusCorridor} from '../types/mobility';

interface BusCorridorsOverlayProps {
  corridors: BusCorridor[];
  visible: boolean;
  selectedCorridorId: string | null;
  onSelectCorridor: (corridor: BusCorridor) => void;
}

export function BusCorridorsOverlay({
  corridors,
  visible,
  selectedCorridorId,
  onSelectCorridor,
}: BusCorridorsOverlayProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const onSelectRef = useRef(onSelectCorridor);

  useEffect(() => {
    onSelectRef.current = onSelectCorridor;
  });

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !mapsLib || !visible) return;

    const created: google.maps.Polyline[] = [];

    corridors.forEach((corridor) => {
      const isSelected = corridor.id === selectedCorridorId;
      const strokeColor = BUS_CORRIDOR_STATUS_META[corridor.status].strokeColor;

      const line = new mapsLib.Polyline({
        path: corridor.path,
        geodesic: true,
        strokeColor,
        strokeOpacity: isSelected ? 0.95 : 0.72,
        strokeWeight: isSelected ? 7 : 5,
        zIndex: isSelected ? 8 : 4,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.9,
              strokeColor: '#FFFFFF',
              scale: 2,
            },
            offset: '0',
            repeat: '16px',
          },
        ],
        map,
      });

      line.addListener('click', () => {
        onSelectRef.current(corridor);
      });

      created.push(line);
    });

    polylinesRef.current = created;

    return () => {
      created.forEach((p) => p.setMap(null));
    };
  }, [map, mapsLib, corridors, visible, selectedCorridorId]);

  return null;
}
