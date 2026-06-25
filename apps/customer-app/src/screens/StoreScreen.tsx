import React, { useEffect, useState, useRef, useMemo } from "react";
import type { ProductWithInventory, Store, ProductCategory } from "@hopper/types";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Dimensions,
  Animated,
  ScrollView,
  RefreshControl,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { supabase } from "@/lib/supabase";
import {
  ChevronLeft,
  MapPin,
  Search,
  Plus,
  ShoppingCart,
  List,
  X,
  Store as StoreIcon,
  ShoppingBag,
  Loader2
} from "lucide-react-native";
import { createModifiersAPI } from "@hopper/api";
import { useCart } from "@/contexts/CartContext";
import { MainStackParamList } from "@/navigation/types";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type StoreScreenRouteProp = RouteProp<MainStackParamList, "StoreDetail">;
type StoreScreenNavigationProp = NativeStackNavigationProp<MainStackParamList>;

const { width } = Dimensions.get("window");
const HERO_HEIGHT = 220;

export const StoreScreen = () => {
  const route = useRoute<StoreScreenRouteProp>();
  const navigation = useNavigation<StoreScreenNavigationProp>();
  const { storeId, storeName } = route.params;

  const [products, setProducts] = useState<ProductWithInventory[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeDetails, setStoreDetails] = useState<Store | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [processingProductIds, setProcessingProductIds] = useState<Set<string | number>>(new Set());

  const { addToCart, getCartTotalItems } = useCart();
  const totalItems = getCartTotalItems(storeId);
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef<ScrollView>(null);
  const sectionOffsets = useRef<{ [key: number]: number }>({});
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async (showFullScreenLoading = true) => {
    try {
      if (showFullScreenLoading) {
        setLoading(true);
      }
      const [{ data: storeData }, { data: catData }, { data: prodData }] = await Promise.all([
        supabase.from("stores").select("*").eq("id", storeId).single(),
        supabase.from("product_categories").select("*").eq("store_id", storeId),
        supabase
          .from("inventory_items")
          .select(`id, current_stock, price, updated_at, products (id, name, description, image_url, category_id, created_at)`)
          .eq("store_id", storeId)
          .gt("current_stock", 0),
      ]);

      if (storeData) setStoreDetails(storeData as Store);
      if (catData) setCategories(catData as ProductCategory[]);
      if (prodData) {
        const mapped = prodData.map((item: any) => ({
          id: item.products?.id ?? item.id,
          name: item.products?.name || "",
          description: item.products?.description || "",
          image_url: item.products?.image_url || "",
          category_id: item.products?.category_id ?? null,
          created_at: item.products?.created_at || "",
          updated_at: item.updated_at,
          inventory: {
            id: item.id,
            store_id: storeId,
            product_id: item.products?.id ?? item.id,
            price: item.price,
            current_stock: item.current_stock,
            updated_at: item.updated_at,
          },
        }));
        setProducts(mapped);
      }
    } catch (e) {
      console.error("Exception loading data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(true);
  }, [storeId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData(false);
    setRefreshing(false);
  };

  const handleAddToCart = async (product: ProductWithInventory) => {
    if (processingProductIds.has(product.id)) return;

    try {
      setProcessingProductIds(prev => new Set(prev).add(product.id));
      
      const modApi = createModifiersAPI(supabase);
      const modResult = await modApi.getGroupsForProduct(Number(product.id));
      
      if (modResult.success && modResult.data && modResult.data.length > 0) {
        // Has modifiers, must navigate to detail screen for customization
        navigation.navigate("ProductDetail", { productId: product.id, storeId });
      } else {
        // No modifiers, safe to add directly
        const { success, error } = await addToCart(product, 1, storeId);
        if (!success && error) Alert.alert("Cart Error", error);
      }
    } catch (err) {
      console.error("Error in direct add to cart:", err);
      // Fallback: navigate to detail screen if check fails
      navigation.navigate("ProductDetail", { productId: product.id, storeId });
    } finally {
      setProcessingProductIds(prev => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
    }
  };

  const sections = useMemo(() => {
    const filtered = products.filter((p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const grouped: Record<string, ProductWithInventory[]> = {};
    const uncategorized: ProductWithInventory[] = [];

    filtered.forEach((p) => {
      if (!p.category_id) {
        uncategorized.push(p);
      } else {
        const cat = categories.find((c) => c.id === p.category_id);
        const catName = cat ? (cat.name || "Unknown") : "Unknown";
        if (!grouped[catName]) grouped[catName] = [];
        grouped[catName].push(p);
      }
    });

    const result = Object.entries(grouped)
      .map(([title, data]) => ({ title, data }))
      .sort((a, b) => a.title.localeCompare(b.title));

    if (uncategorized.length > 0) {
      result.push({ title: "Others", data: uncategorized });
    }

    return result;
  }, [products, categories, searchQuery]);

  const headerOpacity = scrollY.interpolate({
    inputRange: [HERO_HEIGHT - 100, HERO_HEIGHT - 20],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const scrollToSection = (index: number) => {
    setShowCategoryModal(false);
    const yOffset = sectionOffsets.current[index];
    if (yOffset !== undefined && scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: yOffset, animated: true });
    }
  };

  const renderImage = (url: string | null | undefined, style: any, isStore = true) => {
    if (url && url !== 'https://via.placeholder.com/150' && url !== 'https://via.placeholder.com/400x200' && url !== 'https://via.placeholder.com/800x400') {
      return <Image source={{ uri: url }} style={style} />;
    }
    return (
      <View style={[style, styles.fallbackImageContainer]}>
        {isStore ? <StoreIcon size={32} color="#CCCCCC" /> : <ShoppingBag size={32} color="#CCCCCC" />}
      </View>
    );
  };

  const renderListProduct = (item: ProductWithInventory) => (
    <TouchableOpacity
      key={item.id}
      style={styles.productCardList}
      onPress={() => navigation.navigate("ProductDetail", { productId: item.id, storeId })}
      activeOpacity={0.85}
    >
      <View style={styles.productInfoList}>
        <Text style={styles.productNameList} numberOfLines={2}>{item.name}</Text>
        {item.description ? (
          <Text style={styles.productDescList} numberOfLines={2}>{item.description}</Text>
        ) : null}
        <Text style={styles.productPriceList}>₱{(item.inventory?.price ?? 0).toFixed(2)}</Text>
      </View>
      <View style={styles.productImageContainerList}>
        {renderImage(item.image_url, styles.productImageList, false)}
        <TouchableOpacity 
          style={[styles.addButtonList, processingProductIds.has(item.id) && styles.addButtonDisabled]} 
          onPress={() => handleAddToCart(item)}
          disabled={processingProductIds.has(item.id)}
        >
          {processingProductIds.has(item.id) ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Plus size={16} color="#FFFFFF" strokeWidth={3} />
          )}
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const renderGridProduct = (item: ProductWithInventory) => (
    <TouchableOpacity
      key={item.id}
      style={styles.productCardGrid}
      onPress={() => navigation.navigate("ProductDetail", { productId: item.id, storeId })}
      activeOpacity={0.85}
    >
      {renderImage(item.image_url, styles.productImageGrid, false)}
      <View style={styles.productInfoGrid}>
        <Text style={styles.productNameGrid} numberOfLines={2}>{item.name}</Text>
        <View style={styles.productFooterGrid}>
          <Text style={styles.productPriceGrid}>₱{(item.inventory?.price ?? 0).toFixed(2)}</Text>
          <TouchableOpacity 
            style={[styles.addButtonGrid, processingProductIds.has(item.id) && styles.addButtonDisabled]} 
            onPress={() => handleAddToCart(item)}
            disabled={processingProductIds.has(item.id)}
          >
            {processingProductIds.has(item.id) ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Plus size={16} color="#FFFFFF" strokeWidth={3} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={{ zIndex: 1 }}>
      <Animated.View style={[styles.heroImageContainer, {
        transform: [
          {
            scale: scrollY.interpolate({
              inputRange: [-100, 0],
              outputRange: [1.5, 1],
              extrapolateLeft: "extend",
              extrapolateRight: "clamp",
            }),
          },
        ],
      }]}>
        {renderImage(storeDetails?.image_url, styles.heroImage, true)}
        <View style={styles.heroOverlay} />
      </Animated.View>

      <View style={styles.floatingStoreCard}>
        <View style={styles.floatingStoreContent}>
          {renderImage(storeDetails?.image_url, styles.storeAvatar, true)}
          <View style={styles.floatingStoreText}>
            <Text style={styles.floatingStoreName}>{storeDetails?.name || storeName}</Text>
            <View style={styles.storeMetaRow}>
              <MapPin size={14} color="#666" />
              <Text style={styles.storeAddress} numberOfLines={1}>
                {storeDetails?.address || "Address not available"}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.searchSection}>
        <View style={styles.searchInputContainer}>
          <Search size={18} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search menu..."
            placeholderTextColor="#CCC"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity style={styles.menuIconButton} onPress={() => setShowCategoryModal(true)}>
          <List size={22} color="#2C2C2C" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Sticky Header with Menu Button */}
      <Animated.View style={[styles.stickyHeader, { opacity: headerOpacity, paddingTop: Math.max(insets.top, 20), height: Math.max(insets.top, 20) + 60 }]}>
        <View style={styles.stickyHeaderContent}>
          <Text style={styles.stickyHeaderTitle}>{storeDetails?.name || storeName}</Text>
          <TouchableOpacity style={styles.stickyMenuButton} onPress={() => setShowCategoryModal(true)}>
            <List size={18} color="#2C2C2C" style={{ marginRight: 6 }} />
            <Text style={styles.stickyMenuText}>Menu</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Top Absolute Buttons */}
      <View style={[styles.topButtonsContainer, { top: Math.max(insets.top + 4, 12) }]} pointerEvents="box-none">
        <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()}>
          <ChevronLeft size={24} color="#2C2C2C" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#2F5A44" />
        </View>
      ) : (
        <Animated.ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: false }
          )}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={["#2F5A44"]}
              tintColor="#2F5A44"
            />
          }
        >
          {renderHeader()}

          {sections.map((section, idx) => {
            const isGrid = idx === 0; // Make the first category a Grid layout to represent Best Sellers
            return (
              <View
                key={section.title}
                style={styles.sectionContainer}
                onLayout={(e) => {
                  sectionOffsets.current[idx] = e.nativeEvent.layout.y;
                }}
              >
                <Text style={styles.sectionTitle}>{section.title}</Text>

                {isGrid ? (
                  <View style={styles.productGridContainer}>
                    {section.data.map(item => renderGridProduct(item))}
                  </View>
                ) : (
                  <View style={styles.productListContainer}>
                    {section.data.map(item => renderListProduct(item))}
                  </View>
                )}
              </View>
            );
          })}
        </Animated.ScrollView>
      )}

      {/* Category Bottom Sheet Modal */}
      {showCategoryModal && (
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} onPress={() => setShowCategoryModal(false)} />
          <Animated.View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Menu Categories</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)} style={styles.closeSheet}>
                <X size={24} color="#2C2C2C" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.sheetContent}>
              {sections.map((sec, index) => (
                <TouchableOpacity
                  key={sec.title}
                  style={styles.sheetItem}
                  onPress={() => scrollToSection(index)}
                >
                  <Text style={styles.sheetItemText}>{sec.title}</Text>
                  <Text style={styles.sheetItemCount}>{sec.data.length}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      )}

      {/* Floating Cart Button */}
      {totalItems > 0 && (
        <TouchableOpacity
          style={styles.floatingCartButton}
          activeOpacity={0.85}
          onPress={() => navigation.navigate("Cart")}
        >
          <ShoppingCart width={24} height={24} color="#FFFFFF" strokeWidth={2.5} />
          <View style={styles.floatingCartBadge}>
            <Text style={styles.floatingCartBadgeText}>{totalItems}</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9F9F9" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  topButtonsContainer: {
    position: "absolute",
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 100,
  },
  iconButton: {
    width: 44,
    height: 44,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  floatingCartButton: {
    position: "absolute",
    bottom: 30, right: 20, zIndex: 100,
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: "#2F5A44",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#2F5A44", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 8,
  },
  floatingCartBadge: {
    position: "absolute",
    top: 0, right: 0,
    backgroundColor: "#2C2C2C",
    borderRadius: 12, minWidth: 24, height: 24,
    justifyContent: "center", alignItems: "center",
    borderWidth: 2, borderColor: "#FFFFFF",
  },
  floatingCartBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  stickyHeader: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    backgroundColor: "#FFFFFF",
    zIndex: 50,
    justifyContent: "center",
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EAEAEA",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  stickyHeaderContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  stickyHeaderTitle: { fontSize: 18, fontWeight: "800", color: "#2C2C2C", flex: 1, textAlign: 'center' },
  stickyMenuButton: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#F5F5F5", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16,
  },
  stickyMenuText: { fontSize: 14, fontWeight: "700", color: "#2C2C2C" },
  heroImageContainer: { width: "100%", height: HERO_HEIGHT },
  heroImage: { width: "100%", height: "100%" },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  fallbackImageContainer: { backgroundColor: '#F0F0F0', alignItems: 'center', justifyContent: 'center' },
  floatingStoreCard: {
    backgroundColor: "#FFFFFF", marginHorizontal: 20, marginTop: -40,
    borderRadius: 20, padding: 20,
    shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 8, zIndex: 10,
  },
  floatingStoreContent: { flexDirection: "row", alignItems: "center" },
  storeAvatar: { width: 64, height: 64, borderRadius: 16, marginRight: 16 },
  floatingStoreText: { flex: 1 },
  floatingStoreName: { fontSize: 22, fontWeight: "800", color: "#2C2C2C", marginBottom: 6 },
  storeMetaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  storeAddress: { fontSize: 14, color: "#666", flex: 1 },
  searchSection: { padding: 20, paddingTop: 20, flexDirection: 'row', gap: 12 },
  searchInputContainer: {
    flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: "#EEEEEE",
    borderRadius: 16, paddingHorizontal: 16, height: 50,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 16, color: "#2C2C2C" },
  menuIconButton: {
    width: 50, height: 50, backgroundColor: "#EAEAEA", borderRadius: 16,
    alignItems: "center", justifyContent: "center",
  },
  sectionContainer: { marginBottom: 20 },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: "#2C2C2C", paddingHorizontal: 20, marginBottom: 12 },
  productListContainer: { paddingHorizontal: 20, gap: 16 },
  productCardList: {
    flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  productInfoList: { flex: 1, paddingRight: 12, justifyContent: "space-between" },
  productNameList: { fontSize: 16, fontWeight: "700", color: "#2C2C2C", marginBottom: 4 },
  productDescList: { fontSize: 13, color: "#888", marginBottom: 8, lineHeight: 18 },
  productPriceList: { fontSize: 16, fontWeight: "800", color: "#2F5A44" },
  productImageContainerList: { width: 100, height: 100 },
  productImageList: { width: "100%", height: "100%", borderRadius: 12 },
  addButtonList: {
    position: "absolute", bottom: -6, right: -6, backgroundColor: "#2C2C2C", width: 32, height: 32, borderRadius: 16,
    justifyContent: "center", alignItems: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  productGridContainer: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 20, gap: 14 },
  productCardGrid: {
    width: "47%", backgroundColor: "#FFFFFF", borderRadius: 18, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  productImageGrid: { width: "100%", height: 120 },
  productInfoGrid: { padding: 12 },
  productNameGrid: { fontSize: 14, fontWeight: "700", color: "#2C2C2C", lineHeight: 18, marginBottom: 10, minHeight: 40 },
  productFooterGrid: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  productPriceGrid: { fontSize: 15, fontWeight: "800", color: "#2F5A44" },
  addButtonGrid: { width: 30, height: 30, backgroundColor: "#2C2C2C", borderRadius: 10, alignItems: "center", justifyContent: "center" },
  addButtonDisabled: { backgroundColor: "#888888", opacity: 0.8 },
  modalOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 200, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)" },
  bottomSheet: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 30, borderTopRightRadius: 30, minHeight: 300, maxHeight: "80%", padding: 24 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontWeight: "800", color: "#2C2C2C" },
  closeSheet: { padding: 4, backgroundColor: "#F0F0F0", borderRadius: 16 },
  sheetContent: { marginBottom: 20 },
  sheetItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  sheetItemText: { fontSize: 17, fontWeight: "600", color: "#2C2C2C" },
  sheetItemCount: { fontSize: 15, fontWeight: "700", color: "#999" },
});
