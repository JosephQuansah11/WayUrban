import type {Express, Response} from 'express';
import {getAuthenticatedUser, registerAuthRoutes} from './auth.ts';
import {
  applyCorridorStatus,
  createHazardRecord,
  getActiveHazards,
  loadMobilityState,
  saveMobilityState,
  VALID_BUS_STATUSES,
  VALID_HAZARD_TYPES,
  VALID_LANES,
  VALID_SEVERITIES,
} from './store.ts';
import type {BusLaneStatus, HazardReport} from './types.ts';
import {
  isMmsTwiModelLoaded,
  MMS_TWI_MODEL_ID,
  synthesizeAsanteTwiWav,
} from './tts.ts';

export function registerMobilityRoutes(app: Express): void {
  registerAuthRoutes(app);
  const state = loadMobilityState();
  const sseClients = new Set<Response>();

  const broadcastState = (
    eventName: string,
    detail?: Record<string, unknown>
  ): void => {
    const payload = JSON.stringify({
      type: eventName,
      hazards: getActiveHazards(state),
      busCorridors: state.busCorridors,
      detail: detail ?? null,
      serverTime: new Date().toISOString(),
    });
    for (const client of sseClients) {
      client.write(`data: ${payload}\n\n`);
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, clients: sseClients.size});
  });

  app.get('/api/mobility/state', (_req, res) => {
    res.json({
      hazards: getActiveHazards(state),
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
      hazards: getActiveHazards(state),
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
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      res
        .status(400)
        .json({error: 'Valid latitude and longitude coordinates are required.'});
      return;
    }

    const title = String(body.title ?? '').trim().slice(0, 120);
    if (!title) {
      res.status(400).json({error: 'Hazard summary title is required.'});
      return;
    }

    const authUser = getAuthenticatedUser(req);
    const defaultReporter = authUser?.name || 'Live Driver';

    const hazard = createHazardRecord({
      type,
      severity,
      laneAffected,
      title,
      description: String(body.description ?? '').trim().slice(0, 280),
      address: String(
        body.address ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      )
        .trim()
        .slice(0, 160),
      lat,
      lng,
      reportedBy:
        String(body.reportedBy ?? '').trim().slice(0, 48) || defaultReporter,
    });

    state.hazards.unshift(hazard);
    if (state.hazards.length > 80) {
      state.hazards = state.hazards.slice(0, 80);
    }
    saveMobilityState(state);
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

    saveMobilityState(state);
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

    applyCorridorStatus(corridor, body.status, body.note);
    saveMobilityState(state);
    broadcastState('bus_lane_updated', {corridor});

    res.json({corridor});
  });

  app.get('/api/tts/status', (_req, res) => {
    res.json({
      model: MMS_TWI_MODEL_ID,
      language: 'tw',
      loaded: isMmsTwiModelLoaded(),
    });
  });

  app.post('/api/tts', async (req, res) => {
    const body = req.body as {text?: unknown; language?: unknown};
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const language = typeof body?.language === 'string' ? body.language : 'tw';

    if (language !== 'tw') {
      res
        .status(400)
        .json({error: 'Only Ghanaian Asante Twi ("tw") MMS-TTS is hosted here.'});
      return;
    }

    if (!text) {
      res.status(400).json({error: 'Text is required for speech synthesis.'});
      return;
    }

    try {
      const wavBuffer = await synthesizeAsanteTwiWav(text);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      res.send(wavBuffer);
    } catch (err) {
      console.error('MMS-TTS synthesis failed:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to synthesize Asante Twi speech.',
      });
    }
  });
}
