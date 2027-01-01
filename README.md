# DYEK waitlist

- `docs/` is the built page, served by GitHub Pages. It is generated, so don't edit it by hand.
- `supabase/schema.sql` sets up the sign-up list in Supabase. The list is under Table Editor, `signups`.

The key inside the page is Supabase's publishable key, which is meant to be public and can only add a sign-up. Never put the secret key here.
