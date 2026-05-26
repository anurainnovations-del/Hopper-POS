"use client";

import OrderCartIcon from "@/components/icons/OrderCartIcon";
import { useCart } from "../context/CartContext";

function formatCurrency(amount: number) {
    return `₱${amount.toFixed(2)}`;
}

interface MobileFloatingCartProps {
    onOpen: () => void;
}

export default function MobileFloatingCart({ onOpen }: MobileFloatingCartProps) {
    const { cart, subtotal } = useCart();

    return (
        <button
            onClick={onOpen}
            className="flex xl:hidden justify-between items-center fixed bottom-6 left-0 right-0 mx-6 z-40 px-4 py-3 bg-[var(--accent)] text-[var(--primary)] rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all font-medium text-sm gap-3"
        >
            <div className="flex-1 flex justify-between items-center">
                <span className="text-sm">
                    {cart.length === 0
                        ? "No Items Selected"
                        : `${cart.length} item${cart.length !== 1 ? "s" : ""}`}
                </span>
                <span className="font-medium text-sm">{formatCurrency(subtotal)}</span>
            </div>
            <div className="rounded-full bg-white p-2 flex items-center justify-center">
                <div className="scale-75">
                    <OrderCartIcon />
                </div>
            </div>
        </button>
    );
}
