'use client';

import type { Store, StoreCategory } from '@hopper/types';
import { Edit, Trash2, Eye, MapPin, Calendar, Store as StoreIcon, CheckCircle, XCircle, Tag } from 'lucide-react';
import Image from 'next/image';

interface StoreCardProps {
    store: Store;
    categories?: StoreCategory[];
    onView: (store: Store) => void;
    onEdit?: (store: Store) => void;
    onDelete?: (store: Store) => void;
}

export default function StoreCard({ store, categories = [], onView, onEdit, onDelete }: StoreCardProps) {

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const handleAction = (e: React.MouseEvent, action: () => void) => {
        e.stopPropagation();
        action();
    };

    const storeCategories = categories.filter(c =>
        store.category_ids?.includes(c.id)
    );

    return (
        <div
            onClick={() => onView(store)}
            className="group block bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden cursor-pointer flex flex-col h-full"
        >
            {/* Header Image Section */}
            <div className="relative h-32 sm:h-40 w-full bg-gray-50 flex items-center justify-center overflow-hidden">
                {store.image_url ? (
                    <Image
                        src={store.image_url}
                        alt={store.name}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        style={{ filter: store.is_active ? 'none' : 'grayscale(1) opacity(0.7)' }}
                    />
                ) : (
                    <div
                        className="w-full h-full flex items-center justify-center p-4 bg-gradient-to-br from-gray-100 to-gray-50"
                        style={{ filter: store.is_active ? 'none' : 'grayscale(1) opacity(0.7)' }}
                    >
                        <StoreIcon size={48} className="text-gray-300" strokeWidth={1.5} />
                    </div>
                )}

                {/* Status badge */}
                <div className="absolute top-3 right-3 z-10">
                    {store.is_active ? (
                        <div className="bg-white/90 backdrop-blur-sm rounded-full p-1 shadow-sm" title="Active">
                            <CheckCircle size={20} fill="currentColor" className="text-white" stroke="rgb(34 197 94)" />
                        </div>
                    ) : (
                        <div className="bg-white/90 backdrop-blur-sm rounded-full p-1 shadow-sm" title="Inactive">
                            <XCircle size={20} fill="currentColor" className="text-white" stroke="rgb(156 163 175)" />
                        </div>
                    )}
                </div>

                {/* Category chips — overlaid on bottom-left of image */}
                {storeCategories.length > 0 && (
                    <div className="absolute bottom-2 left-2 z-10 flex flex-wrap gap-1">
                        {storeCategories.slice(0, 3).map(cat => (
                            <span
                                key={cat.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/50 text-white backdrop-blur-sm"
                            >
                                <Tag size={9} />
                                {cat.name}
                            </span>
                        ))}
                        {storeCategories.length > 3 && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/50 text-white backdrop-blur-sm">
                                +{storeCategories.length - 3}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Content Section */}
            <div className="flex-1 px-5 py-4 flex flex-col gap-3">
                <div>
                    <h2 className="text-lg font-bold text-gray-900 leading-tight group-hover:text-[var(--accent)] transition-colors">
                        {store.name}
                    </h2>
                    <div className="flex items-start gap-2 mt-1.5 text-gray-500 text-sm">
                        <MapPin size={14} className="mt-0.5 shrink-0" />
                        <span className="line-clamp-2">{store.address || 'No location set'}</span>
                    </div>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-auto pt-2 border-t border-gray-50 text-xs text-gray-400">
                    <span className="flex items-center gap-1.5">
                        <Calendar size={12} />
                        Created: {formatDate(store.created_at)}
                    </span>
                </div>
            </div>

            {/* Footer Actions */}
            <div className="px-3 py-3 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
                {onDelete && (
                    <button
                        onClick={(e) => handleAction(e, () => onDelete(store))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-600 transition-colors border border-red-100"
                        title="Delete Store"
                    >
                        <Trash2 size={16} />
                    </button>
                )}
                {onEdit && (
                    <button
                        onClick={(e) => handleAction(e, () => onEdit(store))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100 hover:text-blue-600 transition-colors border border-blue-100"
                        title="Edit Store"
                    >
                        <Edit size={16} />
                    </button>
                )}
                <button
                    onClick={(e) => handleAction(e, () => onView(store))}
                    className="w-9 h-9 flex items-center justify-center rounded-lg bg-gray-100 text-gray-600 hover:bg-[var(--accent)] hover:text-white transition-colors border border-gray-200 hover:border-[var(--accent)]"
                    title="View Dashboard"
                >
                    <Eye size={16} />
                </button>
            </div>
        </div>
    );
}