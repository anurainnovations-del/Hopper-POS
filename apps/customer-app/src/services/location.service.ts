import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  GeolocationConfiguration,
  GeolocationError,
  GeolocationOptions,
  GeolocationResponse,
} from "@react-native-community/geolocation";
import { PermissionsAndroid, Platform } from "react-native";
import { ENV } from "@/config/env";
import { isValidCoordinates, type Coordinates } from "@/utils/geo";

type LocationSource = "device" | "google-geolocation-api";

export interface LocatedCoordinates extends Coordinates {
  accuracy: number | null;
  source: LocationSource;
}

export type LocationLookupResult =
  | { success: true; data: LocatedCoordinates }
  | { success: false; error: string };

export function isLocationPermissionBlockedError(
  errorMessage: string,
): boolean {
  const normalizedMessage = errorMessage.toLowerCase();
  return (
    normalizedMessage.includes("blocked") ||
    normalizedMessage.includes("app settings") ||
    normalizedMessage.includes("never_ask_again")
  );
}

interface GoogleGeolocationResponse {
  location?: {
    lat: number;
    lng: number;
  };
  accuracy?: number;
  error?: {
    message?: string;
  };
}

interface GooglePlacesNearbySearchResponse {
  results?: Array<{
    name?: string;
    vicinity?: string;
    formatted_address?: string;
    place_id?: string;
  }>;
  status?: string;
  error_message?: string;
}

type CommunityGeolocation =
  typeof import("@react-native-community/geolocation").default;

const DEVICE_LOCATION_TIMEOUT_MS = 12000;
const DEVICE_LOCATION_RETRY_TIMEOUT_MS = 7000;
const GOOGLE_GEOLOCATION_TIMEOUT_MS = 6000;
const GOOGLE_PLACES_TIMEOUT_MS = 6000;
const RECENT_DEVICE_CACHE_MAX_AGE_MS = 10 * 60 * 1000;
const STALE_DEVICE_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CACHED_DEVICE_LOCATION_STORAGE_KEY = "@pedro_customer_cached_location";
const GEOLOCATION_LINKING_ERROR_MESSAGE =
  "@react-native-community/geolocation native module is unavailable. Rebuild the app with expo run:android or expo run:ios, and run Metro with expo start --dev-client (not Expo Go).";

const LOCATION_DEBUG_TAG = "[LocationDebug]";
const ENABLE_LOCATION_DEBUG_LOGS = true;

let cachedGeolocationModule: CommunityGeolocation | null = null;
let geolocationModuleLoadError: string | null = null;

function debugLocationLog(message: string, meta?: Record<string, unknown>) {
  if (!__DEV__ || !ENABLE_LOCATION_DEBUG_LOGS) {
    return;
  }

  if (meta) {
    console.log(LOCATION_DEBUG_TAG, message, meta);
    return;
  }

  console.log(LOCATION_DEBUG_TAG, message);
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);

    promise
      .then((result) => {
        clearTimeout(timeoutId);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

function formatUnknownError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unknown location error.";
}

function getGeolocationUnavailableMessage(): string {
  return geolocationModuleLoadError
    ? `${GEOLOCATION_LINKING_ERROR_MESSAGE} (${geolocationModuleLoadError})`
    : GEOLOCATION_LINKING_ERROR_MESSAGE;
}

function getGeolocationModule(): CommunityGeolocation | null {
  if (cachedGeolocationModule) {
    return cachedGeolocationModule;
  }

  try {
    const loadedModule = require("@react-native-community/geolocation") as {
      default?: CommunityGeolocation;
    };

    cachedGeolocationModule = loadedModule.default ?? null;

    if (!cachedGeolocationModule) {
      geolocationModuleLoadError =
        "Module loaded but default export is missing.";
      debugLocationLog("Community geolocation module missing default export.");
    }

    return cachedGeolocationModule;
  } catch (error) {
    geolocationModuleLoadError = formatUnknownError(error);
    debugLocationLog("Community geolocation module failed to load.", {
      error: geolocationModuleLoadError,
    });
    return null;
  }
}

function createSuccessResult(
  coordinates: Coordinates,
  source: LocationSource,
  accuracy: number | null,
): LocationLookupResult {
  return {
    success: true,
    data: {
      ...coordinates,
      source,
      accuracy,
    },
  };
}

function createErrorResult(error: string): LocationLookupResult {
  return { success: false, error };
}

function isGeolocationError(error: unknown): error is GeolocationError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error
  );
}

function isTimeoutError(error: unknown): boolean {
  if (isGeolocationError(error)) {
    return error.code === 3;
  }

  return error instanceof Error && /timed out/i.test(error.message);
}

function isPermissionDeniedError(error: unknown): boolean {
  return isGeolocationError(error) && error.code === 1;
}

function isLocationUnavailableError(error: unknown): boolean {
  return isGeolocationError(error) && error.code === 2;
}

function mapDeviceGeolocationFailure(error: unknown): string {
  if (!isGeolocationError(error)) {
    return formatUnknownError(error);
  }

  if (error.code === 1) {
    return "Location permission was denied by the device.";
  }

  if (error.code === 2) {
    return (
      error.message ||
      "Location provider is unavailable. Ensure GPS/location services are enabled."
    );
  }

  if (error.code === 3) {
    return "Timed out while fetching device location.";
  }

  return error.message || "Unknown device geolocation failure.";
}

function mapGoogleGeolocationFailure(
  status: number,
  payload: GoogleGeolocationResponse | null,
): string {
  const providerMessage = payload?.error?.message?.trim();

  if (status === 403) {
    return (
      providerMessage ||
      "Google Geolocation API returned 403. Enable billing, enable the Geolocation API, and use a key that allows Geolocation Web Service requests."
    );
  }

  if (providerMessage) {
    return `Google Geolocation API failed (${status}): ${providerMessage}`;
  }

  return `Google Geolocation API request failed with status ${status}.`;
}

async function getCurrentPositionWithTimeout(
  options: GeolocationOptions,
  timeoutMs: number,
): Promise<GeolocationResponse> {
  const normalizedOptions: GeolocationOptions = {
    timeout: timeoutMs,
    maximumAge: options.maximumAge,
    enableHighAccuracy: options.enableHighAccuracy,
    distanceFilter: options.distanceFilter,
    interval: options.interval,
    fastestInterval: options.fastestInterval,
    useSignificantChanges: options.useSignificantChanges,
  };

  if (Platform.OS === "web") {
    return new Promise((resolve, reject) => {
      const maybeNavigator = (globalThis as any)?.navigator;
      if (!maybeNavigator?.geolocation) {
        reject(new Error("Browser geolocation API is unavailable."));
        return;
      }

      maybeNavigator.geolocation.getCurrentPosition(
        (position: any) => {
          resolve({
            coords: {
              latitude: position.coords?.latitude,
              longitude: position.coords?.longitude,
              altitude: position.coords?.altitude ?? null,
              accuracy: position.coords?.accuracy,
              altitudeAccuracy: position.coords?.altitudeAccuracy ?? null,
              heading: position.coords?.heading ?? null,
              speed: position.coords?.speed ?? null,
            },
            timestamp: position.timestamp ?? Date.now(),
          });
        },
        (error: unknown) => reject(error),
        normalizedOptions,
      );
    });
  }

  return new Promise((resolve, reject) => {
    const geolocationModule = getGeolocationModule();
    if (!geolocationModule) {
      reject(new Error(getGeolocationUnavailableMessage()));
      return;
    }

    geolocationModule.getCurrentPosition(
      (position) => resolve(position),
      (error) => reject(error),
      normalizedOptions,
    );
  });
}

interface CachedLocationPayload {
  lat: number;
  lng: number;
  accuracy: number | null;
  timestamp: number;
}

function toCoordinates(position: GeolocationResponse): Coordinates {
  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
  };
}

function formatProviderMeta(error: unknown): Record<string, unknown> {
  if (!isGeolocationError(error)) {
    return {
      error: formatUnknownError(error),
    };
  }

  return {
    code: error.code,
    message: error.message,
  };
}

async function saveCachedLocation(
  payload: CachedLocationPayload,
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      CACHED_DEVICE_LOCATION_STORAGE_KEY,
      JSON.stringify(payload),
    );
    debugLocationLog("Cached device location for startup fallback.", {
      timestamp: payload.timestamp,
      accuracy: payload.accuracy,
    });
  } catch (error) {
    debugLocationLog("Failed to cache device location.", {
      error: formatUnknownError(error),
    });
  }
}

async function readCachedLocation(
  maxAgeMs: number,
): Promise<CachedLocationPayload | null> {
  try {
    const rawValue = await AsyncStorage.getItem(
      CACHED_DEVICE_LOCATION_STORAGE_KEY,
    );
    if (!rawValue) {
      return null;
    }

    const parsed = JSON.parse(rawValue) as Partial<CachedLocationPayload>;
    if (
      typeof parsed.lat !== "number" ||
      typeof parsed.lng !== "number" ||
      typeof parsed.timestamp !== "number"
    ) {
      return null;
    }

    const ageMs = Date.now() - parsed.timestamp;
    if (ageMs > maxAgeMs) {
      debugLocationLog(
        "Cached location exists but is older than allowed max age.",
        {
          ageMs,
          maxAgeMs,
        },
      );
      return null;
    }

    return {
      lat: parsed.lat,
      lng: parsed.lng,
      timestamp: parsed.timestamp,
      accuracy:
        typeof parsed.accuracy === "number" || parsed.accuracy === null
          ? parsed.accuracy
          : null,
    };
  } catch (error) {
    debugLocationLog("Failed to read cached device location.", {
      error: formatUnknownError(error),
    });
    return null;
  }
}

function getGeolocationConfig(
  androidLocationProvider: "playServices" | "android" | "auto" = "auto",
): GeolocationConfiguration {
  const config: GeolocationConfiguration = {
    skipPermissionRequests: Platform.OS === "android",
    authorizationLevel: "whenInUse",
    enableBackgroundLocationUpdates: false,
  };

  if (Platform.OS === "android") {
    config.locationProvider = androidLocationProvider;
  }

  return config;
}

type PermissionCheckResult =
  | { granted: true }
  | { granted: false; error: string };

async function ensureLocationPermission(): Promise<PermissionCheckResult> {
  if (Platform.OS === "android") {
    const finePermission = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
    const coarsePermission =
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;

    const hasFine = await PermissionsAndroid.check(finePermission);
    const hasCoarse = await PermissionsAndroid.check(coarsePermission);
    debugLocationLog("Android permission check results.", {
      hasFine,
      hasCoarse,
    });

    if (hasFine || hasCoarse) {
      return { granted: true };
    }

    const fineResult = await PermissionsAndroid.request(finePermission, {
      title: "Location Permission",
      message: "Allow location access to auto-select the nearest store.",
      buttonPositive: "Allow",
      buttonNegative: "Deny",
    });
    debugLocationLog("Android fine permission request result.", {
      fineResult,
    });

    if (fineResult === PermissionsAndroid.RESULTS.GRANTED) {
      return { granted: true };
    }

    if (fineResult === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      debugLocationLog("Android fine permission is blocked (never ask again).");
      return {
        granted: false,
        error: "Location permission is blocked. Enable it from app settings.",
      };
    }

    const coarseResult = await PermissionsAndroid.request(coarsePermission, {
      title: "Approximate Location Permission",
      message:
        "Allow approximate location access to auto-select the nearest store.",
      buttonPositive: "Allow",
      buttonNegative: "Deny",
    });
    debugLocationLog("Android coarse permission request result.", {
      coarseResult,
    });

    if (coarseResult === PermissionsAndroid.RESULTS.GRANTED) {
      return { granted: true };
    }

    return {
      granted: false,
      error: "Location permission was not granted.",
    };
  }

  if (Platform.OS === "ios") {
    const geolocationModule = getGeolocationModule();
    if (!geolocationModule) {
      return {
        granted: false,
        error: getGeolocationUnavailableMessage(),
      };
    }

    const iosPermissionResult = await new Promise<PermissionCheckResult>(
      (resolve) => {
        geolocationModule.requestAuthorization(
          () => {
            debugLocationLog("iOS authorization request completed.");
            resolve({ granted: true });
          },
          (error) => {
            debugLocationLog(
              "iOS authorization request failed.",
              formatProviderMeta(error),
            );
            resolve({
              granted: false,
              error: mapDeviceGeolocationFailure(error),
            });
          },
        );
      },
    );

    return iosPermissionResult;
  }

  return { granted: true };
}

export const locationService = {
  async getDeviceLocation(): Promise<LocationLookupResult> {
    debugLocationLog("Starting device location lookup.");

    try {
      const geolocationModule =
        Platform.OS === "web" ? null : getGeolocationModule();
      let androidLocationProvider: "playServices" | "android" | "auto" = "auto";

      if (Platform.OS !== "web" && !geolocationModule) {
        const linkingErrorMessage = getGeolocationUnavailableMessage();
        debugLocationLog("Community geolocation is unavailable.", {
          error: linkingErrorMessage,
        });
        return createErrorResult(linkingErrorMessage);
      }

      const applyGeolocationConfig = () => {
        const config = getGeolocationConfig(androidLocationProvider);
        geolocationModule?.setRNConfiguration(config);
        debugLocationLog("Configured community geolocation provider.", {
          config,
          androidLocationProvider,
        });
      };

      applyGeolocationConfig();

      const permissionResult = await ensureLocationPermission();
      if (!permissionResult.granted) {
        debugLocationLog(
          "Device location unavailable due to permission state.",
          {
            error: permissionResult.error,
          },
        );
        return createErrorResult(permissionResult.error);
      }

      const recentCachedLocation = await readCachedLocation(
        RECENT_DEVICE_CACHE_MAX_AGE_MS,
      );
      if (recentCachedLocation) {
        const recentCoordinates: Coordinates = {
          lat: recentCachedLocation.lat,
          lng: recentCachedLocation.lng,
        };

        if (isValidCoordinates(recentCoordinates)) {
          debugLocationLog(
            "Using recent cached location before active lookup.",
            {
              latitude: recentCoordinates.lat,
              longitude: recentCoordinates.lng,
              accuracy: recentCachedLocation.accuracy,
            },
          );

          return createSuccessResult(
            recentCoordinates,
            "device",
            recentCachedLocation.accuracy,
          );
        }
      }

      let position: GeolocationResponse;
      try {
        debugLocationLog("Attempting low-accuracy startup lookup.", {
          timeoutMs: DEVICE_LOCATION_RETRY_TIMEOUT_MS,
        });

        position = await getCurrentPositionWithTimeout(
          {
            enableHighAccuracy: false,
            maximumAge: 60 * 1000,
          },
          DEVICE_LOCATION_RETRY_TIMEOUT_MS,
        );
      } catch (initialError) {
        debugLocationLog("Low-accuracy startup lookup failed.", {
          ...formatProviderMeta(initialError),
        });

        if (isLocationUnavailableError(initialError)) {
          debugLocationLog(
            "Location provider returned code 2 (no immediate fused fix). Proceeding to high-accuracy lookup.",
          );
        }

        if (isPermissionDeniedError(initialError)) {
          throw initialError;
        }

        debugLocationLog("Attempting high-accuracy follow-up lookup.", {
          timeoutMs: DEVICE_LOCATION_TIMEOUT_MS,
        });

        try {
          position = await getCurrentPositionWithTimeout(
            {
              enableHighAccuracy: true,
              maximumAge: 0,
            },
            DEVICE_LOCATION_TIMEOUT_MS,
          );
        } catch (followUpError) {
          debugLocationLog("High-accuracy follow-up lookup failed.", {
            ...formatProviderMeta(followUpError),
          });

          if (
            Platform.OS === "android" &&
            isLocationUnavailableError(followUpError)
          ) {
            const previousProvider = androidLocationProvider;
            androidLocationProvider = "android";

            debugLocationLog(
              "Retrying high-accuracy lookup with Android location provider.",
              {
                previousProvider,
                nextProvider: androidLocationProvider,
              },
            );

            applyGeolocationConfig();

            position = await getCurrentPositionWithTimeout(
              {
                enableHighAccuracy: true,
                maximumAge: 0,
              },
              DEVICE_LOCATION_TIMEOUT_MS,
            );
          } else {
            throw followUpError;
          }
        }
      }

      const coordinates = toCoordinates(position);

      if (!isValidCoordinates(coordinates)) {
        debugLocationLog("Device returned invalid coordinates.", {
          latitude: position.coords.latitude ?? null,
          longitude: position.coords.longitude ?? null,
        });

        return createErrorResult(
          "Device location returned invalid coordinates.",
        );
      }

      await saveCachedLocation({
        lat: coordinates.lat,
        lng: coordinates.lng,
        accuracy: position.coords.accuracy ?? null,
        timestamp: position.timestamp || Date.now(),
      });

      debugLocationLog("Device location lookup succeeded.", {
        latitude: coordinates.lat,
        longitude: coordinates.lng,
        accuracy: position.coords.accuracy ?? null,
      });

      return createSuccessResult(
        coordinates,
        "device",
        position.coords.accuracy ?? null,
      );
    } catch (error) {
      if (isTimeoutError(error)) {
        const staleCachedLocation = await readCachedLocation(
          STALE_DEVICE_CACHE_MAX_AGE_MS,
        );

        if (staleCachedLocation) {
          const staleCoordinates: Coordinates = {
            lat: staleCachedLocation.lat,
            lng: staleCachedLocation.lng,
          };

          if (isValidCoordinates(staleCoordinates)) {
            debugLocationLog(
              "Using stale cached coordinates after active lookup timeout.",
              {
                latitude: staleCoordinates.lat,
                longitude: staleCoordinates.lng,
                accuracy: staleCachedLocation.accuracy,
                ageWindowMs: STALE_DEVICE_CACHE_MAX_AGE_MS,
              },
            );

            return createSuccessResult(
              staleCoordinates,
              "device",
              staleCachedLocation.accuracy,
            );
          }
        }
      }

      debugLocationLog("Device location lookup failed.", {
        ...formatProviderMeta(error),
      });

      return createErrorResult(mapDeviceGeolocationFailure(error));
    }
  },

  async getGoogleGeolocationFallback(): Promise<LocationLookupResult> {
    debugLocationLog("Starting Google Geolocation API fallback.");

    const apiKey = ENV.MAPS_API_KEY.trim();
    if (!apiKey) {
      debugLocationLog(
        "Google fallback unavailable because API key is missing.",
      );
      return createErrorResult("Maps geolocation API key is not configured.");
    }

    debugLocationLog("Google fallback key detected.", {
      hasApiKey: true,
      apiKeyLength: apiKey.length,
    });

    try {
      const response = await withTimeout(
        fetch(
          `https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              considerIp: true,
            }),
          },
        ),
        GOOGLE_GEOLOCATION_TIMEOUT_MS,
        "Timed out while calling Google Geolocation API.",
      );

      debugLocationLog("Google fallback response received.", {
        status: response.status,
        ok: response.ok,
      });

      const payload = (await response
        .json()
        .catch(() => null)) as GoogleGeolocationResponse | null;
      const safePayload: GoogleGeolocationResponse = payload ?? {};

      if (safePayload.error?.message) {
        debugLocationLog("Google fallback returned provider error message.", {
          message: safePayload.error.message,
        });
      }

      if (!response.ok) {
        debugLocationLog("Google fallback failed.", {
          status: response.status,
        });

        return createErrorResult(
          mapGoogleGeolocationFailure(response.status, payload),
        );
      }

      const coordinates: Coordinates = {
        lat: safePayload.location?.lat ?? Number.NaN,
        lng: safePayload.location?.lng ?? Number.NaN,
      };

      if (!isValidCoordinates(coordinates)) {
        debugLocationLog("Google fallback returned invalid coordinates.", {
          latitude: safePayload.location?.lat ?? null,
          longitude: safePayload.location?.lng ?? null,
        });

        return createErrorResult(
          safePayload.error?.message ||
            "Google Geolocation API returned invalid coordinates.",
        );
      }

      debugLocationLog("Google fallback succeeded.", {
        latitude: coordinates.lat,
        longitude: coordinates.lng,
        accuracy: safePayload.accuracy ?? null,
      });

      return createSuccessResult(
        coordinates,
        "google-geolocation-api",
        safePayload.accuracy ?? null,
      );
    } catch (error) {
      debugLocationLog("Google fallback failed with exception.", {
        error: formatUnknownError(error),
      });

      return createErrorResult(formatUnknownError(error));
    }
  },

  async getBestEffortLocation(): Promise<LocationLookupResult> {
    debugLocationLog("Starting best-effort location pipeline.");

    const deviceResult = await this.getDeviceLocation();
    if (deviceResult.success) {
      debugLocationLog("Best-effort location resolved from device.", {
        source: deviceResult.data.source,
        latitude: deviceResult.data.lat,
        longitude: deviceResult.data.lng,
      });

      return deviceResult;
    }

    debugLocationLog("Falling back to Google Geolocation API.", {
      deviceError: deviceResult.error,
    });

    const googleResult = await this.getGoogleGeolocationFallback();
    if (googleResult.success) {
      debugLocationLog("Best-effort location resolved from Google fallback.", {
        source: googleResult.data.source,
        latitude: googleResult.data.lat,
        longitude: googleResult.data.lng,
      });

      return googleResult;
    }

    debugLocationLog("Best-effort location failed in both strategies.", {
      deviceError: deviceResult.error,
      googleError: googleResult.error,
    });

    return createErrorResult(
      [deviceResult.error, googleResult.error].filter(Boolean).join(" | "),
    );
  },

  async getPlaceAddressFromCoordinates(
    coordinates: Coordinates,
  ): Promise<
    { success: true; data: string } | { success: false; error: string }
  > {
    const apiKey = ENV.MAPS_API_KEY.trim();
    if (!apiKey) {
      return {
        success: false,
        error: "Maps API key is not configured.",
      };
    }

    if (!isValidCoordinates(coordinates)) {
      return {
        success: false,
        error: "Cannot reverse lookup address for invalid coordinates.",
      };
    }

    try {
      const response = await withTimeout(
        fetch(
          `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${encodeURIComponent(`${coordinates.lat},${coordinates.lng}`)}&rankby=distance&key=${encodeURIComponent(apiKey)}`,
        ),
        GOOGLE_PLACES_TIMEOUT_MS,
        "Timed out while calling Google Places API.",
      );

      const payload = (await response
        .json()
        .catch(() => null)) as GooglePlacesNearbySearchResponse | null;

      if (!response.ok) {
        return {
          success: false,
          error:
            payload?.error_message ||
            `Google Places API request failed with status ${response.status}.`,
        };
      }

      if (
        payload?.status &&
        payload.status !== "OK" &&
        payload.status !== "ZERO_RESULTS"
      ) {
        return {
          success: false,
          error:
            payload.error_message ||
            `Google Places API returned status ${payload.status}.`,
        };
      }

      const nearest = payload?.results?.[0];
      const resolvedAddress = [
        nearest?.name?.trim(),
        nearest?.vicinity?.trim(),
        nearest?.formatted_address?.trim(),
      ].find((value) => Boolean(value));

      if (!resolvedAddress) {
        return {
          success: false,
          error: "No place address was found for the selected location.",
        };
      }

      return {
        success: true,
        data: resolvedAddress,
      };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },
};
