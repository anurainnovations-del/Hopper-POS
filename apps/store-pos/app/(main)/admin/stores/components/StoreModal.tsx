'use client';

import { useState, useEffect } from 'react';
import { X, Save, Loader2, MapPin, Store as StoreIcon, Tag, Plus } from 'lucide-react';
import type { Store, StoreCategory } from '@hopper/types';
import { supabase } from '@/utils/supabase/client';
import ImagePicker from '@/components/ImagePicker';
import { uploadStoreImage } from '@/services/storeService';

interface StoreModalProps {
    isOpen: boolean;
    onClose: () => void;
    store?: Store;
    onSave: () => void;
}

export default function StoreModal({ isOpen, onClose, store, onSave }: StoreModalProps) {
    const [name, setName] = useState('');
    const [address, setAddress] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [categoryIds, setCategoryIds] = useState<number[]>([]);
    const [categories, setCategories] = useState<StoreCategory[]>([]);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [showNewCategory, setShowNewCategory] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [selectedImage, setSelectedImage] = useState<File | null>(null);

    // Fetch categories when modal opens
    useEffect(() => {
        if (!isOpen) return;
        supabase
            .from('store_categories')
            .select('id, name, created_at, updated_at')
            .order('name')
            .then(({ data }) => {
                if (data) setCategories(data as StoreCategory[]);
            });
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) {
            if (store) {
                setName(store.name);
                setAddress(store.address);
                setIsActive(store.is_active);
                setCategoryIds(store.category_ids ?? []);
                setImageUrl(store.image_url || null);
            } else {
                setName('');
                setAddress('');
                setIsActive(true);
                setCategoryIds([]);
                setImageUrl(null);
            }
            setSelectedImage(null);
            setNewCategoryName('');
            setShowNewCategory(false);
            setError(null);
        }
    }, [isOpen, store]);

    const handleCreateCategory = async () => {
        const trimmed = newCategoryName.trim();
        if (!trimmed) return;
        const { data, error: catError } = await supabase
            .from('store_categories')
            .insert({ name: trimmed })
            .select()
            .single();
        if (catError) {
            setError(`Failed to create category: ${catError.message}`);
            return;
        }
        const created = data as StoreCategory;
        setCategories((prev) => [...prev, created].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')));
        setCategoryIds((prev) => [...prev, created.id]);
        setNewCategoryName('');
        setShowNewCategory(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            let finalImageUrl = imageUrl;
            if (selectedImage) {
                const uploadResult = await uploadStoreImage(selectedImage);
                if (!uploadResult.success) {
                    throw new Error(uploadResult.error || 'Failed to upload image');
                }
                finalImageUrl = uploadResult.data || null;
            }

            const storeData = {
                name,
                address,
                is_active: isActive,
                image_url: finalImageUrl,
            };

            let savedStoreId = store?.id;

            if (store) {
                const { error } = await supabase.from('stores').update(storeData).eq('id', store.id);
                if (error) throw error;
            } else {
                const { data, error } = await supabase.from('stores').insert([storeData]).select().single();
                if (error) throw error;
                savedStoreId = data.id;
            }

            if (savedStoreId) {
                // Delete existing relationships
                await supabase.from('store_category_relations').delete().eq('store_id', savedStoreId);
                // Insert new ones
                if (categoryIds.length > 0) {
                    const relations = categoryIds.map((cid: number) => ({ store_id: savedStoreId, category_id: cid }));
                    await supabase.from('store_category_relations').insert(relations);
                }
            }

            onSave();
            onClose();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to save store');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-gray-900">
                        {store ? 'Edit Store' : 'Add New Store'}
                    </h3>
                    <button onClick={onClose} className="p-2 -mr-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>
                    )}

                    {/* Store Name */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                            <StoreIcon size={14} className="text-gray-400" />
                            Store Name
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            placeholder="e.g. Pedro's Downtown"
                            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/10 outline-none transition-all"
                        />
                    </div>

                    {/* Store Photo */}
                    <div className="space-y-1.5 flex flex-col items-center">
                        <label className="text-sm font-semibold text-gray-700 flex items-center self-start gap-2">
                            <StoreIcon size={14} className="text-gray-400" />
                            Store Banner Photo
                        </label>
                        <ImagePicker
                            currentImageUrl={imageUrl || undefined}
                            onImageSelect={(file) => setSelectedImage(file)}
                            className='w-full'
                        />
                    </div>

                    {/* Address */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                            <MapPin size={14} className="text-gray-400" />
                            Location Address
                        </label>
                        <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            required
                            placeholder="e.g. 123 Main St, Cebu City"
                            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/10 outline-none transition-all"
                        />
                    </div>

                    {/* Categories */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                            <Tag size={14} className="text-gray-400" />
                            Categories
                        </label>
                        <div className="flex flex-wrap gap-2 mb-2">
                            {categories.map((cat) => {
                                const isSelected = categoryIds.includes(cat.id);
                                return (
                                    <button
                                        type="button"
                                        key={cat.id}
                                        onClick={() => {
                                            setCategoryIds(prev =>
                                                isSelected ? prev.filter(id => id !== cat.id) : [...prev, cat.id]
                                            );
                                        }}
                                        className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${isSelected
                                            ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        {cat.name}
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                onClick={() => setShowNewCategory(true)}
                                className="px-3 py-1.5 rounded-full text-sm border border-dashed border-gray-300 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
                            >
                                + New
                            </button>
                        </div>

                        {/* Inline new category creator */}
                        {showNewCategory && (
                            <div className="flex gap-2 mt-2">
                                <input
                                    type="text"
                                    value={newCategoryName}
                                    onChange={(e) => setNewCategoryName(e.target.value)}
                                    placeholder="Category name…"
                                    className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/10 outline-none text-sm"
                                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleCreateCategory())}
                                />
                                <button
                                    type="button"
                                    onClick={handleCreateCategory}
                                    className="px-3 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold flex items-center gap-1 hover:bg-black transition-colors"
                                >
                                    <Plus size={14} />
                                    Add
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowNewCategory(false)}
                                    className="px-3 py-2 rounded-lg border border-gray-200 text-gray-500 text-sm hover:bg-gray-50 transition-colors"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Active toggle */}
                    <div className="flex items-center gap-3 pt-2">
                        <input
                            type="checkbox"
                            id="isActive"
                            checked={isActive}
                            onChange={(e) => setIsActive(e.target.checked)}
                            className="w-5 h-5 rounded border-gray-300 text-[var(--accent)] focus:ring-[var(--accent)]"
                        />
                        <label htmlFor="isActive" className="text-sm font-medium text-gray-700 cursor-pointer select-none">
                            Store is Active
                        </label>
                    </div>

                    {/* Actions */}
                    <div className="pt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black transition-colors shadow-lg shadow-[var(--accent)]/20 flex items-center justify-center gap-2 disabled:opacity-70"
                        >
                            {loading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                            Save Store
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
