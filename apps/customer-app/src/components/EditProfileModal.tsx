import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
  ActionSheetIOS,
} from "react-native";
import { X, User, Phone, Camera } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { profileService } from "@/services/profile.service";

interface EditProfileModalProps {
  visible: boolean;
  phoneNumber: string;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  visible,
  phoneNumber,
  onClose,
}) => {
  const { user, profile, updateProfile } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [newAvatarBase64, setNewAvatarBase64] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Initialize form with current profile data when modal opens
  useEffect(() => {
    if (visible && profile) {
      setFullName(profile.full_name || "");
      setPhone(phoneNumber || "");
      setAvatarPreview(profile.avatar_url || null);
      setNewAvatarBase64(null);
    }
  }, [visible, profile]);

  const handleAvatarPress = () => {
    const isCameraAvailable = profileService.isCameraAvailable();

    if (Platform.OS === "ios") {
      const options = isCameraAvailable
        ? ["Cancel", "Take Photo", "Choose from Library", "Remove Photo"]
        : ["Cancel", "Choose from Library", "Remove Photo"];
      const destructiveIndex = isCameraAvailable ? 3 : 2;

      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex: 0,
          destructiveButtonIndex: destructiveIndex,
        },
        async (buttonIndex) => {
          if (isCameraAvailable) {
            if (buttonIndex === 1) {
              await handleTakePhoto();
            } else if (buttonIndex === 2) {
              await handlePickImage();
            } else if (buttonIndex === 3) {
              await handleRemoveAvatar();
            }
          } else {
            if (buttonIndex === 1) {
              await handlePickImage();
            } else if (buttonIndex === 2) {
              await handleRemoveAvatar();
            }
          }
        },
      );
    } else {
      // Android/Web - show custom alert
      const buttons: any[] = [{ text: "Cancel", style: "cancel" }];

      if (isCameraAvailable) {
        buttons.push({ text: "Take Photo", onPress: handleTakePhoto });
      }

      buttons.push({ text: "Choose from Library", onPress: handlePickImage });
      buttons.push({
        text: "Remove Photo",
        onPress: handleRemoveAvatar,
        style: "destructive",
      });

      Alert.alert("Change Profile Photo", "Choose an option", buttons);
    }
  };

  const handlePickImage = async () => {
    const base64 = await profileService.pickImage();
    if (base64) {
      setNewAvatarBase64(base64);
      setAvatarPreview(`data:image/jpeg;base64,${base64}`);
    }
  };

  const handleTakePhoto = async () => {
    const base64 = await profileService.takePhoto();
    if (base64) {
      setNewAvatarBase64(base64);
      setAvatarPreview(`data:image/jpeg;base64,${base64}`);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarPreview(null);
    setNewAvatarBase64("REMOVE");
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert("Validation Error", "Please enter your full name.");
      return;
    }

    if (!user) {
      Alert.alert("Error", "No user logged in.");
      return;
    }

    setIsLoading(true);
    try {
      // Handle avatar upload/removal
      if (newAvatarBase64) {
        setIsUploadingAvatar(true);

        if (newAvatarBase64 === "REMOVE") {
          // Remove avatar
          const deleteResult = await profileService.deleteAvatar(user.id);
          if (!deleteResult.success) {
            Alert.alert(
              "Warning",
              "Failed to remove avatar, but profile will be updated.",
            );
          }
        } else {
          // Upload new avatar
          const uploadResult = await profileService.uploadAvatar(
            user.id,
            newAvatarBase64,
          );
          if (!uploadResult.success) {
            Alert.alert(
              "Warning",
              "Failed to upload avatar, but profile will be updated.",
            );
          }
        }
        setIsUploadingAvatar(false);
      }

      // Update profile data
      const result = await updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      });

      if (result.success) {
        onClose();
      } else {
        Alert.alert("Error", result.error || "Failed to update profile.");
      }
    } catch (error) {
      Alert.alert("Error", "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
      setIsUploadingAvatar(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      onClose();
    }
  };

  const getAvatarSource = () => {
    if (avatarPreview) {
      return { uri: avatarPreview };
    }
    return { uri: "https://i.pravatar.cc/150" };
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleClose}
            disabled={isLoading}
          >
            <X width={24} height={24} color="#2C2C2C" strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={handleAvatarPress}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            <Image source={getAvatarSource()} style={styles.avatar} />
            <View style={styles.cameraOverlay}>
              {isUploadingAvatar ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Camera
                  width={20}
                  height={20}
                  color="#FFFFFF"
                  strokeWidth={2}
                />
              )}
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Tap to change photo</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {/* Full Name Field */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>Full Name</Text>
            <View style={styles.inputContainer}>
              <View style={styles.iconWrapper}>
                <User width={20} height={20} color="#2F5A44" strokeWidth={2} />
              </View>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Enter your full name"
                placeholderTextColor="#999999"
                editable={!isLoading}
                autoCapitalize="words"
              />
            </View>
          </View>

          {/* Phone Field */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>Phone Number</Text>
            <View style={styles.inputContainer}>
              <View style={styles.iconWrapper}>
                <Phone width={20} height={20} color="#2F5A44" strokeWidth={2} />
              </View>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter your phone number"
                placeholderTextColor="#999999"
                editable={!isLoading}
                keyboardType="phone-pad"
              />
            </View>
          </View>
        </View>

        {/* Save Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleClose}
            disabled={isLoading}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#2C2C2C",
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarSection: {
    alignItems: "center",
    paddingVertical: 24,
    backgroundColor: "#FFFFFF",
  },
  avatarContainer: {
    position: "relative",
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#F5F5F5",
  },
  cameraOverlay: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#2F5A44",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  avatarHint: {
    marginTop: 8,
    fontSize: 13,
    color: "#999999",
  },
  form: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  fieldContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666666",
    marginBottom: 8,
    paddingLeft: 4,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    height: 56,
    paddingHorizontal: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconWrapper: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    color: "#2C2C2C",
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 12,
  },
  saveButton: {
    backgroundColor: "#2F5A44",
    borderRadius: 16,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cancelButton: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#999999",
  },
});
