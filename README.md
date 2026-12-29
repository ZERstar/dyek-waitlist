# DYEK waitlist

- `docs/` is the page, served by GitHub Pages. Plain HTML, CSS and JavaScript, with no build step.
- `supabase/schema.sql` sets up the sign-up list in Supabase.

## Open sign-ups

1. Run `supabase/schema.sql` in the Supabase SQL editor.
2. Put the project URL and the publishable key at the top of `docs/main.js`. The publishable key is meant to be public. Never put the secret key here.

Until both are set, the page says sign-ups aren't open yet. The list is in Supabase under Table Editor, `signups`.
