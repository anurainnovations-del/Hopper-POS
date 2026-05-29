-- Ensure rider signup metadata is synchronized to rider records on auth signup.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  requested_role text;
  normalized_role text;
  requested_vehicle_type text;
  normalized_vehicle_type text;
  normalized_plate_number text;
BEGIN
  requested_role := upper(coalesce(NEW.raw_user_meta_data->>'role', 'CUSTOMER'));

  normalized_role := CASE requested_role
    WHEN 'RIDER' THEN 'RIDER'
    WHEN 'STORE_OWNER' THEN 'OWNER'
    WHEN 'OWNER' THEN 'OWNER'
    WHEN 'MANAGER' THEN 'STAFF'
    WHEN 'STAFF' THEN 'STAFF'
    WHEN 'ADMIN' THEN 'ADMIN'
    WHEN 'SUPER_ADMIN' THEN 'SUPER_ADMIN'
    ELSE 'CUSTOMER'
  END;

  BEGIN
    INSERT INTO public.profiles (id, role, full_name, phone)
    VALUES (
      NEW.id,
      normalized_role::public.user_role,
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'phone'
    )
    ON CONFLICT (id) DO UPDATE
    SET role = EXCLUDED.role,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Database error saving user profile (ID: %, Role: %): % (SQLSTATE: %)',
      NEW.id,
      normalized_role,
      SQLERRM,
      SQLSTATE;
  END;

  requested_vehicle_type := upper(
    coalesce(NEW.raw_user_meta_data->>'vehicle_type', '')
  );

  normalized_vehicle_type := CASE requested_vehicle_type
    WHEN 'BICYCLE' THEN 'BICYCLE'
    WHEN 'MOTORCYCLE' THEN 'MOTORCYCLE'
    WHEN 'CAR' THEN 'CAR'
    ELSE NULL
  END;

  normalized_plate_number := upper(
    regexp_replace(
      coalesce(NEW.raw_user_meta_data->>'plate_number', ''),
      '[^A-Za-z0-9]',
      '',
      'g'
    )
  );

  IF normalized_role = 'RIDER'
    AND normalized_vehicle_type IS NOT NULL
    AND length(normalized_plate_number) BETWEEN 6 AND 7 THEN

    IF EXISTS (
      SELECT 1
      FROM public.riders
      WHERE user_id = NEW.id
    ) THEN
      UPDATE public.riders
      SET vehicle_type = CASE normalized_vehicle_type
            WHEN 'BICYCLE' THEN 'BICYCLE'
            WHEN 'MOTORCYCLE' THEN 'MOTORCYCLE'
            WHEN 'CAR' THEN 'CAR'
            ELSE vehicle_type
          END,
          plate_number = normalized_plate_number
      WHERE user_id = NEW.id;
    ELSE
      INSERT INTO public.riders (
        user_id,
        vehicle_type,
        plate_number,
        is_available,
        status,
        rating
      )
      VALUES (
        NEW.id,
        CASE normalized_vehicle_type
          WHEN 'BICYCLE' THEN 'BICYCLE'
          WHEN 'MOTORCYCLE' THEN 'MOTORCYCLE'
          WHEN 'CAR' THEN 'CAR'
          ELSE NULL
        END,
        normalized_plate_number,
        false,
        'OFFLINE',
        0
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Backfill riders for existing accounts with rider metadata but missing rider rows.
WITH rider_metadata AS (
  SELECT
    u.id AS user_id,
    upper(coalesce(u.raw_user_meta_data->>'vehicle_type', '')) AS requested_vehicle_type,
    upper(
      regexp_replace(
        coalesce(u.raw_user_meta_data->>'plate_number', ''),
        '[^A-Za-z0-9]',
        '',
        'g'
      )
    ) AS plate_number
  FROM auth.users u
  JOIN public.profiles p
    ON p.id = u.id
  WHERE upper(coalesce(u.raw_user_meta_data->>'role', '')) = 'RIDER'
    AND upper(coalesce(p.role::text, '')) = 'RIDER'
)
INSERT INTO public.riders (
  user_id,
  vehicle_type,
  plate_number,
  is_available,
  status,
  rating
)
SELECT
  rm.user_id,
  CASE rm.requested_vehicle_type
    WHEN 'BICYCLE' THEN 'BICYCLE'
    WHEN 'MOTORCYCLE' THEN 'MOTORCYCLE'
    WHEN 'CAR' THEN 'CAR'
    ELSE NULL
  END,
  rm.plate_number,
  false,
  'OFFLINE',
  0
FROM rider_metadata rm
WHERE rm.requested_vehicle_type IN ('BICYCLE', 'MOTORCYCLE', 'CAR')
  AND length(rm.plate_number) BETWEEN 6 AND 7
  AND NOT EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.user_id = rm.user_id
  );
