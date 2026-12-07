import {useCallback, useEffect, useState} from 'react';
import type {
  BusCorridor,
  BusLaneStatus,
  HazardReport,
  HazardSeverity,
  HazardType,
  LaneAffected,
} from '../types/mobility';

export interface CreateHazardInput {
  type: HazardType;
  severity: HazardSeverity;
  laneAffected: LaneAffected;
  title: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  reportedBy?: string;
}

export function useMobilityStream() {
  const [hazards, setHazards] = useState<HazardReport[]>([]);
  const [busCorridors, setBusCorridors] = useState<BusCorridor[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [liveAlert, setLiveAlert] = useState<HazardReport | null>(null);

  useEffect(() => {
    let active = true;

    fetch('/api/mobility/state')
      .then((res) => res.json())
      .then((data: {hazards?: HazardReport[]; busCorridors?: BusCorridor[]}) => {
        if (!active) return;
        if (Array.isArray(data.hazards)) setHazards(data.hazards);
        if (Array.isArray(data.busCorridors)) setBusCorridors(data.busCorridors);
        setIsLoading(false);
      })
      .catch(() => {
        if (active) setIsLoading(false);
      });

    const source = new EventSource('/api/mobility/stream');

    source.onopen = () => {
      if (active) setIsConnected(true);
    };

    source.onmessage = (event) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(event.data) as {
          type?: string;
          hazards?: HazardReport[];
          busCorridors?: BusCorridor[];
          detail?: {hazard?: HazardReport} | null;
        };
        if (Array.isArray(parsed.hazards)) setHazards(parsed.hazards);
        if (Array.isArray(parsed.busCorridors)) setBusCorridors(parsed.busCorridors);
        if (parsed.type === 'hazard_created' && parsed.detail?.hazard) {
          setLiveAlert(parsed.detail.hazard);
        }
        setIsConnected(true);
        setIsLoading(false);
      } catch {
        // Ignore malformed event payloads
      }
    };

    source.onerror = () => {
      if (active) setIsConnected(false);
    };

    return () => {
      active = false;
      source.close();
    };
  }, []);

  const dismissLiveAlert = useCallback(() => {
    setLiveAlert(null);
  }, []);

  const reportHazard = useCallback(async (input: CreateHazardInput): Promise<HazardReport> => {
    const res = await fetch('/api/hazards', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as {hazard?: HazardReport; error?: string};
    if (!res.ok || !data.hazard) {
      throw new Error(data.error || 'Unable to submit hazard report.');
    }
    return data.hazard;
  }, []);

  const voteHazard = useCallback(
    async (id: string, action: 'confirm' | 'clear'): Promise<void> => {
      const res = await fetch(`/api/hazards/${encodeURIComponent(id)}/vote`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action}),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {error?: string};
        throw new Error(data.error || 'Failed to update hazard.');
      }
    },
    []
  );

  const updateBusCorridorStatus = useCallback(
    async (id: string, status: BusLaneStatus, note?: string): Promise<void> => {
      const res = await fetch(`/api/bus-lanes/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({status, note}),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {error?: string};
        throw new Error(data.error || 'Failed to update bus lane status.');
      }
    },
    []
  );

  return {
    hazards,
    busCorridors,
    isConnected,
    isLoading,
    liveAlert,
    dismissLiveAlert,
    reportHazard,
    voteHazard,
    updateBusCorridorStatus,
  };
}
