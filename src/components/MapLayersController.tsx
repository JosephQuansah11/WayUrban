import {useEffect, useRef} from 'react';
import {useMap, useMapsLibrary} from '@vis.gl/react-google-maps';
import type {LayerVisibility} from '../types/mobility';

interface MapLayersControllerProps {
  layers: LayerVisibility;
}

export function MapLayersController({layers}: MapLayersControllerProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const transitLayerRef = useRef<google.maps.TransitLayer | null>(null);
  const bicyclingLayerRef = useRef<google.maps.BicyclingLayer | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer();
    }
    if (!transitLayerRef.current) {
      transitLayerRef.current = new mapsLib.TransitLayer();
    }
    if (!bicyclingLayerRef.current) {
      bicyclingLayerRef.current = new mapsLib.BicyclingLayer();
    }

    trafficLayerRef.current.setMap(layers.traffic ? map : null);
    transitLayerRef.current.setMap(layers.transit ? map : null);
    bicyclingLayerRef.current.setMap(layers.bicycling ? map : null);
  }, [map, mapsLib, layers.traffic, layers.transit, layers.bicycling]);

  useEffect(() => {
    return () => {
      trafficLayerRef.current?.setMap(null);
      transitLayerRef.current?.setMap(null);
      bicyclingLayerRef.current?.setMap(null);
    };
  }, []);

  return null;
}
