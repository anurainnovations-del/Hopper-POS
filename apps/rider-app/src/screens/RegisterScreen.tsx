import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Alert,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  UserRole,
  RiderStatus,
  VehicleType as RiderVehicleType,
} from "@hopper/types";
import { Button, CheckBox, Input, InputField } from "../components";
import { ChevronLeft, User, Mail, Phone, Lock } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { ENV } from "@/config/env";
import type { AuthStackParamList } from "@/navigation/types";

type VehicleChoice = "" | "Bicycle" | "Motor" | "Car";

type RegisterScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  "Register"
>;

const AVATARS_BUCKET = "avatars";
const RIDER_VERIFICATION_BUCKET = "rider-verification-docs";
const CALLBACK_BASE_URL = __DEV__
  ? "http://127.0.0.1:3000"
  : "https://pedrosroving.auvfoodsinc.com";

const mapVehicleChoiceToEnum = (choice: VehicleChoice): RiderVehicleType => {
  switch (choice) {
    case "Bicycle":
      return RiderVehicleType.BICYCLE;
    case "Motor":
      return RiderVehicleType.MOTORCYCLE;
    case "Car":
      return RiderVehicleType.CAR;
    default:
      throw new Error("Please select a valid vehicle type.");
  }
};

const pickImageFromLibrary = async (): Promise<string | null> => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== "granted") {
    Alert.alert(
      "Permission required",
      "Please allow photo access to continue.",
    );
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: true,
    quality: 0.8,
  });

  if (result.canceled || !result.assets[0]?.uri) return null;
  return result.assets[0].uri;
};

const getFileExtension = (uri: string): string => {
  const cleanUri = uri.split("?")[0];
  const extension = cleanUri.split(".").pop()?.toLowerCase();

  if (extension === "png") return "png";
  if (extension === "pdf") return "pdf";
  return "jpg";
};

const uploadFileToStorage = async (
  bucket: string,
  filePath: string,
  uri: string,
): Promise<void> => {
  const extension = getFileExtension(uri);
  const contentType =
    extension === "png"
      ? "image/png"
      : extension === "pdf"
        ? "application/pdf"
        : "image/jpeg";

  console.log(`[Upload] Starting: ${bucket}/${filePath}`);

  // React Native's fetch polyfill does NOT support blob() or arrayBuffer()
  // on local file URIs. The ONLY reliable method is posting a FormData with
  // the RN file descriptor { uri, name, type } directly to the REST API.
  const fileName = filePath.split("/").pop() || `file.${extension}`;
  const formData = new FormData();
  formData.append("", {
    uri,
    name: fileName,
    type: contentType,
  } as unknown as Blob);

  // Get current session token (if any) to send as Bearer; fall back to anon key
  const { data: sessionData } = await supabase.auth.getSession();
  const hasSession = !!sessionData?.session?.access_token;
  const token = sessionData?.session?.access_token || ENV.SUPABASE_ANON_KEY;

  console.log(`[Upload] Auth: ${hasSession ? 'AUTHENTICATED (session token)' : 'ANON (anon key)'}`);

  const uploadUrl = `${ENV.SUPABASE_URL}/storage/v1/object/${bucket}/${filePath}`;
  console.log(`[Upload] URL: ${uploadUrl}`);

  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: ENV.SUPABASE_ANON_KEY!,
      "x-upsert": "true",
    },
    body: formData,
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`[Upload] FAILED ${filePath}: ${res.status} ${body}`);
    throw new Error(`Upload failed (${res.status}): ${body}`);
  }

  console.log(`[Upload] SUCCESS ${filePath}`);
};

const ensureRiderProfileRole = async (
  userId: string,
  fullName: string,
  mobileNumber: string,
): Promise<void> => {
  const { error } = await supabase.from("profiles").upsert(
    {
      id: userId,
      role: String(UserRole.RIDER),
      full_name: fullName.trim() || null,
      phone: mobileNumber.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    throw error;
  }
};

export const RegisterScreen: React.FC = () => {
  const navigation = useNavigation<RegisterScreenNavigationProp>();
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [password, setPassword] = useState("");
  const [governmentIdFrontUri, setGovernmentIdFrontUri] = useState<
    string | null
  >(null);
  const [governmentIdBackUri, setGovernmentIdBackUri] = useState<string | null>(
    null,
  );
  const [profilePhotoUri, setProfilePhotoUri] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleChoice>("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [driversLicenseUri, setDriversLicenseUri] = useState<string | null>(
    null,
  );
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [agreeToRiderAgreement, setAgreeToRiderAgreement] = useState(false);
  const [agreeToBackgroundCheck, setAgreeToBackgroundCheck] = useState(false);
  const [loading, setLoading] = useState(false);
  const [backButtonScale] = useState(new Animated.Value(1));

  const governmentIdFrontUploaded = !!governmentIdFrontUri;
  const governmentIdBackUploaded = !!governmentIdBackUri;
  const profilePhotoUploaded = !!profilePhotoUri;
  const driversLicenseUploaded = !!driversLicenseUri;

  const isStep1Valid =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    mobileNumber.trim().length > 0 &&
    password.trim().length >= 6;

  const requiresLicense = vehicleType === "Motor" || vehicleType === "Car";

  const isStep2Valid =
    governmentIdFrontUploaded &&
    governmentIdBackUploaded &&
    profilePhotoUploaded &&
    address.trim().length > 0 &&
    vehicleType.length > 0 &&
    vehicleModel.trim().length > 0 &&
    plateNumber.trim().length > 0 &&
    agreeToTerms &&
    agreeToRiderAgreement &&
    agreeToBackgroundCheck &&
    (!requiresLicense ||
      (licenseNumber.trim().length > 0 &&
        licenseExpiryDate.trim().length > 0 &&
        driversLicenseUploaded));

  const handleCreateAccount = async () => {
    if (!isStep1Valid) {
      Alert.alert(
        "Incomplete account details",
        "Please fill out your name, email, mobile number, and password.",
      );
      return;
    }
    setCurrentStep(2);
  };

  const handleRegister = async () => {
    if (!isStep2Valid) {
      Alert.alert("Incomplete form", "Please complete all required fields.");
      return;
    }

    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedPlateNumber = plateNumber
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase();
      if (!/^[A-Z0-9]{6,7}$/.test(normalizedPlateNumber)) {
        throw new Error("Plate number must be 6-7 alphanumeric characters.");
      }

      const mappedVehicleType = mapVehicleChoiceToEnum(vehicleType);

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo:
            "https://pedrosroving.auvfoodsinc.com/auth/callback?type=rider",
          data: {
            role: String(UserRole.RIDER),
            full_name: fullName.trim(),
            phone: mobileNumber.trim(),
            address: address.trim(),
            vehicle_type: mappedVehicleType,
            vehicle_model: vehicleModel.trim(),
            plate_number: normalizedPlateNumber,
            license_number: licenseNumber.trim() || null,
            license_expiry_date: licenseExpiryDate.trim() || null,
            has_government_id_front: governmentIdFrontUploaded,
            has_government_id_back: governmentIdBackUploaded,
            has_profile_photo: profilePhotoUploaded,
            has_drivers_license_upload: driversLicenseUploaded,
            agreed_to_terms: agreeToTerms,
            agreed_to_rider_agreement: agreeToRiderAgreement,
            agreed_to_background_check: agreeToBackgroundCheck,
          },
        },
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Failed to create rider account.");

      // ── Upload documents IMMEDIATELY after signup ──
      // The bucket INSERT policy is public, so uploads work without a session.
      // This must happen before any early return to prevent missing documents.
      const userId = authData.user.id;

      if (!governmentIdFrontUri || !governmentIdBackUri || !profilePhotoUri) {
        throw new Error("Missing required uploaded documents.");
      }
      if (requiresLicense && !driversLicenseUri) {
        throw new Error(
          "Driver's license upload is required for selected vehicle type.",
        );
      }

      const governmentIdFrontPath = `${userId}/government-id-front.${getFileExtension(
        governmentIdFrontUri,
      )}`;
      const governmentIdBackPath = `${userId}/government-id-back.${getFileExtension(
        governmentIdBackUri,
      )}`;

      console.log("Uploading government ID front...");
      await uploadFileToStorage(
        RIDER_VERIFICATION_BUCKET,
        governmentIdFrontPath,
        governmentIdFrontUri,
      );

      console.log("Uploading government ID back...");
      await uploadFileToStorage(
        RIDER_VERIFICATION_BUCKET,
        governmentIdBackPath,
        governmentIdBackUri,
      );

      if (requiresLicense && driversLicenseUri) {
        const driversLicensePath = `${userId}/drivers-license.${getFileExtension(
          driversLicenseUri,
        )}`;

        console.log("Uploading driver's license...");
        await uploadFileToStorage(
          RIDER_VERIFICATION_BUCKET,
          driversLicensePath,
          driversLicenseUri,
        );
      }

      // Upload profile photo to avatars bucket
      let avatarUrl: string | null = null;
      if (profilePhotoUri) {
        const avatarPath = `${userId}/avatar-${Date.now()}.${getFileExtension(
          profilePhotoUri,
        )}`;

        console.log("Uploading profile photo...");
        await uploadFileToStorage(AVATARS_BUCKET, avatarPath, profilePhotoUri);

        const { data: avatarData } = supabase.storage
          .from(AVATARS_BUCKET)
          .getPublicUrl(avatarPath);

        avatarUrl = avatarData.publicUrl;
      }

      console.log("All documents uploaded successfully.");

      // ── Now handle session & session-dependent work ──
      let activeUser = authData.user;
      let hasVerifiedSession = Boolean(authData.session);

      if (!hasVerifiedSession) {
        const { data: signInData, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });

        if (!signInError && signInData.user && signInData.session) {
          activeUser = signInData.user;
          hasVerifiedSession = true;
        } else if (signInError) {
          const normalizedSignInError = signInError.message.toLowerCase();
          const emailNotConfirmed =
            normalizedSignInError.includes("email not confirmed") ||
            normalizedSignInError.includes("email_not_confirmed");

          if (!emailNotConfirmed) {
            if (normalizedSignInError.includes("invalid login credentials")) {
              throw new Error(
                "This email is already registered. Please log in or reset your password.",
              );
            }
            throw signInError;
          }
        }
      }

      if (!hasVerifiedSession) {
        // Documents are already uploaded — rider can be reviewed by admin.
        Alert.alert(
          "Registration Submitted!",
          `Your documents have been uploaded and your account was created. Verify ${normalizedEmail} from your inbox. After verification, wait for admin approval before logging in.`,
          [
            {
              text: "Go to Login",
              onPress: () => navigation.navigate("Login"),
            },
          ],
        );
        return;
      }

      // ── Session-dependent work (profile sync, riders table) ──
      try {
        await ensureRiderProfileRole(activeUser.id, fullName, mobileNumber);
      } catch (profileRoleError: any) {
        throw new Error(
          profileRoleError?.message ||
          "Account created but failed to sync rider role in profile.",
        );
      }

      // Update profile with avatar URL (requires session)
      if (avatarUrl) {
        const { error: profileError } = await supabase
          .from("profiles")
          .update({
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId);

        if (profileError) {
          console.warn(
            "Avatar uploaded but profile update failed:",
            profileError.message,
          );
        }
      }

      const { error: riderUpsertError } = await supabase.from("riders").upsert(
        {
          user_id: userId,
          vehicle_type: mappedVehicleType,
          plate_number: normalizedPlateNumber,
          is_available: false,
          status: RiderStatus.OFFLINE,
          rating: 0,
        },
        { onConflict: "user_id" },
      );

      if (riderUpsertError) {
        if (
          riderUpsertError.message
            ?.toLowerCase()
            .includes("row-level security") ||
          riderUpsertError.code === "42501"
        ) {
          throw new Error(
            "Account created but rider profile sync was blocked by database policy. Please contact admin to allow rider self-registration.",
          );
        }
        throw riderUpsertError;
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        console.warn(
          "Post-registration sign out failed:",
          signOutError.message,
        );
      }

      Alert.alert(
        "Registration Complete",
        "Your registration was submitted. An admin must verify your rider account before you can log in.",
        [{ text: "Go to Login", onPress: () => navigation.navigate("Login") }],
      );
    } catch (error: any) {
      console.error("Rider registration error:", error);
      Alert.alert(
        "Registration Failed",
        error?.message || "Failed to submit rider registration.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (currentStep === 2) {
      setCurrentStep(1);
      return;
    }
    navigation.goBack();
  };

  const handleUploadPress =
    (label: string, setUploadState: (uri: string | null) => void) =>
      async () => {
        const uri = await pickImageFromLibrary();
        if (!uri) return;
        setUploadState(uri);

        Alert.alert("Upload Complete", `${label} selected successfully.`);
      };

  const animateBackButton = (toValue: number) => {
    Animated.spring(backButtonScale, {
      toValue,
      useNativeDriver: true,
      friction: 3,
      tension: 100,
    }).start();
  };

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      enableOnAndroid={true}
      enableAutomaticScroll={true}
      extraScrollHeight={20}
      extraHeight={120}
    >
      <StatusBar style="light" />

      {/* ── Fixed Header ── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          onPressIn={() => animateBackButton(0.9)}
          onPressOut={() => animateBackButton(1)}
          activeOpacity={0.8}
        >
          <Animated.View
            style={[
              styles.arrowBox,
              { transform: [{ scale: backButtonScale }] },
            ]}
          >
            <ChevronLeft width={24} height={24} color="#FFFFFF" />
          </Animated.View>
          <Text style={styles.backText}>BACK</Text>
        </TouchableOpacity>

        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>Step {currentStep} of 2</Text>
        </View>
      </View>

      {/* ── Step Progress Bar ── */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: currentStep === 1 ? "50%" : "100%" },
          ]}
        />
      </View>

      {/* Title */}
      <View style={styles.titleBlock}>
        {currentStep === 1 ? (
          <>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>
              Set up your rider credentials to proceed to{" "}
              <Text style={styles.subtitleBold}>verification</Text>
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.title}>Complete your rider profile</Text>
            <Text style={styles.subtitle}>
              Upload your documents and vehicle details to continue with{" "}
              <Text style={styles.subtitleBold}>
                Hopper POS Rider Verification
              </Text>
            </Text>
          </>
        )}
      </View>

      {/* ── STEP 1 ── */}
      {currentStep === 1 && (
        <View style={styles.form}>
          <InputField
            label="FULL NAME"
            icon={User}
            placeholder="Your full name"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />
          <InputField
            label="EMAIL ADDRESS"
            icon={Mail}
            placeholder="name@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <InputField
            label="MOBILE NUMBER"
            icon={Phone}
            placeholder="+001 123 4567"
            value={mobileNumber}
            onChangeText={setMobileNumber}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <InputField
            label="PASSWORD"
            icon={Lock}
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
          />
        </View>
      )}

      {/* ── STEP 2 ── */}
      {currentStep === 2 && (
        <View style={styles.form}>
          {/* Identity Documents */}
          <Text style={styles.sectionLabel}>IDENTITY DOCUMENTS</Text>

          {[
            {
              label: "Government ID — Front",
              uploaded: governmentIdFrontUploaded,
              setter: setGovernmentIdFrontUri,
            },
            {
              label: "Government ID — Back",
              uploaded: governmentIdBackUploaded,
              setter: setGovernmentIdBackUri,
            },
            {
              label: "Profile Photo",
              uploaded: profilePhotoUploaded,
              setter: setProfilePhotoUri,
            },
          ].map(({ label, uploaded, setter }) => (
            <TouchableOpacity
              key={label}
              style={[styles.uploadCard, uploaded && styles.uploadCardDone]}
              activeOpacity={0.8}
              onPress={handleUploadPress(label, setter)}
            >
              <View style={styles.uploadRow}>
                <View>
                  <Text style={styles.uploadTitle}>{label}</Text>
                  <Text style={styles.uploadSubtitle}>
                    {uploaded ? "✓ Uploaded (tap to replace)" : "Tap to upload"}
                  </Text>
                </View>
                <View
                  style={[styles.uploadDot, uploaded && styles.uploadDotDone]}
                />
              </View>
            </TouchableOpacity>
          ))}

          {/* Address & Vehicle */}
          <Text style={[styles.sectionLabel, { marginTop: 20 }]}>
            ADDRESS & VEHICLE
          </Text>

          <Text style={styles.inputLabel}>ADDRESS</Text>
          <Input
            placeholder="Street, barangay, city"
            value={address}
            onChangeText={setAddress}
            style={styles.formInput}
            containerStyle={styles.formInputContainer}
          />

          <Text style={styles.inputLabel}>VEHICLE TYPE</Text>
          <View style={styles.chipRow}>
            {(["Bicycle", "Motor", "Car"] as VehicleChoice[]).map((type) => {
              const selected = vehicleType === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => setVehicleType(type)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {type}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.inputLabel}>VEHICLE MODEL</Text>
          <Input
            placeholder="Honda Click 125i"
            value={vehicleModel}
            onChangeText={setVehicleModel}
            style={styles.formInput}
            containerStyle={styles.formInputContainer}
          />

          <Text style={styles.inputLabel}>PLATE NUMBER</Text>
          <Input
            placeholder="ABC 1234"
            value={plateNumber}
            onChangeText={setPlateNumber}
            autoCapitalize="characters"
            style={styles.formInput}
            containerStyle={styles.formInputContainer}
          />

          {/* Driver's License (conditional) */}
          {requiresLicense && (
            <>
              <Text style={[styles.sectionLabel, { marginTop: 20 }]}>
                DRIVER'S LICENSE
              </Text>

              <Text style={styles.inputLabel}>LICENSE NUMBER</Text>
              <Input
                placeholder="D01-12-123456"
                value={licenseNumber}
                onChangeText={setLicenseNumber}
                autoCapitalize="characters"
                style={styles.formInput}
                containerStyle={styles.formInputContainer}
              />

              <Text style={styles.inputLabel}>EXPIRY DATE</Text>
              <Input
                placeholder="YYYY-MM-DD"
                value={licenseExpiryDate}
                onChangeText={setLicenseExpiryDate}
                keyboardType="numbers-and-punctuation"
                style={styles.formInput}
                containerStyle={styles.formInputContainer}
              />

              <TouchableOpacity
                style={[
                  styles.uploadCard,
                  driversLicenseUploaded && styles.uploadCardDone,
                ]}
                activeOpacity={0.8}
                onPress={handleUploadPress(
                  "Driver's license",
                  setDriversLicenseUri,
                )}
              >
                <View style={styles.uploadRow}>
                  <View>
                    <Text style={styles.uploadTitle}>Driver's License</Text>
                    <Text style={styles.uploadSubtitle}>
                      {driversLicenseUploaded
                        ? "✓ Uploaded (tap to replace)"
                        : "Tap to upload"}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.uploadDot,
                      driversLicenseUploaded && styles.uploadDotDone,
                    ]}
                  />
                </View>
              </TouchableOpacity>
            </>
          )}

          {/* Consents */}
          <Text style={[styles.sectionLabel, { marginTop: 20 }]}>
            AGREEMENTS
          </Text>
          <View style={styles.consents}>
            <CheckBox
              checked={agreeToTerms}
              onPress={setAgreeToTerms}
              size={20}
              fillColor="#FFFFFF"
              borderColor="#FFFFFF"
              text="Terms and Conditions"
            />
            <CheckBox
              checked={agreeToRiderAgreement}
              onPress={setAgreeToRiderAgreement}
              size={20}
              fillColor="#FFFFFF"
              borderColor="#FFFFFF"
              text="Rider Agreement"
            />
            <CheckBox
              checked={agreeToBackgroundCheck}
              onPress={setAgreeToBackgroundCheck}
              size={20}
              fillColor="#FFFFFF"
              borderColor="#FFFFFF"
              text="Background Check Consent"
            />
          </View>
        </View>
      )}

      {/* ── CTA Button (inside scroll, no overlap issues) ── */}
      <View style={styles.ctaWrapper}>
        <Button
          onPress={currentStep === 1 ? handleCreateAccount : handleRegister}
          loading={loading}
          disabled={
            loading || (currentStep === 1 ? !isStep1Valid : !isStep2Valid)
          }
          style={styles.ctaButton}
          textStyle={styles.ctaButtonText}
        >
          {currentStep === 1 ? "CONTINUE TO STEP 2 →" : "SUBMIT REGISTRATION →"}
        </Button>
      </View>
    </KeyboardAwareScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#2F5A44",
  },

  // ── Header ──────────────────────────────
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",

    paddingTop: 60,
    paddingBottom: 14,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  arrowBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  backText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.8,
  },
  stepBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  stepText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },

  // ── Progress Bar ─────────────────────────
  progressTrack: {
    height: 5,
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 2,
    marginBottom: 8,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 2,
  },

  // ── Scroll ───────────────────────────────
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 60,
    flexGrow: 1,
  },

  // ── Title ────────────────────────────────
  titleBlock: {
    paddingTop: 20,
    paddingBottom: 28,
  },
  title: {
    fontSize: 36,
    fontWeight: "900",
    color: "#FFFFFF",
    lineHeight: 42,
  },
  subtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.85)",
    marginTop: 10,
    lineHeight: 21,
  },
  subtitleBold: {
    fontWeight: "800",
    color: "#FFFFFF",
  },

  // ── Form ─────────────────────────────────
  form: {
    gap: 4,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255,255,255,0.7)",
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255,255,255,0.8)",
    letterSpacing: 1.2,
    marginBottom: 6,
    marginTop: 12,
    paddingLeft: 2,
  },
  formInputContainer: {
    marginBottom: 0,
  },
  formInput: {
    borderWidth: 0,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 14,
    fontWeight: "600",
    color: "#2C2C2C",
  },

  // ── Upload Cards ─────────────────────────
  uploadCard: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  uploadCardDone: {
    borderStyle: "solid",
    borderColor: "rgba(255,255,255,0.9)",
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  uploadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  uploadTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  uploadSubtitle: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 12,
    marginTop: 3,
  },
  uploadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.5)",
    backgroundColor: "transparent",
  },
  uploadDotDone: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },

  // ── Vehicle Chips ─────────────────────────
  chipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 4,
    flexWrap: "wrap",
  },
  chip: {
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  chipSelected: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },
  chipText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  chipTextSelected: {
    color: "#2F5A44",
  },

  // ── Consents ─────────────────────────────
  consents: {
    gap: 10,
    marginTop: 4,
  },

  // ── CTA ──────────────────────────────────
  ctaWrapper: {
    marginTop: 28,
  },
  ctaButton: {
    backgroundColor: "#2C2C2C",
    borderRadius: 14,
    paddingVertical: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  ctaButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
});
