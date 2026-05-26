import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HomeTabNavigator } from "./HomeTabNavigator";
import { StoreScreen } from "@/screens/StoreScreen";
import { ProductDetailScreen } from "@/screens/ProductDetailScreen";
import type { MainStackParamList } from "./types";
import { CartScreen } from "@/screens/CartScreen";
import { CheckoutScreen } from "@/screens/CheckoutScreen";
import { OrderDetailScreen } from "@/screens/OrderDetailScreen";
import { DeliveryAddressesScreen } from "@/screens/DeliveryAddressesScreen";
import { LocationPickerScreen } from "@/screens/LocationPickerScreen";
import { PaymentMethodsScreen } from "@/screens/PaymentMethodsScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { HelpSupportScreen } from "@/screens/HelpSupportScreen";

const Stack = createNativeStackNavigator<MainStackParamList>();

export function MainNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="HomeTabs" component={HomeTabNavigator} />
      <Stack.Screen
        name="StoreDetail"
        component={StoreScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen
        name="ProductDetail"
        component={ProductDetailScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="Cart" component={CartScreen} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} />
      <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
      <Stack.Screen
        name="DeliveryAddresses"
        component={DeliveryAddressesScreen}
      />
      <Stack.Screen name="LocationPicker" component={LocationPickerScreen} />
      <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
    </Stack.Navigator>
  );
}
