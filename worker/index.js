// Receives waitlist sign-ups and stores them in the D1 table in schema.sql.
export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': env.SITE_ORIGIN, Vary: 'Origin' };
    const reply = (status, body) => Response.json(body, { status, headers });

    if (request.method !== 'POST') return reply(405, { error: 'POST only' });
    if (request.headers.get('Origin') !== env.SITE_ORIGIN) return reply(403, { error: 'Wrong origin' });

    let form;
    try { form = await request.formData(); } catch { return reply(400, { error: 'Bad form' }); }
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const market = String(form.get('market') ?? '').trim().slice(0, 100) || null;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'Bad email' });

    // Joining twice keeps the first sign-up; the first market picked is kept too.
    await env.DB.prepare(
      'INSERT INTO signups (email, market) VALUES (?1, ?2) ON CONFLICT(email) DO UPDATE SET market = COALESCE(signups.market, excluded.market)'
    ).bind(email, market).run();
    return reply(200, { ok: true });
  },
};
