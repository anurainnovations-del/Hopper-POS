"use client";

import { useState } from 'react';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';

export default function ProductImage({ src, alt }: { src: string; alt: string }) {
    const [isLoading, setIsLoading] = useState(true);

    return (
        <>
            {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-50 z-10">
                    <Loader2 className="w-4 h-4 text-(--accent)/40 animate-spin" />
                </div>
            )}
            <Image
                src={src}
                alt={alt}
                fill
                className={`object-cover transition-all duration-500 ${isLoading ? 'scale-110 blur-sm' : 'scale-100 blur-0'
                    }`}
                sizes="48px"
                onLoad={() => setIsLoading(false)}
            />
        </>
    );
}