-- Cancel pending age checks when their volunteer application is closed.
-- Also make founder review require the exact application to remain approved.
alter table public.safety_volunteer_age_verifications
  drop constraint if exists safety_volunteer_age_verifications_status_check,
  add constraint safety_volunteer_age_verifications_status_check
    check (status in ('pending','verified','rejected','cancelled'));

alter table public.safety_volunteer_age_verifications
  drop constraint if exists safety_age_review_complete,
  add constraint safety_age_review_complete check (
    (status in ('pending','cancelled') and reviewed_at is null and reviewed_by is null)
    or (status in ('verified','rejected') and reviewed_at is not null and reviewed_by is not null)
  );

create or replace function public.cancel_pending_safety_age_verification_on_application_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.status in ('withdrawn','rejected') and old.status is distinct from new.status then
    update public.safety_volunteer_age_verifications
      set status = 'cancelled'
      where application_id = new.id
        and user_id = new.user_id
        and status = 'pending';
  end if;
  return new;
end;
$function$;

revoke all on function public.cancel_pending_safety_age_verification_on_application_close() from public, anon, authenticated;

drop trigger if exists safety_volunteer_application_close_age_check
  on public.safety_media_volunteer_applications;
create trigger safety_volunteer_application_close_age_check
  after update of status on public.safety_media_volunteer_applications
  for each row execute function public.cancel_pending_safety_age_verification_on_application_close();

create or replace function public.tiknation_founder_list_safety_age_verifications()
returns table (
  id uuid, application_id uuid, user_id uuid, status text, requested_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  return query
    select v.id, v.application_id, v.user_id, v.status, v.requested_at
    from public.safety_volunteer_age_verifications v
    join public.safety_media_volunteer_applications a
      on a.id = v.application_id
     and a.user_id = v.user_id
    where v.status = 'pending'
      and a.status = 'approved'
    order by v.requested_at asc
    limit 100;
end;
$function$;

create or replace function public.tiknation_founder_review_safety_age_verification(
  p_verification_id uuid, p_status text, p_method text, p_reviewer_note text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  if p_status not in ('verified','rejected') then
    raise exception 'Invalid age verification decision';
  end if;
  if p_method not in ('in_person','trusted_third_party','independent_document_check') then
    raise exception 'Invalid verification method';
  end if;
  if length(trim(coalesce(p_reviewer_note,''))) < 20 then
    raise exception 'A private review note of at least 20 characters is required';
  end if;

  update public.safety_volunteer_age_verifications v
    set status = p_status,
        verification_method = p_method,
        reviewer_note = left(trim(p_reviewer_note),1200),
        reviewed_by = (select auth.uid()),
        reviewed_at = now()
    from public.safety_media_volunteer_applications a
    where v.id = p_verification_id
      and v.status = 'pending'
      and a.id = v.application_id
      and a.user_id = v.user_id
      and a.status = 'approved';
  return found;
end;
$function$;

revoke all on function public.tiknation_founder_list_safety_age_verifications() from public, anon;
revoke all on function public.tiknation_founder_review_safety_age_verification(uuid,text,text,text) from public, anon;
grant execute on function public.tiknation_founder_list_safety_age_verifications() to authenticated;
grant execute on function public.tiknation_founder_review_safety_age_verification(uuid,text,text,text) to authenticated;
