import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Image,
    Alert,
    RefreshControl,
} from 'react-native';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import {
    ChevronLeft,
    Clock,
    Package,
    Navigation,
    CheckCircle2,
    XCircle,
    MapPin,
    MessageSquare,
    Phone,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { MainStackParamList } from '@/navigation/types';
import { OrderStatus } from '@hopper/types';

type OrderDetailRouteProp = RouteProp<MainStackParamList, 'OrderDetail'>;

interface OrderDetails {
    id: string;
    order_number: string;
    status: OrderStatus;
    created_at: string;
    total_amount: number;
    delivery_fee: number;
    subtotal: number;
    delivery_address: { full_address?: string;[key: string]: any } | string;
    items: {
        id: string;
        quantity: number;
        unit_price: number;
        product: {
            name: string;
            image_url: string | null;
        };
        modifiers: {
            modifier_id: string;
            name: string;
            price_delta: number;
        }[];
    }[];
    rider?: {
        full_name: string;
        phone: string;
        avatar_url: string | null;
        vehicle_type: string;
        plate_number: string;
    };
}

export const OrderDetailScreen: React.FC = () => {
    const route = useRoute<OrderDetailRouteProp>();
    const navigation = useNavigation();
    const { orderId } = route.params;

    const [order, setOrder] = useState<OrderDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        fetchOrderDetails(true);
    }, [orderId]);

    const fetchOrderDetails = async (showFullScreenLoading = true) => {
        try {
            if (showFullScreenLoading) {
                setLoading(true);
            }
            const { data, error } = await supabase
                .from('orders')
                .select(`
          *,
          items:order_items (
            id,
            quantity,
            unit_price,
            product:products (
              name,
              image_url
            ),
            modifiers:order_item_modifiers (
              modifier_id,
              price_at_time,
              modifier:modifiers (
                name
              )
            )
          ),
             rider:riders!orders_rider_id_fkey (
             user:profiles (
                full_name,
                phone,
                avatar_url
             ),
             vehicle_type,
             plate_number
          )
        `)
                .eq('id', orderId)
                .single();

            if (error) throw error;

            // Flatten rider data structure for easier access
            const flattenedOrder = {
                ...data,
                rider: data.rider ? {
                    ...data.rider,
                    full_name: data.rider.user.full_name,
                    phone: data.rider.user.phone,
                    avatar_url: data.rider.user.avatar_url,
                } : undefined
            };

            setOrder(flattenedOrder);
        } catch (error) {
            console.error('Error fetching order details:', error);
            Alert.alert('Error', 'Failed to load order details');
        } finally {
            setLoading(false);
        }
    };

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchOrderDetails(false);
        setRefreshing(false);
    };

    const getStatusConfig = (status: OrderStatus) => {
        switch (status) {
            case OrderStatus.PENDING:
            case OrderStatus.CONFIRMED:
            case OrderStatus.PREPARING:
                return {
                    label: status.replace('_', ' '),
                    icon: Clock,
                    color: '#FFB800',
                    bg: 'rgba(255, 184, 0, 0.1)',
                    description: 'We are processing your order'
                };
            case OrderStatus.READY:
                return {
                    label: 'READY',
                    icon: Package,
                    color: '#22C55E',
                    bg: 'rgba(34, 197, 94, 0.1)',
                    description: 'Rider is picking up your order'
                };
            case OrderStatus.PICKED_UP:
            case OrderStatus.DELIVERED:
            case OrderStatus.COMPLETED:
                return {
                    label: status === OrderStatus.PICKED_UP ? 'ON THE WAY' : 'COMPLETED',
                    icon: status === OrderStatus.PICKED_UP ? Navigation : CheckCircle2,
                    color: status === OrderStatus.PICKED_UP ? '#3B82F6' : '#22C55E',
                    bg: status === OrderStatus.PICKED_UP ? 'rgba(59, 130, 246, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                    description: status === OrderStatus.PICKED_UP ? 'Your order is on the way' : 'Order delivered successfully'
                };
            case OrderStatus.CANCELLED:
                return {
                    label: 'CANCELLED',
                    icon: XCircle,
                    color: '#999999',
                    bg: 'rgba(153, 153, 153, 0.1)',
                    description: 'This order was cancelled'
                };
            default:
                return {
                    label: status,
                    icon: Clock,
                    color: '#666',
                    bg: '#F0F0F0',
                    description: 'Status updated'
                };
        }
    };

    if (loading || !order) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#2F5A44" />
            </View>
        );
    }

    const statusConfig = getStatusConfig(order.status);
    const StatusIcon = statusConfig.icon;
    const address = typeof order.delivery_address === 'string'
        ? order.delivery_address
        : order.delivery_address?.full_address || 'No address provided';

    return (
        <View style={styles.container}>
            <StatusBar style="dark" />

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <ChevronLeft color="#2C2C2C" size={24} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Order Details</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={["#2F5A44"]}
                        tintColor="#2F5A44"
                    />
                }
            >

                {/* Status Card */}
                <View style={styles.card}>
                    <View style={styles.statusHeader}>
                        <View style={[styles.statusIcon, { backgroundColor: statusConfig.bg }]}>
                            <StatusIcon color={statusConfig.color} size={24} />
                        </View>
                        <View>
                            <Text style={[styles.statusLabel, { color: statusConfig.color }]}>
                                {statusConfig.label}
                            </Text>
                            <Text style={styles.statusDesc}>{statusConfig.description}</Text>
                        </View>
                    </View>
                    <View style={styles.timeline}>
                        {/* Simplified Timeline Visual */}
                        <View style={styles.timelineBar} />
                        <View style={[styles.timelineDot, styles.timelineDotActive]} />
                    </View>
                    <Text style={styles.orderDate}>
                        Placed on {new Date(order.created_at).toLocaleString()}
                    </Text>
                </View>

                {/* Rider Card (if active) */}
                {order.rider && (
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Delivery Rider</Text>
                        <View style={styles.riderRow}>
                            <Image
                                source={{ uri: order.rider.avatar_url || 'https://via.placeholder.com/50' }}
                                style={styles.riderAvatar}
                            />
                            <View style={styles.riderInfo}>
                                <Text style={styles.riderName}>{order.rider.full_name}</Text>
                                <Text style={styles.riderBike}>{order.rider.vehicle_type} • {order.rider.plate_number}</Text>
                            </View>
                            <View style={styles.riderActions}>
                                <TouchableOpacity style={styles.actionBtn}>
                                    <Phone size={20} color="#2C2C2C" />
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.actionBtn}>
                                    <MessageSquare size={20} color="#2C2C2C" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                )}

                {/* Delivery Address */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Delivery Address</Text>
                    <View style={styles.addressRow}>
                        <MapPin color="#2F5A44" size={20} />
                        <Text style={styles.addressText}>{address}</Text>
                    </View>
                </View>

                {/* Order Items */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Order Items</Text>
                    {order.items.map((item, index) => (
                        <View key={index} style={styles.itemRow}>
                            <Image
                                source={{ uri: item.product.image_url || 'https://via.placeholder.com/60' }}
                                style={styles.itemImage}
                            />
                            <View style={styles.itemDetails}>
                                <Text style={styles.itemName}>{item.product.name}</Text>
                                {item.modifiers && item.modifiers.length > 0 && (
                                    <View style={styles.itemModifiersContainer}>
                                        {item.modifiers.map((mod: any, mIdx) => (
                                            <Text key={mIdx} style={styles.itemModifierText}>
                                                + {mod.modifier?.name || 'Unknown'} (₱{Number(mod.price_at_time).toFixed(2)})
                                            </Text>
                                        ))}
                                    </View>
                                )}
                                <Text style={styles.itemPrice}>
                                    ₱{(item.unit_price + (item.modifiers || []).reduce((s, m: any) => s + Number(m.price_at_time || 0), 0)).toFixed(2)} x {item.quantity}
                                </Text>
                            </View>
                            <Text style={styles.itemTotal}>₱{((item.unit_price + (item.modifiers || []).reduce((s, m: any) => s + Number(m.price_at_time || 0), 0)) * item.quantity).toFixed(2)}</Text>
                        </View>
                    ))}

                    <View style={styles.divider} />

                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Subtotal</Text>
                        <Text style={styles.summaryValue}>₱{order.subtotal}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Delivery Fee</Text>
                        <Text style={styles.summaryValue}>₱{order.delivery_fee}</Text>
                    </View>
                    <View style={[styles.summaryRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalValue}>₱{order.total_amount}</Text>
                    </View>
                </View>

                <View style={styles.footer}>
                    <Text style={styles.orderNumber}>Order ID: {order.order_number}</Text>
                </View>

            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
        backgroundColor: '#FFF'
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: '#2C2C2C' },
    backButton: { padding: 4 },
    content: { padding: 20, gap: 16 },
    card: {
        backgroundColor: '#FFF',
        borderRadius: 16,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    statusHeader: { flexDirection: 'row', gap: 16, alignItems: 'center', marginBottom: 20 },
    statusIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
    statusLabel: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
    statusDesc: { fontSize: 13, color: '#666' },
    timeline: { height: 2, backgroundColor: '#F0F0F0', marginVertical: 10, position: 'relative' },
    timelineBar: { position: 'absolute', left: 0, top: 0, height: 2, width: '40%', backgroundColor: '#22C55E' },
    timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#DDD', position: 'absolute', top: -4 },
    timelineDotActive: { backgroundColor: '#22C55E', left: '40%' },
    orderDate: { fontSize: 12, color: '#999', marginTop: 10 },

    cardTitle: { fontSize: 16, fontWeight: '700', color: '#2C2C2C', marginBottom: 16 },

    riderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    riderAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#EEE' },
    riderInfo: { flex: 1 },
    riderName: { fontSize: 15, fontWeight: '600', color: '#2C2C2C' },
    riderBike: { fontSize: 13, color: '#666' },
    riderActions: { flexDirection: 'row', gap: 8 },
    actionBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F5F5F5', justifyContent: 'center', alignItems: 'center' },

    addressRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
    addressText: { flex: 1, fontSize: 14, color: '#444', lineHeight: 20 },

    itemRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    itemImage: { width: 50, height: 50, borderRadius: 8, backgroundColor: '#F5F5F5' },
    itemDetails: { flex: 1, justifyContent: 'center' },
    itemName: { fontSize: 14, fontWeight: '600', color: '#2C2C2C', marginBottom: 2 },
    itemModifiersContainer: { marginBottom: 4 },
    itemModifierText: { fontSize: 12, color: '#888', fontStyle: 'italic' },
    itemPrice: { fontSize: 13, color: '#666' },
    itemTotal: { fontSize: 14, fontWeight: '600', color: '#2C2C2C', alignSelf: 'center' },

    divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 16 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    summaryLabel: { fontSize: 14, color: '#666' },
    summaryValue: { fontSize: 14, color: '#2C2C2C' },
    totalRow: { marginTop: 8 },
    totalLabel: { fontSize: 16, fontWeight: '700', color: '#2C2C2C' },
    totalValue: { fontSize: 18, fontWeight: '700', color: '#2F5A44' },

    footer: { alignItems: 'center', paddingBottom: 20 },
    orderNumber: { fontSize: 12, color: '#CCC', fontWeight: '600' }
});
