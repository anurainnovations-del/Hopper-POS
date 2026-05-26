import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { type ProductWithInventory, type Modifier } from "@hopper/types";

export interface CartItem {
  product: ProductWithInventory;
  quantity: number;
  unitPrice: number;
  storeId: string;
  selectedModifiers: Modifier[];
}

interface CartContextType {
  carts: Record<string, CartItem[]>; // Map of storeId to items
  addToCart: (product: ProductWithInventory, quantity: number, storeId: string, selectedModifiers?: Modifier[]) => Promise<{ success: boolean; error?: string }>;
  removeFromCart: (productId: number, storeId: string, modifierIds?: string[]) => void;
  updateQuantity: (productId: number, quantity: number, storeId: string, modifierIds?: string[]) => void;
  clearCart: (storeId: string) => void;
  getCartItems: (storeId: string) => CartItem[];
  getCartSubtotal: (storeId: string) => number;
  getCartTotalItems: (storeId: string) => number;
  globalTotalItems: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "@pedro_customer_multicart_v2";

function getProductUnitPrice(product: ProductWithInventory): number {
  const inventoryPrice = Number(product.inventory?.price);
  if (Number.isFinite(inventoryPrice)) return inventoryPrice;
  const flatPrice = Number((product as any).price);
  return Number.isFinite(flatPrice) ? flatPrice : 0;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [carts, setCarts] = useState<Record<string, CartItem[]>>({});
  const [loading, setLoading] = useState(true);

  // Load from storage
  useEffect(() => {
    const loadCart = async () => {
      try {
        const jsonValue = await AsyncStorage.getItem(CART_STORAGE_KEY);
        if (jsonValue) {
          setCarts(JSON.parse(jsonValue));
        }
      } catch (e) {
        console.error("Failed to load multi-cart", e);
      } finally {
        setLoading(false);
      }
    };
    loadCart();
  }, []);

  // Save to storage
  useEffect(() => {
    if (!loading) {
      AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(carts)).catch(console.error);
    }
  }, [carts, loading]);

  const addToCart = async (
    product: ProductWithInventory,
    quantity = 1,
    storeId: string,
    selectedModifiers: Modifier[] = []
  ): Promise<{ success: boolean; error?: string }> => {
    setCarts((prev) => {
      const storeCart = prev[storeId] || [];
      
      // Calculate item identity based on productId + sorted modifier IDs
      const modifierIds = selectedModifiers.map(m => m.id).sort().join(",");
      
      const existingIndex = storeCart.findIndex((item) => {
        const itemModifierIds = (item.selectedModifiers || []).map(m => m.id).sort().join(",");
        return item.product.id === product.id && itemModifierIds === modifierIds;
      });
      
      let newStoreCart;
      if (existingIndex >= 0) {
        newStoreCart = [...storeCart];
        newStoreCart[existingIndex] = {
          ...newStoreCart[existingIndex],
          quantity: newStoreCart[existingIndex].quantity + quantity,
          unitPrice: getProductUnitPrice(product),
        };
      } else {
        newStoreCart = [
          ...storeCart,
          {
            product,
            quantity,
            unitPrice: getProductUnitPrice(product),
            storeId,
            selectedModifiers,
          },
        ];
      }
      return { ...prev, [storeId]: newStoreCart };
    });
    return { success: true };
  };

  const removeFromCart = (productId: number, storeId: string, modifierIds?: string[]) => {
    setCarts((prev) => {
      const storeCart = prev[storeId];
      if (!storeCart) return prev;
      
      const targetModifierIds = modifierIds ? [...modifierIds].sort().join(",") : "";
      
      const newStoreCart = storeCart.filter((item) => {
        if (item.product.id !== productId) return true;
        
        const itemModifierIds = (item.selectedModifiers || []).map(m => m.id).sort().join(",");
        return itemModifierIds !== targetModifierIds;
      });
      
      if (newStoreCart.length === 0) {
        const newCarts = { ...prev };
        delete newCarts[storeId];
        return newCarts;
      }
      
      return { ...prev, [storeId]: newStoreCart };
    });
  };

  const updateQuantity = (productId: number, quantity: number, storeId: string, modifierIds?: string[]) => {
    if (quantity <= 0) {
      removeFromCart(productId, storeId, modifierIds);
      return;
    }
    setCarts((prev) => {
      const storeCart = prev[storeId];
      if (!storeCart) return prev;
      
      const targetModifierIds = modifierIds ? [...modifierIds].sort().join(",") : "";
      
      const newStoreCart = storeCart.map((item) => {
        if (item.product.id !== productId) return item;
        
        const itemModifierIds = (item.selectedModifiers || []).map(m => m.id).sort().join(",");
        return itemModifierIds === targetModifierIds ? { ...item, quantity } : item;
      });
      return { ...prev, [storeId]: newStoreCart };
    });
  };

  const clearCart = (storeId: string) => {
    setCarts((prev) => {
      const newCarts = { ...prev };
      delete newCarts[storeId];
      return newCarts;
    });
  };

  const getCartItems = (storeId: string) => carts[storeId] || [];
  
  const getCartSubtotal = (storeId: string) => {
    const items = getCartItems(storeId);
    return items.reduce((sum, item) => {
      const modTotal = (item.selectedModifiers || []).reduce((s, m) => s + Number(m.price_delta || 0), 0);
      return sum + (item.unitPrice + modTotal) * item.quantity;
    }, 0);
  };

  const getCartTotalItems = (storeId: string) => {
    const items = getCartItems(storeId);
    return items.reduce((sum, item) => sum + item.quantity, 0);
  };

  const globalTotalItems = useMemo(() => {
    return Object.values(carts).reduce(
      (globalSum, storeCart) => globalSum + storeCart.reduce((sum, item) => sum + item.quantity, 0),
      0
    );
  }, [carts]);

  return (
    <CartContext.Provider
      value={{
        carts,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getCartItems,
        getCartSubtotal,
        getCartTotalItems,
        globalTotalItems,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
