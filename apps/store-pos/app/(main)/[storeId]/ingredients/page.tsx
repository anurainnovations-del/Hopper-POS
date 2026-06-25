'use client';

import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function IngredientsRedirect() {
    const router = useRouter();
    const { storeId } = useParams() as { storeId: string };
    useEffect(() => { router.replace(`/${storeId}/stock`); }, [router, storeId]);
    return null;
}
