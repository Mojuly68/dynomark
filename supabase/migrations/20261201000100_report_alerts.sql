-- Crew: email the studio when a report arrives. An hourly check posts to a Formspree form; no names leave the
-- database, only how many reports there are and their reasons (from the app's fixed list).
-- At most 3 messages in 24 hours and 15 in 31 days. A failed message is sent again on a later check. Open reports get one reminder a day.
-- RUN 30 Nov 2026 (dynomark-crew, with row security on the private tables). Form: Formspree "DYNOMARK reports" (form ids are public by design).

create extension if not exists pg_net;
create extension if not exists pg_cron;

alter table public.reports add column if not exists alerted_at timestamptz;
alter table public.reports add column if not exists handled_at timestamptz;
-- Climbers may only fill in the report itself, never mark one as sent or handled.
revoke insert on public.reports from authenticated;
grant insert (reporter, reported, post_id, reason) on public.reports to authenticated;

-- Not reachable through the API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.report_alert_settings (
  one boolean primary key default true check (one),
  endpoint text not null check (endpoint ~ '^https://formspree\.io/f/[a-z0-9]+$'),
  enabled boolean not null default true
);
create table if not exists private.report_alert_log (
  id bigint generated always as identity primary key,
  request_id bigint not null,
  report_ids bigint[] not null,
  sent_at timestamptz not null default now(),
  ok boolean            -- null until the answer is known
);

insert into private.report_alert_settings (endpoint) values ('https://formspree.io/f/mwlodnow')
  on conflict (one) do update set endpoint = excluded.endpoint;

create or replace function private.check_reports() returns void
language plpgsql security definer set search_path = '' as $$
declare
  cfg private.report_alert_settings;
  l private.report_alert_log;
  code integer;
  answered boolean;
  ids bigint[];
  n integer;
  total integer;
  reasons text;
  fresh boolean := true;
  req bigint;
begin
  select * into cfg from private.report_alert_settings;
  if not found or not cfg.enabled then return; end if;

  -- 1. What became of earlier messages? (pg_net keeps answers for a few hours.)
  for l in select * from private.report_alert_log where ok is null loop
    select r.status_code, true into code, answered from net._http_response r where r.id = l.request_id;
    if answered is true and code between 200 and 299 then
      update private.report_alert_log set ok = true where id = l.id;
    elsif answered is true or l.sent_at < now() - interval '30 minutes' then
      update private.report_alert_log set ok = false where id = l.id;
      update public.reports set alerted_at = null where id = any (l.report_ids) and handled_at is null;
    end if;
    code := null; answered := null;
  end loop;

  -- 2. Never more than 3 messages in 24 hours or 15 in 31 days: Formspree's monthly allowance is shared with the studio's contact form.
  if (select count(*) from private.report_alert_log where sent_at > now() - interval '24 hours') >= 3
     or (select count(*) from private.report_alert_log where sent_at > now() - interval '31 days') >= 15 then return; end if;

  -- 3. New reports, or a daily reminder while some are still open.
  select array_agg(id), count(*) into ids, n from public.reports where alerted_at is null and handled_at is null;
  if coalesce(n, 0) = 0 then
    fresh := false;
    if exists (select 1 from private.report_alert_log where sent_at > now() - interval '24 hours') then return; end if;
    select array_agg(id), count(*) into ids, n from public.reports where handled_at is null;
    if coalesce(n, 0) = 0 then return; end if;
  end if;
  select count(*) into total from public.reports where handled_at is null;

  -- Only the app's own reasons go into the email; anything else is "Other".
  select string_agg(reason || case when c > 1 then ' x' || c else '' end, ', ' order by reason) into reasons from (
    select case when reason in ('Offensive username', 'Offensive photo', 'Harassment or bullying', 'Spam or fake account', 'Something else')
                then reason else 'Other' end as reason, count(*) as c
      from public.reports where id = any (ids) group by 1) t;

  req := net.http_post(
    url := cfg.endpoint,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
    body := jsonb_build_object(
      '_subject', case when fresh then n || ' new Crew report' || case when n > 1 then 's' else '' end
                       else 'Reminder: ' || n || ' Crew report' || case when n > 1 then 's' else '' end || ' still open' end,
      'reasons', reasons,
      'open_reports', total,
      'message', 'Open Supabase, Table Editor, reports. When done, fill in handled_at on the row.',
      'link', 'https://supabase.com/dashboard/project/eiiisquvxaveefwdzqyq/editor'),
    timeout_milliseconds := 10000);
  insert into private.report_alert_log (request_id, report_ids) values (req, ids);
  update public.reports set alerted_at = now() where id = any (ids);
end $$;
revoke all on function private.check_reports() from public, anon, authenticated;

select cron.schedule('crew-report-alerts', '7 * * * *', 'select private.check_reports()');

-- Turn off:  update private.report_alert_settings set enabled = false;
-- Remove:    select cron.unschedule('crew-report-alerts');
