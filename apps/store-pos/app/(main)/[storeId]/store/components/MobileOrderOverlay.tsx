"use client";

import { useState } from "react";
import Image from "next/image";
import MinusIcon from "@/components/icons/MinusIcon";
import PlusIcon from "@/components/icons/PlusIcon";
import EmptyOrderIllustration from "@/components/illustrations/EmptyOrder";
import { useCart } from "../context/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { createPosOrder } from "@/services/orderService";
import { PaymentMethod } from "@hopper/types";
import { Loader2, AlertTriangle, ShoppingBag, Trash2, UtensilsCrossed, PackageOpen } from "lucide-react";
import ReceiptModal from "@/components/ReceiptModal";
import type { ReceiptData } from "@/components/ReceiptModal";

function formatCurrency(amount: number) {
    return `₱${amount.toFixed(2)}`;
}

interface MobileOrderOverlayProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function MobileOrderOverlay({ isOpen, onClose }: MobileOrderOverlayProps) {
    const { cart, updateQuantity, clearCart, subtotal, total, notifyOrderPlaced, setOrderToast, lastUpdatedItemId, setEditingItem, getAvailableStock } = useCart();
    const { currentStore, profile } = useAuth();
    const [placing, setPlacing] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [receipt, setReceipt] = useState<ReceiptData | null>(null);
    const [orderType, setOrderType] = useState<'POS' | 'TAKEOUT'>('POS');
    const [amountTendered, setAmountTendered] = useState('');

    const handlePlaceOrder = async () => {
        if (!currentStore || !profile || cart.length === 0) return;

        setShowConfirm(false);
        setPlacing(true);

        // Capture cart items before clearing
        const orderItems = cart.map(item => {
            const modDelta = (item.selectedModifiers ?? []).reduce((s, m) => s + m.price_delta, 0);
            return {
                name: item.name + (item.selectedModifiers?.length ? ` (${item.selectedModifiers.map(m => m.name).join(', ')})` : ''),
                quantity: item.quantity,
                unit_price: item.price + modDelta,
                subtotal: (item.price + modDelta) * item.quantity,
            };
        });
        const orderSubtotal = subtotal;
        const orderTotal = total;

        try {
            const result = await createPosOrder({
                store_id: currentStore.id,
                created_by: profile.id,
                payment_method: PaymentMethod.CASH,
                order_type: orderType,
                amount_tendered: parseFloat(amountTendered || '0'),
                change_amount: Math.max(0, parseFloat(amountTendered || '0') - orderTotal),
                items: cart.map((item) => ({
                    product_id: item.id,
                    quantity: item.quantity,
                    unit_price: item.price,
                    modifiers: item.selectedModifiers?.map(m => ({
                        modifier_id: m.id,
                        name: m.name,
                        price_delta: m.price_delta,
                    })),
                })),
            });

            if (result.success) {
                clearCart();
                notifyOrderPlaced();
                onClose();

                const now = new Date();
                setReceipt({
                    orderNumber: result.data?.order_number || '',
                    date: now.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }),
                    time: now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }),
                    paymentMethod: 'Cash',
                    orderType: orderType === 'TAKEOUT' ? 'Takeout' : 'Dine-in',
                    items: orderItems,
                    subtotal: orderSubtotal,
                    discount: 0,
                    tax: 0,
                    total: orderTotal,
                    amountTendered: parseFloat(amountTendered || '0'),
                    changeAmount: Math.max(0, parseFloat(amountTendered || '0') - orderTotal),
                    storeName: currentStore.name || 'Store',
                    storeAddress: currentStore.address || '',
                });
            } else {
                setOrderToast({ type: 'error', message: result.error || 'Failed to place order' });
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'An unexpected error occurred';
            setOrderToast({ type: 'error', message });
        } finally {
            setPlacing(false);
        }
    };

    const handleClearCart = () => {
        clearCart();
        setShowClearConfirm(false);
        setOrderType('POS');
    };

    if (!isOpen && !receipt) return null;

    return (
        <>
            <div className="fixed inset-0 z-50 xl:hidden pos-overlay-in">
                <div
                    className="absolute inset-0 bg-black/50"
                    onClick={onClose}
                />
                <div className="absolute top-0 right-0 bottom-0 w-full bg-[var(--primary)] flex flex-col shadow-2xl pos-slide-in-right">
                    {/* Header */}
                    <div className="flex-shrink-0 flex items-center justify-between p-4 border-b-2 border-[var(--accent)]">
                        <h2 className="text-xl font-bold text-[var(--secondary)]">
                            Current Order
                        </h2>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 flex items-center justify-center bg-[var(--light-accent)] rounded-full hover:bg-[var(--accent)] transition-all"
                        >
                            <svg className="w-6 h-6 text-[var(--secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    {/* Order Type Toggle */}
                    <div className="px-4 py-2 border-b border-gray-100">
                        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                            <button
                                onClick={() => setOrderType('POS')}
                                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold transition-all ${orderType === 'POS' ? 'bg-white shadow-sm text-[var(--accent)]' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                <UtensilsCrossed size={13} />
                                Dine-in
                            </button>
                            <button
                                onClick={() => setOrderType('TAKEOUT')}
                                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold transition-all ${orderType === 'TAKEOUT' ? 'bg-white shadow-sm text-amber-600' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                <PackageOpen size={13} />
                                Takeout
                            </button>
                        </div>
                    </div>

                    {/* Cart items */}
                    <div className="flex-1 overflow-y-auto px-3 p-6">
                        {cart.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full py-12">
                                <div className="w-[150px] h-[120px] flex items-center justify-center mb-4 opacity-40">
                                    <EmptyOrderIllustration />
                                </div>
                                <h3 className="text-lg font-medium text-[var(--secondary)] mb-2 select-none">
                                    Order List is Empty
                                </h3>
                                <p className="text-[var(--secondary)] w-[300px] opacity-70 text-center max-w-sm text-sm leading-relaxed select-none">
                                    Add items from the menu to start building your order.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-0">
                                {cart.map((item, index) => {
                                    const availableStock = getAvailableStock(item.id, item.baseStock, item.recipe);
                                    return (
                                        <div
                                            key={item.cartKey}
                                            className={`flex flex-col gap-2 w-full py-3 border-b border-dashed border-[var(--secondary)]/10 bg-white transition-all duration-300 ${lastUpdatedItemId === item.cartKey ? 'pos-item-pop' : ''}`}
                                        >
                                            <div className="flex flex-row items-center gap-3 w-full">
                                                {/* Compact Image */}
                                                <div className="flex-none w-16 h-16 bg-[#F7F7F7] rounded-xl flex items-center justify-center text-gray-300 relative overflow-hidden shadow-sm">
                                                    {item.imgUrl ? (
                                                        <Image src={item.imgUrl} alt={item.name} fill className="object-cover" />
                                                    ) : (
                                                        <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                                                            <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                                                        </svg>
                                                    )}
                                                </div>

                                                {/* Main Info */}
                                                <div className="flex flex-col flex-grow min-w-0">
                                                    <div className="flex items-start justify-between w-full">
                                                        <span className="font-bold text-[15px] text-[var(--secondary)] truncate pr-2">
                                                            {item.name}
                                                        </span>
                                                        <span className="font-bold text-[15px] text-[var(--secondary)]">
                                                            {formatCurrency((item.price + (item.selectedModifiers ?? []).reduce((s, m) => s + m.price_delta, 0)) * item.quantity)}
                                                        </span>
                                                    </div>

                                                    {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                                                        <div className="flex flex-wrap gap-x-2 mt-0.5 leading-tight">
                                                            {item.selectedModifiers.map((m, idx) => (
                                                                <span key={idx} className="text-[11px] text-gray-500 font-medium">
                                                                    • {m.name}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Action Row - Highly Touch Friendly */}
                                            <div className="flex items-center justify-between w-full mt-1">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setEditingItem(item); }}
                                                        className="flex items-center gap-1.5 px-3 py-2 bg-[var(--light-accent)] text-[var(--accent)] rounded-lg hover:bg-[var(--accent)] hover:text-white transition-all active:scale-95"
                                                    >
                                                        <span className="text-[12px] font-bold uppercase tracking-wider">Modify</span>
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); updateQuantity(item.cartKey, -item.quantity); }}
                                                        className="p-2 text-red-100 bg-red-500 rounded-lg hover:bg-red-600 transition-all active:scale-95 shadow-sm"
                                                        title="Remove Item"
                                                    >
                                                        <Trash2 size={18} className="text-white" />
                                                    </button>
                                                </div>

                                                {/* Quantity Controls - Larger Pills */}
                                                <div className="flex flex-row items-center gap-3 px-3 py-1.5 bg-[#F9F9F9] rounded-xl border border-gray-100">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); updateQuantity(item.cartKey, -1); }}
                                                        className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 rounded-lg shadow-sm active:scale-90 hover:border-[var(--accent)] transition-all"
                                                    >
                                                        <MinusIcon />
                                                    </button>
                                                    <span className="font-black text-sm w-5 text-center text-[var(--secondary)]">
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        disabled={availableStock <= 0}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (availableStock > 0) updateQuantity(item.cartKey, 1);
                                                        }}
                                                        className={`w-8 h-8 flex items-center justify-center border rounded-lg shadow-sm active:scale-90 transition-all ${availableStock <= 0 ? 'bg-gray-50 border-gray-100 text-gray-300' : 'bg-white border-gray-200 hover:border-[var(--accent)]'}`}
                                                    >
                                                        <PlusIcon />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Mobile order summary */}
                    <div className="flex-shrink-0 border-t-2 border-[var(--accent)] pb-4">
                        <div className="flex justify-between h-[39px] text-[var(--secondary)] text-[14px] font-medium px-3 py-[6px] items-end">
                            <span>Subtotal</span>
                            <span>{formatCurrency(subtotal)}</span>
                        </div>
                        <div className="flex justify-between h-[33px] text-[var(--secondary)] text-[14px] font-medium px-3 py-[6px]">
                            <span>Discount</span>
                            <span>-{formatCurrency(0)}</span>
                        </div>
                        <div className="border-t border-dashed border-[var(--accent)]">
                            <div className="flex justify-between font-semibold text-lg h-[62px] p-3 items-center">
                                <span>Total</span>
                                <span>{formatCurrency(total)}</span>
                            </div>
                            <div className="px-3 pb-3 flex gap-2">
                                {cart.length > 0 && (
                                    <button
                                        onClick={() => setShowClearConfirm(true)}
                                        className="flex-1 py-4 font-black text-[14px] text-[var(--error)] bg-white border-2 border-[var(--error)] rounded-lg hover:bg-[var(--error)] hover:text-white transition-all"
                                    >
                                        CLEAR CART
                                    </button>
                                )}
                                <button
                                    disabled={cart.length === 0 || placing}
                                    onClick={() => {
                                        setAmountTendered('');
                                        setShowConfirm(true);
                                    }}
                                    className={`flex-1 py-4 font-black text-[14px] rounded-lg transition-all flex items-center justify-center gap-2 ${cart.length === 0 || placing
                                        ? "bg-gray-300 text-[var(--primary)] cursor-not-allowed"
                                        : "bg-[var(--accent)] text-[var(--primary)] hover:bg-[var(--accent)]/80 cursor-pointer"
                                        }`}
                                >
                                    {placing ? (
                                        <>
                                            <Loader2 size={18} className="animate-spin" />
                                            PLACING...
                                        </>
                                    ) : cart.length === 0 ? (
                                        "ADD ITEMS"
                                    ) : (
                                        "PLACE ORDER"
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Confirmation Modal */}
            {showConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center pos-overlay-in">
                    <div className="absolute inset-0 bg-black/60" onClick={() => setShowConfirm(false)} />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-[400px] max-w-[90vw] overflow-hidden pos-modal-in">
                        {/* Header */}
                        <div className="px-6 pt-6 pb-4 text-center">
                            <div className="w-14 h-14 rounded-full bg-[var(--accent)]/10 flex items-center justify-center mx-auto mb-3">
                                <ShoppingBag size={28} className="text-[var(--accent)]" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900">Confirm Order</h3>
                            <p className="text-sm text-gray-500 mt-1">Review your order before placing</p>
                        </div>

                        {/* Items Summary */}
                        <div className="px-6 max-h-[200px] overflow-y-auto">
                            <div className="space-y-2">
                                {cart.map((item) => {
                                    const linePrice = item.price + (item.selectedModifiers ?? []).reduce((s, m) => s + m.price_delta, 0);
                                    return (
                                        <div key={item.cartKey} className="flex justify-between items-center text-sm py-1.5">
                                            <div className="truncate mr-3">
                                                <span className="text-gray-700">{item.name}</span>
                                                <span className="text-gray-400"> ×{item.quantity}</span>
                                                {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                                                    <p className="text-[10px] text-gray-400">{item.selectedModifiers.map(m => m.name).join(', ')}</p>
                                                )}
                                            </div>
                                            <span className="font-semibold text-gray-900 whitespace-nowrap">
                                                {formatCurrency(linePrice * item.quantity)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Total & Payment Input */}
                        <div className="mx-6 mt-3 pt-3 border-t border-gray-200 space-y-3">
                            <div className="flex justify-between items-center">
                                <span className="font-bold text-gray-900">Total</span>
                                <span className="font-bold text-xl text-[var(--accent)]">{formatCurrency(total)}</span>
                            </div>

                            {/* Tendered Input block */}
                            <div className="bg-gray-50 p-3 flex flex-col gap-2 border border-gray-200 rounded-xl">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-semibold text-gray-700">Amount Tendered</span>
                                    <div className="relative w-32">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₱</span>
                                        <input
                                            type="number"
                                            value={amountTendered}
                                            onChange={(e) => setAmountTendered(e.target.value)}
                                            className="w-full pl-8 pr-3 py-1.5 text-right font-bold text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
                                            placeholder="0.00"
                                            min={total.toString()}
                                            step="0.01"
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-between items-center border-t border-gray-200 pt-2">
                                    <span className="text-sm font-bold text-gray-700">Change</span>
                                    <span className={`font-bold ${parseFloat(amountTendered || '0') >= total ? 'text-green-600' : 'text-red-500'}`}>
                                        {amountTendered ? formatCurrency(Math.max(0, parseFloat(amountTendered) - total)) : '₱0.00'}
                                    </span>
                                </div>
                            </div>
                            
                            <div className="text-xs text-[var(--accent)] font-medium flex items-center justify-end gap-1.5 w-full">
                                {orderType === 'TAKEOUT' ? <PackageOpen size={12} /> : <UtensilsCrossed size={12} />}
                                {orderType === 'TAKEOUT' ? 'Takeout Order' : 'Dine-in Order'} (Cash)
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 p-6 pt-4">
                            <button
                                onClick={() => setShowConfirm(false)}
                                className="flex-1 py-3 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handlePlaceOrder}
                                disabled={placing || (!amountTendered && total > 0) || parseFloat(amountTendered || '0') < total}
                                className="flex-1 py-3 px-4 bg-[var(--accent)] text-white rounded-xl font-semibold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {placing ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Placing...
                                    </>
                                ) : (
                                    'Confirm Order'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Clear Cart Confirmation Modal */}
            {showClearConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center pos-overlay-in">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setShowClearConfirm(false)} />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-[360px] max-w-[90vw] overflow-hidden pos-modal-in">
                        <div className="px-6 pt-6 pb-4 text-center">
                            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
                                <Trash2 size={24} className="text-red-500" />
                            </div>
                            <h3 className="text-lg font-bold text-gray-900">Clear Cart?</h3>
                            <p className="text-sm text-gray-500 mt-1">
                                This will remove all {cart.length} item{cart.length !== 1 ? 's' : ''} from your current order.
                            </p>
                        </div>
                        <div className="flex gap-3 p-6 pt-2">
                            <button
                                onClick={() => setShowClearConfirm(false)}
                                className="flex-1 py-2.5 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all cursor-pointer"
                            >
                                Keep Items
                            </button>
                            <button
                                onClick={handleClearCart}
                                className="flex-1 py-2.5 px-4 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-all cursor-pointer"
                            >
                                Clear All
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Receipt Modal */}
            {receipt && (
                <ReceiptModal
                    receipt={receipt}
                    onClose={() => {
                        setReceipt(null);
                        setOrderToast({ type: 'success', message: `Order ${receipt.orderNumber} placed successfully!` });
                    }}
                />
            )}
        </>
    );
}
