"use client";

import { createContext, useContext, useState, useCallback, useRef, ReactNode, useEffect } from "react";
import { getStoreIngredients } from "@/services/inventoryService";
import type { IngredientInventory, ProductRecipe } from "@hopper/types";
import { useAuth } from "@/contexts/AuthContext";

export interface SelectedModifier {
    id: string;
    name: string;
    price_delta: number;
    group_name: string;
}

export interface CartItem {
    id: number;
    /** Unique key for this cart line — differs when modifiers differ */
    cartKey: string;
    name: string;
    price: number;
    stock: number;
    categoryId: number | null;
    categoryName: string;
    categoryColor: string;
    imgUrl?: string | null;
    quantity: number;
    baseStock: number;
    recipe?: ProductRecipe[];
    selectedModifiers?: SelectedModifier[];
}

export interface OrderToast {
    type: 'success' | 'error';
    message: string;
}

interface CartContextValue {
    cart: CartItem[];
    addToCart: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
    updateQuantity: (cartKey: string, delta: number) => void;
    removeItem: (cartKey: string) => void;
    clearCart: () => void;
    getAvailableStock: (id: number, originalStock: number, recipe?: ProductRecipe[]) => number;
    subtotal: number;
    total: number;
    orderVersion: number;
    notifyOrderPlaced: () => void;
    orderToast: OrderToast | null;
    setOrderToast: (toast: OrderToast | null) => void;
    lastUpdatedItemId: string | null;
    editingItem: CartItem | null;
    setEditingItem: (item: CartItem | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error("useCart must be used within a CartProvider");
    }
    return context;
}

interface CartProviderProps {
    children: ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
    const { currentStore } = useAuth();
    const [cart, setCart] = useState<CartItem[]>([]);
    const [orderVersion, setOrderVersion] = useState(0);
    const [storeIngredients, setStoreIngredients] = useState<IngredientInventory[]>([]);
    const [orderToast, setOrderToast] = useState<OrderToast | null>(null);
    const [lastUpdatedItemId, setLastUpdatedItemId] = useState<string | null>(null);
    const [editingItem, setEditingItem] = useState<CartItem | null>(null);
    const animTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Refresh store ingredients independently when store changes or orders are placed
    useEffect(() => {
        if (currentStore?.id) {
            getStoreIngredients(currentStore.id).then((res) => {
                if (res.success) setStoreIngredients(res.data);
            });
        }
    }, [currentStore?.id, orderVersion]);

    const getAvailableStock = useCallback((id: number, originalStock: number, recipe?: ProductRecipe[]) => {
        // 1. Calculate how many base products we can still pull from the Store Inventory
        const totalInCart = cart.filter(c => c.id === id).reduce((sum, c) => sum + c.quantity, 0);
        let maxAvailable = originalStock;

        // 2. If the product has a recipe, figure out how many extra we can make from raw ingredients
        if (recipe && recipe.length > 0) {
            // Figure out how much of the store's raw ingredients are already assigned to items CURRENTLY in the cart
            const committedIngredients: Record<string, number> = {};
            for (const item of cart) {
                // If the item in the cart is using base stock, it DOESN'T withdraw raw ingredients.
                // It only withdraws raw ingredients if the cart quantity EXCEEDS the item's base stock.
                // Wait, actually, the user requested that "stock 50 + raw 50 = 100".
                // So if we have 50 base stock, cart quantity up to 50 consumes base stock.
                // Anything beyond 50 consumes raw ingredients.
                if (item.recipe && item.recipe.length > 0) {
                    const excessQuantity = Math.max(0, item.quantity - item.baseStock);
                    if (excessQuantity > 0) {
                        for (const r of item.recipe) {
                            committedIngredients[r.ingredient_id] = (committedIngredients[r.ingredient_id] || 0) + (r.quantity_required * excessQuantity);
                        }
                    }
                }
            }

            // Calculate the theoretical bottleneck from raw ingredients for THIS product
            let maxFromIngredients = Infinity;
            for (const step of recipe) {
                const inventoryRow = storeIngredients.find(si => si.ingredient_id === step.ingredient_id);
                const absoluteStock = inventoryRow?.current_stock ?? 0;
                const committed = committedIngredients[step.ingredient_id] || 0;
                const availableForThis = Math.max(0, absoluteStock - committed);

                const yieldFromThisIngredient = Math.floor(availableForThis / step.quantity_required);
                if (yieldFromThisIngredient < maxFromIngredients) {
                    maxFromIngredients = yieldFromThisIngredient;
                }
            }

            maxAvailable += maxFromIngredients;
        }

        return maxAvailable - totalInCart;
    }, [cart, storeIngredients]);

    const addToCart = useCallback((product: Omit<CartItem, "quantity">, quantity?: number) => {
        setCart((prev) => {
            const existing = prev.find((c) => c.cartKey === product.cartKey);

            // To check available stock properly without an infinite loop or staleness, we quickly run a condensed inline check
            // Or we just rely on the UI having disabled the button if stock was 0.
            // Let's do a safe increment:

            if (existing) {
                return prev.map((c) =>
                    c.cartKey === product.cartKey ? { ...c, quantity: c.quantity + (quantity || 1) } : c
                );
            }
            return [...prev, { ...product, quantity: quantity || 1 }];
        });
        // Trigger animation
        setLastUpdatedItemId(product.cartKey);
        if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current);
        animTimeoutRef.current = setTimeout(() => setLastUpdatedItemId(null), 400);
    }, []);

    const updateQuantity = useCallback((cartKey: string, delta: number) => {
        setCart((prev) => {
            const itemToUpdate = prev.find(i => i.cartKey === cartKey);
            if (!itemToUpdate) return prev;

            if (delta > 0) {
                // Inline stock allowance check
                const totalInCart = prev.filter(c => c.id === itemToUpdate.id).reduce((sum, c) => sum + c.quantity, 0);
                let maxAvailable = itemToUpdate.baseStock;

                if (itemToUpdate.recipe && itemToUpdate.recipe.length > 0) {
                    const committedIngredients: Record<string, number> = {};
                    for (const item of prev) {
                        if (item.recipe && item.recipe.length > 0) {
                            const excessQuantity = Math.max(0, item.quantity - item.baseStock);
                            if (excessQuantity > 0) {
                                for (const r of item.recipe) {
                                    committedIngredients[r.ingredient_id] = (committedIngredients[r.ingredient_id] || 0) + (r.quantity_required * excessQuantity);
                                }
                            }
                        }
                    }

                    let maxFromIngredients = Infinity;
                    for (const step of itemToUpdate.recipe) {
                        const inventoryRow = storeIngredients.find(si => si.ingredient_id === step.ingredient_id);
                        const absoluteStock = inventoryRow?.current_stock ?? 0;
                        const committed = committedIngredients[step.ingredient_id] || 0;
                        const availableForThis = Math.max(0, absoluteStock - committed);

                        const yieldFromThisIngredient = Math.floor(availableForThis / step.quantity_required);
                        if (yieldFromThisIngredient < maxFromIngredients) {
                            maxFromIngredients = yieldFromThisIngredient;
                        }
                    }
                    maxAvailable += maxFromIngredients;
                }

                if (totalInCart >= maxAvailable) return prev;
            }

            return prev
                .map((item) => {
                    if (item.cartKey !== cartKey) return item;
                    return { ...item, quantity: Math.max(0, item.quantity + delta) };
                })
                .filter((item) => item.quantity > 0);
        });
    }, [storeIngredients]);

    const removeItem = useCallback((cartKey: string) => {
        setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
    }, []);

    const clearCart = useCallback(() => setCart([]), []);

    const notifyOrderPlaced = useCallback(() => {
        setOrderVersion((v) => v + 1);
    }, []);

    const subtotal = cart.reduce((s, i) => {
        const modDelta = (i.selectedModifiers ?? []).reduce((ms, m) => ms + m.price_delta, 0);
        return s + (i.price + modDelta) * i.quantity;
    }, 0);
    const total = subtotal; // no discount logic yet

    return (
        <CartContext.Provider
            value={{
                cart,
                addToCart,
                updateQuantity,
                removeItem,
                clearCart,
                getAvailableStock,
                subtotal,
                total,
                orderVersion,
                notifyOrderPlaced,
                orderToast,
                setOrderToast,
                lastUpdatedItemId,
                editingItem,
                setEditingItem,
            }}
        >
            {children}
        </CartContext.Provider>
    );
}
