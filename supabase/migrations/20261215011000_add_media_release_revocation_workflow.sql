-- Preserve volunteer control after consent: pending requests withdraw; recorded releases require a stop-use review.
alter table public.safety_media_release_requests
  drop constraint if exists safety_media_release_requests_status_check,
  add constraint safety_media_release_requests_status_check
    check (status in ('pending','release_recorded','rejected','withdrawn','revocation_requested','revoked'));

alter table public.safety_media_release_requests
  drop constraint if exists safety_media_release_review_complete,
  add constraint safety_media_release_review_complete check (
    (status in ('pending','withdrawn') and reviewed_at is null and reviewed_by is null)
    or (status in ('release_recorded','rejected','revocation_requested','revoked')
        and reviewed_at is not null and reviewed_by is not null)
  );

drop policy if exists "Volunteers can withdraw pending media release requests" on public.safety_media_release_requests;
create policy "Volunteers can withdraw or request stop-use for their own releases"
  on public.safety_media_release_requests for update to authenticated
  using ((select auth.uid()) = user_id and status in ('pending','release_recorded'))
  with check ((select auth.uid()) = user_id and status in ('withdrawn','revocation_requested'));

create or replace function public.enforce_safety_media_release_transition()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  if not (
    (old.status='pending' and new.status in ('withdrawn','release_recorded','rejected'))
    or (old.status='release_recorded' and new.status in ('revocation_requested','revoked'))
    or (old.status='revocation_requested' and new.status='revoked')
  ) then
    raise exception 'Invalid media release status transition';
  end if;
  return new;
end;
$function$;

drop trigger if exists safety_media_release_transition_guard on public.safety_media_release_requests;
create trigger safety_media_release_transition_guard
  before update of status on public.safety_media_release_requests
  for each row execute function public.enforce_safety_media_release_transition();

create or replace function public.cascade_safety_volunteer_withdrawal()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  if new.status in ('withdrawn','rejected') and old.status is distinct from new.status then
    update public.safety_media_release_requests
      set status=case when status='pending' then 'withdrawn' else 'revocation_requested' end
      where application_id=new.id and user_id=new.user_id
        and status in ('pending','release_recorded');
  end if;
  return new;
end;
$function$;

drop trigger if exists safety_volunteer_application_withdrawal_cascade on public.safety_media_volunteer_applications;
create trigger safety_volunteer_application_withdrawal_cascade
  after update of status on public.safety_media_volunteer_applications
  for each row execute function public.cascade_safety_volunteer_withdrawal();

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
    where r.status in ('pending','revocation_requested')
    order by case when r.status='revocation_requested' then 0 else 1 end, r.requested_at asc
    limit 100;
end;
$function$;

create or replace function public.tiknation_founder_review_safety_media_release(
  p_request_id uuid, p_status text, p_reviewer_note text
)
returns boolean
language plpgsql security definer set search_path = ''
as $function$
declare
  expected_status text;
begin
  perform moderator_private.assert_tiknation_founder();
  if p_status not in ('release_recorded','rejected','revoked') then raise exception 'Invalid media release decision'; end if;
  if length(trim(coalesce(p_reviewer_note,''))) < 20 then raise exception 'A private review note of at least 20 characters is required'; end if;
  if p_status='release_recorded' and position('signed release reviewed' in lower(p_reviewer_note))=0 then
    raise exception 'Confirm in the private note that the signed release was reviewed';
  end if;
  if p_status='revoked' and position('future use stopped' in lower(p_reviewer_note))=0 then
    raise exception 'Confirm in the private note that future use has stopped';
  end if;
  expected_status:=case when p_status='revoked' then 'revocation_requested' else 'pending' end;
  update public.safety_media_release_requests
    set status=p_status, reviewer_note=left(trim(p_reviewer_note),2000),
        reviewed_by=(select auth.uid()), reviewed_at=now()
    where id=p_request_id and status=expected_status;
  return found;
end;
$function$;

revoke all on function public.enforce_safety_media_release_transition() from public, anon, authenticated;
revoke all on function public.cascade_safety_volunteer_withdrawal() from public, anon, authenticated;
revoke all on function public.tiknation_founder_list_safety_media_release_requests() from public, anon;
revoke all on function public.tiknation_founder_review_safety_media_release(uuid,text,text) from public, anon;
grant execute on function public.tiknation_founder_list_safety_media_release_requests() to authenticated;
grant execute on function public.tiknation_founder_review_safety_media_release(uuid,text,text) to authenticated;