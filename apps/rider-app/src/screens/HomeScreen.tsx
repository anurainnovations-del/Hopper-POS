import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Activity } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/contexts/AuthContext";
import { useRiderAvailability } from "@/contexts/RiderAvailabilityContext";
import { OrderCard } from "@/components/OrderCard";
import type { MainStackParamList } from "@/navigation/types";

type MainNavigationProp = NativeStackNavigationProp<MainStackParamList>;

const phpCurrencyFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatAmount = (amount: number) => phpCurrencyFormatter.format(amount);

const formatTime = (isoString: string) => {
  const date = new Date(isoString);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function HomeScreen() {
  const navigation = useNavigation<MainNavigationProp>();
  const { user } = useAuth();
  const {
    available,
    isLoading,
    isUpdatingAvailability,
    ordersLoading,
    assignedOrders,
    setAvailable,
    acceptOrder,
    declineOrder,
  } = useRiderAvailability();

  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);
  const [decliningOrderId, setDecliningOrderId] = useState<string | null>(null);
  const newDeliveryRequests = assignedOrders.filter(
    (order) => order.isPendingOffer,
  );

  const firstName = user?.fullName?.trim().split(" ")[0] || "Rider";

  const handleAvailabilityToggle = async (next: boolean) => {
    const result = await setAvailable(next);
    if (!result.success) {
      Alert.alert(
        "Update Failed",
        result.error || "Could not update your availability.",
      );
    }
  };

  const handleAcceptOrder = async (orderId: string) => {
    setAcceptingOrderId(orderId);
    try {
      const result = await acceptOrder(orderId);
      if (!result.success) {
        Alert.alert(
          "Accept Failed",
          result.error || "Could not accept this order.",
        );
        return;
      }

      Alert.alert(
        "Order Accepted",
        "You are now unavailable while handling this delivery.",
      );
    } finally {
      setAcceptingOrderId(null);
    }
  };

  const handleDeclineOrder = async (orderId: string) => {
    setDecliningOrderId(orderId);
    try {
      const result = await declineOrder(orderId);
      if (!result.success) {
        Alert.alert(
          "Decline Failed",
          result.error || "Could not decline this order offer.",
        );
        return;
      }

      Alert.alert(
        "Offer Declined",
        "We will send you the next available offer.",
      );
    } finally {
      setDecliningOrderId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {firstName}!</Text>
            <Text style={styles.date}>
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </Text>
          </View>
          <View style={styles.toggleContainer}>
            <Text
              style={[
                styles.statusText,
                available ? styles.textAvailable : styles.textUnavailable,
              ]}
            >
              {available ? "AVAILABLE" : "UNAVAILABLE"}
            </Text>
            <Switch
              value={available}
              onValueChange={handleAvailabilityToggle}
              disabled={isUpdatingAvailability || isLoading}
              trackColor={{ false: "#E5E5E5", true: "#2F5A44" }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#E5E5E5"
            />
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{available ? "Yes" : "No"}</Text>
            <Text style={styles.statLabel}>Available Now</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{newDeliveryRequests.length}</Text>
            <Text style={styles.statLabel}>New Requests</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>New Delivery Requests</Text>
        </View>

        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#2F5A44" />
            <Text style={styles.helperText}>Loading rider status...</Text>
          </View>
        ) : !available ? (
          <View style={styles.offlineContainer}>
            <Text style={styles.offlineText}>
              Switch to available mode to receive new delivery orders.
            </Text>
          </View>
        ) : ordersLoading && newDeliveryRequests.length === 0 ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="small" color="#2F5A44" />
            <Text style={styles.helperText}>
              Checking for assigned orders...
            </Text>
          </View>
        ) : newDeliveryRequests.length === 0 ? (
          <View style={styles.emptyOrdersContainer}>
            <Activity width={48} height={48} color="#D1D5DB" />
            <Text style={styles.emptyOrdersText}>
              Waiting for new orders...
            </Text>
          </View>
        ) : (
          <View style={styles.ordersList}>
            {newDeliveryRequests.map((order) => {
              const isAccepting = acceptingOrderId === order.id;

              return (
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
                  onAccept={() => handleAcceptOrder(order.id)}
                  onDecline={() => handleDeclineOrder(order.id)}
                  isAccepting={isAccepting}
                  isDeclining={decliningOrderId === order.id}
                  disableAccept={isUpdatingAvailability}
                  disableDecline={isUpdatingAvailability}
                  acceptLabel="Accept Order"
                  declineLabel="Decline"
                />
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F9FAFB" },
  container: { flexGrow: 1, padding: 20, paddingBottom: 100 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  greeting: { fontSize: 28, fontWeight: "800", color: "#111827" },
  date: { fontSize: 14, color: "#6B7280", marginTop: 4 },
  toggleContainer: { alignItems: "center" },
  statusText: { fontSize: 12, fontWeight: "700", marginBottom: 4 },
  textAvailable: { color: "#059669" },
  textUnavailable: { color: "#6B7280" },
  statsRow: { flexDirection: "row", gap: 16, marginBottom: 32 },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },
  statLabel: { fontSize: 13, color: "#6B7280", fontWeight: "500" },
  sectionHeader: { marginBottom: 16 },
  sectionTitle: { fontSize: 20, fontWeight: "700", color: "#111827" },
  centerContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
  },
  helperText: {
    marginTop: 10,
    fontSize: 14,
    color: "#6B7280",
  },
  emptyOrdersContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    borderStyle: "dashed",
  },
  emptyOrdersText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 12,
    fontWeight: "500",
  },
  offlineContainer: {
    padding: 24,
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    alignItems: "center",
  },
  offlineText: { fontSize: 14, color: "#6B7280", textAlign: "center" },
  ordersList: { gap: 14 },
});
