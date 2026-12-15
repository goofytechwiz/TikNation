-- Private, minimal-data safety volunteer age verification and asset-specific release tracking.
-- Never store identity-document images, dates of birth, or volunteer media in these tables.

create table if not exists public.safety_volunteer_age_verifications (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.safety_media_volunteer_applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  verification_method text check (verification_method in ('in_person','trusted_third_party','independent_document_check')),
  reviewer_note text,
  constraint safety_age_review_complete check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null)
    or
    (status in ('verified','rejected') and reviewed_at is not null and reviewed_by is not null)
  )
);

create index if not exists safety_volunteer_age_queue_idx
  on public.safety_volunteer_age_verifications(status, requested_at desc);

alter table public.safety_volunteer_age_verifications enable row level security;
revoke all privileges on table public.safety_volunteer_age_verifications from anon, authenticated;
grant select (id,application_id,user_id,status,requested_at,reviewed_at,verification_method)
  on public.safety_volunteer_age_verifications to authenticated;
grant insert (application_id,user_id)
  on public.safety_volunteer_age_verifications to authenticated;

create policy "Volunteers can read their own age verification status"
  on public.safety_volunteer_age_verifications for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Approved volunteers can request age verification"
  on public.safety_volunteer_age_verifications for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.safety_media_volunteer_applications a
      where a.id = application_id and a.user_id = (select auth.uid()) and a.status = 'approved'
    )
  );

create table if not exists public.safety_media_release_requests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.safety_media_volunteer_applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_label text not null check (length(trim(asset_label)) between 3 and 120),
  media_type text not null check (media_type in ('photo','video')),
  asset_description text not null check (length(trim(asset_description)) between 10 and 1000),
  purpose text not null check (purpose in ('safety_awareness','fictionalized_training')),
  audience text not null check (audience in ('tiknation_only','public_web','social_channels')),
  channels text[] not null default '{}'::text[],
  requested_start_date date not null,
  requested_end_date date not null,
  consent_to_prepare_release boolean not null check (consent_to_prepare_release = true),
  terms_version text not null default '2026-12-15-v1',
  status text not null default 'pending' check (status in ('pending','release_recorded','rejected','withdrawn')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewer_note text,
  check (requested_end_date >= requested_start_date),
  check (cardinality(channels) <= 8),
  constraint safety_media_release_review_complete check (
    (status in ('pending','withdrawn') and reviewed_at is null and reviewed_by is null)
    or
    (status in ('release_recorded','rejected') and reviewed_at is not null and reviewed_by is not null)
  )
);

create index if not exists safety_media_release_queue_idx
  on public.safety_media_release_requests(status, requested_at desc);

alter table public.safety_media_release_requests enable row level security;
revoke all privileges on table public.safety_media_release_requests from anon, authenticated;
grant select (id,application_id,user_id,asset_label,media_type,asset_description,purpose,audience,channels,requested_start_date,requested_end_date,terms_version,status,requested_at,reviewed_at)
  on public.safety_media_release_requests to authenticated;
grant insert (application_id,user_id,asset_label,media_type,asset_description,purpose,audience,channels,requested_start_date,requested_end_date,consent_to_prepare_release,terms_version)
  on public.safety_media_release_requests to authenticated;
grant update (status)
  on public.safety_media_release_requests to authenticated;

create policy "Volunteers can read their own media release requests"
  on public.safety_media_release_requests for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Age verified volunteers can request asset-specific releases"
  on public.safety_media_release_requests for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and consent_to_prepare_release = true
    and exists (
      select 1 from public.safety_media_volunteer_applications a
      where a.id = application_id and a.user_id = (select auth.uid()) and a.status = 'approved'
    )
    and exists (
      select 1 from public.safety_volunteer_age_verifications v
      where v.application_id = application_id and v.user_id = (select auth.uid()) and v.status = 'verified'
    )
  );

create policy "Volunteers can withdraw pending media release requests"
  on public.safety_media_release_requests for update to authenticated
  using ((select auth.uid()) = user_id and status = 'pending')
  with check ((select auth.uid()) = user_id and status = 'withdrawn');

create or replace function public.tiknation_founder_list_safety_age_verifications()
returns table (
  id uuid, application_id uuid, user_id uuid, status text, requested_at timestamptz
)
language plpgsql security definer set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  return query
    select v.id,v.application_id,v.user_id,v.status,v.requested_at
    from public.safety_volunteer_age_verifications v
    where v.status = 'pending'
    order by v.requested_at asc limit 100;
end;
$function$;

create or replace function public.tiknation_founder_review_safety_age_verification(
  p_verification_id uuid, p_status text, p_method text, p_reviewer_note text
)
returns boolean
language plpgsql security definer set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  if p_status not in ('verified','rejected') then raise exception 'Invalid age verification decision'; end if;
  if p_method not in ('in_person','trusted_third_party','independent_document_check') then raise exception 'Invalid verification method'; end if;
  if length(trim(coalesce(p_reviewer_note,''))) < 20 then raise exception 'A private review note of at least 20 characters is required'; end if;
  update public.safety_volunteer_age_verifications
    set status=p_status, verification_method=p_method,
        reviewer_note=left(trim(p_reviewer_note),1200),
        reviewed_by=(select auth.uid()), reviewed_at=now()
    where id=p_verification_id and status='pending';
  return found;
end;
$function$;

create or replace function public.tiknation_founder_list_safety_media_release_requests()
returns table (
  id uuid, application_id uuid, user_id uuid, asset_label text, media_type text,
  asset_description text, purpose text, audience text, channels text[],
  requested_start_date date, requested_end_date date, status text, requested_at timestamptz
)
language plpgsql security definer set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  return query
    select r.id,r.application_id,r.user_id,r.asset_label,r.media_type,
      r.asset_description,r.purpose,r.audience,r.channels,
      r.requested_start_date,r.requested_end_date,r.status,r.requested_at
    from public.safety_media_release_requests r
    where r.status='pending'
    order by r.requested_at asc limit 100;
end;
$function$;

create or replace function public.tiknation_founder_review_safety_media_release(
  p_request_id uuid, p_status text, p_reviewer_note text
)
returns boolean
language plpgsql security definer set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  if p_status not in ('release_recorded','rejected') then raise exception 'Invalid media release decision'; end if;
  if length(trim(coalesce(p_reviewer_note,''))) < 20 then raise exception 'A private review note of at least 20 characters is required'; end if;
  if p_status='release_recorded' and position('signed release reviewed' in lower(p_reviewer_note))=0 then
    raise exception 'Confirm in the private note that the signed release was reviewed';
  end if;
  update public.safety_media_release_requests
    set status=p_status, reviewer_note=left(trim(p_reviewer_note),2000),
        reviewed_by=(select auth.uid()), reviewed_at=now()
    where id=p_request_id and status='pending';
  return found;
end;
$function$;

revoke all on function public.tiknation_founder_list_safety_age_verifications() from public, anon;
revoke all on function public.tiknation_founder_review_safety_age_verification(uuid,text,text,text) from public, anon;
revoke all on function public.tiknation_founder_list_safety_media_release_requests() from public, anon;
revoke all on function public.tiknation_founder_review_safety_media_release(uuid,text,text) from public, anon;
grant execute on function public.tiknation_founder_list_safety_age_verifications() to authenticated;
grant execute on function public.tiknation_founder_review_safety_age_verification(uuid,text,text,text) to authenticated;
grant execute on function public.tiknation_founder_list_safety_media_release_requests() to authenticated;
grant execute on function public.tiknation_founder_review_safety_media_release(uuid,text,text) to authenticated;
