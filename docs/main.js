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
const street = $('.street')[0], pan = $('.pan')[0], views = $('.views button'), pins = $('.pin'), facts = $('.fact'), next = $('.next')[0], notes = $('.notes')[0];
const centres = [380, 880, 1340, 1870].map((x) => x / 2172); // where each stop sits on the picture
let view = 0, stop = 0, seek = () => {};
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
views.forEach((b, i) => b.addEventListener('click', () => choose(i, stop)));
// Choosing a stop in the Journey view also plays its part of the film.
const choose = (v, s) => { notes.setAttribute('aria-live', 'polite'); show(v, s); if (v === 0) seek(s); };
pins.forEach((p) => p.addEventListener('click', () => choose(+p.dataset.v, +p.dataset.s)));
next.addEventListener('click', () => (stop < 3 ? choose(view, stop + 1) : choose((view + 1) % views.length, 0)));
// On a phone, swiping the street picks the stop in the middle.
let wait;
pan.addEventListener('scroll', () => {
  clearTimeout(wait);
  wait = setTimeout(() => {
    const mid = (pan.scrollLeft + pan.clientWidth / 2) / pan.scrollWidth;
    const s = centres.reduce((a, c, i) => (Math.abs(c - mid) < Math.abs(centres[a] - mid) ? i : a), 0);
    if (s !== stop && !(view === 0 && follow && running)) show(view, s, false);
  }, 140);
}, { passive: true });
if (pan.scrollWidth > pan.clientWidth) pan.scrollLeft = centres[0] * pan.scrollWidth - pan.clientWidth / 2;
// The film: one order, from the belt to the armchair. Every frame is worked out from the time alone.
const FILM = 22, STARTS = [0, 2.6, 5.2, 14.7]; // seconds; when each stop's part begins
const S = {"h1": [0, 96, 114, 343, 402], "h2": [98, 89, 107, 469, 349], "parcel": [189, 61, 46, 1347, 426], "truck": [252, 232, 173, 1079, 408], "door": [486, 32, 84, 1289, 436], "open": [520, 102, 84, 1714, 384], "body": [624, 78, 64, 1724, 404], "front": [704, 75, 47, 1727, 421], "worn": [781, 44, 66, 1953, 255], "hp": [827, 148, 156, 772, 132]}; // piece: [x on the sheet, width, height, x on the street, y on the street]
const canvas = $('.film')[0], ctx = canvas.getContext('2d'), playing = $('.play')[0];
const [plate, sheet] = ['img/plate.webp', 'img/pieces.webp'].map((src) => Object.assign(new Image(), { src }));
const route = new Path2D($('.route')[0].getAttribute('d'));
const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const ease = (t, a, b) => { const k = part(t, a, b); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const pop = (t, a) => { const k = part(t, a, a + .45); return k === 0 ? 0 : 1 + Math.sin(k * Math.PI * 1.5) * .22 * (1 - k); };
// Draws a piece moved by (dx, dy) and scaled about the point (ox, oy) of the piece.
const put = (n, dx = 0, dy = 0, sx = 1, sy = sx, ox = .5, oy = 1, alpha = 1) => {
  if (alpha <= 0 || !sx || !sy) return;
  const [x, w, h, X, Y] = S[n];
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(X + w * ox + dx, Y + h * oy + dy);
  ctx.scale(sx, sy);
  ctx.drawImage(sheet, x, 0, w, h, -w * ox, -h * oy, w, h);
  ctx.restore();
};
const putAt = (n, x, y, s, alpha = 1, turn = 0) => {
  const [sx, w, h] = S[n];
  ctx.save();
  ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate(turn); ctx.scale(s, s);
  ctx.drawImage(sheet, sx, 0, w, h, -w / 2, -h / 2, w, h);
  ctx.restore();
};
const pill = (text, x, y, k, fill = '#47752A', color = '#fff', size = 23) => {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.font = `600 ${size}px "DM Sans", sans-serif`;
  const w = ctx.measureText(text).width + size * 1.3, h = size * 1.75;
  ctx.fillStyle = fill; ctx.shadowColor = '#0B291B40'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, size * .06);
  ctx.restore();
};
// The film's own labels step aside when another view puts its labels on the street.
const badge = (text, x, y, t, a, b) => view === 0 && pill(text, x, y - 6 * ease(t, a, a + .4), pop(t, a) * (1 - ease(t, b - .25, b)));
// The cardboard box, drawn flap by flap: k = 0 is wide open, 1 is shut; tape runs 0 to 1. (x, y) is its bottom corner.
const RIM = [[140, 745], [332, 699], [440, 775], [255, 803]], MIDL = [197, 774], MIDR = [386, 737];
const FLAPS = [ // two hinge corners, the free edge when open and when shut, the colour
  [RIM[1], RIM[2], [496, 712], [384, 648], [345, 787], [240, 720], '#CDA06C'], [RIM[0], RIM[3], [208, 850], [103, 783], [345, 787], [240, 720], '#D6AB78'],
  [RIM[0], RIM[1], [300, 620], [112, 672], MIDR, MIDL, '#D9AF7D'], [RIM[3], RIM[2], [452, 812], [262, 842], MIDR, MIDL, '#DDB484']];
const box = (x, y, s, k, tape, inside) => {
  const [sx, w, h, X, Y] = S.body, at = ([a, b]) => [a / 4 + 1690, b / 4 + 230];
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-1755.5, -466.5);
  ctx.drawImage(sheet, sx, 0, w, h, X, Y, w, h);
  if (inside) { inside(); const [fx, fw, fh, FX, FY] = S.front; ctx.drawImage(sheet, fx, 0, fw, fh, FX, FY, fw, fh); }
  ctx.lineJoin = 'round'; ctx.lineWidth = .8; ctx.strokeStyle = '#A87B4A';
  ctx.fillStyle = '#C99C67'; ctx.beginPath(); [RIM[0], RIM[3], [262, 946], [160, 900]].forEach((p) => ctx.lineTo(...at(p))); ctx.closePath(); ctx.fill(); // the side the open flap covered
  FLAPS.forEach(([a, b, c1, d1, c2, d2, color], i) => {
    const q = ease(k, i < 2 ? 0 : .4, i < 2 ? .6 : 1), up = -70 * Math.sin(q * Math.PI);
    if (i === 3 && q === 0) return; // the front flap hangs out of sight until it folds over
    const c = at([mix(c1[0], c2[0], q), mix(c1[1], c2[1], q) + up]), d = at([mix(d1[0], d2[0], q), mix(d1[1], d2[1], q) + up]);
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(...at(a)); ctx.lineTo(...at(b)); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  if (tape > 0) {
    const l = at(MIDL), r = at(MIDR), m = Math.min(1, tape / .7), down = part(tape, .7, 1);
    ctx.strokeStyle = '#F0C04A'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(mix(r[0], l[0], m), mix(r[1], l[1], m)); ctx.lineTo(...r); ctx.stroke();
    if (down) { ctx.strokeStyle = '#DDA935'; ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[0] + .8, l[1] + 16 * down); ctx.stroke(); }
  }
  ctx.restore();
};
const shade = (x, y, w, h, alpha) => {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.scale(1, h / w);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, '#3a2c1c'); g.addColorStop(.6, '#3a2c1c99'); g.addColorStop(1, '#3a2c1c00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w, 0, 7); ctx.fill(); ctx.restore();
};
const frame = (t) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(plate, 0, 0);
  if (view === 0) {
    ctx.save(); ctx.globalAlpha = .75; ctx.strokeStyle = '#0B291B'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([.1, 20]);
    ctx.stroke(route); ctx.restore();
  }
  ctx.translate(0, -44);

  // Made: the belt moves both pairs along, and the light blinks as each one passes.
  const belt = ease(t, .4, 2.3);
  put('h2', -52 * belt, 27 * belt); put('h1', -52 * belt, 27 * belt, 1, 1, .5, 1, 1 - part(t, 5.6, 5.75));
  ctx.save(); ctx.globalAlpha = .55 * Math.abs(Math.sin(t * 3)) * (1 - part(t, 2.4, 2.8)); ctx.fillStyle = '#5CF08A'; ctx.beginPath(); ctx.arc(522, 316, 15, 0, 7); ctx.fill(); ctx.restore();
  badge('Made', 392, 385, t, 1.5, 3);

  // Ordered: a tap on the big phone.
  const tapped = t > 3.8 && t < 21;
  pill(tapped ? 'Ordered ✓' : 'Buy now', 853, 279, pop(t, 2.9) * (1 - .12 * Math.sin(part(t, 3.65, 3.95) * Math.PI)) * (1 - ease(t, 20.8, 21.2)), tapped ? '#47752A' : '#0B291B');
  if (t > 3.1 && t < 4.5) {
    const k = ease(t, 3.1, 3.7), away = part(t, 4.1, 4.5);
    const x = mix(930, 884, k), y = mix(350, 290, k);
    const ring = part(t, 3.75, 4.3);
    if (ring > 0 && ring < 1) { ctx.save(); ctx.globalAlpha = 1 - ring; ctx.strokeStyle = '#F0B72F'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(884, 288, 12 + 40 * ring, 0, 7); ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = part(t, 3.1, 3.3) * (1 - away); ctx.translate(x, y); ctx.scale(1.5, 1.5);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0B291B'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 23); ctx.lineTo(6, 18); ctx.lineTo(10, 27); ctx.lineTo(14.5, 25); ctx.lineTo(10.5, 16.5); ctx.lineTo(18, 16); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // Loaded: the parcel rolls into the truck and the door shuts.
  const load = ease(t, 9, 10.3);
  if (t >= 8.4 && load < 1) put('parcel', -94 * load, 48 * load, 1, 1, .5, 1, 1 - part(t, 10.15, 10.3));
  // Packed: a box rolls in, the finished pair hops over from the factory, the flaps fold and the tape goes on.
  if (t > 5.2 && t < 8.55) {
    const roll = 1 - ease(t, 5.2, 6);
    ctx.save(); ctx.globalAlpha = part(t, 5.2, 5.45) * (1 - part(t, 8.4, 8.55));
    box(1376 + 30 * roll, 471 - 16 * roll, .8, part(t, 7.15, 7.95), part(t, 7.95, 8.35));
    ctx.restore();
    const hop = part(t, 5.6, 7), k = hop * hop * (3 - 2 * hop);
    if (hop > 0 && hop < 1) {
      const y = hop < .5 ? mix(455, 150, Math.sin(hop * Math.PI)) : mix(438, 150, Math.sin(hop * Math.PI));
      putAt('hp', mix(341, 1379, k), y, mix(.52, .27, k), part(t, 5.6, 5.75), .5 * Math.sin(hop * Math.PI * 2));
      if (hop > .93) box(1376, 471, .8, 0, 0, () => {}); // the last stretch happens inside the box
    }
  }
  badge('Packed', 1377, 405, t, 8.3, 9.4);
  t -= .5;

  // On its way: the truck pulls out, turns round and drives to the house.
  const out = ease(t, 10.7, 11.4), flip = ease(t, 11.4, 11.85), go = ease(t, 11.85, 14.2);
  const tx = -10 * out + 372 * go, ty = 34 * out, bob = go > 0 && go < 1 ? Math.sin(t * 22) * 1.2 : 0;
  const jolt = 3 * Math.sin(part(t, 9.7, 10) * Math.PI);
  // It turns by narrowing to three-quarter width and blending into its mirror image, so it never goes flat.
  const turn = 1 - .42 * Math.sin(flip * Math.PI), blend = part(flip, .42, .58), face = blend < 1 ? turn : -turn;
  const middle = S.truck[3] + S.truck[1] / 2;
  shade(middle + tx + 4, 566 + ty, 128 * Math.max(.45, Math.abs(face)), 26, .5);
  // Delivered: the parcel comes up from behind the truck and lands on the table.
  const hop = part(t, 14.4, 15.4), H = S.parcel;
  const parcel = () => {
    const x = mix(1575, 1757, hop), y = mix(540, 466, hop) - 165 * Math.sin(hop * Math.PI), s = mix(.95, 1.2, hop) * (pop(t, 15.4) || 1);
    if (hop === 1) shade(1757, 460, 46, 14, .35);
    put('parcel', x - (H[3] + H[1] / 2), y - (H[4] + H[2]), s, s);
  };
  if (hop > 0 && hop < .32) parcel();
  const shut = ease(t, 10, 10.4);
  const lift = ty + bob + jolt - 10 * Math.sin(flip * Math.PI);
  if (blend < 1) put('truck', tx, lift, turn, 1);
  put('truck', tx, lift, -turn, 1, .5, 1, blend);
  if (shut < 1) put('door', tx, ty + jolt, 1 - shut, 1, 0, 1);
  if (go > 0 && go < 1) for (let i = 0; i < 4; i++) {
    const p = (t * 1.6 + i / 4) % 1;
    ctx.save(); ctx.globalAlpha = .5 * (1 - p) * Math.min(1, go * 8, (1 - go) * 8); ctx.fillStyle = '#E3D2BC'; ctx.beginPath(); ctx.arc(middle + tx - 118 - p * 46, 588 - p * 16 + (i % 2) * 6, 5 + p * 13, 0, 7); ctx.fill(); ctx.restore();
  }
  if (hop >= .32 && t < 16.45) parcel();
  badge('Loaded', 1215, 385, t, 10, 11.3);
  badge('On its way', middle + tx, 425 + bob, t, 11.9, 14.3);

  badge('Delivered', 1757, 372, t, 15.5, 17);

  // Opened: the lid comes up, and the headphones go where they belong.
  if (t >= 16.3) {
    ctx.save(); ctx.globalAlpha = part(t, 16.3, 16.45);
    box(1755.5, 466.5, 1, 1 - part(t, 16.5, 17.2), 1 - part(t, 16.45, 16.7));
    ctx.restore();
    const fly = part(t, 17.1, 18.2), e = ease(t, 17.1, 18.2);
    if (fly > 0 && fly < 1) {
      putAt('hp', mix(1762, 1972, e), mix(428, 292, e) - 95 * Math.sin(fly * Math.PI), mix(.26, .4, e), 1 - part(t, 18.1, 18.2), .25 * Math.sin(fly * Math.PI));
      if (fly < .2) put('front');
    }
    put('worn', 0, 0, 1, 1, .5, .5, part(t, 18.05, 18.2));
  }
  if (t > 18) for (let i = 0; i < 3; i++) {
    const p = ((t - 18) * .55 + i / 3) % 1;
    if (t - 18 < i * .5) continue;
    ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI) * (1 - part(t, 21, 21.3)); ctx.fillStyle = '#0B291B'; ctx.font = '700 42px "DM Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(i % 2 ? '♫' : '♪', 2022 + 18 * Math.sin(p * 5 + i * 2), 268 - p * 90); ctx.restore();
  }
};

let clock = 0, last = 0, running = false, seen = false, follow = true;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const stopAt = (t) => STARTS.reduce((a, s, i) => (t >= s ? i : a), 0);
const camera = (x, soft) => { const max = pan.scrollWidth - pan.clientWidth; if (max > 4) { const to = Math.min(max, Math.max(0, x / 2172 * pan.scrollWidth - pan.clientWidth / 2)); pan.scrollLeft += (to - pan.scrollLeft) * soft; } };
const paint = () => {
  frame(clock);
  canvas.style.opacity = Math.min(1, clock / .4, (FILM - clock) / .4);
};
const tick = (now) => {
  if (!running) return;
  clock += Math.min(.1, (now - last) / 1000); last = now;
  if (clock >= FILM) clock = 0;
  paint();
  // The Journey view reads along with the film, and on a phone the picture follows it.
  if (view === 0 && follow) {
    const s = stopAt(clock);
    if (s !== stop) { notes.setAttribute('aria-live', 'off'); show(0, s, false); }
    const truck = clock > 11.9 && clock < 14.7 ? 1185 + 372 * ease(clock, 12.35, 14.7) : 0;
    camera(truck || centres[s] * 2172, .09);
  }
  requestAnimationFrame(tick);
};
const run = (on) => {
  if (on === running || still) return;
  running = on; last = performance.now();
  if (on) requestAnimationFrame(tick);
};
let paused = false;
const label = () => { playing.textContent = paused ? 'Play' : 'Pause'; };
seek = (s) => { clock = STARTS[s] + .01; follow = true; paused = false; label(); if (seen) run(true); };
if (!still) Promise.all([plate.decode(), sheet.decode(), document.fonts.load('600 23px "DM Sans"').catch(() => {})]).then(() => {
  playing.hidden = false;
  canvas.hidden = false;
  $('.route')[0].style.display = 'none';
  canvas.at = (t) => { paused = true; run(false); clock = t; paint(); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(seen && !paused); }, { threshold: .25 }).observe(canvas);
  document.addEventListener('visibilitychange', () => run(!document.hidden && seen && !paused));
  playing.addEventListener('click', () => { paused = !paused; label(); run(!paused); });
  ['pointerdown', 'wheel'].forEach((n) => pan.addEventListener(n, () => { if (pan.scrollWidth > pan.clientWidth + 4) follow = false; }, { passive: true }));
}, () => {});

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
