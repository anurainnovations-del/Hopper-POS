import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ShoppingCart, Bike, ChevronRight } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AuthStackParamList } from '@/navigation/types';

type OnboardingScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'Onboarding'
>;

export const OnboardingScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<OnboardingScreenNavigationProp>();

  const handleOrder = () => {
    navigation.navigate('Register');
  };

  const handleLogin = () => {
    navigation.replace('Login');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" translucent={false} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        <View
          style={[
            styles.content,
            {
              paddingTop: Math.max(insets.top + 16, 24),
              paddingBottom: Math.max(insets.bottom + 20, 48),
            },
          ]}
        >
          {/* Step indicator */}
          <View style={styles.stepContainer}>
            <Text style={styles.stepText}>Step 1 of 2</Text>
            <ChevronRight width={14} height={14} color="#999999" strokeWidth={2.5} />
          </View>

          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandText}>HOPPER</Text>
            <Text style={styles.brandText}>POS</Text>
          </View>

          {/* Action Icons */}
          <View style={styles.iconsContainer}>
            <View style={[styles.iconCircle, styles.iconCircleActive, { transform: [{ rotate: '-15deg' }] }]}>
              <ShoppingCart width={40} height={40} color="#FFFFFF" strokeWidth={2} />
            </View>
            <View style={[styles.iconCircle, { transform: [{ rotate: '15deg' }] }]}>
              <Bike width={32} height={32} color="#666666" strokeWidth={2} />
            </View>
          </View>

          {/* Action Buttons */}
          <View>
            <View style={styles.buttonsContainer}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleOrder}
                activeOpacity={0.8}
              >
                <Text style={styles.actionButtonText}>I WANT TO ORDER</Text>
                <ChevronRight width={24} height={24} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                activeOpacity={0.8}
                disabled={true}
              >
                <Text style={styles.actionButtonText}>I WANT TO DELIVER</Text>
                <ChevronRight width={24} height={24} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            {/* Login Link */}
            <TouchableOpacity onPress={handleLogin} style={styles.loginContainer}>
              <Text style={styles.loginText}>
                Have an account? <Text style={styles.loginLink}>Log in</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#2F5A44',
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  stepText: {
    fontSize: 12,
    color: '#999999',
  },
  stepContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 8,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 20,
  },
  brandText: {
    fontSize: 40,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    letterSpacing: 1,
    lineHeight: 44,
  },
  iconsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 30,
    marginBottom: 32,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#1D392B',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  iconCircleActive: {
    backgroundColor: '#2C2C2C',
  },
  buttonsContainer: {
    gap: 14,
  },
  actionButton: {
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 30,
    paddingVertical: 18,
    paddingHorizontal: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  arrow: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  loginContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  loginText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  loginLink: {
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
