/* Epsilon Academy – progressive enhancement.
   The pages are complete HTML without this file. It only adds: the mobile menu, pop-up
   details (native <dialog>), the slideshow, the course filter and the enquiry form. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  /* ---------- page loader ----------
     Shown on the first page of a visit only (the inline script in <head> adds .seen on later pages).
     Waits for the web fonts (max 2.5 s), then fades out and tells motion.js to start the hero. */
  (function () {
    var loader = $('#loader');
    var done = false;
    function finish() {
      if (done) return; done = true;
      try { sessionStorage.setItem('eps-seen', '1'); } catch (e) { }
      root.classList.add('is-ready');
      doc.dispatchEvent(new CustomEvent('epsilon:ready'));
      if (!loader) return;
      loader.classList.add('is-done');
      setTimeout(function () { if (loader.parentNode) loader.parentNode.removeChild(loader); }, 700);
    }
    window.addEventListener('pageshow', function (e) { if (e.persisted && loader && loader.parentNode) loader.parentNode.removeChild(loader); });
    if (root.classList.contains('seen')) { if (loader && loader.parentNode) loader.parentNode.removeChild(loader); loader = null; finish(); return; }
    var minWait = reduceMotion.matches ? 0 : 600;
    var started = Date.now();
    var fonts = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
    var cap = new Promise(function (r) { setTimeout(r, 2500); });
    Promise.race([fonts, cap]).then(function () {
      setTimeout(finish, Math.max(0, minWait - (Date.now() - started)));
    });
    setTimeout(finish, 3200); /* never leave visitors staring at the loader */
  })();

  /* ---------- poster carousel (scroll-snap does the sliding; this adds buttons, dots and autoplay) ---------- */
  (function () {
    var car = $('[data-carousel]');
    if (!car) return;
    var track = $('.car-track', car), slides = $$('.slide', car), n = slides.length;
    if (!track || n < 2) return;
    var toggle = $('[data-car-toggle]', car);
    var idx = 0, userPaused = false, hover = false, focus = false, onScreen = true, touchedAt = 0, ticking = false;
    var saver = navigator.connection && navigator.connection.saveData;
    userPaused = reduceMotion.matches || !!saver;

    function w() { return track.clientWidth || 1; }
    function show(i) {
      idx = i;
      slides.forEach(function (sl, k) { if (k === i) sl.removeAttribute('inert'); else sl.setAttribute('inert', ''); });
    }
    function go(i, smooth) {
      i = (i + n) % n;
      track.scrollTo({ left: i * w(), behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });
      show(i);
    }
    function playing() { return !userPaused; }
    function sync() {
      toggle.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
      toggle.setAttribute('aria-label', userPaused ? 'Play slideshow' : 'Pause slideshow');
      track.setAttribute('aria-live', playing() ? 'off' : 'polite');
    }
    track.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { ticking = false; var i = Math.round(track.scrollLeft / w()); if (i !== idx && i >= 0 && i < n) show(i); });
    }, { passive: true });
    window.addEventListener('resize', function () { track.scrollTo({ left: idx * w(), behavior: 'auto' }); });
    car.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('car-prev')) go(idx - 1, true);
      else if (b.classList.contains('car-next')) go(idx + 1, true);
      else if (b === toggle) { userPaused = !userPaused; sync(); }
    });
    car.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
    car.addEventListener('pointerleave', function () { hover = false; });
    car.addEventListener('focusin', function () { focus = true; });
    car.addEventListener('focusout', function () { focus = false; });
    car.addEventListener('touchstart', function () { touchedAt = Date.now(); }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; }, { threshold: 0.3 }).observe(car);
    setInterval(function () {
      if (!playing() || hover || focus || !onScreen || doc.hidden || $('dialog[open]') || Date.now() - touchedAt < 8000) return;
      go(idx + 1, true);
    }, 6000);
    show(0); sync();
  })();

  /* ---------- mobile menu ---------- */
  (function () {
    var btn = $('.nav-toggle'), nav = $('#site-nav');
    if (!btn || !nav) return;
    var wide = window.matchMedia('(min-width: 64rem)');
    function set(open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) nav.setAttribute('data-open', ''); else nav.removeAttribute('data-open');
    }
    btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); }
    });
    doc.addEventListener('click', function (e) {
      if (btn.getAttribute('aria-expanded') !== 'true') return;
      if (!nav.contains(e.target) && !btn.contains(e.target)) set(false);
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(function () { set(false); });
  })();

  /* ---------- pop-up details (native <dialog>) ---------- */
  (function () {
    var dialogs = $$('dialog.dlg');
    if (!dialogs.length) return;
    var supported = typeof dialogs[0].showModal === 'function';
    if (!supported) return;
    var clean = location.pathname + location.search;

    function open(dlg, fromHash) {
      if (!dlg || dlg.open) return;
      dlg.showModal();
      root.classList.add('dlg-open');
      var inner = $('.dlg-inner', dlg);
      if (inner) inner.scrollTop = 0;
      if (!fromHash) history.replaceState(null, '', '#' + dlg.id);
    }
    function fromLocationHash() {
      var id = decodeURIComponent(location.hash.slice(1));
      var dlg = id && /^(course|team)-[\w-]+$/.test(id) ? doc.getElementById(id) : null;
      if (dlg && dlg.matches('dialog.dlg')) open(dlg, true);
    }

    doc.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-dialog]');
      if (trigger) { open(doc.getElementById(trigger.getAttribute('data-dialog'))); return; }
      var closer = e.target.closest('[data-close]');
      if (closer) { var d = closer.closest('dialog'); if (d) d.close(); return; }
      if (e.target.matches && e.target.matches('dialog.dlg')) e.target.close(); /* click on the backdrop */
    });
    dialogs.forEach(function (dlg) {
      dlg.addEventListener('close', function () {
        if (!$('dialog.dlg[open]')) root.classList.remove('dlg-open');
        if (location.hash === '#' + dlg.id) history.replaceState(null, '', clean);
      });
    });
    window.addEventListener('hashchange', fromLocationHash);
    fromLocationHash();
  })();

  /* ---------- header turns solid after the hero ---------- */
  (function () {
    var header = $('.site-header');
    if (!header) return;
    function update() {
      var open = $('.nav-toggle') && $('.nav-toggle').getAttribute('aria-expanded') === 'true';
      header.classList.toggle('is-solid', window.scrollY > 24 || open);
    }
    window.addEventListener('scroll', update, { passive: true });
    doc.addEventListener('click', function () { setTimeout(update, 0); });
    update();
  })();

  /* ---------- background video: pause button, reduced motion, data saver ---------- */
  (function () {
    var v = $('.vhero-video'), btn = $('[data-video-toggle]');
    if (!v || !btn) return;
    var saver = navigator.connection && navigator.connection.saveData;
    function sync() { var p = v.paused; btn.setAttribute('aria-pressed', p ? 'true' : 'false'); btn.setAttribute('aria-label', p ? 'Play background video' : 'Pause background video'); }
    if (reduceMotion.matches || saver) { v.removeAttribute('autoplay'); v.pause(); }
    btn.addEventListener('click', function () { if (v.paused) v.play().catch(function () { }); else v.pause(); });
    v.addEventListener('play', sync); v.addEventListener('pause', sync);
    sync();
  })();

  /* ---------- course filter (state lives in the URL: courses.html?level=higher) ---------- */
  (function () {
    var nav = $('.filters'), list = $('[data-courses]');
    if (!nav || !list) return;
    var links = $$('a[data-level]', nav), cards = $$('[data-level]', list);
    var known = links.map(function (a) { return a.getAttribute('data-level'); });
    var status = $('[data-status]'), empty = $('[data-empty]');

    function apply(level, announce) {
      if (known.indexOf(level) < 0) level = 'all';
      var shown = 0;
      cards.forEach(function (c) {
        var on = level === 'all' || c.getAttribute('data-level') === level;
        c.hidden = !on; if (on) shown++;
      });
      links.forEach(function (a) {
        if (a.getAttribute('data-level') === level) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      if (empty) empty.hidden = shown !== 0;
      doc.dispatchEvent(new CustomEvent('epsilon:filter'));
      if (status && announce) status.textContent = 'Showing ' + shown + (shown === 1 ? ' course' : ' courses');
      return level;
    }
    function levelFromUrl() { return new URLSearchParams(location.search).get('level') || 'all'; }

    nav.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-level]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      var level = a.getAttribute('data-level');
      history.pushState(null, '', a.getAttribute('href'));
      apply(level, true);
    });
    window.addEventListener('popstate', function () { apply(levelFromUrl(), true); });
    apply(levelFromUrl(), false);
  })();

  /* ---------- enquiry form -> WhatsApp ---------- */
  (function () {
    var form = $('#enquiryForm');
    if (!form) return;
    var btn = $('[data-submit]', form), note = $('[data-note]', form), waLink = $('[data-wa-link]', form);
    var dirty = false, busy = false;

    function clean(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
    function setError(input, on) {
      var err = doc.getElementById(input.id + '-err');
      input.setAttribute('aria-invalid', on ? 'true' : 'false');
      if (err) {
        err.hidden = !on;
        if (on) input.setAttribute('aria-describedby', err.id); else input.removeAttribute('aria-describedby');
      }
    }
    function check() {
      var f = form.elements, bad = [];
      var name = clean(f.name.value), digits = f.phone.value.replace(/\D/g, '');
      var tests = [[f.name, name.length > 0], [f.phone, digits.length >= 10 && digits.length <= 13], [f.class, !!f.class.value]];
      tests.forEach(function (t) { setError(t[0], !t[1]); if (!t[1]) bad.push(t[0]); });
      return bad;
    }

    form.addEventListener('input', function (e) {
      dirty = true;
      if (e.target.getAttribute && e.target.getAttribute('aria-invalid') === 'true') setError(e.target, false);
    });
    form.addEventListener('change', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('aria-invalid') === 'true') setError(e.target, false);
    });
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.tagName === 'TEXTAREA') { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var bad = check();
      if (bad.length) { bad[0].focus(); return; }
      var f = form.elements;
      var msg = 'Hello Epsilon Academy,\n' +
        'Student: ' + clean(f.name.value) + '\n' +
        'Phone: ' + clean(f.phone.value) + '\n' +
        'Class: ' + f.class.value + '\n' +
        'Interested in: ' + (f.course.value || 'Not sure yet') + '\n' +
        'Message: ' + (clean(f.message.value) || '-');
      var url = 'https://wa.me/' + form.getAttribute('data-wa') + '?text=' + encodeURIComponent(msg);
      busy = true; btn.setAttribute('data-loading', ''); btn.setAttribute('aria-disabled', 'true');
      window.open(url, '_blank', 'noopener');
      waLink.href = url;
      note.hidden = false;
      dirty = false;
      setTimeout(function () { busy = false; btn.removeAttribute('data-loading'); btn.removeAttribute('aria-disabled'); }, 1500);
    });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  })();
})();
