# Navigation Architecture

**Pedro's Roving Market - Multi-platform Navigation Strategy**

## Executive Summary

This document outlines the recommended navigation architecture for Pedro's Roving Market monorepo, which consists of:
- **Customer App** (React Native/Expo)
- **Rider App** (React Native/Expo)
- **Store POS** (Next.js Web App)

## Current State Analysis

### Issues Identified
1. **No navigation library installed** - Apps currently use hardcoded screen switching in App.tsx
2. **No routing structure** - Screens are manually switched by changing return statements
3. **Missing navigation context** - No way to programmatically navigate between screens
4. **No deep linking support** - Cannot handle URLs or push notifications properly
5. **No navigation guards** - Authentication checks not integrated with navigation

### Current Structure
```typescript
// apps/customer-app/App.tsx
export default function App() {
  // Manual screen switching - NOT SCALABLE
  return <AccountScreen />;
}
```

## Recommended Architecture

### 1. React Native Apps (Customer & Rider)

#### Primary Library: React Navigation v7
**Why React Navigation?**
- ✅ Industry standard for React Native (50k+ GitHub stars)
- ✅ Expo-compatible and well-documented
- ✅ Type-safe with TypeScript
- ✅ Supports deep linking, authentication flows, and state persistence
- ✅ Works seamlessly with React Native screens
- ✅ Built-in animations and gestures

#### Installation
```bash
cd apps/customer-app
npm install @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
npm install react-native-screens react-native-safe-area-context
```

#### Navigation Structure

##### Customer App Navigation Flow
```
Root Navigator (Stack)
├── Auth Stack (Unauthenticated users)
│   ├── Onboarding
│   ├── Login
│   └── Register
│
└── Main Stack (Authenticated users)
    ├── Home Tab Navigator
    │   ├── Home (Tab)
    │   ├── Menu (Tab)
    │   ├── Orders (Tab)
    │   └── Account (Tab)
    │
    └── Modal Screens
        ├── ProductDetail
        ├── Cart
        ├── Checkout
        └── OrderTracking
```

##### Rider App Navigation Flow
```
Root Navigator (Stack)
├── Auth Stack (Unauthenticated)
│   ├── Onboarding
│   ├── Login
│   └── Register
│
└── Main Stack (Authenticated)
    ├── Dashboard
    ├── ActiveDelivery
    ├── DeliveryHistory
    ├── Earnings
    └── Profile
```

#### Implementation Structure

```typescript
// apps/customer-app/src/navigation/types.ts
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Main: NavigatorScreenParams<MainStackParamList>;
};

export type AuthStackParamList = {
  Onboarding: undefined;
  Login: undefined;
  Register: undefined;
};

export type MainStackParamList = {
  HomeTabs: NavigatorScreenParams<HomeTabParamList>;
  ProductDetail: { productId: string };
  Cart: undefined;
  Checkout: undefined;
  OrderTracking: { orderId: string };
};

export type HomeTabParamList = {
  Home: undefined;
  Menu: { category?: string };
  Orders: undefined;
  Account: undefined;
};
```

```typescript
// apps/customer-app/src/navigation/RootNavigator.tsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '@/contexts/AuthContext';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : (
          <Stack.Screen name="Main" component={MainNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
```

```typescript
// apps/customer-app/src/navigation/AuthNavigator.tsx
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OnboardingScreen } from '@/screens/OnboardingScreen';
import { LoginScreen } from '@/screens/LoginScreen';
import { RegisterScreen } from '@/screens/RegisterScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}
```

```typescript
// apps/customer-app/src/navigation/MainNavigator.tsx
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeTabNavigator } from './HomeTabNavigator';
import { ProductDetailScreen } from '@/screens/ProductDetailScreen';
import { CartScreen } from '@/screens/CartScreen';
import { CheckoutScreen } from '@/screens/CheckoutScreen';
import { OrderTrackingScreen } from '@/screens/OrderTrackingScreen';

const Stack = createNativeStackNavigator<MainStackParamList>();

export function MainNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="HomeTabs" 
        component={HomeTabNavigator}
        options={{ headerShown: false }}
      />
      <Stack.Group screenOptions={{ presentation: 'modal' }}>
        <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
      </Stack.Group>
      <Stack.Screen 
        name="OrderTracking" 
        component={OrderTrackingScreen}
        options={{ presentation: 'fullScreenModal' }}
      />
    </Stack.Navigator>
  );
}
```

```typescript
// apps/customer-app/src/navigation/HomeTabNavigator.tsx
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { HomeScreen } from '@/screens/HomeScreen';
import { MenuScreen } from '@/screens/MenuScreen';
import { OrdersScreen } from '@/screens/OrdersScreen';
import { AccountScreen } from '@/screens/AccountScreen';
import { TabBar } from '@/components/TabBar';

const Tab = createBottomTabNavigator<HomeTabParamList>();

export function HomeTabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Menu" component={MenuScreen} />
      <Tab.Screen name="Orders" component={OrdersScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}
```

#### Usage in Screens

```typescript
// apps/customer-app/src/screens/LoginScreen.tsx
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation/types';

type LoginScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<LoginScreenNavigationProp>();

  const handleCreateAccount = () => {
    navigation.navigate('Register');
  };

  const handleForgotPassword = () => {
    // Navigate to forgot password
    navigation.navigate('ForgotPassword');
  };

  // ... rest of component
};
```

### 2. Next.js Web App (Store POS)

#### Primary Library: Next.js App Router (Built-in)
**Why Next.js App Router?**
- ✅ Built-in to Next.js 13+ (already installed)
- ✅ File-system based routing (simple and intuitive)
- ✅ Server-side rendering support
- ✅ Built-in layouts and nested routing
- ✅ Type-safe with TypeScript
- ✅ Automatic code splitting

#### Navigation Structure

```
apps/store-pos/app/
├── (auth)/                    # Route group (doesn't affect URL)
│   ├── login/
│   │   └── page.tsx          # /login
│   └── register/
│       └── page.tsx          # /register
│
├── (dashboard)/              # Protected routes
│   ├── layout.tsx           # Shared dashboard layout
│   ├── page.tsx             # /dashboard (or just /)
│   ├── orders/
│   │   ├── page.tsx         # /orders
│   │   └── [id]/
│   │       └── page.tsx     # /orders/[id]
│   ├── products/
│   │   ├── page.tsx         # /products
│   │   ├── new/
│   │   │   └── page.tsx     # /products/new
│   │   └── [id]/
│   │       ├── page.tsx     # /products/[id]
│   │       └── edit/
│   │           └── page.tsx # /products/[id]/edit
│   ├── menu/
│   │   └── page.tsx         # /menu
│   ├── analytics/
│   │   └── page.tsx         # /analytics
│   └── settings/
│       └── page.tsx         # /settings
│
├── layout.tsx               # Root layout
├── page.tsx                # Home page (/)
└── globals.css
```

#### Implementation Structure

```typescript
// apps/store-pos/app/(auth)/layout.tsx
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full">
        {children}
      </div>
    </div>
  );
}
```

```typescript
// apps/store-pos/app/(dashboard)/layout.tsx
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    redirect('/login');
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
```

#### Navigation Between Pages

```typescript
// apps/store-pos/app/(dashboard)/orders/page.tsx
import Link from 'next/link';
import { Button } from '@hopper/ui-web';

export default function OrdersPage() {
  return (
    <div>
      <h1>Orders</h1>
      <Link href="/orders/new">
        <Button>Create Order</Button>
      </Link>
    </div>
  );
}
```

#### Programmatic Navigation

```typescript
'use client';

import { useRouter } from 'next/navigation';

export function CreateOrderButton() {
  const router = useRouter();

  const handleCreateOrder = async () => {
    // Create order logic
    const order = await createOrder();
    
    // Navigate to order detail
    router.push(`/orders/${order.id}`);
  };

  return <button onClick={handleCreateOrder}>Create Order</button>;
}
```

## Deep Linking Configuration

### React Native Apps

```typescript
// apps/customer-app/src/navigation/linking.ts
import { LinkingOptions } from '@react-navigation/native';
import * as Linking from 'expo-linking';

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    Linking.createURL('/'),
    'pedros://',
    'https://pedros.app',
    'https://*.pedros.app',
  ],
  config: {
    screens: {
      Auth: {
        screens: {
          Onboarding: 'onboarding',
          Login: 'login',
          Register: 'register',
        },
      },
      Main: {
        screens: {
          HomeTabs: {
            screens: {
              Home: 'home',
              Menu: 'menu',
              Orders: 'orders',
              Account: 'account',
            },
          },
          ProductDetail: 'product/:productId',
          Cart: 'cart',
          Checkout: 'checkout',
          OrderTracking: 'orders/:orderId/track',
        },
      },
    },
  },
};

// Usage in NavigationContainer
<NavigationContainer linking={linking}>
  {/* ... */}
</NavigationContainer>
```

### Next.js App
Deep linking is automatic via URL routing.

## State Persistence

### React Native

```typescript
// apps/customer-app/src/navigation/RootNavigator.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';

const PERSISTENCE_KEY = 'NAVIGATION_STATE_V1';

export function RootNavigator() {
  const [isReady, setIsReady] = useState(false);
  const [initialState, setInitialState] = useState();

  useEffect(() => {
    const restoreState = async () => {
      try {
        const savedStateString = await AsyncStorage.getItem(PERSISTENCE_KEY);
        const state = savedStateString ? JSON.parse(savedStateString) : undefined;

        if (state !== undefined) {
          setInitialState(state);
        }
      } finally {
        setIsReady(true);
      }
    };

    restoreState();
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <NavigationContainer
      initialState={initialState}
      onStateChange={(state) =>
        AsyncStorage.setItem(PERSISTENCE_KEY, JSON.stringify(state))
      }
    >
      {/* ... */}
    </NavigationContainer>
  );
}
```

## Migration Plan

### Phase 1: Setup (Week 1)
1. Install React Navigation in both mobile apps
2. Create navigation folder structure
3. Define TypeScript types for all routes
4. Create basic navigators (Auth, Main, Tabs)

### Phase 2: Integration (Week 2)
1. Update App.tsx to use RootNavigator
2. Add navigation props to all screens
3. Replace manual navigation with proper navigation calls
4. Test navigation flows

### Phase 3: Enhancement (Week 3)
1. Add deep linking configuration
2. Implement state persistence
3. Add navigation guards and middleware
4. Create Next.js route structure for Store POS

### Phase 4: Polish (Week 4)
1. Add custom transitions and animations
2. Optimize performance
3. Add analytics tracking
4. Document navigation patterns

## File Structure

```
apps/customer-app/src/
├── navigation/
│   ├── types.ts                 # TypeScript types for all routes
│   ├── linking.ts              # Deep linking configuration
│   ├── RootNavigator.tsx       # Root navigator with auth logic
│   ├── AuthNavigator.tsx       # Auth flow navigator
│   ├── MainNavigator.tsx       # Main app navigator
│   └── HomeTabNavigator.tsx    # Bottom tabs navigator
└── screens/
    ├── OnboardingScreen.tsx
    ├── LoginScreen.tsx
    ├── RegisterScreen.tsx
    ├── HomeScreen.tsx
    ├── MenuScreen.tsx
    ├── OrdersScreen.tsx
    └── AccountScreen.tsx

apps/rider-app/src/
├── navigation/
│   ├── types.ts
│   ├── linking.ts
│   ├── RootNavigator.tsx
│   └── RiderNavigator.tsx
└── screens/
    └── ...

apps/store-pos/app/
├── (auth)/
│   ├── login/
│   └── register/
├── (dashboard)/
│   ├── layout.tsx
│   ├── orders/
│   ├── products/
│   ├── menu/
│   ├── analytics/
│   └── settings/
├── layout.tsx
└── page.tsx
```

## Best Practices

### 1. Type Safety
Always use TypeScript types for navigation:
```typescript
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

type ScreenNavigationProp = NativeStackNavigationProp<StackParamList, 'ScreenName'>;

const navigation = useNavigation<ScreenNavigationProp>();
```

### 2. Navigation Helpers
Create custom hooks for common navigation patterns:
```typescript
// apps/customer-app/src/hooks/useNavigateToProduct.ts
export function useNavigateToProduct() {
  const navigation = useNavigation();
  
  return (productId: string) => {
    navigation.navigate('ProductDetail', { productId });
  };
}
```

### 3. Screen Options
Centralize screen configuration:
```typescript
export const defaultScreenOptions: NativeStackNavigationOptions = {
  headerShown: false,
  animation: 'slide_from_right',
  contentStyle: { backgroundColor: '#FFFFFF' },
};
```

### 4. Navigation Guards
Protect routes with authentication:
```typescript
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const navigation = useNavigation();

  useEffect(() => {
    if (!isAuthenticated) {
      navigation.navigate('Auth', { screen: 'Login' });
    }
  }, [isAuthenticated]);

  return isAuthenticated ? children : null;
}
```

## Testing Strategy

### Unit Tests
```typescript
import { NavigationContainer } from '@react-navigation/native';
import { render } from '@testing-library/react-native';

test('navigates to login screen', () => {
  const { getByText } = render(
    <NavigationContainer>
      <AuthNavigator />
    </NavigationContainer>
  );
  
  // Test navigation
});
```

### E2E Tests
```typescript
// Using Detox or Appium
describe('Navigation', () => {
  it('should navigate from onboarding to register', async () => {
    await element(by.text('I WANT TO ORDER')).tap();
    await expect(element(by.text('Create your account'))).toBeVisible();
  });
});
```

## Performance Considerations

1. **Lazy Loading**: Use lazy loading for heavy screens
2. **Memoization**: Memoize screen components
3. **Optimize Renders**: Use React.memo and useCallback
4. **Navigation State**: Keep navigation state minimal
5. **Deep Linking**: Implement efficient deep link handling

## Conclusion

This navigation architecture provides:
- ✅ Type-safe navigation across all platforms
- ✅ Scalable structure for future growth
- ✅ Proper authentication flow integration
- ✅ Deep linking support
- ✅ State persistence
- ✅ Excellent developer experience

The architecture follows industry best practices and is production-ready for Pedro's Roving Market.
