'use client';

import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function ModifiersRedirect() {
    const router = useRouter();
    const { storeId } = useParams() as { storeId: string };
    useEffect(() => { router.replace(`/${storeId}/menu?tab=modifiers`); }, [router, storeId]);
    return null;
}
