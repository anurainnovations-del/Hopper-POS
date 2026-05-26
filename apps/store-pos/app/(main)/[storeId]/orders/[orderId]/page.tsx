"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";

import { getOrderById, updateOrderStatus } from "@/services/orderService";
import { useAuth } from "@/contexts/AuthContext";
import { usePermission } from "@/contexts/PermissionContext";
import {
  ArrowLeft,
  Package,
  CreditCard,
  Clock,
  User,
  Store,
  Truck,
  MapPin,
  FileText,
  XCircle,
  ShoppingBag,
  Hash,
} from "lucide-react";
import type { OrderWithDetails, UpdateOrderStatusInput } from "@hopper/types";
import { OrderStatus, OrderType } from "@hopper/types";
import { handleError } from "@hopper/api";

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { session } = useAuth();
  const { hasPermission, loading: permissionLoading } = usePermission();
  const [order, setOrder] = useState<OrderWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const orderId = params.orderId as string;
  const storeId = params.storeId as string;

  useEffect(() => {
    if (!orderId) return;

    const fetchOrder = async () => {
      setLoading(true);
      setError(null);

      try {
        const result = await getOrderById(orderId);
        if (result.success) {
          setOrder(result.data);
        } else {
          setError(result.error);
        }
      } catch (err) {
        const error = handleError(err);
        setError(error.message || "Failed to load order details");
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [orderId]);

  const getStatusColor = (status: OrderStatus | string) => {
    switch (status) {
      case OrderStatus.SEARCHING_RIDER:
        return "bg-cyan-100 text-cyan-800 border-cyan-200";
      case OrderStatus.ASSIGNED:
        return "bg-sky-100 text-sky-800 border-sky-200";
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
          label: "POS (Walk-in)",
          icon: Store,
          color: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
      case OrderType.TAKEOUT:
        return {
          label: "Takeout",
          icon: ShoppingBag,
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

  const getNextStatusAction = (
    currentOrder: OrderWithDetails,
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

  const handleStatusUpdate = async (input: UpdateOrderStatusInput) => {
    if (!order) return;

    setUpdatingStatus(true);
    setActionError(null);

    try {
      const result = await updateOrderStatus(
        order.id,
        input,
        session?.user?.id,
      );
      if (!result.success) {
        setActionError(result.error || "Failed to update order status");
        return;
      }

      setOrder((prev) =>
        prev ? { ...prev, ...result.data } : (result.data as OrderWithDetails),
      );
    } catch (err) {
      const parsed = handleError(err);
      setActionError(parsed.message || "Failed to update order status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatCurrency = (amount: number) => `₱${amount.toFixed(2)}`;
  const formatStatus = (status: string) => status.replace(/_/g, " ");

  if (!hasPermission("view", "ORDERS")) {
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
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Loading order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-6">
        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4">
          <XCircle size={32} className="text-red-400" />
        </div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">
          Order not found
        </h2>
        <p className="text-sm text-gray-500 mb-4">
          {error || "This order could not be loaded."}
        </p>
        <button
          onClick={() => router.push(`/${storeId}/orders`)}
          className="px-4 py-2 bg-[var(--accent)] text-white rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity"
        >
          Back to Orders
        </button>
      </div>
    );
  }

  const typeInfo = getOrderTypeInfo(order.order_type);
  const TypeIcon = typeInfo.icon;
  const isInStoreOrder =
    order.order_type === OrderType.POS ||
    order.order_type === OrderType.TAKEOUT;
  const nextAction = getNextStatusAction(order);
  const canEditOrders = hasPermission('edit', 'ORDERS');
  const canCancel =
    order.status !== OrderStatus.CANCELLED &&
    order.status !== OrderStatus.COMPLETED &&
    order.status !== OrderStatus.FAILED;

  if (permissionLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto p-6 h-full overflow-y-auto">
      {/* Back Button & Header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => router.push(`/${storeId}/orders`)}
          className="flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft size={18} className="text-gray-600" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Order #{order.order_number}
            </h1>
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${getStatusColor(order.status)}`}
            >
              {formatStatus(order.status)}
            </span>
          </div>
          <p className="text-gray-500 text-sm mt-0.5">
            {formatDate(order.created_at)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column — Items */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Items Card */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <Package size={18} className="text-[var(--accent)]" />
              <h2 className="font-bold text-gray-900">
                Order Items
                <span className="ml-2 text-sm font-normal text-gray-400">
                  ({order.items?.length || 0} item
                  {(order.items?.length || 0) !== 1 ? "s" : ""})
                </span>
              </h2>
            </div>

            <div className="divide-y divide-gray-100">
              {order.items && order.items.length > 0 ? (
                order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 px-6 py-4"
                  >
                    {/* Product Image Placeholder */}
                    <div className="flex-none w-14 h-14 bg-gray-50 rounded-xl flex items-center justify-center text-gray-300 border border-gray-100 relative overflow-hidden">
                      {item.product?.image_url ? (
                        <Image
                          src={item.product.image_url}
                          alt={item.product.name}
                          fill
                          sizes="56px"
                          className="object-cover rounded-xl"
                        />
                      ) : (
                        <Image
                          src="/logo_placeholder.svg"
                          alt="placeholder"
                          fill
                          sizes="56px"
                          className="object-contain p-2 opacity-30"
                        />
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">
                        {item.product?.name || `Product #${item.product_id}`}
                      </p>
                      {item.modifiers && item.modifiers.length > 0 && (
                        <div className="flex flex-col gap-0.5 mt-0.5 mb-1">
                          {item.modifiers.map((mod: any, idx: number) => (
                            <span key={idx} className="text-[10px] text-gray-400 italic">
                              + {mod.modifier?.name || 'Unknown'} ({mod.price_at_time > 0 ? '+' : ''}₱{Number(mod.price_at_time).toFixed(2)})
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-sm text-gray-400">
                        {formatCurrency(item.unit_price + (item.modifiers || []).reduce((s: number, m: any) => s + Number(m.price_at_time || 0), 0))} × {item.quantity}
                      </p>
                    </div>

                    {/* Subtotal */}
                    <div className="text-right">
                      <p className="font-bold text-gray-900">
                        {formatCurrency(item.subtotal)}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-6 py-12 text-center">
                  <ShoppingBag
                    size={24}
                    className="text-gray-300 mx-auto mb-2"
                  />
                  <p className="text-gray-400 text-sm">
                    No items in this order
                  </p>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="border-t border-gray-200 bg-gray-50/50 px-6 py-4 space-y-2">
              <div className="flex justify-between text-sm text-gray-500">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              {order.delivery_fee > 0 && (
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Delivery Fee</span>
                  <span>{formatCurrency(order.delivery_fee)}</span>
                </div>
              )}
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(order.discount_amount)}</span>
                </div>
              )}
              {order.tax_amount > 0 && (
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Tax</span>
                  <span>{formatCurrency(order.tax_amount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t border-gray-200">
                <span>Total</span>
                <span className="text-[var(--accent)]">
                  {formatCurrency(order.total_amount)}
                </span>
              </div>
              {order.amount_tendered != null && order.amount_tendered > 0 && (
                <>
                  <div className="flex justify-between text-sm text-gray-500 pt-2">
                    <span>Amount Tendered</span>
                    <span>{formatCurrency(Number(order.amount_tendered))}</span>
                  </div>
                  <div className="flex justify-between text-sm text-gray-500">
                    <span>Change</span>
                    <span>{formatCurrency(Number(order.change_amount || 0))}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Column — Info Cards */}
        <div className="space-y-6">
          {/* Order Info Card */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <Hash size={18} className="text-[var(--accent)]" />
              <h3 className="font-bold text-gray-900 text-sm">Order Info</h3>
            </div>
            <div className="px-5 py-4 space-y-4">
              {/* Order Type */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Type</span>
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${typeInfo.color}`}
                >
                  <TypeIcon size={12} />
                  {typeInfo.label}
                </div>
              </div>
              {/* Payment Method */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Payment</span>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 bg-gray-100 px-2.5 py-1 rounded-lg">
                  <CreditCard size={12} />
                  {order.payment_method}
                </div>
              </div>
              {/* Status */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Status</span>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${getStatusColor(order.status)}`}
                >
                  {formatStatus(order.status)}
                </span>
              </div>
              <div className="pt-1 space-y-2">
                {nextAction ? (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(nextAction.input)}
                    disabled={updatingStatus || !canEditOrders}
                    className={`w-full px-3 py-2.5 bg-[var(--accent)] text-white rounded-xl font-semibold text-sm transition-opacity ${!canEditOrders ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'} disabled:opacity-60 disabled:cursor-not-allowed`}
                  >
                    {updatingStatus ? "Updating..." : nextAction.label}
                  </button>
                ) : (
                  <p className="text-xs text-gray-400">
                    No next status action available.
                  </p>
                )}
                {canCancel && (
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusUpdate({ status: OrderStatus.CANCELLED })
                    }
                    disabled={updatingStatus || !canEditOrders}
                    className={`w-full px-3 py-2.5 bg-white text-red-600 border border-red-200 rounded-xl font-semibold text-sm transition-colors ${!canEditOrders ? 'opacity-50 cursor-not-allowed' : 'hover:bg-red-50'} disabled:opacity-60 disabled:cursor-not-allowed`}
                  >
                    Cancel Order
                  </button>
                )}
                {actionError && (
                  <p className="text-xs text-red-500">{actionError}</p>
                )}
              </div>
            </div>
          </div>

          {/* Customer Info Card */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <User size={18} className="text-[var(--accent)]" />
              <h3 className="font-bold text-gray-900 text-sm">Customer</h3>
            </div>
            <div className="px-5 py-4 space-y-3">
              {isInStoreOrder ? (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
                    <Store size={18} className="text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">
                      Walk-in Customer
                    </p>
                    <p className="text-xs text-gray-400">POS Transaction</p>
                  </div>
                </div>
              ) : order.customer ? (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
                    <User size={18} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">
                      {order.customer.full_name || "Unknown"}
                    </p>
                    <p className="text-xs text-gray-400">
                      {order.customer.phone || "No contact info"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center">
                    <User size={18} className="text-gray-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">Guest</p>
                    <p className="text-xs text-gray-400">No account</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Timeline Card */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <Clock size={18} className="text-[var(--accent)]" />
              <h3 className="font-bold text-gray-900 text-sm">Timeline</h3>
            </div>
            <div className="px-5 py-4">
              <div className="space-y-3">
                <TimelineRow label="Created" date={order.created_at} active />
                <TimelineRow label="Confirmed" date={order.confirmed_at} />
                <TimelineRow label="Ready" date={order.ready_at} />
                {!isInStoreOrder && (
                  <>
                    <TimelineRow label="Picked up" date={order.picked_up_at} />
                    <TimelineRow label="Delivered" date={order.delivered_at} />
                  </>
                )}
                <TimelineRow label="Completed" date={order.completed_at} />
              </div>
            </div>
          </div>

          {/* Delivery Info (only for delivery orders) */}
          {!isInStoreOrder && order.delivery_address && (
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <MapPin size={18} className="text-[var(--accent)]" />
                <h3 className="font-bold text-gray-900 text-sm">
                  Delivery Address
                </h3>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-gray-700 leading-relaxed">
                  {[
                    order.delivery_address.street,
                    order.delivery_address.barangay,
                    order.delivery_address.city,
                    order.delivery_address.province,
                    order.delivery_address.postal_code,
                  ]
                    .filter(Boolean)
                    .join(", ") ||
                    order.delivery_address.full_address ||
                    "No address provided"}
                </p>
                {order.delivery_notes && (
                  <div className="mt-3 flex items-start gap-2 text-sm text-gray-500">
                    <FileText size={14} className="flex-none mt-0.5" />
                    <span>{order.delivery_notes}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notes for POS */}
          {isInStoreOrder && order.delivery_notes && (
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <FileText size={18} className="text-[var(--accent)]" />
                <h3 className="font-bold text-gray-900 text-sm">Notes</h3>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-gray-700">{order.delivery_notes}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TimelineRow({
  label,
  date,
}: {
  label: string;
  date: string | null;
  active?: boolean;
}) {
  const completed = !!date;
  return (
    <div className="flex items-center gap-3">
      <div
        className={`w-2.5 h-2.5 rounded-full flex-none ${completed ? "bg-[var(--accent)]" : "bg-gray-200"}`}
      />
      <div className="flex-1 flex items-center justify-between">
        <span
          className={`text-sm ${completed ? "text-gray-900 font-medium" : "text-gray-400"}`}
        >
          {label}
        </span>
        <span className="text-xs text-gray-400">
          {date
            ? new Date(date).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "—"}
        </span>
      </div>
    </div>
  );
}
