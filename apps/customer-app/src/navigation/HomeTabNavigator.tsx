import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '@/screens/HomeScreen';
import { StoresScreen } from '@/screens/StoresScreen';
import { OrdersScreen } from '@/screens/OrdersScreen';
import { AccountScreen } from '@/screens/AccountScreen';
import { TabBar } from '@/components/TabBar';
import type { HomeTabParamList } from './types';

const Tab = createBottomTabNavigator<HomeTabParamList>();

export function HomeTabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Stores" component={StoresScreen} />
      <Tab.Screen name="Orders" component={OrdersScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}
