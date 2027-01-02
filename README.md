# DYEK waitlist

- `docs/` is the built site, served by GitHub Pages. It is generated, so don't edit it by hand.
- `docs/admin/` is the private dashboard. The page is public but holds no data: the database answers only accounts on its access list.
- `supabase/schema.sql` sets up the sign-up list. `supabase/analytics.sql`, run after it, adds visits, share links and the dashboard.

## Share links

Make them in the dashboard. Each one looks like `https://zerstar.github.io/dyek-waitlist/?ref=linkedin-launch-post`. Ordinary `utm_source` and `utm_campaign` tags work too.

## What a visit records

Source, share link, referring site, device type, country, seconds in use, how far the page was scrolled, and whether the form was started. There are no cookies, and no IP address is stored. Visitors are told apart only within one day, by a scrambled code whose key is thrown away.

## Giving someone access

Add them under Authentication, Users in Supabase, then run this with their user ID:

```sql
insert into private.admins (user_id) values ('their-user-id');
```

The key inside the pages is Supabase's publishable key, which is meant to be public. Never put the secret key here.
