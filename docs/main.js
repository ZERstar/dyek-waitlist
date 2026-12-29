// From Supabase: Project Settings, API. Use the publishable key, never the secret one.
// While these are empty, the page says the waitlist opens soon.
const SUPABASE_URL = 'https://hjaqjynkznqlbqqossor.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Umg0PifOB89AMZb6zjNAsw_SeQT9-TG';

const $ = (q, el = document) => [...el.querySelectorAll(q)];
const send = (email, market) => fetch(`${SUPABASE_URL}/rest/v1/rpc/join_waitlist`, {
  method: 'POST',
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_email: email, p_market: market || null }),
}).then((r) => { if (!r.ok) throw new Error(r.status); });
let joined = '';

// The miniature: one market at a time, three points in each.
const tabs = $('[role=tab]'), markets = $('.market');
const pick = (i, focus) => {
  tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
  markets.forEach((m, k) => { m.hidden = k !== i; });
  if (focus) tabs[i].focus();
};
tabs.forEach((t, i) => {
  t.addEventListener('click', () => pick(i));
  t.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); pick((i + step + tabs.length) % tabs.length, true); }
  });
});
markets.forEach((m, i) => {
  const dots = $('.dot', m), facts = $('.fact', m), next = m.querySelector('.next');
  let at = 0;
  const open = (k) => {
    at = k;
    dots.forEach((d, j) => d.setAttribute('aria-pressed', j === k));
    facts.forEach((f, j) => { f.hidden = j !== k; });
    next.textContent = k === dots.length - 1 ? 'Next market' : 'Next';
  };
  dots.forEach((d, k) => d.addEventListener('click', () => open(k)));
  next.addEventListener('click', () => {
    if (at < dots.length - 1) return open(at + 1);
    open(0);
    const n = (i + 1) % markets.length;
    pick(n);
    markets[n].querySelector('.next').focus({ preventScroll: true });
  });
});

// Sign-ups.
if (SUPABASE_URL && SUPABASE_KEY) {
  $('[data-closed]').forEach((e) => { e.hidden = true; });
  $('.join').forEach((form) => {
    const vote = form.classList.contains('vote'), err = form.querySelector('.err'), button = form.querySelector('[type=submit]');
    const own = form.elements.own, radios = $('[name=market]', form);
    const fail = (text) => { err.textContent = text; err.hidden = false; };
    form.hidden = false;
    if (vote) {
      own.addEventListener('input', () => { if (own.value) radios.forEach((r) => { r.checked = false; }); });
      radios.forEach((r) => r.addEventListener('change', () => { own.value = ''; }));
    }
    form.addEventListener('input', () => { err.hidden = true; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = joined || form.elements.email.value.trim();
      const market = vote ? own.value.trim() || radios.find((r) => r.checked)?.value : '';
      if (vote && !market) return fail('Pick a market or type one in.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter an email address, like you@example.com.');
      button.disabled = true;
      try {
        await send(email, market);
        joined = email;
        err.hidden = true;
        document.getElementById('top').hidden = true;
        $('[data-joined]').forEach((d) => { d.hidden = false; });
        if (vote) {
          form.hidden = true;
          $('[data-voted]').forEach((d) => { d.hidden = false; });
          $('[data-joined] p').forEach((p) => { p.hidden = true; });
        } else {
          $('[data-mail]').forEach((d) => { d.hidden = true; });
          $('.vote [type=submit]').forEach((b) => { b.textContent = 'Suggest it'; });
        }
      } catch { fail('That didn’t go through. Please try again.'); }
      button.disabled = false;
    });
  });
}
