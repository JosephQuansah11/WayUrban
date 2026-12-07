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
export type BusLaneStatus = 'clear' | 'moderate' | 'blocked';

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

export interface MobilityState {
  hazards: HazardReport[];
  busCorridors: BusCorridor[];
}
