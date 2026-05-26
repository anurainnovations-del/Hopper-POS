# @hopper/ui-web

Web UI components for Pedro's Roving Market built with React, TypeScript, and Tailwind CSS.

## Installation

```bash
npm install @hopper/ui-web
# or
yarn add @hopper/ui-web
```

## Setup

Make sure you have Tailwind CSS configured in your Next.js app. Add this to your `tailwind.config.ts`:

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    // Add ui-web components
    '../../packages/ui-web/src/**/*.{js,ts,jsx,tsx}',
  ],
  // ... rest of config
};

export default config;
```

## Components

### Button

```tsx
import { Button } from '@hopper/ui-web';

<Button variant="default">Click me</Button>
<Button variant="destructive" size="lg">Delete</Button>
<Button variant="outline" size="sm">Cancel</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="link">Link</Button>
```

**Variants:** `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`  
**Sizes:** `default`, `sm`, `lg`, `icon`

### Input

```tsx
import { Input } from '@hopper/ui-web';

<Input 
  label="Email" 
  type="email" 
  placeholder="Enter your email" 
/>

<Input 
  label="Password" 
  type="password" 
  error="Password is required" 
/>
```

### Textarea

```tsx
import { Textarea } from '@hopper/ui-web';

<Textarea 
  label="Description" 
  placeholder="Enter description" 
  rows={4}
/>

<Textarea 
  label="Notes" 
  error="This field is required" 
/>
```

### Card

```tsx
import { 
  Card, 
  CardHeader, 
  CardTitle, 
  CardDescription, 
  CardContent, 
  CardFooter 
} from '@hopper/ui-web';

<Card>
  <CardHeader>
    <CardTitle>Card Title</CardTitle>
    <CardDescription>Card description goes here</CardDescription>
  </CardHeader>
  <CardContent>
    <p>Card content</p>
  </CardContent>
  <CardFooter>
    <Button>Action</Button>
  </CardFooter>
</Card>
```

### Badge

```tsx
import { Badge } from '@hopper/ui-web';

<Badge>Default</Badge>
<Badge variant="secondary">Secondary</Badge>
<Badge variant="destructive">Destructive</Badge>
<Badge variant="success">Success</Badge>
<Badge variant="warning">Warning</Badge>
<Badge variant="outline">Outline</Badge>
```

## Utility Functions

### cn (className merger)

```tsx
import { cn } from '@hopper/ui-web';

<div className={cn('base-class', condition && 'conditional-class', className)} />
```

## Development

```bash
# Build
npm run build

# Watch mode
npm run dev

# Type check
npm run lint
```

## Tailwind CSS Classes

This package uses Tailwind CSS utility classes. Make sure your consuming app has Tailwind CSS installed and configured.
