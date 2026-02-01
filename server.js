const path = require('path');
const express = require('express');
const axios = require('axios');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 3000;

function getProvider() {
  const provider = String(process.env.PROVIDER || 'azure').trim().toLowerCase();
  return provider === 'google' ? 'google' : 'azure';
}

function getAzureMapsKey() {
  // Compat: el usuario ya tiene AZURE_MAPS_PRIMARY_KEY en su .env
  const key = process.env.AZURE_MAPS_KEY || process.env.AZURE_MAPS_PRIMARY_KEY;
  if (!key) {
    throw new Error(
      'Falta AZURE_MAPS_PRIMARY_KEY o AZURE_MAPS_KEY en .env (Azure Maps subscription key).'
    );
  }
  return key;
}

function getAzureMapsBaseUrl() {
  return process.env.AZURE_MAPS_ENDPOINT || 'https://atlas.microsoft.com';
}

function getGoogleKey() {
  const key = process.env.KEY_GOOGLE || process.env.GOOGLE_MAPS_KEY;
  if (!key) {
    throw new Error('Falta KEY_GOOGLE en .env (Google Maps Platform API key).');
  }
  return key;
}

function parseLatLon(text) {
  // Accept "lat,lon" (with optional spaces)
  const match = String(text || '')
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

function decodeGooglePolyline(encoded) {
  // https://developers.google.com/maps/documentation/utilities/polylinealgorithm
  if (!encoded) return [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates = [];

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const deltaLat = (result & 1) ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const deltaLng = (result & 1) ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    coordinates.push([lat / 1e5, lng / 1e5]);
  }

  return coordinates;
}

async function geocodeAddress(query) {
  const provider = getProvider();

  const asCoords = parseLatLon(query);
  if (asCoords) {
    return { ...asCoords, label: query };
  }

  if (provider === 'google') {
    const key = getGoogleKey();
    const url = `https://maps.googleapis.com/maps/api/geocode/json`;
    const resp = await axios.get(url, {
      params: {
        address: query,
        region: 'ec',
        key,
      },
      timeout: 30_000,
    });
    const status = resp.data?.status;
    if (status !== 'OK') {
      throw new Error(`Google Geocoding FAIL (${status}): ${resp.data?.error_message || ''}`);
    }
    const result = resp.data?.results?.[0];
    const loc = result?.geometry?.location;
    if (!loc) {
      throw new Error(`No se pudo geocodificar: ${query}`);
    }
    return {
      lat: loc.lat,
      lon: loc.lng,
      label: result?.formatted_address || query,
    };
  }

  // default: Azure Maps
  const key = getAzureMapsKey();
  const baseUrl = getAzureMapsBaseUrl();
  const url = `${baseUrl}/search/address/json`;

  const resp = await axios.get(url, {
    params: {
      'api-version': '1.0',
      query,
      limit: 1,
      'subscription-key': key,
    },
    timeout: 30_000,
  });

  const result = resp.data?.results?.[0];
  if (!result?.position) {
    throw new Error(`No se pudo geocodificar: ${query}`);
  }

  return {
    lat: result.position.lat,
    lon: result.position.lon,
    label: result.address?.freeformAddress || query,
  };
}

async function routeDirections(from, to, departAtIso) {
  const provider = getProvider();
  if (provider === 'google') {
    const key = getGoogleKey();

    const departAt = departAtIso ? new Date(departAtIso) : new Date();
    if (Number.isNaN(departAt.getTime())) {
      throw new Error('departAt inválido');
    }
    const departureTime = Math.floor(departAt.getTime() / 1000);

    const origin = `${from.lat},${from.lon}`;
    const destination = `${to.lat},${to.lon}`;

    const url = `https://maps.googleapis.com/maps/api/directions/json`;
    const resp = await axios.get(url, {
      params: {
        origin,
        destination,
        departure_time: departureTime,
        traffic_model: 'best_guess',
        key,
      },
      timeout: 30_000,
    });

    const status = resp.data?.status;
    if (status !== 'OK') {
      throw new Error(`Google Directions FAIL (${status}): ${resp.data?.error_message || ''}`);
    }

    const route = resp.data?.routes?.[0];
    const leg = route?.legs?.[0];
    if (!route || !leg) {
      throw new Error('Google no devolvió rutas.');
    }

    const duration = leg.duration?.value ?? null;
    const durationInTraffic = leg.duration_in_traffic?.value ?? null;
    const derivedDelay =
      typeof durationInTraffic === 'number' && typeof duration === 'number'
        ? durationInTraffic - duration
        : null;

    const points = decodeGooglePolyline(route.overview_polyline?.points);

    return {
      travelTimeInSeconds: durationInTraffic ?? duration,
      noTrafficTravelTimeInSeconds: duration,
      historicTrafficTravelTimeInSeconds: null,
      liveTrafficIncidentsTravelTimeInSeconds: null,
      trafficDelayInSeconds: derivedDelay,
      derivedTrafficDelayInSeconds: derivedDelay,
      trafficLengthInMeters: null,
      hasTrafficCoverage: typeof durationInTraffic === 'number' ? true : null,
      lengthInMeters: typeof leg.distance?.value === 'number' ? leg.distance.value : null,
      departAt: departAtIso || null,
      points,
    };
  }

  const key = getAzureMapsKey();
  const baseUrl = getAzureMapsBaseUrl();
  const url = `${baseUrl}/route/directions/json`;

  const query = `${from.lat},${from.lon}:${to.lat},${to.lon}`;

  const params = {
    'api-version': '1.0',
    query,
    traffic: true,
    computeTravelTimeFor: 'all',
    'subscription-key': key,
  };

  // departAt opcional; si no se pasa, Azure usa "now"
  if (departAtIso) {
    params.departAt = departAtIso;
  }

  const resp = await axios.get(url, { params, timeout: 30_000 });

  const route = resp.data?.routes?.[0];
  if (!route) {
    throw new Error('Azure Maps no devolvió rutas.');
  }

  // points: para dibujar la polilínea en el mapa
  const points = [];
  const leg = route.legs?.[0];
  if (leg?.points?.length) {
    for (const p of leg.points) {
      if (typeof p.latitude === 'number' && typeof p.longitude === 'number') {
        points.push([p.latitude, p.longitude]);
      }
    }
  }

  const summary = route.summary || {};
  const noTraffic =
    typeof summary.noTrafficTravelTimeInSeconds === 'number'
      ? summary.noTrafficTravelTimeInSeconds
      : null;
  const travel =
    typeof summary.travelTimeInSeconds === 'number' ? summary.travelTimeInSeconds : null;
  const derivedDelay =
    typeof travel === 'number' && typeof noTraffic === 'number' ? travel - noTraffic : null;
  const trafficLength =
    typeof summary.trafficLengthInMeters === 'number' ? summary.trafficLengthInMeters : null;

  return {
    travelTimeInSeconds: travel,
    noTrafficTravelTimeInSeconds: noTraffic,
    historicTrafficTravelTimeInSeconds:
      typeof summary.historicTrafficTravelTimeInSeconds === 'number'
        ? summary.historicTrafficTravelTimeInSeconds
        : null,
    liveTrafficIncidentsTravelTimeInSeconds:
      typeof summary.liveTrafficIncidentsTravelTimeInSeconds === 'number'
        ? summary.liveTrafficIncidentsTravelTimeInSeconds
        : null,
    trafficDelayInSeconds:
      typeof summary.trafficDelayInSeconds === 'number' ? summary.trafficDelayInSeconds : null,
    derivedTrafficDelayInSeconds: derivedDelay,
    trafficLengthInMeters: trafficLength,
    hasTrafficCoverage: typeof trafficLength === 'number' ? trafficLength > 0 : null,
    lengthInMeters: summary.lengthInMeters,
    departAt: departAtIso || null,
    points,
  };
}

function toIsoNoMillis(date) {
  // Azure acepta ISO; dejamos sin milisegundos por claridad
  return new Date(date.getTime() - date.getMilliseconds()).toISOString();
}

function stripDiacritics(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

function normalizeForMatch(text) {
  return stripDiacritics(text).toLowerCase();
}

function nextWeekday(baseDay, targetDow) {
  // baseDay is at 00:00 local
  const current = baseDay.getDay();
  let delta = (targetDow - current + 7) % 7;
  if (delta === 0) delta = 7; // next occurrence, not today
  return new Date(baseDay.getTime() + delta * 24 * 60 * 60 * 1000);
}

function parseWeekday(text, baseDay) {
  // Matches Spanish weekdays; returns a new baseDay or null
  const t = normalizeForMatch(text);
  const map = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miercoles: 3,
    miércoles: 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
    sábado: 6,
  };
  for (const [name, dow] of Object.entries(map)) {
    if (t.includes(name)) return nextWeekday(baseDay, dow);
  }
  return null;
}

function parseChatMessage(message) {
  const raw = String(message || '').trim();
  const text = normalizeForMatch(raw);

  let fromText = null;
  let toText = null;

  // Structured patterns first (most reliable)
  {
    const m1 = raw.match(/\b(origen|from)\s*:\s*([^;\n]+)\b/i);
    const m2 = raw.match(/\b(destino|to)\s*:\s*([^;\n]+)\b/i);
    if (m1) fromText = String(m1[2]).trim();
    if (m2) toText = String(m2[2]).trim();
  }

  // Prefer combined patterns early (cleaner extraction)
  if (!fromText && !toText) {
    const m = text.match(
      /\b(?:quiero\s+ir\s+a|voy\s+a|ir\s+a)\s+(.+?)\s+desde\s+(.+?)(?=([,;\n]|\s+el\b|\s+un\b|\s+una\b|\s+hoy\b|\s+manana\b|\s+mañana\b|\s+\d|\s+a\s+las\b|$))/
    );
    if (m?.[1] && m?.[2]) {
      toText = m[1].trim();
      fromText = m[2].trim();
    }
  }

  // Natural Spanish patterns
  if (!fromText) {
    // ubicación: X / mi ubicacion es X
    const m0 = text.match(/\b(?:ubicacion|ubicación)\s*:\s*([^;\n]+)\b/i);
    if (m0?.[1]) fromText = m0[1].trim();
  }

  if (!fromText) {
    const m0 = text.match(
      /\bmi\s+(?:ubicacion|ubicación)\s+es\s+(.+?)(?=([,;\n]|\s+y\s+|\s+quiero\b|\s+voy\b|\s+hacia\b|\s+para\b|\s+desde\b|\s+de\b|$))/
    );
    if (m0?.[1]) fromText = m0[1].trim();
  }

  if (!fromText) {
    const m = text.match(
      /\bestoy\s+(?:en|por|cerca\s+de)\s+(.+?)(?=(\s+y\s+|\s+quiero\s+ir\b|\s+voy\b|\s+hacia\b|\s+para\b|$))/
    );
    if (m?.[1]) fromText = m[1].trim();
  }

  if (!fromText) {
    // desde X ...
    const m = text.match(
      /\bdesde\s+(.+?)(?=([,;\n]|\s+hasta\b|\s+a\b|\s+para\b|\s+hacia\b|\s+el\b|\s+un\b|\s+una\b|\s+hoy\b|\s+manana\b|\s+mañana\b|\s+lunes\b|\s+martes\b|\s+miercoles\b|\s+miércoles\b|\s+jueves\b|\s+viernes\b|\s+sabado\b|\s+sábado\b|\s+domingo\b|$))/
    );
    if (m?.[1]) fromText = m[1].trim();
  }

  if (!fromText) {
    // English: I'm in X / I am in X
    const m = text.match(/\b(?:i\s*am|im|i'm)\s+in\s+(.+?)(?=(\s+and\s+|\s+i\s+want\b|\s+to\s+go\b|\s+go\b|\s+at\b|$))/);
    if (m?.[1]) fromText = m[1].trim();
  }

  if (!toText) {
    const m = text.match(
      /\b(?:quiero\s+ir\s+a|voy\s+a|ir\s+a|hacia|para)\s+(.+?)(?=(\s+desde\b|\s+hoy\b|\s+manana\b|\s+mañana\b|\s+\d{4}-\d{2}-\d{2}\b|\s+\d{1,2}\/\d{1,2}\/\d{4}\b|\s+\d{1,2}-\d{1,2}-\d{4}\b|\s+a\s+las\b|\s+\d{1,2}:\d{2}\b|\s+\d{1,2}\s*h\b|\s+\d{1,2}\s*(?:horas|hora|hrs|hr)\b|$))/
    );
    if (m?.[1]) toText = m[1].trim();
  }

  if (!toText || !fromText) {
    // "de ORIGEN para DESTINO" / "de ORIGEN hacia DESTINO"
    const m = text.match(
      /\bde\s+(.+?)\s+(?:para|hacia)\s+(.+?)(?=([,;\n]|\s+el\b|\s+un\b|\s+una\b|\s+hoy\b|\s+manana\b|\s+mañana\b|\s+\d|\s+a\s+las\b|$))/
    );
    if (m?.[1] && !fromText) fromText = m[1].trim();
    if (m?.[2] && !toText) toText = m[2].trim();
  }

  if (!toText) {
    // hasta Y
    const m = text.match(
      /\bhasta\s+(.+?)(?=([,;\n]|\s+el\b|\s+hoy\b|\s+manana\b|\s+mañana\b|\s+\d|\s+a\s+las\b|$))/
    );
    if (m?.[1]) toText = m[1].trim();
  }

  if (!toText) {
    // de X a Y
    const m = text.match(/\bde\s+(.+?)\s+a\s+(.+?)(?=(\s+el\b|\s+hoy\b|\s+manana\b|\s+mañana\b|\s+\d|\s+a\s+las\b|$))/);
    if (m?.[1] && m?.[2]) {
      if (!fromText) fromText = m[1].trim();
      toText = m[2].trim();
    }
  }

  if (!toText) {
    // English: to Y / want to go to Y
    const m = text.match(/\b(?:want\s+to\s+go\s+to|go\s+to|to)\s+(.+?)(?=(\s+today\b|\s+tomorrow\b|\s+on\b|\s+at\b|\s+\d|$))/);
    if (m?.[1]) toText = m[1].trim();
  }

  // Date parsing
  const now = new Date();
  let baseDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let hasExplicitDay = false;

  if (text.includes('manana') || text.includes('mañana')) {
    baseDay = new Date(baseDay.getTime() + 24 * 60 * 60 * 1000);
    hasExplicitDay = true;
  } else if (text.includes('hoy')) {
    hasExplicitDay = true;
  } else if (text.includes('today')) {
    hasExplicitDay = true;
  } else if (text.includes('tomorrow')) {
    baseDay = new Date(baseDay.getTime() + 24 * 60 * 60 * 1000);
    hasExplicitDay = true;
  } else {
    const iso = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (iso) {
      baseDay = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
      hasExplicitDay = true;
    } else {
      const dmy = raw.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
      if (dmy) {
        baseDay = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
        hasExplicitDay = true;
      } else {
        const dmyDash = raw.match(/\b(\d{1,2})-(\d{1,2})-(\d{4})\b/);
        if (dmyDash) {
          baseDay = new Date(Number(dmyDash[3]), Number(dmyDash[2]) - 1, Number(dmyDash[1]));
          hasExplicitDay = true;
        } else {
          // Accept DD/MM (assume current year)
          const dm = raw.match(/\b(\d{1,2})\/(\d{1,2})\b/);
          if (dm) {
            baseDay = new Date(now.getFullYear(), Number(dm[2]) - 1, Number(dm[1]));
            hasExplicitDay = true;
          } else {
            const weekday = parseWeekday(raw, baseDay);
            if (weekday) {
              baseDay = weekday;
              hasExplicitDay = true;
            }
          }
        }
      }
    }
  }

  // Time parsing
  let hasExplicitTime = false;
  let hours = now.getHours();
  let minutes = now.getMinutes();

  const hm = raw.match(/\b(?:a\s+las\s+)?(\d{1,2}):(\d{2})\b/i);
  if (hm) {
    hours = Number(hm[1]);
    minutes = Number(hm[2]);
    hasExplicitTime = true;
  } else {
    // 14h / 14 h / 14hs
    const hh = raw.match(/\b(?:a\s+las\s+)?(\d{1,2})\s*h(?:s)?\b/i);
    if (hh) {
      hours = Number(hh[1]);
      minutes = 0;
      hasExplicitTime = true;
    }
  }

  if (!hasExplicitTime) {
    const ampm = raw.match(/\b(?:a\s+las\s+)?(\d{1,2})\s*(am|pm)\b/i);
    if (ampm) {
      let h = Number(ampm[1]);
      const mer = String(ampm[2]).toLowerCase();
      if (mer === 'pm' && h < 12) h += 12;
      if (mer === 'am' && h === 12) h = 0;
      hours = h;
      minutes = 0;
      hasExplicitTime = true;
    }
  }

  if (!hasExplicitTime) {
    // "13 horas" / "13 hrs" / "13 hr"
    const hword = text.match(/\b(?:a\s+las\s+)?(\d{1,2})\s*(?:horas|hora|hrs|hr)\b/);
    if (hword) {
      hours = Number(hword[1]);
      minutes = 0;
      hasExplicitTime = true;
    }
  }

  if (!hasExplicitTime) {
    // "2 de la tarde" / "2 de la mañana" / "8 de la noche"
    const part = text.match(/\b(\d{1,2})\s+de\s+la\s+(manana|mañana|tarde|noche)\b/);
    if (part) {
      let h = Number(part[1]);
      const p = part[2];
      if ((p === 'tarde' || p === 'noche') && h < 12) h += 12;
      if ((p === 'manana' || p === 'mañana') && h === 12) h = 0;
      hours = h;
      minutes = 0;
      hasExplicitTime = true;
    }
  }

  let baseDate = new Date(
    baseDay.getFullYear(),
    baseDay.getMonth(),
    baseDay.getDate(),
    hours,
    minutes,
    0,
    0
  );

  // If user specified a time but not a day, and that time already passed today, assume tomorrow.
  if (!hasExplicitDay && hasExplicitTime && baseDate.getTime() < now.getTime()) {
    baseDate = new Date(baseDate.getTime() + 24 * 60 * 60 * 1000);
  }

  const notes = [];
  if (!hasExplicitDay && !hasExplicitTime) {
    notes.push('No indicaste día/hora; usaré la hora actual.');
  } else if (hasExplicitDay && !hasExplicitTime) {
    notes.push('Indicaste el día pero no la hora; usaré la hora actual.');
  }

  return {
    raw,
    fromText: fromText ? fromText.trim() : null,
    toText: toText ? toText.trim() : null,
    baseDate,
    baseDepartAtIso: toIsoNoMillis(baseDate),
    notes,
    hasExplicitDay,
    hasExplicitTime,
  };
}

function getLLMProvider() {
  const hasAzure =
    !!process.env.AZURE_OPENAI_ENDPOINT &&
    !!process.env.AZURE_OPENAI_API_KEY &&
    !!process.env.AZURE_OPENAI_DEPLOYMENT;
  if (hasAzure) return 'azure-openai';

  const hasOpenAI = !!process.env.OPENAI_API_KEY;
  if (hasOpenAI) return 'openai';

  return null;
}

async function extractTripWithLLM(message) {
  const provider = getLLMProvider();
  if (!provider) return null;

  const now = new Date();
  const nowIso = now.toISOString();

  const system =
    'You extract structured trip intent from a chat message. ' +
    'Return ONLY valid JSON (no markdown). ' +
    'If you are unsure, set fields to null. ' +
    'Do not hallucinate addresses.';

  const user =
    `Message: ${message}\n` +
    `Today (ISO): ${nowIso}\n` +
    'Return JSON with keys: ' +
    '{"origin":string|null,"destination":string|null,"departAt":string|null,"notes":string|null}.\n' +
    'Rules: departAt must be ISO-8601 if present; if message has no date/time, return null departAt.';

  if (provider === 'openai') {
    const apiKey = process.env.OPENAI_API_KEY;
    const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const resp = await axios.post(
      `${baseUrl}/chat/completions`,
      {
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
      },
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeout: 30_000,
      }
    );

    const content = resp.data?.choices?.[0]?.message?.content;
    if (!content) return null;
    try {
      return JSON.parse(content);
    } catch {
      return null;
    }
  }

  // Azure OpenAI
  const endpoint = String(process.env.AZURE_OPENAI_ENDPOINT).replace(/\/$/, '');
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT;
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-02-15-preview';

  const url = `${endpoint}/openai/deployments/${encodeURIComponent(
    deployment
  )}/chat/completions?api-version=${encodeURIComponent(apiVersion)}`;

  const resp = await axios.post(
    url,
    {
      temperature: 0,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
    },
    {
      headers: { 'api-key': apiKey },
      timeout: 30_000,
    }
  );

  const content = resp.data?.choices?.[0]?.message?.content;
  if (!content) return null;
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

function randomId() {
  return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// In-memory conversation state (good for local MVP). In production, store in DB/Redis.
const conversationStore = new Map();

function getConversation(conversationId) {
  const id = conversationId || randomId();
  if (!conversationStore.has(id)) {
    conversationStore.set(id, {
      id,
      updatedAt: Date.now(),
      context: {
        fromText: null,
        toText: null,
        baseDepartAtIso: null,
      },
      state: {
        pending: null, // 'origin' | 'destination' | 'datetime'
      },
      history: [],
    });
  }
  return conversationStore.get(id);
}

function updateConversation(conv, role, content) {
  conv.updatedAt = Date.now();
  conv.history.push({ role, content: String(content || '').slice(0, 2000) });
  if (conv.history.length > 12) conv.history.splice(0, conv.history.length - 12);
}

function applyContextFallback(parsed, conv) {
  // If the message only provides partial info, reuse previous context.
  const ctx = conv?.context || {};
  if (!parsed.fromText && ctx.fromText) parsed.fromText = ctx.fromText;
  if (!parsed.toText && ctx.toText) parsed.toText = ctx.toText;
  if ((!parsed.baseDepartAtIso || !parsed.hasExplicitDay && !parsed.hasExplicitTime) && ctx.baseDepartAtIso) {
    // Keep new baseDate if user changed time/day; otherwise reuse
    if (!parsed.hasExplicitDay && !parsed.hasExplicitTime) {
      const d = new Date(ctx.baseDepartAtIso);
      if (!Number.isNaN(d.getTime())) {
        parsed.baseDate = d;
        parsed.baseDepartAtIso = toIsoNoMillis(d);
      }
    }
  }
  return parsed;
}

function rememberContext(conv, parsed) {
  if (!conv) return;
  if (parsed.fromText) conv.context.fromText = parsed.fromText;
  if (parsed.toText) conv.context.toText = parsed.toText;
  if (parsed.baseDepartAtIso && (parsed.hasExplicitDay || parsed.hasExplicitTime)) {
    conv.context.baseDepartAtIso = parsed.baseDepartAtIso;
  }
}

function looksLikeCancel(text) {
  const t = normalizeForMatch(text);
  return /\b(cancelar|cancela|anular|reiniciar|reset|olvida|borra)\b/.test(t);
}

function looksLikeAnswerOnly(text) {
  // Short answers likely meant to fill a slot
  const t = normalizeForMatch(text);
  if (!t) return false;
  if (t.length > 80) return false;
  if (/\b(quiero|voy|ir|desde|hasta|origen|destino|manana|mañana|hoy|today|tomorrow|a\s+las)\b/.test(t)) {
    return false;
  }
  return true;
}

function isProbablyTimeOrDate(text) {
  const t = normalizeForMatch(text);
  return (
    /\b(\d{1,2}:\d{2}|\d{1,2}\s*h|\d{1,2}\s*(?:horas|hora|hrs|hr)|am|pm)\b/.test(t) ||
    /\b(hoy|manana|mañana|today|tomorrow|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2})\b/.test(t) ||
    /\b(lunes|martes|miercoles|miércoles|jueves|viernes|sabado|sábado|domingo)\b/.test(t)
  );
}

function nextQuestionFromContext(ctx) {
  if (!ctx?.fromText) return 'origin';
  if (!ctx?.toText) return 'destination';
  if (!ctx?.baseDepartAtIso) return 'datetime';
  return null;
}

function questionPrompt(pending) {
  if (pending === 'origin') {
    return (
      '¿Desde dónde sales? (puede ser un lugar o coordenadas lat,lon)\n' +
      'Ej: "Portoviejo" o "-1.054,-80.454"'
    );
  }
  if (pending === 'destination') {
    return (
      '¿A dónde vas?\n' +
      'Ej: "Manta Tarqui" o "-0.9527693,-80.7454409"'
    );
  }
  if (pending === 'datetime') {
    return (
      '¿Para qué día y hora?\n' +
      'Ej: "mañana 14:00", "sábado 13 horas", "2026-01-20 18:30".\n' +
      'Si no indicas nada, uso la hora actual.'
    );
  }
  return '¿Qué necesitas calcular?';
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, provider: getProvider() });
});

app.get('/api/llm-health', (req, res) => {
  const missing = [];

  const hasAzureKey = !!process.env.AZURE_OPENAI_API_KEY;
  const hasAzureEndpoint = !!process.env.AZURE_OPENAI_ENDPOINT;
  const hasAzureDeployment = !!process.env.AZURE_OPENAI_DEPLOYMENT;

  const hasOpenAIKey = !!process.env.OPENAI_API_KEY;

  if (!hasAzureKey && !hasOpenAIKey) {
    missing.push('AZURE_OPENAI_API_KEY or OPENAI_API_KEY');
  }

  if (hasAzureKey) {
    if (!hasAzureEndpoint) missing.push('AZURE_OPENAI_ENDPOINT');
    if (!hasAzureDeployment) missing.push('AZURE_OPENAI_DEPLOYMENT');
  }

  const llmProvider = getLLMProvider();

  res.json({
    ok: true,
    llmProvider,
    configured: !!llmProvider,
    missing,
    // Non-secret hints
    azureEndpointHost: hasAzureEndpoint
      ? (() => {
          try {
            return new URL(process.env.AZURE_OPENAI_ENDPOINT).host;
          } catch {
            return 'invalid-url';
          }
        })()
      : null,
    azureDeployment: hasAzureDeployment ? String(process.env.AZURE_OPENAI_DEPLOYMENT) : null,
    openaiModel: process.env.OPENAI_MODEL || null,
    azureApiVersion: process.env.AZURE_OPENAI_API_VERSION || null,
  });
});

app.get('/api/geocode', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ error: 'Falta query param q' });
    }
    const loc = await geocodeAddress(q);
    return res.json(loc);
  } catch (err) {
    const message = err?.message || 'Error';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/predict-trip', async (req, res) => {
  try {
    const fromQ = String(req.query.from || '').trim();
    const toQ = String(req.query.to || '').trim();
    const departAt = String(req.query.departAt || '').trim();

    if (!fromQ || !toQ) {
      return res.status(400).json({ error: 'Falta query params: from, to' });
    }

    const from = await geocodeAddress(fromQ);
    const to = await geocodeAddress(toQ);

    // Si el usuario pasa un departAt ISO, lo usamos como base; si no, usamos ahora.
    const baseDate = departAt ? new Date(departAt) : new Date();
    if (Number.isNaN(baseDate.getTime())) {
      return res.status(400).json({ error: 'departAt inválido (usa ISO o vacío)' });
    }

    const offsetsMin = [0, 15, 30, 60];
    const departTimes = offsetsMin.map((m) => {
      const d = new Date(baseDate.getTime() + m * 60_000);
      return { offsetMin: m, iso: toIsoNoMillis(d) };
    });

    const routes = await Promise.all(
      departTimes.map(async (t) => {
        const r = await routeDirections(from, to, t.iso);
        return { offsetMin: t.offsetMin, ...r };
      })
    );

    return res.json({
      provider: getProvider(),
      from,
      to,
      baseDepartAt: toIsoNoMillis(baseDate),
      routes,
    });
  } catch (err) {
    const message = err?.message || 'Error';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const conversationIdIn = req.body?.conversationId ? String(req.body.conversationId).trim() : null;
    if (!message) {
      return res.status(400).json({ error: 'Falta body.message' });
    }

    const conv = getConversation(conversationIdIn);
    updateConversation(conv, 'user', message);

    if (looksLikeCancel(message)) {
      conv.context.fromText = null;
      conv.context.toText = null;
      conv.context.baseDepartAtIso = null;
      conv.state.pending = null;
      const replyText =
        'Listo, reinicié la conversación.\n' +
        'Dime: ¿desde dónde sales y a dónde quieres ir?';
      updateConversation(conv, 'assistant', replyText);
      return res.json({ conversationId: conv.id, replyText, parsed: { raw: message } });
    }

    const msgNorm = normalizeForMatch(message);
    const looksLikeGreeting = /^(hola+|buen(as|os)\s+(dias|tardes|noches)|hey+|hello+|hi+)\b/.test(
      msgNorm
    );
    const looksLikeGenericQuestion =
      /\b(que\s+recomiendas|ayuda|help|como\s+funciona|que\s+hago)\b/.test(msgNorm) &&
      !/\b(ir|voy|quiero|desde|origen|destino|hacia|para)\b/.test(msgNorm);

    // 1) Prefer LLM extraction (free text). 2) Fallback to regex/heuristics.
    let parsed = null;

    // Provide minimal context to the LLM (if configured)
    const ctxHint = conv?.context?.fromText || conv?.context?.toText || conv?.context?.baseDepartAtIso
      ? `\nPrevious context: origin=${conv.context.fromText || ''}; destination=${
          conv.context.toText || ''
        }; departAt=${conv.context.baseDepartAtIso || ''}`
      : '';

    const llm = await extractTripWithLLM(message + ctxHint);
    if (llm && typeof llm === 'object') {
      const origin = typeof llm.origin === 'string' ? llm.origin.trim() : null;
      const destination = typeof llm.destination === 'string' ? llm.destination.trim() : null;
      const departAt = typeof llm.departAt === 'string' ? llm.departAt.trim() : null;

      let baseDate = null;
      if (departAt) {
        const d = new Date(departAt);
        if (!Number.isNaN(d.getTime())) baseDate = d;
      }

      parsed = {
        raw: message,
        fromText: origin || null,
        toText: destination || null,
        baseDate: baseDate || new Date(),
        baseDepartAtIso: baseDate ? toIsoNoMillis(baseDate) : null,
        notes: [
          `Interpretación por IA (${getLLMProvider()}).`,
          llm.notes ? String(llm.notes) : '',
        ].filter(Boolean),
        hasExplicitDay: !!baseDate,
        hasExplicitTime: !!baseDate,
      };

      // If IA didn't infer time, keep fallback behavior for time.
      if (!baseDate) {
        const fallback = parseChatMessage(message);
        parsed.baseDate = fallback.baseDate;
        parsed.baseDepartAtIso = fallback.baseDepartAtIso;
        parsed.hasExplicitDay = fallback.hasExplicitDay;
        parsed.hasExplicitTime = fallback.hasExplicitTime;
        parsed.notes.push('No se detectó fecha/hora en IA; se usó el parser local para la hora.');
      }
    }

    if (!parsed) parsed = parseChatMessage(message);

    // Conversational slot-filling: if we previously asked a question, treat the next message as the answer.
    if (conv.state.pending) {
      const pending = conv.state.pending;
      if (pending === 'origin' && !parsed.fromText && looksLikeAnswerOnly(message)) {
        parsed.fromText = message.trim();
      }
      if (pending === 'destination' && !parsed.toText && looksLikeAnswerOnly(message)) {
        parsed.toText = message.trim();
      }
      if (pending === 'datetime' && !isProbablyTimeOrDate(message)) {
        // If user didn't provide any time/date, keep defaults.
        parsed.notes = (parsed.notes || []).concat([
          'No entendí la fecha/hora. Puedes responder con: "mañana 14:00" o "sábado 13 horas".',
        ]);
      }
      // Once we got any signal, clear pending (we may set next pending later)
      conv.state.pending = null;
    }

    // Apply conversation context fallback (multi-turn)
    parsed = applyContextFallback(parsed, conv);

    // Persist any partial info immediately (so next turn can reuse it)
    rememberContext(conv, parsed);

    if (looksLikeGreeting || looksLikeGenericQuestion) {
      updateConversation(conv, 'assistant', 'help');
      // Ask the next missing piece instead of a static example
      const pending = nextQuestionFromContext(conv.context) || 'origin';
      conv.state.pending = pending;
      const replyText =
        'Puedo ayudarte a estimar el viaje con tráfico.\n' +
        questionPrompt(pending);
      updateConversation(conv, 'assistant', replyText);
      return res.json({
        conversationId: conv.id,
        replyText,
        parsed,
      });
    }

    if (!parsed.fromText) {
      updateConversation(conv, 'assistant', 'need-origin');
      conv.state.pending = 'origin';
      const replyText = questionPrompt('origin');
      updateConversation(conv, 'assistant', replyText);
      return res.json({
        conversationId: conv.id,
        replyText,
        parsed,
      });
    }
    if (!parsed.toText) {
      updateConversation(conv, 'assistant', 'need-destination');
      conv.state.pending = 'destination';
      const replyText = questionPrompt('destination');
      updateConversation(conv, 'assistant', replyText);
      return res.json({
        conversationId: conv.id,
        replyText,
        parsed,
      });
    }

    // If user didn't give a day/time explicitly and we have no stored departAt, ask once.
    if (!conv.context.baseDepartAtIso && !parsed.hasExplicitDay && !parsed.hasExplicitTime) {
      rememberContext(conv, parsed);
      conv.state.pending = 'datetime';
      const replyText = questionPrompt('datetime');
      updateConversation(conv, 'assistant', replyText);
      return res.json({
        conversationId: conv.id,
        replyText,
        parsed,
      });
    }

    // already remembered above

    const from = await geocodeAddress(parsed.fromText);
    const to = await geocodeAddress(parsed.toText);

    const offsetsMin = [0, 15, 30, 60];
    const departTimes = offsetsMin.map((m) => {
      const d = new Date(parsed.baseDate.getTime() + m * 60_000);
      return { offsetMin: m, iso: toIsoNoMillis(d) };
    });

    const routes = await Promise.all(
      departTimes.map(async (t) => {
        const r = await routeDirections(from, to, t.iso);
        return { offsetMin: t.offsetMin, ...r };
      })
    );

    const base = routes.find((r) => r.offsetMin === 0) || routes[0];
    const delayMin =
      typeof (base.derivedTrafficDelayInSeconds ?? base.trafficDelayInSeconds) === 'number'
        ? Math.round((base.derivedTrafficDelayInSeconds ?? base.trafficDelayInSeconds) / 60)
        : null;
    const travelMin =
      typeof base.travelTimeInSeconds === 'number' ? Math.round(base.travelTimeInSeconds / 60) : null;

    const noteLine = parsed.notes.length ? `\nNotas: ${parsed.notes.join(' ')}` : '';
    const replyText =
      `Listo. Para ${parsed.baseDepartAtIso}: tiempo estimado ${
        travelMin != null ? `${travelMin} min` : '—'
      }${delayMin != null ? ` (delay tráfico ~${delayMin} min)` : ''}.` + noteLine;

    updateConversation(conv, 'assistant', replyText);

    return res.json({
      conversationId: conv.id,
      provider: getProvider(),
      replyText,
      parsed,
      from,
      to,
      baseDepartAt: parsed.baseDepartAtIso || toIsoNoMillis(parsed.baseDate),
      routes,
    });
  } catch (err) {
    const message = err?.message || 'Error';
    return res.status(500).json({ error: message });
  }
});

app.use('/', express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  // No imprimimos keys
  console.log(`Server running on http://localhost:${PORT}`);
});
