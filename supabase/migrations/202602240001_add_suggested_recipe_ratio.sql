-- fn_suggested_recipe_ratio
-- Returns the average (quantity_used / units_produced) for a given product + ingredient
-- from the ingredient_usage_logs table. Used to suggest recipe ratios based on actual usage.

CREATE OR REPLACE FUNCTION fn_suggested_recipe_ratio(
    p_product_id BIGINT,
    p_ingredient_id UUID
)
RETURNS NUMERIC
LANGUAGE sql
STABLE
AS $$
    SELECT COALESCE(
        AVG(quantity_used::numeric / NULLIF(units_produced, 0)),
        0
    )
    FROM ingredient_usage_logs
    WHERE product_id = p_product_id
      AND ingredient_id = p_ingredient_id
      AND units_produced > 0;
$$;
