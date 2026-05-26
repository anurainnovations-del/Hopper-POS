# @hopper/types

Shared TypeScript types and Zod validation schemas for Pedro's Roving Market.

## Installation

```bash
npm install @hopper/types
# or
yarn add @hopper/types
```

## Usage

### Import Types

```typescript
import { 
  Order, 
  Product, 
  Store,
  OrderStatus,
  UserRole 
} from '@hopper/types';

const order: Order = {
  id: '123',
  order_number: 'ORD-001',
  status: OrderStatus.PENDING,
  // ... other fields
};
```

### Use Validation Schemas

```typescript
import { 
  createOrderSchema,
  createProductSchema,
  CreateOrderInput 
} from '@hopper/types';

// Validate data
const orderData: CreateOrderInput = {
  store_id: '123',
  items: [
    {
      product_id: '456',
      quantity: 2,
    }
  ],
  delivery_address: {
    street: '123 Main St',
    barangay: 'Sample',
    city: 'Manila',
    province: 'Metro Manila',
    postal_code: '1000',
  },
};

// Validate
const validated = createOrderSchema.parse(orderData);

// Or safe parse
const result = createOrderSchema.safeParse(orderData);
if (result.success) {
  console.log(result.data);
} else {
  console.error(result.error);
}
```

### Form Validation with React Hook Form

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, CreateProductInput } from '@hopper/types';

function ProductForm() {
  const { register, handleSubmit } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
  });

  const onSubmit = (data: CreateProductInput) => {
    console.log(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* form fields */}
    </form>
  );
}
```

## Available Types

### Enums
- `UserRole`
- `OrderStatus`
- `DiscountType`
- `RiderStatus`
- `VehicleType`
- `PaymentMethod`

### Core Types
- `Profile`
- `Store`
- `Product`
- `Order`
- `OrderItem`
- `Rider`
- `Discount`
- `InventoryItem`
- `ProductRecipe`
- `AuditLog`

### Extended Types
- `OrderWithDetails`
- `ProductWithRecipe`
- `StoreWithOwner`

## Available Schemas

### Create Schemas
- `createProfileSchema`
- `createStoreSchema`
- `createProductSchema`
- `createOrderSchema`
- `createRiderSchema`
- `createDiscountSchema`
- `createInventoryItemSchema`
- `createProductRecipeSchema`

### Update Schemas
- `updateProfileSchema`
- `updateStoreSchema`
- `updateProductSchema`
- `updateOrderStatusSchema`
- `updateRiderLocationSchema`
- `updateRiderStatusSchema`
- `updateInventoryStockSchema`

### Other Schemas
- `deliveryAddressSchema`
- `applyDiscountSchema`

## Development

```bash
# Build
npm run build

# Watch mode
npm run dev

# Type check
npm run lint
```
