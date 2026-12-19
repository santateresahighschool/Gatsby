-- Fake demo data for the Santa Teresa High School pilot. Every name here is invented.
-- Dates are relative to the day you run it, in the school's timezone, so the demo is
-- always "past, today (one shift live right now), upcoming". Safe to re-run: it starts
-- by truncating the app tables.

truncate public.schools cascade;

do $seed$
declare
  tz constant text := 'America/Los_Angeles';
  today constant date := (now() at time zone 'America/Los_Angeles')::date;
  sc uuid;
  hale uuid; raman uuid;
  spring uuid; fall uuid;
  firsts constant text[] := array['Ava','Leo','Noah','Sofia','Mia','Ethan','Isla','Lucas','Zoe','Mateo','Chloe','Owen','Nina','Kai','Ruby','Jonah','Tessa','Arlo','Maya','Eli','Luna','Theo','Anya','Caleb','Priya','Diego','June','Felix','Rosa','Hugo','Ines','Silas','Nora','Dev','Cleo','Amir','Wren','Jasper','Lena','Omar'];
  lasts constant text[] := array['Kim','Tran','Patel','Lopez','Nguyen','Garcia','Chen','Brooks','Singh','Reyes','Ito','Morgan','Rossi','Khan','Novak','Duarte','Hayes','Lindqvist','Okoye','Barros','Castillo','Vance','Mercer','Sato','Ferrante','Abbas','Whitfield','Park','Moreau','Dasgupta','Ellis','Quinn','Soto','Tanaka','Bellamy','Yilmaz','Hart','Ramos','Holm','Cruz'];
  stu uuid[] := '{}';
  stu_grade smallint[] := '{}';
  specs constant jsonb := $json$[
    {"t":"After-school help","loc":"Room 204","rule":"actual","h":2,"drop":true,"cap":15,"p":35,"from":-21,"until":14,"dow":[2,4],"start":"15:00","end":"16:30"},
    {"t":"Homecoming setup","loc":"Main gym","rule":"fixed","h":3,"cap":20,"p":45,"from":-11,"until":-10,"start":"07:00","end":"10:00"},
    {"t":"Spirit week poster making","loc":"Room 112","rule":"actual","h":2,"cap":10,"p":30,"from":-14,"until":-14,"start":"15:00","end":"17:00"},
    {"t":"Fall food drive sorting","loc":"Cafeteria","rule":"fixed","h":1,"cap":12,"p":40,"from":-6,"until":-6,"start":"12:30","end":"13:15"},
    {"t":"Campus cleanup","loc":"Quad","rule":"fixed","h":2,"cap":25,"p":55,"from":-4,"until":-4,"start":"15:00","end":"17:00"},
    {"t":"Toy drive sorting","loc":"Gym lobby","rule":"fixed","h":1,"cap":8,"p":30,"from":0,"until":0,"live":true},
    {"t":"Winter rally setup","loc":"Main gym","rule":"fixed","h":1.5,"cap":6,"p":90,"wl":3,"from":3,"until":3,"start":"06:45","end":"08:00"},
    {"t":"Spirit week poster making","loc":"Room 112","rule":"actual","h":2,"cap":10,"p":30,"from":3,"until":3,"start":"15:00","end":"17:00"},
    {"t":"Holiday food bank","loc":"Off campus","rule":"fixed","h":3,"cap":15,"p":25,"from":4,"until":4,"start":"09:00","end":"12:00"},
    {"t":"Library shelving","loc":"Library","rule":"actual","h":1,"cap":4,"p":20,"from":5,"until":12,"dow":[3],"start":"12:30","end":"13:15"},
    {"t":"Peer tutoring night","loc":"Library","rule":"actual","h":2,"cap":10,"p":30,"grades":[11,12],"from":6,"until":6,"start":"18:00","end":"20:00"},
    {"t":"Blood drive volunteers","loc":"Gym annex","rule":"fixed","h":2,"cap":10,"p":30,"grades":[11,12],"from":10,"until":10,"start":"09:00","end":"13:00"},
    {"t":"Open house guides","loc":"Front office","rule":"fixed","h":2,"cap":12,"p":0,"publish_in_days":2,"from":11,"until":11,"start":"17:00","end":"19:00"}
  ]$json$::jsonb;
  spec jsonb; ev uuid; sh record; d date;
  i int; n int; cap int; h int; b int;
  v_start timestamptz; v_end timestamptz;
  g record; v_in timestamptz; v_out timestamptz; v_auto boolean;
  v_ev2 uuid; v_sh1 uuid; v_sh2 uuid; v_ca uuid;
begin
  insert into public.schools (slug, name, timezone, student_domains, staff_domains, hours_goal, bell_schedule, no_school_dates, branding)
  values ('sths', 'Santa Teresa High School', tz, array['students.sths.example', 'students.esuhsd.org'], array['sths.example', 'esuhsd.org'], 40,
          '[{"name":"Period 1","start":"08:30","end":"09:25"},{"name":"Period 2","start":"09:30","end":"10:25"},{"name":"Brunch","start":"10:25","end":"10:40"},{"name":"Period 3","start":"10:45","end":"11:40"},{"name":"Lunch","start":"11:40","end":"12:20"},{"name":"Period 4","start":"12:25","end":"13:20"},{"name":"Period 5","start":"13:25","end":"14:20"},{"name":"Period 6","start":"14:25","end":"15:20"}]',
          array[today + 13, today + 14], '{"wordmark":"GATSBY","accent":"violet"}')
  returning id into sc;

  -- The pilot's goal is 25 hours a term (the insert above predates it).
  update public.schools set hours_goal = 25 where id = sc;

  -- Two terms relative to the run date: Fall just ended, Spring just began.
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (sc, 'Fall semester', today - 150, today - 7) returning id into fall;
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (sc, 'Spring semester', today - 6, today + 120) returning id into spring;

  -- Staff: an admin, a second staff member without admin, and one waiting for approval.
  insert into public.people (school_id, email, full_name, role, status) values
    (sc, 'daniel.hale@sths.example', 'Daniel Hale', 'staff', 'active') returning id into hale;
  insert into public.people (school_id, email, full_name, role, status) values
    (sc, 'priya.raman@sths.example', 'Priya Raman', 'staff', 'active') returning id into raman;
  insert into public.people (school_id, email, full_name, role, status) values
    (sc, 'marcus.okafor@sths.example', 'Marcus Okafor', 'staff', 'pending');
  update public.people set is_admin = true where id = hale;

  -- 40 students across four grades.
  for i in 1..40 loop
    stu := stu || gen_random_uuid();
    stu_grade := stu_grade || (9 + (i % 4))::smallint;
    insert into public.people (id, school_id, email, full_name, role, grade)
    values (stu[i], sc,
            lower(firsts[i] || '.' || lasts[((i * 7) % 40) + 1]) || '@students.sths.example',
            firsts[i] || ' ' || lasts[((i * 7) % 40) + 1], 'student', stu_grade[i]);
  end loop;

  -- Events and shifts.
  for spec in select * from jsonb_array_elements(specs) loop
    insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in, created_by)
    values (sc, spec->>'t', spec->>'loc', spec->>'rule', (spec->>'h')::numeric,
            coalesce((spec->>'drop')::boolean, false), hale)
    returning id into ev;
    for d in select x::date from generate_series(today + (spec->>'from')::int, today + (spec->>'until')::int, interval '1 day') x loop
      continue when d = any (array[today + 13, today + 14]);
      continue when spec ? 'dow' and not (extract(isodow from d)::int in (select jsonb_array_elements_text(spec->'dow')::int));
      if coalesce((spec->>'live')::boolean, false) then
        -- Snap to the quarter hour so a copy frozen at seed time reads like a real shift (7:00 to 8:00), never 7:03 to 8:03.
        v_start := date_trunc('hour', now()) + floor(extract(minute from now()) / 15) * interval '15 minutes';
        v_end := v_start + interval '1 hour';
      else
        v_start := (d + (spec->>'start')::time) at time zone tz;
        v_end := (d + (spec->>'end')::time) at time zone tz;
      end if;
      insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, grades, publish_at)
      values (ev, sc, v_start, v_end, (spec->>'cap')::int,
              case when spec ? 'grades' then (select array_agg(gr.v::smallint) from jsonb_array_elements_text(spec->'grades') gr(v)) end,
              case when spec ? 'publish_in_days' then now() + make_interval(days => (spec->>'publish_in_days')::int) end);
    end loop;
  end loop;

  -- Signups: a deterministic share of the students per shift; a full shift waitlists.
  for sh in
    select s.*, e.title, (select x from jsonb_array_elements(specs) x where x->>'t' = e.title limit 1) as spec
      from public.shifts s join public.events e on e.id = s.event_id order by s.starts_at
  loop
    n := 0;
    cap := sh.capacity + coalesce((sh.spec->>'wl')::int, 0);
    for i in 1..40 loop
      exit when n >= cap;
      h := abs(hashtext(sh.id::text || i::text)) % 100;
      continue when h >= (sh.spec->>'p')::int;
      continue when sh.grades is not null and not (stu_grade[i] = any (sh.grades));
      begin
        insert into public.signups (shift_id, person_id, slot, created_at)
        values (sh.id, stu[i], case when n < sh.capacity then 'confirmed' else 'waitlist' end,
                least(now() - interval '1 hour', sh.starts_at - interval '2 days') + make_interval(mins => i));
        n := n + 1;
      exception when others then
        null; -- an overlap with another seeded shift: skip this student
      end;
    end loop;
  end loop;

  -- Attendance for shifts that already happened or are live now.
  for g in
    select sg.id as signup_id, sg.shift_id, sg.person_id, s.starts_at, s.ends_at, e.credit_rule
      from public.signups sg join public.shifts s on s.id = sg.shift_id join public.events e on e.id = s.event_id
     where sg.slot = 'confirmed' and s.starts_at < now()
     order by s.starts_at, sg.seq
  loop
    b := abs(hashtext(g.signup_id::text)) % 100;
    if g.ends_at > now() then
      -- the live shift: the first few students are here now
      if (select count(*) from public.sessions where shift_id = g.shift_id) < 5 then
        insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
        values (g.signup_id, g.shift_id, g.person_id, g.starts_at + make_interval(mins => b % 6), 'kiosk_code');
      end if;
      continue;
    end if;
    v_auto := false;
    if b < 72 then
      v_in := g.starts_at + make_interval(mins => b % 8);
      v_out := g.ends_at - make_interval(mins => b % 5);
      if b % 13 = 0 then v_out := g.ends_at; v_auto := true; end if;
      insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method, auto_closed)
      values (g.signup_id, g.shift_id, g.person_id, v_in, v_out,
              (array['kiosk_code','poster_code','kiosk'])[1 + b % 3], v_auto);
    end if;
    if g.ends_at < now() - interval '3 days' then
      if b < 72 then
        perform public._credit_signup(g.signup_id, hale);
      else
        update public.signups set review_status = 'absent', reviewed_by = hale, reviewed_at = g.ends_at where id = g.signup_id;
      end if;
    end if;  -- newer shifts stay pending: that is the review deck
  end loop;

  -- Hours from before Gatsby, direct teacher edits (one voided) and hours requests.
  for i in 1..40 loop
    continue when i % 3 = 0;
    insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at, created_by)
    values (sc, stu[i], 'manual', 2 + ((i * 7) % 17), 'Carried over from the fall paper sign-in sheet',
            now() - interval '40 days', hale);
  end loop;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
  values (sc, stu[5], 'manual', 1.5, 'Stayed late to take down the assembly stage', hale);
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
  values (sc, stu[8], 'manual', 3, 'Entered by mistake, wrong student', raman);
  update public.hours_entries set voided_at = now(), voided_by = raman, void_reason = 'Wrong student'
   where person_id = stu[8] and reason = 'Entered by mistake, wrong student';

  insert into public.hours_requests (school_id, person_id, hours, description) values
    (sc, stu[2],  3, 'Volunteered at the Rotary canned food drive'),
    (sc, stu[11], 2, 'Tutored middle schoolers at my church on Saturdays'),
    (sc, stu[17], 4, 'Library summer reading program, six sessions');
  with r as (
    insert into public.hours_requests (school_id, person_id, hours, description, status, reviewed_by, reviewed_at)
    values (sc, stu[23], 2.5, 'Ran the 5K water station for the track team', 'approved', raman, now() - interval '5 days')
    returning *)
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, request_id, created_by)
    select school_id, person_id, 'request', hours, description, id, raman from r;
  insert into public.hours_requests (school_id, person_id, hours, description, status, reviewed_by, reviewed_at, review_note)
  values (sc, stu[30], 6, 'Played video games for a charity stream', 'rejected', raman, now() - interval '6 days',
          'Please bring a signed form from the organizer.');

  -- Two officers (trusted students who may run the door on the day of a shift).
  update public.people set is_officer = true, officer_since = now(), officer_by = hale
   where id in (stu[3], stu[9]);

  -- A few flagged sessions waiting in the review deck (a walk-in the door added, say).
  update public.sessions set attention_reasons = array['walk_in']
   where id in (select se.id from public.sessions se join public.signups sg on sg.id = se.signup_id
                 where sg.review_status = 'pending' and not se.needs_attention
                 order by se.checked_in_at desc, se.id limit 2);

  -- A scheduling clash: one student signed up for two evening shifts, then one shift moved onto the other.
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (sc, 'Coat drive sorting', 'Gym lobby', 'fixed', 1, hale) returning id into v_ev2;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_ev2, sc, (today + 5 + time '18:30') at time zone tz, (today + 5 + time '19:30') at time zone tz, 10)
  returning id into v_sh1;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_ev2, sc, (today + 5 + time '20:00') at time zone tz, (today + 5 + time '21:00') at time zone tz, 10)
  returning id into v_sh2;
  insert into public.signups (shift_id, person_id, slot) values (v_sh1, stu[40], 'confirmed'), (v_sh2, stu[40], 'confirmed');
  update public.shifts set starts_at = (today + 5 + time '19:00') at time zone tz,
                           ends_at = (today + 5 + time '20:00') at time zone tz where id = v_sh2;

  -- A dispute: a student the roster marked absent says they were there ("This is wrong").
  insert into public.hours_requests (school_id, person_id, hours, description, signup_id)
  select sc, sg.person_id, e.fixed_hours,
         'This is wrong: ' || e.title || ' on ' || to_char(s.starts_at at time zone tz, 'Dy Mon FMDD'), sg.id
    from public.signups sg join public.shifts s on s.id = sg.shift_id join public.events e on e.id = s.event_id
   where sg.state = 'active' and sg.slot = 'confirmed' and sg.review_status = 'absent' and s.ends_at < now()
     and not exists (select 1 from public.sessions se where se.signup_id = sg.id)
     and not exists (select 1 from public.hours_requests r where r.signup_id = sg.id)
   order by s.ends_at desc, sg.seq limit 1;

  -- Texting: fake 555 numbers in person_sms, most opted in and confirmed, one waiting to confirm, one who said STOP.
  for i in 1..7 loop
    insert into public.person_sms (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version,
                                   sms_opt_out_at, sms_opt_out_source, phone_confirmed_at)
    values (stu[i], '+141555501' || lpad(i::text, 2, '0'), now() - interval '10 days', 'hours_tab', 'v1',
            case when i = 7 then now() - interval '2 days' end, case when i = 7 then 'stop_reply' end,
            case when i <> 6 then now() - interval '10 days' end);
  end loop;

  -- Canvas: this term's assignment is planned (nothing is sent to Canvas until a teacher creates it), with a few fake links.
  insert into public.canvas_assignments (school_id, term_id, canvas_course_id, name, hours_goal, created_by)
  values (sc, spring, 1000001, 'Volunteer hours, spring semester', 25, hale) returning id into v_ca;
  for i in 1..5 loop
    insert into public.canvas_links (person_id, school_id, canvas_user_id, matched_by)
    values (stu[i], sc, 9000000 + i, case when i % 2 = 0 then 'email' else 'sis_id' end);
  end loop;
  perform public._canvas_enqueue_term(v_ca);
end
$seed$;
