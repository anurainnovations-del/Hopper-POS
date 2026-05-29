import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  Search,
  SlidersHorizontal,
  Clock,
  MapPin,
  ChevronRight,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MainStackParamList } from "@/navigation/types";
import { locationService } from "@/services/location.service";
import { haversineDistanceKm, pointToCoordinates } from "@/utils/geo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { StoreCategory } from "@hopper/types";

interface StoreItem {
  id: string;
  name: string;
  address: string;
  image_url: string | null;
  is_open: boolean;
  is_active: boolean;
  coordinates: { x: number; y: number } | null;
  category_ids: number[];
}

const DEFAULT_BANNER =
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600";

function getEta(distanceKm: number): string {
  if (distanceKm < 0) return "–";
  const minutes = Math.round((distanceKm / 20) * 60);
  if (minutes < 2) return "< 5 min";
  if (minutes < 60) return `${Math.max(5, minutes)}-${Math.max(10, minutes + 5)} min`;
  return `${Math.round(minutes / 60)} hr`;
}

export const StoresScreen: React.FC = () => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const init = async (showFullScreenLoading = true) => {
    if (showFullScreenLoading) {
      setLoading(true);
    }
    // Location (best effort)
    const locResult = await locationService.getBestEffortLocation();
    if (locResult.success) {
      setUserLat(locResult.data.lat);
      setUserLng(locResult.data.lng);
    }

    // Categories
    const { data: catData } = await supabase
      .from("store_categories")
      .select("id, name, created_at, updated_at")
      .order("name");
    if (catData) setCategories(catData as StoreCategory[]);

    // Stores with category join
    try {
      const { data, error } = await supabase
        .from("stores")
        .select(`id, name, address, image_url, is_open, is_active, coordinates, store_category_relations(category_id)`)
        .eq("is_active", true)
        .order("name");

      if (error) {
        console.error("Error fetching stores:", error);
      } else if (data) {
        const formatted = data.map((d: any) => ({
          ...d,
          category_ids: d.store_category_relations?.map((r: any) => r.category_id) || []
        }));
        setStores(formatted as StoreItem[]);
      }
    } catch (e) {
      console.error("Exception fetching stores:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    init(true);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await init(false);
    setRefreshing(false);
  };

  const getDistance = (store: StoreItem): number => {
    if (userLat !== null && userLng !== null) {
      const storeCoords = pointToCoordinates(store.coordinates);
      if (storeCoords) {
        return haversineDistanceKm({ lat: userLat, lng: userLng }, storeCoords);
      }
    }
    return -1;
  };

  const filteredStores = stores.filter((store) => {
    const q = searchQuery.toLowerCase();
    if (!q && selectedCategoryId === null) return true;

    // Category filter
    if (selectedCategoryId !== null && !store.category_ids?.includes(selectedCategoryId)) {
      return false;
    }

    // Search: match store name OR category name
    if (q) {
      const matchesName = store.name.toLowerCase().includes(q);
      const matchesAddress = store.address.toLowerCase().includes(q);
      const matchesCategory = store.category_ids?.some(cid => {
        const cat = categories.find((c) => c.id === cid);
        return cat?.name?.toLowerCase().includes(q);
      }) ?? false;
      if (!matchesName && !matchesAddress && !matchesCategory) return false;
    }

    return true;
  });

  const handleStorePress = (store: StoreItem) => {
    navigation.navigate("StoreDetail", { storeId: store.id, storeName: store.name });
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 50) }]}>
        <View>
          <Text style={styles.headerSubtitle}>Hopper POS</Text>
          <Text style={styles.headerTitle}>Browse Stores<Text style={styles.brandDot}>.</Text></Text>
        </View>
      </View>

      {/* Store List */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#2F5A44" />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={["#2F5A44"]}
              tintColor="#2F5A44"
            />
          }
        >
          {/* Search + Filter */}
          <View style={styles.searchSection}>
            <View style={styles.searchInputContainer}>
              <Search size={18} color="#999999" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search stores or category..."
                placeholderTextColor="#CCCCCC"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
            <TouchableOpacity style={styles.filterButton} activeOpacity={0.8}>
              <SlidersHorizontal size={18} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          {/* Category Chips — horizontal scroll */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoriesContainer}
            contentContainerStyle={styles.categoriesContent}
          >
            {/* "All" chip */}
            <TouchableOpacity
              style={[styles.categoryChip, selectedCategoryId === null && styles.categoryChipActive]}
              onPress={() => setSelectedCategoryId(null)}
            >
              <Text style={[styles.categoryChipText, selectedCategoryId === null && styles.categoryChipTextActive]}>
                All
              </Text>
            </TouchableOpacity>

            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryChip, selectedCategoryId === cat.id && styles.categoryChipActive]}
                onPress={() => setSelectedCategoryId(cat.id)}
              >
                <Text style={[styles.categoryChipText, selectedCategoryId === cat.id && styles.categoryChipTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {filteredStores.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No stores found</Text>
              <Text style={styles.emptyText}>Try adjusting your search or filters.</Text>
            </View>
          ) : (
            filteredStores.map((store) => {
              const distKm = getDistance(store);
              const distLabel = distKm >= 0 ? `${distKm.toFixed(1)} km` : "–";
              const eta = getEta(distKm);
              const storeCategories = store.category_ids?.map(cid => categories.find((c) => c.id === cid)?.name).filter(Boolean) || [];

              return (
                <TouchableOpacity
                  key={store.id}
                  style={styles.storeCard}
                  activeOpacity={0.85}
                  onPress={() => handleStorePress(store)}
                >
                  {/* Banner */}
                  <View style={styles.bannerContainer}>
                    <Image
                      source={{ uri: store.image_url || DEFAULT_BANNER }}
                      style={styles.storeBanner}
                    />
                    {!store.is_open && (
                      <View style={styles.closedOverlay}>
                        <Text style={styles.closedText}>CLOSED</Text>
                      </View>
                    )}
                    <View style={[styles.statusPill, store.is_open ? styles.statusOpen : styles.statusClosed]}>
                      <Text style={styles.statusPillText}>{store.is_open ? "Open" : "Closed"}</Text>
                    </View>
                    {storeCategories.length > 0 && (
                      <View style={styles.categoryPill}>
                        <Text style={styles.categoryPillText}>{storeCategories.join(", ")}</Text>
                      </View>
                    )}
                  </View>

                  {/* Info */}
                  <View style={styles.storeInfo}>
                    <Text style={styles.storeName} numberOfLines={1}>{store.name}</Text>
                    <Text style={styles.storeAddress} numberOfLines={1}>{store.address}</Text>

                    <View style={styles.metaRow}>
                      <View style={styles.metaItem}>
                        <MapPin size={13} color="#999" strokeWidth={2} />
                        <Text style={styles.metaText}>{distLabel}</Text>
                      </View>
                      <View style={styles.metaDivider} />
                      <View style={styles.metaItem}>
                        <Clock size={13} color="#999" strokeWidth={2} />
                        <Text style={styles.metaText}>{eta}</Text>
                      </View>
                      <View style={styles.chevronContainer}>
                        <ChevronRight size={16} color="#CCCCCC" strokeWidth={2} />
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F6F6" },
  header: {
    paddingHorizontal: 24, paddingBottom: 16, backgroundColor: "#FFFFFF",
    zIndex: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 4
  },
  headerSubtitle: { fontSize: 11, color: "#2F5A44", fontWeight: "800", marginBottom: 2, letterSpacing: 0.5, textTransform: "uppercase" },
  headerTitle: { fontSize: 28, fontWeight: "700", color: "#2C2C2C", letterSpacing: -0.5 },
  brandDot: { color: "#2F5A44" },
  searchSection: { flexDirection: "row", gap: 12, paddingTop: 12 },
  searchInputContainer: {
    flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF",
    height: 50, borderRadius: 16, paddingHorizontal: 16,
    shadowColor: "#444444ff", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 5, elevation: 2,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 14, fontWeight: "500", color: "#2C2C2C" },
  filterButton: {
    width: 50, height: 50, backgroundColor: "#2C2C2C", borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  categoriesContainer: { maxHeight: 46 },
  categoriesContent: { gap: 10, paddingRight: 20, paddingBottom: 4 },
  categoryChip: {
    paddingHorizontal: 18, paddingVertical: 9, borderRadius: 18,
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E8E8E8",
  },
  categoryChipActive: { backgroundColor: "#2C2C2C", borderColor: "#2C2C2C" },
  categoryChipText: { fontSize: 13, fontWeight: "600", color: "#666666" },
  categoryChipTextActive: { color: "#FFFFFF" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 80 },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 130, gap: 16 },
  emptyState: { alignItems: "center", paddingTop: 60, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#2C2C2C", marginBottom: 8 },
  emptyText: { fontSize: 14, color: "#999999", textAlign: "center", lineHeight: 20 },
  storeCard: {
    backgroundColor: "#FFFFFF", borderRadius: 20, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  bannerContainer: { position: "relative" },
  storeBanner: { width: "100%", height: 160, backgroundColor: "#EEEEEE" },
  closedOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center" },
  closedText: { fontSize: 22, fontWeight: "700", color: "#FFFFFF", letterSpacing: 3 },
  statusPill: { position: "absolute", top: 12, right: 12, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  statusOpen: { backgroundColor: "rgba(34, 197, 94, 0.9)" },
  statusClosed: { backgroundColor: "rgba(120, 120, 120, 0.85)" },
  statusPillText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF", textTransform: "uppercase", letterSpacing: 0.5 },
  categoryPill: {
    position: "absolute", top: 12, left: 12, backgroundColor: "rgba(44,44,44,0.75)",
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12,
  },
  categoryPillText: { fontSize: 11, fontWeight: "600", color: "#FFFFFF" },
  storeInfo: { padding: 16 },
  storeName: { fontSize: 17, fontWeight: "700", color: "#2C2C2C", marginBottom: 3, letterSpacing: -0.2 },
  storeAddress: { fontSize: 13, color: "#999999", marginBottom: 12 },
  metaRow: { flexDirection: "row", alignItems: "center", paddingTop: 12, borderTopWidth: 1, borderTopColor: "#F0F0F0" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { fontSize: 13, color: "#888888", fontWeight: "500" },
  metaDivider: { width: 1, height: 14, backgroundColor: "#E0E0E0", marginHorizontal: 12 },
  chevronContainer: { marginLeft: "auto" },
});
