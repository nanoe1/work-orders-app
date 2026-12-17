/* Work Orders phone app. Talks to your own Work Orders Google Sheet through its
   web app link. Your jobs never pass through anyone else's server. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- helpers
  var $app = document.getElementById('app');
  var $over = document.getElementById('overlay');
  var $modal = document.getElementById('modal');
  var $toast = document.getElementById('toast');

  var ICONS = {
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    paid: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    note: '<path d="M4 4h12l4 4v12H4z"/><path d="M8 11h8M8 15h5"/>',
    unlink: '<path d="M18.8 13.4l1.4-1.4a5 5 0 0 0-7.1-7.1l-1.4 1.4"/><path d="M5.2 10.6L3.8 12a5 5 0 0 0 7.1 7.1l1.4-1.4"/><path d="M8 2v3M2 8h3M16 22v-3M22 16h-3"/>',
  };
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.innerHTML = ICONS[name];
    return s;
  }

  /** h('div', {class:'x', onclick: fn}, child, 'text', ...) */
  function h(tag, props) {
    var el = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) return kid.forEach(function (k) { add(el, k); });
    el.appendChild(typeof kid === 'string' || typeof kid === 'number' ? document.createTextNode(String(kid)) : kid);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  var toastTimer;
  function toast(msg, isErr, action) {
    clear($toast);
    add($toast, h('span', { text: msg }));
    if (action) add($toast, h('button', { class: 't-act', text: action.label, onclick: function () {
      $toast.className = ''; action.fn();
    } }));
    $toast.className = 'show' + (isErr ? ' err' : '') + (action ? ' act' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $toast.className = ''; }, action ? 5000 : isErr ? 4200 : 2400);
  }

  /** Big check mark + a short buzz, for good news like "Marked paid". */
  function celebrate(text) {
    try { if (navigator.vibrate) navigator.vibrate(35); } catch (e) {}
    var el = h('div', { class: 'done' }, h('div', { class: 'done-box' }));
    el.firstChild.innerHTML = '<svg viewBox="0 0 52 52"><circle class="dc" cx="26" cy="26" r="23"/><path class="dk" d="M15 27l7 7 15-16"/></svg>';
    el.firstChild.appendChild(h('div', { class: 'done-t', text: text }));
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 900);
    setTimeout(function () { el.remove(); }, 1250);
  }

  function confirmBox(title, text, okLabel, danger) {
    return new Promise(function (resolve) {
      clear($modal);
      var done = function (v) { $modal.className = ''; resolve(v); };
      $modal.appendChild(h('div', { class: 'dlg' },
        h('h3', { text: title }), h('p', { text: text }),
        h('div', { class: 'inner' },
          h('button', { class: 'btn ghost', text: 'Cancel', onclick: function () { done(false); } }),
          h('button', { class: 'btn' + (danger ? ' danger' : ''), text: okLabel, onclick: function () { done(true); } }))));
      $modal.onclick = function (e) { if (e.target === $modal) done(false); };
      $modal.className = 'open';
    });
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }
  function fmtShort(iso) {
    if (!iso) return '';
    var d = new Date(iso), now = new Date();
    return MONTHS[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : '');
  }
  function fmtTime(iso) {
    if (!iso) return '';
    var d = new Date(iso), hr = d.getHours(), m = d.getMinutes();
    return fmtDay(iso) + ' ' + ((hr + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (hr < 12 ? ' AM' : ' PM');
  }
  function ago(ms) {
    var s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' hr ago';
    return fmtDay(new Date(ms).toISOString());
  }
  function todayText() {
    var d = new Date();
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()] + ', ' +
      MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  function mb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

  // ------------------------------------------------------- saved settings
  function load(k, dflt) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var cfg = load('wo.cfg', null);          // { url, key, sheet, email }
  var data = load('wo.jobs', null);        // { unpaid, paid, at }
  var tab = 'dash';
  var query = '';
  var loading = false;
  var installEvt = null;

  // ------------------------------------------------------- appearance
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function theme() { return load('wo.theme', 'system'); }
  function accent() { return load('wo.accent', 'gold'); }
  function applyTheme() {
    document.documentElement.classList.toggle('gold', accent() === 'gold');
    var t = theme();
    var dark = t === 'dark' || (t === 'system' && darkQuery && darkQuery.matches);
    document.documentElement.classList.toggle('dark', !!dark);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', dark ? '#000000' : '#0F172A');
  }
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);
  applyTheme();

  // ------------------------------------------------------- talking to the sheet
  function api(action, params, conf) {
    var c = conf || cfg;
    var body = JSON.stringify(Object.assign({ key: c.key, action: action }, params || {}));
    return fetch(c.url, { method: 'POST', body: body, redirect: 'follow' })
      .catch(function () {
        throw new Error(navigator.onLine === false ? 'No signal. Try again when you\'re connected.'
          : 'Couldn\'t reach your sheet. Make sure its web app is deployed with access set to Anyone.');
      })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j;
        try { j = JSON.parse(t); } catch (e) { throw new Error('Your sheet sent back something unexpected. Check its web app deployment.'); }
        if (!j.ok) throw new Error(j.error || 'Something went wrong.');
        return j.data;
      });
  }

  // ------------------------------------------------------- connect
  var IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  }
  /** The same link the sheet's QR code holds, so it can be pasted into the installed app. */
  function connectLink() {
    var code = btoa(unescape(encodeURIComponent(JSON.stringify({ u: cfg.url, k: cfg.key }))))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.origin + location.pathname + '#connect=' + code;
  }
  function copyConnectLink() {
    var link = connectLink();
    var done = function () { toast('Link copied. Now add the app to your Home Screen.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(done, function () { window.prompt('Copy this link:', link); });
    } else { window.prompt('Copy this link:', link); }
  }
  function iosSteps() {
    return h('div', { class: 'sect', style: 'margin-top:10px' },
      h('h3', { text: 'iPhone: finish installing' }),
      h('ol', { class: 'steps', style: 'margin:0 0 12px' },
        h('li', null, 'Tap ', h('b', { text: 'Copy connect link' }), ' below.'),
        h('li', null, 'Tap Safari\'s Share button, then ', h('b', { text: 'Add to Home Screen' }), '.'),
        h('li', null, 'Open Work Orders from your Home Screen, paste the link, and tap ', h('b', { text: 'Connect' }), '.')),
      h('button', { class: 'btn', onclick: copyConnectLink }, 'Copy connect link'));
  }

  function parseConnect(s) {
    s = String(s || '').trim();
    var m = s.match(/connect=([A-Za-z0-9_-]+)/);
    var code = m ? m[1] : s;
    try {
      var b = code.replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var o = JSON.parse(decodeURIComponent(escape(atob(b))));
      if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(o.u) && o.k) return { url: o.u, key: o.k };
    } catch (e) {}
    return null;
  }

  function connect(c) {
    toast('Connecting...');
    return api('hello', null, c).then(function (info) {
      cfg = { url: c.url, key: c.key, sheet: info.sheet, email: info.email };
      save('wo.cfg', cfg);
      data = null; save('wo.jobs', null);
      toast('Connected to ' + info.sheet);
      renderHome();
      refresh();
    }, function (err) { toast(err.message, true); renderConnect(); });
  }

  function renderConnect() {
    clear($app);
    var input = h('input', { placeholder: 'Paste your connect link', autocomplete: 'off' });
    $app.appendChild(h('div', { class: 'hero' },
      h('img', { class: 'logo', src: 'icons/logo.png', alt: 'Nanoe Services' }),
      h('h1', { text: 'Work Orders' }),
      h('p', { text: 'Snap or share your ServiceChannel screenshots and they land in your own Work Orders Google Sheet. Track unpaid jobs, mark them paid, and keep before and after photos with each job.' }),
      h('p', null, h('b', { text: 'Connect your sheet' })),
      h('ol', { class: 'steps' },
        h('li', { text: 'Open your Work Orders sheet on a computer.' }),
        h('li', null, 'Click ', h('b', { text: 'Work Orders' }), ' > ', h('b', { text: 'Connect phone app' }), '.'),
        h('li', { text: 'Scan the QR code with this phone, or paste the link below.' })),
      IS_IOS && isInstalled() ? h('p', { class: 'note', style: 'margin:-8px 0 14px',
        text: 'On iPhone, paste the connect link here. Scanning opens Safari instead of this app.' }) : null,
      h('div', { class: 'paste' }, input,
        h('button', { class: 'btn', text: 'Connect', onclick: function () {
          var c = parseConnect(input.value);
          if (!c) return toast('That link doesn\'t look right. Copy it again from the sheet.', true);
          connect(c);
        } }))));
  }

  // ------------------------------------------------------- home
  function refresh() {
    if (!cfg || loading) return;
    loading = true; paintBar();
    if (!data) paintList();   // show the loading shimmer right away
    api('jobs').then(function (d) {
      data = { unpaid: d.unpaid || [], paid: d.paid || [], share: typeof d.share === 'number' ? d.share : 0, at: Date.now() };
      save('wo.jobs', data);
    }, function (err) { toast(err.message, true); })
      .then(function () { loading = false; renderHome(); });
  }

  var $bar, $list;
  var $nav, $ptr;
  function renderHome() {
    clear($app);
    $bar = h('div', { class: 'bar' });
    $ptr = h('div', { class: 'ptr' }, icon('refresh'));
    $list = h('div', { class: 'wrap' });
    $nav = h('nav', { class: 'nav' });
    $app.appendChild($bar);
    $app.appendChild($ptr);
    $app.appendChild($list);
    $app.appendChild(h('button', { class: 'fab', onclick: function () { openUpload([]); } }, icon('plus'), 'Add screenshots'));
    $app.appendChild($nav);
    paintBar();
    paintList();
  }

  function setTab(t) {
    if (tab === t) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    tab = t; paintBar();
    $list.classList.remove('fade'); void $list.offsetWidth; $list.classList.add('fade');
    paintList(); window.scrollTo(0, 0);
  }

  function paintBar() {
    if (!$bar) return;
    clear($bar);
    $bar.appendChild(h('div', { class: 'bar-row' },
      accent() === 'gold' ? h('img', { class: 'bar-logo', src: 'icons/logo.png', alt: '' }) : null,
      h('div', { style: 'flex:1;min-width:0' },
        h('h1', { text: tab === 'unpaid' ? 'Unpaid' : tab === 'paid' ? 'Paid' : 'Work Orders' }),
        h('div', { class: 'sub', text: todayText() })),
      h('button', { class: 'icon-btn' + (loading ? ' spin' : ''), 'aria-label': 'Refresh', onclick: refresh }, icon('refresh'))));
    paintNav();
  }

  function paintNav() {
    if (!$nav) return;
    clear($nav);
    var un = data ? data.unpaid.length : 0;
    var item = function (key, label, ic, badge, fn) {
      return h('button', { class: 'nav-i' + (tab === key ? ' on' : ''), onclick: fn || function () { setTab(key); } },
        h('span', { class: 'nav-ic' }, icon(ic), badge ? h('span', { class: 'nav-b', text: badge > 99 ? '99+' : badge }) : null),
        h('span', { class: 'nav-l', text: label }));
    };
    add($nav, [item('dash', 'Dashboard', 'grid'), item('unpaid', 'Unpaid', 'clock', un), item('paid', 'Paid', 'paid'),
      item('settings', 'Settings', 'gear', 0, openSettings)]);
  }

  // Pull down from the top of the list to refresh
  (function () {
    var y0 = null, dy = 0, armed = false;
    window.addEventListener('touchstart', function (e) {
      if (!$ptr || !$ptr.isConnected || $over.className === 'open' || window.scrollY > 0) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0; armed = false;
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      if (window.scrollY > 0) dy = 0;
      var pull = Math.min(dy * 0.5, 80);
      armed = pull >= 60;
      $ptr.style.transform = 'translate(-50%,' + (pull - 50) + 'px) rotate(' + pull * 4 + 'deg)';
      $ptr.style.opacity = Math.min(1, pull / 50);
      $ptr.classList.toggle('armed', armed);
    }, { passive: true });
    window.addEventListener('touchend', function () {
      if (y0 === null) return;
      y0 = null;
      $ptr.style.transform = ''; $ptr.style.opacity = '';
      $ptr.classList.remove('armed');
      if (armed) { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} refresh(); }
    }, { passive: true });
  })();

  function matches(j, q) {
    if (!q) return true;
    var hay = [j.wo, j.store, j.address, j.problemCode, j.description, j.serial, j.note || ''].join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function paintList() {
    if (!$list) return;
    clear($list);
    if (tab === 'dash') return paintDash();
    var search = h('input', { type: 'search', placeholder: 'Search TN#, store, address...', value: query, enterkeyhint: 'search' });
    search.addEventListener('input', function () { query = search.value; paintCards(); });
    $list.appendChild(h('div', { class: 'search' }, icon('search'), search));

    if (installEvt && !load('wo.installHint', false)) {
      $list.appendChild(h('div', { class: 'banner info' }, icon('download'), 'Install this app on your phone',
        h('button', { text: 'Install', onclick: doInstall })));
    }
    if (IS_IOS && !isInstalled() && cfg) $list.appendChild(iosSteps());
    var flagged = data ? data.unpaid.filter(function (j) { return j.review; }).length : 0;
    if (tab === 'unpaid' && flagged) {
      $list.appendChild(h('div', { class: 'banner' }, flagged + (flagged === 1 ? ' job needs' : ' jobs need') + ' review',
        h('button', { text: 'Show', onclick: function () { query = 'needs review'; paintList(); } })));
    }
    var $cards = h('div');
    $list.appendChild($cards);
    if (data && data.at) $list.appendChild(h('div', { class: 'stamp', text: 'Updated ' + ago(data.at) }));

    function paintCards() {
      clear($cards);
      if (!data) {
        if (loading) return add($cards, skeletonCards(5));
        $cards.appendChild(h('div', { class: 'empty' }, h('b', { text: 'No jobs loaded yet' }), 'Pull down or tap refresh.'));
        return;
      }
      var q = query.trim();
      var reviewOnly = /^needs review$/i.test(q);
      var rows = (tab === 'unpaid' ? data.unpaid : data.paid).filter(function (j) {
        return reviewOnly ? !!j.review : matches(j, q);
      });
      if (!rows.length) {
        $cards.appendChild(h('div', { class: 'empty' },
          h('b', { text: q ? 'No matches' : tab === 'unpaid' ? 'All caught up' : 'No paid jobs yet' }),
          q ? 'Try a different search.' : tab === 'unpaid' ? 'Nothing unpaid. Add screenshots to log new jobs.' : 'Jobs you mark paid show up here.'));
        return;
      }
      rows.forEach(function (j) { $cards.appendChild(card(j)); });
    }
    paintCards();
  }

  function skeletonCards(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(h('div', { class: 'card sk-card' },
      h('div', { class: 'sk', style: 'width:38%;height:15px' }), h('div', { class: 'sk', style: 'width:72%;height:14px;margin-top:9px' }),
      h('div', { class: 'sk', style: 'width:55%;height:12px;margin-top:8px' }), h('div', { class: 'sk', style: 'width:85%;height:11px;margin-top:10px' })));
    return out;
  }

  /** Numbers on the dashboard tiles roll up from 0 the first time new data shows. */
  var countedAt = 0;
  function countUp(el, to, fmt) {
    fmt = fmt || function (n) { return n; };
    if (!data || countedAt === data.at || !window.requestAnimationFrame) { el.textContent = fmt(to); return; }
    var t0 = null, dur = 650;
    el.textContent = fmt(0);
    requestAnimationFrame(function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(to * e));
      if (p < 1) requestAnimationFrame(step);
    });
  }

  // ------------------------------------------------------- dashboard
  function startOfWeek(d) {           // Monday 12:00 AM, like the sheet's dashboard
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }
  function paintDash() {
    if (!data) {
      if (loading) {
        $list.appendChild(h('div', { class: 'tiles' }, [0, 1, 2, 3].map(function () {
          return h('div', { class: 'tile sk-tile' }, h('div', { class: 'sk', style: 'width:60%;height:11px' }),
            h('div', { class: 'sk', style: 'width:40%;height:28px;margin-top:10px' }), h('div', { class: 'sk', style: 'width:75%;height:11px;margin-top:10px' }));
        })));
        $list.appendChild(h('div', { class: 'sect' }, h('div', { class: 'sk', style: 'width:100%;height:150px' })));
      } else {
        $list.appendChild(h('div', { class: 'empty' }, h('b', { text: 'No jobs loaded yet' }), 'Pull down or tap refresh.'));
      }
      return;
    }
    var all = data.unpaid.concat(data.paid).filter(function (j) { return j.wo; });
    var now = new Date();
    var weekStart = startOfWeek(now);
    var monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    var when = function (j) { return j.start ? new Date(j.start) : null; };
    var count = function (f) { return all.filter(f).length; };
    var newWeek = count(function (j) { var d = when(j); return d && d >= weekStart; });
    var newMonth = count(function (j) { var d = when(j); return d && d >= monthStart; });
    var review = count(function (j) { return !!j.review; });

    var tile = function (label, value, sub, color, onTap) {
      var num = h('div', { class: 't-num' });
      countUp(num, value);
      return h(onTap ? 'button' : 'div', { class: 'tile', style: '--c:' + color, onclick: onTap || null },
        h('div', { class: 't-label', text: label }), num, h('div', { class: 't-sub', text: sub }));
    };
    if (load('wo.money', false)) $list.appendChild(moneyBox(now));
    $list.appendChild(h('div', { class: 'tiles' },
      tile('OPEN JOBS', data.unpaid.length, data.paid.length + ' paid jobs on file', 'var(--accent)', function () { setTab('unpaid'); }),
      tile('NEW THIS WEEK', newWeek, 'Since ' + MONTHS[weekStart.getMonth()] + ' ' + weekStart.getDate(), '#6366F1'),
      tile('THIS MONTH', newMonth, 'Jobs in ' + ['January','February','March','April','May','June','July','August','September','October','November','December'][now.getMonth()], '#10B981'),
      tile('NEEDS REVIEW', review, review ? 'Check the red rows' : 'All clear', review ? '#C5221F' : '#94A3B8',
        review ? function () { query = 'needs review'; setTab('unpaid'); } : null)));

    // Jobs per week, last 8 weeks
    var weeks = [];
    for (var i = 7; i >= 0; i--) { var w = new Date(weekStart); w.setDate(w.getDate() - 7 * i); weeks.push({ start: w, n: 0 }); }
    all.forEach(function (j) {
      var d = when(j); if (!d) return;
      for (var k = weeks.length - 1; k >= 0; k--) {
        var end = new Date(weeks[k].start); end.setDate(end.getDate() + 7);
        if (d >= weeks[k].start && d < end) { weeks[k].n++; break; }
      }
    });
    var max = Math.max(1, Math.max.apply(null, weeks.map(function (w) { return w.n; })));
    var W = 320, H = 150, gap = 10, bw = (W - gap * 9) / 8;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" class="chart" role="img" aria-label="Jobs per week">';
    weeks.forEach(function (w, i) {
      var bh = Math.round((w.n / max) * (H - 18)); var x = gap + i * (bw + gap); var y = H - bh;
      svg += '<rect class="' + (i === 7 ? 'now' : 'past') + '" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(bh, 2) + '" rx="4" fill="' + (i === 7 ? '#2563EB' : '#93C5FD') + '"/>';
      if (w.n) svg += '<text x="' + (x + bw / 2) + '" y="' + (y - 5) + '" text-anchor="middle" class="cv">' + w.n + '</text>';
      svg += '<text x="' + (x + bw / 2) + '" y="' + (H + 16) + '" text-anchor="middle" class="cl">' + MONTHS[w.start.getMonth()] + ' ' + w.start.getDate() + '</text>';
    });
    svg += '</svg>';
    var chartBox = h('div', { class: 'sect' }, h('h3', { text: 'Jobs per week' }));
    var holder = document.createElement('div'); holder.innerHTML = svg; chartBox.appendChild(holder);
    $list.appendChild(chartBox);

    // Recent jobs
    var recent = all.filter(function (j) { return j.start; })
      .sort(function (a, b) { return new Date(b.start) - new Date(a.start); }).slice(0, 8);
    $list.appendChild(h('div', { class: 'sect' }, h('h3', { text: 'Recent jobs' }),
      recent.length ? recent.map(function (j) {
        return h('button', { class: 'recent', onclick: function () { openJob(j); } },
          h('span', { class: 'r-date', text: fmtShort(j.start) }),
          h('span', { class: 'r-main' }, h('span', { class: 'r-store', text: j.store || j.wo }),
            h('span', { class: 'r-code', text: String(j.problemCode || '').replace(/\s*·.*$/, '') })),
          h('span', { class: 'pill ' + (j.payment === 'Paid' ? 'Paid' : 'Unpaid'), text: j.payment === 'Paid' ? 'Paid' : 'Unpaid' }));
      }) : h('p', { class: 'note', text: 'No jobs yet.' })));
    if (data.at) $list.appendChild(h('div', { class: 'stamp', text: 'Updated ' + ago(data.at) }));
    countedAt = data.at;
  }

  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

  /** Profit earned from paid jobs (NTE x your % from the sheet), by month / year / all time. */
  function moneyBox(now) {
    var all = data.unpaid.concat(data.paid);
    var share = function (j) { return typeof j.pay === 'number' ? j.pay : null; };
    var when = function (j) { return j.payDate || j.start; };
    var sum = function (list) { return list.reduce(function (t, j) { return t + (share(j) || 0); }, 0); };
    var noNte = data.paid.filter(function (j) { return j.wo && share(j) === null; }).length;
    var paidJobs = data.paid.filter(function (j) { return when(j); });
    var period = load('wo.moneyPeriod', 'month');
    var from = period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1)
      : period === 'year' ? new Date(now.getFullYear(), 0, 1) : new Date(0);
    var earned = sum(paidJobs.filter(function (j) { return new Date(when(j)) >= from; }));
    var periodText = period === 'month'
      ? ['January','February','March','April','May','June','July','August','September','October','November','December'][now.getMonth()] + ' ' + now.getFullYear()
      : period === 'year' ? String(now.getFullYear()) : 'All time';

    var months = [];
    for (var i = 5; i >= 0; i--) months.push({ m: new Date(now.getFullYear(), now.getMonth() - i, 1), v: 0 });
    paidJobs.forEach(function (j) { var d = new Date(when(j)); months.forEach(function (x) {
      if (d.getFullYear() === x.m.getFullYear() && d.getMonth() === x.m.getMonth()) x.v += share(j) || 0; }); });
    var max = Math.max(1, Math.max.apply(null, months.map(function (x) { return x.v; })));
    var W = 320, H = 110, gap = 14, bw = (W - gap * 7) / 6;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 34) + '" class="chart" role="img" aria-label="Profit by month">';
    months.forEach(function (x, i) {
      var bh = Math.round((x.v / max) * (H - 4)); var bx = gap + i * (bw + gap); var y = H - bh + 14;
      svg += '<rect class="' + (i === 5 ? 'now' : 'past') + '" x="' + bx + '" y="' + y + '" width="' + bw + '" height="' + Math.max(bh, 2) + '" rx="4"/>';
      if (x.v) svg += '<text x="' + (bx + bw / 2) + '" y="' + (y - 5) + '" text-anchor="middle" class="cv">' + (x.v >= 1000 ? '$' + (x.v / 1000).toFixed(1) + 'k' : money(x.v)) + '</text>';
      svg += '<text x="' + (bx + bw / 2) + '" y="' + (H + 30) + '" text-anchor="middle" class="cl">' + MONTHS[x.m.getMonth()] + '</text>';
    });
    svg += '</svg>';
    var chart = document.createElement('div'); chart.innerHTML = svg;

    var num = h('div', { class: 'm-num' });
    countUp(num, Math.round(earned), money);
    var pills = h('div', { class: 'm-pills' }, [['month', 'Month'], ['year', 'Year'], ['all', 'All time']].map(function (o) {
      return h('button', { class: period === o[0] ? 'on' : '', onclick: function () { save('wo.moneyPeriod', o[0]); countedAt = 0; paintList(); } }, o[1]);
    }));
    return h('div', { class: 'sect money' },
      h('h3', { text: 'Earnings' }),
      h('div', { class: 'm-hero' }, h('div', { class: 'm-label', text: 'PROFIT EARNED' }), num,
        h('div', { class: 'm-period', text: periodText }), pills),
      h('div', { class: 'm-label', style: 'margin:16px 0 2px', text: 'PROFIT BY MONTH' }), chart,
      noNte ? h('p', { class: 'm-fine', text: noNte + (noNte === 1 ? ' paid job has' : ' paid jobs have') + ' no pay amount yet.' }) : null,
      h('button', { class: 'm-upload', onclick: function () { openPaySheet(null); } }, icon('upload'), 'Upload pay sheet'));
  }

  function card(j) {
    var el = cardInner(j);
    if (tab !== 'unpaid' || !j.wo || !load('wo.swipe', true)) return el;
    return swipeable(el, j);
  }

  function swipeable(el, j) {
    var wrap = h('div', { class: 'swipe' }, h('div', { class: 'swipe-bg' }, icon('check'), 'Mark paid'), el);
    var x0 = null, y0 = null, dx = 0, mode = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = null; el.style.transition = 'none'; }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!mode) { if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.4) mode = 'x'; else if (Math.abs(my) > 10) mode = 'y'; }
      if (mode !== 'x') return;
      dx = Math.max(0, mx);
      el.style.transform = 'translateX(' + dx + 'px)';
      wrap.classList.toggle('go', dx > el.offsetWidth * 0.38);
    }, { passive: true });
    el.addEventListener('touchend', function () {
      if (x0 === null) return;
      x0 = null; el.style.transition = '';
      if (mode === 'x') { el._swiped = true; setTimeout(function () { el._swiped = false; }, 50); }
      if (mode === 'x' && dx > el.offsetWidth * 0.38) {
        el.style.transform = 'translateX(110%)';
        setTimeout(function () {
          wrap.classList.add('gone');
          payJob(j, 'Paid').then(function () {
            celebrate('Marked paid');
            toast(j.wo + ' marked paid', false, { label: 'Undo', fn: function () {
              payJob(j, 'Unpaid').then(function () { toast(j.wo + ' is back in Unpaid'); paintBar(); paintList(); },
                function (err) { toast(err.message, true); });
            } });
            paintBar(); paintList();
          }, function (err) {
            toast(err.message, true); wrap.classList.remove('gone', 'go'); el.style.transform = '';
          });
        }, 180);
      } else { el.style.transform = ''; wrap.classList.remove('go'); }
    });
    return wrap;
  }

  function cardInner(j) {
    return h('button', { class: 'card' + (j.review ? ' flag' : ''), onclick: function (e) { if (this._swiped) return; openJob(j); } },
      h('div', { class: 'c-top' },
        h('span', { class: 'c-wo', text: j.wo || 'No TN#' }),
        h('span', { class: 'c-date', text: fmtShort(j.start) })),
      j.store ? h('div', { class: 'c-store', text: j.store }) : null,
      j.problemCode ? h('div', { class: 'c-code', text: j.problemCode }) : null,
      h('div', { class: 'c-meta' }, icon('pin'), h('span', { class: 'addr', text: j.address || 'No address' }),
        j.photos ? [icon('image'), h('span', { text: j.photos })] : null),
      j.review ? h('div', { class: 'c-flag', text: j.review }) : null,
      j.note ? h('div', { class: 'c-note' }, icon('note'), h('span', { text: j.note.split('\n')[0] })) : null);
  }

  // ------------------------------------------------------- panels
  var onClose = null;
  function openPanel(title, body, dock, closeFn) {
    clear($over);
    onClose = closeFn || null;
    $over.appendChild(h('div', { class: 'p-bar' },
      h('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: closePanel }, icon('back')),
      h('h2', { text: title })));
    $over.appendChild(h('div', { class: 'p-body' }, body));
    if (dock) $over.appendChild(h('div', { class: 'dock' }, h('div', { class: 'inner' }, dock)));
    $over.scrollTop = 0;
    requestAnimationFrame(function () { $over.className = 'open'; });
    if (!history.state || !history.state.panel) history.pushState({ panel: 1 }, '');
  }
  function closePanel(fromHistory) {
    $over.className = '';
    var fn = onClose; onClose = null;
    if (fn) fn();
    if (fromHistory !== true && history.state && history.state.panel) history.back();
  }
  window.addEventListener('popstate', function () { if ($over.className === 'open') closePanel(true); });

  // ------------------------------------------------------- job detail
  function openJob(j) {
    var paid = j.payment === 'Paid';
    var field = function (label, val) { return val ? h('div', { class: 'field' }, h('label', { text: label }), h('div', { text: val })) : null; };
    var mapUrl = j.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(j.address) : '';

    var photosBox = h('div', null, h('p', { class: 'ph-none', text: j.photos ? 'Loading photos...' : 'No photos yet.' }));
    var body = [
      h('div', { class: 'sect j-head' },
        h('div', { class: 'c-top' }, h('span', { class: 'c-wo', text: j.wo }),
          h('span', { class: 'pill ' + (paid ? 'Paid' : 'Unpaid'), style: 'margin-left:auto', text: paid ? 'Paid' : 'Unpaid' })),
        h('div', { class: 'j-store', text: j.store || 'Unknown store' }),
        j.problemCode ? h('div', { class: 'j-code', text: j.problemCode }) : null,
        j.review ? h('div', { class: 'banner' }, j.review) : null,
        h('div', { class: 'links' },
          mapUrl ? h('a', { class: 'lnk', href: mapUrl, target: '_blank', rel: 'noopener' }, icon('pin'), 'Directions') : null,
          j.screenshot ? h('a', { class: 'lnk', href: j.screenshot, target: '_blank', rel: 'noopener' }, icon('image'), 'Screenshot') : null)),
      h('div', { class: 'sect' }, h('h3', { text: 'Details' }),
        field('Date', fmtDay(j.start)),
        field('End', fmtTime(j.end)),
        field('Address', j.address),
        field('Serial #', j.serial),
        field('Problem description', j.description)),
      j.wo ? notesBox(j) : null,
      j.wo && load('wo.money', false) ? payBox(j) : null,
      h('div', { class: 'sect' }, photosBox),
    ];
    var payBtn = h('button', { class: 'btn' + (paid ? ' ghost' : ' green') },
      icon(paid ? 'undo' : 'check'), paid ? 'Move back to unpaid' : 'Mark as paid');
    payBtn.onclick = function () { setPayment(j, paid ? 'Unpaid' : 'Paid', payBtn); };
    openPanel('Work order', body, j.wo ? payBtn : null);
    if (j.wo) loadPhotos(j, photosBox);
  }

  /** Changes a job's Payment in the sheet, then moves it between the lists here. */
  function payJob(j, status) {
    return api('setPayment', { wo: j.wo, status: status }).then(function () {
      if (data) {
        var from = status === 'Paid' ? data.unpaid : data.paid;
        var to = status === 'Paid' ? data.paid : data.unpaid;
        var i = from.indexOf(j);
        if (i !== -1) from.splice(i, 1);
        j.payment = status;
        if (to.indexOf(j) === -1) to.unshift(j);
        to.sort(function (a, b) { return (b.start ? new Date(b.start) : 0) - (a.start ? new Date(a.start) : 0); });
        save('wo.jobs', data);
      }
    });
  }

  function payBox(j) {
    var inp = h('input', { class: 'pay-in', type: 'text', inputmode: 'decimal', placeholder: '0.00',
      value: typeof j.pay === 'number' ? j.pay.toFixed(2) : '' });
    var status = h('span', { class: 'note-st' });
    var btn = h('button', { class: 'note-save', text: 'Save' });
    var val = function () { var v = parseFloat(inp.value.replace(/[^0-9.]/g, '')); return isFinite(v) ? Math.round(v * 100) / 100 : null; };
    var sync = function () { btn.disabled = val() === (typeof j.pay === 'number' ? j.pay : null); };
    inp.addEventListener('input', function () { status.textContent = ''; sync(); });
    btn.onclick = function () {
      var v = val(); btn.disabled = true; btn.textContent = 'Saving...';
      api('setPay', { wo: j.wo, pay: v }).then(function () {
        j.pay = v === null ? '' : v; save('wo.jobs', data);
        btn.textContent = 'Save'; status.textContent = v === null ? 'Removed' : 'Saved';
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {}
      }, function (err) { btn.textContent = 'Save'; sync(); toast(/Unknown request/.test(err.message) ? 'Pay needs the newest sheet script.' : err.message, true); });
    };
    sync();
    return h('div', { class: 'sect' }, h('h3', { text: 'Pay received' }),
      h('div', { class: 'pay-row' }, h('span', { class: 'pay-cur', text: '$' }), inp, btn), h('div', { style: 'margin-top:6px' }, status));
  }

  function notesBox(j) {
    var ta = h('textarea', { class: 'note-in', rows: 3, maxlength: 5000,
      placeholder: 'Add a note: parts needed, return visit, who you talked to...' });
    ta.value = j.note || '';
    var status = h('span', { class: 'note-st' });
    var btn = h('button', { class: 'note-save', text: 'Save note' });
    var row = h('div', { class: 'note-row' + (j.note ? '' : ' hidden') }, status, btn);
    var sync = function () { btn.disabled = ta.value.trim() === (j.note || '').trim(); };
    ta.addEventListener('input', function () { row.classList.remove('hidden'); status.textContent = ''; sync(); });
    btn.onclick = function () {
      var val = ta.value.replace(/\s+$/, '');
      btn.disabled = true; btn.textContent = 'Saving...';
      api('setNote', { wo: j.wo, note: val }).then(function () {
        j.note = val; save('wo.jobs', data);
        btn.textContent = 'Save note'; status.textContent = val ? 'Saved just now' : 'Note removed';
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {}
        paintList();
      }, function (err) {
        btn.textContent = 'Save note'; sync();
        toast(/Unknown request/.test(err.message) ? 'Notes need the newest sheet script. Ask whoever set up your sheet to update it.' : err.message, true);
      });
    };
    sync();
    return h('div', { class: 'sect' }, h('h3', { text: 'Notes' }), ta, row);
  }

  function setPayment(j, status, btn) {
    btn.disabled = true;
    btn.textContent = status === 'Paid' ? 'Marking paid...' : 'Moving back...';
    payJob(j, status).then(function () {
      closePanel();
      if (status === 'Paid') celebrate('Marked paid');
      else toast(j.wo + ' moved back to unpaid');
      paintBar(); paintList();
    }, function (err) {
      toast(err.message, true);
      btn.disabled = false;
      btn.textContent = status === 'Paid' ? 'Mark as paid' : 'Move back to unpaid';
    });
  }

  // ------------------------------------------------------- photos
  function loadPhotos(j, box) {
    var photos = [];
    function paint() {
      clear(box);
      var input = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
      input.addEventListener('change', function () {
        var files = Array.prototype.slice.call(input.files);
        input.value = '';
        addPhotos(j, 'photo', files, photos, paint);
      });
      box.appendChild(h('div', { class: 'ph-row' },
        h('h3', { class: 'ph-title', text: 'Photos' + (photos.length ? ' (' + photos.length + ')' : '') }),
        h('button', { class: 'ph-add', onclick: function () { input.click(); } }, icon('camera'), 'Add'), input));
      if (!photos.length) box.appendChild(h('p', { class: 'ph-none', text: 'No photos yet. Tap Add to take one or pick from your library.' }));
      else box.appendChild(h('div', { class: 'grid' }, photos.map(function (p) { return thumb(j, p, photos, paint); })));
    }
    api('photos', { wo: j.wo }).then(function (list) { photos = Array.isArray(list) ? list : []; paint(); },
      function (err) { clear(box); box.appendChild(h('p', { class: 'ph-none', text: err.message })); paint(); });
  }

  function thumb(j, p, photos, paint) {
    var src = p.local || p.thumb;
    return h('div', { class: 'ph' + (p.busy ? ' busy' : '') },
      src ? h('img', { src: src, alt: '', onclick: function () { if (p.url) window.open(p.url, '_blank'); } })
        : h('a', { href: p.url, target: '_blank', rel: 'noopener', style: 'display:grid;place-items:center;height:100%;color:#64748B' }, icon('image')),
      p.busy ? null : h('button', { class: 'x', 'aria-label': 'Remove photo', onclick: function (e) {
        e.stopPropagation();
        confirmBox('Remove this photo?', 'It goes to your Google Drive trash, so you can get it back for 30 days.', 'Remove', true)
          .then(function (ok) {
            if (!ok) return;
            p.busy = true; paint();
            api('removePhoto', { wo: j.wo, id: p.id }).then(function () {
              photos.splice(photos.indexOf(p), 1);
              j.photos = Math.max(0, (j.photos || 1) - 1); save('wo.jobs', data);
              paint();
            }, function (err) { p.busy = false; paint(); toast(err.message, true); });
          });
      } }, icon('close')));
  }

  function addPhotos(j, kind, files, photos, paint) {
    var queue = files.filter(function (f) { return !f.type || f.type.indexOf('image/') === 0; });
    var pending = queue.map(function (f) {
      var p = { kind: kind, busy: true, local: URL.createObjectURL(f) };
      photos.push(p);
      return { f: f, p: p };
    });
    paint();
    (function next() {
      var it = pending.shift();
      if (!it) return;
      prepare(it.f, 2000, 0.85, true).then(function (x) {
        return api('addPhoto', { wo: j.wo, kind: kind, name: x.name, type: x.type, data: x.data });
      }).then(function (info) {
        info.local = it.p.local;
        photos[photos.indexOf(it.p)] = info;
        j.photos = (j.photos || 0) + 1; save('wo.jobs', data);
        paint(); next();
      }, function (err) {
        photos.splice(photos.indexOf(it.p), 1);
        paint(); toast(err.message, true); next();
      });
    })();
  }

  /** Small, normal pictures go up untouched (best for reading text). Big ones and
      iPhone HEIC pictures get turned into a sharp JPEG first. */
  function prepare(file, maxSide, quality, alwaysShrink) {
    return new Promise(function (resolve, reject) {
      var plain = /^image\/(jpeg|png|gif|webp)$/.test(file.type);
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, ht = img.naturalHeight, side = Math.max(w, ht);
        if (plain && !alwaysShrink && file.size <= 4 * 1048576 && side <= maxSide) {
          var r = new FileReader();
          r.onload = function () { resolve({ name: file.name || 'screenshot', type: file.type, data: String(r.result).split(',')[1] }); };
          r.onerror = function () { reject(new Error('Couldn\'t open that picture.')); };
          r.readAsDataURL(file);
          return;
        }
        var s = Math.min(1, maxSide / side);
        var c = document.createElement('canvas');
        c.width = Math.round(w * s); c.height = Math.round(ht * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var base = (file.name || 'photo').replace(/\.[^.]+$/, '');
        resolve({ name: base + '.jpg', type: 'image/jpeg', data: c.toDataURL('image/jpeg', quality).split(',')[1] });
      };
      img.onerror = function () { reject(new Error('That picture type isn\'t supported.')); };
      img.src = url;
    });
  }

  // ------------------------------------------------------- add screenshots
  function openUpload(initial) {
    var items = [];
    var running = false;
    var finished = false;
    var input = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
    var $items = h('div');
    var $result = h('div');
    var goBtn = h('button', { class: 'btn' });

    input.addEventListener('change', function () {
      Array.prototype.forEach.call(input.files, addFile);
      input.value = '';
      paintGo();
    });

    function addFile(f) {
      if (f.type && f.type.indexOf('image/') !== 0) return;
      var it = { f: f, state: 'ready', url: URL.createObjectURL(f) };
      it.tag = h('span', { class: 'tag', text: 'Ready' });
      it.sz = h('div', { class: 'sz', text: mb(f.size) });
      it.rm = h('button', { class: 'rm', 'aria-label': 'Remove', onclick: function () {
        if (running) return;
        items.splice(items.indexOf(it), 1); it.el.remove(); paintGo();
      } }, icon('close'));
      it.el = h('div', { class: 'up' }, h('img', { src: it.url, alt: '' }),
        h('div', { class: 'm' }, h('div', { class: 'nm', text: f.name || 'Photo' }), it.sz), it.tag, it.rm);
      items.push(it);
      $items.appendChild(it.el);
    }

    function setState(it, s, label) {
      it.state = s;
      it.tag.textContent = label;
      it.tag.className = 'tag' + (s === 'busy' ? ' busy' : s === 'saved' ? ' ok' : s === 'failed' ? ' bad' : '');
      it.rm.style.visibility = s === 'saved' || s === 'busy' ? 'hidden' : 'visible';
    }

    function paintGo() {
      var todo = items.filter(function (i) { return i.state !== 'saved'; }).length;
      clear(goBtn);
      if (finished && !todo) {
        goBtn.disabled = false;
        add(goBtn, [icon('check'), 'Done']);
        return;
      }
      goBtn.disabled = running || !todo;
      add(goBtn, [icon('upload'), running ? 'Working...' :
        items.some(function (i) { return i.state === 'failed'; }) ? 'Try again' :
        'Upload & log' + (todo ? ' (' + todo + ')' : '')]);
    }

    goBtn.onclick = function () {
      if (finished && !items.some(function (i) { return i.state !== 'saved'; })) return closePanel();
      var todo = items.filter(function (i) { return i.state !== 'saved'; });
      if (!todo.length || running) return;
      running = true; paintGo(); clear($result);
      var n = 0;
      (function next() {
        if (n >= todo.length) return logNow();
        var it = todo[n++];
        setState(it, 'busy', 'Uploading ' + n + '/' + todo.length);
        prepare(it.f, 3000, 0.9, false).then(function (x) {
          return api('upload', { name: x.name, type: x.type, data: x.data });
        }).then(function () { setState(it, 'saved', 'Saved'); next(); },
          function (err) { setState(it, 'failed', 'Failed'); it.sz.textContent = err.message; next(); });
      })();
    };

    function logNow() {
      if (!items.some(function (i) { return i.state === 'saved'; })) {
        running = false; paintGo();
        return toast('Nothing uploaded. Check your signal and tap Try again.', true);
      }
      $result.appendChild(h('div', { class: 'banner info' }, 'Reading your screenshots and logging them. A few seconds each...'));
      api('process').then(function (res) {
        running = false; finished = true; paintGo(); showResult(res);
        refresh();
      }, function (err) {
        running = false; finished = true; paintGo(); clear($result);
        $result.appendChild(h('div', { class: 'banner' }, 'Your screenshots are saved, but logging hit a snag (' + err.message +
          '). The hourly check will log them.'));
      });
    }

    function showResult(res) {
      clear($result);
      if (res.busy) {
        $result.appendChild(h('div', { class: 'banner info' }, 'Saved. Your sheet was already busy checking, so they\'ll be logged within a minute or at the next hourly check.'));
        return;
      }
      var list = res.items || [];
      var count = function (f) { return list.filter(f).length; };
      var failed = items.filter(function (i) { return i.state === 'failed'; }).length;
      $result.appendChild(h('div', { class: 'sect', style: 'margin-top:12px' },
        h('h3', { text: 'Logged in your sheet' }),
        h('div', { class: 'stats' },
          [['Added', count(function (r) { return r.action === 'Add'; })],
           ['Updated', count(function (r) { return r.action === 'Update'; })],
           ['Review', count(function (r) { return r.review || r.error; })]].map(function (s) {
            return h('div', { class: 'stat' }, h('b', { text: s[1] }), h('small', { text: s[0] }));
          })),
        list.map(function (r) {
          return h('div', { class: 'res' },
            h('div', null, h('span', { class: 'wo', text: r.wo || r.file }), r.store ? '  ' + r.store : ''),
            h('div', { class: 's', text: r.error ? 'Couldn\'t read it yet. It\'ll retry at the next check.'
              : r.action === 'Update' ? 'Updated the existing row' : 'New row added' }),
            r.review ? h('div', { class: 'n', text: r.review }) : null);
        })));
      if (res.waiting) $result.appendChild(h('div', { class: 'banner info' }, res.waiting + ' more will be logged at the next check.'));
      if (failed) $result.appendChild(h('div', { class: 'banner' }, failed + (failed === 1 ? ' picture' : ' pictures') + ' didn\'t upload. Tap Try again.'));
    }

    var body = [
      uploadModes('wo', function () { openPaySheet(items.length ? items[0].f : null); }),
      h('button', { class: 'pick', onclick: function () { input.click(); } }, icon('camera'), 'Add screenshots',
        h('span', { text: 'Take a photo or pick from your library' })),
      input, $items, $result,
      h('p', { class: 'note', style: 'margin-top:14px', text: 'Tip for Android: take the screenshot, tap Share, and pick Work Orders. It opens right here.' }),
    ];
    initial.forEach(addFile);
    paintGo();
    openPanel('Add screenshots', body, goBtn);
    if (!initial.length) setTimeout(function () { input.click(); }, 250);
  }

  function uploadModes(current, toOther) {
    return h('div', { class: 'seg up-modes' },
      h('button', { class: current === 'wo' ? 'on' : '', onclick: current === 'wo' ? null : toOther }, 'Work orders'),
      h('button', { class: current === 'pay' ? 'on' : '', onclick: current === 'pay' ? null : toOther }, 'Pay sheet'));
  }

  // ------------------------------------------------------- pay sheet
  /** Upload a pay-sheet screenshot, check what was read, then apply it to the sheet. */
  function openPaySheet(startFile) {
    var file = null, rows = null, source = '', busy = false, done = false;
    var input = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
    var $pick = h('div'), $body = h('div');
    var goBtn = h('button', { class: 'btn' });

    input.addEventListener('change', function () { if (input.files[0]) setFile(input.files[0]); input.value = ''; });
    function setFile(f) { file = f; rows = null; done = false; paint(); }

    function paint() {
      clear($pick); clear($body); clear(goBtn);
      if (!rows) {
        $pick.appendChild(file
          ? h('div', { class: 'up' }, h('img', { src: URL.createObjectURL(file), alt: '' }),
              h('div', { class: 'm' }, h('div', { class: 'nm', text: file.name || 'Pay sheet' }), h('div', { class: 'sz', text: mb(file.size) })),
              h('button', { class: 'rm', 'aria-label': 'Choose another', onclick: function () { input.click(); } }, icon('refresh')))
          : h('button', { class: 'pick', onclick: function () { input.click(); } }, icon('camera'), 'Choose pay sheet',
              h('span', { text: 'The screenshot showing your pay for each work order' })));
        $body.appendChild(h('p', { class: 'note', style: 'margin-top:14px',
          text: 'Nothing changes in your sheet until you check what was read and tap Apply.' }));
        goBtn.disabled = !file || busy;
        add(goBtn, [icon('search'), busy ? 'Reading pay sheet...' : 'Read pay sheet']);
        goBtn.onclick = read;
        return;
      }
      if (done) return;
      var found = rows.filter(function (r) { return r.found; }).length;
      $body.appendChild(h('div', { class: 'banner info' }, 'Found ' + rows.length + ' work orders' +
        (found < rows.length ? ' (' + (rows.length - found) + ' not in your sheet)' : '') + '. Check the amounts, then tap Apply.'));
      if (rows.some(function (r) { return r.check; }) || rows.unsure) {
        $body.appendChild(h('div', { class: 'banner' }, 'Some amounts were hard to read. They\'re marked "Double-check."'));
      }
      rows.forEach(function (r) { $body.appendChild(payRow(r)); });
      var n = rows.filter(function (r) { return r.on; }).length;
      goBtn.disabled = busy || !n;
      add(goBtn, [icon('check'), busy ? 'Applying...' : 'Apply (' + n + ')']);
      goBtn.onclick = apply;
    }

    function payRow(r) {
      var cb = h('input', { type: 'checkbox', class: 'pr-cb' });
      cb.checked = !!r.on; cb.disabled = !r.found;
      cb.onchange = function () { r.on = cb.checked; paint(); };
      var right;
      if (r.status === 'Concession') right = h('span', { class: 'pill Unpaid', text: 'Concession' });
      else {
        var amt = h('input', { class: 'pr-amt', type: 'text', inputmode: 'decimal', placeholder: '0.00',
          value: typeof r.amount === 'number' ? r.amount.toFixed(2) : '' });
        amt.disabled = !r.found;
        amt.addEventListener('change', function () {
          var v = parseFloat(amt.value.replace(/[^0-9.]/g, ''));
          r.amount = isFinite(v) ? Math.round(v * 100) / 100 : '';
          r.check = false;
          if (r.amount !== '') { r.status = 'Paid'; r.on = r.found; }
          paint();
        });
        right = h('div', { class: 'pr-money' }, h('span', { text: '$' }), amt);
      }
      return h('div', { class: 'pr' + (r.found ? '' : ' off') },
        cb,
        h('div', { class: 'pr-main' },
          h('div', { class: 'pr-top' }, h('b', { text: r.wo }), r.date ? h('span', { text: fmtShort(r.date + 'T12:00:00') }) : null),
          h('div', { class: 'pr-sub', text: r.found ? (r.store || 'In your sheet') + (r.payment === 'Paid' ? ' · already paid' : '')
            : 'Not in your sheet (won\'t count)' }),
          r.check ? h('div', { class: 'pr-check', text: 'Double-check amount' }) : null),
        right);
    }

    function read() {
      if (!file || busy) return;
      busy = true; paint();
      prepare(file, 3000, 0.9, false).then(function (x) {
        return api('paySheetRead', { name: x.name, type: x.type, data: x.data });
      }).then(function (res) {
        busy = false; source = res.source || '';
        rows = res.rows.map(function (r) {
          r.on = r.found && ((r.status === 'Paid' && typeof r.amount === 'number') || r.status === 'Concession');
          return r;
        });
        rows.unsure = res.unsure;
        paint();
      }, function (err) {
        busy = false; paint();
        toast(/Unknown request/.test(err.message) ? 'Pay sheets need the newest sheet script.' : err.message, true);
      });
    }

    function apply() {
      var pick = rows.filter(function (r) { return r.on; }).map(function (r) {
        return { wo: r.wo, amount: r.amount, date: r.date, status: r.status };
      });
      if (!pick.length || busy) return;
      busy = true; paint();
      api('payApply', { rows: pick, source: source }).then(function (res) {
        busy = false; done = true; clear($body); clear($pick); clear(goBtn);
        celebrate('Pay recorded');
        $body.appendChild(h('div', { class: 'sect', style: 'margin-top:4px' }, h('h3', { text: 'Pay sheet applied' }),
          h('div', { class: 'stats' },
            [['Pay recorded', res.recorded], ['Marked paid', res.markedPaid], ['Concessions', res.concessions]].map(function (x) {
              return h('div', { class: 'stat' }, h('b', { text: x[1] }), h('small', { text: x[0] }));
            })),
          h('p', { class: 'note', style: 'margin-top:12px', text: 'Marked something paid by mistake? Open it from the Paid tab and tap Move back to unpaid.' })));
        add(goBtn, [icon('check'), 'Done']); goBtn.disabled = false; goBtn.onclick = function () { closePanel(); };
        refresh();
      }, function (err) { busy = false; paint(); toast(err.message, true); });
    }

    openPanel('Add screenshots', [uploadModes('pay', function () { openUpload(file ? [file] : []); }), input, $pick, $body], goBtn);
    if (startFile) setFile(startFile); else { paint(); setTimeout(function () { input.click(); }, 250); }
  }

  function segPick(options, get, set) {
    var seg = h('div', { class: 'seg' });
    (function paint() {
      clear(seg);
      options.forEach(function (o) {
        seg.appendChild(h('button', { class: get() === o[0] ? 'on' : '', onclick: function () { set(o[0]); paint(); } }, o[1]));
      });
    })();
    return seg;
  }

  // ------------------------------------------------------- settings
  function openSettings() {
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    openPanel('Settings', [
      h('div', { class: 'sect' }, h('h3', { text: 'Connected sheet' }),
        h('div', { class: 'kv' }, h('span', { text: 'Sheet' }), h('span', { text: cfg.sheet })),
        cfg.email ? h('div', { class: 'kv' }, h('span', { text: 'Google account' }), h('span', { text: cfg.email })) : null,
        h('div', { class: 'kv' }, h('span', { text: 'Last updated' }), h('span', { text: data && data.at ? ago(data.at) : 'Never' }))),
      standalone ? null : h('div', { class: 'sect' }, h('h3', { text: 'Install the app' }),
        installEvt ? h('button', { class: 'row-btn', onclick: doInstall }, icon('download'), 'Install Work Orders')
          : isIOS ? iosSteps()
          : h('p', { class: 'note', text: 'In Chrome, tap the menu (three dots), then Install app or Add to Home screen.' })),
      h('div', { class: 'sect' }, h('h3', { text: 'Theme' }), segPick([['gold', 'Nanoe Gold'], ['blue', 'Classic Blue']], accent,
        function (v) { save('wo.accent', v); applyTheme(); paintBar(); paintList(); })),
      h('div', { class: 'sect' }, h('h3', { text: 'Show earnings' }), segPick([['on', 'On'], ['off', 'Off']],
        function () { return load('wo.money', false) ? 'on' : 'off'; },
        function (v) { save('wo.money', v === 'on'); countedAt = 0; paintList(); }),
        h('p', { class: 'note', style: 'margin-top:10px', text: 'Shows your profit earned at the top of the Dashboard, from the pay you record on each job or from your pay sheets. Off keeps your pay private.' })),
      h('div', { class: 'sect' }, h('h3', { text: 'Swipe to mark paid' }), segPick([['on', 'On'], ['off', 'Off']],
        function () { return load('wo.swipe', true) ? 'on' : 'off'; },
        function (v) { save('wo.swipe', v === 'on'); paintList(); }),
        h('p', { class: 'note', style: 'margin-top:10px', text: 'Swipe an unpaid job to the right to mark it paid. You get a few seconds to Undo.' })),
      h('div', { class: 'sect' }, h('h3', { text: 'Appearance' }), (function () {
        var seg = h('div', { class: 'seg' });
        function paint() {
          clear(seg);
          [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].forEach(function (o) {
            seg.appendChild(h('button', { class: theme() === o[0] ? 'on' : '', onclick: function () {
              save('wo.theme', o[0]); applyTheme(); paint();
            } }, o[1]));
          });
        }
        paint();
        return seg;
      })(), h('p', { class: 'note', style: 'margin-top:10px', text: 'Dark uses true black, which saves battery on most newer phones. System follows your phone\'s setting.' })),
      h('div', { class: 'sect' }, h('h3', { text: 'This phone' }),
        h('button', { class: 'row-btn', onclick: function () { closePanel(); refresh(); } }, icon('refresh'), 'Refresh jobs'),
        h('button', { class: 'row-btn red', onclick: function () {
          confirmBox('Disconnect this phone?', 'You can connect again any time with the link from your sheet.', 'Disconnect', true)
            .then(function (ok) {
              if (!ok) return;
              cfg = null; data = null; save('wo.cfg', null); save('wo.jobs', null);
              closePanel(); renderConnect();
            });
        } }, icon('unlink'), 'Disconnect this phone')),
      h('p', { class: 'note', style: 'text-align:center', text: 'Your jobs stay in your own Google Sheet. This app only shows them.' }),
    ]);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installEvt = e;
    if ($list) paintList();
  });
  function doInstall() {
    if (!installEvt) return;
    installEvt.prompt();
    installEvt.userChoice.then(function () { installEvt = null; save('wo.installHint', true); if ($list) paintList(); });
  }

  // ------------------------------------------------------- shared from Android
  function takeShared() {
    if (!('caches' in window)) return Promise.resolve([]);
    return caches.open('wo-shared').then(function (cache) {
      return cache.keys().then(function (keys) {
        return Promise.all(keys.map(function (req) {
          return cache.match(req).then(function (res) {
            var name = decodeURIComponent(res.headers.get('X-Name') || 'shared.jpg');
            var type = res.headers.get('Content-Type') || 'image/jpeg';
            return res.blob().then(function (b) { cache.delete(req); return new File([b], name, { type: type }); });
          });
        }));
      });
    }).catch(function () { return []; });
  }

  // ------------------------------------------------------- start
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});

  var link = location.hash.indexOf('connect=') !== -1 ? parseConnect(location.hash) : null;
  var shared = /[?&]share=1/.test(location.search);
  if (link || shared) history.replaceState(null, '', location.pathname);

  // A connect link opened while the app is already on screen
  window.addEventListener('hashchange', function () {
    var c = location.hash.indexOf('connect=') !== -1 ? parseConnect(location.hash) : null;
    if (!c) return;
    history.replaceState(null, '', location.pathname);
    connect(c);
  });

  if (link) {
    renderConnect();
    connect(link);
  } else if (!cfg) {
    renderConnect();
    if (shared) toast('Connect your sheet first, then share the screenshots again.', true);
  } else {
    renderHome();
    if (shared) takeShared().then(function (files) { if (files.length) openUpload(files); });
    refresh();
  }
})();
