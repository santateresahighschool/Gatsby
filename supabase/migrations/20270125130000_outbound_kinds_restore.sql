-- The shift_roles helper stored kind lists as '{a,b}'::text[], and texts_textbelt reads kinds back with a regex that only
-- knows ARRAY['a'::text], so it rebuilt outbound_messages_kind_check without open_role, checkout_ack, offer_claimed and
-- shift_cancelled. Every enqueue of those threw, and cancel_shift's per-signup block rolled back the removal with it.
-- Put the four back and store all three kind checks in the ARRAY form that later migrations parse.

create or replace function pg_temp.rebuild_kinds(p_table regclass, p_con text, p_add text[]) returns void
language plpgsql as $$
declare d text; v text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conrelid = p_table and conname = p_con;
  select array_agg(distinct x) into v from unnest(array_cat(array_cat(
    coalesce((select array_agg(m[1]) from regexp_matches(coalesce(d, ''), '''([a-z_0-9]+)''::text', 'g') m), '{}'),
    coalesce((select string_to_array(m[1], ',') from regexp_matches(coalesce(d, ''), '''\{([a-z_0-9,]*)\}''::text\[\]') m), '{}')),
    p_add)) x where x <> '';
  execute format('alter table %s drop constraint if exists %I', p_table, p_con);
  execute format('alter table %s add constraint %I check (kind = any (array[', p_table, p_con)
    || (select string_agg(quote_literal(x), ', ' order by x) from unnest(v) x) || ']))';
end $$;

select pg_temp.rebuild_kinds('public.outbound_messages', 'outbound_messages_kind_check',
  array['open_role', 'checkout_ack', 'offer_claimed', 'shift_cancelled']);
select pg_temp.rebuild_kinds('public.batches', 'batches_kind_check', '{}');
select pg_temp.rebuild_kinds('public.hours_entries', 'hours_entries_kind_check', '{}');
