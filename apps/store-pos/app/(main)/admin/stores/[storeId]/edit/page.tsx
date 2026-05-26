"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  LocateFixed,
  MapPin,
  Plus,
  Save,
  Store as StoreIcon,
  Tag,
  X,
  XCircle,
} from "lucide-react";
import type { StoreCategory } from "@hopper/types";
import ImagePicker from "@/components/ImagePicker";
import GoogleMapCenterPicker, {
  type MapCoordinates,
} from "@/components/GoogleMapCenterPicker";
import { usePermission, PagePermissions } from "@/contexts/PermissionContext";
import { uploadStoreImage } from "@/services/storeService";
import { supabase } from "@/utils/supabase/client";

const DEFAULT_CENTER: MapCoordinates = {
  lat: 8.483191276624154,
  lng: 124.64452111058534,
};

interface StoreCategoryRelation {
  category_id: number;
}

interface StoreEditRow {
  id: string;
  name: string;
  address: string;
  is_active: boolean;
  image_url: string | null;
  coordinates: unknown;
  store_category_relations?: StoreCategoryRelation[];
}

function toPostgresPoint(longitude: number, latitude: number): string {
  return `(${longitude},${latitude})`;
}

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

function isValidCoordinates(
  value: MapCoordinates | null,
): value is MapCoordinates {
  if (!value) {
    return false;
  }

  return (
    Number.isFinite(value.lat) &&
    Number.isFinite(value.lng) &&
    value.lat >= -90 &&
    value.lat <= 90 &&
    value.lng >= -180 &&
    value.lng <= 180
  );
}

function parseCoordinates(value: unknown): MapCoordinates | null {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    const pointMatch = value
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

    const parsed: MapCoordinates = { lat: y, lng: x };
    return isValidCoordinates(parsed) ? parsed : null;
  }

  if (Array.isArray(value) && value.length >= 2) {
    const x = toFiniteNumber(value[0]);
    const y = toFiniteNumber(value[1]);
    if (x === null || y === null) {
      return null;
    }

    const parsed: MapCoordinates = { lat: y, lng: x };
    return isValidCoordinates(parsed) ? parsed : null;
  }

  if (typeof value === "object") {
    const recordValue = value as Record<string, unknown>;

    const x = toFiniteNumber(recordValue.x);
    const y = toFiniteNumber(recordValue.y);
    if (x !== null && y !== null) {
      const parsed: MapCoordinates = { lat: y, lng: x };
      return isValidCoordinates(parsed) ? parsed : null;
    }

    const lat = toFiniteNumber(recordValue.lat);
    const lng = toFiniteNumber(recordValue.lng);
    if (lat !== null && lng !== null) {
      const parsed: MapCoordinates = { lat, lng };
      return isValidCoordinates(parsed) ? parsed : null;
    }
  }

  return null;
}

function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export default function EditStorePage() {
  const router = useRouter();
  const params = useParams<{ storeId: string }>();
  const storeId = params?.storeId;

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);

  const [mapCenter, setMapCenter] = useState<MapCoordinates>(DEFAULT_CENTER);
  const [isLocating, setIsLocating] = useState(false);
  const [isLoadingStore, setIsLoadingStore] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { hasPermission, loading: permissionLoading } = usePermission();
  const hasViewPermission = hasPermission("view", PagePermissions.STORES);
  const hasEditPermission = hasPermission("edit", PagePermissions.STORES);

  const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

  useEffect(() => {
    if (!storeId) {
      setError("Invalid store id.");
      setIsLoadingStore(false);
      return;
    }

    const loadInitialData = async () => {
      setIsLoadingStore(true);
      setError(null);

      const [categoriesResult, storeResult] = await Promise.all([
        supabase
          .from("store_categories")
          .select("id, name, created_at, updated_at")
          .order("name"),
        supabase
          .from("stores")
          .select(
            "id, name, address, is_active, image_url, coordinates, store_category_relations(category_id)",
          )
          .eq("id", storeId)
          .single(),
      ]);

      if (categoriesResult.data) {
        setCategories(categoriesResult.data as StoreCategory[]);
      }

      if (storeResult.error || !storeResult.data) {
        setError(storeResult.error?.message || "Store not found.");
        setIsLoadingStore(false);
        return;
      }

      const storeData = storeResult.data as unknown as StoreEditRow;

      setName(storeData.name || "");
      setAddress(storeData.address || "");
      setIsActive(Boolean(storeData.is_active));
      setImageUrl(storeData.image_url || null);
      setSelectedImage(null);
      setCategoryIds(
        Array.isArray(storeData.store_category_relations)
          ? storeData.store_category_relations.map(
              (relation) => relation.category_id,
            )
          : [],
      );

      const parsedCoordinates = parseCoordinates(storeData.coordinates);
      if (parsedCoordinates) {
        setMapCenter(parsedCoordinates);
      } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setMapCenter({
              lat: roundCoordinate(position.coords.latitude),
              lng: roundCoordinate(position.coords.longitude),
            });
          },
          () => {
            setMapCenter(DEFAULT_CENTER);
          },
          {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 120000,
          },
        );
      } else {
        setMapCenter(DEFAULT_CENTER);
      }

      setIsLoadingStore(false);
    };

    void loadInitialData();
  }, [storeId]);

  const isCoordinatesValid = useMemo(() => {
    const isLatitudeValid =
      Number.isFinite(mapCenter.lat) &&
      mapCenter.lat >= -90 &&
      mapCenter.lat <= 90;
    const isLongitudeValid =
      Number.isFinite(mapCenter.lng) &&
      mapCenter.lng >= -180 &&
      mapCenter.lng <= 180;
    return isLatitudeValid && isLongitudeValid;
  }, [mapCenter.lat, mapCenter.lng]);

  const handleCenterChange = useCallback((nextCenter: MapCoordinates) => {
    const rounded = {
      lat: roundCoordinate(nextCenter.lat),
      lng: roundCoordinate(nextCenter.lng),
    };

    setMapCenter((current) => {
      const latDiff = Math.abs(current.lat - rounded.lat);
      const lngDiff = Math.abs(current.lng - rounded.lng);
      if (latDiff < 0.000001 && lngDiff < 0.000001) {
        return current;
      }

      return rounded;
    });
  }, []);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setMapCenter({
          lat: roundCoordinate(position.coords.latitude),
          lng: roundCoordinate(position.coords.longitude),
        });
        setIsLocating(false);
      },
      () => {
        setError(
          "Unable to get your current location. Please choose the location manually.",
        );
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  };

  const handleCoordinateInput = (axis: "lat" | "lng", value: string) => {
    if (value.trim().length === 0) {
      return;
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return;
    }

    if (axis === "lat") {
      setMapCenter((current) => ({
        ...current,
        lat: roundCoordinate(clamp(parsed, -90, 90)),
      }));
      return;
    }

    setMapCenter((current) => ({
      ...current,
      lng: roundCoordinate(clamp(parsed, -180, 180)),
    }));
  };

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      return;
    }

    const { data, error: categoryError } = await supabase
      .from("store_categories")
      .insert({ name: trimmed })
      .select()
      .single();

    if (categoryError) {
      setError(`Failed to create category: ${categoryError.message}`);
      return;
    }

    const created = data as StoreCategory;
    setCategories((previous) =>
      [...previous, created].sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? ""),
      ),
    );
    setCategoryIds((previous) => [...previous, created.id]);
    setNewCategoryName("");
    setShowNewCategory(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!storeId) {
      setError("Invalid store id.");
      return;
    }

    if (!name.trim()) {
      setError("Store name is required.");
      return;
    }

    if (!address.trim()) {
      setError("Location address is required.");
      return;
    }

    if (!isCoordinatesValid) {
      setError("Please set a valid map location before saving.");
      return;
    }

    setLoading(true);

    try {
      let finalImageUrl = imageUrl;
      if (selectedImage) {
        const uploadResult = await uploadStoreImage(selectedImage);
        if (!uploadResult.success) {
          throw new Error(uploadResult.error || "Failed to upload image");
        }
        finalImageUrl = uploadResult.data || null;
      }

      const storeData = {
        name: name.trim(),
        address: address.trim(),
        is_active: isActive,
        image_url: finalImageUrl,
        coordinates: toPostgresPoint(mapCenter.lng, mapCenter.lat),
      };

      const { error: saveError } = await supabase
        .from("stores")
        .update(storeData)
        .eq("id", storeId);

      if (saveError) {
        throw saveError;
      }

      const { error: deleteRelationsError } = await supabase
        .from("store_category_relations")
        .delete()
        .eq("store_id", storeId);

      if (deleteRelationsError) {
        throw deleteRelationsError;
      }

      if (categoryIds.length > 0) {
        const relations = categoryIds.map((categoryId) => ({
          store_id: storeId,
          category_id: categoryId,
        }));
        const { error: relationError } = await supabase
          .from("store_category_relations")
          .insert(relations);

        if (relationError) {
          throw relationError;
        }
      }

      router.push("/admin/stores");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save store.");
    } finally {
      setLoading(false);
    }
  };

  if (permissionLoading || isLoadingStore) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!hasViewPermission || !hasEditPermission) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center">
        <XCircle size={48} className="text-red-400 mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
        <p className="text-sm text-gray-500">
          You do not have permission to edit stores.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-screen-2xl mx-auto p-6 h-full flex flex-col">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/stores")}
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Edit Store
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Update store details and exact map coordinates.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(360px,480px)] gap-6"
      >
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
            {error && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <StoreIcon size={14} className="text-gray-400" />
                Store Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                placeholder="e.g. Pedro's Downtown"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-accent focus:ring-2 focus:ring-accent/10 outline-none transition-all"
              />
            </div>

            <div className="space-y-1.5 flex flex-col items-center">
              <label className="text-sm font-semibold text-gray-700 flex items-center self-start gap-2">
                <StoreIcon size={14} className="text-gray-400" />
                Store Banner Photo
              </label>
              <ImagePicker
                currentImageUrl={imageUrl || undefined}
                onImageSelect={(file) => setSelectedImage(file)}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <MapPin size={14} className="text-gray-400" />
                Location Address
              </label>
              <textarea
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                required
                rows={3}
                placeholder="e.g. 123 Main St, Cebu City"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-accent focus:ring-2 focus:ring-accent/10 outline-none transition-all resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Tag size={14} className="text-gray-400" />
                Categories
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {categories.map((category) => {
                  const isSelected = categoryIds.includes(category.id);
                  return (
                    <button
                      type="button"
                      key={category.id}
                      onClick={() => {
                        setCategoryIds((previous) =>
                          isSelected
                            ? previous.filter((id) => id !== category.id)
                            : [...previous, category.id],
                        );
                      }}
                      className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                        isSelected
                          ? "bg-accent text-white border-accent"
                          : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {category.name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowNewCategory(true)}
                  className="px-3 py-1.5 rounded-full text-sm border border-dashed border-gray-300 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
                >
                  + New
                </button>
              </div>

              {showNewCategory && (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(event) => setNewCategoryName(event.target.value)}
                    placeholder="Category name"
                    className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-accent focus:ring-2 focus:ring-accent/10 outline-none text-sm"
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleCreateCategory();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleCreateCategory}
                    className="px-3 py-2 rounded-lg bg-accent text-white text-sm font-semibold flex items-center gap-1 hover:bg-black transition-colors"
                  >
                    <Plus size={14} />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewCategory(false)}
                    className="px-3 py-2 rounded-lg border border-gray-200 text-gray-500 text-sm hover:bg-gray-50 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <input
                type="checkbox"
                id="isActive"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="w-5 h-5 rounded border-gray-300 text-accent focus:ring-accent"
              />
              <label
                htmlFor="isActive"
                className="text-sm font-medium text-gray-700 cursor-pointer select-none"
              >
                Store is Active
              </label>
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={() => router.push("/admin/stores")}
              className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !isCoordinatesValid}
              className="px-5 py-2.5 rounded-xl bg-accent text-white font-bold hover:bg-black transition-colors shadow-lg shadow-accent/20 flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Save size={18} />
              )}
              Save Store
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Pick Store Coordinates
              </h2>
              <p className="text-xs text-gray-500">
                The center marker is the saved point for this store.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-60"
            >
              {isLocating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <LocateFixed size={14} />
              )}
              Use My Location
            </button>
          </div>

          {!mapsApiKey && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured. You can still
              set coordinates manually below.
            </div>
          )}

          <GoogleMapCenterPicker
            apiKey={mapsApiKey}
            center={mapCenter}
            onCenterChange={handleCenterChange}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Latitude (Y)
              </label>
              <input
                type="number"
                step="0.000001"
                value={mapCenter.lat}
                onChange={(event) =>
                  handleCoordinateInput("lat", event.target.value)
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Longitude (X)
              </label>
              <input
                type="number"
                step="0.000001"
                value={mapCenter.lng}
                onChange={(event) =>
                  handleCoordinateInput("lng", event.target.value)
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700">
            Saved point format: {toPostgresPoint(mapCenter.lng, mapCenter.lat)}
          </div>
        </div>
      </form>
    </div>
  );
}
