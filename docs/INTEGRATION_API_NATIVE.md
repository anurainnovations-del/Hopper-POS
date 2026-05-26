# Integration Guide: @hopper/api (React Native)

Complete guide to integrating the `@hopper/api` package in your React Native applications (customer-app, rider-app).

## Step 1: Installation

```bash
cd apps/customer-app
npm install @hopper/api @hopper/types @supabase/supabase-js
```

Or add to `package.json`:

```json
{
  "dependencies": {
    "@hopper/api": "workspace:*",
    "@hopper/types": "workspace:*",
    "@supabase/supabase-js": "^2.47.10"
  }
}
```

## Step 2: Environment Configuration

Create `config/env.ts`:

```typescript
export const ENV = {
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://your-project.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'your-anon-key',
};
```

Or use `.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## Step 3: Create Supabase Client

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENV } from '@/config/env';

export const supabase = createClient(
  ENV.SUPABASE_URL,
  ENV.SUPABASE_ANON_KEY,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
```

Install AsyncStorage:

```bash
npm install @react-native-async-storage/async-storage
```

## Step 4: Create API Context

```typescript
// contexts/APIContext.tsx
import React, { createContext, useContext, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  createProductsAPI,
  createOrdersAPI,
  createStoresAPI,
  createProfilesAPI,
  createRidersAPI,
} from '@hopper/api';

const APIContext = createContext<ReturnType<typeof useAPIValue> | null>(null);

function useAPIValue() {
  return useMemo(
    () => ({
      products: createProductsAPI(supabase),
      orders: createOrdersAPI(supabase),
      stores: createStoresAPI(supabase),
      profiles: createProfilesAPI(supabase),
      riders: createRidersAPI(supabase),
    }),
    []
  );
}

export function APIProvider({ children }: { children: React.ReactNode }) {
  const api = useAPIValue();
  return <APIContext.Provider value={api}>{children}</APIContext.Provider>;
}

export function useAPI() {
  const context = useContext(APIContext);
  if (!context) {
    throw new Error('useAPI must be used within APIProvider');
  }
  return context;
}
```

Wrap your app:

```typescript
// App.tsx
import { APIProvider } from './contexts/APIContext';

export default function App() {
  return (
    <APIProvider>
      <YourApp />
    </APIProvider>
  );
}
```

## Step 5: Create Custom Hooks

```typescript
// hooks/useProducts.ts
import { useState, useEffect } from 'react';
import { useAPI } from '@/contexts/APIContext';
import type { Product } from '@hopper/types';

export function useProducts(storeId?: string) {
  const { products: api } = useAPI();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProducts() {
      const result = await api.getAll({ storeId, isAvailable: true });

      if (result.success) {
        setProducts(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
      setLoading(false);
    }

    fetchProducts();
  }, [api, storeId]);

  const refresh = async () => {
    setLoading(true);
    const result = await api.getAll({ storeId, isAvailable: true });
    if (result.success) {
      setProducts(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  return { products, loading, error, refresh };
}
```

## Step 6: Use in Components

```typescript
// screens/ProductsScreen.tsx
import React from 'react';
import { View, Text, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { useProducts } from '@/hooks/useProducts';

export function ProductsScreen({ storeId }: { storeId: string }) {
  const { products, loading, error, refresh } = useProducts(storeId);
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  if (loading && !refreshing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Error: {error}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={products}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View style={{ padding: 16, borderBottomWidth: 1, borderColor: '#eee' }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold' }}>{item.name}</Text>
          <Text>₱{item.price}</Text>
        </View>
      )}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    />
  );
}
```

## Step 7: Form Integration

```typescript
// screens/CreateOrderScreen.tsx
import React from 'react';
import { View, ScrollView, Alert } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createOrderSchema, type CreateOrderInput } from '@hopper/types';
import { useAPI } from '@/contexts/APIContext';
import { Button, Input } from '@hopper/ui-native';

export function CreateOrderScreen({ navigation }) {
  const { orders } = useAPI();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrderInput>({
    resolver: zodResolver(createOrderSchema),
  });

  const onSubmit = async (data: CreateOrderInput) => {
    const result = await orders.create(data);

    if (result.success) {
      Alert.alert('Success', 'Order created!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } else {
      Alert.alert('Error', result.error);
    }
  };

  return (
    <ScrollView style={{ flex: 1, padding: 16 }}>
      <Controller
        control={control}
        name="delivery_address.street"
        render={({ field }) => (
          <Input
            label="Street Address"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.delivery_address?.street?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="delivery_address.barangay"
        render={({ field }) => (
          <Input
            label="Barangay"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.delivery_address?.barangay?.message}
          />
        )}
      />

      {/* Add more fields... */}

      <Button
        onPress={handleSubmit(onSubmit)}
        disabled={isSubmitting}
        loading={isSubmitting}
      >
        Place Order
      </Button>
    </ScrollView>
  );
}
```

## Step 8: Authentication Flow

```typescript
// hooks/useAuth.ts
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  };

  return { user, loading, signIn, signOut };
}
```

## Step 9: Real-time Updates

```typescript
// hooks/useRealtimeOrders.ts
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAPI } from '@/contexts/APIContext';
import type { Order } from '@hopper/types';

export function useRealtimeOrders(customerId: string) {
  const { orders: api } = useAPI();
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    // Initial fetch
    api.getAll({ customerId }).then((result) => {
      if (result.success) setOrders(result.data);
    });

    // Subscribe to changes
    const channel = supabase
      .channel('orders-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `customer_id=eq.${customerId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setOrders((prev) => [payload.new as Order, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setOrders((prev) =>
              prev.map((o) => (o.id === payload.new.id ? (payload.new as Order) : o))
            );
          } else if (payload.eventType === 'DELETE') {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [customerId, api]);

  return orders;
}
```

## Step 10: Complete Example - Order Tracking

```typescript
// screens/OrderTrackingScreen.tsx
import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@hopper/ui-native';
import { OrderStatus } from '@hopper/types';

export function OrderTrackingScreen() {
  const { user } = useAuth();
  const orders = useRealtimeOrders(user?.id || '');

  if (!user) {
    return (
      <View style={styles.center}>
        <Text>Please sign in</Text>
      </View>
    );
  }

  if (orders.length === 0) {
    return (
      <View style={styles.center}>
        <Text>No orders yet</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {orders.map((order) => (
        <View key={order.id} style={styles.orderCard}>
          <View style={styles.header}>
            <Text style={styles.orderNumber}>#{order.order_number}</Text>
            <Badge variant={getStatusVariant(order.status)}>
              {order.status}
            </Badge>
          </View>
          <Text style={styles.total}>₱{order.total_amount}</Text>
          <Text style={styles.date}>
            {new Date(order.created_at).toLocaleDateString()}
          </Text>
        </View>
      ))}
    </View>
  );
}

function getStatusVariant(status: OrderStatus) {
  switch (status) {
    case OrderStatus.PENDING:
      return 'warning';
    case OrderStatus.CONFIRMED:
      return 'info';
    case OrderStatus.OUT_FOR_DELIVERY:
      return 'info';
    case OrderStatus.DELIVERED:
      return 'success';
    case OrderStatus.CANCELLED:
      return 'destructive';
    default:
      return 'default';
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  total: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 4,
  },
  date: {
    fontSize: 14,
    color: '#6b7280',
  },
});
```

## Best Practices

1. **Use APIProvider** - Centralize API instances in context
2. **Create custom hooks** - Encapsulate data fetching logic
3. **Handle loading states** - Show ActivityIndicator while fetching
4. **Use RefreshControl** - Enable pull-to-refresh on lists
5. **Subscribe to real-time** - Keep data fresh automatically
6. **Always handle errors** - Check `result.success` before using data
7. **Use AsyncStorage** - Persist auth sessions
8. **Implement offline support** - Cache data locally

## Troubleshooting

### Issue: "Cannot find module @hopper/api"

**Solution:** Build the package first:
```bash
cd packages/api && npm install && npm run build
```

### Issue: Metro bundler can't resolve workspace packages

**Solution:** Add to `metro.config.js`:
```javascript
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Add workspace packages
config.watchFolders = [
  path.resolve(__dirname, '../../packages/api'),
  path.resolve(__dirname, '../../packages/types'),
];

module.exports = config;
```

### Issue: AsyncStorage not found

**Solution:** Install dependency:
```bash
npm install @react-native-async-storage/async-storage
```

## Performance Tips

1. **Memoize API instances** - Use `useMemo` to prevent recreating
2. **Paginate large lists** - Use `pagination` option in API calls
3. **Debounce search** - Wait for user to finish typing
4. **Cache responses** - Store in state or AsyncStorage
5. **Use FlatList** - For efficient rendering of large lists

## Next Steps

- ✅ Set up push notifications for order updates
- ✅ Implement location tracking for riders
- ✅ Add offline support with AsyncStorage
- ✅ Create loading skeletons
- ✅ Add error boundaries

For Next.js integration, see [INTEGRATION_API_WEB.md](./INTEGRATION_API_WEB.md)
