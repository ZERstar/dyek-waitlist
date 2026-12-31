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

// The scene is a silent, looping film. It plays only while it is on screen.
const film = $('.film')[0], pan = $('.pan')[0], playing = $('.play')[0];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TRACK = [0.324, 0.324, 0.324, 0.324, 0.345, 0.398, 0.467, 0.54, 0.601, 0.637, 0.64, 0.64, 0.64, 0.64, 0.641, 0.669, 0.709, 0.636, 0.534, 0.424, 0.315, 0.217, 0.248, 0.304, 0.324, 0.324, 0.324]; // where the truck is, every half second, as a share of the width
let seen = false, paused = false, follow = true;
const aim = () => { const i = Math.min(TRACK.length - 2, Math.floor(film.currentTime * 2)), k = film.currentTime * 2 - i; return (TRACK[i] + (TRACK[i + 1] - TRACK[i]) * Math.min(1, k)) * pan.scrollWidth - pan.clientWidth / 2; };
const centre = () => { pan.scrollLeft = aim(); };
// On a phone the picture is wider than the screen and follows the truck, until someone swipes it.
const tick = () => {
  if (film.paused) return;
  if (follow && pan.scrollWidth - pan.clientWidth > 4) centre();
  requestAnimationFrame(tick);
};
const sync = () => {
  if (seen && !paused && !document.hidden) film.play().catch(() => { paused = true; label(); }); else film.pause();
};
const label = () => { playing.setAttribute('aria-label', paused ? 'Play the animation' : 'Pause the animation'); playing.classList.toggle('off', paused); };
centre();
if (!still) {
  film.src = film.dataset.src;
  playing.hidden = false;
  film.addEventListener('play', () => requestAnimationFrame(tick));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: .25 }).observe(film);
  document.addEventListener('visibilitychange', sync);
  playing.addEventListener('click', () => { paused = !paused; label(); sync(); });
  ['pointerdown', 'wheel'].forEach((n) => pan.addEventListener(n, () => { follow = false; }, { passive: true }));
}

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
      if (vote && !market) return fail('Type a market first.');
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
        } else {
          $('[data-mail]').forEach((d) => { d.hidden = true; });
        }
      } catch { fail('That didn’t go through. Please try again.'); }
      button.disabled = false;
    });
  });
}
