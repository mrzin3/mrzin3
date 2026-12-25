(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- scena procesu ---------- */
  const track = $('#proces'), canvas = $('#scena3d'), arts = $$('.proces article'), nav = $$('.etapy a');
  let S = null;
  try { if (window.THREE) S = window.SynergyScena(canvas); } catch (e) { S = null; } // bez WebGL zostają obrazy

  if (S) {
    root.classList.add('js3d');
    const box = $('#etykiety'), sheet = $('#arkusz'), [gora, bok] = sheet.querySelectorAll('img'), tab = sheet.querySelector('dl');
    const tags = S.anchors.map((a, i) => {
      const e = document.createElement('span'); e.textContent = a.t;
      if (a.dim) e.className = 'wym'; else if ([1, 3, 5, 7].includes(i)) e.className = 'm0';
      box.append(e); return e;
    });
    let W = 0, H = 0, small = false, step = 1, p = 0, t = 4.4, last = 0, on = true, raf = 0, first = true;

    const size = () => {
      const r = canvas.parentElement.getBoundingClientRect(); W = r.width; H = r.height; small = innerWidth < 900;
      step = track.offsetHeight / 8;
      const top = small ? 92 : 84;
      S.resize(W, H, small ? { x: 10, y: top, w: W - 20, h: H * (H <= 640 ? .5 : .55) - top - 12 } : { x: W * .4, y: top, w: W * .585, h: H - top - 104 }, Math.min(devicePixelRatio || 1, small ? 1.75 : 2));
      first = true; tick();
    };
    const target = () => clamp(-track.getBoundingClientRect().top / step, 0, 7.3);

    const draw = now => {
      raf = 0;
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      let q = target();
      if (calm.matches) { q = Math.min(7, Math.floor(q + .3)); q += q < 7 ? .22 : 0; p = q === 2.22 ? 2.6 : q; }
      else { t += dt; p = first ? q : p + (q - p) * (1 - Math.exp(-dt * 7)); }
      first = false;
      const v = S.render(p, t);
      root.style.setProperty('--etap', v.bg);

      arts.forEach((a, i) => {
        const d = p - i, o = Math.min(i ? clamp((d + .3) / .18) : 1, i < 7 ? 1 - clamp((d - .52) / .12) : 1);
        a.style.opacity = o; a.style.transform = `translateY(${d < 0 ? -d * 90 : i < 7 ? -clamp(d - .52, 0, .3) * 90 : 0}px)`;
        a.classList.toggle('on', o > .5); if (!i) a.inert = o < .5;
      });
      nav.forEach((a, i) => {
        a.style.setProperty('--w', clamp(p - i - .85 + (i === 6 ? .1 : 0), 0, 1));
        const cur = Math.floor(p + .1) === i + 1; if (cur) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      });
      v.labels.forEach((l, i) => {
        const e = tags[i]; e.style.opacity = l.o;
        if (l.o) { const hw = e.offsetWidth / 2 + 6; e.style.transform = `translate(${clamp(l.x, hw, W - hw)}px,${l.y}px) translate(-50%,-50%)` + (S.anchors[i].dim === 2 ? ' rotate(-90deg)' : ''); }
      });
      const so = Math.min(clamp((p - 3.92) / .1), 1 - clamp((p - 4.5) / .08));
      sheet.style.opacity = so; sheet.style.visibility = so ? 'visible' : 'hidden';
      if (so) { // arkusz rysunku w skali sceny
        const k = v.ppu, X = x => v.cx + (x + .6) * k, Y = y => v.cy + (1 - y) * k;
        const L = X(-4.85), T = Y(2.95), w = 13.6 * k, h = 8.4 * k;
        Object.assign(sheet.style, { left: L + 'px', top: T + 'px', width: w + 'px', height: h + 'px' });
        Object.assign(gora.style, { left: X(-4.5) - L + 'px', top: Y(-.8) - T + 'px', width: 8.1 * k + 'px' });
        Object.assign(bok.style, { left: X(4.2) - L + 'px', top: Y(2.65) - T + 'px', width: 4.3 * k + 'px' });
        tab.style.width = 4.5 * k + 'px';
      }
      if (on && !document.hidden && (!calm.matches || Math.abs(target() - p) > 9)) tick();
    };
    const tick = () => { if (!raf) raf = requestAnimationFrame(draw); };
    new IntersectionObserver(e => { on = e[0].isIntersecting; last = performance.now(); if (on) tick(); }).observe(track);
    addEventListener('scroll', () => { if (on) tick(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { last = performance.now(); tick(); });
    let rw = 0; addEventListener('resize', () => { if (small && innerWidth === rw && Math.abs(innerHeight - H) < 120) return; rw = innerWidth; size(); });
    calm.addEventListener('change', tick);
    canvas.addEventListener('webglcontextlost', () => { root.classList.remove('js3d'); on = false; });
    size(); rw = innerWidth;

    const go = (i, smooth) => scrollTo({ top: track.offsetTop + step * (i ? i + .12 : 0), behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
    addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || !root.classList.contains('js3d')) return;
      const i = arts.findIndex(x => '#' + x.id === a.getAttribute('href'));
      if (i >= 0) { e.preventDefault(); go(i, true); }
    });
    const h = arts.findIndex(x => '#' + x.id === location.hash); if (h > 0) go(h);
  }

  /* ---------- nagłówek poza procesem ---------- */
  const po = $('#uslugi'), pasek = () => root.classList.toggle('dalej', po.getBoundingClientRect().top < 90);
  addEventListener('scroll', pasek, { passive: true }); pasek();

  /* ---------- formularz: gotowa wiadomość w programie pocztowym ---------- */
  const f = $('#formularz'), info = $('#f-info'), ADRES = 'kontakt@synergyzk.pl';
  const tresc = () => { const d = new FormData(f); return `Dzień dobry,\n\n${d.get('opis')}\n\n${d.get('imie')}${d.get('firma') ? '\n' + d.get('firma') : ''}\nKontakt: ${d.get('kontakt')}`; };
  f.addEventListener('submit', e => {
    e.preventDefault();
    location.href = `mailto:${ADRES}?subject=${encodeURIComponent('Zapytanie o automatyzację')}&body=${encodeURIComponent(tresc())}`;
    info.textContent = `Wiadomość czeka w Twoim programie pocztowym, wystarczy ją wysłać. Jeśli nic się nie otworzyło, skopiuj treść i wyślij ją na ${ADRES}.`;
  });
  $('#kopiuj').addEventListener('click', async () => {
    if (!f.reportValidity()) return;
    try { await navigator.clipboard.writeText(tresc()); info.textContent = `Treść skopiowana. Wklej ją do wiadomości na ${ADRES}.`; }
    catch (e) { info.textContent = `Nie udało się skopiować. Napisz bezpośrednio na ${ADRES}.`; }
  });
})();
