// TattooCharm v3 "Watercolour": one story, pigment on paper. The hero blooms colour into her stencil,
// sections open with a wash edge, the wheel saturates the piece in front, the plan card fills like a wash.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches && !root.classList.contains('force-motion');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const WA = (t) => 'https://wa.me/27618190085?text=' + encodeURIComponent(t);

// ---------- loader: waits for the two hero pictures, never longer than 6 s ----------
{
  const L = $('#loader'), bar = $('#ld-bar'), pics = ['media/hero-stencil.webp', 'media/hero-ink.webp'];
  let got = 0, shown = 0; const t0 = performance.now();
  pics.forEach((s) => { const i = new Image(); i.onload = i.onerror = () => got++; i.src = s; });
  const tick = () => {
    const want = Math.min(got / pics.length, (performance.now() - t0) / 1100);
    shown += (want - shown) * (calm ? 1 : .14); bar.style.transform = `scaleX(${shown.toFixed(3)})`;
    if (shown > .99 || performance.now() - t0 > 6000) { L.classList.add('done'); setTimeout(() => L.remove(), 800); window.dispatchEvent(new Event('tc-ready')); return; }
    requestAnimationFrame(tick);
  };
  tick();
}

// ---------- open now (South African time) ----------
{
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Johannesburg' })), d = now.getDay(), h = now.getHours() + now.getMinutes() / 60;
  const H = { 1: [9.5, 18], 2: [9, 18], 3: [9, 18], 4: [9, 18], 5: [9, 18], 6: [10, 18] }[d];
  const open = !!H && h >= H[0] && h < H[1];
  $('#open-dot').classList.toggle('open', open);
  const HH = { 0: null, 1: [9.5, 18], 2: [9, 18], 3: [9, 18], 4: [9, 18], 5: [9, 18], 6: [10, 18] }, fmt = (x) => `${String(Math.floor(x)).padStart(2, '0')}:${x % 1 ? '30' : '00'}`;
  let nd = d, when = 'today'; if (!H || h >= H[1]) { do nd = (nd + 1) % 7; while (!HH[nd]); when = nd === (d + 1) % 7 ? 'tomorrow' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][nd]; }
  $('#open-now').textContent = open ? 'Open now, until 18:00' : `Closed now · opens ${when} at ${fmt(HH[nd][0])}`;
  for (const r of $$('#hours tr')) if (r.dataset.d.split(',').includes(String(d))) r.classList.add('today');
}

// ---------- header glass after scrolling, phone bar after the hero ----------
{
  const top = $('#top-bar'), bar = $('#bar'), hero = $('.hero');
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 10), { passive: true });
  new IntersectionObserver(([e]) => bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0)).observe(hero);
}

// ---------- buttons: the colour blooms from where the pointer enters ----------
for (const b of $$('.btn')) b.addEventListener('pointerenter', (e) => { const r = b.getBoundingClientRect(); b.style.setProperty('--x', `${e.clientX - r.left}px`); b.style.setProperty('--y', `${e.clientY - r.top}px`); });

// ---------- viewer ----------
const viewer = $('#viewer');
const openView = ({ src, title, tag = '', story = '', ask = 'Hi Charmaine, I saw a tattoo on your website and would like something like it.' }) => {
  $('#v-img').src = src; $('#v-img').alt = title; $('#v-title').textContent = title; $('#v-tag').textContent = tag; $('#v-story').textContent = story; $('#v-ask').href = WA(ask);
  viewer.showModal();
};
$('#v-x').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });

// ---------- 1. hero: drop the colour into her stencil ----------
{
  const stage = $('#stage'), meter = $('#meter'), hint = $('#hint-t'), done = $('#done'), fill = $('#fill');
  const finish = () => {
    if (stage.classList.contains('complete')) return;
    stage.classList.add('complete'); hint.textContent = 'Fresh from Charmaine\'s chair';
    // the win: drops of her colours burst out of the turtle, the frame glows once, phones give a short buzz
    if (!calm) { const box = $('#burst'), C = ['#0f7f80', '#5fb9b5', '#e98a5b', '#f2c14e', '#7fbf6a', '#3b7fd1'];
      for (let i = 0; i < 26; i++) { const d = document.createElement('i'), a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 150; d.style.background = C[i % C.length]; box.append(d);
        d.animate([{ transform: 'translate(0,0) rotate(-45deg) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(${a * 57 - 45}deg) scale(1)`, opacity: 1, offset: .7 }, { transform: `translate(${Math.cos(a) * r * 1.1}px, ${Math.sin(a) * r * 1.1 + 30}px) rotate(${a * 57 - 45}deg) scale(.8)`, opacity: 0 }], { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => d.remove(); }
      try { navigator.vibrate?.(60); } catch {} }
    done.innerHTML = `Watercolour turtle · Charmaine <a href="${WA('Hi Charmaine, I love the watercolour turtle on your website. I\'d like a watercolour piece too.')}" target="_blank" rel="noopener">Ask for a watercolour piece →</a>`;
  };
  import('./bloom.js').then(({ mountBloom }) => mountBloom(stage, {
    ink: 'media/hero-ink.webp', sten: 'media/hero-stencil.webp', region: 'media/hero-mask.webp', calm,
    onProgress: (p) => { meter.style.transform = `scaleX(${p.toFixed(3)})`; if (p > .02) { stage.classList.add('touched'); if (!stage.classList.contains('complete')) hint.textContent = `Colour ${Math.round(Math.min(p / .85, 1) * 100)}% · keep tapping`; } },
    onDone: finish,
  })).then((B) => {
    stage.classList.add('gl');
    fill.addEventListener('click', () => B.finish());
    const go = () => B.first(); if ($('#loader')) addEventListener('tc-ready', go, { once: true }); else go();
  }).catch(() => { stage.classList.add('nogl'); $('.still', stage).src = 'media/hero-ink.webp'; finish(); }); // no WebGL2: show the finished tattoo
}

// ---------- 2. the wheel of work: turns by itself, drag or swipe to spin, the piece in front saturates ----------
const work = await fetch('media/work.json').then((r) => r.json()).catch(() => []);
const TAG = { colour: 'Watercolour', fine: 'Fine line · black and grey', cover: 'Cover-up' };
{
  const stage = $('#wheel-stage'), wheel = $('#wheel'), ring = [...work, ...work], N = ring.length;
  const cards = ring.map((w, i) => {
    const b = document.createElement('button'); b.className = 'piece'; b.setAttribute('aria-label', `${w.title}: read the story`);
    b.innerHTML = `<img src="media/${w.src}" alt="${w.alt}" loading="lazy" draggable="false"><span><small>${TAG[w.style] || ''}</small>${w.title}</span>`;
    b.addEventListener('click', () => { if (moved < 6) openView({ src: `media/${w.src}`, title: w.title, tag: TAG[w.style] || '', story: w.story, ask: `Hi Charmaine, I saw "${w.title}" on your website and would like something like it.` }); });
    wheel.append(b); return b;
  });
  let a = 0, v = calm ? 0 : -.05, drag = null, moved = 0, R = 300, visible = false, last = 0;
  const lay = () => { const w = stage.clientWidth, cw = Math.min(230, w * .5); stage.style.setProperty('--cw', `${cw}px`); R = (cw + 22) * N / (2 * Math.PI); };
  const draw = () => cards.forEach((c, i) => {
    const t = a + i * 360 / N, f = (Math.cos(t * Math.PI / 180) + 1) / 2; // 1 = straight in front
    c.style.transform = `translate(-50%, -50%) translateZ(${-R}px) rotateY(${t}deg) translateZ(${R}px)`; c.style.visibility = f < .55 ? 'hidden' : '';
    c.style.setProperty('--f', f.toFixed(3)); c.tabIndex = f > .8 ? 0 : -1;
  });
  const loop = (now) => {
    const dt = Math.min(50, now - last) / 16.7; last = now;
    if (!drag) { a += v * dt; v += ((calm ? 0 : -.05) - v) * (1 - Math.pow(.96, dt)); }
    draw(); if (visible) requestAnimationFrame(loop);
  };
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, a, t: performance.now() }; moved = 0; stage.classList.add('drag'); });
  addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; moved = Math.max(moved, Math.abs(dx)); const na = drag.a + dx * .3; v = (na - a) * .6; a = na; });
  addEventListener('pointerup', () => { drag = null; stage.classList.remove('drag'); });
  stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') v -= 2; if (e.key === 'ArrowLeft') v += 2; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(loop); } }).observe(stage);
  lay(); draw(); addEventListener('resize', () => { lay(); draw(); });
}

// ---------- 3. style finder: the plan card washes in and goes to WhatsApp ----------
{
  const pick = { style: null, size: null, spot: null };
  // matched on Charmaine's Instagram bio and the work each artist posts
  const S = {
    fine: ['Fine line', 'Delicate · personal · timeless', 'Charmaine', 'wrist.webp', 'A fine-line piece', 'Fine line is first in her bio: names, florals and little reminders like her wrist piece.'],
    real: ['Realism', 'Soft · shaded · lifelike', 'Charmaine', 'jack-sally.webp', 'A black and grey realism piece', 'Soft black and grey shading, like her Jack and Sally in a heart.'],
    col: ['Watercolour', 'Bright · fluid · joyful', 'Charmaine', 'turtle.webp', 'A watercolour piece', 'Her watercolour turtle is one of her favourite creations. Every splash placed by hand.'],
    cover: ['Cover-up', 'Fresh start · bold · clever', 'Charmaine', 'phoenix.webp', 'A cover-up or rework', 'She turned a dark old back tattoo into a phoenix rising. Send a photo of the one you want covered.'],
    tiny: ['Tiny & dainty', 'Small · sweet · quick', 'Candice', 'lily.webp', 'A small linework piece', 'Little flowers, words and symbols are what Candice does, and she is booking now.'],
  };
  const card = $('#plan'), go = $('#pl-go');
  const text = () => {
    const s = pick.style && S[pick.style];
    return [`Hi ${s ? s[2] : 'Charmaine'}, here is my tattoo plan from your website:`, `Feel: ${s ? s[0] : 'not sure yet'}`, `Size: ${pick.size || 'not sure yet'}`, `Spot: ${pick.spot || 'not sure yet'}`, 'My idea: '].join('\n');
  };
  const show = () => {
    const s = pick.style && S[pick.style];
    if (s) { $('#pl-img').src = `media/${s[3]}`; $('#pl-img').alt = s[4]; $('#pl-mood').textContent = s[1]; $('#pl-title').textContent = s[4]; $('#pl-why').textContent = s[5]; $('#pl-who').textContent = s[2]; $('#pl-style').textContent = s[0]; }
    $('#pl-size').textContent = pick.size ? pick.size.split(',')[0] : '–'; $('#pl-spot').textContent = pick.spot || '–';
    go.href = WA(text());
    card.classList.remove('wash-in'); void card.offsetWidth; if (!calm) card.classList.add('wash-in');
    card.style.setProperty('--done', (Object.values(pick).filter(Boolean).length / 3).toFixed(2));
  };
  for (const q of $$('.q')) q.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const o of $$('button', q)) o.setAttribute('aria-checked', o === b);
    pick[q.dataset.k] = b.dataset.v; show();
  });
  go.href = WA(text());
}

// ---------- 5. Tiny Tattoo Day countdown + sheet ----------
{
  const day = new Date('2026-12-16T00:00:00+02:00'), now = new Date(), n = Math.ceil((day - now) / 864e5);
  $('#countdown').textContent = n > 1 ? `${n} days to go.` : n === 1 ? 'That\'s tomorrow!' : n === 0 ? 'That\'s today!' : '';
  $('#see-sheet').addEventListener('click', () => openView({ src: 'media/flash.webp', title: 'Tiny Tattoo Day design page', tag: 'Wednesday 16 December', story: 'Pick a design and WhatsApp its number. Printed at actual size on A4.', ask: 'Hi Charmaine, I\'d like a tiny tattoo on 16 December. Design number: ' }));
  $('#award')?.addEventListener('click', () => openView({ src: 'media/award.webp', title: 'Best of Ekurhuleni 2026', tag: 'Winner · Tattoo Parlour', story: 'TattooCharm, winner in the Health, Beauty & Wellness awards for Ekurhuleni.' }));
}

// ---------- wash edges: each section's top edge bleeds in as it arrives (scroll-driven, so it reverses) ----------
{
  const W = $$('.wash');
  const on = () => { const vh = innerHeight; for (const s of W) { const r = s.getBoundingClientRect(); s.style.setProperty('--w', clamp((vh - r.top) / (vh * .6)).toFixed(3)); } };
  addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); on();
}
