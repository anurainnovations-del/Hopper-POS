import type { Store } from "@hopper/types";

export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function parseCoordinatesFromPointString(rawPoint: string): Coordinates | null {
  const pointMatch = rawPoint
    .trim()
    .match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?$/);

  if (!pointMatch) {
    return null;
  }

  const x = toFiniteNumber(pointMatch[1]);
  const y = toFiniteNumber(pointMatch[2]);

  if (x === null || y === null) {
    return null;
  }

  return normalizePointPair(x, y);
}

function normalizePointPair(x: number, y: number): Coordinates | null {
  // Preferred mapping for Postgres point is x=lng and y=lat.
  const schemaCoordinates: Coordinates = { lat: y, lng: x };
  if (isValidCoordinates(schemaCoordinates)) {
    return schemaCoordinates;
  }

  // Some records may have been stored as (lat,lng); accept as fallback.
  const reversedCoordinates: Coordinates = { lat: x, lng: y };
  if (isValidCoordinates(reversedCoordinates)) {
    return reversedCoordinates;
  }

  return null;
}

function parsePointLike(point: unknown): Coordinates | null {
  if (!point) {
    return null;
  }

  if (typeof point === "string") {
    return parseCoordinatesFromPointString(point);
  }

  if (Array.isArray(point) && point.length >= 2) {
    const x = toFiniteNumber(point[0]);
    const y = toFiniteNumber(point[1]);

    if (x === null || y === null) {
      return null;
    }

    return normalizePointPair(x, y);
  }

  if (typeof point !== "object") {
    return null;
  }

  const pointRecord = point as Record<string, unknown>;

  if (
    Array.isArray(pointRecord.coordinates) &&
    pointRecord.coordinates.length >= 2
  ) {
    const x = toFiniteNumber(pointRecord.coordinates[0]);
    const y = toFiniteNumber(pointRecord.coordinates[1]);

    if (x === null || y === null) {
      return null;
    }

    return normalizePointPair(x, y);
  }

  const x = toFiniteNumber(pointRecord.x);
  const y = toFiniteNumber(pointRecord.y);
  if (x !== null && y !== null) {
    return normalizePointPair(x, y);
  }

  const lat = toFiniteNumber(pointRecord.lat);
  const lng = toFiniteNumber(pointRecord.lng);
  if (lat !== null && lng !== null) {
    return { lat, lng };
  }

  return null;
}

export function isValidCoordinates(
  coordinates: Coordinates | null | undefined,
): coordinates is Coordinates {
  if (!coordinates) {
    return false;
  }

  if (!Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lng)) {
    return false;
  }

  return (
    coordinates.lat >= -90 &&
    coordinates.lat <= 90 &&
    coordinates.lng >= -180 &&
    coordinates.lng <= 180
  );
}

export function pointToCoordinates(point: unknown): Coordinates | null {
  // Postgres point maps to x=lng and y=lat in this project.
  const coordinates = parsePointLike(point);
  return isValidCoordinates(coordinates) ? coordinates : null;
}

export function getStoreCoordinates(
  store: Pick<Store, "coordinates">,
): Coordinates | null {
  return pointToCoordinates(store.coordinates);
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(
  from: Coordinates,
  to: Coordinates,
): number {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);

  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestStore(
  stores: Store[],
  userCoordinates: Coordinates,
): { store: Store; distanceKm: number } | null {
  if (!isValidCoordinates(userCoordinates)) {
    return null;
  }

  let nearestStore: Store | null = null;
  let nearestDistanceKm = Number.POSITIVE_INFINITY;

  for (const store of stores) {
    const storeCoordinates = getStoreCoordinates(store);
    if (!storeCoordinates) {
      continue;
    }

    const distanceKm = haversineDistanceKm(userCoordinates, storeCoordinates);
    if (distanceKm < nearestDistanceKm) {
      nearestDistanceKm = distanceKm;
      nearestStore = store;
    }
  }

  if (!nearestStore || !Number.isFinite(nearestDistanceKm)) {
    return null;
  }

  return {
    store: nearestStore,
    distanceKm: nearestDistanceKm,
  };
}
