create table if not exists public.safety_media_volunteer_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  consented_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  status text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  adult_attestation boolean not null check (adult_attestation = true),
  participation_consent boolean not null check (participation_consent = true),
  media_consent boolean not null default false,
  media_types text[] not null default '{}'::text[],
  media_purpose text not null default 'safety_awareness' check (media_purpose in ('safety_awareness','fictionalized_training')),
  consent_version text not null default '2026-12-14-v1'
);

create unique index if not exists safety_media_one_active_application_per_user
  on public.safety_media_volunteer_applications(user_id)
  where status in ('pending','approved');

alter table public.safety_media_volunteer_applications enable row level security;

revoke all privileges on table public.safety_media_volunteer_applications from anon, authenticated;
grant select (id,user_id,created_at,consented_at,withdrawn_at,status,adult_attestation,participation_consent,media_consent,media_types,media_purpose,consent_version)
  on public.safety_media_volunteer_applications to authenticated;
grant insert (user_id,adult_attestation,participation_consent,media_consent,media_types,media_purpose,consent_version,consented_at)
  on public.safety_media_volunteer_applications to authenticated;
grant update (status,withdrawn_at)
  on public.safety_media_volunteer_applications to authenticated;

drop policy if exists "Volunteers can view their own safety media application" on public.safety_media_volunteer_applications;
create policy "Volunteers can view their own safety media application"
  on public.safety_media_volunteer_applications for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Adults can submit their own safety media application" on public.safety_media_volunteer_applications;
create policy "Adults can submit their own safety media application"
  on public.safety_media_volunteer_applications for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and adult_attestation = true
    and participation_consent = true
  );

drop policy if exists "Volunteers can withdraw their own application" on public.safety_media_volunteer_applications;
create policy "Volunteers can withdraw their own application"
  on public.safety_media_volunteer_applications for update to authenticated
  using ((select auth.uid()) = user_id and status in ('pending','approved'))
  with check ((select auth.uid()) = user_id and status = 'withdrawn' and withdrawn_at is not null);
