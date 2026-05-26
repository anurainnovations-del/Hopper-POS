import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import MapView, { PROVIDER_GOOGLE, Region } from "react-native-maps";
import { ChevronLeft, LocateFixed, MapPin } from "lucide-react-native";
import { locationService } from "@/services/location.service";
import { deliveryAddressService } from "@/services/deliveryAddress.service";
import { useAuth } from "@/contexts/AuthContext";
import type {
  DeliveryAddressDraft,
  MainStackParamList,
} from "@/navigation/types";

type LocationPickerNavigationProp =
  NativeStackNavigationProp<MainStackParamList>;

type LocationPickerRouteProp = RouteProp<MainStackParamList, "LocationPicker">;

const DEFAULT_REGION: Region = {
  latitude: 14.5995,
  longitude: 120.9842,
  latitudeDelta: 0.01,
  longitudeDelta: 0.01,
};

export const LocationPickerScreen: React.FC = () => {
  const navigation = useNavigation<LocationPickerNavigationProp>();
  const route = useRoute<LocationPickerRouteProp>();
  const { user } = useAuth();
  const isEditMode = route.params?.mode === "edit";
  const editingAddress = isEditMode ? route.params.editingAddress : undefined;

  const [mapRegion, setMapRegion] = useState<Region>(DEFAULT_REGION);
  const [isLoadingCurrentLocation, setIsLoadingCurrentLocation] =
    useState(true);
  const [placeAddress, setPlaceAddress] = useState(
    editingAddress?.placeAddress || "",
  );
  const [isResolvingPlaceAddress, setIsResolvingPlaceAddress] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [streetHouseNumber, setStreetHouseNumber] = useState(
    editingAddress?.streetHouseNumber || "",
  );
  const [floorUnitRoom, setFloorUnitRoom] = useState(
    editingAddress?.floorUnitRoom || "",
  );
  const [deliveryInstructions, setDeliveryInstructions] = useState(
    editingAddress?.deliveryInstructions || "",
  );

  useEffect(() => {
    let isMounted = true;

    if (isEditMode && editingAddress) {
      setStreetHouseNumber(editingAddress.streetHouseNumber || "");
      setFloorUnitRoom(editingAddress.floorUnitRoom || "");
      setDeliveryInstructions(editingAddress.deliveryInstructions || "");
      setPlaceAddress(editingAddress.placeAddress || "");
      setMapRegion((previousRegion) => ({
        ...previousRegion,
        latitude: editingAddress.latitude,
        longitude: editingAddress.longitude,
      }));
      setIsLoadingCurrentLocation(false);
      return () => {
        isMounted = false;
      };
    }

    setStreetHouseNumber("");
    setFloorUnitRoom("");
    setDeliveryInstructions("");
    setPlaceAddress("");
    setIsLoadingCurrentLocation(true);
    setMapRegion(DEFAULT_REGION);

    const loadCurrentLocation = async () => {
      const result = await locationService.getBestEffortLocation();

      if (!isMounted) {
        return;
      }

      if (result.success) {
        setMapRegion((previousRegion) => ({
          ...previousRegion,
          latitude: result.data.lat,
          longitude: result.data.lng,
        }));
      }

      setIsLoadingCurrentLocation(false);
    };

    loadCurrentLocation();

    return () => {
      isMounted = false;
    };
  }, [isEditMode, editingAddress]);

  useEffect(() => {
    let isMounted = true;

    const timeoutId = setTimeout(async () => {
      setIsResolvingPlaceAddress(true);

      const result = await locationService.getPlaceAddressFromCoordinates({
        lat: mapRegion.latitude,
        lng: mapRegion.longitude,
      });

      if (!isMounted) {
        return;
      }

      if (result.success) {
        setPlaceAddress(result.data);
      }

      setIsResolvingPlaceAddress(false);
    }, 450);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [mapRegion.latitude, mapRegion.longitude]);

  const isSaveDisabled = useMemo(() => {
    return !streetHouseNumber.trim();
  }, [streetHouseNumber]);

  const handleSaveAddress = async () => {
    if (!streetHouseNumber.trim()) {
      Alert.alert("Required", "Street/House Number is required.");
      return;
    }

    if (!user?.id) {
      Alert.alert("Not signed in", "Please sign in and try again.");
      return;
    }

    setIsSaving(true);

    const editingId = editingAddress?.id;
    const editingCreatedAt = editingAddress?.createdAt;

    const newAddress: DeliveryAddressDraft = {
      id:
        isEditMode && editingId
          ? editingId
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      latitude: mapRegion.latitude,
      longitude: mapRegion.longitude,
      placeAddress: placeAddress || "Pinned location",
      streetHouseNumber: streetHouseNumber.trim(),
      floorUnitRoom: floorUnitRoom.trim(),
      deliveryInstructions: deliveryInstructions.trim(),
      createdAt:
        isEditMode && editingCreatedAt
          ? editingCreatedAt
          : new Date().toISOString(),
    };

    const mutationResult = isEditMode
      ? await deliveryAddressService.updateDeliveryAddress(
          user.id,
          newAddress.id,
          {
            latitude: newAddress.latitude,
            longitude: newAddress.longitude,
            placeAddress: newAddress.placeAddress,
            streetHouseNumber: newAddress.streetHouseNumber,
            floorUnitRoom: newAddress.floorUnitRoom,
            deliveryInstructions: newAddress.deliveryInstructions,
          },
        )
      : await deliveryAddressService.createDeliveryAddress(user.id, {
          latitude: newAddress.latitude,
          longitude: newAddress.longitude,
          placeAddress: newAddress.placeAddress,
          streetHouseNumber: newAddress.streetHouseNumber,
          floorUnitRoom: newAddress.floorUnitRoom,
          deliveryInstructions: newAddress.deliveryInstructions,
        });

    setIsSaving(false);

    if (!mutationResult.success) {
      Alert.alert(
        "Unable to save address",
        mutationResult.error || "Please try again.",
      );
      return;
    }

    navigation.goBack();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft size={24} color="#2C2C2C" strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pick Delivery Location</Text>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.mapContainer}>
        <MapView
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          region={mapRegion}
          onRegionChangeComplete={setMapRegion}
          showsUserLocation
          showsMyLocationButton
          loadingEnabled
        />

        <View pointerEvents="none" style={styles.centerMarker}>
          <MapPin size={42} color="#2F5A44" fill="#2F5A44" strokeWidth={1.4} />
        </View>

        <View style={styles.coordinatesBadge}>
          <LocateFixed size={14} color="#444444" strokeWidth={2.2} />
          <Text numberOfLines={1} style={styles.coordinatesText}>
            {isResolvingPlaceAddress
              ? "Resolving address..."
              : placeAddress ||
                `${mapRegion.latitude.toFixed(6)}, ${mapRegion.longitude.toFixed(6)}`}
          </Text>
        </View>

        {isLoadingCurrentLocation ? (
          <View style={styles.loadingBadge}>
            <Text style={styles.loadingText}>Finding your location...</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.formContainer}>
        <ScrollView
          style={styles.formScrollView}
          contentContainerStyle={styles.formScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.formTitle}>Address details</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Street/House Number</Text>
            <TextInput
              style={styles.input}
              value={streetHouseNumber}
              onChangeText={setStreetHouseNumber}
              placeholder="e.g. 123 Rizal Street"
              placeholderTextColor="#A3A3A3"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Floor/Unit/Room</Text>
            <TextInput
              style={styles.input}
              value={floorUnitRoom}
              onChangeText={setFloorUnitRoom}
              placeholder="e.g. Unit 5B"
              placeholderTextColor="#A3A3A3"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Delivery Instructions (e.g landmark)
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={deliveryInstructions}
              onChangeText={setDeliveryInstructions}
              placeholder="e.g. Beside barangay hall, gray gate"
              placeholderTextColor="#A3A3A3"
              multiline
              textAlignVertical="top"
            />
          </View>
        </ScrollView>

        <View style={styles.stickyFooter}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              (isSaveDisabled || isSaving) && styles.saveButtonDisabled,
            ]}
            onPress={handleSaveAddress}
            disabled={isSaveDisabled || isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <View style={styles.saveButtonLoadingState}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Saving...</Text>
              </View>
            ) : (
              <Text style={styles.saveButtonText}>Save Address</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F6F6",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F6F6F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2C2C2C",
    letterSpacing: -0.3,
  },
  headerRight: {
    width: 40,
  },
  mapContainer: {
    height: "50%",
    backgroundColor: "#EDEDED",
    overflow: "hidden",
  },
  map: {
    width: "100%",
    height: "100%",
  },
  centerMarker: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -21,
    marginTop: -42,
  },
  coordinatesBadge: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 14,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  coordinatesText: {
    fontSize: 12,
    color: "#444444",
    fontWeight: "600",
    flex: 1,
  },
  loadingBadge: {
    position: "absolute",
    top: 14,
    alignSelf: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#555555",
  },
  formContainer: {
    flex: 1,
    backgroundColor: "#F6F6F6",
  },
  formScrollView: {
    flex: 1,
  },
  formScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2C2C2C",
    marginBottom: 14,
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5A5A5A",
    marginBottom: 7,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E8E8",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#1F1F1F",
  },
  textArea: {
    minHeight: 78,
  },
  stickyFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#ECECEC",
  },
  saveButton: {
    borderRadius: 14,
    backgroundColor: "#2F5A44",
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    backgroundColor: "#F8A3A3",
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  saveButtonLoadingState: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
