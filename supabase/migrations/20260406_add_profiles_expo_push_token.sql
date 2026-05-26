-- Add Expo push token storage for customer push notifications.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS expo_push_token text;

COMMENT ON COLUMN public.profiles.expo_push_token IS
  'Expo push token used for remote order status notifications.';
