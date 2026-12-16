/* Epsilon Academy – admin panel
   Security model: there is NO password in this file. Publishing works only when the person signs in
   with a GitHub fine-grained token that has write access to this one repository; GitHub enforces that.
   Publish = rebuild every page in the browser (js/render.js) and commit pages + data + photos in ONE commit. */
(function () {
  'use strict';

  var API = 'https://api.github.com';
  var DATA_PATH = 'data/site.json';
  var UPLOAD_DIR = 'assets/img/uploads/';
  var SESSION_KEY = 'epsilon_admin_session';
  var IDLE_MS = 30 * 60 * 1000;
  var MAX_FILE = 40 * 1024 * 1024; /* anything the browser can open is accepted and shrunk before upload */
  var DIMS = { hero: [1200, 900], courses: [960, 600], team: [600, 600] };

  var cfg = null, data = null, headSha = null, dirty = false, pending = {}, idleTimer = null;

  var FIELDS = {
    posters: [['title', 'Heading (shown under the poster)', 'text', 80], ['text', 'Details (optional)', 'textarea', 240], ['badge', 'Small label (e.g. Admissions)', 'text', 30], ['alt', 'Describe the poster (for Google & screen readers)', 'text', 140], ['cta', 'Button label (leave empty for no button)', 'text', 30], ['link', 'Button link (https://… or a page like courses.html; empty = WhatsApp)', 'text', 160], ['fit', 'How the poster sits in the 16:9 frame', 'select', 0, [['fit', 'Show the whole poster (recommended)'], ['fill', 'Fill the frame (edges may be cropped)']]]],
    promos: [['badge', 'Badge (e.g. Admissions)', 'text', 30], ['title', 'Title', 'text', 80], ['text', 'Details', 'textarea', 240], ['when', 'Handwritten note (date or deadline)', 'text', 40], ['cta', 'Button label', 'text', 30], ['link', 'Link (optional)', 'text', 160]],
    hero: [['title', 'Handwritten caption', 'text', 60], ['text', 'Caption text', 'textarea', 160], ['alt', 'Photo description (for Google & screen readers)', 'text', 140]],
    team: [
      ['name', 'Name', 'text', 80], ['role', 'Role / title', 'text', 80], ['subject', 'Subject', 'text', 80],
      ['qual', 'Qualification', 'text', 100], ['exp', 'Experience', 'text', 40],
      ['bio', 'Short bio', 'textarea', 500], ['skills', 'Focus areas (comma separated)', 'csv', 200]
    ],
    courses: [
      ['title', 'Course title', 'text', 80], ['tag', 'Tag (e.g. SEBA · CBSE)', 'text', 40], ['classes', 'Classes (e.g. Class 9 – 10)', 'text', 40],
      ['duration', 'Duration', 'text', 40], ['level', 'Filter group', 'select', 0], ['boards', 'Boards', 'text', 60],
      ['batch', 'Batch info', 'text', 80], ['mode', 'Mode', 'text', 40],
      ['short', 'Short description (card)', 'textarea', 220], ['description', 'Full description (pop-up)', 'textarea', 700],
      ['subjects', 'Subjects (comma separated)', 'csv', 250], ['highlights', 'Highlights (one per line)', 'lines', 800]
    ],
    testimonials: [['name', 'Name', 'text', 60], ['info', 'Class / relation', 'text', 80], ['text', 'Testimonial', 'textarea', 400]]
  };
  var SITE_FIELDS = [
    ['phone', 'Phone number', 'text', 20], ['whatsapp', 'WhatsApp number', 'text', 20],
    ['instagram', 'Instagram link (https://…)', 'text', 120], ['email', 'Email (optional)', 'text', 80],
    ['street', 'Address line (building, landmark, area)', 'text', 160], ['locality', 'Town / city', 'text', 60],
    ['region', 'State', 'text', 60], ['postalCode', 'PIN code', 'text', 10],
    ['timings', 'Timings shown on the site', 'text', 80], ['openingHours', 'Opening hours for Google (e.g. Mo-Sa 07:00-19:00)', 'text', 60],
    ['mapQuery', 'Map search text', 'text', 160], ['tagline', 'Tagline', 'text', 80], ['slogan', 'Slogan', 'text', 80],
    ['siteUrl', 'Website address (https://…/)', 'text', 120]
  ];
  var LEVELS = EpsilonRender.LEVELS;

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function slug(s) { return String(s || 'img').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'img'; }
  function b64ToText(b64) {
    var bin = atob(String(b64).replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function status(type, msg) {
    var box = $('#statusBox');
    box.className = 'alert ' + type; box.textContent = msg; box.hidden = false;
    if (type === 'success' || type === 'danger') window.scrollTo({ top: 0 });
  }
  function setDirty(v) { dirty = v; $('#dirtyFlag').hidden = !v; }

  /* ---------- GitHub API ---------- */
  function gh(path, opts) {
    opts = opts || {};
    return fetch(API + path, {
      method: opts.method || 'GET',
      headers: { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.message || r.statusText); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function explain(e) {
    if (e.status === 401) return 'The token is invalid or has expired. Create a new one and sign in again.';
    if (e.status === 403) return 'GitHub refused this (403). Check that the token has “Contents: Read and write” for this repository, or wait a minute if you hit a rate limit.';
    if (e.status === 404) return 'Not found. Check the repository name and branch, and that the token has access to this repository.';
    if (e.status === 409 || e.status === 422) return 'The website on GitHub changed after you signed in. Sign out, sign in again and re-apply your edit so nothing is overwritten.';
    return e.message || 'Something went wrong. Please try again.';
  }
  var repoPath = function () { return '/repos/' + cfg.repo; };

  function loadData() {
    return gh(repoPath() + '/git/ref/heads/' + cfg.branch.split('/').map(encodeURIComponent).join('/')).then(function (ref) {
      headSha = ref.object.sha;
      return gh(repoPath() + '/contents/' + DATA_PATH + '?ref=' + encodeURIComponent(headSha));
    }).then(function (j) {
      var obj = JSON.parse(b64ToText(j.content));
      ['team', 'courses', 'testimonials', 'hero', 'promos', 'posters'].forEach(function (k) { if (!Array.isArray(obj[k])) obj[k] = []; });
      if (!obj.siteUrl) {
        var p = cfg.repo.split('/'), host = location.hostname;
        if (/^https?:$/.test(location.protocol) && !/(^|\.)github\.io$/i.test(host) && host !== 'localhost' && host !== '127.0.0.1') {
          /* hosted somewhere else (Netlify, own domain): use the address the admin is open on */
          obj.siteUrl = location.origin + location.pathname.replace(/[^\/]*$/, '');
        } else {
          obj.siteUrl = p[1].toLowerCase() === (p[0] + '.github.io').toLowerCase() ? 'https://' + p[1] + '/' : 'https://' + p[0] + '.github.io/' + p[1] + '/';
        }
        data = obj; setDirty(true);
      } else { data = obj; }
    });
  }

  /* ---------- sign in / out ---------- */
  function showPanel() {
    $('#loginView').hidden = true; $('#panelView').hidden = false;
    $('#repoBadge').textContent = cfg.repo + ' · ' + cfg.branch;
    renderAll(); resetIdle();
  }
  function logout(msg) {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { }
    cfg = null; data = null; pending = {}; setDirty(false);
    $('#panelView').hidden = true; $('#loginView').hidden = false; $('#token').value = '';
    var err = $('#loginError'); if (msg) { err.textContent = msg; err.hidden = false; } else err.hidden = true;
    clearTimeout(idleTimer);
  }
  function login(repo, branch, token) {
    $('#loginError').hidden = true;
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return Promise.reject(new Error('Enter the repository as username/repository.'));
    if (!/^[\w./-]+$/.test(branch)) return Promise.reject(new Error('Enter a valid branch name, usually main.'));
    if (!/^[\w-]{20,}$/.test(token)) return Promise.reject(new Error('That does not look like a GitHub token. Copy the whole token, starting with github_pat_.'));
    cfg = { repo: repo, branch: branch, token: token };
    return gh(repoPath()).then(function (r) {
      if (!r.permissions || !r.permissions.push) throw new Error('This token can read the repository but cannot write to it. Give it “Contents: Read and write”.');
      return loadData();
    }).then(function () {
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(cfg)); } catch (e) { }
      showPanel();
    }).catch(function (e) { cfg = null; throw e.status ? new Error(explain(e)) : e; });
  }
  function resetIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (dirty) { status('warning', 'You have unsaved changes. Publish them soon; for safety you will be signed out after another period of inactivity.'); resetIdle(); }
      else logout('You were signed out after 30 minutes of inactivity.');
    }, IDLE_MS);
  }

  /* ---------- rendering the editor ---------- */
  function fieldHtml(list, i, def, value) {
    var f = def[0], type = def[2], max = def[3], id = 'f-' + list + '-' + i + '-' + f;
    var common = ' id="' + id + '" data-list="' + list + '" data-i="' + i + '" data-f="' + f + '"', control;
    if (type === 'select') {
      control = '<select' + common + '>' + (def[4] || LEVELS).map(function (l) { return '<option value="' + l[0] + '"' + (value === l[0] ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select>';
    } else if (type === 'textarea' || type === 'lines') {
      control = '<textarea rows="' + (type === 'lines' ? 4 : 3) + '" maxlength="' + max + '"' + common + (type === 'lines' ? ' data-type="lines"' : '') + '>' + esc(type === 'lines' ? (value || []).join('\n') : value) + '</textarea>';
    } else {
      control = '<input type="text" maxlength="' + max + '" value="' + esc(type === 'csv' ? (value || []).join(', ') : value) + '"' + common + (type === 'csv' ? ' data-type="csv"' : '') + ' autocomplete="off" spellcheck="false">';
    }
    return '<div class="' + ((type === 'textarea' || type === 'lines' || max > 100) ? 'full' : '') + '"><label for="' + id + '">' + esc(def[1]) + '</label>' + control + '</div>';
  }
  function toolbar(list, i, n) {
    return '<div class="tools">' +
      '<button type="button" class="tool" data-act="up" data-list="' + list + '" data-i="' + i + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button type="button" class="tool" data-act="down" data-list="' + list + '" data-i="' + i + '" aria-label="Move down"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button type="button" class="tool danger" data-act="del" data-list="' + list + '" data-i="' + i + '" aria-label="Delete">✕</button></div>';
  }
  function renderList(list) {
    var host = $('#list-' + list), items = data[list], defs = FIELDS[list];
    host.innerHTML = items.map(function (item, i) {
      var hasImg = list !== 'testimonials' && list !== 'promos', imgBlock = '';
      if (hasImg) {
        var p = pending[item.img], cls = list === 'courses' ? ' wide' : list === 'hero' ? ' hero' : list === 'posters' ? ' poster' : '';
        imgBlock = '<div>' + (item.img ? '<img class="thumb' + cls + '" src="' + (p ? p.preview : esc(item.img)) + '" alt="">' : '<div class="thumb poster empty">No picture yet. This slide shows only text.</div>') +
          '<label class="btn photo-btn" for="img-' + list + '-' + i + '">' + (item.img ? 'Change ' : 'Add ') + (list === 'posters' ? 'poster' : 'photo') + '</label>' +
          '<input class="visually-hidden" type="file" id="img-' + list + '-' + i + '" accept="image/*" data-img-list="' + list + '" data-img-i="' + i + '">' +
          (list === 'posters' && item.img ? '<button type="button" class="btn photo-btn" data-act="rmimg" data-list="posters" data-i="' + i + '">Remove picture</button>' : '') +
          (p ? '<div class="pending">New picture. Publish to upload it.</div>' : '') + '</div>';
      }
      return '<div class="card"><div class="item-head"><span>#' + (i + 1) + ' · ' + esc(item.name || item.title || 'Untitled') + '</span>' + toolbar(list, i, items.length) + '</div>' +
        '<div class="item-grid' + (hasImg ? ' has-img' : '') + '">' + imgBlock + '<div class="fields">' + defs.map(function (d) { return fieldHtml(list, i, d, item[d[0]]); }).join('') + '</div></div></div>';
    }).join('') || '<p class="muted">Nothing here yet. Use the Add button.</p>';
  }
  function renderSite() {
    $('#site-form').innerHTML = '<div class="fields">' + SITE_FIELDS.map(function (d) { return fieldHtml('site', 0, d, data[d[0]]); }).join('') + '</div>';
  }
  function renderAll() { ['posters', 'hero', 'promos', 'team', 'courses', 'testimonials'].forEach(renderList); renderSite(); }

  /* ---------- editing ---------- */
  function onInput(e) {
    var t = e.target;
    if (!t.dataset || !t.dataset.f) return;
    var v = t.value;
    if (t.dataset.type === 'csv') v = v.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    else if (t.dataset.type === 'lines') v = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    else v = v.trim() === v ? v : v; /* trimmed on publish so typing is never interrupted */
    if (t.dataset.list === 'site') data[t.dataset.f] = v; else data[t.dataset.list][parseInt(t.dataset.i, 10)][t.dataset.f] = v;
    setDirty(true); resetIdle();
  }
  function newItem(l) {
    if (l === 'team') return { id: uid('t'), name: 'New faculty', role: 'Faculty', subject: '', qual: '', exp: '', img: 'assets/img/team-1.svg', bio: '', skills: [] };
    if (l === 'courses') return { id: uid('c'), level: 'special', tag: '', classes: '', duration: '', title: 'New course', img: 'assets/img/course-foundation.svg', short: '', subjects: [], boards: '', batch: '', mode: 'Classroom', description: '', highlights: [] };
    if (l === 'posters') return { img: '', alt: '', badge: '', title: 'New poster', text: '', cta: '', link: '', fit: 'fit', w: 1600, h: 900 };
    if (l === 'hero') return { img: 'assets/img/hero-1.svg', alt: '', title: 'New slide', text: '' };
    if (l === 'promos') return { badge: '', title: 'New notice', text: '', when: '', cta: 'Learn more', link: '' };
    return { name: '', info: '', text: '' };
  }
  function onClick(e) {
    var tab = e.target.closest('[role=tab]');
    if (tab) { selectTab(tab); return; }
    var add = e.target.closest('[data-add]');
    if (add) {
      var l = add.getAttribute('data-add'); data[l].push(newItem(l)); setDirty(true); renderList(l);
      var cards = $$('#list-' + l + ' .card'); if (cards.length) cards[cards.length - 1].scrollIntoView({ block: 'center' });
      return;
    }
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var list = b.getAttribute('data-list'), i = parseInt(b.getAttribute('data-i'), 10), act = b.getAttribute('data-act'), arr = data[list];
    if (act === 'rmimg') { arr[i].img = ''; arr[i].alt = arr[i].alt || ''; }
    else if (act === 'del') {
      if (!window.confirm('Delete “' + (arr[i].name || arr[i].title || 'this item') + '”? This cannot be undone after you publish.')) return;
      arr.splice(i, 1);
    } else if (act === 'up' && i > 0) { var a = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = a; }
    else if (act === 'down' && i < arr.length - 1) { var c = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = c; }
    setDirty(true); renderList(list);
  }
  function selectTab(tab) {
    $$('[role=tab]').forEach(function (t) {
      var on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  function onTabKey(e) {
    var tabs = $$('[role=tab]'), i = tabs.indexOf(document.activeElement);
    if (i < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); selectTab(n); e.preventDefault();
  }

  /* ---------- photos ---------- */
  /* crop = exact size (faculty, courses, home photos). fit = keep the whole picture, only shrink it (posters). */
  function processImage(file, mode, w, h) {
    return new Promise(function (resolve, reject) {
      if (file.size > MAX_FILE) return reject(new Error('That file is larger than 40 MB. Choose a smaller one.'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        if (!iw || !ih) { URL.revokeObjectURL(url); return reject(new Error('That file could not be read as an image.')); }
        var cv = document.createElement('canvas'), ctx, q = 0.84;
        if (mode === 'fit') {
          var k = Math.min(1, 1920 / iw, 1200 / ih); w = Math.max(1, Math.round(iw * k)); h = Math.max(1, Math.round(ih * k)); q = 0.88;
          cv.width = w; cv.height = h; ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        } else {
          var s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
          cv.width = w; cv.height = h; ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
        }
        var u = cv.toDataURL('image/jpeg', q); URL.revokeObjectURL(url);
        resolve({ b64: u.split(',')[1], preview: u, w: w, h: h });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Your browser cannot open that file as a picture. JPG, PNG, WebP, GIF, AVIF and BMP work. For an iPhone HEIC photo, save or share it as JPG first.')); };
      img.src = url;
    });
  }
  function onFile(e) {
    var t = e.target;
    if (!t.dataset || !t.dataset.imgList || !t.files || !t.files[0]) return;
    var list = t.dataset.imgList, item = data[list][parseInt(t.dataset.imgI, 10)], d = DIMS[list];
    processImage(t.files[0], list === 'posters' ? 'fit' : 'crop', d ? d[0] : 0, d ? d[1] : 0).then(function (res) {
      var path = UPLOAD_DIR + list + '-' + slug(item.name || item.title) + '-' + Date.now().toString(36) + '.jpg';
      pending[path] = res; item.img = path;
      if (list === 'posters') { item.w = res.w; item.h = res.h; }
      setDirty(true); renderList(list);
    }).catch(function (err) { status('danger', err.message); });
  }

  /* ---------- publish: rebuild pages and commit everything at once ---------- */
  function trimAll(o) {
    if (typeof o === 'string') return o.trim();
    if (Array.isArray(o)) return o.map(trimAll);
    if (o && typeof o === 'object') { Object.keys(o).forEach(function (k) { o[k] = trimAll(o[k]); }); }
    return o;
  }
  function validate() {
    trimAll(data);
    var p = [];
    data.team.forEach(function (t, i) { if (!t.name) p.push('Faculty #' + (i + 1) + ' needs a name.'); if (!t.id) t.id = uid('t'); });
    data.courses.forEach(function (c, i) { if (!c.title) p.push('Course #' + (i + 1) + ' needs a title.'); if (!c.id) c.id = uid('c'); });
    data.testimonials.forEach(function (t, i) { if (!t.text) p.push('Testimonial #' + (i + 1) + ' needs text.'); });
    data.posters.forEach(function (x, i) {
      if (!x.title && !x.img) p.push('Poster #' + (i + 1) + ' needs a picture or a heading.');
      if (x.link && !/^(https:\/\/[^\s"'<>]+|[\w-]+\.html(#[\w-]+)?|\.\/)$/i.test(x.link)) p.push('Poster #' + (i + 1) + ': the link must start with https:// or be a page like courses.html.');
      x.w = parseInt(x.w, 10) || 1600; x.h = parseInt(x.h, 10) || 900; if (x.fit !== 'fill') x.fit = 'fit';
    });
    data.hero.forEach(function (h, i) { if (!h.title) p.push('Photo #' + (i + 1) + ' needs a caption title.'); });
    data.promos.forEach(function (x, i) { if (!x.title) p.push('Notice #' + (i + 1) + ' needs a title.'); if (x.link && !/^(https:\/\/[^\s"'<>]+|[\w-]+\.html(#[\w-]+)?|\.\/)$/i.test(x.link)) p.push('Notice #' + (i + 1) + ': link must start with https:// or be a page like courses.html.'); });
    if (data.instagram && !/^https:\/\/[^\s"'<>]+$/i.test(data.instagram)) p.push('Instagram link must start with https://');
    if (data.siteUrl && !/^https:\/\/[^\s"'<>]+$/i.test(data.siteUrl)) p.push('Website address must start with https://');
    if (data.email && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(data.email)) p.push('The email address looks invalid.');
    if (digits(data.phone).length < 10) p.push('Phone number needs at least 10 digits.');
    if (digits(data.whatsapp).length < 10) p.push('WhatsApp number needs at least 10 digits.');
    return p;
  }
  function blob(content, enc) { return gh(repoPath() + '/git/blobs', { method: 'POST', body: { content: content, encoding: enc } }).then(function (b) { return b.sha; }); }

  function save() {
    var problems = validate();
    if (problems.length) { status('danger', problems.join(' ')); return; }
    var btn = $('#saveBtn'); btn.disabled = true; btn.setAttribute('data-loading', '');
    var used = {};
    data.team.concat(data.courses, data.hero, data.posters).forEach(function (x) { used[x.img] = true; });
    var uploads = Object.keys(pending).filter(function (p) { return used[p]; });
    var pages = EpsilonRender.renderSite(data, { year: new Date().getFullYear(), date: new Date().toISOString().slice(0, 10) });
    var entries = [], parentCommit, baseTree;

    gh(repoPath() + '/git/ref/heads/' + cfg.branch.split('/').map(encodeURIComponent).join('/')).then(function (ref) {
      if (ref.object.sha !== headSha) { var e = new Error('changed'); e.status = 409; throw e; }
      parentCommit = ref.object.sha;
      return gh(repoPath() + '/git/commits/' + parentCommit);
    }).then(function (c) {
      baseTree = c.tree.sha;
      var files = {}; Object.keys(pages).forEach(function (k) { files[k] = pages[k]; });
      files[DATA_PATH] = JSON.stringify(data, null, 2) + '\n';
      var jobs = Object.keys(files).map(function (path) {
        return blob(files[path], 'utf-8').then(function (sha) { entries.push({ path: path, mode: '100644', type: 'blob', sha: sha }); });
      }).concat(uploads.map(function (path) {
        return blob(pending[path].b64, 'base64').then(function (sha) { entries.push({ path: path, mode: '100644', type: 'blob', sha: sha }); });
      }));
      if (!pages['sitemap.xml']) entries.push({ path: 'sitemap.xml', mode: '100644', type: 'blob', sha: null });
      return Promise.all(jobs);
    }).then(function () {
      return gh(repoPath() + '/git/trees', { method: 'POST', body: { base_tree: baseTree, tree: entries.filter(function (x) { return x.sha; }) } });
    }).then(function (tree) {
      return gh(repoPath() + '/git/commits', { method: 'POST', body: { message: 'Admin: update website content', tree: tree.sha, parents: [parentCommit] } });
    }).then(function (commit) {
      return gh(repoPath() + '/git/refs/heads/' + cfg.branch.split('/').map(encodeURIComponent).join('/'), { method: 'PATCH', body: { sha: commit.sha, force: false } }).then(function () { headSha = commit.sha; });
    }).then(function () {
      uploads.forEach(function (p) { delete pending[p]; });
      setDirty(false); renderAll();
      status('success', 'Published. Your changes will be live in about a minute.');
    }).catch(function (e) { status('danger', explain(e)); })
      .then(function () { btn.disabled = false; btn.removeAttribute('data-loading'); });
  }

  /* ---------- wire up ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    $('#loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = $('#loginBtn'); btn.disabled = true; btn.textContent = 'Checking…';
      login($('#repo').value.trim(), $('#branch').value.trim(), $('#token').value.trim()).catch(function (err) {
        var box = $('#loginError'); box.textContent = err.message; box.hidden = false;
      }).then(function () { btn.disabled = false; btn.textContent = 'Sign in'; $('#token').value = ''; });
    });
    $('#saveBtn').addEventListener('click', save);
    $('#logoutBtn').addEventListener('click', function () { if (dirty && !window.confirm('You have unsaved changes. Sign out anyway?')) return; logout(); });
    document.addEventListener('input', onInput);
    document.addEventListener('change', onFile);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onTabKey);
    ['keydown', 'click'].forEach(function (ev) { document.addEventListener(ev, function () { if (cfg) resetIdle(); }, { passive: true }); });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    try {
      var s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (s && s.repo && s.branch && s.token) login(s.repo, s.branch, s.token).catch(function () { logout(); });
    } catch (e) { }
  });
})();
