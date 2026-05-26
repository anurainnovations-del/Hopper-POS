import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Navigation, MessageSquare, Phone } from 'lucide-react-native';

export interface Order {
  id: string;
  status: 'preparing' | 'ready' | 'delivering';
  orderNumber: string;
  itemName: string;
  itemImage?: string;
  additionalItems?: number;
}

interface OrderCardProps {
  order: Order;
  onTrack?: () => void;
  onMessage?: () => void;
  onCall?: () => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  onTrack,
  onMessage,
  onCall,
}) => {
  const getStatusConfig = (status: Order['status']) => {
    switch (status) {
      case 'preparing':
        return {
          label: 'PREPARING',
          bgColor: 'rgba(255, 0, 0, 0.1)',
          textColor: '#2F5A44',
        };
      case 'ready':
        return {
          label: 'READY',
          bgColor: 'rgba(34, 197, 94, 0.1)',
          textColor: '#22C55E',
        };
      case 'delivering':
        return {
          label: 'DELIVERING',
          bgColor: 'rgba(59, 130, 246, 0.1)',
          textColor: '#3B82F6',
        };
    }
  };

  const statusConfig = getStatusConfig(order.status);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.statusBadge, { backgroundColor: statusConfig.bgColor }]}>
          <Text style={[styles.statusText, { color: statusConfig.textColor }]}>
            {statusConfig.label}
          </Text>
        </View>
        <Text style={styles.orderNumber}>{order.orderNumber}</Text>
      </View>

      <View style={styles.itemInfo}>
        <View style={styles.itemImageContainer}>
          {order.itemImage ? (
            <Image source={{ uri: order.itemImage }} style={styles.itemImage} />
          ) : (
            <View style={styles.itemImagePlaceholder} />
          )}
        </View>
        <View style={styles.itemDetails}>
          <Text style={styles.itemName}>{order.itemName}</Text>
          {order.additionalItems ? (
            <Text style={styles.additionalItems}>
              + {order.additionalItems} more {order.additionalItems === 1 ? 'item' : 'items'}
            </Text>
          ) : (
            <Text style={styles.additionalItems}>Single item</Text>
          )}
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.trackButton}
          onPress={onTrack}
          activeOpacity={0.8}
        >
          <Navigation width={12} height={12} color="#FFFFFF" strokeWidth={3} />
          <Text style={styles.trackButtonText}>Track Order</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={onMessage}
          activeOpacity={0.8}
        >
          <MessageSquare width={18} height={18} color="#2F5A44" strokeWidth={2.5} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={onCall}
          activeOpacity={0.8}
        >
          <Phone width={18} height={18} color="#2F5A44" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    minWidth: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F9F9F9',
    marginRight: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  orderNumber: {
    fontSize: 10,
    fontWeight: '700',
    color: '#999999',
    fontFamily: 'monospace',
  },
  itemInfo: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  itemImageContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F6F6F6',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E8E8E8',
  },
  itemDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2C2C2C',
    lineHeight: 18,
    marginBottom: 4,
  },
  additionalItems: {
    fontSize: 11,
    fontWeight: '500',
    color: '#999999',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  trackButton: {
    flex: 1,
    height: 40,
    backgroundColor: '#2C2C2C',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#2C2C2C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  trackButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  actionButton: {
    width: 40,
    height: 40,
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
