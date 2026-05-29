-- Fix rider signup failure when staffs.staff_id has no unique constraint.
-- Replaces ON CONFLICT (staff_id) logic with update-then-insert handling.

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

	IF normalized_role = 'RIDER' THEN
		BEGIN
			-- Avoid ON CONFLICT (staff_id): some environments do not have a unique
			-- or exclusion constraint on staffs.staff_id.
			UPDATE public.staffs
			SET is_verified = COALESCE(public.staffs.is_verified, false)
			WHERE staff_id = NEW.id;

			IF NOT FOUND THEN
				BEGIN
					INSERT INTO public.staffs (staff_id, is_verified)
					VALUES (NEW.id, false);
				EXCEPTION
					WHEN unique_violation THEN
						UPDATE public.staffs
						SET is_verified = COALESCE(public.staffs.is_verified, false)
						WHERE staff_id = NEW.id;
				END;
			END IF;
		EXCEPTION
			WHEN undefined_table OR undefined_column THEN
				NULL;
			WHEN not_null_violation THEN
				-- Some deployments may enforce a required store_id on staffs.
				-- Skip implicit insert so signup is not blocked.
				NULL;
		END;
	END IF;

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
