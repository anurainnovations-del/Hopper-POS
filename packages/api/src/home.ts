import type { SupabaseClient } from "@supabase/supabase-js";
import { handleError, type ApiResult } from "./utils";

export type HomeOrderCountRow = {
  product_id: number;
  quantity: number;
};

export type HomeOrderItemRow = {
  order_id: string | number;
  product_id: number;
  quantity: number;
};

export interface HomeDataPayload {
  stores: any[];
  storeCategories: any[];
  lastOrders: any[];
  userOrderProductCounts: HomeOrderCountRow[];
  allInventoryRows: any[];
  storeCategoryRelations: any[];
  productCategories: any[];
  topSectionOrderRows: HomeOrderCountRow[];
  storeOrderRows: any[];
}

/**
 * Home screen API operations.
 * Keeps all Supabase reads for the customer home feed in the shared API layer.
 */
export function createHomeAPI(supabase: SupabaseClient) {
  return {
    async getHomeData(options?: {
      customerId?: string;
    }): Promise<ApiResult<HomeDataPayload>> {
      try {
        const [
          storesResult,
          storeCategoriesResult,
          allInventoryResult,
          storeCategoryRelationsResult,
          productCategoriesResult,
        ] = await Promise.all([
          supabase
            .from("stores")
            .select("*, store_category_relations(category_id)")
            .eq("is_active", true),
          supabase.from("store_categories").select("*"),
          supabase
            .from("inventory_items")
            .select(
              `
                id, price, store_id, product_id, current_stock,
                products (id, name, image_url, category_id)
              `,
            )
            .gt("current_stock", 0)
            .limit(2000),
          supabase
            .from("store_category_relations")
            .select("store_id, category_id"),
          supabase.from("product_categories").select("id, name"),
        ]);

        if (storesResult.error) {
          throw storesResult.error;
        }
        if (storeCategoriesResult.error) {
          throw storeCategoriesResult.error;
        }
        if (allInventoryResult.error) {
          throw allInventoryResult.error;
        }
        if (storeCategoryRelationsResult.error) {
          throw storeCategoryRelationsResult.error;
        }
        if (productCategoriesResult.error) {
          throw productCategoriesResult.error;
        }

        const stores = storesResult.data || [];
        const allInventoryRows = allInventoryResult.data || [];

        const productIds = Array.from(
          new Set(
            allInventoryRows
              .map((row: any) => Number(row.product_id))
              .filter((value: number) => Number.isFinite(value)),
          ),
        );

        const topSectionOrderRows: HomeOrderCountRow[] = [];
        if (productIds.length > 0) {
          const { data, error } = await supabase
            .from("order_items")
            .select("product_id, quantity")
            .in("product_id", productIds);

          if (error) {
            throw error;
          }

          topSectionOrderRows.push(...((data || []) as HomeOrderCountRow[]));
        }

        const storeOrderRows: any[] = [];
        const activeStoreIds = stores
          .map((store: any) => String(store.id || ""))
          .filter((storeId: string) => storeId.length > 0);

        if (activeStoreIds.length > 0) {
          const { data, error } = await supabase
            .from("orders")
            .select("id, store_id")
            .in("store_id", activeStoreIds);

          if (error) {
            throw error;
          }

          storeOrderRows.push(...(data || []));
        }

        let lastOrders: any[] = [];
        let userOrderProductCounts: HomeOrderCountRow[] = [];

        if (options?.customerId) {
          const [ordersResult, userOrdersResult] = await Promise.all([
            supabase
              .from("orders")
              .select(
                `
                id, total_amount, status, created_at, store_id,
                store:stores (name, image_url)
              `,
              )
              .eq("customer_id", options.customerId)
              .order("created_at", { ascending: false })
              .limit(5),
            supabase
              .from("orders")
              .select("id")
              .eq("customer_id", options.customerId)
              .order("created_at", { ascending: false })
              .limit(100),
          ]);

          if (ordersResult.error) {
            throw ordersResult.error;
          }
          if (userOrdersResult.error) {
            throw userOrdersResult.error;
          }

          lastOrders = ordersResult.data || [];

          const userOrderIds = (userOrdersResult.data || [])
            .map((order: any) => String(order.id || ""))
            .filter((orderId: string) => orderId.length > 0);

          if (userOrderIds.length > 0) {
            const { data, error } = await supabase
              .from("order_items")
              .select("product_id, quantity")
              .in("order_id", userOrderIds);

            if (error) {
              throw error;
            }

            userOrderProductCounts = (data || []) as HomeOrderCountRow[];
          }
        }

        return {
          success: true,
          data: {
            stores,
            storeCategories: storeCategoriesResult.data || [],
            lastOrders,
            userOrderProductCounts,
            allInventoryRows,
            storeCategoryRelations: storeCategoryRelationsResult.data || [],
            productCategories: productCategoriesResult.data || [],
            topSectionOrderRows,
            storeOrderRows,
          },
        };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    async getOrderItemsByOrderIds(
      orderIds: string[],
    ): Promise<ApiResult<HomeOrderItemRow[]>> {
      try {
        const normalizedOrderIds = Array.from(
          new Set(
            orderIds
              .map((orderId) => String(orderId || ""))
              .filter((orderId) => orderId.length > 0),
          ),
        );

        if (normalizedOrderIds.length === 0) {
          return { success: true, data: [] };
        }

        const { data, error } = await supabase
          .from("order_items")
          .select("order_id, product_id, quantity")
          .in("order_id", normalizedOrderIds);

        if (error) {
          throw error;
        }

        return {
          success: true,
          data: (data || []) as HomeOrderItemRow[],
        };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  };
}
