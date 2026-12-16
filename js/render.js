/* Epsilon Academy – page renderer
   Turns data/site.json into complete, static HTML pages (so search engines and
   social apps read real content without running any JavaScript).
   The same file runs in Node (tools/build.mjs) and in the browser (admin.html), so
   "Publish changes" in the admin rebuilds every page exactly like the build script does. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EpsilonRender = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- tiny helpers ---------- */
  var NB = ' ';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function digits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function sid(v) { return String(v == null ? '' : v).replace(/[^\w-]/g, ''); }
  function safeImg(p, fallback) {
    return (/^assets\/img\/[\w\-\/.]+\.(svg|jpe?g|png|webp)$/i.test(p || '') && String(p).indexOf('..') < 0) ? p : fallback;
  }
  function safeHttps(u) { return /^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : ''; }
  /* keep numbers, units and "Class 6" together on one line */
  function nb(s) {
    return String(s)
      .replace(/(\d) ?– ?(\d)/g, '$1' + NB + '–' + NB + '$2')
      .replace(/\b(Class(?:es)?) (?=\d)/g, '$1' + NB)
      .replace(/(\d) (months?|years?|AM|PM|MB)\b/gi, '$1' + NB + '$2')
      .replace(/^(\+\d{1,3}) (?=\d)/, '$1' + NB);
  }
  /* straight quotes -> curly quotes */
  function smart(s) {
    return String(s)
      .replace(/(^|[\s(\[{–—])"/g, '$1“').replace(/"/g, '”')
      .replace(/(^|[\s(\[{–—])'/g, '$1‘').replace(/'/g, '’')
      .replace(/\.\.\./g, '…');
  }
  function T(s) { return esc(nb(smart(s))); }
  function jsonLd(obj) {
    return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
  }
  function lastWords(s, n) {
    var w = String(s).trim().split(/\s+/);
    if (w.length <= n) return [esc(s), ''];
    return [esc(w.slice(0, w.length - n).join(' ')), esc(w.slice(w.length - n).join(' '))];
  }

  /* The one inline script on every page (adds the "js" class before first paint).
     Its hash is allowed in the Content Security Policy; tools/build.mjs checks the hash. */
  var BOOT = 'var d=document.documentElement;d.className=d.className.replace("no-js","js");try{if(sessionStorage.getItem("eps-seen"))d.className+=" seen"}catch(e){}';
  var BOOT_HASH = 'sha256-9tOEP0VxYd26AR15jzUXTmwCx1B7yuW58sQIJ5usiE0=';

  /* Shown only when JavaScript is on (see .loader in site.css); hidden from screen readers because the page below is already complete. */
  var LOADER = '<div class="loader" id="loader" aria-hidden="true"><div class="loader-in"><img src="assets/img/logo-256.webp" alt="" width="128" height="128"><span class="loader-bar"></span></div></div>\n';
  /* the infinity sign from the logo, drawn as SVG so it looks the same whether or not the web font has loaded */
  var INF = '<svg class="inf" viewBox="0 0 28 14" aria-hidden="true" focusable="false"><path d="M14 7C11.5 3 9 1.5 7 1.5a5.5 5.5 0 0 0 0 11C9 12.5 11.5 11 14 7s4.5-5.5 7-5.5a5.5 5.5 0 0 1 0 11C19 12.5 16.5 11 14 7z"/></svg>';
  function brand(size) {
    return '<a class="brand" href="index.html"><img src="assets/img/logo-128.webp" alt="" width="' + size + '" height="' + size + '"><span class="brand-name">Epsilon' + INF + '<span class="acad"> Academy</span></span></a>';
  }
  var FONTS ='https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..600&family=Caveat:wght@500;600&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&display=swap';

  var GSAP = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist';

  var LEVELS = [
    ['middle', 'Class 6 – 8'], ['secondary', 'Class 9 – 10'], ['higher', 'Class 11 – 12'], ['special', 'Special programmes']
  ];

  /* ---------- icons (inline sprite, referenced with <use>) ---------- */
  var SPRITE =
    '<svg width="0" height="0" class="sprite" aria-hidden="true" focusable="false"><defs>' +
    '<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></symbol>' +
    '<symbol id="i-prev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></symbol>' +
    '<symbol id="i-next" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></symbol>' +
    '<symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>' +
    '<symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>' +
    '<symbol id="i-pause" viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></symbol>' +
    '<symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></symbol>' +
    '<symbol id="i-phone" viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/></symbol>' +
    '<symbol id="i-wa" viewBox="0 0 24 24"><path d="M3 21l1.6-4.7A9 9 0 1 1 8 19.5L3 21z"/><path d="M9 8.5c0 3 3 6 6 6l1.3-1.4-2-1-.9.8c-.9-.3-2-1.4-2.3-2.3l.8-.9-1-2L9 8.5z"/></symbol>' +
    '<symbol id="i-ig" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8h.01"/></symbol>' +
    '<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></symbol>' +
    '<symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>' +
    '</defs></svg>';
  function icon(id, cls) {
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + id + '"/></svg>';
  }

  /* ---------- context ---------- */
  function makeCtx(data, opts) {
    var d = JSON.parse(JSON.stringify(data));
    ['team', 'courses', 'testimonials', 'hero', 'promos'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    var base = /^https:\/\/[^\s"'<>]+$/i.test(d.siteUrl || '') ? String(d.siteUrl).replace(/\/*$/, '/') : '';
    var ph = digits(d.phone), wa = digits(d.whatsapp);
    var c = {
      d: d, base: base,
      year: (opts && opts.year) || new Date().getFullYear(),
      date: (opts && opts.date) || new Date().toISOString().slice(0, 10),
      phoneRaw: ph.length === 10 ? '91' + ph : ph,
      waRaw: wa.length === 10 ? '91' + wa : wa,
      insta: safeHttps(d.instagram),
      address: [d.street, d.locality, [d.region, d.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      level: function (k) { return LEVELS.some(function (l) { return l[0] === k; }) ? k : 'special'; }
    };
    c.handle = c.insta ? '@' + c.insta.replace(/\/+$/, '').split('/').pop() : '';
    c.tel = 'tel:+' + c.phoneRaw;
    c.waUrl = function (text) { return 'https://wa.me/' + c.waRaw + (text ? '?text=' + encodeURIComponent(text) : ''); };
    c.mapSearch = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.mapQuery || c.address);
    c.mapEmbed = 'https://www.google.com/maps?q=' + encodeURIComponent(d.mapQuery || c.address) + '&output=embed';
    c.abs = function (p) { return base ? base + (p === './' ? '' : p) : ''; };
    return c;
  }

  var NAV = [
    ['home', 'index.html', 'Home'], ['about', 'about.html', 'About us'], ['courses', 'courses.html', 'Courses'],
    ['team', 'team.html', 'Our team'], ['contact', 'contact.html', 'Contact']
  ];

  /* ---------- structured data ---------- */
  function orgLd(c) {
    var d = c.d;
    var o = {
      '@type': ['EducationalOrganization', 'LocalBusiness'],
      name: d.name,
      description: 'Coaching and tuition centre for SEBA, CBSE and AHSEC students, with JEE and NEET foundation, from Class 6 to 12 in Amolapatty, Dibrugarh, Assam.',
      alternateName: [d.name + ' Dibrugarh', 'Best coaching institute in ' + d.locality],
      slogan: d.tagline,
      telephone: '+' + c.phoneRaw,
      address: { '@type': 'PostalAddress', streetAddress: d.street, addressLocality: d.locality, addressRegion: d.region, postalCode: d.postalCode, addressCountry: 'IN' },
      areaServed: d.locality
    };
    if (c.base) { o['@id'] = c.base + '#organization'; o.url = c.base; o.logo = c.base + 'assets/img/logo-512.png'; o.image = c.base + 'assets/img/og-cover.png'; }
    if (d.email) o.email = d.email;
    if (c.insta) o.sameAs = [c.insta];
    if (d.openingHours) o.openingHours = d.openingHours;
    return o;
  }
  function crumbLd(c, label, file) {
    if (!c.base) return null;
    return {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: c.base },
        { '@type': 'ListItem', position: 2, name: label, item: c.abs(file) }
      ]
    };
  }

  /* ---------- page shell ---------- */
  function csp() {
    return "default-src 'self'; script-src 'self' '" + BOOT_HASH + "' https://cdn.jsdelivr.net; media-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-src https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";
  }

  function head(c, p) {
    var d = c.d, canon = p.file === 'index.html' ? c.abs('./') : c.abs(p.file);
    var fullTitle = p.title;
    var h = '<!doctype html>\n<html lang="en-IN" class="no-js">\n<head>\n<meta charset="utf-8">\n' +
      '<meta http-equiv="Content-Security-Policy" content="' + esc(csp()) + '">\n' +
      '<meta name="referrer" content="strict-origin-when-cross-origin">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
      '<title>' + esc(fullTitle) + '</title>\n' +
      '<meta name="description" content="' + esc(p.description) + '">\n' +
      (p.noindex ? '<meta name="robots" content="noindex, follow">\n' : '<meta name="robots" content="index, follow, max-image-preview:large">\n') +
      (canon && !p.noindex ? '<link rel="canonical" href="' + esc(canon) + '">\n' : '') +
      '<meta name="theme-color" content="#FAF7F0">\n<meta name="color-scheme" content="light">\n' +
      '<meta property="og:type" content="website">\n<meta property="og:site_name" content="' + esc(d.name) + '">\n<meta property="og:locale" content="en_IN">\n' +
      '<meta property="og:title" content="' + esc(fullTitle) + '">\n<meta property="og:description" content="' + esc(p.description) + '">\n' +
      (canon ? '<meta property="og:url" content="' + esc(canon) + '">\n' : '') +
      (c.base ? '<meta property="og:image" content="' + esc(c.base + 'assets/img/og-cover.png') + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="' + esc(d.name + ' – ' + d.tagline) + '">\n' : '') +
      '<meta name="twitter:card" content="' + (c.base ? 'summary_large_image' : 'summary') + '">\n' +
      '<link rel="icon" href="assets/img/favicon-64.png" type="image/png" sizes="64x64">\n<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">\n<link rel="manifest" href="site.webmanifest">\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
      '<link rel="stylesheet" href="' + FONTS + '">\n' +
      '<link rel="stylesheet" href="css/site.css">\n<link rel="stylesheet" href="css/tailwind.css">\n' +
      '<script>' + BOOT + '</script>\n';
    var graph = [];
    if (p.file === 'index.html') graph.push(orgLd(c));
    if (p.ld) p.ld.forEach(function (x) { if (x) graph.push(x); });
    if (graph.length) h += jsonLd({ '@context': 'https://schema.org', '@graph': graph }) + '\n';
    return h + '</head>\n';
  }

  function header(c, page) {
    return '<a class="skip" href="#main">Skip to content</a>\n' + SPRITE + '\n' +
      '<header class="site-header"><div class="wrap hdr">' +
      brand(56) +
      '<button class="nav-toggle icon-btn" type="button" aria-expanded="false" aria-controls="site-nav">' + icon('menu') + '<span class="sr-only">Menu</span></button>' +
      '<nav id="site-nav" class="nav" aria-label="Main"><ul>' +
      NAV.map(function (n) {
        return '<li><a href="' + n[1] + '"' + (n[0] === page ? ' aria-current="page"' : '') + '>' + n[2] + '</a></li>';
      }).join('') +
      '</ul><a class="btn btn-primary nav-cta" href="contact.html#enquiry">Enquire now</a></nav>' +
      '</div></header>\n';
  }

  function footer(c) {
    var d = c.d;
    return '<footer class="site-footer on-dark"><div class="wrap">' +
      '<div class="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1.4fr] lg:gap-12">' +
      '<div class="foot-brand">' + brand(64) +
      '<p class="foot-tag">' + T(d.tagline) + '</p><p class="foot-sub">' + T(d.slogan) + '</p></div>' +
      '<nav aria-label="Footer"><h2 class="foot-h">Explore</h2><ul>' + NAV.map(function (n) { return '<li><a href="' + n[1] + '">' + n[2] + '</a></li>'; }).join('') + '</ul></nav>' +
      '<div><h2 class="foot-h">Programmes</h2><ul>' +
      c.d.courses.slice(0, 6).map(function (x) { return '<li><a href="courses.html#course-' + sid(x.id) + '">' + T(x.title) + '</a></li>'; }).join('') + '</ul></div>' +
      '<div><h2 class="foot-h">Visit us</h2><address><p>' + T(c.address) + '</p>' +
      '<ul class="foot-contact">' +
      '<li><a href="' + c.tel + '">' + icon('phone') + T(d.phone) + '</a></li>' +
      '<li><a href="' + esc(c.waUrl()) + '" target="_blank" rel="noopener noreferrer">' + icon('wa') + T(d.whatsapp) + ' <span class="sr-only">(WhatsApp, opens in a new tab)</span></a></li>' +
      (c.insta ? '<li><a href="' + esc(c.insta) + '" target="_blank" rel="noopener noreferrer">' + icon('ig') + esc(c.handle) + ' <span class="sr-only">(Instagram, opens in a new tab)</span></a></li>' : '') +
      (d.timings ? '<li><span class="row-ico">' + icon('clock') + T(d.timings) + '</span></li>' : '') +
      '</ul></address></div>' +
      '</div>' +
      '<div class="foot-bottom"><p>&copy;' + NB + c.year + ' ' + esc(d.name) + '. All rights reserved.</p><p class="credit">Created by <a href="https://banajitrajbongshi.netlify.app/" target="_blank" rel="noopener noreferrer">Benz<span class="sr-only"> (opens in a new tab)</span></a></p><p class="foot-boards">SEBA · CBSE · AHSEC · Dibrugarh</p></div>' +
      '</div></footer>\n' +
      '<nav class="dock" aria-label="Quick contact">' +
      '<a href="' + c.tel + '">' + icon('phone') + '<span>Call</span></a>' +
      '<a href="' + esc(c.waUrl('Hello Epsilon Academy, I would like to know more about your courses.')) + '" target="_blank" rel="noopener noreferrer">' + icon('wa') + '<span>WhatsApp</span></a>' +
      '<a href="contact.html#enquiry">' + icon('arrow') + '<span>Enquire</span></a></nav>\n';
  }

  function shell(c, p, body, dialogs) {
    return head(c, p) + '<body class="page-' + p.key + '">\n' + LOADER + header(c, p.key) +
      '<main id="main">\n' + body + '\n</main>\n' + footer(c) + (dialogs || '') +
      '<script src="' + GSAP + '/gsap.min.js" defer></script>\n<script src="' + GSAP + '/ScrollTrigger.min.js" defer></script>\n<script src="js/motion.js" defer></script>\n<script src="js/site.js" defer></script>\n</body>\n</html>\n';
  }

  /* ---------- shared fragments ---------- */
  function secHead(num, label, title, intro, id) {
    var h = T(title).replace('[[', '<mark class="marker">').replace(']]', '</mark>');
    return '<header class="sec-head"><p class="eyebrow">' + (num ? '<span class="num">' + num + '</span>' : '') + esc(label) + '</p>' +
      '<h2' + (id ? ' id="' + id + '"' : '') + '>' + h + '</h2>' + (intro ? '<p class="sec-intro">' + T(intro) + '</p>' : '') + '</header>';
  }
  /* text with [[marker highlight]] spans */
  function mk(t) { return T(t).replace('[[', '<mark class="marker">').replace(']]', '</mark>'); }
  var VIDEO = '<div class="vhero-media" aria-hidden="true"><video class="vhero-video" autoplay muted loop playsinline preload="metadata" poster="assets/img/hero-poster.jpg" width="1280" height="720"><source src="assets/video/success-loop.mp4" type="video/mp4"></video><div class="vhero-shade"></div></div>';
  var PAUSE = '<button class="icon-btn vhero-pause" type="button" data-video-toggle aria-pressed="false" aria-label="Pause background video">' + icon('pause', 'i-pause') + icon('play', 'i-play') + '</button>';
  function scribbleLast(text) {
    var w = String(text).trim().split(/\s+/), last = w.pop();
    return (w.length ? esc(w.join(' ')) + ' ' : '') + '<span class="scribble-wrap">' + esc(last) + '<svg class="scribble" viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M3 10C45 3 85 14 135 7S235 4 297 9" pathLength="1"/></svg></span>';
  }
  /* the blurred-video banner used at the top of every inner page */
  function pageHead(c, crumb, h1, lead, note) {
    return '<section class="vhero sub on-dark" data-hero><div class="vhero-media-wrap">' + VIDEO + '</div>' +
      '<div class="wrap vhero-in">' +
      '<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="index.html">Home</a></li><li aria-current="page">' + esc(crumb) + '</li></ol></nav>' +
      '<h1 class="vdisplay sub-title">' + scribbleLast(nb(smart(h1))) + '</h1><p class="lead">' + T(lead) + '</p>' +
      (note ? '<p class="hand vhero-note sub-note" aria-hidden="true">' + esc(note) + '<svg viewBox="0 0 60 40" class="note-arrow" focusable="false"><path d="M4 6C22 2 44 8 52 30M52 30l-9-4M52 30l2-10"/></svg></p>' : '') +
      '</div>' + PAUSE + '</section>';
  }
  function ctaBand(c, title, text, primary) {
    return '<section class="cta-band" aria-labelledby="cta-title"><div class="wrap grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12">' +
      '<div><h2 id="cta-title">' + T(title) + '</h2><p>' + T(text) + '</p></div>' +
      '<div class="flex flex-wrap gap-3">' + (primary || '<a class="btn btn-primary" href="contact.html#enquiry">Enquire now</a>') +
      '<a class="btn btn-ghost" href="' + c.tel + '">' + icon('phone') + 'Call ' + T(c.d.phone) + '</a></div></div></section>';
  }

  function courseCard(x, hl) {
    hl = /^h[1-6]$/.test(hl) ? hl : 'h3'; /* Array.map passes the index here, so only accept a real heading tag */
    var id = sid(x.id);
    return '<li class="card" data-level="' + x.level + '">' +
      '<div class="card-media"><img src="' + safeImg(x.img, 'assets/img/course-foundation.svg') + '" alt="" width="960" height="600" loading="lazy" decoding="async"></div>' +
      '<div class="card-body">' +
      '<p class="card-kicker"><span>' + T(x.classes) + '</span><span>' + T(x.duration) + '</span></p>' +
      '<' + hl + ' class="card-title">' + T(x.title) + '</' + hl + '>' +
      '<p class="card-text">' + T(x.short) + '</p>' +
      '<p class="card-tags">' + (x.subjects || []).slice(0, 4).map(function (s) { return esc(s); }).join(' · ') + '</p>' +
      '<button class="card-btn" type="button" data-dialog="course-' + id + '" aria-haspopup="dialog">View details<span class="sr-only"> of ' + esc(x.title) + '</span>' + icon('arrow') + '</button>' +
      '</div></li>';
  }

  function courseDialog(c, x) {
    var id = sid(x.id), t = 'course-' + id + '-title';
    var msg = 'Hello Epsilon Academy, I would like to know about the “' + x.title + '” course (' + x.classes + ').';
    return '<dialog class="dlg" id="course-' + id + '" aria-labelledby="' + t + '"><div class="dlg-inner">' +
      '<button class="dlg-close icon-btn" type="button" data-close aria-label="Close">' + icon('close') + '</button>' +
      '<div class="dlg-media"><img src="' + safeImg(x.img, 'assets/img/course-foundation.svg') + '" alt="" width="960" height="600" loading="lazy" decoding="async"></div>' +
      '<div class="dlg-body"><p class="eyebrow">' + T(x.tag) + '</p><h2 id="' + t + '">' + T(x.title) + '</h2>' +
      '<p class="dlg-desc">' + T(x.description) + '</p>' +
      '<dl class="facts-grid">' +
      [['Classes', x.classes], ['Duration', x.duration], ['Boards', x.boards], ['Batches', x.batch], ['Mode', x.mode]].filter(function (r) { return r[1]; }).map(function (r) {
        return '<div><dt>' + r[0] + '</dt><dd>' + T(r[1]) + '</dd></div>';
      }).join('') + '</dl>' +
      '<div class="grid gap-6 sm:grid-cols-2"><section><h3>What you get</h3><ul class="ticks">' + (x.highlights || []).map(function (h) { return '<li>' + T(h) + '</li>'; }).join('') + '</ul></section>' +
      '<section><h3>Subjects</h3><ul class="chips">' + (x.subjects || []).map(function (s) { return '<li>' + T(s) + '</li>'; }).join('') + '</ul></section></div>' +
      '<div class="dlg-foot"><p>Ask us for batch timings and fee details.</p>' +
      '<a class="btn btn-primary" href="' + esc(c.waUrl(msg)) + '" target="_blank" rel="noopener noreferrer">' + icon('wa') + 'Enquire on WhatsApp<span class="sr-only"> (opens in a new tab)</span></a></div>' +
      '</div></div></dialog>\n';
  }

  function teamCard(x, hl) {
    hl = /^h[1-6]$/.test(hl) ? hl : 'h3';
    var id = sid(x.id);
    return '<li class="card card-person">' +
      '<div class="card-media square"><img src="' + safeImg(x.img, 'assets/img/team-1.svg') + '" alt="Portrait of ' + esc(x.name) + '" width="600" height="600" loading="lazy" decoding="async"></div>' +
      '<div class="card-body"><' + hl + ' class="card-title">' + T(x.name) + '</' + hl + '>' +
      '<p class="card-role">' + T(x.role) + (x.subject ? ' · ' + T(x.subject) : '') + '</p>' +
      (x.qual ? '<p class="card-text">' + T(x.qual) + '</p>' : '') +
      '<button class="card-btn" type="button" data-dialog="team-' + id + '" aria-haspopup="dialog">View profile<span class="sr-only"> of ' + esc(x.name) + '</span>' + icon('arrow') + '</button>' +
      '</div></li>';
  }

  function teamDialog(x) {
    var id = sid(x.id), t = 'team-' + id + '-title';
    return '<dialog class="dlg dlg-person" id="team-' + id + '" aria-labelledby="' + t + '"><div class="dlg-inner">' +
      '<button class="dlg-close icon-btn" type="button" data-close aria-label="Close">' + icon('close') + '</button>' +
      '<div class="dlg-photo"><img src="' + safeImg(x.img, 'assets/img/team-1.svg') + '" alt="Portrait of ' + esc(x.name) + '" width="600" height="600" loading="lazy" decoding="async"></div>' +
      '<div class="dlg-body"><p class="eyebrow">' + T(x.role) + '</p><h2 id="' + t + '">' + T(x.name) + '</h2>' +
      '<p class="dlg-desc">' + T(x.bio) + '</p>' +
      '<dl class="facts-grid">' + [['Subject', x.subject], ['Qualification', x.qual], ['Experience', x.exp]].filter(function (r) { return r[1]; }).map(function (r) {
        return '<div><dt>' + r[0] + '</dt><dd>' + T(r[1]) + '</dd></div>';
      }).join('') + '</dl>' +
      ((x.skills || []).length ? '<h3>Focus areas</h3><ul class="chips">' + x.skills.map(function (s) { return '<li>' + T(s) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="dlg-foot"><p>Meet the faculty at the centre.</p><a class="btn btn-primary" href="contact.html#enquiry">Plan a visit</a></div>' +
      '</div></div></dialog>\n';
  }

  /* ---------- HOME ---------- */
  function gallery(c) {
    var s = c.d.hero.filter(function (x) { return x && x.img; });
    if (!s.length) return '';
    return '<section class="section gallery" aria-labelledby="life-title"><div class="wrap grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">' +
      '<div class="lg:col-span-4">' + secHead('', 'Around the centre', 'A day at Epsilon', 'Concept classes, weekly tests and doubt sessions. This is what a day with us looks like.', 'life-title') + '</div>' +
      '<ul class="polaroids lg:col-span-8">' + s.map(function (x) {
        return '<li class="polaroid"><figure><span class="tape" aria-hidden="true"></span><div class="pol-img"><img src="' + safeImg(x.img, 'assets/img/hero-1.svg') + '" alt="' + esc(x.alt || '') + '" width="1200" height="900" loading="lazy" decoding="async"></div>' +
          '<figcaption><span class="pol-title">' + T(x.title) + '</span><span class="pol-sub">' + T(x.text) + '</span></figcaption></figure></li>';
      }).join('') + '</ul></div></section>';
  }

  /* "Every solution under one roof." -> plain part, italic part, with the last word set apart for the hand-drawn underline */
  function taglineParts(t) {
    var w = String(t).trim().split(/\s+/);
    if (w.length < 4) return [esc(t), '', '', ''];
    var em = w.slice(w.length - 3), last = em.pop();
    return [esc(w.slice(0, w.length - 3).join(' ')), '', esc(em.join(' ')), esc(last)];
  }

  /* promotional notice board (hidden when there are no notices) */
  function safeLink(u) { return /^(https:\/\/[^\s"'<>]+|[\w-]+\.html(#[\w-]+)?|\.\/)$/i.test(u || '') ? u : ''; }
  function promos(c) {
    var list = c.d.promos.filter(function (p) { return p && p.title; });
    if (!list.length) return '';
    return '<section class="section notices" aria-labelledby="news-title"><div class="wrap">' +
      '<div class="sec-row mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-12">' + secHead('', 'Notice board', 'What’s new at Epsilon', '', 'news-title') + '</div>' +
      '<ul class="notice-grid">' + list.map(function (p) {
        var link = safeLink(p.link), ext = /^https:/i.test(link);
        var href = link || c.waUrl('Hello Epsilon Academy, I would like to know more about: ' + p.title);
        var out = ext || !link;
        return '<li class="notice"><span class="pin" aria-hidden="true"></span>' +
          (p.badge ? '<p class="notice-badge">' + T(p.badge) + '</p>' : '') +
          '<h3>' + T(p.title) + '</h3><p class="notice-text">' + T(p.text) + '</p>' +
          '<div class="notice-foot">' + (p.when ? '<span class="hand notice-when">' + T(p.when) + '</span>' : '<span></span>') +
          '<a class="link-arrow" href="' + esc(href) + '"' + (out ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + T(p.cta || 'Learn more') + icon('arrow') + (out ? '<span class="sr-only"> (opens in a new tab)</span>' : '') + '</a></div></li>';
      }).join('') + '</ul></div></section>';
  }

  /* poster / notice carousel: every poster sits in a 16:9 frame (whole picture shown, blurred copy fills the sides) */
  function posters(c) {
    var list = (c.d.posters || []).filter(function (p) { return p && (p.img || p.title); });
    if (!list.length) return '';
    var n = list.length;
    var slides = list.map(function (p, i) {
      var link = safeLink(p.link), ext = /^https:/i.test(link);
      var cta = p.cta || (link ? 'Learn more' : '');
      var href = link || (cta ? c.waUrl('Hello Epsilon Academy, I would like to know more about: ' + (p.title || 'your notice')) : '');
      var out = ext || (!link && !!cta);
      var btn = href && cta ? '<a class="btn btn-primary slide-btn" href="' + esc(href) + '"' + (out ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + T(cta) + icon('arrow') + (out ? '<span class="sr-only"> (opens in a new tab)</span>' : '') + '</a>' : '';
      var badge = p.badge ? '<p class="slide-badge">' + T(p.badge) + '</p>' : '';
      var inner;
      if (p.img) {
        var src = safeImg(p.img, 'assets/img/hero-1.svg'), fill = p.fit === 'fill';
        var w = Math.max(1, parseInt(p.w, 10) || 1600), h = Math.max(1, parseInt(p.h, 10) || 900);
        var cap = (p.title || p.text || btn) ? '<figcaption class="slide-cap"><div class="cap-text">' + badge + (p.title ? '<h3>' + T(p.title) + '</h3>' : '') + (p.text ? '<p>' + T(p.text) + '</p>' : '') + '</div>' + btn + '</figcaption>' : '';
        inner = '<figure><div class="frame' + (fill ? ' is-fill' : '') + '">' + (fill ? '' : '<img class="bg" src="' + src + '" alt="" width="16" height="9" loading="lazy" decoding="async">') +
          '<img class="pic" src="' + src + '" alt="' + esc(p.alt || p.title || 'Poster') + '" width="' + w + '" height="' + h + '" loading="lazy" decoding="async"></div>' + cap + '</figure>';
      } else {
        inner = '<div class="frame slide-text"><div class="st-in">' + badge + '<h3 class="st-title">' + T(p.title) + '</h3>' + (p.text ? '<p>' + T(p.text) + '</p>' : '') + btn + '</div></div>';
      }
      return '<li class="slide" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' of ' + n + '">' + inner + '</li>';
    }).join('');
    var ui = n < 2 ? '' : '<div class="car-ui">' +
      '<button class="car-arrow car-prev" type="button" aria-label="Previous slide">' + icon('prev') + '</button>' +
      '<button class="car-arrow car-next" type="button" aria-label="Next slide">' + icon('next') + '</button>' +
      '<button class="car-arrow car-pause" type="button" data-car-toggle aria-pressed="false" aria-label="Pause slideshow">' + icon('pause', 'i-pause') + icon('play', 'i-play') + '</button></div>';
    return '<section class="carousel-sec" aria-labelledby="posters-title"><h2 class="sr-only" id="posters-title">Latest from Epsilon</h2>' +
      '<div class="carousel" role="region" aria-roledescription="carousel" aria-labelledby="posters-title" data-carousel>' +
      '<ul class="car-track">' + slides + '</ul>' + ui + '</div></section>';
  }

  function home(c) {
    var d = c.d, tl = taglineParts(d.tagline);
    var feat = d.courses.slice(0, 6), team = d.team.slice(0, 3);
    var why = [
      ['Experienced faculty', 'Subject specialists who explain the “why”, not just the “how”.'],
      ['Focused batches', 'Class-wise and board-wise batches, so every student gets attention.'],
      ['Regular tests', 'Weekly and monthly tests with honest feedback and progress tracking.'],
      ['Doubt clearing', 'Dedicated doubt sessions. No question is left unanswered.'],
      ['Quality notes', 'Well-organised notes and practice sheets for every chapter.'],
      ['Parent updates', 'Regular communication, so parents always know how their child is doing.']
    ];
    var boards = [
      ['SEBA', 'HSLC preparation for Class 9 & 10 with complete syllabus coverage and mock boards.', 'Class 9 – 10 · HSLC'],
      ['CBSE', 'NCERT-based concept teaching with board-pattern practice.', 'Class 6 – 12'],
      ['AHSEC', 'Higher secondary coaching in Science, Commerce and Arts streams.', 'Class 11 – 12']
    ];
    var body =
      '<section class="vhero on-dark" aria-labelledby="hero-title" data-hero>' +
      '<div class="vhero-media" aria-hidden="true"><video class="vhero-video" autoplay muted loop playsinline preload="metadata" poster="assets/img/hero-poster.jpg" width="1280" height="720"><source src="assets/video/success-loop.mp4" type="video/mp4"></video><div class="vhero-shade"></div></div>' +
      '<div class="wrap vhero-in"><p class="eyebrow">Coaching and Tuition Centre · Amolapatty, Dibrugarh</p>' +
      '<h1 id="hero-title" class="vdisplay">' + tl[0] + ' <em>' + tl[2] + ' <span class="scribble-wrap">' + tl[3] + '<svg class="scribble" viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M3 10C45 3 85 14 135 7S235 4 297 9" pathLength="1"/></svg></span></em></h1>' +
      '<p class="lead">The best coaching and tuition centre in ' + esc(d.locality) + ' for SEBA, CBSE and AHSEC students from Class' + NB + '6 to 12, with concepts, practice and doubt clearing in one place.</p>' +
      '<div class="vhero-cta"><a class="btn btn-primary btn-lg" href="courses.html">Explore courses' + icon('arrow') + '</a><a class="btn btn-ghost btn-lg" href="contact.html#enquiry">Enquire now</a>' +
      '</div>' +
      '<ul class="board-tags" aria-label="Boards we teach"><li>SEBA</li><li>CBSE</li><li>AHSEC</li></ul></div>' +
      '<img class="seal" src="assets/img/logo-256.webp" alt="" width="144" height="144">' +
      '<button class="icon-btn vhero-pause" type="button" data-video-toggle aria-pressed="false" aria-label="Pause background video">' + icon('pause', 'i-pause') + icon('play', 'i-play') + '</button></section>' +

      posters(c) +

      '<section class="facts-strip" aria-label="At a glance"><div class="wrap"><dl class="facts">' +
      '<div><dt>Boards covered</dt><dd>3</dd></div><div><dt>Classes</dt><dd>6' + NB + '–' + NB + '12</dd></div>' +
      '<div><dt>Programmes</dt><dd>' + d.courses.length + '</dd></div><div><dt>Faculty</dt><dd>' + d.team.length + '</dd></div></dl></div></section>' +

      promos(c) +

      gallery(c) +

      '<section class="section" aria-labelledby="boards-title"><div class="wrap grid gap-10 lg:grid-cols-12 lg:gap-16">' +
      '<div class="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">' + secHead('01', 'What we teach', 'One centre. Three boards.', 'Whichever board your child follows, Epsilon Academy has a dedicated batch and the right study material.', 'boards-title') + '</div>' +
      '<ul class="rows lg:col-span-7">' + boards.map(function (b) {
        return '<li><h3>' + b[0] + '</h3><p>' + T(b[1]) + '</p><p class="row-meta">' + T(b[2]) + '</p></li>';
      }).join('') + '</ul></div></section>' +

      '<section class="section section-tint" aria-labelledby="courses-title"><div class="wrap">' +
      '<div class="sec-row mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-12">' + secHead('02', 'Our courses', 'Programmes built for results', '', 'courses-title') +
      '<a class="link-arrow" href="courses.html">View all courses' + icon('arrow') + '</a></div>' +
      '<ul class="grid-cards">' + feat.map(function (x) { return courseCard(x); }).join('') + '</ul></div></section>' +

      '<section class="section" aria-labelledby="why-title"><div class="wrap grid gap-10 lg:grid-cols-12 lg:gap-16">' +
      '<div class="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">' + secHead('03', 'Why Epsilon', 'Marks follow when [[concepts are clear.]]', 'Learning that goes beyond the classroom: understand first, practise next, then test.', 'why-title') + '</div>' +
      '<ol class="numlist lg:col-span-7">' + why.map(function (w) { return '<li><h3>' + T(w[0]) + '</h3><p>' + T(w[1]) + '</p></li>'; }).join('') + '</ol></div></section>' +

      (team.length ? '<section class="section section-tint" aria-labelledby="team-title"><div class="wrap">' +
        '<div class="sec-row mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-12">' + secHead('04', 'Our team', 'Meet the people behind the results', '', 'team-title') +
        '<a class="link-arrow" href="team.html">Full faculty' + icon('arrow') + '</a></div>' +
        '<ul class="grid-cards">' + team.map(function (x) { return teamCard(x); }).join('') + '</ul></div></section>' : '') +

      (d.testimonials.length ? '<section class="section band-dark on-dark" aria-labelledby="voices-title"><div class="wrap">' +
        secHead('05', 'Voices', 'What students & parents say', '', 'voices-title') +
        '<ul class="quotes">' + d.testimonials.map(function (t) {
          return '<li><figure><blockquote><p>“' + T(t.text) + '”</p></blockquote><figcaption><strong>' + T(t.name) + '</strong><span>' + T(t.info) + '</span></figcaption></figure></li>';
        }).join('') + '</ul></div></section>' : '') +

      ctaBand(c, 'Ready to raise your game?', 'Visit our centre or message us on WhatsApp to know about batches, timings and admissions.');

    var dialogs = feat.map(function (x) { return courseDialog(c, x); }).join('') + team.map(teamDialog).join('');
    return shell(c, {
      key: 'home', file: 'index.html',
      title: d.name + ' – Best Coaching Institute in ' + d.locality,
      description: d.name + ': coaching and tuition centre in Amolapatty, ' + d.locality + ' for SEBA, CBSE, AHSEC, JEE and NEET foundation, Class 6–12.'
    }, body, dialogs);
  }

  /* ---------- ABOUT ---------- */
  function about(c) {
    var d = c.d;
    var values = [['Clarity', 'Simple explanations that make difficult topics easy.'], ['Consistency', 'Regular practice and revision build lasting results.'],
      ['Care', 'Every student is known by name and guided personally.'], ['Integrity', 'Honest feedback and transparent communication with parents.']];
    var steps = [['Counselling & batch selection', 'We understand the student’s class, board and goals, then place them in the right batch.'],
      ['Concept classes', 'Chapter-wise teaching with examples, diagrams and in-class practice.'],
      ['Practice & tests', 'Worksheets, weekly tests and board-pattern papers to build speed and accuracy.'],
      ['Feedback & doubt clearing', 'Paper analysis and doubt sessions, so the same mistake is never repeated.']];
    var faqs = [
      ['Which classes and boards do you teach?', 'We teach Class 6 to 12 for SEBA, CBSE and AHSEC in Science, Commerce and Arts streams.'],
      ['How can I find out about fees and batch timings?', 'Call us on ' + d.phone + ', message us on WhatsApp at ' + d.whatsapp + ' or visit the centre at Amolapatty.'],
      ['Do you conduct tests?', 'Yes. Regular chapter tests, monthly tests and mock board exams are part of every batch.'],
      ['Is there doubt-clearing support?', 'Yes. Students can ask questions in class and in dedicated doubt-clearing sessions.']
    ];
    var body = pageHead(c, 'About us', 'About ' + d.name, 'A coaching and tuition centre in ' + d.locality + ' where concepts come first.', 'the story so far') +
      '<section class="section"><div class="wrap grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">' +
      '<div class="about-fig polaroid"><figure><span class="tape" aria-hidden="true"></span><div class="pol-img"><img src="assets/img/about.svg" alt="A lesson board at ' + esc(d.name) + ' with an epsilon on it" width="1200" height="900" decoding="async"></div><figcaption><span class="pol-title">where concepts come first</span></figcaption></figure></div>' +
      '<div class="prose"><p class="eyebrow"><span class="num">01</span>Our story</p><h2>' + mk('A coaching and tuition centre where [[concepts come first]]') + '</h2>' +
      '<p>' + T(d.name + ' is a coaching and tuition centre in ' + d.locality + ', ' + d.region + ', helping students of the SEBA, CBSE and AHSEC boards build strong foundations and score with confidence.') + '</p>' +
      '<p>We believe that marks are a by-product of clear concepts. Our classes focus on understanding first, followed by regular practice, tests and personal doubt clearing, so every student has a complete solution under one roof.</p>' +
      '<ul class="ticks"><li>Concept-focused teaching for Class' + NB + '6 to 12</li><li>Board-wise and class-wise batches</li><li>Weekly tests, feedback and progress tracking</li><li>A friendly, supportive learning environment</li></ul>' +
      '<p><a class="btn btn-primary" href="courses.html">Explore our courses' + icon('arrow') + '</a></p></div></div></section>' +

      '<section class="section section-tint" aria-label="Mission and vision"><div class="wrap grid gap-12 lg:grid-cols-2 lg:gap-16">' +
      '<div class="prose note-card"><span class="tape" aria-hidden="true"></span><p class="eyebrow"><span class="num">02</span>Mission</p><h2>Quality coaching for every student</h2><p>To make quality coaching accessible to every student in the region by teaching with clarity, patience and consistent practice, so they can raise their game in academics and beyond.</p></div>' +
      '<div class="prose note-card"><span class="tape" aria-hidden="true"></span><p class="eyebrow"><span class="num">03</span>Vision</p><h2>A trusted learning home</h2><p>To be a trusted learning home where every student discovers their potential, builds lasting confidence and is ready for the next step in their education.</p></div></div></section>' +

      '<section class="section" aria-labelledby="values-title"><div class="wrap">' + secHead('04', 'Our values', 'What we stand for', '', 'values-title') +
      '<ul class="values">' + values.map(function (v) { return '<li><h3>' + v[0] + '</h3><p>' + T(v[1]) + '</p></li>'; }).join('') + '</ul></div></section>' +

      '<section class="section section-tint"><div class="wrap grid gap-12 lg:grid-cols-2 lg:gap-16">' +
      '<div><header class="sec-head"><p class="eyebrow"><span class="num">05</span>Your journey</p><h2>How learning works here</h2></header>' +
      '<ol class="steps">' + steps.map(function (s) { return '<li><h3>' + T(s[0]) + '</h3><p>' + T(s[1]) + '</p></li>'; }).join('') + '</ol></div>' +
      '<div><header class="sec-head"><p class="eyebrow"><span class="num">06</span>FAQs</p><h2>Common questions</h2></header>' +
      '<div class="faq">' + faqs.map(function (f, i) {
        return '<details' + (i === 0 ? ' open' : '') + '><summary>' + T(f[0]) + '</summary><p>' + T(f[1]) + '</p></details>';
      }).join('') + '</div></div></div></section>' +

      ctaBand(c, 'Come and see ' + d.name, 'Meet our faculty, see the classrooms and find the right batch for your child.', '<a class="btn btn-primary" href="contact.html">Contact us</a>');

    return shell(c, {
      key: 'about', file: 'about.html',
      title: 'About ' + d.name + ' – Coaching & Tuition in ' + d.locality,
      description: 'About ' + d.name + ', a coaching and tuition centre in Amolapatty, ' + d.locality + ' for SEBA, CBSE and AHSEC students. Our story, values and how our classes work.',
      ld: [crumbLd(c, 'About us', 'about.html')]
    }, body);
  }

  /* ---------- COURSES ---------- */
  function courses(c) {
    var d = c.d;
    var counts = { all: d.courses.length };
    LEVELS.forEach(function (l) { counts[l[0]] = d.courses.filter(function (x) { return x.level === l[0]; }).length; });
    var incl = [['Study notes', 'Chapter-wise notes and practice sheets.'], ['Regular tests', 'Weekly and monthly assessments.'],
      ['Doubt sessions', 'Personal attention for every query.'], ['Progress reports', 'Regular updates for parents.']];
    var body = pageHead(c, 'Courses', 'Our courses', 'Programmes for SEBA, CBSE and AHSEC, Class 6 to 12.', 'find your batch') +
      '<section class="section"><div class="wrap">' +
      '<p class="hand filter-note" aria-hidden="true">tap any card for the full details</p>' +
      '<nav class="filters" aria-label="Filter courses by class"><ul>' +
      '<li><a href="courses.html" data-level="all" aria-current="true">All<span>' + counts.all + '</span></a></li>' +
      LEVELS.filter(function (l) { return counts[l[0]] > 0; }).map(function (l) {
        return '<li><a href="courses.html?level=' + l[0] + '" data-level="' + l[0] + '">' + T(l[1]) + '<span>' + counts[l[0]] + '</span></a></li>';
      }).join('') + '</ul></nav>' +
      '<p class="sr-only" role="status" aria-live="polite" data-status></p>' +
      '<ul class="grid-cards" data-courses>' + d.courses.map(function (x) { return courseCard(x, 'h2'); }).join('') + '</ul>' +
      '<p class="empty" data-empty hidden>No programmes in this group yet. <a href="courses.html">See all courses</a> or <a href="' + c.tel + '">call us</a>.</p>' +
      '</div></section>' +
      '<section class="section section-tint" aria-labelledby="incl-title"><div class="wrap">' + secHead('', 'Included in every batch', 'More than just [[classes]]', '', 'incl-title') +
      '<ul class="values">' + incl.map(function (v) { return '<li><h3>' + v[0] + '</h3><p>' + T(v[1]) + '</p></li>'; }).join('') + '</ul></div></section>' +
      ctaBand(c, 'Not sure which batch is right?', 'Tell us the class and board. We will suggest the best programme and share timings and fee details.');

    var ld = [crumbLd(c, 'Courses', 'courses.html')];
    if (c.base) {
      ld.push({
        '@type': 'ItemList', name: d.name + ' courses',
        itemListElement: d.courses.map(function (x, i) {
          return {
            '@type': 'ListItem', position: i + 1,
            item: {
              '@type': 'Course', name: x.title, description: x.description || x.short, url: c.abs('courses.html#course-' + sid(x.id)),
              educationalLevel: x.classes,
              provider: { '@type': 'EducationalOrganization', name: d.name, url: c.base }
            }
          };
        })
      });
    }
    return shell(c, {
      key: 'courses', file: 'courses.html',
      title: 'Coaching Courses, Class 6–12 | ' + d.name + ', ' + d.locality,
      description: 'Courses at ' + d.name + ', ' + d.locality + ': Foundation, Secondary, Higher Secondary (Science, Commerce, Arts), entrance prep, spoken English and test series.',
      ld: ld
    }, body, d.courses.map(function (x) { return courseDialog(c, x); }).join(''));
  }

  /* ---------- TEAM ---------- */
  function team(c) {
    var d = c.d;
    var body = pageHead(c, 'Our team', 'Meet our faculty', 'Dedicated teachers who make learning clear, simple and enjoyable.', 'the people behind the results') +
      '<section class="section"><div class="wrap">' +
      (d.team.length ? '<ul class="grid-cards">' + d.team.map(function (x) { return teamCard(x, 'h2'); }).join('') + '</ul>' : '<p class="empty">Faculty profiles are coming soon. <a href="contact.html">Contact the centre</a> to meet our teachers.</p>') +
      '</div></section>' +
      '<section class="section section-tint"><div class="wrap grid gap-12 lg:grid-cols-2 lg:gap-16">' +
      '<div class="prose"><p class="eyebrow">Our teaching approach</p><h2>' + mk('Understand first. Practise next. [[Excel always.]]') + '</h2>' +
      '<ul class="ticks"><li>Simple explanations with real-life examples</li><li>Regular practice with board-pattern questions</li><li>Honest feedback after every test</li><li>Personal attention for every student</li></ul></div>' +
      '<div class="prose aside"><h2 class="h3">Interested in teaching with us?</h2><p>We welcome passionate educators. Get in touch with the centre.</p><p><a class="btn btn-ghost" href="contact.html">Contact us</a></p></div>' +
      '</div></section>' +
      ctaBand(c, 'Meet the teachers in person', 'Visit the centre, sit in on a class and find the right batch for your child.');
    return shell(c, {
      key: 'team', file: 'team.html',
      title: 'Expert Faculty | ' + d.name + ' Coaching, ' + d.locality,
      description: 'Meet the faculty of ' + d.name + ' in ' + d.locality + ': experienced teachers for Mathematics, Science, Commerce, English and more.',
      ld: [crumbLd(c, 'Our team', 'team.html')]
    }, body, d.team.map(teamDialog).join(''));
  }

  /* ---------- CONTACT ---------- */
  function contact(c) {
    var d = c.d;
    var body = pageHead(c, 'Contact', 'Contact us', d.slogan, 'we would love to meet you') +
      '<section class="section"><div class="wrap grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-16">' +
      '<div class="enquiry" id="enquiry"><h2>Send an enquiry</h2><p class="sec-intro">Fill in the details and your enquiry opens in WhatsApp, ready to send.</p>' +
      '<form id="enquiryForm" class="form" novalidate data-wa="' + c.waRaw + '">' +
      field('fname', 'Student name', '<input id="fname" name="name" type="text" autocomplete="name" required aria-required="true" placeholder="Full name…" maxlength="80">', 'Enter the student’s name.') +
      field('fphone', 'Phone number', '<input id="fphone" name="phone" type="tel" inputmode="tel" autocomplete="tel" spellcheck="false" required aria-required="true" placeholder="+91 98765 43210" maxlength="20">', 'Enter a valid phone number with at least 10 digits.') +
      '<div class="grid gap-x-4 sm:grid-cols-2">' +
      field('fclass', 'Class', '<select id="fclass" name="class" required aria-required="true"><option value="">Select class…</option>' + [6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<option>Class ' + n + '</option>'; }).join('') + '</select>', 'Choose the class.') +
      field('fcourse', 'Interested in', '<select id="fcourse" name="course"><option value="">Not sure yet</option>' + d.courses.map(function (x) { return '<option>' + esc(x.title) + '</option>'; }).join('') + '</select>', '') +
      '</div>' +
      field('fmsg', 'Message (optional)', '<textarea id="fmsg" name="message" rows="4" placeholder="Board, subjects, preferred timing…" maxlength="500"></textarea>', '') +
      '<div class="form-foot"><button class="btn btn-primary btn-lg" type="submit" data-submit><span class="spin" aria-hidden="true"></span>' + icon('wa') + 'Send on WhatsApp</button>' +
      '<p class="hint">Prefer to talk? <a href="' + c.tel + '">Call ' + T(d.phone) + '</a>.</p></div>' +
      '<p class="form-note" role="status" aria-live="polite" data-note hidden>Your enquiry is ready in WhatsApp. Press send there to finish. <a href="#" data-wa-link target="_blank" rel="noopener noreferrer">Did it not open? Open WhatsApp</a></p>' +
      '</form></div>' +

      '<aside class="visit" aria-label="Contact details"><h2>Visit the centre</h2>' +
      '<address><dl class="contact-list">' +
      '<div><dt>Address</dt><dd>' + T(c.address) + '</dd></div>' +
      '<div><dt>Call</dt><dd><a href="' + c.tel + '">' + T(d.phone) + '</a></dd></div>' +
      '<div><dt>WhatsApp</dt><dd><a href="' + esc(c.waUrl()) + '" target="_blank" rel="noopener noreferrer">' + T(d.whatsapp) + '<span class="sr-only"> (opens in a new tab)</span></a></dd></div>' +
      (c.insta ? '<div><dt>Instagram</dt><dd><a href="' + esc(c.insta) + '" target="_blank" rel="noopener noreferrer">' + esc(c.handle) + '<span class="sr-only"> (opens in a new tab)</span></a></dd></div>' : '') +
      (d.email ? '<div><dt>Email</dt><dd><a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a></dd></div>' : '') +
      (d.timings ? '<div><dt>Timings</dt><dd>' + T(d.timings) + '</dd></div>' : '') +
      '</dl></address>' +
      '<div class="map"><iframe title="Map showing ' + esc(d.name) + ' in ' + esc(d.locality) + '" src="' + esc(c.mapEmbed) + '" width="600" height="380" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>' +
      '<p><a class="link-arrow" href="' + esc(c.mapSearch) + '" target="_blank" rel="noopener noreferrer">Get directions' + icon('arrow') + '<span class="sr-only"> (opens in a new tab)</span></a></p>' +
      '</aside></div></section>';
    return shell(c, {
      key: 'contact', file: 'contact.html',
      title: 'Contact ' + d.name + ' – Coaching in ' + d.locality,
      description: 'Contact ' + d.name + ' in Amolapatty, ' + d.locality + '. Call ' + d.phone + ' or message us on WhatsApp for batches, timings and admissions.',
      ld: [crumbLd(c, 'Contact', 'contact.html')]
    }, body);
  }
  function field(id, label, control, err) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' + control +
      (err ? '<p class="field-error" id="' + id + '-err" hidden>' + err + '</p>' : '') + '</div>';
  }

  /* ---------- 404 ---------- */
  function notFound(c) {
    var d = c.d;
    var body = '<section class="vhero sub on-dark" data-hero><div class="vhero-media-wrap">' + VIDEO + '</div><div class="wrap vhero-in"><p class="eyebrow">Error 404</p>' +
      '<h1 class="vdisplay sub-title">' + scribbleLast('This page has moved.') + '</h1><p class="lead">Try one of the links below, or call us on <a class="plain" href="' + c.tel + '">' + T(d.phone) + '</a>.</p>' +
      '<p class="hand vhero-note sub-note" aria-hidden="true">lost? it happens to the best of us<svg viewBox="0 0 60 40" class="note-arrow" focusable="false"><path d="M4 6C22 2 44 8 52 30M52 30l-9-4M52 30l2-10"/></svg></p></div>' + PAUSE + '</section>' +
      '<section class="section"><div class="wrap prose nf"><ul class="nf-links">' + NAV.map(function (n) { return '<li><a class="link-arrow" href="' + n[1] + '">' + n[2] + icon('arrow') + '</a></li>'; }).join('') + '</ul></div></section>';
    var html = shell(c, { key: 'nf', file: '404.html', title: 'Page not found | ' + d.name, description: 'The page you are looking for could not be found. Go back to the ' + d.name + ' home page.', noindex: true }, body);
    return c.base ? html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="' + esc(c.base) + '">') : html;
  }

  /* ---------- robots, sitemap, manifest ---------- */
  function robots(c) {
    return 'User-agent: *\nAllow: /\nDisallow: /admin.html\n' + (c.base ? '\nSitemap: ' + c.base + 'sitemap.xml\n' : '');
  }
  function sitemap(c) {
    if (!c.base) return null;
    var pages = [['./', '1.0'], ['about.html', '0.7'], ['courses.html', '0.9'], ['team.html', '0.6'], ['contact.html', '0.8']];
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      pages.map(function (p) { return '  <url><loc>' + esc(c.abs(p[0])) + '</loc><lastmod>' + c.date + '</lastmod><priority>' + p[1] + '</priority></url>'; }).join('\n') + '\n</urlset>\n';
  }
  function manifest(c) {
    return JSON.stringify({
      name: c.d.name, short_name: 'Epsilon', description: c.d.tagline, lang: 'en-IN', start_url: './', display: 'browser',
      background_color: '#FAF7F0', theme_color: '#FAF7F0',
      icons: [{ src: 'assets/img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'assets/img/icon-512.png', sizes: '512x512', type: 'image/png' }]
    }, null, 2) + '\n';
  }

  /* ---------- public API ---------- */
  function renderSite(data, opts) {
    var c = makeCtx(data, opts);
    var files = {
      'index.html': home(c), 'about.html': about(c), 'courses.html': courses(c), 'team.html': team(c),
      'contact.html': contact(c), '404.html': notFound(c), 'robots.txt': robots(c), 'site.webmanifest': manifest(c)
    };
    var sm = sitemap(c);
    if (sm) files['sitemap.xml'] = sm;
    return files;
  }

  return { renderSite: renderSite, BOOT: BOOT, LEVELS: LEVELS };
});
