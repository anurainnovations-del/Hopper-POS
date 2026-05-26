import { supabase } from "@/lib/supabase";
import type { DeliveryAddressDraft } from "@/navigation/types";

type DeliveryAddressRow = {
  id: string;
  user_id: string;
  coordinates: string;
  placeAddress: string;
  streetHouseNumber: string;
  floorUnitRoom: string | null;
  deliveryInstructions: string | null;
  is_selected: boolean;
  createdAt: string;
};

export interface DeliveryAddressInput {
  latitude: number;
  longitude: number;
  placeAddress: string;
  streetHouseNumber: string;
  floorUnitRoom?: string;
  deliveryInstructions?: string;
}

export interface DeliveryAddressListResult {
  success: boolean;
  error?: string;
  data?: {
    addresses: DeliveryAddressDraft[];
    selectedAddressId: string | null;
  };
}

export interface DeliveryAddressMutationResult {
  success: boolean;
  error?: string;
  data?: DeliveryAddressDraft;
}

function formatUnknownError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unknown delivery address error.";
}

function toPostgresPoint(longitude: number, latitude: number): string {
  return `(${longitude},${latitude})`;
}

function parsePostgresPoint(value: string): {
  longitude: number;
  latitude: number;
} {
  const normalized = value.replace(/[()\s]/g, "");
  const [longitudeRaw, latitudeRaw] = normalized.split(",");

  const longitude = Number(longitudeRaw);
  const latitude = Number(latitudeRaw);

  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return { longitude: 0, latitude: 0 };
  }

  return { longitude, latitude };
}

function mapRowToDraft(row: DeliveryAddressRow): DeliveryAddressDraft {
  const parsedPoint = parsePostgresPoint(row.coordinates);

  return {
    id: row.id,
    latitude: parsedPoint.latitude,
    longitude: parsedPoint.longitude,
    placeAddress: row.placeAddress,
    streetHouseNumber: row.streetHouseNumber,
    floorUnitRoom: row.floorUnitRoom || "",
    deliveryInstructions: row.deliveryInstructions || "",
    createdAt: row.createdAt,
  };
}

export const deliveryAddressService = {
  async getUserDeliveryAddresses(
    userId: string,
  ): Promise<DeliveryAddressListResult> {
    try {
      const { data, error } = await supabase
        .from("delivery_addresses")
        .select(
          'id, user_id, coordinates, "placeAddress", "streetHouseNumber", "floorUnitRoom", "deliveryInstructions", is_selected, "createdAt"',
        )
        .eq("user_id", userId)
        .order("createdAt", { ascending: false });

      if (error) {
        throw error;
      }

      const rows = (data || []) as DeliveryAddressRow[];

      return {
        success: true,
        data: {
          addresses: rows.map(mapRowToDraft),
          selectedAddressId:
            rows.find((row) => row.is_selected)?.id || rows[0]?.id || null,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },

  async createDeliveryAddress(
    userId: string,
    input: DeliveryAddressInput,
  ): Promise<DeliveryAddressMutationResult> {
    try {
      const { data, error } = await supabase
        .from("delivery_addresses")
        .insert({
          user_id: userId,
          coordinates: toPostgresPoint(input.longitude, input.latitude),
          placeAddress: input.placeAddress,
          streetHouseNumber: input.streetHouseNumber,
          floorUnitRoom: input.floorUnitRoom?.trim() || null,
          deliveryInstructions: input.deliveryInstructions?.trim() || null,
        })
        .select(
          'id, user_id, coordinates, "placeAddress", "streetHouseNumber", "floorUnitRoom", "deliveryInstructions", is_selected, "createdAt"',
        )
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: mapRowToDraft(data as DeliveryAddressRow),
      };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },

  async updateDeliveryAddress(
    userId: string,
    addressId: string,
    input: DeliveryAddressInput,
  ): Promise<DeliveryAddressMutationResult> {
    try {
      const { data, error } = await supabase
        .from("delivery_addresses")
        .update({
          coordinates: toPostgresPoint(input.longitude, input.latitude),
          placeAddress: input.placeAddress,
          streetHouseNumber: input.streetHouseNumber,
          floorUnitRoom: input.floorUnitRoom?.trim() || null,
          deliveryInstructions: input.deliveryInstructions?.trim() || null,
        })
        .eq("id", addressId)
        .eq("user_id", userId)
        .select(
          'id, user_id, coordinates, "placeAddress", "streetHouseNumber", "floorUnitRoom", "deliveryInstructions", is_selected, "createdAt"',
        )
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: mapRowToDraft(data as DeliveryAddressRow),
      };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },

  async deleteDeliveryAddress(
    userId: string,
    addressId: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from("delivery_addresses")
        .delete()
        .eq("id", addressId)
        .eq("user_id", userId);

      if (error) {
        throw error;
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },

  async selectDeliveryAddress(
    userId: string,
    addressId: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from("delivery_addresses")
        .update({ is_selected: true })
        .eq("id", addressId)
        .eq("user_id", userId);

      if (error) {
        throw error;
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: formatUnknownError(error),
      };
    }
  },
};
