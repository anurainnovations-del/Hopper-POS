import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { AuthProvider } from "./src/contexts/AuthContext";
import { RiderAvailabilityProvider } from "./src/contexts/RiderAvailabilityContext";

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RiderAvailabilityProvider>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </RiderAvailabilityProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
