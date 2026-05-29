import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";

// react-native-maps requires native code and cannot run in Expo Go.
// We lazy-import it so the module is never evaluated in Expo Go.
let MapView: any = null;
let PROVIDER_GOOGLE: any = null;

// AppOwnership is 'expo' when running inside Expo Go
const isExpoGo = Constants.appOwnership === "expo";

if (!isExpoGo) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const maps = require("react-native-maps");
  MapView = maps.default;
  PROVIDER_GOOGLE = maps.PROVIDER_GOOGLE;
}

export type { Region } from "react-native-maps";

interface InteractiveMapProps {
  region: { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
  onRegionChangeComplete: (region: any) => void;
  style: any;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  region,
  onRegionChangeComplete,
  style,
}) => {
  if (isExpoGo) {
    return (
      <View style={[style, styles.placeholder]}>
        <Text style={styles.placeholderTitle}>Map unavailable</Text>
        <Text style={styles.placeholderText}>
          Maps require a development build.{"\n"}Run with Expo Dev Client to enable.
        </Text>
      </View>
    );
  }

  return (
    <MapView
      style={style}
      provider={PROVIDER_GOOGLE}
      region={region}
      onRegionChangeComplete={onRegionChangeComplete}
      showsUserLocation
      showsMyLocationButton
      loadingEnabled
    />
  );
};

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  placeholderTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 6,
  },
  placeholderText: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 20,
  },
});

export default InteractiveMap;
