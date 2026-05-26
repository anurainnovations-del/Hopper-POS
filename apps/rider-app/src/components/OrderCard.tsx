import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CheckCircle2, Navigation } from "lucide-react-native";

export interface OrderCardProps {
  orderId: string;
  payout: string;
  status: string;
  customerAddress: string;
  requestedAt: string;
  onPress: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  acceptLabel?: string;
  declineLabel?: string;
  isAccepting?: boolean;
  isDeclining?: boolean;
  disableAccept?: boolean;
  disableDecline?: boolean;
}

const getStatusBadgeStyle = (status: string) => {
  const normalized = status.toUpperCase();
  if (normalized === "PENDING") {
    return {
      backgroundColor: "#FEF3C7",
      textColor: "#92400E",
    };
  }
  if (normalized === "ACCEPTED" || normalized === "CONFIRMED") {
    return {
      backgroundColor: "#DBEAFE",
      textColor: "#1E40AF",
    };
  }
  if (normalized === "PICKED_UP") {
    return {
      backgroundColor: "#DCFCE7",
      textColor: "#166534",
    };
  }

  return {
    backgroundColor: "#F3F4F6",
    textColor: "#374151",
  };
};

export function OrderCard({
  orderId,
  payout,
  status,
  customerAddress,
  requestedAt,
  onPress,
  onAccept,
  onDecline,
  acceptLabel = "Accept Order",
  declineLabel = "Decline",
  isAccepting = false,
  isDeclining = false,
  disableAccept = false,
  disableDecline = false,
}: OrderCardProps) {
  const statusStyle = getStatusBadgeStyle(status);

  return (
    <View style={styles.card}>
      <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
        <View style={styles.orderHeader}>
          <Text style={styles.orderId}>#{orderId}</Text>
          <Text style={styles.payout}>{payout}</Text>
        </View>

        <View style={styles.addressRow}>
          <Navigation width={16} height={16} color="#6B7280" />
          <Text style={styles.orderAddress} numberOfLines={2}>
            {customerAddress}
          </Text>
        </View>

        <View style={styles.orderMetaRow}>
          <View
            style={[
              styles.badge,
              { backgroundColor: statusStyle.backgroundColor },
            ]}
          >
            <Text style={[styles.badgeText, { color: statusStyle.textColor }]}>
              {status}
            </Text>
          </View>
          <Text style={styles.orderMetaText}>{requestedAt}</Text>
        </View>
      </TouchableOpacity>

      {onAccept || onDecline ? (
        <View style={styles.actionsRow}>
          {onDecline ? (
            <TouchableOpacity
              style={[
                styles.declineBtn,
                (isDeclining || disableDecline) && styles.acceptBtnDisabled,
              ]}
              disabled={isDeclining || disableDecline}
              onPress={onDecline}
              activeOpacity={0.85}
            >
              {isDeclining ? (
                <ActivityIndicator size="small" color="#111827" />
              ) : (
                <Text style={styles.declineBtnText}>{declineLabel}</Text>
              )}
            </TouchableOpacity>
          ) : null}

          {onAccept ? (
            <TouchableOpacity
              style={[
                styles.acceptBtn,
                (isAccepting || disableAccept) && styles.acceptBtnDisabled,
              ]}
              disabled={isAccepting || disableAccept}
              onPress={onAccept}
              activeOpacity={0.85}
            >
              {isAccepting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <CheckCircle2 width={18} height={18} color="#FFFFFF" />
                  <Text style={styles.acceptBtnText}>{acceptLabel}</Text>
                </>
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  orderId: { fontSize: 15, fontWeight: "700", color: "#111827" },
  payout: { fontSize: 16, fontWeight: "800", color: "#059669" },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 10,
  },
  orderAddress: {
    flex: 1,
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 18,
  },
  orderMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  orderMetaText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  declineBtn: {
    flex: 1,
    borderRadius: 12,
    minHeight: 44,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  declineBtnText: {
    color: "#111827",
    fontSize: 15,
    fontWeight: "700",
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: "#111827",
    borderRadius: 12,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  acceptBtnDisabled: {
    opacity: 0.65,
  },
  acceptBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
