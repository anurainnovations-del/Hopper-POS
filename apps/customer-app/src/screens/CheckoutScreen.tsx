import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  RouteProp,
} from "@react-navigation/native";
import { ChevronLeft, MapPin, CreditCard } from "lucide-react-native";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { DeliveryAddressDraft, MainStackParamList } from "@/navigation/types";
import { createOrdersAPI } from "@hopper/api";
import { PaymentMethod } from "@hopper/types";
import { deliveryAddressService } from "@/services/deliveryAddress.service";

const STATUS_SEARCHING_RIDER = "SEARCHING_RIDER";
const STATUS_ASSIGNED = "ASSIGNED";
const STATUS_CANCELLED = "CANCELLED";
const NO_CANDIDATE_TIMEOUT_MS = 30000;
const MATCH_LOG = "[CheckoutMatchmaking]";
const ENABLE_DEBUG = true;

type MatchAttemptResult =
  | {
      kind: "assigned";
      status: string;
      riderId: string | null;
    }
  | {
      kind: "pending_offer";
      riderId: string;
    }
  | {
      kind: "offered";
      riderId: string;
    }
  | {
      kind: "no_candidates";
    }
  | {
      kind: "inactive";
      status: string;
    }
  | {
      kind: "retry";
    };

function debugMatchLog(message: string, meta?: Record<string, unknown>) {
  if (!__DEV__ || !ENABLE_DEBUG) {
    return;
  }

  if (meta) {
    console.log(MATCH_LOG, message, meta);
    return;
  }

  console.log(MATCH_LOG, message);
}

function debugMatchError(message: string, meta?: Record<string, unknown>) {
  if (!__DEV__ || !ENABLE_DEBUG) {
    return;
  }

  if (meta) {
    console.error(MATCH_LOG, message, meta);
    return;
  }

  console.error(MATCH_LOG, message);
}

type CheckoutScreenNavigationProp =
  NativeStackNavigationProp<MainStackParamList>;

export const CheckoutScreen = () => {
  const route = useRoute<RouteProp<MainStackParamList, "Checkout">>();
  const navigation = useNavigation<CheckoutScreenNavigationProp>();
  const { storeId, storeName } = route.params;
  const { getCartItems, getCartSubtotal, clearCart } = useCart();
  const { user } = useAuth();

  const items = getCartItems(storeId);
  const subtotal = getCartSubtotal(storeId);

  const [savedAddresses, setSavedAddresses] = useState<DeliveryAddressDraft[]>(
    [],
  );
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [isSearchingRider, setIsSearchingRider] = useState(false);

  // Hardcoded for MVP
  const deliveryFee = 50;
  const total = subtotal + deliveryFee;

  const selectedAddress = savedAddresses.find(
    (addressItem) => addressItem.id === selectedAddressId,
  );

  const fullAddress = selectedAddress
    ? [
        selectedAddress.streetHouseNumber,
        selectedAddress.floorUnitRoom,
        selectedAddress.placeAddress,
      ]
        .filter((value) => Boolean(value && value.trim()))
        .join(", ")
    : "";

  const loadDeliveryAddresses = React.useCallback(async () => {
    if (!user?.id) {
      setSavedAddresses([]);
      setSelectedAddressId(null);
      setAddressesLoading(false);
      return;
    }

    setAddressesLoading(true);
    const result = await deliveryAddressService.getUserDeliveryAddresses(
      user.id,
    );

    if (!result.success || !result.data) {
      setSavedAddresses([]);
      setSelectedAddressId(null);
      setAddressesLoading(false);
      return;
    }

    setSavedAddresses(result.data.addresses);
    setSelectedAddressId(result.data.selectedAddressId);
    setAddressesLoading(false);
  }, [user?.id]);

  const findAndAssignRider = React.useCallback(
    async (orderId: string): Promise<MatchAttemptResult> => {
      debugMatchLog("findAndAssignRider:start", { orderId });

      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("id, status, rider_id, pending_rider_id, declined_riders")
        .eq("id", orderId)
        .maybeSingle();

      if (orderError) {
        console.error("Failed to fetch order for matchmaking:", orderError);
        return { kind: "retry" };
      }

      if (!order) {
        debugMatchLog("order:not_found", { orderId });
        return { kind: "inactive", status: "NOT_FOUND" };
      }

      const normalizedStatus = String(order.status || "").toUpperCase();
      const assignedRiderId =
        order.rider_id !== null && order.rider_id !== undefined
          ? String(order.rider_id)
          : null;

      const isAlreadyAssigned =
        normalizedStatus === STATUS_ASSIGNED || Boolean(order.rider_id);
      if (isAlreadyAssigned) {
        debugMatchLog("order:already_assigned", {
          orderId,
          status: order.status,
          riderId: order.rider_id,
        });
        return {
          kind: "assigned",
          status: normalizedStatus,
          riderId: assignedRiderId,
        };
      }

      if (normalizedStatus !== STATUS_SEARCHING_RIDER) {
        debugMatchLog("order:not_searching", {
          orderId,
          status: normalizedStatus,
        });
        return { kind: "inactive", status: normalizedStatus };
      }

      if (order.pending_rider_id) {
        const pendingRiderId = String(order.pending_rider_id);
        debugMatchLog("offer:already_pending", {
          orderId,
          pendingRiderId,
        });
        return {
          kind: "pending_offer",
          riderId: pendingRiderId,
        };
      }

      const declinedRiders: string[] = Array.isArray(order.declined_riders)
        ? order.declined_riders
            .map((value) => String(value))
            .filter((value) => value.length > 0)
        : [];

      debugMatchLog("candidates:query", {
        orderId,
        declinedCount: declinedRiders.length,
        declinedRiders,
      });

      const riderQuery = supabase
        .from("riders")
        .select("id")
        .eq("is_available", true)
        .eq("status", "ONLINE")
        .limit(25);

      if (declinedRiders.length > 0) {
        riderQuery.not("id", "in", `(${declinedRiders.join(",")})`);
      }

      const { data: candidateRiders, error: candidateRidersError } =
        await riderQuery;

      if (candidateRidersError) {
        console.error(
          "Failed to fetch rider candidates for matchmaking:",
          candidateRidersError,
        );
        return { kind: "retry" };
      }

      if (!candidateRiders || candidateRiders.length === 0) {
        debugMatchLog("candidates:none", { orderId });
        return { kind: "no_candidates" };
      }

      debugMatchLog("candidates:found", {
        orderId,
        count: candidateRiders.length,
      });

      const candidate =
        candidateRiders[Math.floor(Math.random() * candidateRiders.length)];
      if (!candidate?.id) {
        debugMatchLog("candidate:invalid_selection", { orderId });
        return { kind: "retry" };
      }

      debugMatchLog("offer:attempt", {
        orderId,
        candidateRiderId: candidate.id,
      });

      const { data: offered, error: offerError } = await supabase.rpc(
        "fn_offer_rider_for_order",
        {
          p_order_id: orderId,
          p_rider_id: candidate.id,
        },
      );

      if (offerError) {
        console.error("Failed to offer rider for order:", offerError);
        return { kind: "retry" };
      }

      if (!offered) {
        debugMatchLog("offer:not_applied", {
          orderId,
          candidateRiderId: candidate.id,
        });

        const { data: latestOrder, error: latestOrderError } = await supabase
          .from("orders")
          .select("status, rider_id, pending_rider_id")
          .eq("id", orderId)
          .maybeSingle();

        if (latestOrderError) {
          console.error(
            "Failed to read latest order after offer race:",
            latestOrderError,
          );
          return { kind: "retry" };
        }

        if (!latestOrder) {
          return { kind: "inactive", status: "NOT_FOUND" };
        }

        const latestStatus = String(latestOrder.status || "").toUpperCase();
        const latestAssignedRiderId =
          latestOrder.rider_id !== null && latestOrder.rider_id !== undefined
            ? String(latestOrder.rider_id)
            : null;

        if (latestStatus === STATUS_ASSIGNED || Boolean(latestOrder.rider_id)) {
          return {
            kind: "assigned",
            status: latestStatus,
            riderId: latestAssignedRiderId,
          };
        }

        if (latestOrder.pending_rider_id) {
          return {
            kind: "pending_offer",
            riderId: String(latestOrder.pending_rider_id),
          };
        }

        if (latestStatus !== STATUS_SEARCHING_RIDER) {
          return { kind: "inactive", status: latestStatus };
        }

        return { kind: "retry" };
      }

      debugMatchLog("offer:applied", {
        orderId,
        candidateRiderId: candidate.id,
      });

      return {
        kind: "offered",
        riderId: String(candidate.id),
      };
    },
    [],
  );

  useFocusEffect(
    React.useCallback(() => {
      loadDeliveryAddresses();
    }, [loadDeliveryAddresses]),
  );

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
      await loadDeliveryAddresses();
      return;
    }

    await loadDeliveryAddresses();
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddress || !fullAddress.trim()) {
      Alert.alert(
        "Address Required",
        "Please select a saved delivery address.",
      );
      return;
    }

    if (!user || !storeId) {
      Alert.alert("Error", "Missing user or store information.");
      return;
    }

    setLoading(true);
    setIsSearchingRider(true);

    let orderChannel: ReturnType<typeof supabase.channel> | null = null;
    let ridersChannel: ReturnType<typeof supabase.channel> | null = null;
    let noCandidateTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const clearNoCandidateTimeout = () => {
      if (noCandidateTimeoutId !== null) {
        clearTimeout(noCandidateTimeoutId);
        noCandidateTimeoutId = null;
      }
    };

    try {
      // 1. Create Order via API
      const api = createOrdersAPI(supabase);

      const payload = {
        store_id: storeId,
        customer_id: user.id,
        items: items.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          modifiers: (item.selectedModifiers || []).map((mod) => ({
            modifier_id: mod.id,
            name: mod.name,
            price_delta: Number(mod.price_delta || 0),
          })),
        })),
        delivery_address: {
          full_address: fullAddress,
          coordinates: {
            latitude: selectedAddress.latitude,
            longitude: selectedAddress.longitude,
          },
          address_id: selectedAddress.id,
        },
        delivery_notes: notes,
        payment_method: PaymentMethod.COD,
        order_type: "DELIVERY" as const,
        // rider_id can be undefined as the app has no auth yet
      };

      const result = await api.createDeliveryOrder(payload);

      if (!result.success) {
        throw new Error(result.error || "Failed to place order.");
      }
      if (!result.data) {
        throw new Error("Failed to place order. No data returned.");
      }

      const order = result.data;

      debugMatchLog("order:created", {
        orderId: order.id,
        status: order.status,
      });

      const assignmentOutcome = await new Promise<"assigned" | "timed_out">(
        (resolve) => {
          let settled = false;
          let matchAttemptInFlight = false;
          let queuedMatchAttemptReason: string | null = null;

          const resolveOnce = (outcome: "assigned" | "timed_out") => {
            if (settled) {
              return;
            }

            settled = true;
            clearNoCandidateTimeout();
            resolve(outcome);
          };

          const armNoCandidateTimeout = () => {
            if (settled || noCandidateTimeoutId !== null) {
              return;
            }

            debugMatchLog("timeout:armed", {
              orderId: order.id,
              timeoutMs: NO_CANDIDATE_TIMEOUT_MS,
            });

            noCandidateTimeoutId = setTimeout(() => {
              void (async () => {
                if (settled) {
                  return;
                }

                debugMatchLog("timeout:elapsed", {
                  orderId: order.id,
                });

                await supabase
                  .from("orders")
                  .update({
                    status: STATUS_CANCELLED,
                    pending_rider_id: null,
                  })
                  .eq("id", order.id)
                  .eq("status", STATUS_SEARCHING_RIDER)
                  .is("rider_id", null)
                  .is("pending_rider_id", null);

                resolveOnce("timed_out");
              })();
            }, NO_CANDIDATE_TIMEOUT_MS);
          };

          const runMatchAttempt = async (reason: string) => {
            if (settled) {
              return;
            }

            if (matchAttemptInFlight) {
              queuedMatchAttemptReason = reason;
              return;
            }

            matchAttemptInFlight = true;

            try {
              const result = await findAndAssignRider(order.id);
              if (settled) {
                return;
              }

              debugMatchLog("match:result", {
                orderId: order.id,
                reason,
                kind: result.kind,
              });

              if (result.kind === "assigned") {
                resolveOnce("assigned");
                return;
              }

              if (
                result.kind === "offered" ||
                result.kind === "pending_offer"
              ) {
                clearNoCandidateTimeout();
                return;
              }

              if (result.kind === "no_candidates") {
                armNoCandidateTimeout();
                return;
              }

              if (result.kind === "inactive") {
                if (result.status === STATUS_CANCELLED) {
                  resolveOnce("timed_out");
                }
                return;
              }

              if (result.kind === "retry") {
                setTimeout(() => {
                  void runMatchAttempt("retry");
                }, 250);
              }
            } catch (error: any) {
              debugMatchError("match:attempt_failed", {
                orderId: order.id,
                reason,
                message: error?.message,
              });
              armNoCandidateTimeout();
            } finally {
              matchAttemptInFlight = false;

              if (!settled && queuedMatchAttemptReason) {
                const queuedReason = queuedMatchAttemptReason;
                queuedMatchAttemptReason = null;
                void runMatchAttempt(`${queuedReason}:queued`);
              }
            }
          };

          // Realtime order updates control offer lifecycle: accepted -> finish,
          // pending cleared -> immediately offer the next rider.
          orderChannel = supabase
            .channel(`checkout-order-${order.id}`)
            .on(
              "postgres_changes",
              {
                event: "UPDATE",
                schema: "public",
                table: "orders",
                filter: `id=eq.${order.id}`,
              },
              (payload) => {
                const nextRow = payload.new as {
                  status?: string;
                  rider_id?: string | null;
                  pending_rider_id?: string | null;
                };

                const nextStatus = String(nextRow?.status || "").toUpperCase();
                const hasAssignedRider = Boolean(nextRow?.rider_id);
                const hasPendingOffer = Boolean(nextRow?.pending_rider_id);

                if (nextStatus === STATUS_ASSIGNED || hasAssignedRider) {
                  debugMatchLog("realtime:assigned", {
                    orderId: order.id,
                    status: nextStatus,
                    riderId: nextRow?.rider_id,
                  });
                  resolveOnce("assigned");
                  return;
                }

                if (nextStatus === STATUS_CANCELLED) {
                  debugMatchLog("realtime:cancelled", {
                    orderId: order.id,
                  });
                  resolveOnce("timed_out");
                  return;
                }

                if (nextStatus !== STATUS_SEARCHING_RIDER) {
                  return;
                }

                if (hasPendingOffer) {
                  clearNoCandidateTimeout();
                  return;
                }

                debugMatchLog("realtime:offer_released", {
                  orderId: order.id,
                });

                void runMatchAttempt("offer_released");
              },
            )
            .subscribe((status) => {
              debugMatchLog("realtime:order_channel", {
                orderId: order.id,
                status,
              });
              if (status === "SUBSCRIBED") {
                void runMatchAttempt("order_channel_subscribed");
              }
            });

          // If no candidates are available, watch rider availability updates and
          // retry as soon as someone comes online, instead of polling.
          ridersChannel = supabase
            .channel(`checkout-riders-${order.id}`)
            .on(
              "postgres_changes",
              {
                event: "INSERT",
                schema: "public",
                table: "riders",
              },
              (payload) => {
                const nextRow = payload.new as {
                  id?: string;
                  is_available?: boolean;
                  status?: string;
                };

                const isAvailable =
                  Boolean(nextRow?.is_available) &&
                  String(nextRow?.status || "").toUpperCase() === "ONLINE";

                if (!isAvailable) {
                  return;
                }

                debugMatchLog("realtime:rider_available_insert", {
                  orderId: order.id,
                  riderId: nextRow?.id,
                });

                void runMatchAttempt("rider_available_insert");
              },
            )
            .on(
              "postgres_changes",
              {
                event: "UPDATE",
                schema: "public",
                table: "riders",
              },
              (payload) => {
                const nextRow = payload.new as {
                  id?: string;
                  is_available?: boolean;
                  status?: string;
                };

                const isAvailable =
                  Boolean(nextRow?.is_available) &&
                  String(nextRow?.status || "").toUpperCase() === "ONLINE";

                if (!isAvailable) {
                  return;
                }

                debugMatchLog("realtime:rider_available_update", {
                  orderId: order.id,
                  riderId: nextRow?.id,
                });

                void runMatchAttempt("rider_available_update");
              },
            )
            .subscribe((status) => {
              debugMatchLog("realtime:riders_channel", {
                orderId: order.id,
                status,
              });
            });

          void runMatchAttempt("initial");
        },
      );

      if (assignmentOutcome !== "assigned") {
        debugMatchLog("flow:timeout", {
          orderId: order.id,
          outcome: assignmentOutcome,
        });

        Alert.alert(
          "No riders available",
          "No riders available right now. Please try again shortly.",
        );
        return;
      }

      debugMatchLog("flow:success", {
        orderId: order.id,
      });

      // 3. Success
      clearCart(storeId);
      Alert.alert("Order Placed!", `Your delivery order has been submitted.`, [
        {
          text: "Track Order",
          onPress: () => {
            // Navigate to OrderTracking or Orders Tab
            // For now, go to HomeTabs -> Orders
            navigation.reset({
              index: 0,
              routes: [{ name: "HomeTabs", params: { screen: "Orders" } }],
            });
          },
        },
      ]);
    } catch (e: any) {
      console.error("Order placement failed:", e);
      debugMatchError("flow:error", {
        message: e?.message,
        stack: e?.stack,
      });
      Alert.alert(
        "Order Failed",
        e.message || "Something went wrong. Please try again.",
      );
    } finally {
      clearNoCandidateTimeout();

      if (orderChannel) {
        await supabase.removeChannel(orderChannel);
        debugMatchLog("realtime:unsubscribed");
      }

      if (ridersChannel) {
        await supabase.removeChannel(ridersChannel);
        debugMatchLog("realtime:riders_unsubscribed");
      }

      setIsSearchingRider(false);
      setLoading(false);
      debugMatchLog("flow:finished");
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <ChevronLeft color="#2C2C2C" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          Checkout {storeName ? ` - ${storeName}` : ""}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Delivery Address */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MapPin size={20} color="#2C2C2C" />
            <Text style={styles.sectionTitle}>Delivery Address</Text>
          </View>

          {addressesLoading ? (
            <View style={styles.addressLoadingState}>
              <ActivityIndicator size="small" color="#2C2C2C" />
              <Text style={styles.addressLoadingText}>
                Loading saved addresses...
              </Text>
            </View>
          ) : savedAddresses.length === 0 ? (
            <View style={styles.addressEmptyState}>
              <Text style={styles.addressEmptyText}>
                No saved address yet. Add one before checkout.
              </Text>
              <TouchableOpacity
                style={styles.manageAddressesButton}
                onPress={() => navigation.navigate("DeliveryAddresses")}
                activeOpacity={0.85}
              >
                <Text style={styles.manageAddressesButtonText}>
                  Add Address
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.addressesList}>
              {savedAddresses.map((addressItem) => {
                const isSelected = selectedAddressId === addressItem.id;

                return (
                  <TouchableOpacity
                    key={addressItem.id}
                    style={[
                      styles.savedAddressCard,
                      isSelected && styles.savedAddressCardSelected,
                    ]}
                    activeOpacity={0.85}
                    onPress={() => handleSelectAddress(addressItem.id)}
                  >
                    <View style={styles.savedAddressHeader}>
                      <Text style={styles.savedAddressTitle}>
                        {addressItem.streetHouseNumber}
                      </Text>
                      {isSelected ? (
                        <View style={styles.savedAddressSelectedBadge}>
                          <Text style={styles.savedAddressSelectedBadgeText}>
                            Selected
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.savedAddressSubtitle}>
                      {addressItem.floorUnitRoom ||
                        "No floor/unit/room provided"}
                    </Text>
                    <Text style={styles.savedAddressSubtitle}>
                      {addressItem.placeAddress}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={styles.manageAddressesButtonSecondary}
                onPress={() => navigation.navigate("DeliveryAddresses")}
                activeOpacity={0.85}
              >
                <Text style={styles.manageAddressesButtonSecondaryText}>
                  Manage Addresses
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Delivery Notes */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Delivery Notes</Text>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Instructions for rider (optional)..."
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        {/* Payment Method */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <CreditCard size={20} color="#2C2C2C" />
            <Text style={styles.sectionTitle}>Payment Method</Text>
          </View>
          <View style={styles.paymentOption}>
            <View style={styles.radioSelected} />
            <Text style={styles.paymentText}>Cash on Delivery (COD)</Text>
          </View>
        </View>

        {/* Order Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order Summary</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Subtotal ({items.length} items)</Text>
            <Text style={styles.value}>₱{subtotal.toFixed(2)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Delivery Fee</Text>
            <Text style={styles.value}>₱{deliveryFee.toFixed(2)}</Text>
          </View>
          <View style={[styles.row, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>₱{total.toFixed(2)}</Text>
          </View>
        </View>

        {isSearchingRider ? (
          <View style={styles.searchingNotice}>
            <ActivityIndicator size="small" color="#1D4ED8" />
            <Text style={styles.searchingNoticeTitle}>
              Searching for available riders...
            </Text>
            <Text style={styles.searchingNoticeText}>
              We assign riders in realtime and wait for accept or decline before
              moving to the next rider. Timeout only starts when no riders are
              currently available.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.placeOrderButton, loading && styles.disabledButton]}
          onPress={handlePlaceOrder}
          disabled={loading || addressesLoading || isSearchingRider}
        >
          {loading || isSearchingRider ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text
              style={styles.placeOrderText}
            >{`Place Order • ₱${total.toFixed(2)}`}</Text>
          )}
        </TouchableOpacity>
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
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2C2C2C",
  },
  content: {
    padding: 20,
    gap: 20,
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#2C2C2C",
  },
  input: {
    backgroundColor: "#F9F9F9",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: "#2C2C2C",
    minHeight: 48,
  },
  addressesList: {
    gap: 10,
  },
  addressLoadingState: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  addressLoadingText: {
    fontSize: 13,
    color: "#555555",
    fontWeight: "500",
  },
  addressEmptyState: {
    backgroundColor: "#F9F9F9",
    borderRadius: 8,
    padding: 12,
    gap: 10,
  },
  addressEmptyText: {
    fontSize: 13,
    color: "#666666",
  },
  savedAddressCard: {
    backgroundColor: "#F9F9F9",
    borderWidth: 1,
    borderColor: "#ECECEC",
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  savedAddressCardSelected: {
    borderColor: "#2C2C2C",
  },
  savedAddressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  savedAddressTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2C2C2C",
    flex: 1,
  },
  savedAddressSubtitle: {
    fontSize: 12,
    color: "#666666",
  },
  savedAddressSelectedBadge: {
    backgroundColor: "#E8ECF2",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  savedAddressSelectedBadgeText: {
    fontSize: 11,
    color: "#2C2C2C",
    fontWeight: "700",
  },
  manageAddressesButton: {
    alignSelf: "flex-start",
    borderRadius: 8,
    backgroundColor: "#2C2C2C",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  manageAddressesButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  manageAddressesButtonSecondary: {
    alignSelf: "flex-start",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DADADA",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  manageAddressesButtonSecondaryText: {
    color: "#2C2C2C",
    fontSize: 12,
    fontWeight: "600",
  },
  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    backgroundColor: "#F9F9F9",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#2C2C2C",
  },
  radioSelected: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#2C2C2C",
    borderWidth: 4,
    borderColor: "#E0E0E0",
  },
  paymentText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2C2C2C",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: "#666",
  },
  value: {
    fontSize: 14,
    color: "#2C2C2C",
  },
  totalRow: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2C2C2C",
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2F5A44",
  },
  footer: {
    padding: 24,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  placeOrderButton: {
    backgroundColor: "#2C2C2C",
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  disabledButton: {
    opacity: 0.7,
  },
  placeOrderText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  searchingNotice: {
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    gap: 6,
  },
  searchingNoticeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E3A8A",
  },
  searchingNoticeText: {
    fontSize: 13,
    color: "#1E40AF",
    lineHeight: 18,
  },
});
