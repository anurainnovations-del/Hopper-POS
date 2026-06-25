import { z } from "zod";
import {
  UserRole,
  OrderStatus,
  OrderType,
  DiscountType,
  RiderStatus,
  VehicleType,
  PaymentMethod,
} from "./types";

// Enum Schemas
export const userRoleSchema = z.nativeEnum(UserRole);
export const orderStatusSchema = z.nativeEnum(OrderStatus);
export const orderTypeSchema = z.nativeEnum(OrderType);
export const discountTypeSchema = z.nativeEnum(DiscountType);
export const riderStatusSchema = z.nativeEnum(RiderStatus);
export const vehicleTypeSchema = z.nativeEnum(VehicleType);
export const paymentMethodSchema = z.nativeEnum(PaymentMethod);

// Delivery Address Schema
export const deliveryAddressSchema = z.object({
  street: z.string().min(1, "Street is required"),
  barangay: z.string().min(1, "Barangay is required"),
  city: z.string().min(1, "City is required"),
  province: z.string().min(1, "Province is required"),
  postal_code: z.string().min(4, "Postal code must be at least 4 characters"),
  coordinates: z
    .object({
      lat: z.number(),
      lng: z.number(),
    })
    .optional(),
  landmarks: z.string().optional(),
});

// Profile Schemas
export const profileSchema = z.object({
  id: z.string().uuid(),
  role: userRoleSchema,
  full_name: z.string().nullable(),
  phone: z.string().nullable(),
  avatar_url: z.string().url().nullable(),
  expo_push_token: z.string().nullable().optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const createProfileSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters"),
  phone: z
    .string()
    .regex(/^(\+63|0)?9\d{9}$/, "Invalid Philippine phone number"),
  avatar_url: z.string().url().optional(),
  expo_push_token: z.string().optional(),
});

export const updateProfileSchema = createProfileSchema.partial();

// Store Schemas
export const storeSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid().nullable(),
  name: z.string(),
  address: z.string(),
  coordinates: z.object({ x: z.number(), y: z.number() }).nullable(),
  is_active: z.boolean(),
  is_open: z.boolean(),
  image_url: z.string().url().nullable(),
  created_at: z.string().datetime(),
});

export const createStoreSchema = z.object({
  name: z.string().min(3, "Store name must be at least 3 characters"),
  address: z.string().min(10, "Address must be at least 10 characters"),
  coordinates: z
    .object({
      x: z.number().min(-180).max(180),
      y: z.number().min(-90).max(90),
    })
    .optional(),
  image_url: z.string().url().optional(),
});

export const updateStoreSchema = z.object({
  name: z.string().min(3).optional(),
  address: z.string().min(10).optional(),
  coordinates: z
    .object({
      x: z.number().min(-180).max(180),
      y: z.number().min(-90).max(90),
    })
    .optional(),
  is_active: z.boolean().optional(),
  is_open: z.boolean().optional(),
  image_url: z.string().url().optional(),
});

// Product Schemas
export const productSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string().nullable(),
  category_id: z.number().int().nullable(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime().nullable(),
});

export const createProductSchema = z.object({
  name: z.string().min(2, "Product name must be at least 2 characters"),
  description: z.string().optional(),
  category_id: z.number().int().optional(),
  image_url: z.string().url().optional().nullable(),
  store_id: z.string().uuid().optional(),
});

export const updateProductSchema = createProductSchema.partial();

// Product Category Schemas
export const productCategorySchema = z.object({
  id: z.number().int(),
  name: z.string().nullable(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const createProductCategorySchema = z.object({
  name: z.string().min(2, "Category name must be at least 2 characters"),
});

// Store Inventory Schemas
export const storeInventorySchema = z.object({
  id: z.string().uuid(),
  store_id: z.string().uuid(),
  product_id: z.number().int(),
  current_stock: z.number().nonnegative(),
  price: z.number().positive(),
  updated_at: z.string().datetime(),
});

export const updateStoreInventorySchema = z.object({
  current_stock: z.number().nonnegative(),
});

// Order Item Schema
export const orderItemSchema = z.object({
  id: z.string().uuid(),
  order_id: z.string().uuid(),
  product_id: z.number().int(),
  quantity: z.number().int().positive(),
  unit_price: z.number().positive(),
  subtotal: z.number().positive(),
  special_instructions: z.string().nullable(),
});

export const createOrderItemSchema = z.object({
  product_id: z.number().int(),
  quantity: z.number().int().positive().min(1, "Quantity must be at least 1"),
  special_instructions: z.string().optional(),
});

// Order Schemas
export const orderSchema = z.object({
  id: z.string().uuid(),
  order_number: z.string(),
  order_type: orderTypeSchema,
  customer_id: z.string().uuid().nullable(),
  store_id: z.string().uuid(),
  rider_id: z.string().uuid().nullable(),
  pending_rider_id: z.string().uuid().nullable().optional(),
  declined_riders: z.array(z.string().uuid()).optional().default([]),
  created_by: z.string().uuid().nullable(),
  status: orderStatusSchema,
  subtotal: z.number().nonnegative(),
  delivery_fee: z.number().nonnegative(),
  discount_amount: z.number().nonnegative(),
  tax_amount: z.number().nonnegative(),
  total_amount: z.number().positive(),
  delivery_address: deliveryAddressSchema.nullable(),
  delivery_notes: z.string().nullable(),
  payment_method: paymentMethodSchema,
  created_at: z.string().datetime(),
  confirmed_at: z.string().datetime().nullable(),
  ready_at: z.string().datetime().nullable(),
  picked_up_at: z.string().datetime().nullable(),
  delivered_at: z.string().datetime().nullable(),
  rider_accepted: z.boolean().default(false),
  completed_at: z.string().datetime().nullable(),
  amount_tendered: z.number().nonnegative().nullable().optional(),
  change_amount: z.number().nonnegative().nullable().optional(),
});

export const createOrderSchema = z.object({
  store_id: z.string().uuid(),
  items: z
    .array(createOrderItemSchema)
    .min(1, "Order must have at least one item"),
  delivery_address: deliveryAddressSchema,
  delivery_notes: z.string().optional(),
  payment_method: paymentMethodSchema.default(PaymentMethod.COD),
});

export const createPosOrderSchema = z.object({
  store_id: z.string().uuid(),
  created_by: z.string().uuid(),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z
          .number()
          .int()
          .positive()
          .min(1, "Quantity must be at least 1"),
        unit_price: z.number().positive(),
        modifiers: z
          .array(
            z.object({
              modifier_id: z.string().uuid(),
              name: z.string(),
              price_delta: z.number(),
            }),
          )
          .optional(),
      }),
    )
    .min(1, "Order must have at least one item"),
  payment_method: paymentMethodSchema.default(PaymentMethod.CASH),
  delivery_notes: z.string().optional(),
  order_type: z.enum(["POS", "TAKEOUT"]).optional(),
  amount_tendered: z.number().nonnegative().optional(),
  change_amount: z.number().nonnegative().optional(),
});

export const createDeliveryOrderSchema = z.object({
  store_id: z.string().uuid(),
  customer_id: z.string().uuid(),
  rider_id: z.string().uuid().nullable().optional(),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z
          .number()
          .int()
          .positive()
          .min(1, "Quantity must be at least 1"),
        unit_price: z.number().positive(),
        modifiers: z
          .array(
            z.object({
              modifier_id: z.string().uuid(),
              name: z.string(),
              price_delta: z.number(),
            }),
          )
          .optional(),
      }),
    )
    .min(1, "Order must have at least one item"),
  payment_method: paymentMethodSchema.default(PaymentMethod.COD),
  delivery_address: z.any().optional(), // Accepting flexible JSONB address for now
  delivery_notes: z.string().optional(),
  order_type: z.enum(["DELIVERY"]).optional().default("DELIVERY"),
});

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema,
  confirmed_at: z.string().datetime().optional(),
  ready_at: z.string().datetime().optional(),
  picked_up_at: z.string().datetime().optional(),
  delivered_at: z.string().datetime().optional(),
  completed_at: z.string().datetime().optional(),
});

// Rider Schemas
export const riderSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  vehicle_type: vehicleTypeSchema,
  plate_number: z.string(),
  current_location: z.object({ x: z.number(), y: z.number() }).nullable(),
  is_available: z.boolean(),
  status: riderStatusSchema,
  rating: z.number().min(0).max(5),
  created_at: z.string().datetime(),
});

export const createRiderSchema = z.object({
  vehicle_type: vehicleTypeSchema,
  plate_number: z
    .string()
    .regex(/^[A-Z0-9]{6,7}$/, "Invalid plate number format"),
});

export const updateRiderLocationSchema = z.object({
  current_location: z.object({
    x: z.number().min(-180).max(180),
    y: z.number().min(-90).max(90),
  }),
});

export const updateRiderStatusSchema = z.object({
  status: riderStatusSchema,
  is_available: z.boolean().optional(),
});

// Discount Schemas
export const discountSchema = z.object({
  id: z.string().uuid(),
  store_id: z.string().uuid().nullable(),
  name: z.string(),
  code: z.string().nullable(),
  type: discountTypeSchema,
  value: z.number().positive(),
  min_purchase: z.number().nonnegative(),
  max_discount: z.number().positive().nullable(),
  valid_from: z.string().datetime(),
  valid_to: z.string().datetime(),
  usage_limit: z.number().int().positive().nullable(),
  used_count: z.number().int().nonnegative(),
  is_active: z.boolean(),
  created_at: z.string().datetime(),
});

export const createDiscountSchema = z
  .object({
    store_id: z.string().uuid().optional(),
    name: z.string().min(3, "Discount name must be at least 3 characters"),
    code: z
      .string()
      .min(3, "Discount code must be at least 3 characters")
      .optional(),
    type: discountTypeSchema,
    value: z.number().positive("Value must be greater than 0"),
    min_purchase: z.number().nonnegative().default(0),
    max_discount: z.number().positive().optional(),
    valid_from: z.string().datetime(),
    valid_to: z.string().datetime(),
    usage_limit: z.number().int().positive().optional(),
  })
  .refine(
    (data: { valid_from: string; valid_to: string }) =>
      new Date(data.valid_to) > new Date(data.valid_from),
    {
      message: "Valid to date must be after valid from date",
      path: ["valid_to"],
    },
  );

export const applyDiscountSchema = z.object({
  code: z.string().min(3, "Discount code is required"),
  order_total: z.number().positive(),
});

// Inventory Schemas
export const inventoryItemSchema = z.object({
  id: z.string().uuid(),
  store_id: z.string().uuid(),
  name: z.string(),
  sku: z.string().nullable(),
  current_stock: z.number().nonnegative(),
  unit: z.string(),
  reorder_point: z.number().nonnegative(),
  cost_per_unit: z.number().positive(),
  updated_at: z.string().datetime(),
});

export const createInventoryItemSchema = z.object({
  name: z.string().min(2, "Item name must be at least 2 characters"),
  sku: z.string().optional(),
  current_stock: z.number().nonnegative().default(0),
  unit: z.string().min(1, "Unit is required"),
  reorder_point: z.number().nonnegative().default(10),
  cost_per_unit: z.number().positive("Cost must be greater than 0"),
});

export const updateInventoryStockSchema = z.object({
  quantity: z.number(),
  type: z.enum(["ADD", "SUBTRACT", "SET"]),
});

// Product Recipe Schemas
export const productRecipeSchema = z.object({
  id: z.string().uuid(),
  product_id: z.number().int(),
  ingredient_id: z.string().uuid(),
  quantity_required: z.number().positive(),
});

export const createProductRecipeSchema = z.object({
  ingredient_id: z.string().uuid(),
  quantity_required: z.number().positive("Quantity must be greater than 0"),
});

// Raw Ingredient Schemas (GLOBAL catalog)
export const rawIngredientSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  unit: z.string(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const createRawIngredientSchema = z.object({
  name: z.string().min(2, "Ingredient name must be at least 2 characters"),
  unit: z.string().min(1, "Unit is required"),
  store_id: z.string().uuid().optional(),
});

export const updateRawIngredientSchema = createRawIngredientSchema.partial();

// Ingredient Inventory Schemas (PER-STORE stock)
export const ingredientInventorySchema = z.object({
  id: z.string().uuid(),
  store_id: z.string().uuid(),
  ingredient_id: z.string().uuid(),
  current_stock: z.number().nonnegative(),
  cost_per_unit: z.number().nonnegative(),
  reorder_point: z.number().nonnegative(),
  updated_at: z.string().datetime(),
});

export const updateIngredientInventorySchema = z.object({
  current_stock: z.number().nonnegative().optional(),
  cost_per_unit: z.number().nonnegative().optional(),
  reorder_point: z.number().nonnegative().optional(),
});

// Ingredient Usage Log Schemas
export const ingredientUsageLogSchema = z.object({
  id: z.string().uuid(),
  store_id: z.string().uuid(),
  ingredient_id: z.string().uuid(),
  product_id: z.number().int(),
  quantity_used: z.number().positive(),
  units_produced: z.number().int().nullable(),
  logged_by: z.string().uuid().nullable(),
  notes: z.string().nullable(),
  created_at: z.string().datetime(),
});

// Product-centric batch usage: pick product, log all ingredients at once
export const createBatchUsageLogSchema = z.object({
  product_id: z.number().int(),
  units_produced: z.number().int().positive("Must produce at least 1 unit"),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        ingredient_id: z.string().uuid(),
        quantity_used: z.number().positive("Quantity must be greater than 0"),
      }),
    )
    .min(1, "At least one ingredient is required"),
});

// Audit Log Schema
export const auditLogSchema = z.object({
  id: z.string().uuid(),
  table_name: z.string(),
  record_id: z.string().nullable(),
  action: z.string(),
  old_values: z.record(z.unknown()).nullable(),
  new_values: z.record(z.unknown()).nullable(),
  user_id: z.string().uuid().nullable(),
  store_id: z.string().uuid().nullable(),
  description: z.string().nullable(),
  created_at: z.string().datetime(),
});

export const createAuditLogSchema = z.object({
  action: z.string().min(1),
  table_name: z.string().min(1),
  record_id: z.string().optional(),
  old_values: z.record(z.unknown()).optional(),
  new_values: z.record(z.unknown()).optional(),
  user_id: z.string().uuid().optional(),
  store_id: z.string().uuid().optional(),
  description: z.string().optional(),
});

// Infer types from schemas
export type DeliveryAddressInput = z.infer<typeof deliveryAddressSchema>;
export type CreateProfileInput = z.infer<typeof createProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateOrderItemInput = z.infer<typeof createOrderItemSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CreatePosOrderInput = z.infer<typeof createPosOrderSchema>;
export type CreateDeliveryOrderInput = z.infer<
  typeof createDeliveryOrderSchema
>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CreateRiderInput = z.infer<typeof createRiderSchema>;
export type UpdateRiderLocationInput = z.infer<
  typeof updateRiderLocationSchema
>;
export type UpdateRiderStatusInput = z.infer<typeof updateRiderStatusSchema>;
export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;
export type ApplyDiscountInput = z.infer<typeof applyDiscountSchema>;
export type CreateInventoryItemInput = z.infer<
  typeof createInventoryItemSchema
>;
export type UpdateInventoryStockInput = z.infer<
  typeof updateInventoryStockSchema
>;
export type CreateProductRecipeInput = z.infer<
  typeof createProductRecipeSchema
>;
export type CreateProductCategoryInput = z.infer<
  typeof createProductCategorySchema
>;
export type UpdateStoreInventoryInput = z.infer<
  typeof updateStoreInventorySchema
>;
export type CreateRawIngredientInput = z.infer<
  typeof createRawIngredientSchema
>;
export type UpdateRawIngredientInput = z.infer<
  typeof updateRawIngredientSchema
>;
export type UpdateIngredientInventoryInput = z.infer<
  typeof updateIngredientInventorySchema
>;
export type CreateBatchUsageLogInput = z.infer<
  typeof createBatchUsageLogSchema
>;
export type CreateAuditLogInput = z.infer<typeof createAuditLogSchema>;
