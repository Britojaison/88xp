-- Batch target operations used by the Targets page and Team report.
-- The existing get_or_create_monthly_target function remains available to
-- callers that still need a single employee's target.

CREATE OR REPLACE FUNCTION public.get_or_create_monthly_targets_bulk(
    p_employee_ids uuid[],
    p_month integer,
    p_year integer
)
RETURNS TABLE(employee_id uuid, target_points numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_actor_id uuid;
BEGIN
    SELECT e.id
    INTO v_actor_id
    FROM public.employees AS e
    WHERE lower(e.email) = lower(auth.jwt() ->> 'email')
      AND e.rank = 1
    LIMIT 1;

    IF v_actor_id IS NULL THEN
        RAISE EXCEPTION 'Only rank 1 employees can access team targets';
    END IF;

    IF p_month < 1 OR p_month > 12 THEN
        RAISE EXCEPTION 'Month must be between 1 and 12';
    END IF;

    INSERT INTO public.monthly_targets (employee_id, month, year, target_points)
    SELECT DISTINCT requested.id, p_month, p_year, 100
    FROM unnest(coalesce(p_employee_ids, ARRAY[]::uuid[])) AS requested(id)
    JOIN public.employees AS e ON e.id = requested.id
    WHERE e.is_admin IS FALSE
    ON CONFLICT ON CONSTRAINT monthly_targets_employee_id_month_year_key DO NOTHING;

    RETURN QUERY
    SELECT requested.id, mt.target_points
    FROM (
        SELECT DISTINCT unnest(coalesce(p_employee_ids, ARRAY[]::uuid[])) AS id
    ) AS requested
    JOIN public.employees AS e ON e.id = requested.id AND e.is_admin IS FALSE
    JOIN public.monthly_targets AS mt
      ON mt.employee_id = requested.id
     AND mt.month = p_month
     AND mt.year = p_year;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_monthly_targets_bulk(
    p_targets jsonb,
    p_month integer,
    p_year integer,
    p_updated_at timestamptz
)
RETURNS TABLE(employee_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_actor_id uuid;
BEGIN
    SELECT e.id
    INTO v_actor_id
    FROM public.employees AS e
    WHERE lower(e.email) = lower(auth.jwt() ->> 'email')
      AND e.rank = 1
    LIMIT 1;

    IF v_actor_id IS NULL THEN
        RAISE EXCEPTION 'Only rank 1 employees can update team targets';
    END IF;

    IF p_month < 1 OR p_month > 12 THEN
        RAISE EXCEPTION 'Month must be between 1 and 12';
    END IF;

    IF jsonb_typeof(coalesce(p_targets, '[]'::jsonb)) <> 'array' THEN
        RAISE EXCEPTION 'Targets must be provided as an array';
    END IF;

    RETURN QUERY
    WITH requested AS (
        SELECT DISTINCT ON (input.employee_id)
            input.employee_id,
            input.target_points
        FROM jsonb_to_recordset(coalesce(p_targets, '[]'::jsonb))
            AS input(employee_id uuid, target_points numeric)
        ORDER BY input.employee_id
    ), updated AS (
        UPDATE public.monthly_targets AS mt
        SET target_points = requested.target_points,
            updated_at = coalesce(p_updated_at, now()),
            updated_by = v_actor_id
        FROM requested
        WHERE mt.employee_id = requested.employee_id
          AND mt.month = p_month
          AND mt.year = p_year
        RETURNING mt.employee_id
    )
    SELECT updated.employee_id FROM updated;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_or_create_monthly_targets_bulk(uuid[], integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_monthly_targets_bulk(jsonb, integer, integer, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_or_create_monthly_targets_bulk(uuid[], integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_monthly_targets_bulk(jsonb, integer, integer, timestamptz) TO authenticated;
