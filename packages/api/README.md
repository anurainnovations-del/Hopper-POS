# @hopper/api

Type-safe Supabase API wrapper for Pedro's Roving Market. Works seamlessly with both **Next.js** and **React Native**.

## Features

- ✅ **Type-safe** - Full TypeScript support with `@hopper/types`
- ✅ **Validated** - Automatic Zod validation on all mutations
- ✅ **Consistent** - Same API across web and mobile
- ✅ **Error handling** - Standardized error responses
- ✅ **Direct Supabase** - No middleware, best performance
- ✅ **Platform agnostic** - Works anywhere Supabase does

## Installation

```bash
npm install @hopper/api @hopper/types @supabase/supabase-js
```

## Quick Start

### Initialize Supabase Client

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
```

### Create API Instances

```typescript
import {
  createProductsAPI,
  createOrdersAPI,
  createStoresAPI,
  createProfilesAPI,
  createRidersAPI
} from '@hopper/api';

// Create API instances
const productsAPI = createProductsAPI(supabase);
const ordersAPI = createOrdersAPI(supabase);
const storesAPI = createStoresAPI(supabase);
const profilesAPI = createProfilesAPI(supabase);
const ridersAPI = createRidersAPI(supabase);
```

## Usage Examples

### Products

```typescript
// Get all products for a store
const result = await productsAPI.getAll({ 
  storeId: 'store-123',
  isAvailable: true 
});

if (result.success) {
  console.log('Products:', result.data);
} else {
  console.error('Error:', result.error);
}

// Create a product (auto-validated with Zod)
const newProduct = await productsAPI.create({
  name: 'Chicken Adobo',
  category: 'Main Dish',
  price: 120,
  description: 'Filipino braised chicken',
  is_available: true,
});

// Search products
const searchResults = await productsAPI.search('adobo');

// Toggle availability
await productsAPI.toggleAvailability('product-id');
```

### Orders

```typescript
// Get all orders for current user
const myOrders = await ordersAPI.getAll({ 
  customerId: currentUser.id 
});

// Get order with full details (includes items, customer, store, rider)
const orderDetails = await ordersAPI.getById('order-id');

if (orderDetails.success) {
  console.log('Order:', orderDetails.data);
  console.log('Customer:', orderDetails.data.customer);
  console.log('Items:', orderDetails.data.items);
}

// Create an order
const newOrder = await ordersAPI.create({
  customer_id: 'user-id',
  store_id: 'store-id',
  delivery_address: {
    street: '123 Main St',
    barangay: 'Sample',
    city: 'Manila',
    province: 'Metro Manila',
    postal_code: '1000',
    coordinates: { lat: 14.5995, lng: 120.9842 }
  },
  items: [
    { product_id: 'prod-1', quantity: 2, price: 120 }
  ],
  total_amount: 240,
  payment_method: 'COD'
});

// Update order status
await ordersAPI.updateStatus('order-id', { 
  status: 'CONFIRMED' 
});

// Assign rider
await ordersAPI.assignRider('order-id', 'rider-id');

// Get store statistics
const stats = await ordersAPI.getStoreStats('store-id');
if (stats.success) {
  console.log('Total orders:', stats.data.total);
  console.log('Revenue:', stats.data.revenue);
}
```

### Stores

```typescript
// Get all active stores
const stores = await storesAPI.getAll({ isActive: true });

// Get current user's store
const myStore = await storesAPI.getMine();

// Get store with owner and products
const storeDetails = await storesAPI.getById('store-id');

// Create a store
const newStore = await storesAPI.create({
  name: "Pedro's Kitchen",
  category: 'Filipino Food',
  description: 'Authentic Filipino dishes',
  address: {
    street: '456 Food St',
    barangay: 'Sample',
    city: 'Manila',
    province: 'Metro Manila',
    postal_code: '1000'
  },
  contact_number: '+639171234567'
});

// Search stores
const searchResults = await storesAPI.search('filipino');
```

### Profiles

```typescript
// Get current user's profile
const profile = await profilesAPI.getMe();

// Update current user's profile
const updated = await profilesAPI.updateMe({
  full_name: 'Juan Dela Cruz',
  phone: '+639171234567'
});

// Get another user's profile
const otherProfile = await profilesAPI.getById('user-id');
```

### Riders

```typescript
// Get available riders
const availableRiders = await ridersAPI.getAvailable();

// Get current rider's profile
const myRiderProfile = await ridersAPI.getMe();

// Register as a rider
const rider = await ridersAPI.register({
  vehicle_type: 'MOTORCYCLE',
  license_number: 'ABC123',
  plate_number: 'XYZ789'
});

// Update rider status
await ridersAPI.updateStatus('ONLINE');
await ridersAPI.updateStatus('ON_DELIVERY');
await ridersAPI.updateStatus('OFFLINE');

// Update location
await ridersAPI.updateLocation(14.5995, 120.9842);
```

## Error Handling

All API methods return an `ApiResult<T>` type:

```typescript
type ApiResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string };
```

Always check `success` before accessing data:

```typescript
const result = await productsAPI.getById('product-id');

if (result.success) {
  // TypeScript knows result.data is available
  console.log(result.data.name);
} else {
  // TypeScript knows result.error is available
  console.error(result.error);
}
```

## Pagination

Use pagination options for large datasets:

```typescript
const page1 = await ordersAPI.getAll({
  storeId: 'store-123',
  pagination: { page: 1, pageSize: 20 }
});

const page2 = await ordersAPI.getAll({
  storeId: 'store-123',
  pagination: { page: 2, pageSize: 20 }
});
```

## Automatic Validation

All create/update methods automatically validate input with Zod schemas from `@hopper/types`:

```typescript
// This will throw a validation error
const result = await productsAPI.create({
  name: 'A', // Too short!
  price: -100, // Negative price!
});

// Result will be: { success: false, error: 'Validation error message' }
```

## React Hook Example

Create a reusable hook:

```typescript
// hooks/useProducts.ts
import { useState, useEffect } from 'react';
import { createProductsAPI } from '@hopper/api';
import { supabase } from '@/lib/supabase';
import type { Product } from '@hopper/types';

export function useProducts(storeId: string) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProducts() {
      const api = createProductsAPI(supabase);
      const result = await api.getAll({ storeId });

      if (result.success) {
        setProducts(result.data);
      } else {
        setError(result.error);
      }
      setLoading(false);
    }

    fetchProducts();
  }, [storeId]);

  return { products, loading, error };
}
```

## React Native Example

Works identically:

```typescript
import { createClient } from '@supabase/supabase-js';
import { createProductsAPI } from '@hopper/api';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const productsAPI = createProductsAPI(supabase);

// Same API calls as web!
const products = await productsAPI.getAll({ storeId: 'store-123' });
```

## Available APIs

| API | Methods |
|-----|---------|
| **Products** | `getAll`, `getById`, `create`, `update`, `delete`, `search`, `toggleAvailability` |
| **Orders** | `getAll`, `getById`, `create`, `updateStatus`, `cancel`, `assignRider`, `getStoreStats` |
| **Stores** | `getAll`, `getById`, `getMine`, `create`, `update`, `toggleActive`, `search` |
| **Profiles** | `getMe`, `getById`, `create`, `updateMe`, `update` |
| **Riders** | `getAvailable`, `getMe`, `getById`, `register`, `updateStatus`, `updateLocation` |

## Best Practices

1. **Create API instances once** - Reuse them across your app
2. **Always check `success`** - Handle both success and error cases
3. **Use TypeScript** - Let the types guide you
4. **Leverage Zod validation** - Catch errors before they reach the database
5. **Use RLS policies** - Secure your data at the database level

## Integration Guides

- [Next.js Integration](../../docs/INTEGRATION_API_WEB.md)
- [React Native Integration](../../docs/INTEGRATION_API_NATIVE.md)

## License

MIT
