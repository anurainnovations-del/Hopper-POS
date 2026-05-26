"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin } from "lucide-react";

export interface MapCoordinates {
  lat: number;
  lng: number;
}

interface GoogleMapCenterPickerProps {
  apiKey: string;
  center: MapCoordinates;
  onCenterChange: (coordinates: MapCoordinates) => void;
  zoom?: number;
}

interface GoogleMapsListener {
  remove: () => void;
}

interface GoogleMapsLatLng {
  lat: () => number;
  lng: () => number;
}

interface GoogleMapsMap {
  getCenter: () => GoogleMapsLatLng | null;
  setCenter: (coordinates: MapCoordinates) => void;
  panTo: (coordinates: MapCoordinates) => void;
  addListener: (eventName: string, handler: () => void) => GoogleMapsListener;
}

interface GoogleMapsApi {
  maps: {
    Map: new (
      container: HTMLElement,
      options: Record<string, unknown>,
    ) => GoogleMapsMap;
  };
}

type GoogleMapsWindow = Window &
  typeof globalThis & {
    google?: GoogleMapsApi;
    __googleMapsScriptPromise?: Promise<GoogleMapsApi>;
  };

const GOOGLE_MAPS_SCRIPT_ID = "google-maps-javascript-api";

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsApi> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Google Maps can only be loaded in the browser."),
    );
  }

  const scopedWindow = window as GoogleMapsWindow;

  if (scopedWindow.google?.maps) {
    return Promise.resolve(scopedWindow.google);
  }

  if (scopedWindow.__googleMapsScriptPromise) {
    return scopedWindow.__googleMapsScriptPromise;
  }

  scopedWindow.__googleMapsScriptPromise = new Promise((resolve, reject) => {
    const rejectWithMessage = (message: string) => {
      scopedWindow.__googleMapsScriptPromise = undefined;
      reject(new Error(message));
    };

    const resolveIfReady = () => {
      if (scopedWindow.google?.maps) {
        resolve(scopedWindow.google);
        return;
      }

      rejectWithMessage(
        "Google Maps loaded but the maps namespace is unavailable.",
      );
    };

    const existingScript = document.getElementById(
      GOOGLE_MAPS_SCRIPT_ID,
    ) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("load", resolveIfReady, { once: true });
      existingScript.addEventListener(
        "error",
        () => rejectWithMessage("Failed to load Google Maps script."),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.addEventListener("load", resolveIfReady, { once: true });
    script.addEventListener(
      "error",
      () => rejectWithMessage("Failed to load Google Maps script."),
      { once: true },
    );

    document.head.appendChild(script);
  });

  return scopedWindow.__googleMapsScriptPromise;
}

export default function GoogleMapCenterPicker({
  apiKey,
  center,
  onCenterChange,
  zoom = 16,
}: GoogleMapCenterPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GoogleMapsMap | null>(null);
  const onCenterChangeRef = useRef(onCenterChange);
  const latestCenterRef = useRef(center);

  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onCenterChangeRef.current = onCenterChange;
  }, [onCenterChange]);

  useEffect(() => {
    latestCenterRef.current = center;
  }, [center]);

  useEffect(() => {
    let isCancelled = false;
    let idleListener: GoogleMapsListener | null = null;

    const initializeMap = async () => {
      if (!apiKey) {
        setError(
          "Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable the map picker.",
        );
        setIsInitializing(false);
        return;
      }

      setIsInitializing(true);
      setError(null);

      try {
        const googleMaps = await loadGoogleMaps(apiKey);

        if (isCancelled || !mapContainerRef.current) {
          return;
        }

        const map = new googleMaps.maps.Map(mapContainerRef.current, {
          center: latestCenterRef.current,
          zoom,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          mapTypeControl: false,
          clickableIcons: false,
          gestureHandling: "greedy",
        });

        mapRef.current = map;

        idleListener = map.addListener("idle", () => {
          const mapCenter = map.getCenter();
          if (!mapCenter) {
            return;
          }

          onCenterChangeRef.current({
            lat: mapCenter.lat(),
            lng: mapCenter.lng(),
          });
        });
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to initialize Google Maps.";
        setError(message);
      } finally {
        if (!isCancelled) {
          setIsInitializing(false);
        }
      }
    };

    initializeMap();

    return () => {
      isCancelled = true;
      if (idleListener) {
        idleListener.remove();
      }
      mapRef.current = null;
    };
  }, [apiKey, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const targetCenter: MapCoordinates = {
      lat: center.lat,
      lng: center.lng,
    };

    const currentCenter = map.getCenter();
    if (!currentCenter) {
      map.setCenter(targetCenter);
      return;
    }

    const latDiff = Math.abs(currentCenter.lat() - targetCenter.lat);
    const lngDiff = Math.abs(currentCenter.lng() - targetCenter.lng);
    if (latDiff > 0.000001 || lngDiff > 0.000001) {
      map.panTo(targetCenter);
    }
  }, [center.lat, center.lng]);

  return (
    <div className="space-y-2">
      <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
        <div ref={mapContainerRef} className="h-full w-full" />

        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
          <MapPin
            size={38}
            className="text-red-600 drop-shadow-lg"
            fill="currentColor"
            strokeWidth={1.5}
          />
        </div>

        {isInitializing && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/75">
            <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm">
              <Loader2 size={16} className="animate-spin text-accent" />
              Loading map...
            </div>
          </div>
        )}
      </div>

      {error ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          {error}
        </p>
      ) : (
        <p className="text-xs text-gray-500">
          Move the map. The center pin is saved as the store coordinates.
        </p>
      )}
    </div>
  );
}
