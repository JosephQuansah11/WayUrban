import crypto from 'crypto';
import fs from 'fs';
import {createInitialBusCorridors, createInitialHazards} from './seed.ts';
import type {
  BusCorridor,
  BusLaneStatus,
  HazardReport,
  HazardSeverity,
  HazardType,
  LaneAffected,
  MobilityState,
} from './types.ts';

const STATE_FILE = '/tmp/wayflow_mobility_state_v2.json';

export const VALID_HAZARD_TYPES = new Set<HazardType>([
  'accident',
  'jam',
  'closure',
  'construction',
  'police',
  'bike_hazard',
  'bus_blockage',
  'pothole',
]);

export const VALID_SEVERITIES = new Set<HazardSeverity>([
  'low',
  'moderate',
  'severe',
]);

export const VALID_LANES = new Set<LaneAffected>([
  'general',
  'bus_lane',
  'bike_lane',
]);

export const VALID_BUS_STATUSES = new Set<BusLaneStatus>([
  'clear',
  'moderate',
  'blocked',
]);

export function loadMobilityState(): MobilityState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as MobilityState;
      if (
        Array.isArray(parsed.hazards) &&
        Array.isArray(parsed.busCorridors)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed state
  }
  return {
    hazards: createInitialHazards(),
    busCorridors: createInitialBusCorridors(),
  };
}

export function saveMobilityState(state: MobilityState): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ephemeral environments may restrict /tmp writes; ignore safely
  }
}

export function getActiveHazards(state: MobilityState): HazardReport[] {
  return state.hazards.filter((h) => h.status === 'active');
}

export function createHazardRecord(input: {
  type: HazardType;
  severity: HazardSeverity;
  laneAffected: LaneAffected;
  title: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  reportedBy: string;
}): HazardReport {
  return {
    id: `hz-${crypto.randomBytes(4).toString('hex')}`,
    type: input.type,
    severity: input.severity,
    laneAffected: input.laneAffected,
    title: input.title,
    description: input.description,
    address: input.address,
    lat: input.lat,
    lng: input.lng,
    reportedBy: input.reportedBy,
    createdAt: new Date().toISOString(),
    confirmations: 1,
    clearedVotes: 0,
    status: 'active',
  };
}

export function applyCorridorStatus(
  corridor: BusCorridor,
  status: BusLaneStatus,
  note?: string
): BusCorridor {
  corridor.status = status;
  corridor.updatedAt = new Date().toISOString();
  if (status === 'clear') {
    corridor.avgSpeedKmh = 25;
    corridor.delayMinutes = 0;
    corridor.activeNote = note?.trim() || 'Bus priority lane verified clear.';
  } else if (status === 'moderate') {
    corridor.avgSpeedKmh = 17;
    corridor.delayMinutes = 5;
    corridor.activeNote = note?.trim() || 'Slow-moving transit queue reported.';
  } else {
    corridor.avgSpeedKmh = 9;
    corridor.delayMinutes = 11;
    corridor.activeNote =
      note?.trim() ||
      'Bus lane obstructed — transit rerouting/delay likely.';
  }
  return corridor;
}
