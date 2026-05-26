"use client";

import { useEffect } from 'react';

export default function Callback() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get('type');
    params.delete('type');

    const query = params.toString();
    const queryAndHash = `${query ? `?${query}` : ''}${window.location.hash}`;

    if (type === 'rider') {
      window.location.replace(`/auth/callback/rider${queryAndHash}`);
    } else if (type === 'customer') {
      window.location.replace(`/auth/callback/customer${queryAndHash}`);
    } else {
      window.location.replace('/');
    }
  }, []);

  return <p>Redirecting...</p>;
}
