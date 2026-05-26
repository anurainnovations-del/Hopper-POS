import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeTabNavigator } from './HomeTabNavigator';
import type { MainStackParamList } from './types';

// Placeholder for Order Detail
import { OrderDetailScreen } from '@/screens/OrderDetailScreen';

const Stack = createNativeStackNavigator<MainStackParamList>();

export function MainNavigator() {
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
            }}
        >
            <Stack.Screen name="HomeTabs" component={HomeTabNavigator} />
            <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
        </Stack.Navigator>
    );
}
