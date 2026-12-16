-- Replace broad profile-table grants with the exact client fields the app uses.
-- Trust-and-safety details and server-managed fields stay inaccessible to clients.
revoke select, insert, update on table public.profiles from anon, authenticated;

grant select (id, username, display_name, bio, avatar_url)
  on table public.profiles to anon;
grant select (id, username, display_name, bio, avatar_url, security_state)
  on table public.profiles to authenticated;

grant insert (id, username, display_name, bio)
  on table public.profiles to authenticated;
grant update (display_name, bio, avatar_url)
  on table public.profiles to authenticated;
