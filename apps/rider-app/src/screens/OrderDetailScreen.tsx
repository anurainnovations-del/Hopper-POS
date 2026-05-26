import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Navigation,
} from "lucide-react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import Geolocation from "@react-native-community/geolocation";
import { OrderStatus } from "@hopper/types";
import { supabase } from "@/lib/supabase";
import { useRiderAvailability } from "@/contexts/RiderAvailabilityContext";
import {
  riderMapService,
  type DeliveryRouteData,
  type LatLng,
  type RouteSegmentPolylines,
} from "@/services/riderMap.service";
import type { MainStackParamList } from "../navigation/types";

async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS !== "android") {
    return true;
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: "Location access",
      message: "Allow rider location access to show live delivery routes.",
      buttonPositive: "Allow",
      buttonNegative: "Deny",
    },
  );

  return result === PermissionsAndroid.RESULTS.GRANTED;
}

type Props = NativeStackScreenProps<MainStackParamList, "OrderDetail">;

const phpCurrencyFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type RiderOrderDetail = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  deliveryAddress: string;
  storeName: string;
  riderAccepted: boolean;
  pickedUpAt: string | null;
};

const ORDER_DETAIL_SELECT =
  "id, order_number, status, total_amount, created_at, delivery_address, rider_accepted, picked_up_at, store:stores(name)";

type LoadOrderOptions = {
  showLoader?: boolean;
  showErrorAlert?: boolean;
};

function formatStoreName(rawStore: unknown): string {
  if (!rawStore || typeof rawStore !== "object") {
    return "Store unavailable";
  }

  const store = rawStore as { name?: unknown };
  if (typeof store.name !== "string") {
    return "Store unavailable";
  }

  const trimmedName = store.name.trim();
  return trimmedName.length > 0 ? trimmedName : "Store unavailable";
}

function formatDeliveryAddress(rawAddress: unknown): string {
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
}

function formatAmount(value: number): string {
  return phpCurrencyFormatter.format(value);
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Just now";

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function mapOrderRow(row: any): RiderOrderDetail {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number || row.id),
    status: String(row.status || OrderStatus.PENDING),
    totalAmount: Number(row.total_amount || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    deliveryAddress: formatDeliveryAddress(row.delivery_address),
    storeName: formatStoreName(row.store),
    riderAccepted: Boolean(row.rider_accepted),
    pickedUpAt: row.picked_up_at ? String(row.picked_up_at) : null,
  };
}

export function OrderDetailScreen({ route, navigation }: Props) {
  const { orderId } = route.params;
  const { acceptOrder, refreshAssignedOrders } = useRiderAvailability();
  const mapRef = useRef<MapView | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  const [order, setOrder] = useState<RiderOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mapLoading, setMapLoading] = useState(true);
  const [riderLocation, setRiderLocation] = useState<LatLng | null>(null);
  const [routeData, setRouteData] = useState<DeliveryRouteData | null>(null);
  const [routePolylines, setRoutePolylines] = useState<RouteSegmentPolylines>({
    toStore: [],
    toDropoff: [],
  });

  const loadOrder = useCallback(
    async (options: LoadOrderOptions = {}) => {
      const { showLoader = true, showErrorAlert = true } = options;

      if (showLoader) {
        setLoading(true);
      }

      try {
        const { data, error } = await supabase
          .from("orders")
          .select(ORDER_DETAIL_SELECT)
          .eq("id", orderId)
          .single();

        if (error) throw error;
        setOrder(data ? mapOrderRow(data) : null);
      } catch (error: any) {
        console.error("Failed to load order details:", error);

        if (showErrorAlert) {
          Alert.alert(
            "Unable to load order",
            error?.message || "Please try again.",
          );
        }

        if (showLoader) {
          setOrder(null);
        }
      } finally {
        if (showLoader) {
          setLoading(false);
        }
      }
    },
    [orderId],
  );

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    const channel = supabase
      .channel(`order-detail-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        () => {
          void loadOrder({ showLoader: false, showErrorAlert: false });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        () => {
          setOrder(null);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadOrder, orderId]);

  useEffect(() => {
    let watchId: number | null = null;
    let isMounted = true;

    const startTrackingLocation = async () => {
      const permissionGranted = await requestLocationPermission();
      if (!permissionGranted) {
        if (isMounted) {
          setMapLoading(false);
        }
        return;
      }

      Geolocation.getCurrentPosition(
        (currentLocation) => {
          if (!isMounted) {
            return;
          }

          setRiderLocation({
            latitude: currentLocation.coords.latitude,
            longitude: currentLocation.coords.longitude,
          });
        },
        (error) => {
          console.error("Failed to get current rider location:", error);
          if (isMounted) {
            setMapLoading(false);
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 10000,
        },
      );

      watchId = Geolocation.watchPosition(
        (position) => {
          if (!isMounted) {
            return;
          }

          setRiderLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          console.error("Failed to watch rider location:", error);
        },
        {
          enableHighAccuracy: true,
          distanceFilter: 10,
          interval: 5000,
          fastestInterval: 2000,
        },
      );
    };

    startTrackingLocation().catch((error) => {
      console.error("Failed to initialize rider location tracking:", error);
      if (isMounted) {
        setMapLoading(false);
      }
    });

    return () => {
      isMounted = false;
      if (watchId !== null) {
        Geolocation.clearWatch(watchId);
      }
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadRouteData = async () => {
      setMapLoading(true);
      const result = await riderMapService.getRouteDataForOrder(orderId);

      if (!isMounted) {
        return;
      }

      if (!result.success || !result.data) {
        setRouteData(null);
        setRoutePolylines({ toStore: [], toDropoff: [] });
        setMapLoading(false);
        return;
      }

      setRouteData(result.data);
      setMapLoading(false);
    };

    void loadRouteData();

    return () => {
      isMounted = false;
    };
  }, [orderId]);

  useEffect(() => {
    let isMounted = true;
    const timeoutId = setTimeout(async () => {
      if (!riderLocation || !routeData) {
        return;
      }

      const result = await riderMapService.getSegmentedDirectionsPolylines(
        riderLocation,
        routeData,
      );

      if (!isMounted || !result.data) {
        return;
      }

      setRoutePolylines(result.data);
    }, 400);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [riderLocation, routeData]);

  useEffect(() => {
    if (!mapRef.current || !riderLocation || !routeData || !isMapReady) {
      return;
    }

    const timeoutId = setTimeout(() => {
      mapRef.current?.fitToCoordinates(
        [riderLocation, routeData.storeLocation, routeData.dropoffLocation],
        {
          edgePadding: {
            top: 90,
            right: 40,
            bottom: 90,
            left: 40,
          },
          animated: true,
        },
      );
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [isMapReady, riderLocation, routeData]);

  const actionState = useMemo(() => {
    if (!order) {
      return {
        label: "Order Unavailable",
        disabled: true,
        mode: "none" as const,
      };
    }

    if (!order.riderAccepted) {
      return {
        label: "Accept Order",
        disabled: false,
        mode: "accept" as const,
      };
    }

    const normalized = order.status.toUpperCase();
    const isFinalized =
      normalized === OrderStatus.DELIVERED ||
      normalized === OrderStatus.COMPLETED;

    if (isFinalized) {
      return {
        label: "Order Completed",
        disabled: true,
        mode: "none" as const,
      };
    }

    if (normalized === OrderStatus.PICKED_UP || Boolean(order.pickedUpAt)) {
      return {
        label: "Mark as Delivered",
        disabled: false,
        mode: "complete" as const,
      };
    }

    if (normalized !== OrderStatus.READY) {
      return {
        label: "Waiting for READY",
        disabled: true,
        mode: "none" as const,
      };
    }

    return {
      label: "Mark as Picked Up",
      disabled: false,
      mode: "picked_up" as const,
    };
  }, [order]);

  const handlePrimaryAction = useCallback(async () => {
    if (!order || actionState.mode === "none") {
      return;
    }

    setSubmitting(true);
    try {
      if (actionState.mode === "accept") {
        const result = await acceptOrder(order.id);
        if (!result.success) {
          throw new Error(result.error || "Failed to accept order.");
        }

        setOrder((prev) =>
          prev
            ? {
                ...prev,
                riderAccepted: true,
              }
            : prev,
        );
      }

      if (actionState.mode === "picked_up") {
        const pickedUpAt = new Date().toISOString();
        const { data, error } = await supabase
          .from("orders")
          .update({
            status: OrderStatus.PICKED_UP,
            picked_up_at: pickedUpAt,
            rider_accepted: true,
          })
          .eq("id", order.id)
          .eq("status", OrderStatus.READY)
          .eq("rider_accepted", true)
          .select(ORDER_DETAIL_SELECT)
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          throw new Error(
            "Order must be READY before marking it as picked up.",
          );
        }
        if (data) {
          setOrder(mapOrderRow(data));
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        const { data: notificationData, error: notificationError } =
          await supabase.functions.invoke("bright-task", {
            body: {
              orderId: order.id,
              status: OrderStatus.PICKED_UP,
            },
            headers: session?.access_token
              ? { Authorization: `Bearer ${session.access_token}` }
              : undefined,
          });

        if (notificationError) {
          console.warn(
            "Failed to trigger picked-up push notification:",
            notificationError,
          );
        } else if (
          notificationData &&
          typeof notificationData === "object" &&
          "sent" in notificationData &&
          (notificationData as { sent?: boolean }).sent === false
        ) {
          const payload = notificationData as { reason?: string };
          console.warn(
            "Picked-up push notification not sent:",
            payload.reason || "unknown_reason",
            notificationData,
          );
        }
      }

      if (actionState.mode === "complete") {
        const completedAt = new Date().toISOString();
        const { data, error } = await supabase
          .from("orders")
          .update({
            status: OrderStatus.COMPLETED,
            delivered_at: completedAt,
            completed_at: completedAt,
            rider_accepted: true,
          })
          .eq("id", order.id)
          .eq("status", OrderStatus.PICKED_UP)
          .eq("rider_accepted", true)
          .select(ORDER_DETAIL_SELECT)
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          throw new Error(
            "Order must be PICKED_UP before marking it as delivered.",
          );
        }

        setOrder(mapOrderRow(data));

        const {
          data: { session },
        } = await supabase.auth.getSession();

        const { data: notificationData, error: notificationError } =
          await supabase.functions.invoke("bright-task", {
            body: {
              orderId: order.id,
              status: OrderStatus.COMPLETED,
            },
            headers: session?.access_token
              ? { Authorization: `Bearer ${session.access_token}` }
              : undefined,
          });

        if (notificationError) {
          console.warn(
            "Failed to trigger delivered push notification:",
            notificationError,
          );
        } else if (
          notificationData &&
          typeof notificationData === "object" &&
          "sent" in notificationData &&
          (notificationData as { sent?: boolean }).sent === false
        ) {
          const payload = notificationData as { reason?: string };
          console.warn(
            "Delivered push notification not sent:",
            payload.reason || "unknown_reason",
            notificationData,
          );
        }
      }

      await refreshAssignedOrders();
    } catch (error: any) {
      console.error("Order action failed:", error);
      Alert.alert(
        "Action failed",
        error?.message || "Could not update the order. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }, [acceptOrder, actionState.mode, order, refreshAssignedOrders]);

  const handleOpenMaps = useCallback(async () => {
    if (!order?.deliveryAddress) {
      Alert.alert("Address missing", "No delivery address is available.");
      return;
    }

    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.deliveryAddress)}`;
    const canOpen = await Linking.canOpenURL(mapUrl);

    if (!canOpen) {
      Alert.alert("Cannot open maps", "No maps application is available.");
      return;
    }

    await Linking.openURL(mapUrl);
  }, [order?.deliveryAddress]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <ArrowLeft width={24} height={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          Order #{order?.orderNumber ?? "--"}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color="#111827" />
          <Text style={styles.helperText}>Loading order details...</Text>
        </View>
      ) : !order ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyTitle}>Order not available</Text>
          <Text style={styles.helperText}>
            This order may no longer be assigned to your account.
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => void loadOrder()}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.container}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.mapContainer}>
              {mapLoading ? (
                <View style={styles.mapCenteredState}>
                  <ActivityIndicator size="small" color="#111827" />
                  <Text style={styles.mapSubText}>Loading route map...</Text>
                </View>
              ) : !riderLocation || !routeData ? (
                <View style={styles.mapCenteredState}>
                  <Text style={styles.mapText}>Delivery Route</Text>
                  <Text style={styles.mapSubText}>{order.deliveryAddress}</Text>
                </View>
              ) : (
                <MapView
                  ref={mapRef}
                  style={styles.mapView}
                  provider={PROVIDER_GOOGLE}
                  showsUserLocation
                  loadingEnabled
                  onMapReady={() => setIsMapReady(true)}
                >
                  <Marker
                    coordinate={routeData.storeLocation}
                    title="Store"
                    description={routeData.storeAddressText}
                    pinColor="#F59E0B"
                  />
                  <Marker
                    coordinate={routeData.dropoffLocation}
                    title="Dropoff"
                    description={routeData.dropoffAddressText}
                    pinColor="#EF4444"
                  />
                  {routePolylines.toStore.length >= 2 ? (
                    <Polyline
                      coordinates={routePolylines.toStore}
                      strokeWidth={5}
                      strokeColor="#F59E0B"
                    />
                  ) : null}
                  {routePolylines.toDropoff.length >= 2 ? (
                    <Polyline
                      coordinates={routePolylines.toDropoff}
                      strokeWidth={5}
                      strokeColor="#EF4444"
                    />
                  ) : null}
                </MapView>
              )}

              <TouchableOpacity
                style={styles.mapActionBtn}
                onPress={() => void handleOpenMaps()}
              >
                <Navigation width={16} height={16} color="#111827" />
                <Text style={styles.mapActionText}>Open in Maps</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.row}>
                <View style={styles.iconContainer}>
                  <MapPin width={18} height={18} color="#6B7280" />
                </View>
                <View style={styles.rowDetails}>
                  <Text style={styles.rowTitle}>Dropoff Location</Text>
                  <Text style={styles.rowSubtitle}>
                    {order.deliveryAddress}
                  </Text>
                </View>
              </View>

              <View style={styles.separator} />

              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Store</Text>
                <Text style={styles.metaValueWrap}>{order.storeName}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Requested</Text>
                <Text style={styles.metaValue}>
                  {formatTime(order.createdAt)}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Status</Text>
                <Text style={styles.metaValue}>
                  {formatStatusLabel(order.status)}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Accepted</Text>
                <Text style={styles.metaValue}>
                  {order.riderAccepted ? "Yes" : "No"}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Order Summary</Text>
            <View style={styles.summaryCard}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Order Number</Text>
                <Text style={styles.metaValue}>#{order.orderNumber}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Expected Payout</Text>
                <Text style={styles.payoutAmount}>
                  {formatAmount(order.totalAmount)}
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.bottomAction}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                (submitting || actionState.disabled) &&
                  styles.actionBtnDisabled,
              ]}
              onPress={() => void handlePrimaryAction()}
              disabled={submitting || actionState.disabled}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <CheckCircle2 width={20} height={20} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>{actionState.label}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F9FAFB" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#111827" },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#111827" },
  helperText: { fontSize: 14, color: "#6B7280", textAlign: "center" },
  retryBtn: {
    marginTop: 6,
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  retryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  container: { flexGrow: 1, paddingBottom: 110 },
  mapContainer: {
    margin: 20,
    borderRadius: 18,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
    minHeight: 250,
    position: "relative",
  },
  mapView: {
    width: "100%",
    height: 250,
  },
  mapCenteredState: {
    minHeight: 250,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  mapText: { fontSize: 16, fontWeight: "700", color: "#374151" },
  mapSubText: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 18,
    textAlign: "center",
  },
  mapActionBtn: {
    position: "absolute",
    bottom: 12,
    left: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  mapActionText: { fontSize: 13, fontWeight: "700", color: "#111827" },
  infoCard: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    borderRadius: 18,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  row: { flexDirection: "row", alignItems: "flex-start" },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  rowDetails: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: "700", color: "#111827" },
  rowSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
    lineHeight: 18,
  },
  separator: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginVertical: 14,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  metaLabel: { fontSize: 14, color: "#6B7280", fontWeight: "600" },
  metaValue: { fontSize: 14, color: "#111827", fontWeight: "700" },
  metaValueWrap: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "700",
    textAlign: "right",
    marginLeft: 12,
    flexShrink: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 12,
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    borderRadius: 18,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  payoutAmount: { fontSize: 18, fontWeight: "800", color: "#059669" },
  bottomAction: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingBottom: 34,
  },
  actionBtn: {
    backgroundColor: "#111827",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 14,
    gap: 8,
  },
  actionBtnDisabled: {
    opacity: 0.55,
  },
  actionBtnText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
});
