"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/utils/supabase/client";
import type { Store, StoreCategory } from "@hopper/types";
import { useAuth } from "@/contexts/AuthContext";
import { usePermission, PagePermissions } from "@/contexts/PermissionContext";
import {
  Plus, XCircle, Search, X, Tag,
  Pencil, Trash2, Check, Loader2, Package, ArrowRightLeft
} from 'lucide-react';
import StoreCard from './components/StoreCard';
import StoreModal from './components/StoreModal';
import { logAudit } from '@/services/auditService';
import { AUDIT_ACTIONS, AUDIT_TABLES } from '@/constants/audit';

// ─── Category Manager Modal ───────────────────────────────────────────────────
function CategoryManagerModal({
  categories,
  onClose,
  onRefresh,
}: {
  categories: StoreCategory[];
  onClose: () => void;
  onRefresh: () => void;
}) {
  const [newName, setNewName] = useState("");
  const [addingNew, setAddingNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.from('store_categories').insert({ name: trimmed });

    if (err) {
      setError(err.message);
    } else {
      setNewName('');
      setAddingNew(false);
      onRefresh();
      logAudit({
        action: AUDIT_ACTIONS.CREATE,
        table_name: AUDIT_TABLES.STORE_CATEGORIES,
        new_values: { name: trimmed },
        description: `Store Category created: ${trimmed}`
      });
    }
    setSaving(false);
  };

  const handleUpdate = async (id: number) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    setSaving(true);
    setError(null);
    const { data: prev_category, error: prev_error } = await supabase.from('store_categories').select('name').eq('id', id).single();
    const { error: err } = await supabase.from('store_categories').update({ name: trimmed }).eq('id', id);
    if (err || prev_error) {
      setError(err?.message || prev_error?.message || "Error updating category");
    } else {
      setEditingId(null);
      onRefresh();
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        table_name: AUDIT_TABLES.STORE_CATEGORIES,
        old_values: { name: prev_category },
        new_values: { name: trimmed },
        description: `Store Category updated from ${prev_category} to: ${trimmed}`
      });
    }
    setSaving(false);
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    setError(null);
    const { data: prev_category, error: prev_error } = await supabase.from('store_categories').select('name').eq('id', id).single();
    const { error: err } = await supabase.from('store_categories').delete().eq('id', id);
    if (err || prev_error) {
      setError(err?.message || prev_error?.message || "Error deleting category");
    } else {
      onRefresh();
      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        table_name: AUDIT_TABLES.STORE_CATEGORIES,
        old_values: { name: prev_category },
        description: `Store Category deleted: ${prev_category}`
      });
    }
    setDeletingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-gray-500" />
            <h2 className="text-base font-bold text-gray-900">
              Manage Store Categories
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setAddingNew(true);
                setError(null);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--accent)] text-white rounded-lg text-xs font-bold hover:bg-black transition-colors active:scale-95"
            >
              <Plus size={13} strokeWidth={3} />
              Add
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center justify-between">
              {error}
              <button
                onClick={() => setError(null)}
                className="p-1 rounded-md hover:bg-red-100"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {addingNew && (
            <div className="mb-3 flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-xl">
              <Tag size={16} className="text-blue-500 shrink-0" />
              <input
                autoFocus
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Category name"
                className="flex-1 bg-transparent outline-none text-gray-800 font-medium text-sm placeholder:text-gray-400"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                  if (e.key === "Escape") setAddingNew(false);
                }}
              />
              <button
                onClick={handleCreate}
                disabled={saving || !newName.trim()}
                className="px-3 py-1.5 bg-[var(--accent)] text-white rounded-lg text-xs font-semibold hover:bg-black transition-colors disabled:opacity-50 flex items-center gap-1"
              >
                {saving ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Check size={13} />
                )}
                Save
              </button>
              <button
                onClick={() => setAddingNew(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-white transition-colors"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {categories.length === 0 && !addingNew ? (
            <div className="text-center py-10">
              <Tag size={36} className="text-gray-200 mx-auto mb-3" />
              <p className="text-sm text-gray-500 font-medium">
                No categories yet
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Click &quot;Add&quot; to create your first one.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center gap-3 border border-gray-100 rounded-xl px-4 py-3 group hover:border-gray-200 hover:bg-gray-50/60 transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                    <Tag size={13} className="text-gray-400" />
                  </div>

                  {editingId === cat.id ? (
                    <>
                      <input
                        autoFocus
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 outline-none border-b border-[var(--accent)] text-gray-800 font-medium bg-transparent text-sm pb-0.5"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleUpdate(cat.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                      />
                      <button
                        onClick={() => handleUpdate(cat.id)}
                        disabled={saving}
                        className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                      >
                        {saving ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Check size={13} />
                        )}
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg transition-colors"
                      >
                        <X size={13} />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 font-medium text-gray-800 text-sm">
                        {cat.name}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditName(cat.name ?? "");
                            setError(null);
                          }}
                          className="p-1.5 text-gray-400 hover:text-[var(--accent)] hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(cat.id)}
                          disabled={deletingId === cat.id}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {deletingId === cat.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Trash2 size={13} />
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-100">
          <p className="text-xs text-gray-400">
            Deleting a category will unlink it from all associated stores.
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ManageStoresPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingStoreId, setDeletingStoreId] = useState<string | null>(null);
  const [confirmDeleteStore, setConfirmDeleteStore] = useState<Store | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );

  const { setCurrentStore } = useAuth();
  const router = useRouter();
  const { hasPermission, loading: permissionLoading } = usePermission();
  const hasViewPermission = hasPermission("view", PagePermissions.STORES);
  const hasEditPermission = hasPermission("edit", PagePermissions.STORES);

  const fetchStores = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("stores")
      .select("*, store_category_relations(category_id)")
      .order("created_at", { ascending: false });
    if (data) {
      setStores(
        data.map((d: any) => ({
          ...d,
          category_ids:
            d.store_category_relations?.map((r: any) => r.category_id) || [],
        })) as unknown as Store[],
      );
    }
    setLoading(false);
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from("store_categories")
      .select("id, name")
      .order("name");
    if (data) setCategories(data as StoreCategory[]);
  };

  useEffect(() => {
    fetchStores();
    fetchCategories();
  }, []);

  const filteredStores = useMemo(
    () =>
      stores.filter((store) => {
        const matchesSearch =
          search.trim() === "" ||
          store.name?.toLowerCase().includes(search.toLowerCase());
        const matchesCategory =
          selectedCategoryId === null ||
          store.category_ids?.includes(selectedCategoryId);
        return matchesSearch && matchesCategory;
      }),
    [stores, search, selectedCategoryId],
  );

  const handleViewDashboard = (store: Store) => {
    setCurrentStore(store);
    router.push(`/${store.id}/dashboard`);
  };

  const handleDeleteStore = async () => {
    if (!confirmDeleteStore) return;
    const storeId = confirmDeleteStore.id;
    setDeletingStoreId(storeId);
    setDeleteError(null);

    const cleanupSteps: {
      label: string;
      query: PromiseLike<{ error: { message: string; code: string } | null }>;
    }[] = [
        {
          label: "staffs",
          query: supabase.from("staffs").delete().eq("store_id", storeId),
        },
        {
          label: "inventory_items",
          query: supabase
            .from("inventory_items")
            .delete()
            .eq("store_id", storeId),
        },
        {
          label: "discounts",
          query: supabase.from("discounts").delete().eq("store_id", storeId),
        },
      ];
    for (const step of cleanupSteps) {
      const { error } = await step.query;
      if (error) console.warn(`[${step.label}]`, error.message);
    }

    const { count: orderCount } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId);

    if (orderCount && orderCount > 0) {
      const { error: softDeleteError } = await supabase
        .from("stores")
        .update({ is_active: false })
        .eq("id", storeId);
      if (softDeleteError) {
        setDeleteError(softDeleteError.message);
        setDeletingStoreId(null);
        return;
      }
      setStores((prev) => prev.filter((s) => s.id !== storeId));
      setConfirmDeleteStore(null);
      setDeletingStoreId(null);
      return;
    }

    const { error: hardDeleteError } = await supabase
      .from("stores")
      .delete()
      .eq("id", storeId);
    if (!hardDeleteError) {
      setStores((prev) => prev.filter((s) => s.id !== storeId));
      setConfirmDeleteStore(null);
    } else {
      setDeleteError(
        hardDeleteError.code === "23503"
          ? "This store still has linked records. It has been deactivated instead of deleted."
          : hardDeleteError.message,
      );
    }
    setDeletingStoreId(null);
  };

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
        <XCircle size={48} className="text-red-400 mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
        <p className="text-sm text-gray-500">
          You don&apos;t have permission to view stores.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto p-6 h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Store Management
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Manage all branches and navigate to branch-specific views
          </p>
        </div>
        {hasEditPermission && (
          <button
            onClick={() => router.push("/admin/stores/new")}
            className="flex items-center gap-2 px-5 py-2.5 bg-[var(--accent)] text-white text-sm font-bold rounded-xl hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 active:scale-95"
          >
            <Plus size={18} strokeWidth={3} />
            ADD STORE
          </button>
        )}
      </div>

      {/* Categories Section */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-gray-700">Categories</h2>
          {hasEditPermission && (
            <button
              onClick={() => setIsCategoryManagerOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--accent)] text-white text-sm font-bold rounded-lg hover:bg-black transition-all active:scale-95"
            >
              <ArrowRightLeft size={16} strokeWidth={3} />
              MANAGE CATEGORIES
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {/* All chip */}
          <button
            onClick={() => setSelectedCategoryId(null)}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${selectedCategoryId === null
                ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
              }`}
          >
            <span className="text-sm font-medium">All Stores</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-full ${selectedCategoryId === null ? "bg-white/20" : "bg-gray-100"}`}
            >
              {stores.length}
            </span>
          </button>

          {/* Per-category chips */}
          {categories.map((cat) => {
            const count = stores.filter((s) =>
              s.category_ids?.includes(cat.id),
            ).length;
            const isSelected = selectedCategoryId === cat.id;
            return (
              <div
                key={cat.id}
                className={`group inline-flex items-center gap-2 px-3 py-2 rounded-lg border transition-all cursor-pointer ${isSelected
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                  }`}
                onClick={() =>
                  setSelectedCategoryId(isSelected ? null : cat.id)
                }
              >
                <div className="w-3 h-3 rounded-full flex-shrink-0 bg-gray-400" />
                <span className="text-sm font-medium">
                  {cat.name || "Unnamed"}
                </span>
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full ${isSelected ? "bg-white/20" : "bg-gray-100"}`}
                >
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Search */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            size={18}
          />
          <input
            type="text"
            placeholder="Search stores..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all shadow-sm"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 size={32} className="text-[var(--accent)] animate-spin" />
            <p className="text-gray-500 font-medium">Loading stores...</p>
          </div>
        </div>
      ) : filteredStores.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-dashed border-gray-200 text-center">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
            <Package size={32} className="text-gray-300" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-2">
            {stores.length === 0
              ? "No stores yet"
              : "No stores match your filters"}
          </h3>
          <p className="text-gray-500 max-w-xs mx-auto mb-6">
            {stores.length === 0
              ? "Create your first store to get started."
              : search || selectedCategoryId
                ? "Try a different search term or category."
                : "No stores available."}
          </p>
          {stores.length === 0 && hasEditPermission && (
            <button
              onClick={() => router.push("/admin/stores/new")}
              className="text-[var(--accent)] font-semibold hover:underline"
            >
              Create Your First Store
            </button>
          )}
          {(search || selectedCategoryId) && stores.length > 0 && (
            <button
              onClick={() => {
                setSearch("");
                setSelectedCategoryId(null);
              }}
              className="text-[var(--accent)] font-semibold hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStores.map((store) => (
            <StoreCard
              key={store.id}
              store={store}
              categories={categories}
              onView={() => handleViewDashboard(store)}
              onEdit={
                hasEditPermission
                  ? () => {
                    router.push(`/admin/stores/${store.id}/edit`);
                  }
                  : undefined
              }
              onDelete={
                hasEditPermission
                  ? () => {
                    setDeleteError(null);
                    setConfirmDeleteStore(store);
                  }
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {/* Category Manager Modal */}
      {isCategoryManagerOpen && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setIsCategoryManagerOpen(false)}
          onRefresh={fetchCategories}
        />
      )}

      {/* Delete Store Confirmation Modal */}
      {confirmDeleteStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => !deletingStoreId && setConfirmDeleteStore(null)}
          />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-full mx-auto mb-4">
              <svg
                className="w-6 h-6 text-red-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 text-center">
              Delete Store
            </h3>
            <p className="text-sm text-gray-500 text-center mt-2">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-gray-800">
                {confirmDeleteStore.name}
              </span>
              ? Stores with existing orders will be deactivated instead of
              permanently deleted.
            </p>
            {deleteError && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {deleteError}
              </div>
            )}
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setConfirmDeleteStore(null)}
                disabled={!!deletingStoreId}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteStore}
                disabled={!!deletingStoreId}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deletingStoreId ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      />
                    </svg>
                    Deleting...
                  </>
                ) : (
                  "Delete Store"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
