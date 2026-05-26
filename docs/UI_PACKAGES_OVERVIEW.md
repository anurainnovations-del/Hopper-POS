# Pedro's Roving Market - UI Package Integration

Quick reference for integrating UI packages across the project.

## Package Overview

| Package | Platform | Used In | Tech Stack |
|---------|----------|---------|------------|
| `@hopper/ui-web` | Web | store-pos | React + Next.js + Tailwind CSS |
| `@hopper/ui-native` | Mobile | customer-app, rider-app | React Native + StyleSheet |
| `@hopper/types` | Universal | All apps | TypeScript + Zod |

## Quick Start

### For Next.js (store-pos)

```bash
cd apps/store-pos
npm install @hopper/ui-web @hopper/types
```

Update `tailwind.config.ts`:
```typescript
content: [
  './app/**/*.{js,ts,jsx,tsx}',
  '../../packages/ui-web/src/**/*.{js,ts,jsx,tsx}',
],
```

Import and use:
```tsx
import { Button, Input, Card } from '@hopper/ui-web';
```

📖 **Full Guide:** [INTEGRATION_UI_WEB.md](./INTEGRATION_UI_WEB.md)

### For React Native (customer-app, rider-app)

```bash
cd apps/customer-app
npm install @hopper/ui-native @hopper/types
```

Import and use:
```tsx
import { Button, Input, Card } from '@hopper/ui-native';
```

📖 **Full Guide:** [INTEGRATION_UI_NATIVE.md](./INTEGRATION_UI_NATIVE.md)

## Component Comparison

### Buttons

**Web:**
```tsx
<Button variant="default" onClick={handleClick}>
  Click me
</Button>
```

**Native:**
```tsx
<Button variant="default" onPress={handlePress}>
  Click me
</Button>
```

### Inputs

**Web:**
```tsx
<Input 
  label="Email" 
  type="email"
  error={error}
  {...register('email')}
/>
```

**Native:**
```tsx
<Input 
  label="Email" 
  keyboardType="email-address"
  error={error}
  value={email}
  onChangeText={setEmail}
/>
```

### Cards

**Web:**
```tsx
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
  </CardHeader>
  <CardContent>Content</CardContent>
</Card>
```

**Native:**
```tsx
<Card>
  <CardHeader>
    <Text style={{ fontSize: 18 }}>Title</Text>
  </CardHeader>
  <CardContent>
    <Text>Content</Text>
  </CardContent>
</Card>
```

## Form Integration

Both packages work seamlessly with `react-hook-form` and `@hopper/types`:

**Web Example:**
```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema } from '@hopper/types';
import { Input, Button } from '@hopper/ui-web';

const { register, handleSubmit, formState: { errors } } = useForm({
  resolver: zodResolver(createProductSchema),
});

<Input label="Name" error={errors.name?.message} {...register('name')} />
<Button type="submit">Submit</Button>
```

**Native Example:**
```tsx
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema } from '@hopper/types';
import { Input, Button } from '@hopper/ui-native';

const { control, handleSubmit, formState: { errors } } = useForm({
  resolver: zodResolver(createProductSchema),
});

<Controller
  control={control}
  name="name"
  render={({ field }) => (
    <Input label="Name" {...field} error={errors.name?.message} />
  )}
/>
<Button onPress={handleSubmit(onSubmit)}>Submit</Button>
```

## Available Components

| Component | Web | Native | Description |
|-----------|-----|--------|-------------|
| Button | ✅ | ✅ | Primary action button with variants |
| Input | ✅ | ✅ | Text input with label and error |
| Textarea | ✅ | ✅ | Multi-line text input |
| Card | ✅ | ✅ | Container with sections |
| Badge | ✅ | ✅ | Status indicator |

## Styling Approaches

### Web (Tailwind CSS)
- Use Tailwind utility classes
- Customize via `tailwind.config.ts`
- Use `cn()` utility for conditional classes

```tsx
<Button className="w-full mt-4 bg-blue-700">
  Full Width Button
</Button>
```

### Native (StyleSheet)
- Use React Native StyleSheet
- Pass style props directly
- Platform-specific styling with `Platform.select()`

```tsx
<Button style={{ width: '100%', marginTop: 16 }}>
  Full Width Button
</Button>
```

## Development Workflow

**Watch mode for active development:**

```bash
# Terminal 1: Watch ui-web
cd packages/ui-web && npm run dev

# Terminal 2: Watch ui-native
cd packages/ui-native && npm run dev

# Terminal 3: Run your app
cd apps/store-pos && npm run dev
# or
cd apps/customer-app && npm start
```

**Production build:**

```bash
# Build all packages
cd packages/ui-web && npm run build
cd ../ui-native && npm run build
cd ../types && npm run build

# Then build your apps
cd ../../apps/store-pos && npm run build
cd ../customer-app && npm run android
```

## Monorepo Structure

```
packages/
├── types/           # Shared TypeScript types & Zod schemas
├── ui-web/          # Web UI components (Next.js)
└── ui-native/       # Native UI components (React Native)

apps/
├── store-pos/       # Next.js POS app → uses @hopper/ui-web
├── customer-app/    # React Native customer app → uses @hopper/ui-native
└── rider-app/       # React Native rider app → uses @hopper/ui-native
```

## Package Dependencies

```json
// apps/store-pos/package.json
{
  "dependencies": {
    "@hopper/ui-web": "workspace:*",
    "@hopper/types": "workspace:*"
  }
}

// apps/customer-app/package.json
{
  "dependencies": {
    "@hopper/ui-native": "workspace:*",
    "@hopper/types": "workspace:*"
  }
}
```

## TypeScript Configuration

Ensure your apps can resolve package types:

```json
// apps/*/tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@hopper/ui-web": ["../../packages/ui-web/src"],
      "@hopper/ui-native": ["../../packages/ui-native/src"],
      "@hopper/types": ["../../packages/types/src"]
    }
  }
}
```

## Common Issues

### Metro Bundler (React Native)
If you encounter module resolution issues:
```bash
npm start -- --reset-cache
```

### Tailwind CSS (Next.js)
If styles aren't applying:
```typescript
// tailwind.config.ts - ensure ui-web is in content paths
content: [
  '../../packages/ui-web/src/**/*.{js,ts,jsx,tsx}',
]
```

### TypeScript Errors
If you get type errors:
```bash
cd packages/ui-web && npm run lint
cd ../ui-native && npm run lint
```

## Resources

- 📘 [Web Integration Guide](./INTEGRATION_UI_WEB.md)
- 📱 [Native Integration Guide](./INTEGRATION_UI_NATIVE.md)
- 📦 [Types Package README](../packages/types/README.md)
- 🌐 [UI Web README](../packages/ui-web/README.md)
- 📱 [UI Native README](../packages/ui-native/README.md)

## Support

For issues or questions:
1. Check the relevant integration guide
2. Review component README files
3. Check TypeScript types for API reference
4. Review example implementations in this guide
