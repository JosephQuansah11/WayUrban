export type WorkspaceTab = 'navigate' | 'alerts' | 'bus' | 'bike360';

export type VoiceLanguage = 'en' | 'tw';

export interface CameraFocusCommand {
  lat: number;
  lng: number;
  zoom?: number;
  nonce: number;
}

export type TravelModeKey = 'DRIVING' | 'BICYCLING' | 'TRANSIT' | 'WALKING';

export type TransitSubMode = 'ALL' | 'BUS' | 'TRAM' | 'TRAIN';

export interface TransitComparisonItem {
  id: 'bus' | 'tram' | 'train' | 'city_bike';
  label: string;
  operatorHint: string;
  travelMode: TravelModeKey;
  transitSubMode: TransitSubMode;
  status: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
  durationMillis: number | null;
  distanceMeters: number | null;
  lineSummary: string | null;
  transferCount?: number;
  errorMessage?: string;
}

export type HazardType =
  | 'accident'
  | 'jam'
  | 'closure'
  | 'construction'
  | 'police'
  | 'bike_hazard'
  | 'bus_blockage'
  | 'pothole';

export type HazardSeverity = 'low' | 'moderate' | 'severe';

export type LaneAffected = 'general' | 'bus_lane' | 'bike_lane';

export interface HazardReport {
  id: string;
  type: HazardType;
  severity: HazardSeverity;
  laneAffected: LaneAffected;
  title: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  reportedBy: string;
  createdAt: string;
  confirmations: number;
  clearedVotes: number;
  status: 'active' | 'resolved';
}

export type BusLaneStatus = 'clear' | 'moderate' | 'blocked';

export interface BusCorridor {
  id: string;
  name: string;
  routeCodes: string[];
  enforcementHours: string;
  status: BusLaneStatus;
  avgSpeedKmh: number;
  delayMinutes: number;
  activeNote: string;
  updatedAt: string;
  path: Array<{lat: number; lng: number}>;
}

export type TransitVehicleKind = 'bus' | 'tram' | 'train' | 'metro' | 'other';

export type TimeMode = 'now' | 'adjusted' | 'fast_trace';

export type TrafficSpeedLevel = 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';

export interface TrafficIntervalSegment {
  id: string;
  speed: TrafficSpeedLevel;
  startPolylinePointIndex: number;
  endPolylinePointIndex: number;
  startLocation: {lat: number; lng: number};
  endLocation: {lat: number; lng: number};
  distanceAlongRouteMeters: number;
  lengthMeters: number;
}

export interface SpeedSignPoint {
  id: string;
  speedLimitKmh: number;
  location: {lat: number; lng: number};
  distanceAlongRouteMeters: number;
  roadLabel: string;
}

export interface TransitStopPoint {
  id: string;
  name: string;
  location: {lat: number; lng: number};
  scheduledTimeMs: number | null;
  kind: 'upstream' | 'board' | 'intermediate' | 'alight' | 'last_stop';
  stopIndex: number;
}

export interface TransitSegmentInfo {
  id: string;
  stepIndex: number;
  vehicleKind: TransitVehicleKind;
  vehicleLabel: string;
  lineCode: string;
  tripNumber: string | null;
  lineName: string;
  agencyName: string | null;
  headsign: string | null;
  color: string;
  path: Array<{lat: number; lng: number}>;
  upstreamPath: Array<{lat: number; lng: number}>;
  stops: TransitStopPoint[];
  departureStopName: string | null;
  departureStopLocation: {lat: number; lng: number} | null;
  arrivalStopName: string | null;
  arrivalStopLocation: {lat: number; lng: number} | null;
  departureTimeMs: number | null;
  arrivalTimeMs: number | null;
  headwayMinutes: number | null;
  stopCount: number;
  isLastTransitLeg: boolean;
}

export interface FinalTransitStopInfo {
  stopName: string;
  lineLabel: string;
  vehicleKind: TransitVehicleKind;
  color: string;
  arrivalTimeMs: number | null;
  location: {lat: number; lng: number} | null;
  walkingMinutesAfter: number;
}

export interface RouteStepInfo {
  instruction: string;
  maneuver: string;
  distanceMeters: number;
  durationMillis: number;
  startLocation: {lat: number; lng: number};
  endLocation: {lat: number; lng: number};
  path?: Array<{lat: number; lng: number}>;
  travelMode?: string;
  transit?: TransitSegmentInfo | null;
}

export interface ComputedRouteOption {
  index: number;
  summaryLabel: string;
  routeLabels: string[];
  distanceMeters: number;
  durationMillis: number;
  staticDurationMillis: number;
  trafficDelayMinutes: number;
  path: Array<{lat: number; lng: number}>;
  steps: RouteStepInfo[];
  transitSegments: TransitSegmentInfo[];
  finalTransitStop: FinalTransitStopInfo | null;
  hazardsNearby: HazardReport[];
  busCorridorAlerts: BusCorridor[];
  trafficIntervals: TrafficIntervalSegment[];
  speedSigns: SpeedSignPoint[];
  congestionScore: number;
  viewport: google.maps.LatLngBounds | null;
  rawRoute: google.maps.routes.Route;
}

export interface LayerVisibility {
  traffic: boolean;
  transit: boolean;
  bicycling: boolean;
  busLanes: boolean;
  hazards: boolean;
}

export interface StreetViewPoint {
  lat: number;
  lng: number;
  heading?: number;
  label?: string;
  stepIndex?: number;
  frameIndex?: number;
  autoplay?: boolean;
}

export interface Trip360Keyframe {
  index: number;
  lat: number;
  lng: number;
  heading: number;
  instruction: string;
  stepIndex: number;
  progress01: number;
  modeLabel: string;
  color: string;
  isTramOrTransit: boolean;
  stopNote?: string | null;
  isLastStop?: boolean;
}
