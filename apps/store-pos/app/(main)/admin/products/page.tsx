'use client';

import { Store, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function AdminProductsPage() {
    return (
        <div className="flex flex-col items-center justify-center h-full p-12 text-center">
            <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mb-4">
                <Store size={28} className="text-amber-500" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Products are now per-store</h1>
            <p className="text-gray-500 max-w-sm mb-6">
                Product catalogs have moved to individual store management. Select a store and go to its <strong>Products</strong> page.
            </p>
            <Link
                href="/admin/stores"
                className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white font-bold rounded-xl hover:bg-black transition-all"
            >
                Go to Stores <ArrowRight size={16} />
            </Link>
        </div>
    );
}
