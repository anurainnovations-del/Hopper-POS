import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface InteractiveMapProps {
  region: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  onRegionChangeComplete: (region: any) => void;
  style: any;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  region,
  style,
}) => {
  return (
    <View style={[style, styles.webMapContainer]}>
      <View style={styles.gridOverlay} />
      <View style={styles.mapPinShadow} />
      <Text style={styles.mapTitle}>🗺️ Web Map Simulator</Text>
      <Text style={styles.mapSubtitle}>
        Lat: {region.latitude.toFixed(6)} | Lng: {region.longitude.toFixed(6)}
      </Text>
      <Text style={styles.mapInfo}>
        (Native Google Maps are active on iOS and Android devices)
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  webMapContainer: {
    backgroundColor: "#E5E9E6",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    position: "relative",
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.05,
    borderWidth: 1,
    borderColor: "#000000",
    borderStyle: "dashed",
  },
  mapPinShadow: {
    width: 60,
    height: 10,
    borderRadius: 999,
    backgroundColor: "rgba(0, 0, 0, 0.1)",
    position: "absolute",
    bottom: "50%",
    marginBottom: -45,
  },
  mapTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2F5A44",
    marginBottom: 4,
  },
  mapSubtitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#555555",
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    overflow: "hidden",
    marginBottom: 8,
  },
  mapInfo: {
    fontSize: 11,
    color: "#777777",
    textAlign: "center",
  },
});

export default InteractiveMap;
