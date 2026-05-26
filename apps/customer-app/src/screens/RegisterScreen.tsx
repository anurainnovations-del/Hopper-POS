import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  Alert,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, CheckBox, InputField } from "../components";
import { User, Mail, Phone, Lock } from "lucide-react-native";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { UserRole } from '@hopper/types';
import type { AuthStackParamList } from '@/navigation/types';

type RegisterScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'Register'
>;

export const RegisterScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [password, setPassword] = useState("");
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [backButtonScale] = useState(new Animated.Value(1));
  const { signUp, isLoading } = useAuth();
  const navigation = useNavigation<RegisterScreenNavigationProp>();

  const handleRegister = async () => {
    if (!fullName || !email || !mobileNumber || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!agreeToTerms) {
      Alert.alert('Error', 'Please agree to the Terms of Service and Privacy Policy');
      return;
    }

    const result = await signUp({
      email,
      password,
      fullName,
      phone: mobileNumber,
      role: UserRole.CUSTOMER,
    });

    if (!result.success) {
      Alert.alert('Registration Failed', result.error || 'Please try again');
      return;
    }

    Alert.alert(
      'Check Your Email',
      'Your account was created. Please confirm your email from the link we sent, then log in.',
      [{ text: 'Go to Login', onPress: () => navigation.navigate('Login') }]
    );
  };

  const handleBack = () => {
    navigation.goBack();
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
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar style="dark" translucent={false} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          {/* Header */}
          <View
            style={[
              styles.headerSection,
              { paddingTop: Math.max(insets.top + 16, 40) },
            ]}
          >
            <View style={styles.header}>
              <TouchableOpacity 
                onPress={handleBack} 
                style={styles.backButton}
                onPressIn={() => animateBackButton(0.9)}
                onPressOut={() => animateBackButton(1)}
                activeOpacity={0.8}
              >
                <Animated.View style={[styles.arrowBox, { transform: [{ scale: backButtonScale }] }]}>
                  <Text style={styles.arrowIcon}>‹</Text>
                </Animated.View>
                <Text style={styles.backText}>BACK</Text>
              </TouchableOpacity>
              <View style={styles.stepContainer}>
                <Text style={styles.stepText}>Step 2 of 2</Text>
              </View>
            </View>

            {/* Title */}
            <View style={styles.titleContainer}>
              <Text style={styles.title}>Create your</Text>
              <Text style={styles.title}>account</Text>
              <Text style={styles.subtitle}>
                Join to order fresh food{" "}
                <Text style={styles.subtitleBold}>Hopper POS Ecosystem</Text>
              </Text>
            </View>
          </View>

          {/* Form */}
          <View style={styles.formSection}>
            <View style={styles.formContainer}>
              <InputField
                label="FULL NAME"
                icon={User}
                placeholder="your full name"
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
                secureTextEntry={true}
                autoCapitalize="none"
                autoComplete="password"
              />

              {/* Terms Checkbox */}
              <View style={styles.termsContainer}>
                <CheckBox
                  checked={agreeToTerms}
                  onPress={setAgreeToTerms}
                  size={20}
                  fillColor="#FFFFFF"
                  borderColor="#FFFFFF"
                />
                <Text style={styles.termsText}>
                  By signing up, I agree to the{" "}
                  <Text style={styles.termsLink}>Terms of Service</Text> and{" "}
                  <Text style={styles.termsLink}>Privacy Policy</Text>.
                </Text>
              </View>

              {/* Create Account Button */}
              <Button
                onPress={handleRegister}
                loading={!!isLoading}
                disabled={
                  !!isLoading || !fullName || !email || !mobileNumber || !password
                }
                style={styles.createButton}
                textStyle={styles.createButtonText}
              >
                CREATE ACCOUNT →
              </Button>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#E8E8E8",
  },
  scrollContent: {
    flexGrow: 1,
  },
  arrowBox: {
    width: 40,
    height: 40,
    borderRadius: 15,
    borderWidth: 1,
    backgroundColor: "#2F5A44",
    borderColor: "#2F5A44",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
    shadowColor: "#2F5A44",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  arrowIcon: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 28,
    fontWeight: '700',
    marginTop: -2,
  },
  content: {
    flex: 1,
  },
  headerSection: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
  },
  backText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2F5A44",
  },
  stepContainer: {
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  stepText: {
    fontSize: 12,
    color: "#999999",
  },
  titleContainer: {
    marginBottom: 30,
  },
  title: {
    fontSize: 36,
    fontWeight: "700",
    color: "#2C2C2C",
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 14,
    color: "#666666",
    marginTop: 12,
  },
  subtitleBold: {
    fontWeight: "700",
    color: "#000000",
  },
  formContainer: {
    width: "100%",
  },
  formSection: {
    backgroundColor: "#2F5A44",
    padding: 20,
    flex: 1,
    borderTopLeftRadius: 50,
    borderTopRightRadius: 50,
  },
  termsContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 24,
    marginBottom: 24,
    gap: 12,
    flexWrap: 'wrap',
    paddingRight: 20,
  },
  termsText: {
    flex: 1,
    fontSize: 12,
    color: "#FFFFFF",
    lineHeight: 18,
    opacity: 0.8,
  },
  termsLink: {
    color: "#FFFFFF",
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  createButton: {
    backgroundColor: "#2C2C2C",
    borderRadius: 12,
    paddingVertical: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  createButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
});
