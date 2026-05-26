import { supabase } from "@/lib/supabase";
import { ENV } from "@/config/env";

export type LatLng = {
  latitude: number;
  longitude: number;
};

export type DeliveryRouteData = {
  storeLocation: LatLng;
  dropoffLocation: LatLng;
  storeAddressText: string;
  dropoffAddressText: string;
};

export type RouteSegmentPolylines = {
  toStore: LatLng[];
  toDropoff: LatLng[];
};

type OrderRow = {
  id: string;
  store_id: string;
  delivery_address: {
    full_address?: string;
    coordinates?: {
      lat?: number | string;
      lng?: number | string;
      latitude?: number | string;
      longitude?: number | string;
    };
  } | null;
};

type StoreRow = {
  id: string;
  name: string | null;
  address: string | null;
  coordinates: string | { x: number; y: number } | null;
};

type DirectionsResponse = {
  routes?: Array<{
    overview_polyline?: {
      points?: string;
    };
  }>;
  status?: string;
  error_message?: string;
};

function formatUnknownError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unknown rider map error.";
}

function isValidLatitude(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

function isValidLongitude(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

function parseLatLngPair(first: number, second: number): LatLng | null {
  // Prefer latitude,longitude when that pair is valid.
  if (isValidLatitude(first) && isValidLongitude(second)) {
    return {
      latitude: first,
      longitude: second,
    };
  }

  // Fallback for longitude,latitude ordering.
  if (isValidLongitude(first) && isValidLatitude(second)) {
    return {
      latitude: second,
      longitude: first,
    };
  }

  return null;
}

function parsePointValue(rawPoint: StoreRow["coordinates"]): LatLng | null {
  if (!rawPoint) {
    return null;
  }

  if (typeof rawPoint === "string") {
    const normalized = rawPoint.replace(/[()\s]/g, "");
    const [first, second] = normalized.split(",");
    const firstValue = Number(first);
    const secondValue = Number(second);

    if (!Number.isFinite(firstValue) || !Number.isFinite(secondValue)) {
      return null;
    }

    return parseLatLngPair(firstValue, secondValue);
  }

  if (
    typeof rawPoint === "object" &&
    rawPoint !== null &&
    typeof rawPoint.x === "number" &&
    typeof rawPoint.y === "number"
  ) {
    return parseLatLngPair(rawPoint.x, rawPoint.y);
  }

  return null;
}

function parseDropoffCoordinates(
  rawCoordinates: OrderRow["delivery_address"] extends infer Address
    ? Address extends { coordinates?: infer Coordinates }
      ? Coordinates | undefined
      : never
    : never,
): LatLng | null {
  if (!rawCoordinates || typeof rawCoordinates !== "object") {
    return null;
  }

  const coordinates = rawCoordinates as Record<string, unknown>;

  const latitudeCandidate =
    coordinates.latitude ?? coordinates.lat ?? coordinates.y;
  const longitudeCandidate =
    coordinates.longitude ??
    coordinates.lng ??
    coordinates.lon ??
    coordinates.x;

  const latitude = Number(latitudeCandidate);
  const longitude = Number(longitudeCandidate);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    let result = 1;
    let shift = 0;
    let byte = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63 - 1;
      result += byte << shift;
      shift += 5;
    } while (byte >= 0x1f);

    latitude += result & 1 ? ~(result >> 1) : result >> 1;

    result = 1;
    shift = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63 - 1;
      result += byte << shift;
      shift += 5;
    } while (byte >= 0x1f);

    longitude += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({
      latitude: latitude * 1e-5,
      longitude: longitude * 1e-5,
    });
  }

  return points;
}

function fallbackPolyline(
  origin: LatLng,
  routeData: DeliveryRouteData,
): LatLng[] {
  return [origin, routeData.storeLocation, routeData.dropoffLocation];
}

function fallbackSegmentPolylines(
  origin: LatLng,
  routeData: DeliveryRouteData,
): RouteSegmentPolylines {
  return {
    toStore: [origin, routeData.storeLocation],
    toDropoff: [routeData.storeLocation, routeData.dropoffLocation],
  };
}

async function fetchDirectionsPolyline(
  origin: LatLng,
  destination: LatLng,
  apiKey: string,
): Promise<{ success: boolean; error?: string; data?: LatLng[] }> {
  const originQuery = `${origin.latitude},${origin.longitude}`;
  const destinationQuery = `${destination.latitude},${destination.longitude}`;

  const response = await fetch(
    `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(originQuery)}&destination=${encodeURIComponent(destinationQuery)}&mode=driving&key=${encodeURIComponent(apiKey)}`,
  );

  const payload = (await response
    .json()
    .catch(() => null)) as DirectionsResponse | null;

  if (!response.ok) {
    return {
      success: false,
      error:
        payload?.error_message ||
        `Directions API request failed with status ${response.status}.`,
    };
  }

  const status = payload?.status;
  if (status !== "OK") {
    return {
      success: false,
      error:
        payload?.error_message ||
        `Directions API returned status ${status || "UNKNOWN"}.`,
    };
  }

  const encodedPolyline = payload?.routes?.[0]?.overview_polyline?.points;
  if (!encodedPolyline) {
    return {
      success: false,
      error: "No route polyline was returned by Directions API.",
    };
  }

  const decoded = decodePolyline(encodedPolyline);
  if (decoded.length < 2) {
    return {
      success: false,
      error: "Directions API returned an invalid polyline.",
    };
  }

  return {
    success: true,
    data: decoded,
  };
}

export const riderMapService = {
  async getRouteDataForOrder(orderId: string): Promise<{
    success: boolean;
    error?: string;
    data?: DeliveryRouteData;
  }> {
    try {
      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .select("id, store_id, delivery_address")
        .eq("id", orderId)
        .single();

      if (orderError) {
        throw orderError;
      }

      const order = orderData as OrderRow;
      const dropoffLocation = parseDropoffCoordinates(
        order?.delivery_address?.coordinates,
      );

      if (!dropoffLocation) {
        return {
          success: false,
          error:
            "Order delivery coordinates are missing. Please update the customer address.",
        };
      }

      const { data: storeData, error: storeError } = await supabase
        .from("stores")
        .select("id, name, address, coordinates")
        .eq("id", order.store_id)
        .single();

      if (storeError) {
        throw storeError;
      }

      const store = storeData as StoreRow;
      const storeLocation = parsePointValue(store.coordinates);

      if (!storeLocation) {
        return {
          success: false,
          error:
            "Store coordinates are missing. Please set the store location coordinates.",
        };
      }

      return {
        success: true,
        data: {
          storeLocation,
          dropoffLocation,
          storeAddressText:
            store.address?.trim() || store.name?.trim() || "Store",
          dropoffAddressText:
            order.delivery_address?.full_address?.trim() || "Dropoff location",
        },
      };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },

  async getDirectionsPolyline(
    origin: LatLng,
    routeData: DeliveryRouteData,
  ): Promise<{ success: boolean; error?: string; data?: LatLng[] }> {
    const apiKey = ENV.MAPS_API_KEY.trim();
    if (!apiKey) {
      return {
        success: true,
        data: fallbackPolyline(origin, routeData),
      };
    }

    const originQuery = `${origin.latitude},${origin.longitude}`;
    const waypointQuery = `${routeData.storeLocation.latitude},${routeData.storeLocation.longitude}`;
    const destinationQuery = `${routeData.dropoffLocation.latitude},${routeData.dropoffLocation.longitude}`;

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(originQuery)}&destination=${encodeURIComponent(destinationQuery)}&waypoints=${encodeURIComponent(waypointQuery)}&mode=driving&key=${encodeURIComponent(apiKey)}`,
      );

      const payload = (await response
        .json()
        .catch(() => null)) as DirectionsResponse | null;

      if (!response.ok) {
        return {
          success: true,
          data: fallbackPolyline(origin, routeData),
          error:
            payload?.error_message ||
            `Directions API request failed with status ${response.status}.`,
        };
      }

      const status = payload?.status;
      if (status !== "OK") {
        return {
          success: true,
          data: fallbackPolyline(origin, routeData),
          error:
            payload?.error_message ||
            `Directions API returned status ${status || "UNKNOWN"}.`,
        };
      }

      const encodedPolyline = payload?.routes?.[0]?.overview_polyline?.points;
      if (!encodedPolyline) {
        return {
          success: true,
          data: fallbackPolyline(origin, routeData),
        };
      }

      const decoded = decodePolyline(encodedPolyline);
      if (decoded.length < 2) {
        return {
          success: true,
          data: fallbackPolyline(origin, routeData),
        };
      }

      return {
        success: true,
        data: decoded,
      };
    } catch (error) {
      return {
        success: true,
        data: fallbackPolyline(origin, routeData),
        error: formatUnknownError(error),
      };
    }
  },

  async getSegmentedDirectionsPolylines(
    origin: LatLng,
    routeData: DeliveryRouteData,
  ): Promise<{
    success: boolean;
    error?: string;
    data?: RouteSegmentPolylines;
  }> {
    const apiKey = ENV.MAPS_API_KEY.trim();
    if (!apiKey) {
      return {
        success: true,
        data: fallbackSegmentPolylines(origin, routeData),
      };
    }

    try {
      const [toStoreResult, toDropoffResult] = await Promise.all([
        fetchDirectionsPolyline(origin, routeData.storeLocation, apiKey),
        fetchDirectionsPolyline(
          routeData.storeLocation,
          routeData.dropoffLocation,
          apiKey,
        ),
      ]);

      const fallback = fallbackSegmentPolylines(origin, routeData);

      const toStore = toStoreResult.success
        ? (toStoreResult.data ?? fallback.toStore)
        : fallback.toStore;
      const toDropoff = toDropoffResult.success
        ? (toDropoffResult.data ?? fallback.toDropoff)
        : fallback.toDropoff;

      const errors = [toStoreResult.error, toDropoffResult.error]
        .filter(Boolean)
        .join(" ");

      return {
        success: true,
        data: { toStore, toDropoff },
        error: errors || undefined,
      };
    } catch (error) {
      return {
        success: true,
        data: fallbackSegmentPolylines(origin, routeData),
        error: formatUnknownError(error),
      };
    }
  },
};
