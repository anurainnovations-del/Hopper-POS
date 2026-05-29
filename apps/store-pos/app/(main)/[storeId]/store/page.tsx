"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import SearchIcon from "@/components/icons/SearchIcon";
import EmptyStoreIllustration from "@/components/illustrations/EmptyStore";
import { useCart } from "./context/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { ProductCategory, ProductWithInventory } from "@hopper/types";
import { getProductsWithInventory } from "@/services/inventoryService";
import { getCategories, getCategoryColor } from "@/services/categoryService";
import { Loader2 } from "lucide-react";
import { usePermission, PagePermissions } from "@/contexts/PermissionContext";
import ModifierModal from "./components/ModifierModal";
import type { SelectedModifierResult } from "./components/ModifierModal";
import { fetchProductModifierGroups } from "@/services/modifierService";
// ── Helper ──────────────────────────────────────────────────────────
function formatCurrency(amount: number) {
  return `₱${amount.toFixed(2)}`;
}

// ── Page ────────────────────────────────────────────────────────────
export default function StorePage() {
  const { currentStore } = useAuth();
  const { hasPermission, loading: permissionLoading } = usePermission();
  const hasEditPermission = hasPermission("edit", PagePermissions.STORE_POS);
  const hasViewPermission = hasPermission("view", PagePermissions.STORE_POS);

  const [products, setProducts] = useState<ProductWithInventory[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingProduct, setPendingProduct] = useState<ProductWithInventory | null>(null);
  const [productHasModifiers, setProductHasModifiers] = useState<Record<number, boolean>>({});

  const { cart, addToCart, removeItem, getAvailableStock, orderVersion, orderToast, setOrderToast, editingItem, setEditingItem } = useCart();

  // ── Auto-dismiss toast ────────────────────────────────────────────
  useEffect(() => {
    if (orderToast) {
      const timer = setTimeout(() => {
        setOrderToast(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [orderToast, setOrderToast]);

  const loadProducts = useCallback(async () => {
    if (!currentStore) return;
    setLoading(true);
    setError(null);
    try {
      const result = await getProductsWithInventory(currentStore.id);
      if (result.success) {
        setProducts(result.data || []);
      } else {
        setError(result.error || 'Failed to load products');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load products';
      setError(message);
    }
    setLoading(false);
  }, [currentStore]);

  // ── Load categories once on mount ──────────────────────────────────
  useEffect(() => {
    if (currentStore) {
      const loadCategories = async () => {
        try {
          const data = await getCategories();
          setCategories(data);
        } catch (err) {
          console.error('Error loading categories:', err);
        }
      };
      loadCategories();
    }
  }, [currentStore]);

  // ── Load products (re-fetches after each order to update stock) ────
  useEffect(() => {
    if (currentStore) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadProducts();
    }
  }, [currentStore, orderVersion, loadProducts]);

  // ── Pre-check which products have modifier groups ─────────────────
  useEffect(() => {
    if (products.length === 0) return;
    const check = async () => {
      const map: Record<number, boolean> = {};
      for (const p of products) {
        const result = await fetchProductModifierGroups(p.id);
        map[p.id] = result.success && result.data.length > 0;
      }
      setProductHasModifiers(map);
    };
    check();
  }, [products]);

  if (permissionLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!hasViewPermission) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center">
        <svg className="w-12 h-12 text-red-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
        <p className="text-sm text-gray-500">You don&apos;t have permission to access the POS.</p>
      </div>
    );
  }

  // ── Category helpers ──────────────────────────────────────────────
  const getCategoryName = (categoryId: number | null) => {
    if (!categoryId) return 'Uncategorized';
    const cat = categories.find(c => c.id === categoryId);
    return cat?.name || 'Unknown';
  };

  const getCatColor = (categoryId: number | null) => {
    if (!categoryId) return '#9CA3AF';
    return getCategoryColor(categoryId);
  };

  const toggleCategory = (name: string) => {
    if (name === "All") {
      setSelectedCategories([]);
    } else {
      setSelectedCategories((prev) =>
        prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
      );
    }
  };

  const isCategorySelected = (name: string) => {
    if (name === "All") return selectedCategories.length === 0;
    return selectedCategories.includes(name);
  };

  // ── Filter ────────────────────────────────────────────────────────
  const filteredItems = products.filter((item) => {
    const catName = getCategoryName(item.category_id);

    const matchesSearch =
      !searchQuery ||
      (item.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      catName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      selectedCategories.length === 0 ||
      selectedCategories.includes(catName);

    return matchesSearch && matchesCategory;
  });

  const isSearching = searchQuery.trim() !== "";

  // ── Build cart-compatible item ────────────────────────────────────
  const handleAddToCart = (product: ProductWithInventory) => {
    const hasMods = productHasModifiers[product.id] ?? false;
    if (hasMods) {
      // Show modifier selection modal
      setPendingProduct(product);
      return;
    }
    // No modifiers — add directly
    addToCartDirect(product, []);
  };

  const addToCartDirect = (product: ProductWithInventory, modifiers: SelectedModifierResult[], quantity: number = 1) => {
    const stock = product.inventory?.current_stock ?? 0;
    const price = product.inventory?.price ?? 0;
    const catName = getCategoryName(product.category_id);
    const catColor = getCatColor(product.category_id);

    // Build a stable cart key from product id + sorted modifier ids
    const modKey = modifiers.length > 0
      ? '-' + modifiers.map(m => m.id).sort().join(',')
      : '';
    const cartKey = `${product.id}${modKey}`;

    addToCart({
      id: product.id,
      cartKey,
      name: product.name || 'Unnamed',
      price,
      stock: getAvailableStock(product.id, stock, product.recipe),
      baseStock: stock,
      recipe: product.recipe,
      categoryId: product.category_id,
      categoryName: catName,
      categoryColor: catColor,
      imgUrl: product.image_url,
      selectedModifiers: modifiers.length > 0 ? modifiers : undefined,
    }, quantity);
  };

  const handleModifierConfirm = (modifiers: SelectedModifierResult[]) => {
    if (editingItem) {
      const product = products.find(p => p.id === editingItem.id);
      if (product) {
        removeItem(editingItem.cartKey);
        addToCartDirect(product, modifiers, editingItem.quantity);
      }
      setEditingItem(null);
    } else if (pendingProduct) {
      addToCartDirect(pendingProduct, modifiers);
      setPendingProduct(null);
    }
  };

  // ── Render ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={32} className="text-[var(--accent)] animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6">
        <p className="text-red-500 mb-4">{error}</p>
        <button
          onClick={loadProducts}
          className="px-4 py-2 bg-[var(--accent)] text-white rounded-lg hover:bg-[var(--accent)]/90"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Search */}
      <div className="px-6 py-4">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search items, categories..."
            className="w-full text-[12px] px-4 py-3 pr-12 shadow-md bg-white rounded-[12px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {searchQuery ? (
              <div className="size-[30px] border-[var(--accent)] border-y-2 rounded-full flex items-center justify-center animate-spin" />
            ) : (
              <div className="size-[30px] bg-[var(--light-accent)] rounded-full flex items-center justify-center">
                <SearchIcon className="mr-[2px] mb-[2px]" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Results header */}
      <div className="flex items-center justify-between px-6 py-2">
        <div className="flex flex-col">
          <h2 className="text-[var(--secondary)] font-bold">
            {isSearching ? "Search Results" : ""}
          </h2>
          {isSearching && (
            <p className="text-xs text-[var(--secondary)] opacity-60">
              Searching for &ldquo;{searchQuery}&rdquo;
            </p>
          )}
        </div>
      </div>

      {/* Category pills */}
      <div className="px-6 py-2 flex gap-2 overflow-x-auto flex-wrap">
        {/* "All" pill */}
        <button
          onClick={() => toggleCategory("All")}
          className={`px-4 py-2 rounded-lg font-medium text-[12px] whitespace-nowrap transition-all ${isCategorySelected("All")
            ? "bg-[var(--accent)] text-white shadow-none"
            : "bg-white text-[var(--secondary)] hover:bg-gray-200 shadow-md"
            }`}
        >
          All
        </button>

        {/* Dynamic category pills – only show categories with products */}
        {categories
          .filter((cat) => products.some((p) => p.category_id === cat.id))
          .map((cat) => {
            const color = getCategoryColor(cat.id);
            const catName = cat.name ?? '';
            const count = products.filter((p) => p.category_id === cat.id).length;

            return (
              <button
                key={cat.id}
                onClick={() => toggleCategory(catName)}
                className={`px-4 py-2 rounded-lg font-medium text-[12px] whitespace-nowrap transition-all ${isCategorySelected(catName)
                  ? "bg-[var(--accent)] text-white shadow-none"
                  : "bg-white text-[var(--secondary)] hover:bg-gray-200 shadow-md"
                  }`}
              >
                <div
                  className="pl-2"
                  style={{
                    borderLeftWidth: "4px",
                    borderColor: color,
                  }}
                >
                  {catName}
                  <span className="ml-2 text-xs opacity-70">({count})</span>
                </div>
              </button>
            );
          })}
      </div>

      {/* Product grid (scrollable) */}
      <div className="flex-1 overflow-y-auto px-6 pb-6">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            {isSearching ? (
              <>
                <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-[var(--secondary)] mb-2">
                  No Results Found
                </h3>
                <p className="text-[var(--secondary)] opacity-70 text-center max-w-md">
                  No items match &ldquo;{searchQuery}&rdquo;. Try different keywords.
                </p>
                <button
                  onClick={() => setSearchQuery("")}
                  className="mt-4 px-4 py-2 bg-[var(--accent)] text-white rounded-lg hover:bg-[var(--accent)]/90 transition-all"
                >
                  Clear Search
                </button>
              </>
            ) : (
              <>
                <div className="w-[360px] mb-6 pr-[50px] mx-auto opacity-50 flex items-center justify-center">
                  <EmptyStoreIllustration />
                </div>
                <h3 className="text-xl font-semibold text-[var(--secondary)] mb-3">
                  The Store Front is Empty
                </h3>
                <p className="text-[var(--secondary)] opacity-70 text-center max-w-md mb-6 leading-relaxed">
                  The inventory is empty. Add items to your inventory before they appear in the store.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 justify-center gap-6">
            {filteredItems.map((item) => {
              const stock = item.inventory?.current_stock ?? 0;
              const price = item.inventory?.price ?? 0;
              const catName = getCategoryName(item.category_id);
              const catColor = getCatColor(item.category_id);
              const availableStock = getAvailableStock(item.id, stock, item.recipe);
              const isOutOfStock = availableStock <= 0;
              const inCartQty = cart.filter((c) => c.id === item.id).reduce((s, c) => s + c.quantity, 0);

              return (
                <div
                  key={item.id}
                  onClick={() => !isOutOfStock && hasEditPermission && handleAddToCart(item)}
                  className={`bg-[var(--primary)] rounded-lg p-3 shadow-md hover:shadow-lg hover:scale-105 transition-all ${isOutOfStock || !hasEditPermission
                    ? "opacity-50 cursor-not-allowed"
                    : "cursor-pointer hover:border-[var(--accent)]"
                    }`}
                >
                  {/* Product image */}
                  <div className="w-full aspect-square bg-[#F7F7F7] rounded-lg mb-2 relative overflow-hidden">
                    {item.image_url ? (
                      <Image
                        src={item.image_url}
                        alt={item.name || ''}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-cover"
                      />
                    ) : (
                      <Image
                        src="/logo_placeholder.svg"
                        alt="placeholder"
                        fill
                        sizes="100px"
                        className="object-contain p-6 opacity-25"
                      />
                    )}

                    {isOutOfStock && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <span className="text-white text-xs sm:text-sm font-semibold select-none">
                          OUT OF STOCK
                        </span>
                      </div>
                    )}
                    {!isOutOfStock && availableStock <= 5 && (
                      <div className="absolute top-2 right-2 bg-[var(--accent)]/50 text-[var(--secondary)]/50 text-xs px-2 py-1 rounded select-none">
                        Low Stock
                      </div>
                    )}
                    {inCartQty > 0 && (
                      <div className="absolute top-2 left-2 bg-[var(--accent)]/50 text-[var(--secondary)]/50 text-xs px-2 py-1 rounded flex items-center gap-1">
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
                        </svg>
                        {inCartQty}
                      </div>
                    )}
                  </div>

                  {/* Item details */}
                  <div className="flex items-center justify-between mb-1 gap-2">
                    <h3 className="font-semibold text-[var(--secondary)] truncate text-xs sm:text-sm">
                      {item.name || 'Unnamed'}
                    </h3>
                    <span className="font-regular text-[var(--secondary)] text-xs sm:text-sm whitespace-nowrap">
                      {formatCurrency(price)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[9px] sm:text-[10px] text-[var(--primary)] px-2 py-1 rounded-full truncate max-w-[60%]"
                      style={{ backgroundColor: catColor }}
                    >
                      {catName}
                    </span>
                    <span className="text-xs sm:text-sm font-light whitespace-nowrap">
                      Stock: {availableStock}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Centered Toast Notification */}
      {orderToast && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
          <div className={`bg-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 border-2 transform transition-all pos-toast-in ${orderToast.type === 'success' ? 'border-green-100' : 'border-red-100'
            }`}>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${orderToast.type === 'success' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
              }`}>
              {orderToast.type === 'success' ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <div>
              <h4 className={`font-bold ${orderToast.type === 'success' ? 'text-green-800' : 'text-red-800'
                }`}>
                {orderToast.type === 'success' ? 'Success' : 'Error'}
              </h4>
              <p className={`text-sm ${orderToast.type === 'success' ? 'text-green-600' : 'text-red-600'
                }`}>
                {orderToast.message}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modifier Selection Modal */}
      {pendingProduct && (
        <ModifierModal
          productId={pendingProduct.id}
          productName={pendingProduct.name || 'Unnamed'}
          basePrice={pendingProduct.inventory?.price ?? 0}
          onConfirm={handleModifierConfirm}
          onCancel={() => {
            // "Skip" — add item with no modifiers
            addToCartDirect(pendingProduct, []);
            setPendingProduct(null);
          }}
        />
      )}

      {/* Edit Modifier Modal */}
      {editingItem && (
        <ModifierModal
          productId={editingItem.id}
          productName={editingItem.name}
          basePrice={editingItem.price}
          onConfirm={handleModifierConfirm}
          onCancel={() => setEditingItem(null)}
          initialModifiers={editingItem.selectedModifiers}
        />
      )}
    </>
  );
}
