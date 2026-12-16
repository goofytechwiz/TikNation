-- Remove the legacy permissive SELECT policy that bypassed follow-list privacy.
-- PostgreSQL combines permissive policies with OR, so the newer privacy-aware
-- policy was ineffective while this unconditional public policy remained.
drop policy if exists "Enable read access for all users" on public.follows;
