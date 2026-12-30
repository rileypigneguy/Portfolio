-- One row for each step of a visit, and which weekly summaries have gone out. The tables sit in a
-- schema the API doesn't expose, so the site's key can only call the three functions below.
create schema visits;

create table visits.steps (
  visit uuid not null,                                     -- random, lapses after 30 minutes
  step text not null check (step in ('page', 'try', 'finish', 'start', 'sent')),
  detail text not null check (length(detail) <= 40),       -- which page or demo
  source text not null check (source ~ '^[a-z0-9-]{0,40}$'), -- the ?from= tag, or empty
  at timestamptz not null default now(),
  primary key (visit, step, detail)                        -- a repeated step counts once
);
create index steps_at on visits.steps (at);

create table visits.summaries (
  week date primary key,                                   -- the Monday it starts on, in Perth
  sent_at timestamptz not null default now()
);

alter table visits.steps enable row level security;
alter table visits.summaries enable row level security;

-- The daily limit is far more than real visitors make. It stops a flood of made-up steps.
-- Enquiries are always counted.
create function public.visits_add_step(p_visit uuid, p_step text, p_detail text, p_source text)
returns void language sql security definer set search_path = '' as $$
  insert into visits.steps (visit, step, detail, source)
  select p_visit, p_step, p_detail, p_source
  where p_step = 'sent'
     or (select count(*) from visits.steps where at > now() - interval '1 day') < 5000
  on conflict do nothing;
$$;

-- The numbers for the last full week, Monday to Sunday in Perth, beside the week before.
-- Null if that summary has gone out, or if nothing was counted before the week ended.
create function public.visits_weekly_summary(p_now timestamptz default now())
returns jsonb language sql stable security definer set search_path = '' as $$
  with bounds as (
    select monday::date - 7 as week,
           (monday - interval '14 days') at time zone 'Australia/Perth' as before,
           (monday - interval '7 days') at time zone 'Australia/Perth' as start,
           monday at time zone 'Australia/Perth' as finish
    from (select date_trunc('week', p_now at time zone 'Australia/Perth') as monday) as m
  ),
  recent as (
    select s.*, s.at >= b.start as current
    from visits.steps s, bounds b where s.at >= b.before and s.at < b.finish
  ),
  totals as (
    select w.current, jsonb_build_object(
      'visits', count(distinct visit),
      'tried', count(distinct visit) filter (where step = 'try'),
      'finished', count(distinct visit) filter (where step = 'finish'),
      'started', count(distinct visit) filter (where step = 'start'),
      'sent', count(distinct visit) filter (where step = 'sent')) as numbers
    from (values (true), (false)) as w (current) left join recent r on r.current = w.current
    group by w.current
  ),
  batches as (
    select source, count(distinct visit) as visits,
           count(distinct visit) filter (where step = 'try') as tried,
           count(distinct visit) filter (where step = 'sent') as sent
    from recent where current group by source
  ),
  pages as (
    select detail, count(distinct visit) as visits from recent where current and step = 'page' group by detail
  ),
  demos as (
    select detail, count(distinct visit) filter (where step = 'try') as tried,
           count(distinct visit) filter (where step = 'finish') as finished
    from recent where current and step in ('try', 'finish') group by detail
  )
  select jsonb_build_object(
    'week', b.week,
    'now', (select numbers from totals where current),
    'before', (select numbers from totals where not current),
    'batches', coalesce((select jsonb_agg(x order by x.source = '', x.visits desc, x.source) from batches x), '[]'),
    'pages', coalesce((select jsonb_agg(x order by x.visits desc, x.detail) from pages x), '[]'),
    'demos', coalesce((select jsonb_agg(x order by x.tried desc, x.detail) from demos x), '[]'))
  from bounds b
  where not exists (select from visits.summaries where week = b.week)
    and exists (select from visits.steps where at < b.finish);
$$;

create function public.visits_summary_sent(p_week date)
returns void language sql security definer set search_path = '' as $$
  insert into visits.summaries (week) values (p_week) on conflict do nothing;
$$;

-- The site calls these from its server, with the publishable key as the `anon` role.
revoke execute on function public.visits_add_step, public.visits_weekly_summary, public.visits_summary_sent from public, authenticated;
grant execute on function public.visits_add_step, public.visits_weekly_summary, public.visits_summary_sent to anon;
