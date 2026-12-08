(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const safe = (fn) => { try { fn(); } catch (err) { console.warn('[DITC]', err); } };

  // 1. Tema terang/gelap (class "dark" pada <html>; nilai awal dipasang di <head>)
  safe(function initTheme() {
    const btn = $('#themeToggle');
    if (!btn) return;
    const root = document.documentElement;
    const paint = () => {
      const dark = root.classList.contains('dark');
      btn.textContent = dark ? '\u2600\uFE0E' : '\u263E\uFE0E';
      btn.setAttribute('aria-label', dark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap');
    };
    btn.addEventListener('click', () => {
      const dark = root.classList.toggle('dark');
      try { localStorage.setItem('ditc-theme', dark ? 'dark' : 'light'); } catch (e) {}
      paint();
    });
    paint();
  });

  // 2. Menu mobile
  safe(function initMenu() {
    const burger = $('#burger');
    const menu = $('#menu');
    if (!burger || !menu) return;
    const setOpen = (open) => {
      menu.classList.toggle('hidden', !open);
      menu.classList.toggle('flex', open);
      burger.setAttribute('aria-expanded', String(open));
    };
    burger.addEventListener('click', () => setOpen(menu.classList.contains('hidden')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    document.addEventListener('click', (e) => { if (!e.target.closest('nav')) setOpen(false); });
    addEventListener('resize', () => { if (innerWidth >= 1024) setOpen(false); });
  });

  // 3. Progress bar baca, bayangan header, tombol kembali ke atas
  safe(function initScrollUI() {
    const bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('aria-hidden', 'true');
    const top = document.createElement('button');
    top.type = 'button';
    top.className = 'to-top';
    top.textContent = '↑';
    top.setAttribute('aria-label', 'Kembali ke atas');
    top.addEventListener('click', () => scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
    document.body.append(bar, top);

    const header = $('header');
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
      header?.classList.toggle('scrolled', scrollY > 8);
      top.classList.toggle('show', scrollY > 700);
      ticking = false;
    };
    addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  });

  // 4. Diagram topologi: info perangkat saat hover/fokus/tap, berganti sendiri saat dibiarkan
  safe(function initTopology() {
    const tip = $('#tip');
    const nodes = $$('.node');
    if (!tip || !nodes.length) return;
    let manual = false;
    const show = (node) => {
      nodes.forEach((n) => n.classList.toggle('active', n === node));
      const [title, desc] = (node.dataset.t || '').split('|');
      tip.textContent = '';
      const b = document.createElement('b');
      b.className = 'text-lime';
      b.textContent = (title || 'Perangkat') + ' ';
      tip.append(b, document.createTextNode(desc || ''));
    };
    nodes.forEach((node) => ['mouseenter', 'focus', 'click'].forEach((ev) =>
      node.addEventListener(ev, () => { manual = true; show(node); })));
    if (reduceMotion) return;
    let i = 0;
    setInterval(() => { if (!manual && !document.hidden) show(nodes[i++ % nodes.length]); }, 3600);
  });

  // 5. FAQ: satu jawaban terbuka dalam satu waktu
  safe(function initFaq() {
    const items = $$('#faqList details');
    items.forEach((d) => d.addEventListener('toggle', () => {
      if (d.open) items.forEach((o) => { if (o !== d) o.open = false; });
    }));
  });

  // 6. Angka statistik menghitung naik saat pertama terlihat
  safe(function initCounters() {
    const stats = $('#stats');
    if (!stats || reduceMotion || !('IntersectionObserver' in window)) return;
    const count = (el) => {
      const end = Number(el.dataset.n) || 0;
      const suffix = el.dataset.s || '+';
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min((t - t0) / 1300, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      $$('[data-n]', stats).forEach(count);
      io.disconnect();
    });
    io.observe(stats);
  });

  // 7. Efek muncul saat scroll — hanya elemen di bawah layar yang disembunyikan
  safe(function initReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    const targets = $$('section h2, .lead, #stats > div, #faqList details, .step, .panel, .tile, .mentor, .sched, .join');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.remove('pre');
        e.target.classList.add('show');
        io.unobserve(e.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
    targets.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      const idx = Array.from(el.parentElement.children).indexOf(el);
      el.style.setProperty('--d', `${(idx % 4) * 0.08}s`);
      el.classList.add('pre');
      io.observe(el);
    });
  });

  // 8. Menu aktif mengikuti posisi scroll
  safe(function initScrollSpy() {
    const links = $$('#menu a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach((s) => spy.observe(s));
  });
})();