import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { ChevronLeft, Trash2, Minus, Plus, Store as StoreIcon } from "lucide-react-native";
import { useCart } from "@/contexts/CartContext";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MainStackParamList } from "@/navigation/types";
import { supabase } from "@/lib/supabase";
import { Store } from "@hopper/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type CartScreenNavigationProp = NativeStackNavigationProp<MainStackParamList>;

export const CartScreen = () => {
  const navigation = useNavigation<CartScreenNavigationProp>();
  const { carts, removeFromCart, updateQuantity, clearCart, globalTotalItems, getCartSubtotal } = useCart();
  
  const [stores, setStores] = useState<Record<string, Store>>({});
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const fetchStores = async () => {
      const storeIds = Object.keys(carts);
      if (storeIds.length === 0) {
        setLoading(false);
        return;
      }
      
      const { data, error } = await supabase
        .from("stores")
        .select("*")
        .in("id", storeIds);
        
      if (!error && data) {
        const storesMap = data.reduce((acc, store) => {
          acc[store.id] = store;
          return acc;
        }, {} as Record<string, Store>);
        setStores(storesMap);
      }
      setLoading(false);
    };

    fetchStores();
  }, [carts]);

  const handleCheckout = (storeId: string) => {
    navigation.navigate("Checkout", { storeId, storeName: stores[storeId]?.name });
  };

  const handleClearCart = (storeId: string) => {
    Alert.alert("Clear Cart", "Are you sure you want to remove all items from this store?", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: () => clearCart(storeId) },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#2F5A44" />
      </View>
    );
  }

  if (globalTotalItems === 0) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 20) }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <ChevronLeft color="#2C2C2C" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Cart<Text style={{color: "#2F5A44"}}>.</Text></Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Your cart is empty</Text>
          <TouchableOpacity style={styles.browseButton} onPress={() => navigation.navigate("HomeTabs")}>
            <Text style={styles.browseButtonText}>Browse Stores</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const storeIds = Object.keys(carts);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 20) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft color="#2C2C2C" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Carts<Text style={{color: "#2F5A44"}}>.</Text></Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {storeIds.map((storeId) => {
          const items = carts[storeId];
          const store = stores[storeId];
          const subtotal = getCartSubtotal(storeId);
          if (!items || items.length === 0) return null;

          return (
            <View key={storeId} style={styles.storeSection}>
              <View style={styles.storeHeader}>
                <View style={[styles.row, { gap: 8 }]}>
                  <StoreIcon size={20} color="#2C2C2C" />
                  <Text style={styles.storeName}>{store ? store.name : "Loading..."}</Text>
                </View>
                <TouchableOpacity onPress={() => handleClearCart(storeId)}>
                  <Trash2 color="#2F5A44" size={18} />
                </TouchableOpacity>
              </View>

              {items.map((item) => (
                <View key={item.product.id} style={styles.cartItem}>
                  <Image
                    source={{ uri: item.product.image_url || "https://via.placeholder.com/100" }}
                    style={styles.itemImage}
                  />
                  <View style={styles.itemDetails}>
                    <Text style={styles.itemName} numberOfLines={1}>{item.product.name}</Text>
                    {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                      <Text style={styles.itemModifiers}>
                        {item.selectedModifiers.map(m => m.name).join(", ")}
                      </Text>
                    )}
                    <Text style={styles.itemPrice}>
                      ₱{(item.unitPrice + (item.selectedModifiers || []).reduce((s, m) => s + Number(m.price_delta || 0), 0)).toFixed(2)}
                    </Text>
                    <View style={styles.quantityControls}>
                      <TouchableOpacity 
                        style={styles.qtyButton} 
                        onPress={() => updateQuantity(item.product.id, item.quantity - 1, storeId, item.selectedModifiers?.map(m => m.id))}
                      >
                        <Minus size={16} color="#2C2C2C" />
                      </TouchableOpacity>
                      <Text style={styles.qtyText}>{item.quantity}</Text>
                      <TouchableOpacity 
                        style={styles.qtyButton} 
                        onPress={() => updateQuantity(item.product.id, item.quantity + 1, storeId, item.selectedModifiers?.map(m => m.id))}
                      >
                        <Plus size={16} color="#2C2C2C" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.itemTotal}>
                    <Text style={styles.totalText}>
                      ₱{((item.unitPrice + (item.selectedModifiers || []).reduce((s, m) => s + Number(m.price_delta || 0), 0)) * item.quantity).toFixed(2)}
                    </Text>
                  </View>
                </View>
              ))}

              <View style={styles.storeFooter}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryValue}>₱{subtotal.toFixed(2)}</Text>
                </View>
                <TouchableOpacity style={styles.checkoutButton} onPress={() => handleCheckout(storeId)}>
                  <Text style={styles.checkoutText}>Checkout</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F6F6" },
  centered: { justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingBottom: 16, paddingHorizontal: 20,
    backgroundColor: "#FFFFFF", 
    zIndex: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 4
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#2C2C2C" },
  content: { padding: 20, gap: 24 },
  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { fontSize: 16, color: "#999", marginBottom: 20 },
  browseButton: { paddingVertical: 12, paddingHorizontal: 24, backgroundColor: "#2C2C2C", borderRadius: 8 },
  browseButtonText: { color: "#FFFFFF", fontWeight: "600" },
  storeSection: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 16 },
  storeHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  storeName: { fontSize: 16, fontWeight: "700", color: "#2C2C2C" },
  cartItem: { flexDirection: "row", backgroundColor: "#F9F9F9", borderRadius: 12, padding: 12 },
  itemImage: { width: 80, height: 80, borderRadius: 8, backgroundColor: "#EEE" },
  itemDetails: { flex: 1, marginLeft: 12, justifyContent: "space-between" },
  itemName: { fontSize: 14, fontWeight: "600", color: "#2C2C2C" },
  itemModifiers: { fontSize: 12, color: "#888888", marginTop: 2 },
  itemPrice: { fontSize: 14, color: "#666", marginTop: 2 },
  quantityControls: { flexDirection: "row", alignItems: "center", gap: 12 },
  qtyButton: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#E0E0E0", justifyContent: "center", alignItems: "center" },
  qtyText: { fontSize: 14, fontWeight: "600" },
  itemTotal: { justifyContent: "flex-end", paddingBottom: 4 },
  totalText: { fontSize: 14, fontWeight: "700", color: "#2C2C2C" },
  storeFooter: { borderTopWidth: 1, borderTopColor: "#F0F0F0", paddingTop: 16, gap: 12 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 14, color: "#666" },
  summaryValue: { fontSize: 14, fontWeight: "600", color: "#2C2C2C" },
  checkoutButton: { backgroundColor: "#2F5A44", height: 48, borderRadius: 24, justifyContent: "center", alignItems: "center" },
  checkoutText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
