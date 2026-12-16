alter table public.safety_media_volunteer_applications
  add column if not exists reviewer_note text,
  add column if not exists reviewed_by uuid references auth.users(id),
  add column if not exists reviewed_at timestamptz;

create or replace function public.tiknation_founder_list_safety_volunteer_applications()
returns table (
  id uuid, user_id uuid, created_at timestamptz, status text,
  adult_attestation boolean, participation_consent boolean,
  media_consent boolean, media_types text[], media_purpose text,
  consent_version text, reviewer_note text
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  return query
    select a.id,a.user_id,a.created_at,a.status,a.adult_attestation,
      a.participation_consent,a.media_consent,a.media_types,a.media_purpose,
      a.consent_version,a.reviewer_note
    from public.safety_media_volunteer_applications a
    order by case when a.status='pending' then 0 else 1 end, a.created_at desc
    limit 100;
end;
$function$;

create or replace function public.tiknation_founder_review_safety_volunteer_application(
  p_application_id uuid, p_status text, p_reviewer_note text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform moderator_private.assert_tiknation_founder();
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid review decision';
  end if;
  if length(trim(coalesce(p_reviewer_note,''))) < 12 then
    raise exception 'A review note of at least 12 characters is required';
  end if;
  update public.safety_media_volunteer_applications
    set status=p_status, reviewer_note=left(trim(p_reviewer_note),2000),
        reviewed_by=(select auth.uid()), reviewed_at=now()
    where id=p_application_id and status='pending';
  return found;
end;
$function$;

revoke all on function public.tiknation_founder_list_safety_volunteer_applications() from public, anon;
revoke all on function public.tiknation_founder_review_safety_volunteer_application(uuid,text,text) from public, anon;
grant execute on function public.tiknation_founder_list_safety_volunteer_applications() to authenticated;
grant execute on function public.tiknation_founder_review_safety_volunteer_application(uuid,text,text) to authenticated;
