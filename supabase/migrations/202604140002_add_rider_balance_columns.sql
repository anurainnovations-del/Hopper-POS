-- Persist rider remittance balances so admin UI can read direct columns.

ALTER TABLE public.riders
ADD COLUMN IF NOT EXISTS total_cod_collected numeric(12,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS pending_remittance_amount numeric(12,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS balance_to_remit numeric(12,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS rider_earnings_balance numeric(12,2) NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.refresh_rider_financials(p_rider_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gross_cod numeric(12,2) := 0;
  v_verified_remittances numeric(12,2) := 0;
  v_pending_remittances numeric(12,2) := 0;
  v_earnings numeric(12,2) := 0;
  v_total_cod_collected numeric(12,2) := 0;
  v_balance_to_remit numeric(12,2) := 0;
BEGIN
  IF p_rider_id IS NULL THEN
    RETURN;
  END IF;

  SELECT coalesce(sum(o.total_amount), 0)::numeric(12,2)
  INTO v_gross_cod
  FROM public.orders o
  WHERE o.rider_id = p_rider_id
    AND o.order_type = 'DELIVERY'
    AND o.payment_method = 'COD'
    AND o.status IN ('DELIVERED', 'COMPLETED');

  SELECT coalesce(sum(o.delivery_fee), 0)::numeric(12,2)
  INTO v_earnings
  FROM public.orders o
  WHERE o.rider_id = p_rider_id
    AND o.order_type = 'DELIVERY'
    AND o.status IN ('DELIVERED', 'COMPLETED');

  SELECT coalesce(sum(r.amount_claimed), 0)::numeric(12,2)
  INTO v_verified_remittances
  FROM public.remittances r
  WHERE r.rider_id = p_rider_id
    AND r.status = 'verified';

  SELECT coalesce(sum(r.amount_claimed), 0)::numeric(12,2)
  INTO v_pending_remittances
  FROM public.remittances r
  WHERE r.rider_id = p_rider_id
    AND r.status = 'pending';

  v_total_cod_collected := greatest(v_gross_cod - v_verified_remittances, 0);
  v_balance_to_remit := greatest(v_total_cod_collected - v_pending_remittances, 0);

  UPDATE public.riders
  SET total_cod_collected = v_total_cod_collected,
      pending_remittance_amount = v_pending_remittances,
      balance_to_remit = v_balance_to_remit,
      rider_earnings_balance = greatest(v_earnings, 0)
  WHERE id = p_rider_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.refresh_rider_financials(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.on_orders_refresh_rider_financials()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_rider_financials(OLD.rider_id);
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.rider_id IS DISTINCT FROM OLD.rider_id THEN
    PERFORM public.refresh_rider_financials(OLD.rider_id);
  END IF;

  PERFORM public.refresh_rider_financials(NEW.rider_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_refresh_rider_financials ON public.orders;
CREATE TRIGGER trg_orders_refresh_rider_financials
AFTER INSERT OR UPDATE OR DELETE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.on_orders_refresh_rider_financials();

CREATE OR REPLACE FUNCTION public.on_remittances_refresh_rider_financials()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_rider_financials(OLD.rider_id);
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.rider_id IS DISTINCT FROM OLD.rider_id THEN
    PERFORM public.refresh_rider_financials(OLD.rider_id);
  END IF;

  PERFORM public.refresh_rider_financials(NEW.rider_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_remittances_refresh_rider_financials ON public.remittances;
CREATE TRIGGER trg_remittances_refresh_rider_financials
AFTER INSERT OR UPDATE OR DELETE ON public.remittances
FOR EACH ROW
EXECUTE FUNCTION public.on_remittances_refresh_rider_financials();

DO $$
DECLARE
  v_rider_id uuid;
BEGIN
  FOR v_rider_id IN (SELECT id FROM public.riders)
  LOOP
    PERFORM public.refresh_rider_financials(v_rider_id);
  END LOOP;
END $$;
