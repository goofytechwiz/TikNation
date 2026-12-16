-- Ensure a volunteer's age-verification record belongs to the exact application
-- attached to the media-release request. Do not accept a different verified
-- application owned by the same account.
drop policy if exists "Age verified volunteers can request asset-specific releases"
on public.safety_media_release_requests;

create policy "Age verified volunteers can request asset-specific releases"
on public.safety_media_release_requests
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and consent_to_prepare_release = true
  and exists (
    select 1
    from public.safety_media_volunteer_applications a
    where a.id = safety_media_release_requests.application_id
      and a.user_id = (select auth.uid())
      and a.status = 'approved'
  )
  and exists (
    select 1
    from public.safety_volunteer_age_verifications v
    where v.application_id = safety_media_release_requests.application_id
      and v.user_id = (select auth.uid())
      and v.status = 'verified'
  )
);
