import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Clock,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Package,
  Navigation,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { OrderStatus } from '@hopper/types';
import { MainStackParamList } from '@/navigation/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// UI Interface for display (derived from DB data)
interface UIOrder {
  id: string;
  orderNumber: string;
  date: string;
  status: OrderStatus;
  items: {
    name: string;
    quantity: number;
    price: number;
    image: string;
  }[];
  totalAmount: number;
  riderName?: string;
  riderPhone?: string;
  deliveryAddress?: string;
}

export const OrdersScreen: React.FC = () => {
  const { profile } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  // Removed expandedOrder state since we navigate now

  const [orders, setOrders] = useState<UIOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const fetchOrders = async () => {
    if (!profile) return;
    try {
      // Fetch orders with nested items and products
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          items:order_items (
            quantity,
            unit_price,
            subtotal,
            product:products (
              name,
              image_url
            )
          )
        `)
        .eq('customer_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (data) {
        const mappedOrders: UIOrder[] = data.map((order: any) => ({
          id: order.id,
          orderNumber: order.order_number,
          date: new Date(order.created_at).toLocaleString(),
          status: String(order.status || '').toUpperCase() as OrderStatus,
          items: order.items.map((item: any) => ({
            name: item.product?.name || 'Unknown Item',
            quantity: item.quantity,
            price: item.unit_price,
            image: item.product?.image_url || 'https://via.placeholder.com/150',
          })),
          totalAmount: order.total_amount,
          riderName: undefined,
          riderPhone: undefined,
          deliveryAddress: order.delivery_address?.full_address || JSON.stringify(order.delivery_address),
        }));
        setOrders(mappedOrders);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [profile]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const getStatusConfig = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.SEARCHING_RIDER:
        return {
          label: 'FINDING RIDER',
          icon: Clock,
          bgColor: 'rgba(59, 130, 246, 0.1)',
          textColor: '#3B82F6',
        };
      case OrderStatus.ASSIGNED:
        return {
          label: 'RIDER ASSIGNED',
          icon: Navigation,
          bgColor: 'rgba(59, 130, 246, 0.1)',
          textColor: '#3B82F6',
        };
      case OrderStatus.PENDING:
      case OrderStatus.CONFIRMED:
      case OrderStatus.PREPARING:
        return {
          label: status.replace('_', ' '),
          icon: Clock,
          bgColor: 'rgba(255, 184, 0, 0.1)',
          textColor: '#FFB800',
        };
      case OrderStatus.READY:
        return {
          label: 'READY FOR PICKUP',
          icon: Package,
          bgColor: 'rgba(34, 197, 94, 0.1)',
          textColor: '#22C55E',
        };
      case OrderStatus.PICKED_UP:
      case OrderStatus.DELIVERED:
      case OrderStatus.COMPLETED:
        return {
          label: status === OrderStatus.PICKED_UP ? 'ON THE WAY' : 'COMPLETED',
          icon: status === OrderStatus.PICKED_UP ? Navigation : CheckCircle2,
          bgColor: status === OrderStatus.PICKED_UP ? 'rgba(59, 130, 246, 0.1)' : 'rgba(34, 197, 94, 0.1)',
          textColor: status === OrderStatus.PICKED_UP ? '#3B82F6' : '#22C55E',
        };
      case OrderStatus.CANCELLED:
        return {
          label: 'CANCELLED',
          icon: XCircle,
          bgColor: 'rgba(153, 153, 153, 0.1)',
          textColor: '#999999',
        };
      default:
        return {
          label: status,
          icon: Clock,
          bgColor: '#F0F0F0',
          textColor: '#666',
        };
    }
  };

  const activeOrders = orders.filter(o =>
    [
      OrderStatus.SEARCHING_RIDER,
      OrderStatus.ASSIGNED,
      OrderStatus.PENDING,
      OrderStatus.CONFIRMED,
      OrderStatus.PREPARING,
      OrderStatus.READY,
      OrderStatus.PICKED_UP,
    ].includes(o.status)
  );

  const historyOrders = orders.filter(o =>
    [OrderStatus.DELIVERED, OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(o.status)
  );

  const displayOrders = activeTab === 'active' ? activeOrders : historyOrders;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 60) }]}>
        <Text style={styles.headerTitle}>My Orders<Text style={{ color: "#2F5A44" }}>.</Text></Text>
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'active' && styles.tabActive]}
          onPress={() => setActiveTab('active')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabText, activeTab === 'active' && styles.tabTextActive]}>
            Active ({activeOrders.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.tabActive]}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
            History ({historyOrders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Orders List */}
      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color="#2F5A44" />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#2F5A44"]} tintColor="#2F5A44" />}
        >
          {displayOrders.length === 0 ? (
            <View style={styles.emptyState}>
              <Package width={64} height={64} color="#CCCCCC" strokeWidth={1.5} />
              <Text style={styles.emptyTitle}>No orders found</Text>
              <Text style={styles.emptyText}>
                {activeTab === 'active'
                  ? 'You have no active orders.'
                  : 'Your order history is empty.'}
              </Text>
            </View>
          ) : (
            <View style={styles.ordersList}>
              {displayOrders.map((order) => {
                const statusConfig = getStatusConfig(order.status);
                const StatusIcon = statusConfig.icon;

                return (
                  <TouchableOpacity
                    key={order.id}
                    style={styles.orderCard}
                    onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
                    activeOpacity={0.7}
                  >
                    {/* Order Header */}
                    <View style={styles.orderHeader}>
                      <View style={styles.orderHeaderLeft}>
                        <Text
                          style={styles.orderNumber}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {order.orderNumber}
                        </Text>
                        <Text style={styles.orderDate}>{order.date}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: statusConfig.bgColor },
                        ]}
                      >
                        <StatusIcon
                          width={14}
                          height={14}
                          color={statusConfig.textColor}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[styles.statusText, { color: statusConfig.textColor }]}
                        >
                          {statusConfig.label}
                        </Text>
                      </View>
                    </View>

                    {/* Order Items Preview */}
                    <View style={styles.itemsPreview}>
                      {order.items.slice(0, 2).map((item, index) => (
                        <View key={index} style={styles.itemPreview}>
                          <Image source={{ uri: item.image }} style={styles.itemImage} />
                          <View style={styles.itemInfo}>
                            <Text style={styles.itemName} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <Text style={styles.itemQuantity}>x{item.quantity}</Text>
                          </View>
                        </View>
                      ))}
                      {order.items.length > 2 && (
                        <Text style={styles.moreItems}>
                          +{order.items.length - 2} more item{order.items.length - 2 > 1 ? 's' : ''}
                        </Text>
                      )}
                    </View>

                    {/* Order Footer */}
                    <View style={styles.orderFooter}>
                      <View>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalAmount}>₱{order.totalAmount.toFixed(2)}</Text>
                      </View>
                      <ChevronRight
                        width={20}
                        height={20}
                        color="#CCCCCC"
                        strokeWidth={2}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    zIndex: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 4
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#2C2C2C',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 12,
    gap: 12,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#2C2C2C',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#999999',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  ordersList: {
    paddingHorizontal: 24,
    gap: 16,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  orderHeaderLeft: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
    gap: 4,
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2C2C2C',
  },
  orderDate: {
    fontSize: 13,
    color: '#999999',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
    maxWidth: '48%',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  itemsPreview: {
    gap: 12,
    marginBottom: 16,
  },
  itemPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
  },
  itemInfo: {
    flex: 1,
    gap: 4,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C2C2C',
  },
  itemQuantity: {
    fontSize: 13,
    color: '#999999',
  },
  moreItems: {
    fontSize: 13,
    color: '#999999',
    fontStyle: 'italic',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  totalLabel: {
    fontSize: 13,
    color: '#999999',
    marginBottom: 4,
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2F5A44',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2C2C2C',
    marginTop: 20,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: '#999999',
    textAlign: 'center',
    lineHeight: 22,
  },
});
