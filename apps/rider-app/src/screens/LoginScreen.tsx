import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Input, Button, CheckBox } from "../components";
import type { AuthStackParamList } from "@/navigation/types";
import { useAuth } from "@/contexts/AuthContext";

type LoginScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  "Login"
>;

export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<LoginScreenNavigationProp>();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      Alert.alert(
        "Missing Credentials",
        "Please enter your email and password.",
      );
      return;
    }

    setLoading(true);

    try {
      const result = await signIn(normalizedEmail, password);

      if (!result.success) {
        Alert.alert(
          "Login Failed",
          result.error || "Unable to login right now.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(
      "Forgot Password",
      "Password reset is not wired yet for rider-app. Please contact support for now.",
    );
  };

  const handleCreateAccount = () => {
    navigation.navigate("Register");
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image
              source={require("../../assets/icon.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.title}>HOPPER</Text>
            <Text style={styles.title}>POS</Text>
          </View>

          {/* Form */}
          <View style={styles.formContainer}>
            <Input
              placeholder="E-mail"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              style={styles.input}
              placeholderTextColor="rgba(0, 0, 0, 0.4)"
            />

            <Input
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              style={styles.input}
              placeholderTextColor="rgba(0, 0, 0, 0.4)"
            />

            {/* Remember & Forgot Password Row */}
            <View style={styles.optionsRow}>
              <View style={styles.rememberContainer}>
                <CheckBox
                  checked={rememberMe}
                  onPress={setRememberMe}
                  text="Remember Me"
                />
              </View>

              <TouchableOpacity
                onPress={handleForgotPassword}
                activeOpacity={0.7}
              >
                <Text style={styles.forgotText}>Forgot Password</Text>
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <Button
              onPress={handleLogin}
              loading={loading}
              disabled={loading || !email || !password}
              style={styles.loginButton}
              textStyle={styles.loginButtonText}
            >
              Login
            </Button>

            {/* Create Account */}
            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>Don't have Account? </Text>
              <TouchableOpacity
                onPress={handleCreateAccount}
                activeOpacity={0.7}
              >
                <Text style={styles.signupLink}>Create Account</Text>
              </TouchableOpacity>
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
    backgroundColor: "#2F5A44", // Hopper POS red background
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 40,
    justifyContent: "center",
    paddingVertical: 60,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 40,
    gap: 0,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: 20,
  },
  titleTop: {
    fontSize: 14,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  title: {
    fontSize: 36,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: 0.2,
    lineHeight: 36,
  },
  formContainer: {
    width: "100%",
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 15,
    borderWidth: 0,
    color: "#000000",
  },
  optionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
    paddingHorizontal: 5,
  },
  rememberContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    borderRadius: 4,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  checkboxChecked: {
    backgroundColor: "#FFFFFF",
  },
  checkboxInner: {
    width: 0,
    height: 0,
    backgroundColor: "#2F5A44",
    borderRadius: 2,
  },
  rememberText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  forgotText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  loginButton: {
    backgroundColor: "#2C2C2C", // Dark button background
    borderRadius: 25,
    paddingVertical: 16,
    marginBottom: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  signupText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "500",
  },
  signupLink: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
