import React, { useEffect, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Swipeable from "react-native-gesture-handler/Swipeable";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ChevronLeft,
  MapPin,
  Plus,
  Home,
  Pencil,
  Info,
} from "lucide-react-native";
import type {
  DeliveryAddressDraft,
  MainStackParamList,
} from "@/navigation/types";
import { deliveryAddressService } from "@/services/deliveryAddress.service";
import { useAuth } from "@/contexts/AuthContext";

type DeliveryAddressesNavigationProp = NativeStackNavigationProp<
  MainStackParamList,
  "DeliveryAddresses"
>;

type DeliveryAddressesRouteProp = RouteProp<
  MainStackParamList,
  "DeliveryAddresses"
>;

export const DeliveryAddressesScreen: React.FC = () => {
  const navigation = useNavigation<DeliveryAddressesNavigationProp>();
  useRoute<DeliveryAddressesRouteProp>();
  const { user } = useAuth();
  const [savedAddresses, setSavedAddresses] = useState<DeliveryAddressDraft[]>(
    [],
  );
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  const loadAddresses = React.useCallback(async () => {
    if (!user?.id) {
      setSavedAddresses([]);
      setSelectedAddressId(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const result = await deliveryAddressService.getUserDeliveryAddresses(
      user.id,
    );

    if (!result.success || !result.data) {
      setIsLoading(false);
      Alert.alert(
        "Unable to load addresses",
        result.error || "Please try again.",
      );
      return;
    }

    setSavedAddresses(result.data.addresses);
    setSelectedAddressId(result.data.selectedAddressId);
    setIsLoading(false);
  }, [user?.id]);

  useFocusEffect(
    React.useCallback(() => {
      loadAddresses();
    }, [loadAddresses]),
  );

  const handleDeleteAddress = (addressId: string) => {
    Alert.alert("Delete address", "Remove this saved address?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (!user?.id) {
            return;
          }

          const result = await deliveryAddressService.deleteDeliveryAddress(
            user.id,
            addressId,
          );

          if (!result.success) {
            Alert.alert(
              "Unable to delete address",
              result.error || "Please try again.",
            );
            return;
          }

          await loadAddresses();
        },
      },
    ]);
  };

  const handleSelectAddress = async (addressId: string) => {
    if (!user?.id) {
      return;
    }

    setSelectedAddressId(addressId);

    const result = await deliveryAddressService.selectDeliveryAddress(
      user.id,
      addressId,
    );

    if (!result.success) {
      Alert.alert(
        "Unable to select address",
        result.error || "Please try again.",
      );
      await loadAddresses();
      return;
    }

    await loadAddresses();
  };

  const renderRightDeleteAction = (addressId: string) => {
    return (
      <TouchableOpacity
        style={styles.deleteAction}
        onPress={() => handleDeleteAddress(addressId)}
        activeOpacity={0.85}
      >
        <Text style={styles.deleteActionText}>Delete</Text>
      </TouchableOpacity>
    );
  };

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
        <Text style={styles.headerTitle}>Delivery Addresses</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color="#2F5A44" />
            <Text style={styles.loadingText}>
              Loading delivery addresses...
            </Text>
          </View>
        ) : null}

        {!isLoading && savedAddresses.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Home size={40} color="#CCCCCC" strokeWidth={1.5} />
            </View>
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptyText}>
              Add a delivery address so we can bring Hopper POS right to your door.
            </Text>
          </View>
        ) : !isLoading ? (
          <View style={styles.addressList}>
            {savedAddresses.map((address) => (
              <Swipeable
                key={address.id}
                overshootRight={false}
                renderRightActions={() => renderRightDeleteAction(address.id)}
              >
                <TouchableOpacity
                  style={[
                    styles.addressCard,
                    selectedAddressId === address.id &&
                      styles.addressCardSelected,
                  ]}
                  activeOpacity={0.85}
                  onPress={() => handleSelectAddress(address.id)}
                >
                  <View style={styles.cardActions}>
                    <View
                      style={[
                        styles.selectionBadge,
                        selectedAddressId === address.id
                          ? styles.selectionBadgeActive
                          : styles.selectionBadgeInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.selectionBadgeText,
                          selectedAddressId === address.id &&
                            styles.selectionBadgeTextActive,
                        ]}
                      >
                        {selectedAddressId === address.id ? "Selected" : "Tap"}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() =>
                        navigation.push("LocationPicker", {
                          mode: "edit",
                          editingAddress: address,
                        })
                      }
                      activeOpacity={0.85}
                    >
                      <Pencil size={14} color="#6B7280" strokeWidth={2.2} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.addressCardHeader}>
                    <View style={styles.addressPinIcon}>
                      <MapPin size={16} color="#EF4444" strokeWidth={2.2} />
                    </View>
                    <View style={styles.addressCardHeaderText}>
                      <Text style={styles.addressMainText}>
                        {address.streetHouseNumber}
                      </Text>
                      <Text style={styles.addressSubText}>
                        {address.floorUnitRoom || "No floor/unit/room provided"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <MapPin size={14} color="#6B7280" strokeWidth={2} />
                    <Text style={styles.metaText}>
                      {address.placeAddress || "Pinned location"}
                    </Text>
                  </View>

                  {address.deliveryInstructions ? (
                    <View style={styles.metaRow}>
                      <Info size={14} color="#6B7280" strokeWidth={2} />
                      <Text style={styles.metaText}>
                        {address.deliveryInstructions}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              </Swipeable>
            ))}
          </View>
        ) : null}

        {/* Add Address Button */}
        <TouchableOpacity
          style={styles.addButton}
          activeOpacity={0.85}
          onPress={() =>
            navigation.push("LocationPicker", {
              mode: "create",
            })
          }
        >
          <View style={styles.addButtonIcon}>
            <Plus size={20} color="#2F5A44" strokeWidth={2.5} />
          </View>
          <View style={styles.addButtonText}>
            <Text style={styles.addButtonTitle}>Add New Address</Text>
            <Text style={styles.addButtonSubtitle}>Home, work, or custom</Text>
          </View>
          <MapPin size={20} color="#CCCCCC" strokeWidth={2} />
        </TouchableOpacity>

        {!isLoading && savedAddresses.length > 0 ? (
          <View style={styles.infoBox}>
            <Text style={styles.infoBoxTitle}>Synced to your account</Text>
            <Text style={styles.infoBoxText}>
              Your delivery addresses are saved securely and available at checkout.
            </Text>
          </View>
        ) : null}
      </ScrollView>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 60,
  },
  loadingState: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: "#555555",
    fontWeight: "600",
  },
  emptyState: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 40,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: "#F6F6F6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2C2C2C",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#999999",
    textAlign: "center",
    lineHeight: 20,
  },
  addressList: {
    gap: 12,
  },
  addressCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    paddingRight: 68,
    gap: 10,
    borderWidth: 1,
    borderColor: "#EFEFEF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  addressCardSelected: {
    borderColor: "#EF4444",
  },
  deleteAction: {
    width: 92,
    marginBottom: 12,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DC2626",
  },
  deleteActionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  cardActions: {
    position: "absolute",
    top: 10,
    right: 10,
    alignItems: "center",
    gap: 8,
  },
  selectionBadge: {
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  selectionBadgeActive: {
    backgroundColor: "#FEE2E2",
  },
  selectionBadgeInactive: {
    backgroundColor: "#F3F4F6",
  },
  selectionBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
  },
  selectionBadgeTextActive: {
    color: "#B91C1C",
  },
  editButton: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  addressCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  addressPinIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  addressCardHeaderText: {
    flex: 1,
  },
  addressMainText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2C2C2C",
  },
  addressSubText: {
    marginTop: 2,
    fontSize: 12,
    color: "#8B8B8B",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metaText: {
    fontSize: 12,
    color: "#6B7280",
    flex: 1,
  },
  addButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderWidth: 1.5,
    borderColor: "#2F5A44",
    borderStyle: "dashed",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  addButtonIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255, 0, 0, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonText: {
    flex: 1,
  },
  addButtonTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#2C2C2C",
    marginBottom: 2,
  },
  addButtonSubtitle: {
    fontSize: 13,
    color: "#999999",
  },
  infoBox: {
    backgroundColor: "#FFF8E1",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#FFE082",
  },
  infoBoxTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#F59E0B",
    marginBottom: 6,
  },
  infoBoxText: {
    fontSize: 13,
    color: "#92400E",
    lineHeight: 18,
  },
});
