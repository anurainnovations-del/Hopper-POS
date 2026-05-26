import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { ChevronLeft, CheckCircle2, Banknote } from "lucide-react-native";

export const PaymentMethodsScreen: React.FC = () => {
  const navigation = useNavigation();

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft size={24} color="#2C2C2C" strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment Methods</Text>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.content}>
        {/* COD Card */}
        <View style={styles.methodCard}>
          <View style={styles.methodLeft}>
            <View style={styles.methodIconContainer}>
              <Banknote size={24} color="#22C55E" strokeWidth={2} />
            </View>
            <View style={styles.methodText}>
              <Text style={styles.methodTitle}>Cash on Delivery</Text>
              <Text style={styles.methodSubtitle}>Pay when your order arrives</Text>
            </View>
          </View>
          <CheckCircle2 size={22} color="#22C55E" fill="#22C55E" strokeWidth={0} />
        </View>

        {/* Info Box */}
        <View style={styles.infoBox}>
          <Text style={styles.infoBoxTitle}>💳 More options coming soon</Text>
          <Text style={styles.infoBoxText}>
            We're working on adding GCash, PayMaya, and card payments.
            For now, we only accept Cash on Delivery.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F6F6",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F6F6F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2C2C2C",
    letterSpacing: -0.3,
  },
  headerRight: {
    width: 40,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  methodCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 2,
    borderColor: "#22C55E",
    shadowColor: "#22C55E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  methodLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  methodIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  methodText: {
    flex: 1,
  },
  methodTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2C2C2C",
    marginBottom: 3,
  },
  methodSubtitle: {
    fontSize: 13,
    color: "#999999",
  },
  infoBox: {
    backgroundColor: "#EFF6FF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  infoBoxTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1D4ED8",
    marginBottom: 6,
  },
  infoBoxText: {
    fontSize: 13,
    color: "#1E40AF",
    lineHeight: 18,
  },
});
