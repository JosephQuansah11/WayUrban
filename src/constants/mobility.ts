import type {SelectedPlaceValue} from '../components/PlaceSearchInput';
import type {
  BusCorridor,
  BusLaneStatus,
  HazardType,
  TransitComparisonItem,
  TransitSubMode,
  TransitVehicleKind,
  TravelModeKey,
} from '../types/mobility';

export const DEFAULT_CENTER = {lat: 50.8503, lng: 4.3517};

export interface RoutePreset {
  id: string;
  label: string;
  subtitle: string;
  mode: TravelModeKey;
  transitSubMode?: TransitSubMode;
  origin: SelectedPlaceValue;
  destination: SelectedPlaceValue;
}

export const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: 'be-brussels-antwerp',
    label: 'Brussels Midi → Antwerp Central',
    subtitle: 'SNCB Train · Bus · City Bike Hours Comparison',
    mode: 'TRANSIT',
    transitSubMode: 'TRAIN',
    origin: {
      label: 'Brussels-South (Bruxelles-Midi)',
      address: 'Avenue Fonsny 47B, 1060 Brussels, Belgium',
      lat: 50.8357,
      lng: 4.3365,
    },
    destination: {
      label: 'Antwerpen-Centraal',
      address: 'Koningin Astridplein 27, 2018 Antwerpen, Belgium',
      lat: 51.2172,
      lng: 4.4211,
    },
  },
  {
    id: 'be-brussels-atomium',
    label: 'Brussels Grand-Place → Atomium',
    subtitle: 'STIB Tram & Bus · Villo! City Bike 360°',
    mode: 'TRANSIT',
    transitSubMode: 'TRAM',
    origin: {
      label: 'Grand-Place / Grote Markt, Brussels',
      address: 'Grote Markt, 1000 Brussels, Belgium',
      lat: 50.8467,
      lng: 4.3525,
    },
    destination: {
      label: 'Atomium, Brussels',
      address: "Square de l'Atomium, 1020 Brussels, Belgium",
      lat: 50.8949,
      lng: 4.3415,
    },
  },
  {
    id: 'be-ghent-bike-360',
    label: 'Ghent Sint-Pieters → Korenmarkt',
    subtitle: 'City Bike 360° Tour & De Lijn Tram Spine',
    mode: 'BICYCLING',
    origin: {
      label: 'Gent-Sint-Pieters Station',
      address: 'Koningin Maria Hendrikaplein 1, 9000 Gent, Belgium',
      lat: 51.0359,
      lng: 3.7107,
    },
    destination: {
      label: 'Korenmarkt, Ghent',
      address: 'Korenmarkt, 9000 Gent, Belgium',
      lat: 51.0543,
      lng: 3.7218,
    },
  },
];

export interface BelgiumComparisonSpec {
  id: TransitComparisonItem['id'];
  label: string;
  operatorHint: string;
  travelMode: TravelModeKey;
  transitSubMode: TransitSubMode;
  allowedTransitModes?: google.maps.TransitModeString[];
}

export const BELGIUM_MODE_SPECS: BelgiumComparisonSpec[] = [
  {
    id: 'bus',
    label: 'Bus',
    operatorHint: 'STIB · De Lijn · TEC',
    travelMode: 'TRANSIT',
    transitSubMode: 'BUS',
    allowedTransitModes: ['BUS'],
  },
  {
    id: 'tram',
    label: 'Tram',
    operatorHint: 'STIB · De Lijn Tram',
    travelMode: 'TRANSIT',
    transitSubMode: 'TRAM',
    allowedTransitModes: ['LIGHT_RAIL', 'SUBWAY'],
  },
  {
    id: 'train',
    label: 'Train',
    operatorHint: 'SNCB / NMBS Rail',
    travelMode: 'TRANSIT',
    transitSubMode: 'TRAIN',
    allowedTransitModes: ['TRAIN', 'RAIL'],
  },
  {
    id: 'city_bike',
    label: 'City Bike',
    operatorHint: 'Villo! · Velo · Blue-bike',
    travelMode: 'BICYCLING',
    transitSubMode: 'ALL',
  },
];

export const TRANSIT_COLOR_PALETTES: Record<TransitVehicleKind, string[]> = {
  bus: ['#EA580C', '#DC2626', '#D97706'],
  tram: ['#9333EA', '#DB2777', '#7C3AED'],
  train: ['#1D4ED8', '#0369A1', '#4338CA'],
  metro: ['#0D9488', '#059669', '#0F766E'],
  other: ['#475569', '#334155'],
};

export const TRANSIT_LEGEND_ITEMS: Array<{label: string; color: string}> = [
  {label: 'Bus', color: '#EA580C'},
  {label: 'Tram', color: '#9333EA'},
  {label: 'Train', color: '#1D4ED8'},
  {label: 'Metro', color: '#0D9488'},
];

export const HAZARD_META: Record<
  HazardType,
  {label: string; shortLabel: string; color: string; bg: string}
> = {
  accident: {
    label: 'Collision / Accident',
    shortLabel: 'Accident',
    color: '#DC2626',
    bg: 'bg-red-600 text-white',
  },
  jam: {
    label: 'Heavy Congestion',
    shortLabel: 'Traffic Jam',
    color: '#EA580C',
    bg: 'bg-orange-600 text-white',
  },
  closure: {
    label: 'Road Closure',
    shortLabel: 'Closed',
    color: '#B91C1C',
    bg: 'bg-red-700 text-white',
  },
  construction: {
    label: 'Roadwork / Construction',
    shortLabel: 'Work Zone',
    color: '#D97706',
    bg: 'bg-amber-600 text-white',
  },
  police: {
    label: 'Enforcement / Radar',
    shortLabel: 'Enforcement',
    color: '#2563EB',
    bg: 'bg-blue-600 text-white',
  },
  bike_hazard: {
    label: 'Bike Lane Blocked',
    shortLabel: 'Bike Hazard',
    color: '#0D9488',
    bg: 'bg-teal-600 text-white',
  },
  bus_blockage: {
    label: 'Bus Lane Obstruction',
    shortLabel: 'Bus Blocked',
    color: '#9333EA',
    bg: 'bg-purple-600 text-white',
  },
  pothole: {
    label: 'Pothole / Debris',
    shortLabel: 'Pothole',
    color: '#64748B',
    bg: 'bg-slate-600 text-white',
  },
};

export const BUS_CORRIDOR_STATUS_META: Record<
  BusLaneStatus,
  {label: string; textClass: string; strokeColor: string}
> = {
  clear: {
    label: 'Clear Flow',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    strokeColor: '#0EA5E9',
  },
  moderate: {
    label: 'Slow Flow',
    textClass: 'text-amber-600 dark:text-amber-400',
    strokeColor: '#D97706',
  },
  blocked: {
    label: 'Obstructed',
    textClass: 'text-red-600 dark:text-red-400',
    strokeColor: '#DC2626',
  },
};

export type {BusCorridor};
