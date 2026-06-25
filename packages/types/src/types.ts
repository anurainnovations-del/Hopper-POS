// Enums
export enum UserRole {
  SUPER_ADMIN = "SUPER_ADMIN",
  ADMIN = "ADMIN",
  OWNER = "OWNER",
  STAFF = "STAFF",
  RIDER = "RIDER",
  CUSTOMER = "CUSTOMER",
}

export enum OrderStatus {
  SEARCHING_RIDER = "SEARCHING_RIDER",
  ASSIGNED = "ASSIGNED",
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  PREPARING = "PREPARING",
  READY = "READY",
  PICKED_UP = "PICKED_UP",
  DELIVERED = "DELIVERED",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

export enum OrderType {
  DELIVERY = "DELIVERY",
  POS = "POS",
  TAKEOUT = "TAKEOUT",
}

export enum DiscountType {
  PERCENTAGE = "PERCENTAGE",
  FIXED_AMOUNT = "FIXED_AMOUNT",
}

export enum RiderStatus {
  OFFLINE = "OFFLINE",
  ONLINE = "ONLINE",
  ON_DELIVERY = "ON_DELIVERY",
}

export enum VehicleType {
  MOTORCYCLE = "MOTORCYCLE",
  BICYCLE = "BICYCLE",
  CAR = "CAR",
}

export enum PaymentMethod {
  CASH = "CASH",
  COD = "COD",
  GCASH = "GCASH",
  PAYMAYA = "PAYMAYA",
  BANK_TRANSFER = "BANK_TRANSFER",
}

// Base Types
export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  expo_push_token?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoreCategory {
  id: number;
  name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Store {
  id: string;
  owner_id: string | null;
  name: string;
  address: string;
  coordinates: { x: number; y: number } | null;
  is_active: boolean;
  is_open: boolean;
  image_url: string | null;
  created_at: string;
  category_ids?: number[];
  type: string | null;
}

export interface Product {
  id: number; // Changed from string to number (bigint)
  store_id: string | null;
  name: string;
  description: string | null;
  category_id: number | null; // FK to product_categories
  image_url: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ProductCategory {
  id: number;
  store_id: string | null;
  name: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoreInventory {
  id: string;
  store_id: string;
  product_id: number;
  price: number;
  current_stock: number;
  updated_at: string;
}

export interface RawIngredient {
  id: string;
  store_id: string | null;
  name: string;
  unit: string;
  created_at: string;
  updated_at: string;
}

export interface IngredientInventory {
  id: string;
  store_id: string;
  ingredient_id: string;
  current_stock: number;
  cost_per_unit: number;
  reorder_point: number;
  updated_at: string;
}

export interface IngredientWithInventory extends RawIngredient {
  inventory?: IngredientInventory;
}

export interface ProductWithInventory extends Product {
  category?: ProductCategory;
  inventory?: StoreInventory; // Stock for current store
  recipe?: ProductRecipe[];
}
export interface Order {
  id: string;
  order_number: string;
  order_type: OrderType;
  customer_id: string | null;
  store_id: string;
  rider_id: string | null;
  pending_rider_id?: string | null;
  declined_riders?: string[];
  created_by: string | null;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  delivery_address: DeliveryAddress | null;
  delivery_notes: string | null;
  payment_method: PaymentMethod;
  created_at: string;
  confirmed_at: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  completed_at: string | null;
  rider_accepted: boolean;
  amount_tendered?: number | null;
  change_amount?: number | null;
}

export interface DeliveryAddress {
  full_address?: string; // For simplified checkout
  street?: string;
  barangay?: string;
  city?: string;
  province?: string;
  postal_code?: string;
  coordinates?: { lat: number; lng: number };
  landmarks?: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: number;
  quantity: number;
  unit_price: number;
  subtotal: number;
  special_instructions: string | null;
  modifiers?: OrderItemModifier[];
}

// Add-on / Modifier types
export interface ModifierGroup {
  id: string;
  store_id: string | null;
  name: string;
  description: string | null;
  required: boolean;
  max_selections: number;
  created_at: string;
  modifiers?: Modifier[];
}

export interface Modifier {
  id: string;
  group_id: string;
  name: string;
  price_delta: number;
  is_available: boolean;
  sort_order: number;
  created_at: string;
}

export interface OrderItemModifier {
  id: string;
  order_item_id: string;
  modifier_id: string;
  price_at_time: number;
}

export interface Rider {
  id: string;
  user_id: string;
  vehicle_type: VehicleType;
  plate_number: string;
  current_location: { x: number; y: number } | null;
  is_available: boolean;
  status: RiderStatus;
  rating: number;
  created_at: string;
}

export interface Discount {
  id: string;
  store_id: string | null;
  name: string;
  code: string | null;
  type: DiscountType;
  value: number;
  min_purchase: number;
  max_discount: number | null;
  valid_from: string;
  valid_to: string;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
  created_at: string;
}

// Note: InventoryItem is deprecated, use StoreInventory instead
// This interface is kept for backward compatibility with existing code
export interface InventoryItem extends StoreInventory {
  // Legacy fields that may exist in older implementations
  name?: string;
  sku?: string | null;
  unit?: string;
  reorder_point?: number;
  cost_per_unit?: number;
}

export interface ProductRecipe {
  id: string;
  product_id: number;
  ingredient_id: string;
  quantity_required: number;
}

export interface IngredientUsageLog {
  id: string;
  store_id: string;
  ingredient_id: string;
  product_id: number;
  quantity_used: number;
  units_produced: number | null;
  logged_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string | null;
  action: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  user_id: string | null;
  store_id: string | null;
  description: string | null;
  created_at: string;
  profile?: { full_name: string | null };
}

// Extended types with relations
export interface OrderWithDetails extends Order {
  customer?: Profile;
  store?: Store;
  rider?: Rider;
  items?: (OrderItem & { product?: Product })[];
}

export interface ProductWithRecipe extends Product {
  recipe?: (ProductRecipe & { ingredient?: RawIngredient })[];
}

export interface ProductWithRecipeAvailability extends Product {
  category?: ProductCategory;
  inventory?: StoreInventory;
  recipe?: (ProductRecipe & { ingredient?: RawIngredient })[];
  computed_availability?: number;
}

export interface StoreWithOwner extends Store {
  owner?: Profile;
  products?: Product[];
}

// STAFF

export interface Staff {
  profile: Profile;
  store: Pick<Store, "id" | "name">;
}
