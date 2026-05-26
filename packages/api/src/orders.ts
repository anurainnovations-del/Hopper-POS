import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Order,
  OrderWithDetails,
  CreateOrderInput,
  CreatePosOrderInput,
  CreateDeliveryOrderInput,
  UpdateOrderStatusInput,
} from "@hopper/types";
import {
  createOrderSchema,
  createPosOrderSchema,
  createDeliveryOrderSchema,
  updateOrderStatusSchema,
  OrderStatus,
  OrderType,
} from "@hopper/types";
import {
  handleError,
  type ApiResult,
  type PaginationOptions,
  getPaginationRange,
} from "./utils";

const CUSTOMER_ORDER_NOTIFICATION_STATUSES = new Set<OrderStatus>([
  OrderStatus.CONFIRMED,
  OrderStatus.READY,
  OrderStatus.PICKED_UP,
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
]);

async function triggerOrderStatusPushNotification(
  supabase: SupabaseClient,
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  if (!CUSTOMER_ORDER_NOTIFICATION_STATUSES.has(status)) {
    return;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { data, error } = await supabase.functions.invoke("bright-task", {
    body: {
      orderId,
      status,
    },
    headers: session?.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : undefined,
  });

  if (error) {
    console.warn("Failed to trigger order status push notification:", error);
    return;
  }

  if (
    data &&
    typeof data === "object" &&
    "sent" in data &&
    (data as { sent?: boolean }).sent === false
  ) {
    const payload = data as { reason?: string };
    console.warn(
      "Order status push notification not sent:",
      payload.reason || "unknown_reason",
      data,
    );
  }
}

/**
 * Order API operations
 */
export function createOrdersAPI(supabase: SupabaseClient) {
  return {
    /**
     * Get all orders with optional filtering
     */
    async getAll(options?: {
      customerId?: string;
      storeId?: string;
      riderId?: string;
      status?: OrderStatus;
      orderType?: OrderType;
      pagination?: PaginationOptions;
    }): Promise<ApiResult<Order[]>> {
      try {
        let query = supabase.from("orders").select("*");

        // Apply filters
        if (options?.customerId) {
          query = query.eq("customer_id", options.customerId);
        }
        if (options?.storeId) {
          query = query.eq("store_id", options.storeId);
        }
        if (options?.riderId) {
          query = query.eq("rider_id", options.riderId);
        }
        if (options?.status) {
          query = query.eq("status", options.status);
        }
        if (options?.orderType) {
          query = query.eq("order_type", options.orderType);
        }

        // Apply pagination
        if (options?.pagination) {
          const { from, to } = getPaginationRange(options.pagination);
          query = query.range(from, to);
        }

        const { data, error } = await query.order("created_at", {
          ascending: false,
        });

        if (error) throw error;
        return { success: true, data: data as Order[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get orders specifically formatted for dashboard analytics (includes items and products)
     */
    async getAnalyticsOrders(options: {
      days: number;
      storeId?: string;
    }): Promise<ApiResult<OrderWithDetails[]>> {
      try {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - options.days);

        let query = supabase
          .from("orders")
          .select(
            `
            *,
            items:order_items(
              *,
              product:products(
                *,
                category:product_categories(*)
              )
            )
          `,
          )
          .gte("created_at", startDate.toISOString())
          .order("created_at", { ascending: false });

        if (options.storeId && options.storeId !== "all") {
          query = query.eq("store_id", options.storeId);
        }

        const { data, error } = await query;

        if (error) throw error;
        return { success: true, data: data as OrderWithDetails[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get a single order by ID with full details
     */
    async getById(id: string): Promise<ApiResult<OrderWithDetails>> {
      try {
        const { data, error } = await supabase
          .from("orders")
          .select(
            `
            *,
            customer:profiles!customer_id(*),
            store:stores(*),
            rider:riders!orders_rider_id_fkey(*),
            items:order_items(
              *,
              product:products(*),
              modifiers:order_item_modifiers(
                *,
                modifier:modifiers(name)
              )
            )
          `,
          )
          .eq("id", id)
          .single();

        if (error) throw error;
        return { success: true, data: data as OrderWithDetails };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Create a new order (delivery)
     */
    async create(input: CreateOrderInput): Promise<ApiResult<Order>> {
      try {
        // Validate input with Zod
        const validated = createOrderSchema.parse(input);

        const { data, error } = await supabase
          .from("orders")
          .insert(validated)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Order };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Create a POS (walk-in) order
     */
    async createPosOrder(
      input: CreatePosOrderInput,
    ): Promise<ApiResult<Order>> {
      try {
        // Validate input
        const validated = createPosOrderSchema.parse(input);

        // Generate POS order number
        const now = new Date();
        const orderNumber = `POS-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}-${Math.floor(
          Math.random() * 1000,
        )
          .toString()
          .padStart(3, "0")}`;

        // Calculate totals (including modifier price deltas)
        const subtotal = validated.items.reduce((sum, item) => {
          const modDelta = (item.modifiers ?? []).reduce(
            (ms, m) => ms + m.price_delta,
            0,
          );
          return sum + (item.unit_price + modDelta) * item.quantity;
        }, 0);
        const totalAmount = subtotal;

        const usageLogRows: any[] = [];

        // Deduct inventory for each item BEFORE creating the order
        // Strategy: Try finished-product stock (inventory_items) first.
        // If product has stock > 0 there, deduct from it.
        // Otherwise, fall back to recipe-based raw ingredient deduction.
        for (const item of validated.items) {
          // Check if there's a recipe first
          const { data: recipe } = await supabase
            .from("product_recipes")
            .select("ingredient_id, quantity_required")
            .eq("product_id", item.product_id);

          if (recipe && recipe.length > 0) {
            for (const recipeRow of recipe) {
              const totalNeeded = recipeRow.quantity_required * item.quantity;

              const { data: rawIng } = await supabase
                .from("raw_ingredients")
                .select("name")
                .eq("id", recipeRow.ingredient_id)
                .single();
              const ingredientName = rawIng?.name || "Unknown ingredient";

              const { data: storeIng, error: ingErr } = await supabase
                .from("ingredient_inventory")
                .select("current_stock")
                .eq("store_id", validated.store_id)
                .eq("ingredient_id", recipeRow.ingredient_id)
                .single();

              if (ingErr || !storeIng) {
                throw new Error(
                  `${ingredientName} not found in store ingredient inventory`,
                );
              }

              if (storeIng.current_stock < totalNeeded) {
                throw new Error(
                  `Insufficient ${ingredientName}. Available: ${storeIng.current_stock}, Needed: ${totalNeeded}`,
                );
              }

              const newIngStock = storeIng.current_stock - totalNeeded;
              const { error: updateIngErr } = await supabase
                .from("ingredient_inventory")
                .update({
                  current_stock: newIngStock,
                  updated_at: now.toISOString(),
                })
                .eq("store_id", validated.store_id)
                .eq("ingredient_id", recipeRow.ingredient_id);

              if (updateIngErr) {
                throw new Error(
                  `Failed to deduct ingredient ${ingredientName}`,
                );
              }

              usageLogRows.push({
                store_id: validated.store_id,
                product_id: item.product_id,
                ingredient_id: recipeRow.ingredient_id,
                quantity_used: totalNeeded,
                units_produced: item.quantity,
                logged_by: validated.created_by || null,
                notes: "Auto-decremented for POS Order (made-to-order)",
              });
            }
          } else {
            // No recipe — fall back to checking finished product inventory
            const { data: inv } = await supabase
              .from("inventory_items")
              .select("current_stock")
              .eq("store_id", validated.store_id)
              .eq("product_id", item.product_id)
              .single();

            if (!inv) {
              throw new Error(
                `Inventory not found for product ${item.product_id}`,
              );
            }
            if (inv.current_stock < item.quantity) {
              throw new Error(
                `Insufficient stock for product ${item.product_id}. Available: ${inv.current_stock}, Requested: ${item.quantity}`,
              );
            }

            const newStock = inv.current_stock - item.quantity;
            const { error: updateError } = await supabase
              .from("inventory_items")
              .update({
                current_stock: newStock,
                updated_at: now.toISOString(),
              })
              .eq("store_id", validated.store_id)
              .eq("product_id", item.product_id);

            if (updateError) {
              throw new Error(
                `Failed to update inventory for product ${item.product_id}`,
              );
            }
          }
        }

        if (usageLogRows.length > 0) {
          const { error: usageErr } = await supabase
            .from("ingredient_usage_logs")
            .insert(usageLogRows);
          if (usageErr) {
            console.error(
              "Failed to insert auto-decrement usage logs",
              usageErr,
            );
            throw new Error("Failed to record ingredient usage logs");
          }
        }

        // Insert the order with CONFIRMED status
        const isPickup = validated.order_type === "TAKEOUT";
        const { data: order, error: orderError } = await supabase
          .from("orders")
          .insert({
            order_number: orderNumber,
            order_type: isPickup ? OrderType.TAKEOUT : OrderType.POS,
            customer_id: null,
            store_id: validated.store_id,
            created_by: validated.created_by,
            status: OrderStatus.CONFIRMED,
            confirmed_at: now.toISOString(),
            subtotal: subtotal,
            delivery_fee: 0,
            discount_amount: 0,
            tax_amount: 0,
            total_amount: totalAmount,
            delivery_address: null,
            delivery_notes: validated.delivery_notes || null,
            payment_method: validated.payment_method,
            amount_tendered: validated.amount_tendered,
            change_amount: validated.change_amount,
          })
          .select()
          .single();

        if (orderError) throw orderError;

        // Insert order items
        const orderItems = validated.items.map((item) => ({
          order_id: order.id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          subtotal:
            (item.unit_price +
              (item.modifiers ?? []).reduce(
                (sum: number, m: any) => sum + m.price_delta,
                0,
              )) *
            item.quantity,
        }));

        const { data: insertedItems, error: itemsError } = await supabase
          .from("order_items")
          .insert(orderItems)
          .select("id, product_id");

        if (itemsError) {
          // Rollback: delete the order if items fail
          await supabase.from("orders").delete().eq("id", order.id);
          throw itemsError;
        }

        // Insert order item modifiers (if any)
        const modifierRows: {
          order_item_id: string;
          modifier_id: string;
          price_at_time: number;
        }[] = [];
        if (insertedItems) {
          for (let i = 0; i < validated.items.length; i++) {
            const item = validated.items[i];
            if (item.modifiers && item.modifiers.length > 0) {
              const orderItem = insertedItems[i];
              if (orderItem) {
                for (const mod of item.modifiers) {
                  modifierRows.push({
                    order_item_id: orderItem.id,
                    modifier_id: mod.modifier_id,
                    price_at_time: mod.price_delta,
                  });
                }
              }
            }
          }
        }

        if (modifierRows.length > 0) {
          const { error: modError } = await supabase
            .from("order_item_modifiers")
            .insert(modifierRows);

          if (modError) {
            console.error("Failed to insert order item modifiers:", modError);
            // Non-fatal — order was placed successfully, modifiers are metadata
          }
        }

        return { success: true, data: order as Order };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
    async createDeliveryOrder(
      input: CreateDeliveryOrderInput,
    ): Promise<ApiResult<Order>> {
      try {
        // Validate input with Zod
        const validated = createDeliveryOrderSchema.parse(input);

        // Generate delivery order number
        const now = new Date();
        const orderNumber = `DEL-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}-${Math.floor(
          Math.random() * 1000,
        )
          .toString()
          .padStart(3, "0")}`;

        // Calculate totals (including modifier price deltas)
        const subtotal = validated.items.reduce((sum: number, item: any) => {
          const modDelta = (item.modifiers ?? []).reduce(
            (ms: number, m: any) => ms + m.price_delta,
            0,
          );
          return sum + (item.unit_price + modDelta) * item.quantity;
        }, 0);

        // MVP Delivery Fee
        const deliveryFee = 50;
        const totalAmount = subtotal + deliveryFee;

        const usageLogRows: any[] = [];

        // Deduct inventory for each item BEFORE creating the order
        for (const item of validated.items) {
          // Check if there's a recipe first
          const { data: recipe } = await supabase
            .from("product_recipes")
            .select("ingredient_id, quantity_required")
            .eq("product_id", item.product_id);

          if (recipe && recipe.length > 0) {
            for (const recipeRow of recipe) {
              const totalNeeded = recipeRow.quantity_required * item.quantity;

              const { data: rawIng } = await supabase
                .from("raw_ingredients")
                .select("name")
                .eq("id", recipeRow.ingredient_id)
                .single();
              const ingredientName = rawIng?.name || "Unknown ingredient";

              const { data: storeIng, error: ingErr } = await supabase
                .from("ingredient_inventory")
                .select("current_stock")
                .eq("store_id", validated.store_id)
                .eq("ingredient_id", recipeRow.ingredient_id)
                .single();

              if (ingErr || !storeIng) {
                throw new Error(
                  `${ingredientName} not found in store ingredient inventory`,
                );
              }

              if (storeIng.current_stock < totalNeeded) {
                throw new Error(
                  `Insufficient ${ingredientName}. Available: ${storeIng.current_stock}, Needed: ${totalNeeded}`,
                );
              }

              const newIngStock = storeIng.current_stock - totalNeeded;
              const { error: updateIngErr } = await supabase
                .from("ingredient_inventory")
                .update({
                  current_stock: newIngStock,
                  updated_at: now.toISOString(),
                })
                .eq("store_id", validated.store_id)
                .eq("ingredient_id", recipeRow.ingredient_id);

              if (updateIngErr) {
                throw new Error(
                  `Failed to deduct ingredient ${ingredientName}`,
                );
              }

              usageLogRows.push({
                store_id: validated.store_id,
                product_id: item.product_id,
                ingredient_id: recipeRow.ingredient_id,
                quantity_used: totalNeeded,
                units_produced: item.quantity,
                logged_by: null,
                notes: "Auto-decremented for Delivery Order (made-to-order)",
              });
            }
          } else {
            // No recipe — check if there's any finished goods inventory at all
            const { data: inv } = await supabase
              .from("inventory_items")
              .select("current_stock")
              .eq("store_id", validated.store_id)
              .eq("product_id", item.product_id)
              .single();

            if (!inv) {
              throw new Error(
                `Inventory not found for product ${item.product_id}`,
              );
            }
            if (inv.current_stock < item.quantity) {
              throw new Error(
                `Insufficient stock for product ${item.product_id}. Available: ${inv.current_stock}, Requested: ${item.quantity}`,
              );
            }

            const newStock = inv.current_stock - item.quantity;
            const { error: updateError } = await supabase
              .from("inventory_items")
              .update({
                current_stock: newStock,
                updated_at: now.toISOString(),
              })
              .eq("store_id", validated.store_id)
              .eq("product_id", item.product_id);

            if (updateError) {
              throw new Error(
                `Failed to update inventory for product ${item.product_id}`,
              );
            }
          }
        }

        if (usageLogRows.length > 0) {
          const { error: usageErr } = await supabase
            .from("ingredient_usage_logs")
            .insert(usageLogRows);
          if (usageErr) {
            console.error(
              "Failed to insert delivery auto-decrement logs",
              usageErr,
            );
            throw new Error("Failed to record ingredient usage logs");
          }
        }

        // Insert the order with PENDING status
        const { data: order, error: orderError } = await supabase
          .from("orders")
          .insert({
            order_number: orderNumber,
            order_type: OrderType.DELIVERY,
            customer_id: validated.customer_id,
            rider_id: null,
            pending_rider_id: null,
            declined_riders: [],
            store_id: validated.store_id,
            status: OrderStatus.SEARCHING_RIDER,
            subtotal: subtotal,
            delivery_fee: deliveryFee,
            discount_amount: 0,
            tax_amount: 0,
            total_amount: totalAmount,
            delivery_address: validated.delivery_address,
            delivery_notes: validated.delivery_notes || null,
            payment_method: validated.payment_method,
            rider_accepted: false,
          })
          .select()
          .single();

        if (orderError) throw orderError;

        // Insert order items
        const orderItems = validated.items.map((item: any) => ({
          order_id: order.id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          subtotal:
            (item.unit_price +
              (item.modifiers ?? []).reduce(
                (sum: number, m: any) => sum + m.price_delta,
                0,
              )) *
            item.quantity,
        }));

        const { data: insertedItems, error: itemsError } = await supabase
          .from("order_items")
          .insert(orderItems)
          .select("id, product_id");

        if (itemsError) {
          // Rollback: delete the order if items fail
          await supabase.from("orders").delete().eq("id", order.id);
          throw itemsError;
        }

        // Insert order item modifiers (if any)
        const modifierRows: {
          order_item_id: string;
          modifier_id: string;
          price_at_time: number;
        }[] = [];
        if (insertedItems) {
          for (let i = 0; i < validated.items.length; i++) {
            const item = validated.items[i];
            if (item.modifiers && item.modifiers.length > 0) {
              const orderItem = insertedItems[i];
              if (orderItem) {
                for (const mod of item.modifiers) {
                  modifierRows.push({
                    order_item_id: orderItem.id,
                    modifier_id: mod.modifier_id,
                    price_at_time: mod.price_delta,
                  });
                }
              }
            }
          }
        }

        if (modifierRows.length > 0) {
          const { error: modError } = await supabase
            .from("order_item_modifiers")
            .insert(modifierRows);
          if (modError) {
            console.error("Failed to insert order item modifiers:", modError);
          }
        }

        return { success: true, data: order as Order };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update order status
     */
    async updateStatus(
      id: string,
      input: UpdateOrderStatusInput,
    ): Promise<ApiResult<Order>> {
      try {
        // Validate input with Zod
        const validated = updateOrderStatusSchema.parse(input);

        const { data, error } = await supabase
          .from("orders")
          .update(validated)
          .eq("id", id)
          .select()
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          return { success: false, error: "Order not found or not accessible" };
        }

        await triggerOrderStatusPushNotification(
          supabase,
          id,
          validated.status,
        );

        return { success: true, data: data as Order };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Cancel an order
     */
    async cancel(id: string, reason?: string): Promise<ApiResult<Order>> {
      try {
        const { data, error } = await supabase
          .from("orders")
          .update({
            status: OrderStatus.CANCELLED,
            notes: reason,
          })
          .eq("id", id)
          .select()
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          return { success: false, error: "Order not found or not accessible" };
        }
        return { success: true, data: data as Order };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Assign a rider to an order
     */
    async assignRider(
      orderId: string,
      riderId: string,
    ): Promise<ApiResult<Order>> {
      try {
        const { data, error } = await supabase
          .from("orders")
          .update({
            rider_id: riderId,
            status: OrderStatus.PICKED_UP,
          })
          .eq("id", orderId)
          .select()
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          return { success: false, error: "Order not found or not accessible" };
        }
        return { success: true, data: data as Order };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get order statistics for a store
     */
    async getStoreStats(storeId: string): Promise<
      ApiResult<{
        total: number;
        pending: number;
        completed: number;
        cancelled: number;
        revenue: number;
      }>
    > {
      try {
        const { data, error } = await supabase
          .from("orders")
          .select("status, total_amount")
          .eq("store_id", storeId);

        if (error) throw error;

        const stats = {
          total: data.length,
          pending: data.filter((o) => o.status === OrderStatus.PENDING).length,
          completed: data.filter((o) => o.status === OrderStatus.DELIVERED)
            .length,
          cancelled: data.filter((o) => o.status === OrderStatus.CANCELLED)
            .length,
          revenue: data
            .filter((o) => o.status === OrderStatus.DELIVERED)
            .reduce((sum, o) => sum + o.total_amount, 0),
        };

        return { success: true, data: stats };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  };
}
