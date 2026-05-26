import type { Store } from "@hopper/types";
import {
  findNearestStore,
  getStoreCoordinates,
  type Coordinates,
} from "@/utils/geo";

const STORE_SELECTION_DEBUG_TAG = "[StoreSelectionDebug]";
const ENABLE_STORE_SELECTION_DEBUG_LOGS = false;

function debugStoreSelectionLog(
  message: string,
  meta?: Record<string, unknown>,
) {
  if (!__DEV__ || !ENABLE_STORE_SELECTION_DEBUG_LOGS) {
    return;
  }

  if (meta) {
    console.log(STORE_SELECTION_DEBUG_TAG, message, meta);
    return;
  }

  console.log(STORE_SELECTION_DEBUG_TAG, message);
}

export type StoreSelectionReason =
  | "nearest"
  | "alphabetical-fallback"
  | "no-stores";

export interface InitialStoreSelectionResult {
  selectedStore: Store | null;
  reason: StoreSelectionReason;
  distanceKm?: number;
}

export const storeSelectionService = {
  resolveInitialStore(params: {
    stores: Store[];
    userCoordinates?: Coordinates | null;
  }): InitialStoreSelectionResult {
    const { stores, userCoordinates } = params;

    debugStoreSelectionLog("Resolving initial store.", {
      storeCount: stores.length,
      hasUserCoordinates: !!userCoordinates,
      userCoordinates,
    });

    if (stores.length === 0) {
      debugStoreSelectionLog("No stores available for selection.");
      return {
        selectedStore: null,
        reason: "no-stores",
      };
    }

    if (userCoordinates) {
      const nearestStoreResult = findNearestStore(stores, userCoordinates);
      if (nearestStoreResult) {
        debugStoreSelectionLog("Using nearest store as initial selection.", {
          storeId: nearestStoreResult.store.id,
          storeName: nearestStoreResult.store.name,
          distanceKm: Number(nearestStoreResult.distanceKm.toFixed(3)),
        });

        return {
          selectedStore: nearestStoreResult.store,
          reason: "nearest",
          distanceKm: nearestStoreResult.distanceKm,
        };
      }

      const validCoordinateStoreIds: string[] = [];
      const invalidCoordinateStoreIds: string[] = [];

      for (const store of stores) {
        if (getStoreCoordinates(store)) {
          validCoordinateStoreIds.push(store.id);
        } else {
          invalidCoordinateStoreIds.push(store.id);
        }
      }

      debugStoreSelectionLog(
        "Nearest-store lookup found no valid store coordinates; using fallback.",
        {
          validCoordinateStoreCount: validCoordinateStoreIds.length,
          invalidCoordinateStoreCount: invalidCoordinateStoreIds.length,
          invalidCoordinateStoreIds: invalidCoordinateStoreIds.slice(0, 5),
        },
      );
    }

    debugStoreSelectionLog("Falling back to first store in sorted list.", {
      storeId: stores[0].id,
      storeName: stores[0].name,
    });

    return {
      selectedStore: stores[0],
      reason: "alphabetical-fallback",
    };
  },
};
