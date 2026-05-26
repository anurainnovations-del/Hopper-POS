# Integration Guide: @hopper/ui-web

Complete guide to integrating the `@hopper/ui-web` package into your Next.js application (store-pos).

## Step 1: Install Dependencies

First, navigate to your Next.js app and install the package:

```bash
cd apps/store-pos
npm install @hopper/ui-web
```

Or add it to your `package.json`:

```json
{
  "dependencies": {
    "@hopper/ui-web": "workspace:*"
  }
}
```

Then run:
```bash
npm install
```

## Step 2: Configure Tailwind CSS

Update your `tailwind.config.ts` to include the UI package components:

```typescript
// apps/store-pos/tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    // ✅ Add this line to scan ui-web components
    '../../packages/ui-web/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      // Your custom theme
    },
  },
  plugins: [],
};

export default config;
```

## Step 3: Import Components

You can now import components in your Next.js pages/components:

```tsx
// apps/store-pos/app/page.tsx
'use client';

import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '@hopper/ui-web';

export default function Home() {
  return (
    <div className="p-8">
      <Card>
        <CardHeader>
          <CardTitle>Welcome to Store POS</CardTitle>
        </CardHeader>
        <CardContent>
          <Input label="Product Name" placeholder="Enter product name" />
          <Button className="mt-4">Add Product</Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

## Step 4: Using with Forms (React Hook Form + Zod)

For form validation with `@hopper/types`:

```bash
npm install react-hook-form @hookform/resolvers zod
npm install @hopper/types
```

Example form component:

```tsx
// apps/store-pos/components/ProductForm.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, type CreateProductInput } from '@hopper/types';
import { Button, Input, Textarea, Card, CardHeader, CardTitle, CardContent } from '@hopper/ui-web';

export function ProductForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
  });

  const onSubmit = async (data: CreateProductInput) => {
    console.log('Form data:', data);
    // Handle form submission
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add New Product</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Product Name"
            placeholder="e.g., Chicken Adobo"
            error={errors.name?.message}
            {...register('name')}
          />

          <Input
            label="Category"
            placeholder="e.g., Main Dish"
            error={errors.category?.message}
            {...register('category')}
          />

          <Textarea
            label="Description"
            placeholder="Describe the product..."
            error={errors.description?.message}
            {...register('description')}
          />

          <Input
            label="Price"
            type="number"
            step="0.01"
            placeholder="0.00"
            error={errors.price?.message}
            {...register('price', { valueAsNumber: true })}
          />

          <Input
            label="Image URL"
            placeholder="https://..."
            error={errors.image_url?.message}
            {...register('image_url')}
          />

          <Input
            label="Preparation Time (minutes)"
            type="number"
            placeholder="15"
            error={errors.preparation_time?.message}
            {...register('preparation_time', { valueAsNumber: true })}
          />

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Adding Product...' : 'Add Product'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
```

## Step 5: Component Examples

### Button Variants

```tsx
import { Button } from '@hopper/ui-web';

<Button variant="default">Default Button</Button>
<Button variant="destructive">Delete</Button>
<Button variant="outline">Cancel</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="link">Link</Button>

{/* Sizes */}
<Button size="sm">Small</Button>
<Button size="default">Default</Button>
<Button size="lg">Large</Button>
```

### Input with Error Handling

```tsx
import { Input } from '@hopper/ui-web';

<Input
  label="Email"
  type="email"
  placeholder="you@example.com"
  error={errors.email?.message}
/>
```

### Card Layout

```tsx
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@hopper/ui-web';
import { Button } from '@hopper/ui-web';

<Card>
  <CardHeader>
    <CardTitle>Product Details</CardTitle>
    <CardDescription>View and edit product information</CardDescription>
  </CardHeader>
  <CardContent>
    <p>Product content here...</p>
  </CardContent>
  <CardFooter>
    <Button variant="outline">Cancel</Button>
    <Button className="ml-2">Save Changes</Button>
  </CardFooter>
</Card>
```

### Badge Status Indicators

```tsx
import { Badge } from '@hopper/ui-web';

<Badge>New</Badge>
<Badge variant="success">Active</Badge>
<Badge variant="warning">Low Stock</Badge>
<Badge variant="destructive">Out of Stock</Badge>
<Badge variant="outline">Draft</Badge>
```

## Step 6: Custom Styling with cn()

Use the `cn()` utility for conditional classes:

```tsx
import { Button, cn } from '@hopper/ui-web';

<Button 
  className={cn(
    'w-full',
    isLoading && 'opacity-50 cursor-not-allowed',
    isPrimary && 'bg-blue-700'
  )}
>
  Submit
</Button>
```

## Step 7: TypeScript Support

All components are fully typed. Use TypeScript for better DX:

```tsx
import type { ButtonProps, InputProps } from '@hopper/ui-web';

// Create wrapper components
interface CustomButtonProps extends ButtonProps {
  loading?: boolean;
}

function CustomButton({ loading, children, ...props }: CustomButtonProps) {
  return (
    <Button disabled={loading} {...props}>
      {loading ? 'Loading...' : children}
    </Button>
  );
}
```

## Step 8: Building for Production

When building for production, ensure the UI package is built:

```bash
# Build ui-web package
cd ../../packages/ui-web
npm run build

# Build your app
cd ../../apps/store-pos
npm run build
```

## Step 9: Development Workflow

For active development with hot reload:

```bash
# Terminal 1: Watch ui-web for changes
cd packages/ui-web
npm run dev

# Terminal 2: Run Next.js dev server
cd apps/store-pos
npm run dev
```

## Common Patterns

### Form Field Wrapper

```tsx
// components/FormField.tsx
import { Input, type InputProps } from '@hopper/ui-web';
import { UseFormRegisterReturn } from 'react-hook-form';

interface FormFieldProps extends Omit<InputProps, 'error'> {
  registration: UseFormRegisterReturn;
  error?: string;
}

export function FormField({ registration, error, ...props }: FormFieldProps) {
  return <Input {...props} {...registration} error={error} />;
}

// Usage
<FormField
  label="Email"
  registration={register('email')}
  error={errors.email?.message}
/>
```

### Loading Button

```tsx
import { Button } from '@hopper/ui-web';

interface LoadingButtonProps extends ButtonProps {
  loading?: boolean;
}

export function LoadingButton({ loading, children, ...props }: LoadingButtonProps) {
  return (
    <Button disabled={loading} {...props}>
      {loading ? (
        <span className="flex items-center gap-2">
          <span className="animate-spin">⏳</span>
          Loading...
        </span>
      ) : (
        children
      )}
    </Button>
  );
}
```

## Troubleshooting

### Issue: Styles not appearing

**Solution:** Make sure Tailwind content paths include the UI package:
```typescript
content: [
  '../../packages/ui-web/src/**/*.{js,ts,jsx,tsx}',
]
```

### Issue: Module not found

**Solution:** Run `npm install` in the root and rebuild the package:
```bash
cd packages/ui-web && npm run build
```

### Issue: TypeScript errors

**Solution:** Ensure TypeScript can resolve the package:
```json
// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@hopper/ui-web": ["../../packages/ui-web/src"]
    }
  }
}
```

## Next Steps

- ✅ Start using components in your app
- ✅ Integrate with `@hopper/types` for forms
- ✅ Customize theme in `tailwind.config.ts`
- ✅ Create reusable form patterns
- ✅ Build your POS features!

For component API reference, see [packages/ui-web/README.md](../../packages/ui-web/README.md)
