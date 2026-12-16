-- Constrain requested media placements to the choices shown in the client.
alter table public.safety_media_release_requests
  add constraint safety_media_release_channels_allowed
  check (channels <@ array['safety_center','educational_video','training_simulation','social_post']::text[]);