# Integration Guide: @hopper/api (Next.js)

Complete guide to integrating the `@hopper/api` package in your Next.js application (store-pos).

## Step 1: Installation

```bash
cd apps/store-pos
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

## Step 2: Environment Variables

Create `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## Step 3: Create Supabase Client

```typescript
// lib/supabase/client.ts
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
```

For Server Components, create a server client:

```typescript
// lib/supabase/server.ts
'use server';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

export async function createServerClient() {
  const cookieStore = await cookies();
  
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storage: {
          getItem: async (key: string) => {
            return cookieStore.get(key)?.value;
          },
          setItem: async (key: string, value: string) => {
            cookieStore.set(key, value);
          },
          removeItem: async (key: string) => {
            cookieStore.delete(key);
          },
        },
      },
    }
  );
}
```

## Step 4: Create API Hooks

```typescript
// hooks/useAPI.ts
'use client';

import { useMemo } from 'react';
import { supabase } from '@/lib/supabase/client';
import {
  createProductsAPI,
  createOrdersAPI,
  createStoresAPI,
  createProfilesAPI,
  createRidersAPI,
} from '@hopper/api';

export function useAPI() {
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
```

## Step 5: Use in Client Components

```typescript
// app/products/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAPI } from '@/hooks/useAPI';
import type { Product } from '@hopper/types';

export default function ProductsPage() {
  const api = useAPI();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProducts() {
      const result = await api.products.getAll({ isAvailable: true });
      
      if (result.success) {
        setProducts(result.data);
      } else {
        console.error(result.error);
      }
      setLoading(false);
    }

    fetchProducts();
  }, [api]);

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      {products.map(product => (
        <div key={product.id}>{product.name}</div>
      ))}
    </div>
  );
}
```

## Step 6: Use in Server Components

```typescript
// app/products/page.tsx
import { createServerClient } from '@/lib/supabase/server';
import { createProductsAPI } from '@hopper/api';

export default async function ProductsPage() {
  const supabase = await createServerClient();
  const productsAPI = createProductsAPI(supabase);
  
  const result = await productsAPI.getAll({ isAvailable: true });
  
  if (!result.success) {
    return <div>Error: {result.error}</div>;
  }

  return (
    <div>
      {result.data.map(product => (
        <div key={product.id}>{product.name}</div>
      ))}
    </div>
  );
}
```

## Step 7: Create Custom Hooks

```typescript
// hooks/useProducts.ts
'use client';

import { useState, useEffect } from 'react';
import { useAPI } from './useAPI';
import type { Product } from '@hopper/types';

export function useProducts(storeId?: string) {
  const { products: api } = useAPI();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetch() {
      const result = await api.getAll({ storeId, isAvailable: true });
      
      if (result.success) {
        setProducts(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
      setLoading(false);
    }

    fetch();
  }, [api, storeId]);

  const createProduct = async (data: CreateProductInput) => {
    const result = await api.create(data);
    
    if (result.success) {
      setProducts(prev => [result.data, ...prev]);
      return result.data;
    } else {
      setError(result.error);
      throw new Error(result.error);
    }
  };

  const deleteProduct = async (id: string) => {
    const result = await api.delete(id);
    
    if (result.success) {
      setProducts(prev => prev.filter(p => p.id !== id));
    } else {
      setError(result.error);
      throw new Error(result.error);
    }
  };

  return { 
    products, 
    loading, 
    error,
    createProduct,
    deleteProduct,
    refetch: () => fetch()
  };
}
```

## Step 8: Form Integration with React Hook Form

```typescript
// components/ProductForm.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, type CreateProductInput } from '@hopper/types';
import { useAPI } from '@/hooks/useAPI';
import { Button, Input } from '@hopper/ui-web';

export function ProductForm() {
  const { products } = useAPI();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
  });

  const onSubmit = async (data: CreateProductInput) => {
    const result = await products.create(data);
    
    if (result.success) {
      alert('Product created!');
      reset();
    } else {
      alert(`Error: ${result.error}`);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input
        label="Product Name"
        {...register('name')}
        error={errors.name?.message}
      />

      <Input
        label="Category"
        {...register('category')}
        error={errors.category?.message}
      />

      <Input
        label="Price"
        type="number"
        step="0.01"
        {...register('price', { valueAsNumber: true })}
        error={errors.price?.message}
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating...' : 'Create Product'}
      </Button>
    </form>
  );
}
```

## Step 9: Real-time Subscriptions

```typescript
// hooks/useRealtimeProducts.ts
'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { createProductsAPI } from '@hopper/api';
import type { Product } from '@hopper/types';

export function useRealtimeProducts(storeId: string) {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    // Initial fetch
    const api = createProductsAPI(supabase);
    api.getAll({ storeId }).then(result => {
      if (result.success) setProducts(result.data);
    });

    // Subscribe to changes
    const channel = supabase
      .channel('products-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'products',
          filter: `store_id=eq.${storeId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setProducts(prev => [payload.new as Product, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setProducts(prev =>
              prev.map(p => (p.id === payload.new.id ? payload.new as Product : p))
            );
          } else if (payload.eventType === 'DELETE') {
            setProducts(prev => prev.filter(p => p.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId]);

  return products;
}
```

## Step 10: Server Actions (Alternative)

```typescript
// app/actions/products.ts
'use server';

import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase/server';
import { createProductsAPI } from '@hopper/api';
import type { CreateProductInput } from '@hopper/types';

export async function createProduct(data: CreateProductInput) {
  const supabase = await createServerClient();
  const api = createProductsAPI(supabase);
  
  const result = await api.create(data);
  
  if (result.success) {
    revalidatePath('/products');
    return { success: true, data: result.data };
  }
  
  return { success: false, error: result.error };
}

export async function deleteProduct(id: string) {
  const supabase = await createServerClient();
  const api = createProductsAPI(supabase);
  
  const result = await api.delete(id);
  
  if (result.success) {
    revalidatePath('/products');
  }
  
  return result;
}
```

Use in Client Components:

```typescript
'use client';

import { createProduct } from '@/app/actions/products';

function handleSubmit(data: CreateProductInput) {
  await createProduct(data);
}
```

## Best Practices

1. **Use hooks for client components** - Encapsulate API logic in custom hooks
2. **Use server components for initial data** - Better performance, no loading states
3. **Use Server Actions for mutations** - Automatic revalidation with `revalidatePath`
4. **Always handle errors** - Check `result.success` before accessing data
5. **Create singleton API instances** - Use `useMemo` to avoid recreating on every render
6. **Use real-time subscriptions** - For live updates (orders, inventory)

## Troubleshooting

### Issue: "Module not found: @hopper/api"

**Solution:** Build the package first:
```bash
cd packages/api && npm install && npm run build
```

### Issue: Supabase client returns unauthorized

**Solution:** Check environment variables and Supabase RLS policies

### Issue: Type errors with ApiResult

**Solution:** Always check `success` property before accessing `data` or `error`

## Next Steps

- ✅ Set up authentication
- ✅ Create protected routes
- ✅ Add loading states
- ✅ Implement error boundaries
- ✅ Add optimistic updates

For React Native integration, see [INTEGRATION_API_NATIVE.md](./INTEGRATION_API_NATIVE.md)
