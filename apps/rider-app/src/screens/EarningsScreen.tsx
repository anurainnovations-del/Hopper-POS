import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { OrderStatus } from "@hopper/types";
import { TrendingUp, Wallet, ArrowRight } from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

const phpCurrencyFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type ActivityOrder = {
  id: string;
  orderNumber: string;
  riderEarning: number;
  remittanceAmount: number;
  activityAt: string;
};

function formatAmount(value: number) {
  return phpCurrencyFormatter.format(value);
}

function toActivityTimestamp(row: any): string {
  return String(
    row.completed_at || row.delivered_at || row.updated_at || row.created_at,
  );
}

function formatActivityDate(isoString: string) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  if (isToday) {
    return `Today, ${date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function EarningsScreen() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityOrder[]>([]);
  const [riderId, setRiderId] = useState<string | null>(null);
  const [ledger, setLedger] = useState({
    riderEarningsBalance: 0,
    totalCodCollected: 0,
    pendingRemittanceAmount: 0,
    balanceToRemit: 0,
  });
  const [remoteAmount, setRemoteAmount] = useState("");
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [isSubmittingRemittance, setIsSubmittingRemittance] = useState(false);

  const pickProofImage = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Please allow photo access to upload remittance proof.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      quality: 0.8,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setProofUri(result.assets[0].uri);
    }
  }, []);

  const getFileExtension = (uri: string) => {
    const cleanUri = uri.split("?")[0];
    const extension = cleanUri.split(".").pop()?.toLowerCase();
    if (extension === "png") return "png";
    if (extension === "webp") return "webp";
    return "jpg";
  };

  const uploadProofToStorage = useCallback(async () => {
    if (!user?.id || !proofUri) throw new Error("Missing proof image.");

    const fileExt = getFileExtension(proofUri);
    const filePath = `${user.id}/proof-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
    const contentType =
      fileExt === "png"
        ? "image/png"
        : fileExt === "webp"
          ? "image/webp"
          : "image/jpeg";

    const response = await fetch(proofUri);
    const arrayBuffer = await response.arrayBuffer();

    const { error } = await supabase.storage
      .from("remittance-proofs")
      .upload(filePath, arrayBuffer, { contentType, upsert: false });

    if (error) throw error;
    return filePath;
  }, [proofUri, user?.id]);

  const loadEarningsActivity = useCallback(async () => {
    if (!user?.id) {
      setActivity([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    try {
      const { data: riderRow, error: riderError } = await supabase
        .from("riders")
        .select(
          "id, rider_earnings_balance, total_cod_collected, pending_remittance_amount, balance_to_remit",
        )
        .eq("user_id", user.id)
        .single();

      if (riderError) throw riderError;
      if (!riderRow?.id) {
        setActivity([]);
        setRiderId(null);
        setLedger({
          riderEarningsBalance: 0,
          totalCodCollected: 0,
          pendingRemittanceAmount: 0,
          balanceToRemit: 0,
        });
        return;
      }

      setRiderId(String(riderRow.id));

      setLedger({
        riderEarningsBalance: Number(riderRow.rider_earnings_balance || 0),
        totalCodCollected: Number(riderRow.total_cod_collected || 0),
        pendingRemittanceAmount: Number(riderRow.pending_remittance_amount || 0),
        balanceToRemit: Number(riderRow.balance_to_remit || 0),
      });

      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select(
          "id, order_number, total_amount, delivery_fee, status, created_at, delivered_at, completed_at",
        )
        .eq("order_type", "DELIVERY")
        .eq("rider_id", riderRow.id)
        .eq("rider_accepted", true)
        .in("status", [OrderStatus.COMPLETED, OrderStatus.DELIVERED]);

      if (ordersError) throw ordersError;

      const items = (orders || [])
        .map((row: any) => ({
          id: String(row.id),
          orderNumber: String(row.order_number || row.id),
          riderEarning: Number(row.delivery_fee || 0),
          remittanceAmount: Number(row.total_amount || 0),
          activityAt: toActivityTimestamp(row),
        }))
        .sort((a, b) => {
          return (
            new Date(b.activityAt).getTime() - new Date(a.activityAt).getTime()
          );
        });

      setActivity(items);
    } catch (error) {
      console.error("Failed to load earnings activity:", error);
      setActivity([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  const submitRemoteRemittance = useCallback(async () => {
    if (!riderId) {
      Alert.alert("Missing rider", "Unable to resolve your rider account.");
      return;
    }

    const amount = Number(remoteAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert("Invalid amount", "Enter a valid remittance amount greater than zero.");
      return;
    }

    if (!proofUri) {
      Alert.alert("Proof required", "Please upload remittance proof before submitting.");
      return;
    }

    setIsSubmittingRemittance(true);

    try {
      const proofPath = await uploadProofToStorage();
      const { error } = await supabase.from("remittances").insert({
        rider_id: riderId,
        amount_claimed: amount,
        proof_url: proofPath,
        status: "pending",
        submission_channel: "remote",
      });

      if (error) throw error;

      setRemoteAmount("");
      setProofUri(null);
      Alert.alert("Submitted", "Your remittance was submitted for admin verification.");
      await loadEarningsActivity();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to submit remittance.";
      Alert.alert("Submission failed", message);
    } finally {
      setIsSubmittingRemittance(false);
    }
  }, [riderId, remoteAmount, proofUri, uploadProofToStorage, loadEarningsActivity]);

  useFocusEffect(
    useCallback(() => {
      void loadEarningsActivity();
    }, [loadEarningsActivity]),
  );

  const totals = useMemo(() => {
    const now = Date.now();
    const last7DaysMs = 7 * 24 * 60 * 60 * 1000;

    const weeklyItems = activity.filter((item) => {
      const ts = new Date(item.activityAt).getTime();
      if (Number.isNaN(ts)) return false;
      return now - ts <= last7DaysMs;
    });

    const weeklyRiderEarnings = weeklyItems.reduce(
      (sum, item) => sum + item.riderEarning,
      0,
    );
    const weeklyRemittance = weeklyItems.reduce(
      (sum, item) => sum + item.remittanceAmount,
      0,
    );

    return {
      riderBalance: ledger.riderEarningsBalance,
      remittanceBalance: ledger.totalCodCollected,
      pendingRemittanceAmount: ledger.pendingRemittanceAmount,
      availableToRemit: ledger.balanceToRemit,
      weeklyRiderEarnings,
      weeklyRemittance,
      weeklyTrips: weeklyItems.length,
      recentActivity: activity.slice(0, 10),
    };
  }, [activity, ledger]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Earnings</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Rider Balance (Delivery Fees)</Text>
          <Text style={styles.balanceAmount}>
            {formatAmount(totals.riderBalance)}
          </Text>

          <View style={styles.cashoutBtn}>
            <Text style={styles.cashoutBtnText}>Cash Out Rider Earnings</Text>
            <ArrowRight width={16} height={16} color="#FFFFFF" />
          </View>
        </View>

        <View style={styles.remittanceCard}>
          <Text style={styles.remittanceLabel}>Company Remittance Balance</Text>
          <Text style={styles.remittanceAmount}>
            {formatAmount(totals.remittanceBalance)}
          </Text>
          <Text style={styles.remittanceHelper}>
            Pending verification: {formatAmount(totals.pendingRemittanceAmount)}
          </Text>
          <Text style={styles.remittanceHelper}>
            Available to remit now: {formatAmount(totals.availableToRemit)}
          </Text>
          <Text style={styles.remittanceHelper}>
            Values above are from your persisted remittance ledger.
          </Text>
        </View>

        <View style={styles.remoteRemitCard}>
          <Text style={styles.remoteRemitTitle}>Remote Remittance Submission</Text>
          <Text style={styles.remoteRemitSubtitle}>Submit online proof when remitting outside the office.</Text>

          <TextInput
            value={remoteAmount}
            onChangeText={setRemoteAmount}
            placeholder="Amount to remit"
            keyboardType="decimal-pad"
            style={styles.remoteInput}
            editable={!isSubmittingRemittance}
          />

          <TouchableOpacity
            style={styles.proofButton}
            onPress={() => void pickProofImage()}
            disabled={isSubmittingRemittance}
          >
            <Text style={styles.proofButtonText}>{proofUri ? "Replace Proof Image" : "Upload Proof Image"}</Text>
          </TouchableOpacity>

          {proofUri ? <Text style={styles.proofSelected}>Proof selected</Text> : null}

          <TouchableOpacity
            style={[styles.submitRemitButton, isSubmittingRemittance && styles.submitRemitButtonDisabled]}
            onPress={() => void submitRemoteRemittance()}
            disabled={isSubmittingRemittance}
          >
            <Text style={styles.submitRemitButtonText}>
              {isSubmittingRemittance ? "Submitting..." : "Submit Remote Remittance"}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>This Week (Activity Estimates)</Text>

        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <TrendingUp width={24} height={24} color="#059669" />
            <Text style={styles.statBoxLabel}>Rider Earnings</Text>
            <Text style={styles.statBoxValue}>
              {formatAmount(totals.weeklyRiderEarnings)}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Wallet width={24} height={24} color="#6366F1" />
            <Text style={styles.statBoxLabel}>To Remit</Text>
            <Text style={styles.statBoxValue}>
              {formatAmount(totals.weeklyRemittance)}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Wallet width={24} height={24} color="#3B82F6" />
            <Text style={styles.statBoxLabel}>Trips</Text>
            <Text style={styles.statBoxValue}>{totals.weeklyTrips}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Recent Activity</Text>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#111827" />
            <Text style={styles.helperText}>Loading recent activity...</Text>
          </View>
        ) : totals.recentActivity.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              Completed deliveries will appear here.
            </Text>
          </View>
        ) : (
          totals.recentActivity.map((item) => (
            <View key={item.id} style={styles.activityItem}>
              <View style={styles.activityMeta}>
                <Text style={styles.activityTitle}>
                  Order #{item.orderNumber}
                </Text>
                <Text style={styles.activityDate}>
                  {formatActivityDate(item.activityAt)}
                </Text>
              </View>
              <View style={styles.activityAmounts}>
                <Text style={styles.activityAmount}>
                  +{formatAmount(item.riderEarning)}
                </Text>
                <Text style={styles.activitySubAmount}>
                  Remit: {formatAmount(item.remittanceAmount)}
                </Text>
              </View>
            </View>
          ))
        )}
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
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#111827" },
  container: { flexGrow: 1, padding: 20, paddingBottom: 100 },
  balanceCard: {
    backgroundColor: "#111827",
    borderRadius: 24,
    padding: 24,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  remittanceCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  remoteRemitCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  remoteRemitTitle: {
    color: "#111827",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  remoteRemitSubtitle: {
    color: "#6B7280",
    fontSize: 12,
    marginBottom: 12,
  },
  remoteInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#111827",
    fontSize: 14,
    marginBottom: 10,
  },
  proofButton: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginBottom: 8,
  },
  proofButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  proofSelected: {
    color: "#059669",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 10,
  },
  submitRemitButton: {
    backgroundColor: "#111827",
    borderRadius: 10,
    alignItems: "center",
    paddingVertical: 12,
  },
  submitRemitButtonDisabled: {
    opacity: 0.7,
  },
  submitRemitButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  balanceLabel: {
    color: "#9CA3AF",
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 8,
  },
  balanceAmount: {
    color: "#FFFFFF",
    fontSize: 40,
    fontWeight: "800",
    marginBottom: 24,
  },
  remittanceLabel: {
    color: "#4B5563",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  remittanceAmount: {
    color: "#111827",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 6,
  },
  remittanceHelper: {
    color: "#6B7280",
    fontSize: 12,
  },
  cashoutBtn: {
    backgroundColor: "#2F5A44",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  cashoutBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 32,
  },
  statBox: {
    width: "47%",
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statBoxLabel: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 12,
    marginBottom: 4,
  },
  statBoxValue: { fontSize: 20, fontWeight: "800", color: "#111827" },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },
  helperText: {
    marginTop: 8,
    fontSize: 13,
    color: "#6B7280",
  },
  emptyContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    padding: 16,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  activityItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  activityMeta: {
    flex: 1,
    paddingRight: 12,
  },
  activityAmounts: {
    alignItems: "flex-end",
    flexShrink: 0,
  },
  activityTitle: { fontSize: 16, fontWeight: "600", color: "#111827" },
  activityDate: { fontSize: 13, color: "#6B7280", marginTop: 4 },
  activityAmount: { fontSize: 16, fontWeight: "700", color: "#059669" },
  activitySubAmount: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
    textAlign: "right",
  },
});
