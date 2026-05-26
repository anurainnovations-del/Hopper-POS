import React, { useState } from 'react';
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
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Input, Button, CheckBox } from '../components';
import { useAuth } from '@/contexts/AuthContext';
import { authService } from '@/services/auth.service';
import type { AuthStackParamList } from '@/navigation/types';

type LoginScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'Login'
>;

export const LoginScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const { signIn, isLoading } = useAuth();
  const navigation = useNavigation<LoginScreenNavigationProp>();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const result = await signIn(email, password);

    if (!result.success) {
      // Check if error is about email confirmation
      if (result.error?.toLowerCase().includes('email not confirmed')) {
        Alert.alert(
          'Email Not Verified',
          'Your account needs email verification. Please check your inbox and confirm your email link.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Resend Email',
              onPress: handleResendConfirmation,
            },
          ]
        );
      } else {
        Alert.alert('Login Failed', result.error || 'Please try again');
      }
    }
    // Navigation is handled automatically by RootNavigator based on auth state
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    const result = await authService.resendConfirmationEmail(email);

    if (result.success) {
      Alert.alert(
        'Code Sent',
        'We\'ve sent a new verification code to ' + email + '. Please check your inbox.'
      );
    } else {
      Alert.alert('Error', result.error || 'Failed to resend verification code');
    }
  };

  const handleForgotPassword = () => {
    Alert.alert('Forgot Password', 'Password reset feature coming soon!');
  };

  const handleCreateAccount = () => {
    navigation.replace('Onboarding');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar style="light" translucent={false} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.content,
            {
              paddingTop: Math.max(insets.top + 24, 60),
              paddingBottom: Math.max(insets.bottom + 24, 60),
            },
          ]}
        >
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image
              source={require('../../assets/icon.png')}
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
              secureTextEntry={true}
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

              <TouchableOpacity onPress={handleForgotPassword} activeOpacity={0.7}>
                <Text style={styles.forgotText}>Forgot Password</Text>
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <Button
              onPress={handleLogin}
              loading={!!isLoading}
              disabled={!!isLoading || !email || !password}
              style={styles.loginButton}
              textStyle={styles.loginButtonText}
            >
              Login
            </Button>

            {/* Create Account */}
            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>Don't have Account? </Text>
              <TouchableOpacity onPress={handleCreateAccount} activeOpacity={0.7}>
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
    backgroundColor: '#2F5A44', // Hopper POS red background
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 40,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
    gap: 0
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: 20,
  },
  titleTop: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  title: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.2,
    lineHeight: 36,
  },
  formContainer: {
    width: '100%',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 15,
    borderWidth: 0,
    color: '#000000',
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
    paddingHorizontal: 5,
  },
  rememberContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  forgotText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
    flexShrink: 0,
  },
  loginButton: {
    backgroundColor: '#2C2C2C', // Dark button background
    borderRadius: 25,
    paddingVertical: 16,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signupText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  signupLink: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});

