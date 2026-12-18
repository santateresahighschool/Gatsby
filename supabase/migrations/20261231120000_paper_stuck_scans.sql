-- Paper In: a scan left in 'reading' (the tab closed or the server died before paper_scan_finish) stops counting
-- against the monthly quota after two minutes. The model call times out at 45 seconds, so a live read still holds
-- its place and two admins still cannot both take the 30th.

create or replace function public._paper_left(p_school uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, 30 - (select count(*) from public.paper_scans
                            where school_id = p_school and month = public._paper_month(p_school, now())
                              and (status = 'read' or scanned_at > now() - interval '2 minutes')))::integer
$$;

revoke all on function public._paper_left(uuid) from public, anon, authenticated;
