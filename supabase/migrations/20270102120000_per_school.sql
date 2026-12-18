-- School facts come from the school row: the paper month is read in the school's own timezone, with no fallback zone.
-- A school that does not exist yields null instead of quietly borrowing another school's clock.
create or replace function public._paper_month(p_school uuid, p_at timestamptz) returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', p_at at time zone (select timezone from public.schools where id = p_school))::date
$$;
