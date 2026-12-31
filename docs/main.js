// From Supabase: Project Settings, API. Use the publishable key, never the secret one.
const SUPABASE_URL = 'https://hjaqjynkznqlbqqossor.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Umg0PifOB89AMZb6zjNAsw_SeQT9-TG';

const $ = (q, el = document) => [...el.querySelectorAll(q)];
const send = (email, market) => fetch(`${SUPABASE_URL}/rest/v1/rpc/join_waitlist`, {
  method: 'POST',
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_email: email, p_market: market || null }),
}).then((r) => { if (!r.ok) throw new Error(r.status); });
let joined = '';

// One street, five ways to look at it. Each view has a point at each of the four stops.
const street = $('.street')[0], pan = $('.pan')[0], views = $('.views button'), pins = $('.pin'), facts = $('.fact'), next = $('.next')[0];
const centres = [380, 880, 1340, 1870].map((x) => x / 2172); // where each stop sits on the picture
let view = 0, stop = 0;
const show = (v, s, scroll = true) => {
  view = v; stop = s;
  street.dataset.view = v;
  views.forEach((b, i) => b.setAttribute('aria-pressed', i === v));
  pins.forEach((p) => { p.hidden = +p.dataset.v !== v; p.setAttribute('aria-pressed', +p.dataset.s === s); });
  facts.forEach((f) => { f.hidden = +f.dataset.v !== v || +f.dataset.s !== s; });
  next.textContent = s < 3 ? 'Next' : v < views.length - 1 ? `See ${views[v + 1].textContent.toLowerCase()}` : 'Start again';
  const row = views[v].parentElement;
  row.scrollLeft = views[v].offsetLeft - row.offsetLeft - 40;
  if (scroll) pan.scrollTo({ left: centres[s] * pan.scrollWidth - pan.clientWidth / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
};
views.forEach((b, i) => b.addEventListener('click', () => show(i, stop)));
pins.forEach((p) => p.addEventListener('click', () => show(+p.dataset.v, +p.dataset.s)));
next.addEventListener('click', () => (stop < 3 ? show(view, stop + 1) : show((view + 1) % views.length, 0)));
// On a phone, swiping the street picks the stop in the middle.
let wait;
pan.addEventListener('scroll', () => {
  clearTimeout(wait);
  wait = setTimeout(() => {
    const mid = (pan.scrollLeft + pan.clientWidth / 2) / pan.scrollWidth;
    const s = centres.reduce((a, c, i) => (Math.abs(c - mid) < Math.abs(centres[a] - mid) ? i : a), 0);
    if (s !== stop) show(view, s, false);
  }, 140);
}, { passive: true });
if (pan.scrollWidth > pan.clientWidth) pan.scrollLeft = centres[0] * pan.scrollWidth - pan.clientWidth / 2;

// Sign-ups.
{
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
      if (vote && !market) return fail('Pick a market or type a question.');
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
          $('.vote [type=submit]').forEach((b) => { b.textContent = 'Send it'; });
        }
      } catch { fail('That didn’t go through. Please try again.'); }
      button.disabled = false;
    });
  });
}
