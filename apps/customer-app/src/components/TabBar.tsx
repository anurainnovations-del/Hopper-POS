import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Home, Store, ShoppingBag, User, ShoppingCart } from 'lucide-react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useCart } from '@/contexts/CartContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const { globalTotalItems } = useCart();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 370;
  const bottomOffset = Math.max(insets.bottom, 10);
  const horizontalOffset = isCompact ? 12 : 20;

  const tabs = [
    { id: 'Home', icon: Home, label: 'Home' },
    { id: 'Stores', icon: Store, label: 'Stores' },
    { id: 'Orders', icon: ShoppingBag, label: 'Orders' },
    { id: 'Account', icon: User, label: 'Account' },
  ];

  return (
    <View style={[styles.container, { bottom: bottomOffset, left: horizontalOffset, right: horizontalOffset }]}> 
      <View style={styles.tabBar}>
        <View style={styles.leftGroup}>
          {tabs.slice(0, 2).map((tab, index) => {
            const route = state.routes[index];
            const isFocused = state.index === index;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <TouchableOpacity
                key={tab.id}
                style={styles.tabButton}
                onPress={onPress}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.iconContainer,
                  isFocused && styles.activeIconContainer
                ]}>
                  <tab.icon
                    width={22}
                    height={22}
                    color={isFocused ? '#2F5A44' : '#999999'}
                    strokeWidth={isFocused ? 3 : 2}
                  />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.spacer} />

        <View style={styles.rightGroup}>
          {tabs.slice(2).map((tab, index) => {
            const routeIndex = index + 2;
            const route = state.routes[routeIndex];
            const isFocused = state.index === routeIndex;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <TouchableOpacity
                key={tab.id}
                style={styles.tabButton}
                onPress={onPress}
                activeOpacity={0.7}
              >
                <View style={styles.iconContainer}>
                  <tab.icon
                    width={22}
                    height={22}
                    color={isFocused ? '#2F5A44' : '#999999'}
                    strokeWidth={isFocused ? 3 : 2}
                  />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Floating Cart Button */}
      <View style={styles.floatingButtonContainer}>
        <TouchableOpacity
          style={styles.floatingButton}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('Cart')}
        >
          <ShoppingCart width={26} height={26} color="#FFFFFF" strokeWidth={2.5} />
          {globalTotalItems > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{globalTotalItems}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 50,
  },
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 24,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  leftGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  rightGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  spacer: {
    width: 48,
  },
  tabButton: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    position: 'relative',
  },
  activeIconContainer: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    transform: [{ translateY: -4 }],
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 16,
    height: 16,
    backgroundColor: '#2C2C2C',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2F5A44',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
  },
  floatingButtonContainer: {
    position: 'absolute',
    left: '50%',
    top: -24,
    marginLeft: -32,
  },
  floatingButton: {
    width: 64,
    height: 64,
    backgroundColor: '#2F5A44',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2F5A44',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 12,
    borderWidth: 4,
    borderColor: '#F6F6F6',
  },
});
