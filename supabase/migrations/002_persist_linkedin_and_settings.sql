-- Persist LinkedIn connection status on leads and cadence/template/Zoho settings on workspaces

alter table public.leads
  add column if not exists linkedin_status text not null default 'not_sent'
    check (linkedin_status in ('not_sent', 'pending', 'accepted')),
  add column if not exists linkedin_connected_on text;

update public.leads
set linkedin_status = 'accepted'
where status = 'connected'
  and linkedin_status = 'not_sent';

alter table public.workspaces
  add column if not exists cadence_t1_t2_days int not null default 3
    check (cadence_t1_t2_days between 1 and 30),
  add column if not exists cadence_t2_t3_days int not null default 4
    check (cadence_t2_t3_days between 1 and 30),
  add column if not exists touch_templates jsonb,
  add column if not exists zoho_region text not null default 'com'
    check (zoho_region in ('com', 'in', 'eu', 'com.au', 'uk', 'jp'));
