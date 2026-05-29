import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";

// react-native-maps requires native code — not available in Expo Go.
const isExpoGo = Constants.appOwnership === "expo";
let MapView: any = null;
let Marker: any = null;
let Polyline: any = null;
let PROVIDER_GOOGLE: any = undefined;
if (!isExpoGo) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
  Polyline = maps.Polyline;
  PROVIDER_GOOGLE = maps.PROVIDER_GOOGLE;
}
import Geolocation from "@react-native-community/geolocation";
import { OrderCard } from "@/components/OrderCard";
import { useRiderAvailability } from "@/contexts/RiderAvailabilityContext";
import {
  riderMapService,
  type DeliveryRouteData,
  type LatLng,
  type RouteSegmentPolylines,
} from "@/services/riderMap.service";

const phpCurrencyFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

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

function formatAmount(value: number) {
  return phpCurrencyFormatter.format(value);
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function MapScreen({ navigation }: any) {
  const { available, assignedOrders } = useRiderAvailability();
  const acceptedOrders = assignedOrders.filter((order) => order.riderAccepted);
  const mapRef = useRef<MapView | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  const latestAcceptedOrder = useMemo(() => {
    return [...acceptedOrders].sort(
      (left, right) =>
        new Date(right.createdAt).getTime() -
        new Date(left.createdAt).getTime(),
    )[0];
  }, [acceptedOrders]);

  const [riderLocation, setRiderLocation] = useState<LatLng | null>(null);
  const [routeData, setRouteData] = useState<DeliveryRouteData | null>(null);
  const [routePolylines, setRoutePolylines] = useState<RouteSegmentPolylines>({
    toStore: [],
    toDropoff: [],
  });
  const [mapLoading, setMapLoading] = useState(true);

  useEffect(() => {
    let watchId: number | null = null;
    let isMounted = true;

    const startTrackingLocation = async () => {
      const permissionGranted = await requestLocationPermission();
      if (!permissionGranted) {
        if (isMounted) {
          setMapLoading(false);
          Alert.alert(
            "Location required",
            "Enable location permission to view live delivery routes.",
          );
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
      if (!latestAcceptedOrder?.id) {
        setRouteData(null);
        setRoutePolylines({ toStore: [], toDropoff: [] });
        setMapLoading(false);
        return;
      }

      setMapLoading(true);
      const result = await riderMapService.getRouteDataForOrder(
        latestAcceptedOrder.id,
      );

      if (!isMounted) {
        return;
      }

      if (!result.success || !result.data) {
        setRouteData(null);
        setRoutePolylines({ toStore: [], toDropoff: [] });
        setMapLoading(false);
        Alert.alert(
          "Route unavailable",
          result.error || "Unable to load route endpoints.",
        );
        return;
      }

      setRouteData(result.data);
      setMapLoading(false);
    };

    loadRouteData();

    return () => {
      isMounted = false;
    };
  }, [latestAcceptedOrder?.id]);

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

    const points = [
      riderLocation,
      routeData.storeLocation,
      routeData.dropoffLocation,
    ];

    const timeoutId = setTimeout(() => {
      mapRef.current?.fitToCoordinates(points, {
        edgePadding: {
          top: 90,
          right: 40,
          bottom: 90,
          left: 40,
        },
        animated: true,
      });
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [isMapReady, riderLocation, routeData]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Active Deliveries</Text>
        <Text
          style={[
            styles.statusText,
            available ? styles.availableText : styles.unavailableText,
          ]}
        >
          {available ? "AVAILABLE" : "UNAVAILABLE"}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mapCard}>
          {mapLoading ? (
            <View style={styles.mapLoadingState}>
              <ActivityIndicator size="small" color="#111827" />
              <Text style={styles.mapLoadingText}>Loading route map...</Text>
            </View>
          ) : !latestAcceptedOrder || !riderLocation || !routeData ? (
            <View style={styles.mapEmptyState}>
              <Text style={styles.mapText}>No active route</Text>
              <Text style={styles.mapSubtext}>
                Accept a delivery to view rider-to-store-to-customer navigation.
              </Text>
            </View>
          ) : isExpoGo ? (
            <View style={styles.mapEmptyState}>
              <Text style={styles.mapText}>Map unavailable</Text>
              <Text style={styles.mapSubtext}>
                Maps require a development build.{"\n"}Run with Expo Dev Client to enable.
              </Text>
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
        </View>

        <View style={styles.listContainer}>
          <Text style={styles.sectionTitle}>
            Current Tasks ({acceptedOrders.length})
          </Text>
          {acceptedOrders.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {available
                  ? "No accepted tasks yet. Accept an order from Home."
                  : "No accepted deliveries right now."}
              </Text>
            </View>
          ) : (
            acceptedOrders.map((order) => (
              <OrderCard
                key={order.id}
                orderId={order.orderNumber}
                payout={formatAmount(order.totalAmount)}
                status={String(order.status)}
                customerAddress={order.deliveryAddress}
                requestedAt={formatTime(order.createdAt)}
                onPress={() =>
                  navigation.navigate("OrderDetail", { orderId: order.id })
                }
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F9FAFB" },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#111827" },
  statusText: { fontSize: 12, fontWeight: "700" },
  availableText: { color: "#059669" },
  unavailableText: { color: "#6B7280" },
  container: { flexGrow: 1, paddingBottom: 100 },
  mapCard: {
    height: 280,
    margin: 16,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },
  mapView: {
    width: "100%",
    height: "100%",
  },
  mapLoadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  mapLoadingText: { fontSize: 13, color: "#4B5563", fontWeight: "600" },
  mapEmptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  mapText: { fontSize: 20, fontWeight: "700", color: "#6B7280" },
  mapSubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
  },
  listContainer: { padding: 20 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  emptyContainer: {
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
});
