-- Roster import with grade optional (ADR 0067). An SIS export often has no grade column: a blank grade used to reject
-- the row, now it lands as a student with no grade, who gets one by an admin edit or through the join link. A grade that is given but is not 9 to
-- 12 is still refused, so a typo is never silently dropped. Only _roster_scan changes; preview and import read it.
-- Idempotent.

-- Judges every pasted row for one school. The verdict is the first that applies: name, email, grade (9 to 12 when given;
-- a blank grade is fine and lands as no grade, ADR 0067),
-- duplicate (the same address again further down), exists (already on this school's roster, any role) or new.
-- off_domain marks an address outside the school's student domains: a personal address may sit on a roster (ADR 0039),
-- so it is allowed and only counted. Names collapse inner spaces; addresses are lowercased.
create or replace function public._roster_scan(p_school uuid, p_rows jsonb)
returns table (idx integer, email text, full_name text, grade smallint, verdict text, off_domain boolean)
language sql stable security definer set search_path = '' as $$
  with raw as (
    select o.n::integer as idx,
           lower(trim(coalesce(o.r ->> 'email', ''))) as email,
           regexp_replace(trim(coalesce(o.r ->> 'name', '')), '\s+', ' ', 'g') as nm,
           trim(coalesce(o.r ->> 'grade', '')) as gr_raw,
           case when trim(coalesce(o.r ->> 'grade', '')) ~ '^(9|10|11|12)$' then trim(o.r ->> 'grade')::smallint end as gr
      from jsonb_array_elements(p_rows) with ordinality as o(r, n)
  ), judged as (
    select r.*,
           (r.email ~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' and length(r.email) <= 254) as email_ok,
           row_number() over (partition by r.email order by r.idx) as nth
      from raw r
  )
  select j.idx, j.email, j.nm, j.gr,
         case when length(j.nm) = 0 or length(j.nm) > 120 then 'name'
              when not j.email_ok then 'email'
              when j.gr is null and j.gr_raw <> '' then 'grade'
              when j.nth > 1 then 'duplicate'
              when exists (select 1 from public.people p where p.school_id = p_school and p.email = j.email) then 'exists'
              else 'new' end,
         j.email_ok and not (split_part(j.email, '@', 2) = any (s.student_domains))
    from judged j cross join public.schools s
   where s.id = p_school
   order by j.idx
$$;
