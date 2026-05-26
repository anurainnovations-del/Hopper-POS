# Registration and Email Confirmation Flow

## Current Behavior
Registration uses Supabase email-link confirmation (no in-app OTP screen).

1. User signs up in the customer app.
2. App shows a Check Your Email message and redirects user to Login.
3. Supabase sends a confirmation email.
4. User clicks the email link and is redirected to:
  - https://pedrosroving.auvfoodsinc.com/auth/verified?type=customer
5. Verified page auto-attempts deep link back to app and also provides manual open button.
6. User logs in after email is confirmed.

## App-side Rules

1. Unverified users are blocked from sign-in.
2. Users can resend confirmation email from Login.
3. Auth state only treats users as authenticated when:
  - user exists
  - email is confirmed
  - profile exists
  - role is CUSTOMER

## Files Involved

1. src/services/auth.service.ts
  - signUp sets emailRedirectTo to verified web page
  - resendConfirmationEmail resends signup confirmation with same redirect
  - signIn blocks unverified email

2. src/screens/RegisterScreen.tsx
  - after success, show Check Your Email and redirect to Login

3. src/screens/LoginScreen.tsx
  - shows Email Not Verified message
  - supports resend confirmation email action

4. src/contexts/AuthContext.tsx
  - enforces email_confirmed_at in authenticated gating

5. apps/store-pos/app/auth/verified/page.tsx
  - email verified landing page
  - auto deep-link attempt to customer app

## Removed From Flow

1. In-app OTP verification screen
2. OTP-specific navigation route
3. OTP-specific auth service methods and result fields

## Required Supabase Configuration

1. Enable email confirmation for Email provider.
2. Add allowlisted redirect URL:
  - https://pedrosroving.auvfoodsinc.com/auth/verified
3. Ensure confirmation email template is enabled.

## Status
Current flow is aligned to email-link verification and Login redirect.
