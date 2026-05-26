"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/utils/supabase/client";
import { getStoreOrders, updateOrderStatus } from "@/services/orderService";
import {
  ClipboardList,
  XCircle,
  ShoppingBag,
  CreditCard,
  AlertTriangle,
  Store,
  Truck,
  PackageOpen,
  Search,
} from "lucide-react";
import { usePermission, PagePermissions } from "@/contexts/PermissionContext";
import type { Order, UpdateOrderStatusInput } from "@hopper/types";
import { OrderStatus, OrderType } from "@hopper/types";

const STATUS_FILTERS = [
  { label: "All", value: "ALL" },
  { label: "Searching Rider", value: OrderStatus.SEARCHING_RIDER },
  { label: "Assigned", value: OrderStatus.ASSIGNED },
  { label: "Pending", value: OrderStatus.PENDING },
  { label: "Confirmed", value: OrderStatus.CONFIRMED },
  { label: "Preparing", value: OrderStatus.PREPARING },
  { label: "Ready", value: OrderStatus.READY },
  { label: "Picked Up", value: OrderStatus.PICKED_UP },
  { label: "Delivered", value: OrderStatus.DELIVERED },
  { label: "Completed", value: OrderStatus.COMPLETED },
  { label: "Failed", value: OrderStatus.FAILED },
  { label: "Cancelled", value: OrderStatus.CANCELLED },
] as const;

export default function OrdersPage() {
  const { currentStore, session } = useAuth();
  const { storeId } = useParams();
  const router = useRouter();
  const { hasPermission, loading: permissionLoading } = usePermission();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [orderNoSearch, setOrderNoSearch] = useState("");

  const fetchOrders = useCallback(async () => {
    if (!currentStore) return;
    setLoading(true);
    setError(null);

    try {
      const result = await getStoreOrders(currentStore.id);

      if (result.success) {
        setOrders(result.data);
      } else {
        setError(result.error);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred";
      console.error("Unexpected error:", err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [currentStore]);

  const getNextStatusAction = (
    currentOrder: Order,
  ): { label: string; input: UpdateOrderStatusInput } | null => {
    const nowIso = new Date().toISOString();

    if (
      currentOrder.order_type === OrderType.POS ||
      currentOrder.order_type === OrderType.TAKEOUT
    ) {
      switch (currentOrder.status) {
        case OrderStatus.CONFIRMED:
          return {
            label: "Set Preparing",
            input: { status: OrderStatus.PREPARING },
          };
        case OrderStatus.PREPARING:
          return {
            label: "Set Ready",
            input: { status: OrderStatus.READY, ready_at: nowIso },
          };
        case OrderStatus.READY:
          return {
            label: "Set Completed",
            input: { status: OrderStatus.COMPLETED, completed_at: nowIso },
          };
        default:
          return null;
      }
    }

    if (currentOrder.order_type === OrderType.DELIVERY) {
      switch (currentOrder.status) {
        case OrderStatus.SEARCHING_RIDER:
          return null;
        case OrderStatus.ASSIGNED:
        case OrderStatus.PENDING:
          return {
            label: "Set Confirmed",
            input: { status: OrderStatus.CONFIRMED, confirmed_at: nowIso },
          };
        case OrderStatus.CONFIRMED:
          return {
            label: "Set Preparing",
            input: { status: OrderStatus.PREPARING },
          };
        case OrderStatus.PREPARING:
          return {
            label: "Set Ready",
            input: { status: OrderStatus.READY, ready_at: nowIso },
          };
        default:
          return null;
      }
    }

    return null;
  };

  const handleStatusUpdate = async (e: React.MouseEvent, order: Order, input: UpdateOrderStatusInput) => {
    e.stopPropagation();

    setUpdatingStatusId(order.id);

    try {
      const result = await updateOrderStatus(order.id, input, session?.user?.id);
      if (!result.success) {
        alert(result.error || "Failed to update order status");
      }
    } catch (err: any) {
      alert(err.message || "Failed to update order status");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Real-time subscription for orders
  useEffect(() => {
    if (!currentStore?.id) return;

    const channel = supabase
      .channel(`orders-page-${currentStore.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${currentStore.id}`,
        },
        (payload) => {
          setOrders((prev) => [payload.new as Order, ...prev]);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${currentStore.id}`,
        },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) =>
            prev.map((o) => (o.id === updated.id ? updated : o)),
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${currentStore.id}`,
        },
        (payload) => {
          const deleted = payload.old as { id: string };
          setOrders((prev) => prev.filter((o) => o.id !== deleted.id));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentStore?.id]);

  if (permissionLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!hasPermission("view", PagePermissions.ORDERS)) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center">
        <XCircle size={48} className="text-red-400 mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
        <p className="text-sm text-gray-500">
          You don&apos;t have permission to view orders.
        </p>
      </div>
    );
  }

  const getStatusColor = (status: OrderStatus | string) => {
    switch (status) {
      case OrderStatus.PENDING:
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case OrderStatus.CONFIRMED:
        return "bg-blue-100 text-blue-800 border-blue-200";
      case OrderStatus.PREPARING:
        return "bg-purple-100 text-purple-800 border-purple-200";
      case OrderStatus.READY:
        return "bg-orange-100 text-orange-800 border-orange-200";
      case OrderStatus.PICKED_UP:
        return "bg-indigo-100 text-indigo-800 border-indigo-200";
      case OrderStatus.DELIVERED:
        return "bg-green-100 text-green-800 border-green-200";
      case OrderStatus.COMPLETED:
        return "bg-teal-100 text-teal-800 border-teal-200";
      case OrderStatus.SEARCHING_RIDER:
        return "bg-cyan-100 text-cyan-800 border-cyan-200";
      case OrderStatus.ASSIGNED:
        return "bg-sky-100 text-sky-800 border-sky-200";
      case OrderStatus.FAILED:
        return "bg-rose-100 text-rose-800 border-rose-200";
      case OrderStatus.CANCELLED:
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getOrderTypeInfo = (orderType: OrderType) => {
    switch (orderType) {
      case OrderType.POS:
        return {
          label: "POS",
          icon: Store,
          color: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
      case OrderType.TAKEOUT:
        return {
          label: "Takeout",
          icon: PackageOpen,
          color: "bg-amber-50 text-amber-700 border-amber-200",
        };
      case OrderType.DELIVERY:
        return {
          label: "Delivery",
          icon: Truck,
          color: "bg-sky-50 text-sky-700 border-sky-200",
        };
      default:
        return {
          label: orderType,
          icon: ShoppingBag,
          color: "bg-gray-50 text-gray-700 border-gray-200",
        };
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatStatus = (status: string) => {
    return status.replace(/_/g, " ");
  };

  const normalizedSearch = orderNoSearch.trim().replace(/^#/, "");

  const filteredOrders = orders
    .filter((o) => statusFilter === "ALL" || o.status === statusFilter)
    .filter(
      (o) =>
        normalizedSearch === "" ||
        String(o.order_number).includes(normalizedSearch),
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

  return (
    <div className="max-w-[1600px] mx-auto p-6 h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pos-fade-in-up">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Orders
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Track and manage customer orders in real-time
          </p>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-800">
          <AlertTriangle size={20} />
          <div>
            <p className="font-bold text-sm">Error Loading Orders</p>
            <p className="text-xs opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* Filter / Stats Bar */}
      <div className="flex overflow-x-auto pb-2 gap-2 mb-6 no-scrollbar pos-fade-in-up pos-stagger-1">
        {STATUS_FILTERS.map((statusOption) => (
          <button
            key={statusOption.value}
            onClick={() => setStatusFilter(statusOption.value)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all border active:scale-95 ${statusFilter === statusOption.value
              ? "bg-[var(--accent)] text-white border-[var(--accent)] shadow-md shadow-[var(--accent)]/20"
              : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
          >
            {statusOption.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="mb-6 pos-fade-in-up pos-stagger-1">
        <div className="relative max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            inputMode="numeric"
            value={orderNoSearch}
            onChange={(e) => setOrderNoSearch(e.target.value)}
            placeholder="Search by Order No. (e.g. POS-***)"
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex-1 flex flex-col pos-fade-in-up pos-stagger-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Order No.
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Customer
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Total
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Payment
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <div className="inline-block w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin mb-2"></div>
                    <p className="text-gray-500 font-medium">
                      Loading orders...
                    </p>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-50 mb-4">
                      <ClipboardList size={32} className="text-gray-300" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1">
                      No orders found
                    </h3>
                    <p className="text-gray-500 text-sm">
                      {orderNoSearch.trim()
                        ? `No orders matching order number "${orderNoSearch.trim()}"`
                        : statusFilter !== "ALL"
                          ? `No orders with status "${formatStatus(statusFilter)}"`
                          : "Waiting for customers to start ordering."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const typeInfo = getOrderTypeInfo(order.order_type);
                  const TypeIcon = typeInfo.icon;
                  const isPosOrder = order.order_type === OrderType.POS;

                  return (
                    <tr
                      key={order.id}
                      onClick={() => router.push(`/${storeId}/orders/${order.id}`)}
                      className="group hover:bg-gray-50/50 transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-gray-900">
                            #{order.order_number}
                          </span>
                          <span className="text-xs text-gray-400">
                            {formatDate(order.created_at)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${typeInfo.color}`}
                        >
                          <TypeIcon size={12} />
                          {typeInfo.label}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-medium text-gray-900">
                          {isPosOrder
                            ? "Walk-in"
                            : order.order_type === OrderType.TAKEOUT
                              ? "Takeout"
                              : order.customer_id
                                ? "Customer"
                                : "Guest"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-bold text-[var(--accent)]">
                          ₱{order.total_amount.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-gray-100 px-2 py-1 rounded-lg w-fit">
                          <CreditCard size={12} />
                          {order.payment_method}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${getStatusColor(order.status)}`}
                        >
                          {formatStatus(order.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {(() => {
                          const action = getNextStatusAction(order);
                          const isUpdating = updatingStatusId === order.id;
                          const canCancel =
                            order.status !== OrderStatus.CANCELLED &&
                            order.status !== OrderStatus.COMPLETED &&
                            order.status !== OrderStatus.FAILED;

                          return (
                            <div className="flex justify-end items-center gap-2">
                              {action && (
                                <button
                                  type="button"
                                  onClick={(e) => handleStatusUpdate(e, order, action.input)}
                                  disabled={isUpdating}
                                  className="px-3 py-1.5 bg-[var(--accent)] text-white rounded-lg font-semibold text-xs hover:opacity-90 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  {isUpdating && (!action || action.input.status !== OrderStatus.CANCELLED) ? "Updating..." : action.label}
                                </button>
                              )}
                              {canCancel && (
                                <button
                                  type="button"
                                  onClick={(e) => handleStatusUpdate(e, order, { status: OrderStatus.CANCELLED })}
                                  disabled={isUpdating}
                                  className="px-3 py-1.5 bg-white text-red-600 border border-red-200 rounded-lg font-semibold text-xs hover:bg-red-50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
