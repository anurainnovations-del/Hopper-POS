"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';

const CUSTOMER_DEEP_LINK = 'customerapp://auth/callback';

type CallbackState =
  | { kind: 'redirecting' }
  | { kind: 'error'; title: string; message: string; details?: string };

function getCallbackParams() {
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  const get = (key: string) => search.get(key) ?? hash.get(key);

  return {
    hasAuthPayload:
      Boolean(get('access_token')) ||
      Boolean(get('refresh_token')) ||
      Boolean(get('code')) ||
      Boolean(get('token_hash')),
    errorCode: get('error_code') ?? get('error') ?? undefined,
    errorDescription: get('error_description') ?? undefined,
  };
}

function mapCallbackError(errorCode?: string, errorDescription?: string) {
  const fullText = `${errorCode ?? ''} ${errorDescription ?? ''}`.toLowerCase();

  if (/already|verified|confirmed/.test(fullText)) {
    return {
      title: 'Already Verified',
      message: 'This email confirmation link was already used. You can log in from the app now.',
    };
  }

  if (/expired|otp_expired|token.*expired|link.*expired/.test(fullText)) {
    return {
      title: 'Link Expired',
      message: 'This verification link has expired. Request a new email and try again.',
    };
  }

  if (/invalid|malformed|not valid|not_found|access_denied/.test(fullText)) {
    return {
      title: 'Invalid Link',
      message: 'This callback link is invalid or no longer usable.',
    };
  }

  if (errorDescription) {
    return {
      title: 'Verification Failed',
      message: errorDescription,
    };
  }

  return {
    title: 'Invalid Callback',
    message: 'The callback data is missing or invalid. Please request a new email link.',
  };
}

export default function CustomerCallbackPage() {
  const [state, setState] = useState<CallbackState>({ kind: 'redirecting' });

  useEffect(() => {
    const { hasAuthPayload, errorCode, errorDescription } = getCallbackParams();

    if (errorCode || errorDescription) {
      const mapped = mapCallbackError(errorCode, errorDescription);
      setState({
        kind: 'error',
        title: mapped.title,
        message: mapped.message,
        details: errorCode,
      });
      return;
    }

    if (!hasAuthPayload) {
      const mapped = mapCallbackError();
      setState({ kind: 'error', title: mapped.title, message: mapped.message });
      return;
    }

    const deepLink = `${CUSTOMER_DEEP_LINK}${window.location.search}${window.location.hash}`;
    window.location.replace(deepLink);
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
          maxWidth: '560px',
          background: '#ffffff',
          border: '1px solid #fed7aa',
          borderRadius: '16px',
          padding: '28px',
          textAlign: 'center',
          boxShadow: '0 12px 30px rgba(0, 0, 0, 0.08)',
        }}
      >
        <h1
          style={{
            margin: 0,
            color: state.kind === 'error' ? '#9f1239' : '#9a3412',
            fontSize: '28px',
            lineHeight: 1.2,
          }}
        >
          {state.kind === 'error' ? state.title : 'Redirecting to Customer App'}
        </h1>
        <p
          style={{
            marginTop: '14px',
            marginBottom: '24px',
            color: state.kind === 'error' ? '#881337' : '#7c2d12',
            fontSize: '16px',
            lineHeight: 1.6,
          }}
        >
          {state.kind === 'error'
            ? state.message
            : 'If the app does not open automatically, use the button below.'}
        </p>

        {state.kind === 'error' && state.details ? (
          <p
            style={{
              marginTop: '-8px',
              marginBottom: '24px',
              color: '#be123c',
              fontSize: '13px',
              lineHeight: 1.5,
              wordBreak: 'break-word',
            }}
          >
            Error code: {state.details}
          </p>
        ) : null}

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
