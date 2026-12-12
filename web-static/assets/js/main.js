/* 2kPay web — progressive enhancement only; the page works without JS. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* Header: dark over hero, light glass once scrolled */
  const nav = $('[data-nav]');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* Mega menu (click/keyboard; hover handled in CSS) */
  $$('[data-menu-btn]').forEach((btn) => {
    const item = btn.closest('.has-menu');
    btn.addEventListener('click', () => {
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!item.contains(e.target)) { item.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }
    });
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { item.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });
  });

  /* Mobile drawer */
  const burger = $('[data-burger]');
  const drawer = $('[data-drawer]');
  const setDrawer = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    drawer.hidden = !open;
    nav.classList.toggle('is-scrolled', open || window.scrollY > 24);
  };
  burger.addEventListener('click', () => setDrawer(drawer.hidden));
  $$('a', drawer).forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  /* Code tabs */
  $$('[data-tabs]').forEach((root) => {
    const tabs = $$('[role="tab"]', root);
    const select = (tab) => {
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      $$('[data-panel]', root).forEach((p) => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        const next = tabs[(i + d + tabs.length) % tabs.length];
        next.focus(); select(next);
      });
    });
    const copy = $('[data-copy]', root);
    copy?.addEventListener('click', async () => {
      const panel = $$('[data-panel]', root).find((p) => !p.hidden);
      try {
        await navigator.clipboard.writeText(panel.innerText);
        copy.textContent = 'Copied';
      } catch { copy.textContent = 'Press ⌘C'; }
      setTimeout(() => { copy.textContent = 'Copy'; }, 1600);
    });
  });

  /* Reveal on scroll */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const siblings = $$('.reveal', en.target.parentElement);
        en.target.style.transitionDelay = `${Math.min(siblings.indexOf(en.target), 5) * 70}ms`;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* English / Swahili (hero strings; full i18n belongs in the app layer) */
  const i18n = {
    en: {
      hero_title: 'One API.<br/><span class="muted-light">Every payment.</span>',
      hero_lead: 'Accept mobile money, cards, bank transfers and QR payments through a single integration. Built for Tanzania first, ready for East Africa.',
      cta_start: 'Start building, free',
    },
    sw: {
      hero_title: 'API moja.<br/><span class="muted-light">Kila malipo.</span>',
      hero_lead: 'Pokea malipo ya simu, kadi, benki na QR kupitia muunganisho mmoja. Imejengwa kwa Tanzania kwanza, tayari kwa Afrika Mashariki.',
      cta_start: 'Anza bure',
    },
  };
  $$('[data-lang]').forEach((btn) => btn.addEventListener('click', () => {
    const lang = btn.dataset.lang;
    document.documentElement.lang = lang;
    $$('[data-lang]').forEach((b) => { const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
    $$('[data-i18n]').forEach((el) => { const v = i18n[lang][el.dataset.i18n]; if (v) el.innerHTML = v; });
  }));

  const year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
