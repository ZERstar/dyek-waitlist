// Paste the address that should receive sign-ups here. While it is empty, the page says the waitlist opens soon.
const SIGNUP_URL = '';

const $ = (q) => [...document.querySelectorAll(q)];
const show = (name, on) => $(`[data-if="${name}"]`).forEach((e) => { e.hidden = !on; });
const send = (data) => fetch(SIGNUP_URL, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(data) })
  .then((r) => { if (!r.ok) throw new Error(r.status); });
let email = '';

if (SIGNUP_URL) {
  $('[data-closed]').forEach((e) => { e.hidden = true; });
  $('.join').forEach((form) => {
    form.hidden = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = form.querySelector('button'), err = form.querySelector('.err'), value = form.email.value.trim();
      const fail = (text) => { err.textContent = text; show('bad', false); err.parentElement.hidden = false; };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return fail('Enter an email address, like you@example.com.');
      button.disabled = true;
      try {
        await send({ email: value });
        email = value;
        show('bad', false); show('open', false); show('joined', true); show('asking', true);
      } catch { fail('That didn’t go through. Please try again.'); }
      button.disabled = false;
    });
  });
  $('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await send({ email, market: b.textContent });
      $('[data-picked]').forEach((e) => { e.textContent = b.textContent.toLowerCase(); });
      show('asking', false); show('asked', true);
    } catch { b.textContent = 'Please try again'; }
  }));
}

const ask = document.querySelector('.ask');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((x) => { if (x.some((e) => e.isIntersecting)) { ask.classList.add('go'); io.disconnect(); } }, { threshold: 0.35 });
  io.observe(ask);
}
