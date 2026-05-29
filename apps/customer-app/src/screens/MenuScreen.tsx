import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  Search,
  SlidersHorizontal,
  Star,
  Clock,
  MapPin,
  ChevronRight,
  Store,
} from 'lucide-react-native';
import { TabBar } from '../components/TabBar';
import { CategoryChip } from '../components/CategoryChip';
import { supabase } from '@/lib/supabase';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MainStackParamList } from '@/navigation/types';
import { useEffect } from 'react';

interface StoreCard {
  id: string;
  name: string;
  description: string;
  image: string;
  rating: number;
  reviews: number;
  category: string;
  distance: string;
  deliveryTime: string;
  isOpen: boolean;
  tags: string[];
}

export const MenuScreen: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [stores, setStores] = useState<StoreCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();

  const categories = ['All', 'Food', 'Grocery', 'Bakery', 'Drinks', 'Frozen'];

  const fetchStores = async (showFullScreenLoading = true) => {
    try {
      if (showFullScreenLoading) {
        setLoading(true);
      }
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) {
        console.error('Error fetching stores:', error);
      } else {
        // Map DB stores to StoreCard UI model
        // Note: Mocking rating/reviews/deliveryTime for now as they don't exist in DB
        const mappedStores: StoreCard[] = (data || []).map((s: any) => ({
          id: s.id,
          name: s.name,
          description: s.address, // Use address as description for now
          image: s.image_url || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
          rating: 4.8, // Mock
          reviews: 120, // Mock
          category: 'Food', // Mock - derived from tags later?
          distance: '1.2 km', // Mock - requires geolocation
          deliveryTime: '20-30 min', // Mock
          isOpen: s.is_open,
          tags: ['Local', 'Fresh'], // Mock
        }));
        setStores(mappedStores);
      }
    } catch (e) {
      console.error('Exception fetching stores:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores(true);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchStores(false);
    setRefreshing(false);
  };

  const filteredStores = stores.filter(
    (store) =>
      (activeCategory === 'All' || store.category === activeCategory) &&
      (searchQuery === '' ||
        store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        store.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleStorePress = (store: StoreCard) => {
    navigation.navigate('StoreDetail', {
      storeId: store.id,
      storeName: store.name
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSubtitle}>Hopper POS</Text>
          <Text style={styles.headerTitle}>Browse Stores</Text>
        </View>
        <TouchableOpacity style={styles.storeButton} activeOpacity={0.8}>
          <Store width={20} height={20} color="#FFFFFF" strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchInputContainer}>
          <Search
            width={18}
            height={18}
            color="#999999"
            strokeWidth={2}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search stores..."
            placeholderTextColor="#CCCCCC"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity style={styles.filterButton} activeOpacity={0.8}>
          <SlidersHorizontal width={18} height={18} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {/* Categories */}
      <ScrollView
        horizontal={true}
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesContainer}
        contentContainerStyle={styles.categoriesContent}
      >
        {categories.map((category) => (
          <CategoryChip
            key={category}
            label={category}
            active={activeCategory === category}
            onPress={() => setActiveCategory(category)}
          />
        ))}
      </ScrollView>

      {/* Store Cards */}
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
        <View style={styles.storesGrid}>
          {loading && (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text>Loading stores...</Text>
            </View>
          )}

          {!loading && filteredStores.length === 0 && (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text style={{ color: '#999' }}>No stores found.</Text>
            </View>
          )}

          {!loading && filteredStores.length > 0 && filteredStores.map((store) => (
            <TouchableOpacity
              key={store.id}
              style={styles.storeCard}
              activeOpacity={0.8}
              onPress={() => handleStorePress(store)}
            >
              <Image source={{ uri: store.image }} style={styles.storeImage} />

              {!store.isOpen && (
                <View style={styles.closedOverlay}>
                  <Text style={styles.closedText}>CLOSED</Text>
                </View>
              )}

              <View style={styles.storeInfo}>
                <View style={styles.storeHeader}>
                  <Text style={styles.storeName} numberOfLines={1}>
                    {store.name}
                  </Text>
                  <View style={styles.ratingBadge}>
                    <Star width={12} height={12} color="#FFB800" fill="#FFB800" />
                    <Text style={styles.ratingText}>{store.rating}</Text>
                  </View>
                </View>

                <Text style={styles.storeDescription} numberOfLines={2}>
                  {store.description}
                </Text>

                <View style={styles.storeTags}>
                  {store.tags.slice(0, 3).map((tag, index) => (
                    <View key={index} style={styles.tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.storeFooter}>
                  <View style={styles.infoRow}>
                    <MapPin width={14} height={14} color="#999999" strokeWidth={2} />
                    <Text style={styles.infoText}>{store.distance}</Text>
                  </View>
                  <View style={styles.infoDivider} />
                  <View style={styles.infoRow}>
                    <Clock width={14} height={14} color="#999999" strokeWidth={2} />
                    <Text style={styles.infoText}>{store.deliveryTime}</Text>
                  </View>
                  <View style={styles.infoDivider} />
                  <View style={styles.infoRow}>
                    <Text style={styles.reviewsText}>({store.reviews})</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.viewStoreButton}
                  activeOpacity={0.8}
                  onPress={() => handleStorePress(store)}
                >
                  <Text style={styles.viewStoreText}>View Store</Text>
                  <ChevronRight width={16} height={16} color="#FFFFFF" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#999999',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#2C2C2C',
  },
  storeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2F5A44',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchSection: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#2C2C2C',
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#2F5A44',
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoriesContainer: {
    maxHeight: 50,
    marginBottom: 16,
  },
  categoriesContent: {
    paddingHorizontal: 24,
    gap: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  storesGrid: {
    paddingHorizontal: 24,
  },
  storeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  storeImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#F5F5F5',
  },
  closedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closedText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  storeInfo: {
    padding: 20,
  },
  storeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  storeName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2C2C2C',
    flex: 1,
    marginRight: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2C2C2C',
  },
  storeDescription: {
    fontSize: 15,
    color: '#666666',
    lineHeight: 22,
    marginBottom: 12,
  },
  storeTags: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  tag: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 12,
    color: '#666666',
    fontWeight: '500',
  },
  storeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoText: {
    fontSize: 13,
    color: '#999999',
    fontWeight: '500',
  },
  infoDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 10,
  },
  reviewsText: {
    fontSize: 13,
    color: '#999999',
  },
  viewStoreButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2F5A44',
    paddingVertical: 14,
    borderRadius: 12,
  },
  viewStoreText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
