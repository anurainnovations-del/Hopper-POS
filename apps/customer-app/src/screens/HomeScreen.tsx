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
  Dimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  Search,
  Bell,
  MapPin,
  Clock,
  X,
  Store as StoreIcon,
  Coffee,
  Utensils,
  Pizza,
  Beef,
  ShoppingBag,
} from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  createHomeAPI,
  type HomeOrderCountRow,
  type HomeOrderItemRow,
} from "@hopper/api";
import type { Store } from "@hopper/types";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { MainStackParamList } from "@/navigation/types";
import { locationService } from "@/services/location.service";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getStoreCoordinates, haversineDistanceKm } from "@/utils/geo";

const { width } = Dimensions.get("window");
const NEARBY_STORE_LIMIT = 10;
const FOR_YOU_LIMIT = 8;
const TOP_PRODUCTS_SECTION_LIMIT = 6;
const PIDRO_PRITO_CATEGORY_NAME = "pidro prito atbp.";
const PIDRO_PRITO_CATEGORY_ID_FALLBACK = 17;

const buildProductOrderCountMap = (rows: HomeOrderCountRow[]) => {
  const counts = new Map<number, number>();

  for (const row of rows) {
    const productId = Number(row.product_id);
    const quantity = Number(row.quantity || 0);

    if (!Number.isFinite(productId) || !Number.isFinite(quantity)) {
      continue;
    }

    counts.set(productId, (counts.get(productId) || 0) + quantity);
  }

  return counts;
};

const getInventoryProductRecord = (item: any) =>
  Array.isArray(item.products) ? item.products[0] : item.products;

export default function HomeScreen() {
  const { profile } = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<MainStackParamList>>();

  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [nearbyStores, setNearbyStores] = useState<Store[]>([]);
  const [nearbyStoreDistanceKmById, setNearbyStoreDistanceKmById] = useState<
    Record<string, number | null>
  >({});
  const [lastOrders, setLastOrders] = useState<any[]>([]);
  const [forYouItems, setForYouItems] = useState<any[]>([]);
  const [pidroPritoProducts, setPidroPritoProducts] = useState<any[]>([]);
  const [topCommissaryProducts, setTopCommissaryProducts] = useState<any[]>([]);
  const [topDistributorProducts, setTopDistributorProducts] = useState<any[]>(
    [],
  );
  const [topCommissaryStoreName, setTopCommissaryStoreName] = useState("");
  const [storeCategories, setStoreCategories] = useState<any[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let isMounted = true;

    const fetchHomeData = async () => {
      try {
        setLoading(true);
        const homeApi = createHomeAPI(supabase);
        const homeResult = await homeApi.getHomeData({
          customerId: profile?.id,
        });

        if (!homeResult.success) {
          throw new Error(homeResult.error || "Failed to fetch home data.");
        }

        const {
          stores: activeStores,
          storeCategories: catData,
          lastOrders: ordersData,
          userOrderProductCounts: userOrderRows,
          allInventoryRows,
          storeCategoryRelations,
          productCategories: productCategoryRows,
          topSectionOrderRows,
          storeOrderRows,
        } = homeResult.data;

        if (isMounted) {
          setStores((activeStores || []) as Store[]);
          setStoreCategories(catData || []);
          setLastOrders(ordersData || []);
        }

        const safeInventoryRows = (allInventoryRows || []) as any[];
        const userOrderProductCounts = buildProductOrderCountMap(
          (userOrderRows || []) as HomeOrderCountRow[],
        );
        const topSectionOrderCounts = buildProductOrderCountMap(
          (topSectionOrderRows || []) as HomeOrderCountRow[],
        );

        const distanceByStoreId = new Map<string, number>();
        const locationResult = await locationService.getBestEffortLocation();

        if (locationResult.success) {
          const userCoordinates = {
            lat: locationResult.data.lat,
            lng: locationResult.data.lng,
          };

          for (const store of activeStores) {
            const storeCoordinates = getStoreCoordinates(store);
            if (!storeCoordinates) {
              continue;
            }

            distanceByStoreId.set(
              store.id,
              haversineDistanceKm(userCoordinates, storeCoordinates),
            );
          }
        }

        if (isMounted) {
          const distanceSnapshot: Record<string, number | null> = {};
          for (const store of activeStores) {
            const computedDistance = distanceByStoreId.get(store.id);
            distanceSnapshot[store.id] =
              typeof computedDistance === "number" &&
              Number.isFinite(computedDistance)
                ? computedDistance
                : null;
          }
          setNearbyStoreDistanceKmById(distanceSnapshot);
        }

        const distanceSortedStores = [...activeStores].sort((left, right) => {
          const leftDistance = distanceByStoreId.get(left.id);
          const rightDistance = distanceByStoreId.get(right.id);

          const leftHasDistance =
            typeof leftDistance === "number" && Number.isFinite(leftDistance);
          const rightHasDistance =
            typeof rightDistance === "number" && Number.isFinite(rightDistance);

          if (leftHasDistance && rightHasDistance) {
            return (leftDistance as number) - (rightDistance as number);
          }

          if (leftHasDistance) return -1;
          if (rightHasDistance) return 1;

          return left.name.localeCompare(right.name);
        });

        const nearbyStoreScope = distanceSortedStores.slice(
          0,
          NEARBY_STORE_LIMIT,
        );

        if (isMounted) {
          setNearbyStores(nearbyStoreScope.slice(0, 5));
        }

        const nearbyStoreIds = nearbyStoreScope.map((store) => store.id);
        const nearbyInventoryRows =
          nearbyStoreIds.length > 0
            ? safeInventoryRows.filter((row) =>
                nearbyStoreIds.includes(String(row.store_id)),
              )
            : [];

        if (nearbyInventoryRows.length > 0 && isMounted) {
          const inStockByNearestStore = new Map<number, any>();

          const getStoreDistance = (storeId: string) => {
            const distance = distanceByStoreId.get(storeId);
            if (typeof distance === "number" && Number.isFinite(distance)) {
              return distance;
            }
            return Number.POSITIVE_INFINITY;
          };

          for (const item of nearbyInventoryRows) {
            const productId = Number(item.product_id);
            if (!Number.isFinite(productId)) {
              continue;
            }

            const existingItem = inStockByNearestStore.get(productId);
            if (!existingItem) {
              inStockByNearestStore.set(productId, item);
              continue;
            }

            const existingDistance = getStoreDistance(
              String(existingItem.store_id),
            );
            const currentDistance = getStoreDistance(String(item.store_id));

            if (
              currentDistance < existingDistance ||
              (currentDistance === existingDistance &&
                Number(item.current_stock || 0) >
                  Number(existingItem.current_stock || 0))
            ) {
              inStockByNearestStore.set(productId, item);
            }
          }

          const candidateItems = Array.from(inStockByNearestStore.values());
          const hasUserHistory = userOrderProductCounts.size > 0;
          const globalOrderProductCounts = topSectionOrderCounts;

          const rankedItems = candidateItems.sort((left, right) => {
            const leftProductId = Number(left.product_id);
            const rightProductId = Number(right.product_id);

            const leftUserCount =
              userOrderProductCounts.get(leftProductId) || 0;
            const rightUserCount =
              userOrderProductCounts.get(rightProductId) || 0;

            if (hasUserHistory && rightUserCount !== leftUserCount) {
              return rightUserCount - leftUserCount;
            }

            const leftGlobalCount =
              globalOrderProductCounts.get(leftProductId) || 0;
            const rightGlobalCount =
              globalOrderProductCounts.get(rightProductId) || 0;

            if (rightGlobalCount !== leftGlobalCount) {
              return rightGlobalCount - leftGlobalCount;
            }

            const leftDistance = getStoreDistance(String(left.store_id));
            const rightDistance = getStoreDistance(String(right.store_id));

            if (leftDistance !== rightDistance) {
              return leftDistance - rightDistance;
            }

            return (
              Number(right.current_stock || 0) - Number(left.current_stock || 0)
            );
          });

          setForYouItems(
            rankedItems.slice(0, FOR_YOU_LIMIT).map((item) => ({
              id: item.id,
              price: item.price,
              store_id: item.store_id,
              product_id: item.product_id,
              name:
                (Array.isArray(item.products)
                  ? item.products[0]?.name
                  : item.products?.name) || "Unknown",
              image_url:
                (Array.isArray(item.products)
                  ? item.products[0]?.image_url
                  : item.products?.image_url) || null,
            })),
          );
        } else if (isMounted) {
          setForYouItems([]);
        }

        const categoryIdsByStoreId = new Map<string, number[]>();
        for (const relation of storeCategoryRelations || []) {
          const storeId = String((relation as any).store_id);
          const categoryId = Number((relation as any).category_id);

          if (!categoryIdsByStoreId.has(storeId)) {
            categoryIdsByStoreId.set(storeId, []);
          }

          const categoryIds = categoryIdsByStoreId.get(storeId);
          if (categoryIds && Number.isFinite(categoryId)) {
            categoryIds.push(categoryId);
          }
        }

        const storeNameById = new Map<string, string>();
        for (const store of activeStores) {
          storeNameById.set(store.id, store.name);
        }

        const buildTopProductsFromRows = (
          rows: any[],
          orderCounts: Map<number, number>,
        ) => {
          const productById = new Map<number, any>();

          for (const row of rows) {
            const productId = Number(row.product_id);
            if (!Number.isFinite(productId)) {
              continue;
            }

            const existing = productById.get(productId);
            if (
              !existing ||
              Number(row.current_stock || 0) >
                Number(existing.current_stock || 0)
            ) {
              productById.set(productId, row);
            }
          }

          return Array.from(productById.values())
            .sort((left, right) => {
              const leftCount = orderCounts.get(Number(left.product_id)) || 0;
              const rightCount = orderCounts.get(Number(right.product_id)) || 0;

              if (rightCount !== leftCount) {
                return rightCount - leftCount;
              }

              return (
                Number(right.current_stock || 0) -
                Number(left.current_stock || 0)
              );
            })
            .slice(0, TOP_PRODUCTS_SECTION_LIMIT)
            .map((row) => {
              const product = getInventoryProductRecord(row);

              return {
                id: row.id,
                price: row.price,
                store_id: row.store_id,
                product_id: row.product_id,
                name: product?.name || "Unknown",
                image_url: product?.image_url || null,
                store_name:
                  storeNameById.get(String(row.store_id)) || "Unknown Store",
              };
            });
        };

        const pidroPritoCategoryIds = new Set<number>();

        for (const category of productCategoryRows || []) {
          const categoryId = Number((category as any).id);
          const categoryName = String((category as any).name || "")
            .trim()
            .toLowerCase();

          if (!Number.isFinite(categoryId)) {
            continue;
          }

          if (
            categoryName === PIDRO_PRITO_CATEGORY_NAME ||
            categoryName.includes("pidro prito")
          ) {
            pidroPritoCategoryIds.add(categoryId);
          }
        }

        if (pidroPritoCategoryIds.size === 0) {
          pidroPritoCategoryIds.add(PIDRO_PRITO_CATEGORY_ID_FALLBACK);
        }

        const pidroPritoRows = safeInventoryRows.filter((row) => {
          const product = getInventoryProductRecord(row);
          const productCategoryId = Number(product?.category_id);

          if (!Number.isFinite(productCategoryId)) {
            return false;
          }

          return pidroPritoCategoryIds.has(productCategoryId);
        });

        const categoryNameById = new Map<number, string>();
        for (const category of catData || []) {
          categoryNameById.set(
            Number((category as any).id),
            String((category as any).name || ""),
          );
        }

        const isStoreInCategory = (
          storeId: string,
          categoryKeywords: string[],
        ): boolean => {
          const categoryIds = categoryIdsByStoreId.get(storeId) || [];

          return categoryIds.some((categoryId) => {
            const categoryName =
              categoryNameById.get(Number(categoryId))?.toLowerCase() || "";
            return categoryKeywords.some((keyword) =>
              categoryName.includes(keyword.toLowerCase()),
            );
          });
        };

        const storeOrderCountByStoreId = new Map<string, number>();

        for (const order of storeOrderRows || []) {
          const storeId = String((order as any).store_id);
          storeOrderCountByStoreId.set(
            storeId,
            (storeOrderCountByStoreId.get(storeId) || 0) + 1,
          );
        }

        const getTopStoreByCategory = (categoryKeywords: string[]) => {
          const candidateStores = activeStores.filter((store) =>
            isStoreInCategory(store.id, categoryKeywords),
          );

          if (candidateStores.length === 0) {
            return null;
          }

          return candidateStores.sort((left, right) => {
            const leftCount = storeOrderCountByStoreId.get(left.id) || 0;
            const rightCount = storeOrderCountByStoreId.get(right.id) || 0;
            if (rightCount !== leftCount) {
              return rightCount - leftCount;
            }

            return left.name.localeCompare(right.name);
          })[0];
        };

        const topCommissaryStore = getTopStoreByCategory([
          "commissary",
          "comissary",
        ]);
        const topDistributorStore = getTopStoreByCategory(["distributor"]);

        const topStoreIds = [
          topCommissaryStore?.id,
          topDistributorStore?.id,
        ].filter((value): value is string => Boolean(value));

        const storeIdByOrderId = new Map<string, string>();
        for (const order of storeOrderRows || []) {
          const orderStoreId = String((order as any).store_id);
          if (topStoreIds.includes(orderStoreId)) {
            storeIdByOrderId.set(String((order as any).id), orderStoreId);
          }
        }

        const orderCountsByStoreId = new Map<string, Map<number, number>>();

        if (storeIdByOrderId.size > 0) {
          const orderItemsResult = await homeApi.getOrderItemsByOrderIds(
            Array.from(storeIdByOrderId.keys()),
          );

          if (!orderItemsResult.success) {
            throw new Error(
              orderItemsResult.error ||
                "Failed to load top store order item counts.",
            );
          }

          for (const row of (orderItemsResult.data ||
            []) as HomeOrderItemRow[]) {
            const orderId = String(row.order_id);
            const storeId = storeIdByOrderId.get(orderId);
            const productId = Number(row.product_id);
            const quantity = Number(row.quantity || 0);

            if (
              !storeId ||
              !Number.isFinite(productId) ||
              !Number.isFinite(quantity)
            ) {
              continue;
            }

            if (!orderCountsByStoreId.has(storeId)) {
              orderCountsByStoreId.set(storeId, new Map<number, number>());
            }

            const counts = orderCountsByStoreId.get(storeId);
            if (!counts) {
              continue;
            }

            counts.set(productId, (counts.get(productId) || 0) + quantity);
          }
        }

        const commissaryRows = topCommissaryStore
          ? safeInventoryRows.filter(
              (row) => String(row.store_id) === topCommissaryStore.id,
            )
          : [];

        const distributorRows = topDistributorStore
          ? safeInventoryRows.filter(
              (row) => String(row.store_id) === topDistributorStore.id,
            )
          : [];

        if (isMounted) {
          setPidroPritoProducts(
            buildTopProductsFromRows(pidroPritoRows, topSectionOrderCounts),
          );
          setTopCommissaryProducts(
            buildTopProductsFromRows(
              commissaryRows,
              orderCountsByStoreId.get(topCommissaryStore?.id || "") ||
                new Map<number, number>(),
            ),
          );
          setTopDistributorProducts(
            buildTopProductsFromRows(
              distributorRows,
              orderCountsByStoreId.get(topDistributorStore?.id || "") ||
                new Map<number, number>(),
            ),
          );
          setTopCommissaryStoreName(topCommissaryStore?.name || "");
        }
      } catch (error) {
        console.error("Error fetching home data:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchHomeData();
    return () => {
      isMounted = false;
    };
  }, [profile?.id]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING":
        return "#FFA500";
      case "COMPLETED":
        return "#4CAF50";
      case "CANCELLED":
        return "#2F5A44";
      default:
        return "#2C2C2C";
    }
  };

  const getCategoryIcon = (catName: string, color = "#2C2C2C") => {
    if (!catName) return <StoreIcon color={color} size={24} />;
    const name = catName.toLowerCase();
    if (name.includes("coffee") || name.includes("drink"))
      return <Coffee color={color} size={24} />;
    if (
      name.includes("food") ||
      name.includes("restaurant") ||
      name.includes("meal")
    )
      return <Utensils color={color} size={24} />;
    if (name.includes("pizza")) return <Pizza color={color} size={24} />;
    if (
      name.includes("meat") ||
      name.includes("beef") ||
      name.includes("chicken")
    )
      return <Beef color={color} size={24} />;
    if (name.includes("grocery") || name.includes("mart"))
      return <ShoppingBag color={color} size={24} />;
    return <StoreIcon color={color} size={24} />;
  };

  const renderImage = (
    url: string | null | undefined,
    style: any,
    isStore = true,
  ) => {
    if (
      url &&
      url !== "https://via.placeholder.com/150" &&
      url !== "https://via.placeholder.com/400x200"
    ) {
      return <Image source={{ uri: url }} style={style} />;
    }
    return (
      <View style={[style, styles.fallbackImageContainer]}>
        {isStore ? (
          <StoreIcon size={24} color="#CCCCCC" />
        ) : (
          <ShoppingBag size={24} color="#CCCCCC" />
        )}
      </View>
    );
  };

  const filteredNearbyStores = nearbyStores.filter((store) => {
    const matchesSearch = store.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategoryId
      ? (store as any).store_category_relations?.some(
          (r: any) => r.category_id === selectedCategoryId,
        )
      : true;
    return matchesSearch && matchesCategory;
  });

  const filteredStores = stores.filter((store) => {
    const matchesSearch = store.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategoryId
      ? (store as any).store_category_relations?.some(
          (r: any) => r.category_id === selectedCategoryId,
        )
      : true;
    return matchesSearch && matchesCategory;
  });

  const formatStoreDistance = (storeId: string) => {
    const distanceKm = nearbyStoreDistanceKmById[storeId];

    if (typeof distanceKm !== "number" || !Number.isFinite(distanceKm)) {
      return "Not Available";
    }

    if (distanceKm < 1) {
      return `${Math.round(distanceKm * 1000)} m`;
    }

    return `${distanceKm.toFixed(1)} km`;
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 50) }]}
      >
        <View style={styles.profileSection}>
          <Image
            source={{
              uri: profile?.avatar_url || "https://i.pravatar.cc/150?img=12",
            }}
            style={styles.avatar}
          />
          <View>
            <Text style={styles.greetingText}>Good morning,</Text>
            <Text style={styles.userName}>{profile?.full_name || "Guest"}</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => alert("No new notifications")}
          >
            <Bell size={20} color="#FFFFFF" strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchInputContainer}>
          <Search size={18} color="#999999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search stores or items..."
            placeholderTextColor="#999999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2F5A44" />
          </View>
        ) : (
          <>
            {/* Top Categories */}
            {storeCategories.length > 0 && (
              <View style={styles.section}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoriesContent}
                >
                  {storeCategories.map((cat) => {
                    const isActive = selectedCategoryId === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={styles.categoryItem}
                        activeOpacity={0.7}
                        onPress={() =>
                          setSelectedCategoryId(isActive ? null : cat.id)
                        }
                      >
                        <View
                          style={[
                            styles.categoryIconWrap,
                            isActive && styles.categoryIconWrapActive,
                          ]}
                        >
                          {getCategoryIcon(
                            cat.name,
                            isActive ? "#FFFFFF" : "#2C2C2C",
                          )}
                        </View>
                        <Text
                          style={[
                            styles.categoryNameText,
                            isActive && styles.categoryNameTextActive,
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Stores Near You */}
            {filteredNearbyStores.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Stores Near You</Text>
                  <TouchableOpacity>
                    <Text style={styles.seeAllText}>See All</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalScrollContent}
                >
                  {filteredNearbyStores.map((store) => (
                    <TouchableOpacity
                      key={store.id}
                      style={styles.storeChip}
                      onPress={() =>
                        navigation.navigate("StoreDetail", {
                          storeId: store.id,
                          storeName: store.name,
                        })
                      }
                    >
                      {renderImage(store.image_url, styles.storeChipImage)}
                      <View style={styles.storeChipInfo}>
                        <Text style={styles.storeChipName} numberOfLines={1}>
                          {store.name}
                        </Text>
                        <View style={styles.storeChipMeta}>
                          <MapPin size={12} color="#666" />
                          <Text style={styles.storeChipDistance}>
                            {formatStoreDistance(store.id)}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Your Last Orders */}
            {lastOrders.length > 0 && !searchQuery && !selectedCategoryId && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Your Last Orders</Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalScrollContent}
                >
                  {lastOrders.map((order) => (
                    <TouchableOpacity
                      key={order.id}
                      style={styles.orderChip}
                      onPress={() =>
                        navigation.navigate("OrderDetail", {
                          orderId: String(order.id),
                        })
                      }
                    >
                      {renderImage(
                        (order.store as any)?.image_url,
                        styles.orderChipImage,
                      )}
                      <View style={styles.orderChipInfo}>
                        <Text style={styles.orderStoreName} numberOfLines={1}>
                          {(order.store as any)?.name || "Store"}
                        </Text>
                        <View style={styles.orderMetaRow}>
                          <Text style={styles.orderPrice}>
                            ₱{order.total_amount.toFixed(2)}
                          </Text>
                          <View style={styles.dotSeparator} />
                          <Text
                            style={[
                              styles.orderStatus,
                              { color: getStatusColor(order.status) },
                            ]}
                          >
                            {order.status}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* For You */}
            {forYouItems.length > 0 && !searchQuery && !selectedCategoryId && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>For You</Text>
                </View>
                <View style={styles.gridContainer}>
                  {forYouItems.map((item, index) => (
                    <TouchableOpacity
                      key={`${item.id}-${index}`}
                      style={styles.gridItemCard}
                      onPress={() =>
                        navigation.navigate("ProductDetail", {
                          productId: item.product_id,
                          storeId: item.store_id,
                        })
                      }
                    >
                      {renderImage(item.image_url, styles.gridItemImage, false)}
                      <View style={styles.gridItemInfo}>
                        <Text style={styles.gridItemName} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={styles.gridItemPrice}>
                          ₱{item.price.toFixed(2)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Pidro Prito Products */}
            {pidroPritoProducts.length > 0 &&
              !searchQuery &&
              !selectedCategoryId && (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                      Pidro Prito Products
                    </Text>
                  </View>
                  <View style={styles.gridContainer}>
                    {pidroPritoProducts.map((item, index) => (
                      <TouchableOpacity
                        key={`${item.id}-${index}`}
                        style={styles.gridItemCard}
                        onPress={() =>
                          navigation.navigate("ProductDetail", {
                            productId: item.product_id,
                            storeId: item.store_id,
                          })
                        }
                      >
                        {renderImage(
                          item.image_url,
                          styles.gridItemImage,
                          false,
                        )}
                        <View style={styles.gridItemInfo}>
                          <Text style={styles.gridItemName} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text
                            style={styles.gridItemSubtitle}
                            numberOfLines={1}
                          >
                            {item.store_name}
                          </Text>
                          <Text style={styles.gridItemPrice}>
                            ₱{item.price.toFixed(2)}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

            {/* Top Commissary Store Products */}
            {topCommissaryProducts.length > 0 &&
              !searchQuery &&
              !selectedCategoryId && (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                      Top {topCommissaryStoreName || "Commissary"} Products
                    </Text>
                  </View>
                  <View style={styles.gridContainer}>
                    {topCommissaryProducts.map((item, index) => (
                      <TouchableOpacity
                        key={`${item.id}-${index}`}
                        style={styles.gridItemCard}
                        onPress={() =>
                          navigation.navigate("ProductDetail", {
                            productId: item.product_id,
                            storeId: item.store_id,
                          })
                        }
                      >
                        {renderImage(
                          item.image_url,
                          styles.gridItemImage,
                          false,
                        )}
                        <View style={styles.gridItemInfo}>
                          <Text style={styles.gridItemName} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text
                            style={styles.gridItemSubtitle}
                            numberOfLines={1}
                          >
                            {item.store_name}
                          </Text>
                          <Text style={styles.gridItemPrice}>
                            ₱{item.price.toFixed(2)}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

            {/* Top Distributor Products */}
            {topDistributorProducts.length > 0 &&
              !searchQuery &&
              !selectedCategoryId && (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                      Top Distributor Products
                    </Text>
                  </View>
                  <View style={styles.gridContainer}>
                    {topDistributorProducts.map((item, index) => (
                      <TouchableOpacity
                        key={`${item.id}-${index}`}
                        style={styles.gridItemCard}
                        onPress={() =>
                          navigation.navigate("ProductDetail", {
                            productId: item.product_id,
                            storeId: item.store_id,
                          })
                        }
                      >
                        {renderImage(
                          item.image_url,
                          styles.gridItemImage,
                          false,
                        )}
                        <View style={styles.gridItemInfo}>
                          <Text style={styles.gridItemName} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text
                            style={styles.gridItemSubtitle}
                            numberOfLines={1}
                          >
                            {item.store_name}
                          </Text>
                          <Text style={styles.gridItemPrice}>
                            ₱{item.price.toFixed(2)}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9F9F9" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: "#2F5A44",
  },
  profileSection: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E0E0E0",
  },
  greetingText: { fontSize: 13, color: "rgba(255,255,255,0.8)" },
  userName: { fontSize: 18, fontWeight: "800", color: "#FFFFFF" },
  headerActions: { flexDirection: "row", gap: 12 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  searchSection: {
    padding: 20,
    paddingTop: 10,
    backgroundColor: "#2F5A44",
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    height: 50,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 16, color: "#2C2C2C", marginLeft: 10 },
  scrollContent: { paddingBottom: 120, paddingTop: 16 },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 100,
  },
  section: { marginBottom: 32 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: "#2C2C2C" },
  seeAllText: { fontSize: 14, fontWeight: "700", color: "#2F5A44" },
  categoriesContent: { paddingHorizontal: 20, gap: 16 },
  categoryItem: { alignItems: "center", gap: 8 },
  categoryIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 24,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryIconWrapActive: { backgroundColor: "#2C2C2C" },
  categoryNameText: { fontSize: 13, fontWeight: "700", color: "#2C2C2C" },
  categoryNameTextActive: { color: "#2F5A44", fontWeight: "800" },
  horizontalScrollContent: {
    paddingHorizontal: 20,
    gap: 16,
    paddingVertical: 6,
  },
  storeChip: {
    width: 240,
    backgroundColor: "#FFF",
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  storeChipImage: { width: "100%", height: 120, backgroundColor: "#E0E0E0" },
  storeChipInfo: { padding: 16 },
  storeChipName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#2C2C2C",
    marginBottom: 4,
  },
  storeChipMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  storeChipDistance: { fontSize: 13, color: "#666", fontWeight: "600" },
  orderChip: {
    width: 280,
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  orderChipImage: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: "#E0E0E0",
  },
  orderChipInfo: { flex: 1, justifyContent: "center" },
  orderStoreName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#2C2C2C",
    marginBottom: 6,
  },
  orderMetaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderPrice: { fontSize: 14, fontWeight: "700", color: "#2C2C2C" },
  dotSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D0D0D0",
  },
  orderStatus: { fontSize: 12, fontWeight: "800", textTransform: "uppercase" },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    gap: 14,
  },
  gridItemCard: {
    width: (width - 54) / 2,
    backgroundColor: "#FFF",
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  gridItemImage: { width: "100%", height: 120, backgroundColor: "#E0E0E0" },
  gridItemInfo: { padding: 12 },
  gridItemName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2C2C2C",
    marginBottom: 6,
    minHeight: 38,
  },
  gridItemSubtitle: {
    fontSize: 12,
    color: "#666",
    marginBottom: 6,
  },
  gridItemPrice: { fontSize: 15, fontWeight: "800", color: "#2F5A44" },
  verticalListContainer: { paddingHorizontal: 20, gap: 16 },
  storeVerticalCard: {
    backgroundColor: "#FFF",
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 4,
  },
  storeVerticalImage: {
    width: "100%",
    height: 180,
    backgroundColor: "#E0E0E0",
  },
  storeVerticalInfo: { padding: 16 },
  storeVerticalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  storeVerticalName: {
    fontSize: 18,
    fontWeight: "800",
    color: "#2C2C2C",
    flex: 1,
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusOpen: { backgroundColor: "#E8F5E9" },
  statusClosed: { backgroundColor: "#FFEBEE" },
  statusBadgeText: { fontSize: 10, fontWeight: "800", color: "#2C2C2C" },
  storeVerticalAddress: { fontSize: 14, color: "#666", marginBottom: 12 },
  storeVerticalMetaRow: { flexDirection: "row", gap: 8 },
  metaBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  metaBadgeText: { fontSize: 12, fontWeight: "700", color: "#666" },
  fallbackImageContainer: {
    backgroundColor: "#F0F0F0",
    alignItems: "center",
    justifyContent: "center",
  },
});
