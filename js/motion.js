/* Epsilon Academy – GSAP motion layer.
   Everything on the site is readable without this file. If GSAP fails to load, or the visitor
   prefers reduced motion, nothing here runs and the pages simply show their final state.
   Only transform and opacity are animated (plus a one-off SVG line draw, the marker highlight and number counters). */
(function () {
  'use strict';
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap) return;
  var hasST = !!ST;
  if (hasST) gsap.registerPlugin(ST);

  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function $(s, c) { return (c || document).querySelector(s); }

  /* wrap every word in two spans so it can slide up out of a mask; the text itself is unchanged */
  function splitWords(el) {
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            var w = document.createElement('span'), i = document.createElement('span');
            w.className = 'w'; i.className = 'wi'; i.textContent = p; w.appendChild(i); frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !/svg|path/i.test(n.nodeName)) walk(n);
      });
    })(el);
    return $$('.wi', el);
  }

  var mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', function () {
    document.documentElement.classList.add('gsap');

    /* ---------- hero banner (home and every inner page) ---------- */
    var hero = $('[data-hero]');
    if (hero) {
      var has = function (sel) { return !!$(sel, hero); };
      var words = splitWords($('.vdisplay', hero));
      /* start when the page loader leaves (site.js fires epsilon:ready); 4 s fallback if it never does */
      var tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
      var go = function () { tl.play(); };
      if (document.documentElement.classList.contains('is-ready')) go();
      else { document.addEventListener('epsilon:ready', go, { once: true }); setTimeout(go, 4000); }
      tl.fromTo('.vhero-video', { scale: 1.3 }, { scale: 1.14, duration: 1.8, ease: 'power2.out' }, 0);
      if (has('.eyebrow')) tl.from('.vhero .eyebrow', { y: 16, opacity: 0, duration: 0.7 }, 0.25);
      if (has('.crumbs')) tl.from('.vhero .crumbs', { y: 12, opacity: 0, duration: 0.6 }, 0.25);
      tl.from(words, { yPercent: 115, duration: 1, ease: 'power4.out', stagger: 0.07 }, 0.35);
      if (has('.scribble')) tl.fromTo('.vhero .scribble path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }, '-=0.35');
      if (has('.lead')) tl.from('.vhero .lead', { y: 22, opacity: 0, duration: 0.8 }, '-=0.7');
      if (has('.vhero-cta')) tl.from('.vhero-cta > .btn', { y: 18, opacity: 0, duration: 0.6, stagger: 0.1 }, '-=0.55');
      if (has('.vhero-note')) tl.from('.vhero-note', { opacity: 0, rotate: -12, y: 10, duration: 0.7 }, '-=0.3');
      if (has('.board-tags')) tl.from('.board-tags li', { y: 12, opacity: 0, duration: 0.5, stagger: 0.07 }, '-=0.6');
      if (has('.seal')) tl.from('.seal', { scale: 0, rotate: -120, duration: 1.1, ease: 'back.out(1.6)' }, '-=0.9');
      if (hasST) {
        gsap.to('.vhero-video', { yPercent: 10, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
        if (has('.seal')) gsap.to('.seal', { rotate: '+=160', ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      }
    }

    if (!hasST) return;

    /* ---------- scroll reveals ---------- */
    function batchIn(selector, from, opts) {
      var els = $$(selector);
      if (!els.length) return;
      gsap.set(els, from);
      ST.batch(els, {
        start: 'top 90%', once: true,
        onEnter: function (batch) {
          gsap.to(batch, Object.assign({ opacity: 1, x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power3.out', stagger: 0.1, overwrite: true, clearProps: 'transform,opacity' }, opts || {}));
        }
      });
    }
    batchIn('.card, .notice', { opacity: 0, y: 48, scale: 0.97 });
    batchIn('.rows li, .numlist li, .steps li, .values li, .quotes li, .faq details, .contact-list > div', { opacity: 0, y: 28 }, { duration: 0.7, stagger: 0.08 });

    $$('.sec-head').forEach(function (h) {
      gsap.from(h.children, { y: 26, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });
    $$('.marker').forEach(function (m) {
      gsap.from(m, { '--mk': '0%', duration: 1, ease: 'power2.out', delay: 0.35, scrollTrigger: { trigger: m, start: 'top 85%', once: true } });
    });
    $$('.cta-band .wrap > *, .enquiry, .visit, .about-fig, .prose, .car-head, .carousel').forEach(function (el) {
      gsap.from(el, { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });

    /* polaroids drop onto the table and settle at their own angle */
    $$('.polaroid').forEach(function (p, i) {
      gsap.from(p.firstElementChild, { y: -70, opacity: 0, rotation: '+=' + (i % 2 ? -12 : 12), duration: 1.1, delay: i * 0.12, ease: 'back.out(1.4)', clearProps: 'all', scrollTrigger: { trigger: p, start: 'top 88%', once: true } });
    });

    /* numbers count up (the final number is already in the HTML) */
    $$('.facts dd').forEach(function (dd) {
      var txt = dd.textContent.trim();
      if (!/^\d+$/.test(txt)) return;
      var end = parseInt(txt, 10), o = { v: 0 };
      ST.create({ trigger: dd, start: 'top 92%', once: true, onEnter: function () {
        gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out', snap: { v: 1 }, onUpdate: function () { dd.textContent = o.v; }, onComplete: function () { dd.textContent = txt; } });
      } });
    });

    /* course filter: re-play the cards that are now showing */
    document.addEventListener('epsilon:filter', function () {
      var list = $$('[data-courses] > li').filter(function (li) { return !li.hidden; });
      gsap.fromTo(list, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity' });
      ST.refresh();
    });

    /* images from the lazy-loading cards change the page height */
    window.addEventListener('load', function () { ST.refresh(); });
  });

  /* gentle zoom on card pictures, only for mouse users */
  mm.add('(prefers-reduced-motion: no-preference) and (hover: hover)', function () {
    $$('.card').forEach(function (card) {
      var img = $('.card-media img', card);
      if (!img) return;
      card.addEventListener('mouseenter', function () { gsap.to(img, { scale: 1.06, duration: 0.7, ease: 'power2.out' }); });
      card.addEventListener('mouseleave', function () { gsap.to(img, { scale: 1, duration: 0.7, ease: 'power2.out' }); });
    });
  });
})();
