import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { X, Minus, Plus, ShoppingBag, Check } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useCart } from "@/contexts/CartContext";
import type { MainStackParamList } from "@/navigation/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createModifiersAPI } from "@hopper/api";
import { type Modifier, type ModifierGroup } from "@hopper/types";

type ProductDetailRouteProp = RouteProp<MainStackParamList, "ProductDetail">;
type ProductDetailNavigationProp =
  NativeStackNavigationProp<MainStackParamList>;

interface ProductData {
  id: string | number;
  name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  current_stock: number;
  store_id: string;
  category_id: string | number | null;
  created_at: string;
  updated_at: string;
}

export const ProductDetailScreen = () => {
  const route = useRoute<ProductDetailRouteProp>();
  const navigation = useNavigation<ProductDetailNavigationProp>();
  const { productId, storeId } = route.params;
  const [product, setProduct] = useState<ProductData | null>(null);
  const [modifierGroups, setModifierGroups] = useState<ModifierGroup[]>([]);
  const [selectedModifiers, setSelectedModifiers] = useState<Modifier[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const { addToCart, getCartTotalItems } = useCart();
  const totalItems = getCartTotalItems(storeId);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const fetchProductAndModifiers = async () => {
      try {
        const { data, error } = await supabase
          .from("inventory_items")
          .select(
            "id, current_stock, price, updated_at, store_id, products (id, name, description, image_url, category_id, created_at)",
          )
          .eq("store_id", storeId)
          .eq("product_id", productId)
          .single();

        if (error) {
          console.error("Error loading product:", error);
        } else if (data) {
          const p = data.products as any;
          setProduct({
            id: p?.id ?? productId,
            name: p?.name ?? "",
            description: p?.description ?? null,
            image_url: p?.image_url ?? null,
            price: data.price,
            current_stock: data.current_stock,
            store_id: data.store_id,
            category_id: p?.category_id ?? null,
            created_at: p?.created_at ?? "",
            updated_at: data.updated_at,
          });

          // Fetch Modifiers
          const modApi = createModifiersAPI(supabase);
          const modResult = await modApi.getGroupsForProduct(Number(p?.id ?? productId));
          if (modResult.success && modResult.data) {
            setModifierGroups(modResult.data);
          }
        }
      } catch (e) {
        console.error("Exception loading product:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchProductAndModifiers();
  }, [productId, storeId]);

  const toggleModifier = (group: ModifierGroup, modifier: Modifier) => {
    setSelectedModifiers((prev) => {
      const isSelected = prev.some((m) => m.id === modifier.id);
      
      if (isSelected) {
        return prev.filter((m) => m.id !== modifier.id);
      } else {
        // Handle max_selections
        const groupModifiers = group.modifiers?.map(m => m.id) || [];
        const selectedFromGroup = prev.filter(m => groupModifiers.includes(m.id));
        
        if (group.max_selections === 1) {
          // Radio behavior: replace existing selection from this group
          const others = prev.filter(m => !groupModifiers.includes(m.id));
          return [...others, modifier];
        } else if (selectedFromGroup.length < group.max_selections) {
          // Multi-select behavior
          return [...prev, modifier];
        }
        return prev;
      }
    });
  };

  const totalPrice = (product ? product.price : 0) + selectedModifiers.reduce((sum, m) => sum + Number(m.price_delta || 0), 0);

  const handleAddToCart = async () => {
    if (!product) return;
    
    // Check required modifier groups
    for (const group of modifierGroups) {
      if (group.required) {
        const groupModifierIds = group.modifiers?.map(m => m.id) || [];
        const hasSelection = selectedModifiers.some(m => groupModifierIds.includes(m.id));
        if (!hasSelection) {
          Alert.alert("Selection Required", `Please select an option from "${group.name}".`);
          return;
        }
      }
    }

    const { success, error } = await addToCart(product as any, quantity, storeId, selectedModifiers);
    if (success) {
      navigation.replace("Cart");
    } else if (error) {
      Alert.alert("Cart Error", error);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2F5A44" />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Product not found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        <View style={styles.imageContainer}>
          <Image
            source={{
              uri: product.image_url || "https://via.placeholder.com/400",
            }}
            style={styles.productImage}
          />
        </View>
        <View style={styles.infoContainer}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.productPrice}>₱{product.price.toFixed(2)}</Text>
          {product.description ? (
            <>
              <Text style={styles.sectionLabel}>Description</Text>
              <Text style={styles.productDescription}>
                {product.description}
              </Text>
            </>
          ) : null}
          <Text style={styles.stockText}>
            {product.current_stock > 0
              ? `${product.current_stock} in stock`
              : "Out of stock"}
          </Text>

          {modifierGroups.length > 0 && (
            <View style={styles.modifiersContainer}>
              {modifierGroups.map((group) => (
                <View key={group.id} style={styles.modifierGroup}>
                  <View style={styles.modifierGroupHeader}>
                    <Text style={styles.modifierGroupName}>{group.name}</Text>
                    {group.required && <View style={styles.requiredBadge}><Text style={styles.requiredText}>REQUIRED</Text></View>}
                  </View>
                  {group.description && <Text style={styles.modifierGroupDesc}>{group.description}</Text>}
                  
                  <View style={styles.modifiersList}>
                    {group.modifiers?.map((mod) => {
                      const isSelected = selectedModifiers.some(m => m.id === mod.id);
                      return (
                        <TouchableOpacity
                          key={mod.id}
                          style={[styles.modifierItem, isSelected && styles.modifierItemSelected]}
                          onPress={() => toggleModifier(group, mod)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.modifierInfo}>
                            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                              {isSelected && <Check size={12} color="#FFF" strokeWidth={3} />}
                            </View>
                            <Text style={[styles.modifierName, isSelected && styles.modifierNameSelected]}>{mod.name}</Text>
                          </View>
                          {mod.price_delta !== 0 && (
                            <Text style={[styles.modifierPrice, isSelected && styles.modifierNameSelected]}>
                              +₱{Number(mod.price_delta).toFixed(2)}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.floatingHeader, { top: Math.max(insets.top + 10, 16) }]}>
        <TouchableOpacity
          style={styles.floatingIconButton}
          onPress={() => navigation.goBack()}
        >
          <X color="#2C2C2C" size={24} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.floatingIconButton}
          onPress={() => navigation.navigate("Cart")}
        >
          <ShoppingBag color="#2C2C2C" size={24} />
          {totalItems > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{totalItems}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.actionBar}>
        <View style={styles.quantitySelector}>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => setQuantity((q) => Math.max(1, q - 1))}
          >
            <Minus size={18} color="#2C2C2C" strokeWidth={2.5} />
          </TouchableOpacity>
          <Text style={styles.quantityText}>{quantity}</Text>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() =>
              setQuantity((q) => Math.min(product.current_stock, q + 1))
            }
          >
            <Plus size={18} color="#2C2C2C" strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[
            styles.addToCartButton,
            product.current_stock === 0 && styles.disabledButton,
          ]}
          onPress={handleAddToCart}
          disabled={product.current_stock === 0}
        >
          <Text style={styles.addToCartText}>
            Add to Cart · ₱{(totalPrice * quantity).toFixed(2)}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F6F6" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { fontSize: 16, color: "#999999" },
  floatingHeader: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  floatingIconButton: {
    width: 44,
    height: 44,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    backgroundColor: "#2F5A44",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 9, fontWeight: "800", color: "#FFFFFF" },
  scrollContent: { paddingBottom: 130 },
  imageContainer: { width: "100%", height: 350 },
  productImage: { width: "100%", height: "100%", backgroundColor: "#F0F0F0" },
  infoContainer: { padding: 24, gap: 8 },
  productName: {
    fontSize: 24,
    fontWeight: "800",
    color: "#2C2C2C",
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  productPrice: {
    fontSize: 22,
    fontWeight: "800",
    color: "#2F5A44",
    letterSpacing: -0.3,
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#999999",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 16,
  },
  productDescription: { fontSize: 15, color: "#555555", lineHeight: 22 },
  stockText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#888888",
    marginTop: 8,
  },
  actionBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },
  quantitySelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F6F6F6",
    borderRadius: 14,
    padding: 8,
  },
  qtyButton: {
    width: 32,
    height: 32,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  quantityText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2C2C2C",
    minWidth: 24,
    textAlign: "center",
  },
  addToCartButton: {
    flex: 1,
    backgroundColor: "#2C2C2C",
    borderRadius: 16,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledButton: { backgroundColor: "#CCCCCC" },
  addToCartText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  modifiersContainer: {
    marginTop: 24,
    gap: 24,
  },
  modifierGroup: {
    gap: 12,
  },
  modifierGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modifierGroupName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2C2C2C',
  },
  requiredBadge: {
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  requiredText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2F5A44',
  },
  modifierGroupDesc: {
    fontSize: 13,
    color: '#888888',
    marginTop: -8,
  },
  modifiersList: {
    gap: 8,
  },
  modifierItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  modifierItemSelected: {
    borderColor: '#2C2C2C',
    backgroundColor: '#F9F9F9',
  },
  modifierInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CCCCCC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#2C2C2C',
    borderColor: '#2C2C2C',
  },
  modifierName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#444444',
  },
  modifierNameSelected: {
    color: '#2C2C2C',
  },
  modifierPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666666',
  },
});
