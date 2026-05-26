import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { OrderStatus, RiderStatus } from "@hopper/types";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

type ActionResult = {
  success: boolean;
  error?: string;
};

export type RiderAssignedOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  deliveryAddress: string;
  riderAccepted: boolean;
  isPendingOffer: boolean;
};

interface RiderAvailabilityContextValue {
  available: boolean;
  isLoading: boolean;
  isUpdatingAvailability: boolean;
  ordersLoading: boolean;
  assignedOrders: RiderAssignedOrder[];
  setAvailable: (next: boolean) => Promise<ActionResult>;
  acceptOrder: (orderId: string) => Promise<ActionResult>;
  declineOrder: (orderId: string) => Promise<ActionResult>;
  refreshAssignedOrders: () => Promise<void>;
}

const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "SEARCHING_RIDER" as OrderStatus,
  "ASSIGNED" as OrderStatus,
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.READY,
];

const ORDER_REFRESH_TIMEOUT_MS = 8000;

const RiderAvailabilityContext = createContext<
  RiderAvailabilityContextValue | undefined
>(undefined);

const formatDeliveryAddress = (rawAddress: unknown): string => {
  if (!rawAddress || typeof rawAddress !== "object") {
    return "Address unavailable";
  }

  const address = rawAddress as Record<string, unknown>;

  const fullAddress =
    typeof address.full_address === "string" ? address.full_address.trim() : "";
  if (fullAddress) return fullAddress;

  const parts = [
    typeof address.street === "string" ? address.street.trim() : "",
    typeof address.barangay === "string" ? address.barangay.trim() : "",
    typeof address.city === "string" ? address.city.trim() : "",
    typeof address.province === "string" ? address.province.trim() : "",
  ].filter((part) => part.length > 0);

  if (parts.length > 0) return parts.join(", ");

  return "Address unavailable";
};

const mapOrder = (row: any, riderId: string): RiderAssignedOrder => {
  const isPendingOffer =
    Boolean(row.pending_rider_id) && String(row.pending_rider_id) === riderId;
  const hasAssignedRider =
    Boolean(row.rider_id) && String(row.rider_id) === riderId;

  return {
    id: String(row.id),
    orderNumber: String(row.order_number || row.id),
    status: row.status as OrderStatus,
    totalAmount: Number(row.total_amount || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    deliveryAddress: formatDeliveryAddress(row.delivery_address),
    riderAccepted: hasAssignedRider || Boolean(row.rider_accepted),
    isPendingOffer,
  };
};

export function RiderAvailabilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [riderId, setRiderId] = useState<string | null>(null);
  const [available, setAvailableState] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [assignedOrders, setAssignedOrders] = useState<RiderAssignedOrder[]>(
    [],
  );

  useEffect(() => {
    let isMounted = true;

    const bootstrapAvailability = async () => {
      if (!user?.id) {
        if (isMounted) {
          setRiderId(null);
          setAvailableState(false);
          setAssignedOrders([]);
          setIsLoading(false);
        }
        return;
      }

      if (isMounted) setIsLoading(true);

      const { data, error } = await supabase
        .from("riders")
        .select("id, is_available")
        .eq("user_id", user.id)
        .single();

      if (!isMounted) return;

      if (error) {
        console.error("Failed to load rider availability:", error);
        setRiderId(null);
        setAvailableState(false);
      } else {
        setRiderId(String(data?.id || ""));
        setAvailableState(Boolean(data?.is_available));
      }

      setIsLoading(false);
    };

    void bootstrapAvailability();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const loadAssignedOrders = useCallback(
    async (showLoader: boolean) => {
      if (!riderId) {
        setAssignedOrders([]);
        if (showLoader) setOrdersLoading(false);
        return;
      }

      if (showLoader) setOrdersLoading(true);

      try {
        const queryPromise = supabase
          .from("orders")
          .select(
            "id, order_number, status, total_amount, created_at, delivery_address, rider_accepted, rider_id, pending_rider_id",
          )
          .eq("order_type", "DELIVERY")
          .or(`rider_id.eq.${riderId},pending_rider_id.eq.${riderId}`)
          .in("status", ACTIVE_ORDER_STATUSES)
          .order("created_at", { ascending: false });

        const timeoutPromise = new Promise<{ data: null; error: Error }>(
          (resolve) => {
            setTimeout(() => {
              resolve({
                data: null,
                error: new Error("Timed out while loading assigned orders."),
              });
            }, ORDER_REFRESH_TIMEOUT_MS);
          },
        );

        const { data, error } = (await Promise.race([
          queryPromise,
          timeoutPromise,
        ])) as any;

        if (error) throw error;
        setAssignedOrders(
          (data || []).map((row: any) => mapOrder(row, riderId)),
        );
      } catch (error) {
        console.error("Failed to load assigned rider orders:", error);
        setAssignedOrders([]);
      } finally {
        if (showLoader) setOrdersLoading(false);
      }
    },
    [riderId],
  );

  const refreshAssignedOrders = useCallback(async () => {
    await loadAssignedOrders(true);
  }, [loadAssignedOrders]);

  useEffect(() => {
    if (!riderId) {
      setAssignedOrders([]);
      setOrdersLoading(false);
      return;
    }

    void refreshAssignedOrders();

    const channel = supabase
      .channel(`rider-orders-${riderId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `pending_rider_id=eq.${riderId}`,
        },
        () => {
          void loadAssignedOrders(false);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `pending_rider_id=eq.${riderId}`,
        },
        () => {
          void loadAssignedOrders(false);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `rider_id=eq.${riderId}`,
        },
        () => {
          void loadAssignedOrders(false);
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void loadAssignedOrders(false);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadAssignedOrders, refreshAssignedOrders, riderId]);

  const setAvailable = useCallback(
    async (next: boolean): Promise<ActionResult> => {
      if (!riderId) {
        return { success: false, error: "Rider session is missing." };
      }

      setIsUpdatingAvailability(true);
      try {
        const { data: updatedRider, error } = await supabase
          .from("riders")
          .update({
            is_available: next,
            status: next ? RiderStatus.ONLINE : RiderStatus.OFFLINE,
          })
          .eq("id", riderId)
          .select("user_id")
          .single();

        if (error) throw error;
        if (!updatedRider) {
          throw new Error("Rider profile not found.");
        }

        setAvailableState(next);

        return { success: true };
      } catch (error: any) {
        console.error("Failed to update rider availability:", error);
        return {
          success: false,
          error: error?.message || "Failed to update rider availability.",
        };
      } finally {
        setIsUpdatingAvailability(false);
      }
    },
    [riderId],
  );

  const acceptOrder = useCallback(
    async (orderId: string): Promise<ActionResult> => {
      if (!riderId) {
        return { success: false, error: "Rider session is missing." };
      }

      try {
        const { data, error } = await supabase.rpc(
          "fn_accept_pending_order_offer",
          {
            p_order_id: orderId,
            p_rider_id: riderId,
          },
        );

        if (error) throw error;
        if (!data) {
          throw new Error(
            "This order offer is no longer available for acceptance.",
          );
        }

        setAvailableState(false);
        setAssignedOrders((prev) =>
          prev.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  riderAccepted: true,
                  isPendingOffer: false,
                  status: "ASSIGNED" as OrderStatus,
                }
              : order,
          ),
        );

        return { success: true };
      } catch (error: any) {
        console.error("Failed to accept order:", error);
        return {
          success: false,
          error: error?.message || "Failed to accept order.",
        };
      }
    },
    [riderId],
  );

  const declineOrder = useCallback(
    async (orderId: string): Promise<ActionResult> => {
      if (!riderId) {
        return { success: false, error: "Rider session is missing." };
      }

      try {
        const { data, error } = await supabase.rpc(
          "fn_decline_pending_order_offer",
          {
            p_order_id: orderId,
            p_rider_id: riderId,
          },
        );

        if (error) throw error;
        if (!data) {
          throw new Error("This order offer is no longer available.");
        }

        setAssignedOrders((prev) =>
          prev.filter((order) => order.id !== orderId),
        );
        return { success: true };
      } catch (error: any) {
        console.error("Failed to decline order offer:", error);
        return {
          success: false,
          error: error?.message || "Failed to decline order offer.",
        };
      }
    },
    [riderId],
  );

  const value = useMemo<RiderAvailabilityContextValue>(
    () => ({
      available,
      isLoading,
      isUpdatingAvailability,
      ordersLoading,
      assignedOrders,
      setAvailable,
      acceptOrder,
      declineOrder,
      refreshAssignedOrders,
    }),
    [
      acceptOrder,
      assignedOrders,
      available,
      isLoading,
      isUpdatingAvailability,
      ordersLoading,
      declineOrder,
      refreshAssignedOrders,
      setAvailable,
    ],
  );

  return (
    <RiderAvailabilityContext.Provider value={value}>
      {children}
    </RiderAvailabilityContext.Provider>
  );
}

export function useRiderAvailability() {
  const context = useContext(RiderAvailabilityContext);
  if (!context) {
    throw new Error(
      "useRiderAvailability must be used within a RiderAvailabilityProvider",
    );
  }
  return context;
}
