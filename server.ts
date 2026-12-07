import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

type HazardType =
  | 'accident'
  | 'jam'
  | 'closure'
  | 'construction'
  | 'police'
  | 'bike_hazard'
  | 'bus_blockage'
  | 'pothole';

type HazardSeverity = 'low' | 'moderate' | 'severe';
type LaneAffected = 'general' | 'bus_lane' | 'bike_lane';
type BusLaneStatus = 'clear' | 'moderate' | 'blocked';

interface HazardReport {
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

interface BusCorridor {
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

const VALID_HAZARD_TYPES = new Set<HazardType>([
  'accident',
  'jam',
  'closure',
  'construction',
  'police',
  'bike_hazard',
  'bus_blockage',
  'pothole',
]);

const VALID_SEVERITIES = new Set<HazardSeverity>(['low', 'moderate', 'severe']);
const VALID_LANES = new Set<LaneAffected>(['general', 'bus_lane', 'bike_lane']);
const VALID_BUS_STATUSES = new Set<BusLaneStatus>(['clear', 'moderate', 'blocked']);

const STATE_FILE = '/tmp/wayflow_mobility_state_v2.json';

function createInitialHazards(): HazardReport[] {
  const now = Date.now();
  return [
    {
      id: 'hz-brussels-petite-ceinture',
      type: 'jam',
      severity: 'severe',
      laneAffected: 'general',
      title: 'Heavy congestion on Petite Ceinture / Kleine Ring',
      description: 'Slow queue building near Porte de Namur tunnel exit; expect +10 min delay.',
      address: 'Boulevard du Régent & Porte de Namur, 1000 Brussels',
      lat: 50.8384,
      lng: 4.3621,
      reportedBy: 'Commuter #318',
      createdAt: new Date(now - 5 * 60 * 1000).toISOString(),
      confirmations: 16,
      clearedVotes: 0,
      status: 'active',
    },
    {
      id: 'hz-brussels-rue-loi-bus',
      type: 'bus_blockage',
      severity: 'moderate',
      laneAffected: 'bus_lane',
      title: 'Delivery van blocking STIB-MIVB bus lane on Rue de la Loi',
      description: 'Buses 12, 21, and 63 merging left approaching Arts-Loi.',
      address: 'Rue de la Loi 62, 1040 Brussels',
      lat: 50.8456,
      lng: 4.3692,
      reportedBy: 'STIB Rider #42',
      createdAt: new Date(now - 9 * 60 * 1000).toISOString(),
      confirmations: 11,
      clearedVotes: 0,
      status: 'active',
    },
    {
      id: 'hz-antwerp-scheldt-bike',
      type: 'bike_hazard',
      severity: 'moderate',
      laneAffected: 'bike_lane',
      title: 'Quay construction narrowing Scheldt cycle path',
      description: 'Velo Antwerpen and commuter cyclists diverted onto shared curb lane.',
      address: 'Sint-Jansvliet & Scheldekaaien, 2000 Antwerpen',
      lat: 51.2179,
      lng: 4.3958,
      reportedBy: 'Cyclist #74',
      createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
      confirmations: 8,
      clearedVotes: 0,
      status: 'active',
    },
    {
      id: 'hz-market-congestion',
      type: 'jam',
      severity: 'severe',
      laneAffected: 'general',
      title: 'Heavy gridlock near Market & 5th St',
      description: 'Multi-lane queue backing up through Powell junction; signal timing delayed.',
      address: 'Market St & 5th St, San Francisco, CA',
      lat: 37.7845,
      lng: -122.4079,
      reportedBy: 'Commuter #412',
      createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      confirmations: 14,
      clearedVotes: 0,
      status: 'active',
    },
    {
      id: 'hz-vanness-bus',
      type: 'bus_blockage',
      severity: 'moderate',
      laneAffected: 'bus_lane',
      title: 'Delivery van obstructing Van Ness BRT lane',
      description: 'Northbound bus-only lane partially blocked just north of Grove St.',
      address: 'Van Ness Ave & Grove St, San Francisco, CA',
      lat: 37.7782,
      lng: -122.4198,
      reportedBy: 'Muni Rider',
      createdAt: new Date(now - 22 * 60 * 1000).toISOString(),
      confirmations: 7,
      clearedVotes: 1,
      status: 'active',
    },
  ];
}

function createInitialBusCorridors(): BusCorridor[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'bus-brussels-stib-loi',
      name: 'Brussels STIB-MIVB Rue de la Loi Priority Lane',
      routeCodes: ['12', '21', '56', '63', '79'],
      enforcementHours: '24/7 STIB Bus & Emergency Priority Corridor',
      status: 'moderate',
      avgSpeedKmh: 18,
      delayMinutes: 5,
      activeNote: 'Minor bus lane bottleneck near Arts-Loi junction.',
      updatedAt: now,
      path: [
        {lat: 50.8468, lng: 4.3652},
        {lat: 50.8456, lng: 4.3692},
        {lat: 50.8442, lng: 4.3768},
        {lat: 50.8429, lng: 4.3834},
      ],
    },
    {
      id: 'bus-antwerp-meir-tram',
      name: 'Antwerp De Lijn Keyserlei – Opera Tram & Bus Axis',
      routeCodes: ['T3', 'T5', 'T9', '17', '21'],
      enforcementHours: '24/7 De Lijn Dedicated Tram & Bus Corridor',
      status: 'clear',
      avgSpeedKmh: 23,
      delayMinutes: 1,
      activeNote: 'De Lijn trams and city buses flowing smoothly past Centraal.',
      updatedAt: now,
      path: [
        {lat: 51.2172, lng: 4.4209},
        {lat: 51.2180, lng: 4.4158},
        {lat: 51.2186, lng: 4.4104},
        {lat: 51.2184, lng: 4.4036},
      ],
    },
    {
      id: 'bus-ghent-korenmarkt',
      name: 'Ghent Sint-Pieters – Korenmarkt Transit Spine',
      routeCodes: ['T1', 'T3', '34', '55'],
      enforcementHours: 'Daily 06:00 – 22:00 Low-Emission Transit Priority',
      status: 'clear',
      avgSpeedKmh: 21,
      delayMinutes: 0,
      activeNote: 'Tram and De Lijn bus corridor clear into historic center.',
      updatedAt: now,
      path: [
        {lat: 51.0362, lng: 3.7112},
        {lat: 51.0431, lng: 3.7165},
        {lat: 51.0494, lng: 3.7192},
        {lat: 51.0543, lng: 3.7218},
      ],
    },
    {
      id: 'bus-vanness-brt',
      name: 'Van Ness BRT Red Carpet Lane',
      routeCodes: ['49', '90'],
      enforcementHours: '24/7 Automated Camera & Curb Enforcement',
      status: 'moderate',
      avgSpeedKmh: 19,
      delayMinutes: 5,
      activeNote: 'Minor delay near Grove St due to delivery obstruction.',
      updatedAt: now,
      path: [
        {lat: 37.7726, lng: -122.4186},
        {lat: 37.7782, lng: -122.4198},
        {lat: 37.7848, lng: -122.4211},
        {lat: 37.7924, lng: -122.4226},
        {lat: 37.7998, lng: -122.4241},
      ],
    },
  ];
}

interface MobilityState {
  hazards: HazardReport[];
  busCorridors: BusCorridor[];
}

function loadState(): MobilityState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as MobilityState;
      if (Array.isArray(parsed.hazards) && Array.isArray(parsed.busCorridors)) {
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

function saveState(state: MobilityState): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ephemeral environments may restrict /tmp writes; ignore safely
  }
}

const state: MobilityState = loadState();
const sseClients = new Set<express.Response>();

function broadcastState(eventName: string, detail?: Record<string, unknown>): void {
  const payload = JSON.stringify({
    type: eventName,
    hazards: state.hazards.filter((h) => h.status === 'active'),
    busCorridors: state.busCorridors,
    detail: detail ?? null,
    serverTime: new Date().toISOString(),
  });
  for (const client of sseClients) {
    client.write(`data: ${payload}\n\n`);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({limit: '256kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, clients: sseClients.size});
  });

  app.get('/api/mobility/state', (_req, res) => {
    res.json({
      hazards: state.hazards.filter((h) => h.status === 'active'),
      busCorridors: state.busCorridors,
      serverTime: new Date().toISOString(),
    });
  });

  app.get('/api/mobility/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);

    const initialPayload = JSON.stringify({
      type: 'connected',
      hazards: state.hazards.filter((h) => h.status === 'active'),
      busCorridors: state.busCorridors,
      serverTime: new Date().toISOString(),
    });
    res.write(`data: ${initialPayload}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.post('/api/hazards', (req, res) => {
    const body = req.body as Partial<HazardReport>;
    const type = body.type;
    const severity = body.severity ?? 'moderate';
    const laneAffected = body.laneAffected ?? 'general';
    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (!type || !VALID_HAZARD_TYPES.has(type)) {
      res.status(400).json({error: 'Invalid hazard type.'});
      return;
    }
    if (!VALID_SEVERITIES.has(severity)) {
      res.status(400).json({error: 'Invalid severity level.'});
      return;
    }
    if (!VALID_LANES.has(laneAffected)) {
      res.status(400).json({error: 'Invalid lane type.'});
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      res.status(400).json({error: 'Valid latitude and longitude coordinates are required.'});
      return;
    }

    const title = String(body.title ?? '').trim().slice(0, 120);
    if (!title) {
      res.status(400).json({error: 'Hazard summary title is required.'});
      return;
    }

    const hazard: HazardReport = {
      id: `hz-${crypto.randomBytes(4).toString('hex')}`,
      type,
      severity,
      laneAffected,
      title,
      description: String(body.description ?? '').trim().slice(0, 280),
      address: String(body.address ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`).trim().slice(0, 160),
      lat,
      lng,
      reportedBy: String(body.reportedBy ?? 'Live Driver').trim().slice(0, 48) || 'Live Driver',
      createdAt: new Date().toISOString(),
      confirmations: 1,
      clearedVotes: 0,
      status: 'active',
    };

    state.hazards.unshift(hazard);
    if (state.hazards.length > 80) {
      state.hazards = state.hazards.slice(0, 80);
    }
    saveState(state);
    broadcastState('hazard_created', {hazard});

    res.status(201).json({hazard});
  });

  app.post('/api/hazards/:id/vote', (req, res) => {
    const id = req.params.id;
    const action = (req.body as {action?: string})?.action;
    if (action !== 'confirm' && action !== 'clear') {
      res.status(400).json({error: 'Action must be "confirm" or "clear".'});
      return;
    }

    const hazard = state.hazards.find((h) => h.id === id);
    if (!hazard) {
      res.status(404).json({error: 'Hazard not found.'});
      return;
    }

    if (action === 'confirm') {
      hazard.confirmations += 1;
    } else {
      hazard.clearedVotes += 1;
      if (hazard.clearedVotes >= 2) {
        hazard.status = 'resolved';
      }
    }

    saveState(state);
    broadcastState('hazard_voted', {id, action, status: hazard.status});

    res.json({hazard});
  });

  app.post('/api/bus-lanes/:id/status', (req, res) => {
    const id = req.params.id;
    const body = req.body as {status?: BusLaneStatus; note?: string};
    if (!body.status || !VALID_BUS_STATUSES.has(body.status)) {
      res.status(400).json({error: 'Invalid bus lane status.'});
      return;
    }

    const corridor = state.busCorridors.find((c) => c.id === id);
    if (!corridor) {
      res.status(404).json({error: 'Bus corridor not found.'});
      return;
    }

    corridor.status = body.status;
    corridor.updatedAt = new Date().toISOString();
    if (body.status === 'clear') {
      corridor.avgSpeedKmh = 25;
      corridor.delayMinutes = 0;
      corridor.activeNote = body.note?.trim() || 'Bus priority lane verified clear.';
    } else if (body.status === 'moderate') {
      corridor.avgSpeedKmh = 17;
      corridor.delayMinutes = 5;
      corridor.activeNote = body.note?.trim() || 'Slow-moving transit queue reported.';
    } else {
      corridor.avgSpeedKmh = 9;
      corridor.delayMinutes = 11;
      corridor.activeNote = body.note?.trim() || 'Bus lane obstructed — transit rerouting/delay likely.';
    }

    saveState(state);
    broadcastState('bus_lane_updated', {corridor});

    res.json({corridor});
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`WayFlow server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WayFlow server:', err);
  process.exit(1);
});
