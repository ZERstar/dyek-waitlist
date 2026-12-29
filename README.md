# DYEK waitlist

- `docs/` is the page, served by GitHub Pages. Plain HTML, CSS and JavaScript, with no build step.
- `worker/` is a small Cloudflare Worker that saves sign-ups to a D1 database.

## Open sign-ups

From `worker/`:

1. `npx wrangler login`
2. `npx wrangler d1 create dyek-waitlist`, then paste the id it prints into `wrangler.toml`
3. `npx wrangler d1 execute dyek-waitlist --remote --file schema.sql`
4. `npx wrangler deploy`, then paste the address it prints into `SIGNUP_URL` in `docs/main.js`

If the page moves to its own domain, change `SITE_ORIGIN` in `wrangler.toml` and deploy again. Until `SIGNUP_URL` is set, the page says sign-ups aren't open yet.

## Read the list

`npx wrangler d1 execute dyek-waitlist --remote --command "SELECT * FROM signups"`
