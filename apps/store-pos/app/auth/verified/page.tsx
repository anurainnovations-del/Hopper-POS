"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';

const CUSTOMER_DEEP_LINK = 'customerapp://auth/callback?verified=true';

export default function EmailVerifiedPage() {
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const timer = window.setTimeout(() => {
      window.location.href = CUSTOMER_DEEP_LINK;
    }, 3000);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px',
        background: 'linear-gradient(180deg, #fff7ed 0%, #ffedd5 100%)',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: '520px',
          background: '#ffffff',
          border: '1px solid #fed7aa',
          borderRadius: '16px',
          padding: '32px',
          textAlign: 'center',
          boxShadow: '0 12px 30px rgba(0, 0, 0, 0.08)',
        }}
      >
        <h1
          style={{
            margin: 0,
            color: '#9a3412',
            fontSize: '30px',
            lineHeight: 1.2,
          }}
        >
          Email verified
        </h1>
        <p
          style={{
            marginTop: '14px',
            marginBottom: '8px',
            color: '#7c2d12',
            fontSize: '16px',
            lineHeight: 1.6,
          }}
        >
          Your account is now verified. You can return to the app and sign in.
        </p>

        <p
          style={{
            marginTop: 0,
            marginBottom: '28px',
            color: '#9a3412',
            fontSize: '14px',
          }}
        >
          Opening the app automatically in {countdown}s...
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <a
            href={CUSTOMER_DEEP_LINK}
            style={{
              display: 'inline-block',
              background: '#ea580c',
              color: '#ffffff',
              textDecoration: 'none',
              padding: '12px 18px',
              borderRadius: '10px',
              fontWeight: 600,
            }}
          >
            Open Customer App
          </a>
          <Link
            href="/login"
            style={{
              display: 'inline-block',
              background: '#fff7ed',
              color: '#9a3412',
              textDecoration: 'none',
              border: '1px solid #fdba74',
              padding: '12px 18px',
              borderRadius: '10px',
              fontWeight: 600,
            }}
          >
            Go to Web Login
          </Link>
        </div>
      </section>
    </main>
  );
}
