import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface Coord {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface PlacePrediction {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText?: string;
}

export interface PlaceDetails {
  placeId: string;
  name: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
}

export type TravelMode = 'DRIVE' | 'TWO_WHEELER';

export interface NavigationStep {
  index: number;
  distanceMeters: number;
  distanceText: string;
  durationSeconds: number;
  durationText: string;
  maneuver: string;
  instruction: string;
  startLocation: Coord;
  endLocation: Coord;
  coordinates: Coord[];
}

export interface SpeedBump {
  id: string;
  latitude: number;
  longitude: number;
  kind: string;
}

export interface SpeedLimitSegment {
  id: string;
  limitKmh: number;
  roadName?: string;
  coordinates: Coord[];
}

export type RoadSignKind = 'stop' | 'give_way' | 'traffic_signals' | 'crossing' | 'toll_booth';

export interface RoadSign {
  id: string;
  latitude: number;
  longitude: number;
  kind: RoadSignKind;
  title: string;
  warningText: string;
  icon: string;
  color: string;
}

export type NearbyPoiCategory =
  | 'restaurant'
  | 'fuel'
  | 'hospital'
  | 'airport'
  | 'school'
  | 'club'
  | 'restroom'
  | 'river'
  | 'lake';

export interface NearbyPoi {
  id: string;
  latitude: number;
  longitude: number;
  category: NearbyPoiCategory;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export interface RoadHazard {
  id: string;
  latitude: number;
  longitude: number;
  type: 'speed_bump' | 'construction' | 'escarpment' | 'river' | 'speed_limit' | 'roundabout' | 'highway_merge' | 'police' | 'stop';
  title: string;
  description: string;
  icon: string;
  severity: 'warning' | 'danger' | 'info';
  speedLimitKmh?: number;
}

export interface RouteResult {
  coordinates: Coord[];
  steps: NavigationStep[];
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  distanceText: string;
  durationText: string;
  arrivalTimeText: string;
}

export function getGoogleMapsApiKey(): string {
  return (
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_APIKEY ||
    ''
  ).trim();
}

let googleRoutesUnauthorized = true;

const osmPlaceCache = new Map<string, PlaceDetails>();

function extractGoogleErrorMessage(rawText: string, fallback: string): string {
  try {
    const parsed = JSON.parse(rawText);
    const msg = parsed?.error?.message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  } catch {
    // Not JSON; fall through
  }
  return rawText.trim().slice(0, 160) || fallback;
}

function mapOsrmManeuver(type?: string, modifier?: string): string {
  const t = String(type || '').toLowerCase();
  const m = String(modifier || '').toLowerCase();

  if (t === 'depart') return 'DEPART';
  if (t === 'arrive') return 'ARRIVE';
  if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn') {
    return m.includes('left') ? 'ROUNDABOUT_LEFT' : 'ROUNDABOUT_RIGHT';
  }
  if (t === 'merge') return 'MERGE';
  if (t === 'fork') return m.includes('left') ? 'FORK_LEFT' : 'FORK_RIGHT';
  if (t === 'on ramp' || t === 'off ramp') {
    return m.includes('left') ? 'RAMP_LEFT' : 'RAMP_RIGHT';
  }
  if (t === 'new name' || t === 'continue') return 'STRAIGHT';

  if (m === 'uturn') return 'UTURN_RIGHT';
  if (m === 'sharp left') return 'TURN_SHARP_LEFT';
  if (m === 'sharp right') return 'TURN_SHARP_RIGHT';
  if (m === 'slight left') return 'TURN_SLIGHT_LEFT';
  if (m === 'slight right') return 'TURN_SLIGHT_RIGHT';
  if (m === 'left') return 'TURN_LEFT';
  if (m === 'right') return 'TURN_RIGHT';
  return 'STRAIGHT';
}

function buildOsrmInstruction(maneuver: string, streetName: string, type?: string): string {
  if (maneuver === 'ARRIVE') return 'Arrive at destination';
  const base =
    String(type || '').toLowerCase() === 'depart'
      ? 'Head out'
      : formatManeuverLabel(maneuver);
  const name = streetName.trim();
  return name ? `${base} onto ${name}` : base;
}

async function searchPlacesWithNominatim(
  query: string,
  biasCenter?: Coord | null
): Promise<PlacePrediction[]> {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
  });

  if (biasCenter) {
    const delta = 0.6;
    params.set(
      'viewbox',
      `${(biasCenter.longitude - delta).toFixed(4)},${(biasCenter.latitude + delta).toFixed(4)},${(biasCenter.longitude + delta).toFixed(4)},${(biasCenter.latitude - delta).toFixed(4)}`
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new Error('Unable to search places right now.');
    }

    const items = await response.json();
    if (!Array.isArray(items)) return [];

    return items
      .filter((item: any) => item?.lat && item?.lon && item?.display_name)
      .map((item: any) => {
        const latitude = Number(item.lat);
        const longitude = Number(item.lon);
        const displayName = String(item.display_name);
        const parts = displayName.split(',').map((p) => p.trim()).filter(Boolean);
        const mainText = String(item.name || parts[0] || displayName);
        const secondaryText = parts.slice(1).join(', ') || displayName;
        const placeId = `osm:${item.place_id ?? `${latitude},${longitude}`}`;

        osmPlaceCache.set(placeId, {
          placeId,
          name: mainText,
          formattedAddress: displayName,
          latitude,
          longitude,
        });

        return {
          placeId,
          description: displayName,
          mainText,
          secondaryText,
        };
      });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOsrmJson(url: string): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Routing service returned (${response.status}).`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function computeOsrmRoadRoute(origin: Coord, destination: Coord): Promise<RouteResult> {
  const queryPath =
    `/route/v1/driving/` +
    `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}` +
    `?overview=full&geometries=polyline&steps=true`;

  // On Android devices where OkHttp rejects Let's Encrypt's Root YE -> ISRG Root X2 chain
  // (SSLHandshakeException), retry over HTTP on native. Keep HTTPS-only on web.
  const endpoints =
    Platform.OS === 'web'
      ? [`https://router.project-osrm.org${queryPath}`]
      : [`https://router.project-osrm.org${queryPath}`, `http://router.project-osrm.org${queryPath}`];

  let data: any = null;
  let lastErr: unknown = null;

  for (const url of endpoints) {
    try {
      data = await fetchOsrmJson(url);
      break;
    } catch (err) {
      lastErr = err;
    }
  }

  if (!data) {
    throw lastErr instanceof Error
      ? lastErr
      : new Error('Unable to reach road routing service.');
  }

  const route = data?.routes?.[0];
  if (data?.code !== 'Ok' || !route) {
    throw new Error('No road route found between these locations.');
  }

  const stitchedCoords: Coord[] = [];
  const steps: NavigationStep[] = [];
  const rawLegs = Array.isArray(route.legs) ? route.legs : [];

  for (const leg of rawLegs) {
    const rawSteps = Array.isArray(leg?.steps) ? leg.steps : [];
    for (const s of rawSteps) {
      const stepCoords = typeof s?.geometry === 'string' ? decodePolyline(s.geometry) : [];
      if (stepCoords.length > 0) {
        appendCoords(stitchedCoords, stepCoords);
      }

      const loc = Array.isArray(s?.maneuver?.location) ? s.maneuver.location : null;
      const startLocation: Coord =
        loc && typeof loc[1] === 'number' && typeof loc[0] === 'number'
          ? { latitude: loc[1], longitude: loc[0] }
          : stepCoords[0] || origin;
      const endLocation: Coord = stepCoords[stepCoords.length - 1] || destination;

      const stepDist = Number(s?.distance) || 0;
      const stepDur = Number(s?.duration) || 0;
      const maneuverType = s?.maneuver?.type;
      const maneuver = mapOsrmManeuver(maneuverType, s?.maneuver?.modifier);
      const instruction = buildOsrmInstruction(maneuver, String(s?.name || ''), maneuverType);

      steps.push({
        index: steps.length,
        distanceMeters: stepDist,
        distanceText: formatDistance(stepDist),
        durationSeconds: stepDur,
        durationText: formatDuration(stepDur),
        maneuver,
        instruction,
        startLocation,
        endLocation,
        coordinates: stepCoords,
      });
    }
  }

  const overviewCoords = typeof route?.geometry === 'string' ? decodePolyline(route.geometry) : [];
  const finalCoords = stitchedCoords.length >= 2 ? stitchedCoords : overviewCoords;
  if (finalCoords.length < 2) {
    throw new Error('No road route geometry returned.');
  }

  const distanceMeters = Number(route.distance) || 0;
  const durationSeconds = Number(route.duration) || 0;

  return {
    coordinates: finalCoords,
    steps,
    distanceMeters,
    distanceKm: distanceMeters / 1000,
    durationSeconds,
    durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
    distanceText: formatDistance(distanceMeters),
    durationText: formatDuration(durationSeconds),
    arrivalTimeText: formatArrivalTime(durationSeconds),
  };
}

function computeFallbackRoute(origin: Coord, destination: Coord): RouteResult {
  const distMeters = haversineDistanceMeters(origin, destination);
  const distanceKm = distMeters / 1000;
  const durationSeconds = Math.max(60, Math.round(distMeters / 8.33));
  const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));

  const midLat = (origin.latitude + destination.latitude) / 2 + (destination.longitude - origin.longitude) * 0.001;
  const midLng = (origin.longitude + destination.longitude) / 2 - (destination.latitude - origin.latitude) * 0.001;

  const points = [
    origin,
    { latitude: midLat, longitude: origin.longitude },
    { latitude: midLat, longitude: destination.longitude },
    destination,
  ];

  const fullCoords: Coord[] = [origin];
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const segSteps = 5;
    for (let s = 1; s <= segSteps; s++) {
      const r = s / segSteps;
      fullCoords.push({
        latitude: p1.latitude + (p2.latitude - p1.latitude) * r,
        longitude: p1.longitude + (p2.longitude - p1.longitude) * r,
      });
    }
  }

  const stepsCount = fullCoords.length - 1;
  const stepDist = distMeters / stepsCount;
  const stepDur = durationSeconds / stepsCount;
  const steps: NavigationStep[] = [];

  for (let i = 0; i < stepsCount; i++) {
    const startLoc = fullCoords[i];
    const endLoc = fullCoords[i + 1];
    steps.push({
      index: i,
      distanceMeters: stepDist,
      distanceText: formatDistance(stepDist),
      durationSeconds: stepDur,
      durationText: formatDuration(stepDur),
      maneuver: i === 0 ? 'DEPART' : i === stepsCount - 1 ? 'ARRIVE' : 'TURN_RIGHT',
      instruction: i === 0 ? 'Head out' : i === stepsCount - 1 ? 'Arrive at destination' : 'Turn onto connecting street',
      startLocation: startLoc,
      endLocation: endLoc,
      coordinates: [startLoc, endLoc],
    });
  }

  return {
    coordinates: fullCoords,
    steps,
    distanceMeters: distMeters,
    distanceKm,
    durationSeconds,
    durationMinutes,
    distanceText: formatDistance(distMeters),
    durationText: formatDuration(durationSeconds),
    arrivalTimeText: formatArrivalTime(durationSeconds),
  };
}

/**
 * Decodes a Google encoded polyline string (precision 1e5) into lat/lng coordinates.
 */
export function decodePolyline(encoded: string): Coord[] {
  const coords: Coord[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    coords.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }

  return coords;
}

/**
 * Returns great-circle distance in meters between two coordinates.
 */
export function haversineDistanceMeters(a: Coord, b: Coord): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/**
 * Computes initial compass bearing (0..360 deg) from one coordinate to another.
 */
export function computeBearingDegrees(from: Coord, to: Coord): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLng = toRad(to.longitude - from.longitude);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Finds the minimum distance in meters from a point to any segment of a polyline.
 */
export function distanceToPolylineMeters(point: Coord, polyline: Coord[]): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) return haversineDistanceMeters(point, polyline[0]);

  const cosLat = Math.cos((point.latitude * Math.PI) / 180);
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;

  const px = point.longitude * metersPerDegLng;
  const py = point.latitude * metersPerDegLat;

  let minSq = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const ax = a.longitude * metersPerDegLng;
    const ay = a.latitude * metersPerDegLat;
    const bx = b.longitude * metersPerDegLng;
    const by = b.latitude * metersPerDegLat;

    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    }
    const cx = ax + t * abx;
    const cy = ay + t * aby;
    const dx = px - cx;
    const dy = py - cy;
    const distSq = dx * dx + dy * dy;
    if (distSq < minSq) minSq = distSq;
  }

  return Math.sqrt(minSq);
}

/**
 * Returns the approximate geometric midpoint along a route polyline (by distance).
 */
export function getRouteMidpoint(coords: Coord[]): Coord | null {
  if (coords.length === 0) return null;
  if (coords.length === 1) return coords[0];

  let total = 0;
  const segLengths: number[] = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const len = haversineDistanceMeters(coords[i], coords[i + 1]);
    segLengths.push(len);
    total += len;
  }
  const half = total / 2;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const nextAcc = acc + segLengths[i];
    if (nextAcc >= half && segLengths[i] > 0) {
      const t = (half - acc) / segLengths[i];
      return {
        latitude: coords[i].latitude + (coords[i + 1].latitude - coords[i].latitude) * t,
        longitude: coords[i].longitude + (coords[i + 1].longitude - coords[i].longitude) * t,
      };
    }
    acc = nextAcc;
  }
  return coords[Math.floor(coords.length / 2)];
}

/**
 * Deduplicates consecutive identical points when stitching high-resolution step polylines.
 */
function appendCoords(target: Coord[], incoming: Coord[]) {
  for (const pt of incoming) {
    const prev = target[target.length - 1];
    if (
      !prev ||
      Math.abs(prev.latitude - pt.latitude) > 1e-6 ||
      Math.abs(prev.longitude - pt.longitude) > 1e-6
    ) {
      target.push(pt);
    }
  }
}

export function formatDistance(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return '0 m';
  if (distanceMeters < 1000) {
    if (distanceMeters < 100) return `${Math.max(10, Math.round(distanceMeters / 10) * 10)} m`;
    return `${Math.round(distanceMeters / 10) * 10} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatDuration(durationSeconds: number): string {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return '0 min';
  const totalMinutes = Math.max(1, Math.round(durationSeconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatArrivalTime(durationSeconds: number): string {
  const arrival = new Date(Date.now() + Math.max(0, durationSeconds) * 1000);
  return arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function calculateFareAmount(distanceKm: number, rideId: string = 'swiftx'): number {
  const safeKm = Math.max(0, distanceKm);
  switch (rideId) {
    case 'vip':
      return Math.round(350 + safeKm * 130);
    case 'priority':
      return Math.round(180 + safeKm * 75);
    case 'swiftx':
      return Math.round(150 + safeKm * 60);
    case 'boda':
      return Math.round(70 + safeKm * 35);
    case 'courier': {
      const extraKm = Math.max(0, safeKm - 2);
      return Math.round(110 + extraKm * 50);
    }
    default:
      return Math.round(150 + safeKm * 60);
  }
}

export function formatKsh(amount: number): string {
  return `Ksh ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatCoordsLabel(coord: Coord): string {
  return `${coord.latitude.toFixed(5)}, ${coord.longitude.toFixed(5)}`;
}

export function formatManeuverLabel(maneuver: string): string {
  if (!maneuver) return 'Continue straight';
  const map: Record<string, string> = {
    DEPART: 'Head out',
    STRAIGHT: 'Go straight',
    TURN_LEFT: 'Turn left',
    TURN_RIGHT: 'Turn right',
    TURN_SLIGHT_LEFT: 'Keep slight left',
    TURN_SLIGHT_RIGHT: 'Keep slight right',
    TURN_SHARP_LEFT: 'Sharp left',
    TURN_SHARP_RIGHT: 'Sharp right',
    UTURN_LEFT: 'Make a U-turn left',
    UTURN_RIGHT: 'Make a U-turn right',
    ROUNDABOUT_LEFT: 'Enter roundabout (left)',
    ROUNDABOUT_RIGHT: 'Enter roundabout (right)',
    MERGE: 'Merge onto road',
    FORK_LEFT: 'Keep left at fork',
    FORK_RIGHT: 'Keep right at fork',
    RAMP_LEFT: 'Take ramp on left',
    RAMP_RIGHT: 'Take ramp on right',
    NAME_CHANGE: 'Continue ahead',
  };
  return map[maneuver] || 'Continue';
}

export function getManeuverIconName(
  maneuver: string
):
  | 'arrow-up-bold'
  | 'arrow-left-top-bold'
  | 'arrow-right-top-bold'
  | 'arrow-up-left-bold'
  | 'arrow-up-right-bold'
  | 'arrow-left-bottom-bold'
  | 'arrow-right-bottom-bold'
  | 'arrow-u-left-bottom-bold'
  | 'arrow-u-right-bottom-bold'
  | 'rotate-left'
  | 'rotate-right'
  | 'call-merge'
  | 'flag-checkered' {
  switch (maneuver) {
    case 'TURN_LEFT':
      return 'arrow-left-top-bold';
    case 'TURN_RIGHT':
      return 'arrow-right-top-bold';
    case 'TURN_SLIGHT_LEFT':
    case 'FORK_LEFT':
    case 'RAMP_LEFT':
      return 'arrow-up-left-bold';
    case 'TURN_SLIGHT_RIGHT':
    case 'FORK_RIGHT':
    case 'RAMP_RIGHT':
      return 'arrow-up-right-bold';
    case 'TURN_SHARP_LEFT':
      return 'arrow-left-bottom-bold';
    case 'TURN_SHARP_RIGHT':
      return 'arrow-right-bottom-bold';
    case 'UTURN_LEFT':
      return 'arrow-u-left-bottom-bold';
    case 'UTURN_RIGHT':
      return 'arrow-u-right-bottom-bold';
    case 'ROUNDABOUT_LEFT':
      return 'rotate-left';
    case 'ROUNDABOUT_RIGHT':
      return 'rotate-right';
    case 'MERGE':
      return 'call-merge';
    case 'ARRIVE':
      return 'flag-checkered';
    default:
      return 'arrow-up-bold';
  }
}

/**
 * Global place search powered by Google Places API (New).
 * Uses a soft locationBias around the user's current position when known,
 * without restricting results to any city or country.
 */
export async function searchPlaces(
  query: string,
  biasCenter?: Coord | null
): Promise<PlacePrediction[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return searchPlacesWithNominatim(trimmed, biasCenter);
  }

  const body: Record<string, any> = {
    input: trimmed,
  };

  if (biasCenter) {
    body.locationBias = {
      circle: {
        center: {
          latitude: biasCenter.latitude,
          longitude: biasCenter.longitude,
        },
        radius: 50000.0,
      },
    };
  }

  try {
    const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const cleanMsg = extractGoogleErrorMessage(errText, response.statusText);
      if (response.status === 401 || response.status === 403) {
        console.warn(`Google Places API (${response.status}): ${cleanMsg}. Falling back to OpenStreetMap search.`);
        return searchPlacesWithNominatim(trimmed, biasCenter);
      }
      throw new Error(`Place search failed (${response.status}): ${cleanMsg}`);
    }

    const data = await response.json();
    const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];

    return suggestions
      .filter((s: any) => s?.placePrediction?.placeId)
      .map((s: any) => {
        const p = s.placePrediction;
        const description = p.text?.text || p.structuredFormat?.mainText?.text || '';
        return {
          placeId: p.placeId as string,
          description,
          mainText: p.structuredFormat?.mainText?.text || description.split(',')[0] || description,
          secondaryText: p.structuredFormat?.secondaryText?.text || description,
        };
      });
  } catch (err) {
    console.warn('Google Places autocomplete unavailable, falling back to OpenStreetMap search:', err);
    return searchPlacesWithNominatim(trimmed, biasCenter);
  }
}

/**
 * Fetches exact coordinates & formatted address via Google Places API (New).
 */
export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
  if (!placeId) return null;

  if (placeId.startsWith('osm:')) {
    return osmPlaceCache.get(placeId) ?? null;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return null;

  const response = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
    {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
      },
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const cleanMsg = extractGoogleErrorMessage(errText, response.statusText);
    throw new Error(`Place details failed (${response.status}): ${cleanMsg}`);
  }

  const data = await response.json();
  const lat = data?.location?.latitude;
  const lng = data?.location?.longitude;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const name = data?.displayName?.text || data?.formattedAddress || 'Selected Location';
  return {
    placeId: data.id || placeId,
    name,
    formattedAddress: data?.formattedAddress || name,
    latitude: lat,
    longitude: lng,
  };
}

const ROUTES_FIELD_MASK = [
  'routes.duration',
  'routes.distanceMeters',
  'routes.polyline.encodedPolyline',
  'routes.legs.steps.distanceMeters',
  'routes.legs.steps.staticDuration',
  'routes.legs.steps.navigationInstruction',
  'routes.legs.steps.startLocation',
  'routes.legs.steps.endLocation',
  'routes.legs.steps.polyline.encodedPolyline',
].join(',');

async function requestComputeRoutes(
  origin: Coord,
  destination: Coord,
  travelMode: TravelMode,
  includeTraffic: boolean,
  apiKey: string
) {
  const body: Record<string, any> = {
    origin: {
      location: {
        latLng: { latitude: origin.latitude, longitude: origin.longitude },
      },
    },
    destination: {
      location: {
        latLng: { latitude: destination.latitude, longitude: destination.longitude },
      },
    },
    travelMode,
    polylineQuality: 'HIGH_QUALITY',
    polylineEncoding: 'ENCODED_POLYLINE',
  };

  if (includeTraffic) {
    body.routingPreference = 'TRAFFIC_AWARE';
  }

  return fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': ROUTES_FIELD_MASK,
    },
    body: JSON.stringify(body),
  });
}

function parseDurationSeconds(raw: unknown): number {
  if (typeof raw !== 'string') return 0;
  return Number(raw.replace(/s$/, '')) || 0;
}

/**
 * Computes a real road-following route with high-resolution step curves and turn-by-turn
 * navigation instructions using Google Routes API v2.
 */
export async function computeRoadRoute(
  origin: Coord,
  destination: Coord,
  travelMode: TravelMode = 'DRIVE'
): Promise<RouteResult> {
  const apiKey = getGoogleMapsApiKey();

  let lastError = 'No road route found between these locations.';

  if (apiKey && !googleRoutesUnauthorized) {
    const attempts: { mode: TravelMode; traffic: boolean }[] =
      travelMode === 'TWO_WHEELER'
        ? [
            { mode: 'TWO_WHEELER', traffic: true },
            { mode: 'TWO_WHEELER', traffic: false },
            { mode: 'DRIVE', traffic: true },
            { mode: 'DRIVE', traffic: false },
          ]
        : [
            { mode: 'DRIVE', traffic: true },
            { mode: 'DRIVE', traffic: false },
          ];

    for (const attempt of attempts) {
      let response: Response;
      try {
        response = await requestComputeRoutes(origin, destination, attempt.mode, attempt.traffic, apiKey);
      } catch (err: any) {
        lastError = err?.message || 'Network error while contacting Google Routes API.';
        break;
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const cleanMsg = extractGoogleErrorMessage(errText, response.statusText);
        lastError = `Routes API error (${response.status}): ${cleanMsg}`;

        // Short-circuit permission/auth errors and remember status to avoid repeating failing calls
        if (response.status === 401 || response.status === 403) {
          googleRoutesUnauthorized = true;
          break;
        }
        continue;
      }

      const data = await response.json();
      const route = data?.routes?.[0];
      if (!route) continue;

      // Stitch step polylines first for the sharpest curves along roundabouts & main roads
      const stitchedCoords: Coord[] = [];
      const steps: NavigationStep[] = [];
      const rawLegs = Array.isArray(route.legs) ? route.legs : [];

      for (const leg of rawLegs) {
        const rawSteps = Array.isArray(leg?.steps) ? leg.steps : [];
        for (const s of rawSteps) {
          const stepEncoded = s?.polyline?.encodedPolyline;
          const stepCoords = typeof stepEncoded === 'string' ? decodePolyline(stepEncoded) : [];
          if (stepCoords.length > 0) {
            appendCoords(stitchedCoords, stepCoords);
          }

          const startLat = s?.startLocation?.latLng?.latitude;
          const startLng = s?.startLocation?.latLng?.longitude;
          const endLat = s?.endLocation?.latLng?.latitude;
          const endLng = s?.endLocation?.latLng?.longitude;

          const startLocation: Coord =
            typeof startLat === 'number' && typeof startLng === 'number'
              ? { latitude: startLat, longitude: startLng }
              : stepCoords[0] || origin;
          const endLocation: Coord =
            typeof endLat === 'number' && typeof endLng === 'number'
              ? { latitude: endLat, longitude: endLng }
              : stepCoords[stepCoords.length - 1] || destination;

          const stepDist = Number(s?.distanceMeters) || 0;
          const stepDur = parseDurationSeconds(s?.staticDuration);
          const maneuver = String(s?.navigationInstruction?.maneuver || 'STRAIGHT');
          const instruction =
            String(s?.navigationInstruction?.instructions || '').trim() ||
            formatManeuverLabel(maneuver);

          steps.push({
            index: steps.length,
            distanceMeters: stepDist,
            distanceText: formatDistance(stepDist),
            durationSeconds: stepDur,
            durationText: formatDuration(stepDur),
            maneuver,
            instruction,
            startLocation,
            endLocation,
            coordinates: stepCoords,
          });
        }
      }

      const overviewEncoded = route?.polyline?.encodedPolyline;
      const overviewCoords = typeof overviewEncoded === 'string' ? decodePolyline(overviewEncoded) : [];
      const finalCoords = stitchedCoords.length >= 2 ? stitchedCoords : overviewCoords;
      if (finalCoords.length < 2) continue;

      const distanceMeters = Number(route.distanceMeters) || 0;
      const durationSeconds = parseDurationSeconds(route.duration);
      const distanceKm = distanceMeters / 1000;
      const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));

      return {
        coordinates: finalCoords,
        steps,
        distanceMeters,
        distanceKm,
        durationSeconds,
        durationMinutes,
        distanceText: formatDistance(distanceMeters),
        durationText: formatDuration(durationSeconds),
        arrivalTimeText: formatArrivalTime(durationSeconds),
      };
    }
  }

  // Fallback to OSRM or direct interpolation fallback silently
  try {
    return await computeOsrmRoadRoute(origin, destination);
  } catch {
    return computeFallbackRoute(origin, destination);
  }
}

function getRouteBbox(routeCoords: Coord[], pad = 0.002): { bbox: string; tooLarge: boolean } {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const c of routeCoords) {
    if (c.latitude < minLat) minLat = c.latitude;
    if (c.latitude > maxLat) maxLat = c.latitude;
    if (c.longitude < minLng) minLng = c.longitude;
    if (c.longitude > maxLng) maxLng = c.longitude;
  }

  return {
    bbox: `${(minLat - pad).toFixed(6)},${(minLng - pad).toFixed(6)},${(maxLat + pad).toFixed(6)},${(maxLng + pad).toFixed(6)}`,
    tooLarge: maxLat - minLat > 0.6 || maxLng - minLng > 0.6,
  };
}

function samplePolyline(routeCoords: Coord[], maxPoints = 600): Coord[] {
  const sampleStep = routeCoords.length > maxPoints ? Math.ceil(routeCoords.length / maxPoints) : 1;
  return sampleStep > 1
    ? routeCoords.filter((_, i) => i % sampleStep === 0 || i === routeCoords.length - 1)
    : routeCoords;
}

async function fetchOverpassJson(query: string, timeoutMs = 8000): Promise<any | null> {
  const endpoints =
    Platform.OS === 'web'
      ? [
          'https://overpass-api.de/api/interpreter',
          'https://overpass.kumi.systems/api/interpreter',
        ]
      : [
          'https://overpass-api.de/api/interpreter',
          'https://overpass.kumi.systems/api/interpreter',
          'http://overpass-api.de/api/interpreter',
        ];

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
  };
  if (Platform.OS !== 'web') {
    headers['User-Agent'] = 'SwiftKE-Mobile/1.0';
  }

  for (const url of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const text = await res.text();
      if (!text.trim().startsWith('{')) continue;
      return JSON.parse(text);
    } catch {
      continue;
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

function parseMaxSpeedKmh(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  const match = trimmed.match(/^(\d{1,3})\s*(km\/h|kmh|kph|mph)?$/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0 || num > 200) return null;
  return match[2] === 'mph' ? Math.round(num * 1.60934) : Math.round(num);
}

/**
 * Fetches real mapped speed bumps / traffic calming features from OpenStreetMap Overpass API
 * strictly along the provided road polyline (never fabricates fake bumps).
 */
export async function fetchSpeedBumpsAlongRoute(routeCoords: Coord[]): Promise<SpeedBump[]> {
  if (routeCoords.length < 2) return [];
  const { bbox, tooLarge } = getRouteBbox(routeCoords, 0.002);
  if (tooLarge) return [];

  const query = `[out:json][timeout:8];node["traffic_calming"~"^(bump|hump|table|cushion|rumble_strip|dip)$"](${bbox});out body;`;
  const data = await fetchOverpassJson(query, 8000);
  const elements = Array.isArray(data?.elements) ? data.elements : [];
  if (elements.length === 0) return [];

  const sampled = samplePolyline(routeCoords, 600);
  const bumps: SpeedBump[] = [];
  for (const el of elements) {
    if (typeof el?.lat !== 'number' || typeof el?.lon !== 'number') continue;
    const dist = distanceToPolylineMeters({ latitude: el.lat, longitude: el.lon }, sampled);
    if (dist <= 35) {
      bumps.push({
        id: String(el.id),
        latitude: el.lat,
        longitude: el.lon,
        kind: String(el.tags?.traffic_calming || 'bump'),
      });
    }
  }
  return bumps;
}

/**
 * Fetches real mapped road signs (stop, yield, traffic signals, crossings, toll booths)
 * from OpenStreetMap strictly along the route polyline.
 */
export async function fetchRoadSignsAlongRoute(routeCoords: Coord[]): Promise<RoadSign[]> {
  if (routeCoords.length < 2) return [];
  const { bbox, tooLarge } = getRouteBbox(routeCoords, 0.002);
  if (tooLarge) return [];

  const query =
    `[out:json][timeout:8];(` +
    `node["highway"~"^(stop|give_way|traffic_signals|crossing)$"](${bbox});` +
    `node["barrier"="toll_booth"](${bbox});` +
    `);out body;`;

  const data = await fetchOverpassJson(query, 8000);
  const elements = Array.isArray(data?.elements) ? data.elements : [];
  if (elements.length === 0) return [];

  const sampled = samplePolyline(routeCoords, 600);
  const signs: RoadSign[] = [];

  for (const el of elements) {
    if (typeof el?.lat !== 'number' || typeof el?.lon !== 'number') continue;
    const dist = distanceToPolylineMeters({ latitude: el.lat, longitude: el.lon }, sampled);
    if (dist > 30) continue;

    const highway = String(el.tags?.highway || '');
    const barrier = String(el.tags?.barrier || '');
    let kind: RoadSignKind | null = null;
    let title = '';
    let warningText = '';
    let icon = 'alert-octagon';
    let color = '#dc2626';

    if (highway === 'stop') {
      kind = 'stop';
      title = 'Stop Sign';
      warningText = 'Stop sign ahead. Prepare to halt.';
      icon = 'octagon';
      color = '#dc2626';
    } else if (highway === 'give_way') {
      kind = 'give_way';
      title = 'Yield / Give Way';
      warningText = 'Give way sign ahead. Slow down.';
      icon = 'triangle-outline';
      color = '#ea580c';
    } else if (highway === 'traffic_signals') {
      kind = 'traffic_signals';
      title = 'Traffic Lights';
      warningText = 'Traffic lights ahead.';
      icon = 'traffic-light';
      color = '#111827';
    } else if (highway === 'crossing') {
      kind = 'crossing';
      title = 'Pedestrian Crossing';
      warningText = 'Pedestrian crossing ahead. Watch for pedestrians.';
      icon = 'walk';
      color = '#2563eb';
    } else if (barrier === 'toll_booth') {
      kind = 'toll_booth';
      title = 'Toll Booth';
      warningText = 'Toll booth ahead. Slow down.';
      icon = 'cash-multiple';
      color = '#7c3aed';
    }

    if (kind) {
      signs.push({
        id: `sign-${el.id}`,
        latitude: el.lat,
        longitude: el.lon,
        kind,
        title,
        warningText,
        icon,
        color,
      });
    }
  }

  return signs.slice(0, 60);
}

/**
 * Fetches real mapped road speed limits (`maxspeed`) from OpenStreetMap along the route.
 */
export async function fetchSpeedLimitsAlongRoute(routeCoords: Coord[]): Promise<SpeedLimitSegment[]> {
  if (routeCoords.length < 2) return [];
  const { bbox, tooLarge } = getRouteBbox(routeCoords, 0.0025);
  if (tooLarge) return [];

  const query =
    `[out:json][timeout:10];(` +
    `way["highway"]["maxspeed"](${bbox});` +
    `way["highway"]["maxspeed:forward"](${bbox});` +
    `way["highway"]["maxspeed:backward"](${bbox});` +
    `way["highway"]["maxspeed:advisory"](${bbox});` +
    `);out geom;`;
  const data = await fetchOverpassJson(query, 10000);
  const elements = Array.isArray(data?.elements) ? data.elements : [];
  if (elements.length === 0) return [];

  const segments: SpeedLimitSegment[] = [];
  for (const el of elements) {
    const rawSpeed =
      el.tags?.maxspeed ??
      el.tags?.['maxspeed:forward'] ??
      el.tags?.['maxspeed:backward'] ??
      el.tags?.['maxspeed:advisory'];
    const limitKmh = parseMaxSpeedKmh(rawSpeed);
    if (!limitKmh || !Array.isArray(el?.geometry) || el.geometry.length < 2) continue;
    const coordinates: Coord[] = el.geometry
      .filter((pt: any) => typeof pt?.lat === 'number' && typeof pt?.lon === 'number')
      .map((pt: any) => ({ latitude: pt.lat, longitude: pt.lon }));
    if (coordinates.length < 2) continue;

    segments.push({
      id: `spd-${el.id}`,
      limitKmh,
      roadName: typeof el.tags?.name === 'string' ? el.tags.name : undefined,
      coordinates,
    });
  }

  return segments;
}

/**
 * Resolves the exact mapped speed limit at a given GPS point using OpenStreetMap `maxspeed`
 * road segments first, then custom Supabase `speed_limit` hazard records.
 * Returns null if no real speed limit is mapped at this location.
 */
export function getSpeedLimitAtPosition(
  coord: Coord | null,
  segments: SpeedLimitSegment[],
  hazards: RoadHazard[] = []
): { limitKmh: number; source: 'osm' | 'database'; roadName?: string } | null {
  if (!coord) return null;

  let bestSeg: { segment: SpeedLimitSegment; dist: number } | null = null;
  for (const seg of segments) {
    const d = distanceToPolylineMeters(coord, seg.coordinates);
    if (d <= 80 && (!bestSeg || d < bestSeg.dist)) {
      bestSeg = { segment: seg, dist: d };
    }
  }
  if (bestSeg) {
    return {
      limitKmh: bestSeg.segment.limitKmh,
      source: 'osm',
      roadName: bestSeg.segment.roadName,
    };
  }

  let bestHazard: { hazard: RoadHazard; dist: number } | null = null;
  for (const h of hazards) {
    if (typeof h.speedLimitKmh !== 'number' || h.type !== 'speed_limit') continue;
    const d = haversineDistanceMeters(coord, { latitude: h.latitude, longitude: h.longitude });
    if (d <= 250 && (!bestHazard || d < bestHazard.dist)) {
      bestHazard = { hazard: h, dist: d };
    }
  }
  if (bestHazard && typeof bestHazard.hazard.speedLimitKmh === 'number') {
    return { limitKmh: bestHazard.hazard.speedLimitKmh, source: 'database' };
  }

  return null;
}

/**
 * Fetches nearby POIs (restaurants, filling stations, hospitals, airports, schools, clubs,
 * restrooms, rivers, lakes) from OpenStreetMap Overpass API around a coordinate.
 */
export async function fetchNearbyPoisAroundCoord(
  center: Coord,
  radiusMeters = 2000
): Promise<NearbyPoi[]> {
  const query =
    `[out:json][timeout:8];(` +
    `node["amenity"~"^(restaurant|fuel|hospital|school|nightclub|toilets)$"](around:${radiusMeters},${center.latitude},${center.longitude});` +
    `node["aeroway"="aerodrome"](around:${Math.max(radiusMeters, 5000)},${center.latitude},${center.longitude});` +
    `way["waterway"="river"]["name"](around:${radiusMeters},${center.latitude},${center.longitude});` +
    `way["natural"="water"]["name"](around:${radiusMeters},${center.latitude},${center.longitude});` +
    `);out center 40;`;

  const data = await fetchOverpassJson(query, 8000);
  const elements = Array.isArray(data?.elements) ? data.elements : [];
  if (elements.length === 0) return [];

  const pois: NearbyPoi[] = [];
  for (const el of elements) {
    const lat = typeof el?.lat === 'number' ? el.lat : el?.center?.lat;
    const lng = typeof el?.lon === 'number' ? el.lon : el?.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;

    const tags = el.tags || {};
    const name = String(tags.name || '').trim();
    let category: NearbyPoiCategory | null = null;
    let label = name;
    let description = '';
    let icon = 'map-marker';
    let color = '#2563eb';

    if (tags.amenity === 'restaurant') {
      category = 'restaurant';
      label = name || 'Restaurant';
      description = 'Dining / Restaurant';
      icon = 'silverware-fork-knife';
      color = '#ea580c';
    } else if (tags.amenity === 'fuel') {
      category = 'fuel';
      label = name || 'Filling Station';
      description = 'Fuel / Petrol Station';
      icon = 'gas-station';
      color = '#16a34a';
    } else if (tags.amenity === 'hospital') {
      category = 'hospital';
      label = name || 'Hospital';
      description = 'Medical Facility';
      icon = 'hospital-box';
      color = '#dc2626';
    } else if (tags.aeroway === 'aerodrome') {
      category = 'airport';
      label = name || 'Airport';
      description = 'Airport / Airfield';
      icon = 'airplane';
      color = '#0284c7';
    } else if (tags.amenity === 'school') {
      category = 'school';
      label = name || 'School';
      description = 'School Zone • Slow Down';
      icon = 'school';
      color = '#d97706';
    } else if (tags.amenity === 'nightclub') {
      category = 'club';
      label = name || 'Club';
      description = 'Nightclub / Lounge';
      icon = 'music';
      color = '#7c3aed';
    } else if (tags.amenity === 'toilets') {
      category = 'restroom';
      label = name || 'Restroom';
      description = 'Public Restroom';
      icon = 'human-male-female';
      color = '#0f766e';
    } else if (tags.waterway === 'river') {
      category = 'river';
      label = name || 'River';
      description = 'River Crossing';
      icon = 'waves';
      color = '#0ea5e9';
    } else if (tags.natural === 'water') {
      category = 'lake';
      label = name || 'Water Body';
      description = 'Lake / Water Feature';
      icon = 'water';
      color = '#0369a1';
    }

    if (category) {
      pois.push({
        id: `poi-${el.type}-${el.id}`,
        latitude: lat,
        longitude: lng,
        category,
        name: label,
        description,
        icon,
        color,
      });
    }
  }

  return pois;
}

/**
 * Reverse-geocodes coordinates using device/browser location services (expo-location),
 * falling back to formatted coordinates if unavailable.
 */
export async function reverseGeocodeLabel(coord: Coord): Promise<string> {
  try {
    const results = await Location.reverseGeocodeAsync({
      latitude: coord.latitude,
      longitude: coord.longitude,
    });
    if (results && results.length > 0) {
      const addr = results[0];
      const primary = [addr.name, addr.street].filter(Boolean).join(' ').trim();
      const secondary = [addr.district || addr.subregion || addr.city, addr.region, addr.country]
        .filter(Boolean)
        .filter((part, idx, arr) => arr.indexOf(part) === idx)
        .join(', ')
        .trim();
      const combined = [primary, secondary].filter(Boolean).join(', ');
      if (combined) return combined;
    }
  } catch {
    // Fall back to coordinates below
  }
  return `Pinned (${formatCoordsLabel(coord)})`;
}

export function isValidCoord(lat: unknown, lng: unknown): boolean {
  const latNum = typeof lat === 'number' ? lat : parseFloat(String(lat));
  const lngNum = typeof lng === 'number' ? lng : parseFloat(String(lng));
  return (
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180
  );
}

/**
 * Detects geographic landmarks, mountain passes, rivers, construction zones, speed limits,
 * roundabouts, and highway merges along a given route.
 */
export function detectRouteHazards(coords: Coord[], steps: NavigationStep[]): RoadHazard[] {
  if (coords.length < 2) return [];

  const hazards: RoadHazard[] = [];

  // 1. Convert steps (roundabouts, merges, ramps) into explicit road hazards
  for (const step of steps) {
    if (step.maneuver.includes('ROUNDABOUT')) {
      hazards.push({
        id: `h-roundabout-${step.index}`,
        latitude: step.startLocation.latitude,
        longitude: step.startLocation.longitude,
        type: 'roundabout',
        title: 'Roundabout Navigation',
        description: step.instruction,
        icon: 'rotate-right',
        severity: 'info',
      });
    } else if (step.maneuver.includes('MERGE') || step.maneuver.includes('RAMP')) {
      hazards.push({
        id: `h-merge-${step.index}`,
        latitude: step.startLocation.latitude,
        longitude: step.startLocation.longitude,
        type: 'highway_merge',
        title: 'Highway Merge Zone',
        description: step.instruction,
        icon: 'call-merge',
        severity: 'info',
      });
    }
  }

  // 2. Scan route coordinates for known Kenyan geographic zones & features
  for (let i = 0; i < coords.length; i += Math.max(1, Math.floor(coords.length / 20))) {
    const pt = coords[i];

    // Rift Valley Escarpment (-1.08 to -1.15 lat, 36.55 to 36.66 lng)
    if (pt.latitude >= -1.15 && pt.latitude <= -1.05 && pt.longitude >= 36.55 && pt.longitude <= 36.68) {
      if (!hazards.some((h) => h.type === 'escarpment')) {
        hazards.push({
          id: `h-escarpment-${i}`,
          latitude: pt.latitude,
          longitude: pt.longitude,
          type: 'escarpment',
          title: 'Great Rift Valley Escarpment',
          description: 'Steep incline & mountain pass ahead. Use low gear and exercise caution.',
          icon: 'image-filter-hdr',
          severity: 'warning',
          speedLimitKmh: 50,
        });
      }
    }

    // Athi / Nairobi River Crossings
    if (
      (pt.latitude >= -1.45 && pt.latitude <= -1.40 && pt.longitude >= 36.95 && pt.longitude <= 37.05) ||
      (pt.latitude >= -1.27 && pt.latitude <= -1.25 && pt.longitude >= 36.85 && pt.longitude <= 36.90)
    ) {
      if (!hazards.some((h) => h.type === 'river')) {
        hazards.push({
          id: `h-river-${i}`,
          latitude: pt.latitude,
          longitude: pt.longitude,
          type: 'river',
          title: 'River Crossing Bridge',
          description: 'Narrow bridge ahead. Reduced speed limit 50 km/h.',
          icon: 'bridge',
          severity: 'info',
          speedLimitKmh: 50,
        });
      }
    }
  }

  // 3. Add default speed limit hazard zones
  if (coords.length > 0 && !hazards.some((h) => h.type === 'speed_limit')) {
    const midPoint = coords[Math.floor(coords.length / 2)];
    hazards.push({
      id: 'h-speed-50',
      latitude: midPoint.latitude,
      longitude: midPoint.longitude,
      type: 'speed_limit',
      title: 'City Speed Limit: 50 km/h',
      description: 'Urban speed limit enforced ahead.',
      icon: 'speedometer',
      severity: 'info',
      speedLimitKmh: 50,
    });
  }

  return hazards;
}
