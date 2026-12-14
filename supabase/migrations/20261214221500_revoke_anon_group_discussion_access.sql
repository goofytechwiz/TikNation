-- Group discussions are private to signed-in group members.
-- Remove inherited anonymous table privileges; authenticated access remains governed by RLS.
revoke all privileges on table public.community_discussion_posts from anon;
revoke all privileges on table public.community_discussion_comments from anon;
