# Integration Guide: @hopper/types

Complete guide to integrating the `@hopper/types` package for TypeScript types and Zod validation schemas across all applications.

## Overview

`@hopper/types` provides:
- **TypeScript types** for all database entities
- **Zod schemas** for runtime validation
- **Inferred types** from schemas for forms
- **Enums** for consistent values across the app

## Step 1: Installation

Install in any app (Next.js or React Native):

```bash
# For Next.js (store-pos)
cd apps/store-pos
npm install @hopper/types

# For React Native (customer-app, rider-app)
cd apps/customer-app
npm install @hopper/types
```

Or add to `package.json`:

```json
{
  "dependencies": {
    "@hopper/types": "workspace:*"
  }
}
```

## Step 2: Using TypeScript Types

Import types for type-safe code:

```typescript
import { 
  Order, 
  Product, 
  Store,
  Profile,
  OrderStatus,
  UserRole 
} from '@hopper/types';

// Use in function signatures
function displayOrder(order: Order) {
  console.log(`Order #${order.order_number}`);
  console.log(`Status: ${order.status}`);
  console.log(`Total: ₱${order.total_amount}`);
}

// Use in state
const [orders, setOrders] = useState<Order[]>([]);
const [currentUser, setCurrentUser] = useState<Profile | null>(null);

// Use enums for consistent values
const [status, setStatus] = useState<OrderStatus>(OrderStatus.PENDING);
```

## Step 3: Runtime Validation with Zod

Validate data before using it:

```typescript
import { orderSchema, productSchema } from '@hopper/types';

// Validate API response
async function fetchOrder(orderId: string) {
  const response = await fetch(`/api/orders/${orderId}`);
  const data = await response.json();
  
  // Validate with Zod
  const validatedOrder = orderSchema.parse(data);
  return validatedOrder; // Type: Order
}

// Safe parsing (doesn't throw)
function validateProduct(data: unknown) {
  const result = productSchema.safeParse(data);
  
  if (result.success) {
    console.log('Valid product:', result.data);
    return result.data;
  } else {
    console.error('Validation errors:', result.error.errors);
    return null;
  }
}
```

## Step 4: Form Validation (React Hook Form)

### Next.js Example

```typescript
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { 
  createProductSchema, 
  type CreateProductInput 
} from '@hopper/types';

export function ProductForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
  });

  const onSubmit = async (data: CreateProductInput) => {
    // data is fully validated and typed
    const response = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    
    if (response.ok) {
      console.log('Product created!');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input
        {...register('name')}
        placeholder="Product name"
      />
      {errors.name && <p>{errors.name.message}</p>}

      <input
        {...register('price', { valueAsNumber: true })}
        type="number"
        step="0.01"
        placeholder="Price"
      />
      {errors.price && <p>{errors.price.message}</p>}

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating...' : 'Create Product'}
      </button>
    </form>
  );
}
```

### React Native Example

```typescript
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { 
  createOrderSchema, 
  type CreateOrderInput 
} from '@hopper/types';

export function OrderForm() {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrderInput>({
    resolver: zodResolver(createOrderSchema),
  });

  const onSubmit = async (data: CreateOrderInput) => {
    // data is fully validated and typed
    console.log('Creating order:', data);
  };

  return (
    <View>
      <Controller
        control={control}
        name="delivery_address.street"
        render={({ field }) => (
          <TextInput
            placeholder="Street"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />
      {errors.delivery_address?.street && (
        <Text style={{ color: 'red' }}>
          {errors.delivery_address.street.message}
        </Text>
      )}

      <Button onPress={handleSubmit(onSubmit)} disabled={isSubmitting}>
        Place Order
      </Button>
    </View>
  );
}
```

## Step 5: Available Types

### Core Entities

```typescript
import {
  Profile,        // User profile
  Store,          // Store information
  Product,        // Product details
  Order,          // Order information
  OrderItem,      // Items in an order
  Rider,          // Rider/delivery person
  Discount,       // Discount codes
  InventoryItem,  // Inventory management
  ProductRecipe,  // Product ingredients
  AuditLog,       // Audit trail
} from '@hopper/types';
```

### Extended Types (with relations)

```typescript
import {
  OrderWithDetails,    // Order + customer + store + rider + items
  ProductWithRecipe,   // Product + recipe + inventory items
  StoreWithOwner,      // Store + owner profile + products
} from '@hopper/types';

// Usage
const order: OrderWithDetails = {
  id: '123',
  order_number: 'ORD-001',
  // ... order fields
  customer: { /* Profile */ },
  store: { /* Store */ },
  rider: { /* Rider */ },
  items: [
    {
      /* OrderItem */
      product: { /* Product */ },
    },
  ],
};
```

### Enums

```typescript
import {
  UserRole,        // CUSTOMER | STORE_OWNER | RIDER | ADMIN
  OrderStatus,     // PENDING | CONFIRMED | PREPARING | etc.
  DiscountType,    // PERCENTAGE | FIXED_AMOUNT
  RiderStatus,     // OFFLINE | ONLINE | ON_DELIVERY
  VehicleType,     // MOTORCYCLE | BICYCLE | CAR
  PaymentMethod,   // COD | GCASH | PAYMAYA | BANK_TRANSFER
} from '@hopper/types';

// Usage
const user: Profile = {
  id: '123',
  role: UserRole.CUSTOMER,
  // ...
};

const order: Order = {
  id: '456',
  status: OrderStatus.PENDING,
  payment_method: PaymentMethod.COD,
  // ...
};
```

## Step 6: Validation Schemas

### Create Schemas (for new records)

```typescript
import {
  createProductSchema,
  createOrderSchema,
  createStoreSchema,
  createProfileSchema,
  createRiderSchema,
  createDiscountSchema,
  createInventoryItemSchema,
  type CreateProductInput,
  type CreateOrderInput,
} from '@hopper/types';

// Validate product creation
const productData = {
  name: 'Chicken Adobo',
  category: 'Main Dish',
  price: 120,
  description: 'Filipino braised chicken',
  is_available: true,
};

const validated = createProductSchema.parse(productData);
// validated is type: CreateProductInput

// With error handling
const result = createProductSchema.safeParse(productData);
if (!result.success) {
  console.error(result.error.errors);
  // [{ path: ['name'], message: '...' }]
}
```

### Update Schemas (for editing)

```typescript
import {
  updateProductSchema,
  updateProfileSchema,
  updateStoreSchema,
  updateOrderStatusSchema,
  type UpdateProductInput,
} from '@hopper/types';

// Partial validation - only validate provided fields
const updates = {
  price: 150,
  is_available: false,
};

const validated = updateProductSchema.parse(updates);
// Only price and is_available are validated
```

### Custom Validation

```typescript
import { deliveryAddressSchema, applyDiscountSchema } from '@hopper/types';

// Validate delivery address
const address = {
  street: '123 Main St',
  barangay: 'Sample',
  city: 'Manila',
  province: 'Metro Manila',
  postal_code: '1000',
  coordinates: { lat: 14.5995, lng: 120.9842 },
};

const validAddress = deliveryAddressSchema.parse(address);

// Apply discount validation
const discountData = {
  code: 'SAVE10',
  order_total: 500,
};

const validDiscount = applyDiscountSchema.parse(discountData);
```

## Step 7: API Integration

### Next.js API Routes

```typescript
// app/api/products/route.ts
import { NextResponse } from 'next/server';
import { createProductSchema, type Product } from '@hopper/types';

export async function POST(request: Request) {
  const body = await request.json();
  
  // Validate request body
  const result = createProductSchema.safeParse(body);
  
  if (!result.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: result.error.errors },
      { status: 400 }
    );
  }
  
  // Use validated data
  const product = await createProduct(result.data);
  
  return NextResponse.json(product);
}
```

### React Native API Calls

```typescript
import { createOrderSchema, type Order } from '@hopper/types';

async function createOrder(orderData: unknown): Promise<Order | null> {
  // Validate before sending
  const result = createOrderSchema.safeParse(orderData);
  
  if (!result.success) {
    console.error('Invalid order data:', result.error.errors);
    return null;
  }
  
  const response = await fetch('https://api.example.com/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result.data),
  });
  
  const order = await response.json();
  return order;
}
```

## Step 8: Supabase Integration

```typescript
import { createClient } from '@supabase/supabase-js';
import { Product, Order, orderSchema } from '@hopper/types';

const supabase = createClient(url, key);

// Type-safe queries
async function getOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*');
  
  if (error) throw error;
  
  // Validate response data
  return data.map(item => orderSchema.parse(item));
}

// Insert with validation
async function createProduct(input: CreateProductInput): Promise<Product> {
  // Data is already validated by schema
  const { data, error } = await supabase
    .from('products')
    .insert(input)
    .select()
    .single();
  
  if (error) throw error;
  
  return productSchema.parse(data);
}
```

## Step 9: Form Helpers

Create reusable form hooks:

```typescript
// hooks/useValidatedForm.ts
import { useForm, type UseFormProps } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodSchema } from 'zod';

export function useValidatedForm<T extends ZodSchema>(
  schema: T,
  options?: Omit<UseFormProps<z.infer<T>>, 'resolver'>
) {
  return useForm<z.infer<T>>({
    resolver: zodResolver(schema),
    ...options,
  });
}

// Usage
import { createProductSchema } from '@hopper/types';

const form = useValidatedForm(createProductSchema, {
  defaultValues: {
    is_available: true,
  },
});
```

## Step 10: Validation Error Handling

```typescript
import { ZodError } from 'zod';
import { createOrderSchema } from '@hopper/types';

function handleOrderSubmit(data: unknown) {
  try {
    const validOrder = createOrderSchema.parse(data);
    console.log('Valid order:', validOrder);
  } catch (error) {
    if (error instanceof ZodError) {
      // Format errors for display
      const formattedErrors = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message,
      }));
      
      console.error('Validation errors:', formattedErrors);
      // [
      //   { field: 'delivery_address.street', message: 'Street is required' },
      //   { field: 'items', message: 'Order must have at least one item' }
      // ]
    }
  }
}
```

## Step 11: Custom Validation Messages

Schemas include built-in validation messages:

```typescript
import { createProfileSchema } from '@hopper/types';

// Schema includes custom messages:
// - "Full name must be at least 2 characters"
// - "Invalid Philippine phone number"
// - etc.

const result = createProfileSchema.safeParse({
  full_name: 'A',  // Too short
  phone: '123',     // Invalid format
});

if (!result.success) {
  console.log(result.error.errors);
  // [
  //   { path: ['full_name'], message: 'Full name must be at least 2 characters' },
  //   { path: ['phone'], message: 'Invalid Philippine phone number' }
  // ]
}
```

## Step 12: Type Guards

Create type guards for runtime checking:

```typescript
import { OrderStatus, UserRole } from '@hopper/types';

// Type guard for order status
function isPendingOrder(order: Order): boolean {
  return order.status === OrderStatus.PENDING;
}

// Type guard for user role
function isStoreOwner(profile: Profile): boolean {
  return profile.role === UserRole.STORE_OWNER;
}

// Usage
if (isPendingOrder(order)) {
  // Handle pending order
}

if (isStoreOwner(currentUser)) {
  // Show store owner features
}
```

## Step 13: Extending Types

Create custom types extending base types:

```typescript
import { Product, Order } from '@hopper/types';

// Add computed properties
interface ProductWithStock extends Product {
  in_stock: boolean;
  stock_level: 'low' | 'medium' | 'high';
}

// Add UI state
interface OrderWithUI extends Order {
  isExpanded: boolean;
  isSelected: boolean;
}

// Custom aggregation
interface OrderSummary {
  total_orders: number;
  total_revenue: number;
  orders_by_status: Record<OrderStatus, number>;
}
```

## Step 14: Building the Package

Before using in apps, build the package:

```bash
cd packages/types
npm install
npm run build
```

For development with hot reload:

```bash
cd packages/types
npm run dev
```

## Common Patterns

### 1. Validated API Wrapper

```typescript
import { createOrderSchema, type Order } from '@hopper/types';

class OrderAPI {
  static async create(data: unknown): Promise<Order> {
    // Validate before sending
    const validated = createOrderSchema.parse(data);
    
    const response = await fetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify(validated),
    });
    
    return response.json();
  }
}
```

### 2. Form State with Types

```typescript
import { useState } from 'react';
import { type CreateProductInput } from '@hopper/types';

export function useProductForm() {
  const [formData, setFormData] = useState<Partial<CreateProductInput>>({
    is_available: true,
  });
  
  const updateField = <K extends keyof CreateProductInput>(
    field: K,
    value: CreateProductInput[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
  
  return { formData, updateField };
}
```

### 3. Enum to Options

```typescript
import { OrderStatus } from '@hopper/types';

// Convert enum to select options
const orderStatusOptions = Object.entries(OrderStatus).map(([key, value]) => ({
  label: key.replace('_', ' '),
  value: value,
}));

// [
//   { label: 'PENDING', value: 'PENDING' },
//   { label: 'CONFIRMED', value: 'CONFIRMED' },
//   ...
// ]
```

## Troubleshooting

### Issue: Type errors after updating schema

**Solution:** Rebuild the types package:
```bash
cd packages/types && npm run build
```

### Issue: Validation failing unexpectedly

**Solution:** Check the actual error messages:
```typescript
const result = schema.safeParse(data);
if (!result.success) {
  console.log(JSON.stringify(result.error.errors, null, 2));
}
```

### Issue: Module not found

**Solution:** Ensure package is installed and built:
```bash
npm install @hopper/types
cd ../../packages/types && npm run build
```

## Best Practices

1. **Always validate external data** - API responses, user input, etc.
2. **Use inferred types from schemas** - `type CreateProductInput = z.infer<typeof createProductSchema>`
3. **Handle validation errors gracefully** - Use `safeParse` for user-facing validation
4. **Keep types in sync** - Schemas should match database schema
5. **Use enums for consistency** - Import and use enums instead of string literals

## Next Steps

- ✅ Import types in your components
- ✅ Use schemas for form validation
- ✅ Validate API responses
- ✅ Use enums for consistent values
- ✅ Build type-safe applications!

For schema reference, see [packages/types/README.md](../packages/types/README.md)
