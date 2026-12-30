(function () {
  'use strict';
  var DAY = 864e5, SOON = 7, PAGE = 30;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Dates: "2027-01-21" is that calendar day on the visitor's device.
  function day(s) {
    var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || '');
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : null;
  }
  function today() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  function fmt(t, o) { o = o || { day: 'numeric', month: 'short', year: 'numeric' }; o.timeZone = 'UTC'; return new Date(t).toLocaleDateString('en-GB', o); }

  // The one rule that decides where an opportunity belongs.
  function status(opens, deadline) {
    var t = today(), o = day(opens), d = day(deadline);
    if (d !== null && d < t) return { state: 'closed', d: d };
    if (o !== null && o > t) return { state: 'upcoming', o: o, d: d };
    if (d === null) return { state: 'rolling' };
    var left = Math.round((d - t) / DAY);
    return { state: left <= SOON ? 'soon' : 'open', left: left, d: d };
  }
  window.OppNest = { status: status, day: day };

  function stub(el, s) {
    var big, label, small = '', word = false;
    if (s.state === 'closed') { big = 'Closed'; word = true; label = ''; small = fmt(s.d); }
    else if (s.state === 'upcoming') { big = fmt(s.o, { day: 'numeric', month: 'short' }); word = true; label = 'opens'; small = s.d ? 'until ' + fmt(s.d) : ''; }
    else if (s.state === 'rolling') { big = 'Open'; word = true; label = 'no fixed deadline'; }
    else if (s.left === 0) { big = 'Today'; word = true; label = 'last day'; small = fmt(s.d); }
    else { big = String(s.left); label = s.left === 1 ? 'day left' : 'days left'; small = fmt(s.d); }
    el.textContent = '';
    [['b', big], ['span', label], ['small', small]].forEach(function (x) {
      if (!x[1]) return;
      var n = document.createElement(x[0]); n.textContent = x[1];
      if (x[0] === 'b' && word) n.className = 'word';
      el.appendChild(n);
    });
  }

  var toastTimer;
  function toast(m) { var t = $('.toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  window.OppNest.toast = toast;
  function copy(text, done) {
    function old() { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); toast(ok ? done : 'Copying was blocked by your browser'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(done); }, old); else old();
  }
  window.OppNest.copy = copy;

  // Saved list
  var saved = [];
  function load() { try { var v = JSON.parse(localStorage.getItem('oppnest-saved')); saved = Array.isArray(v) ? v : []; } catch (e) {} }
  function paintSaved() {
    var c = $('[data-saved-count]'); if (c) c.textContent = saved.length || '';
    $$('[data-save]').forEach(function (b) { var on = saved.indexOf(b.dataset.save) > -1; b.setAttribute('aria-pressed', on); if (!b.classList.contains('save')) b.textContent = on ? 'Saved' : 'Save'; });
  }
  load();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-save]'); if (!b) return;
    load();
    var i = saved.indexOf(b.dataset.save), kept = true;
    if (i > -1) saved.splice(i, 1); else saved.push(b.dataset.save);
    try { localStorage.setItem('oppnest-saved', JSON.stringify(saved)); } catch (x) { kept = false; }
    paintSaved(); toast(!kept ? 'Your browser is blocking saved items' : i > -1 ? 'Removed from saved' : 'Saved in this browser');
    if (board && board.dataset.board === 'saved') draw();
  });

  // Every ticket on the page
  var items = $$('.ticket').map(function (el) {
    var s = status(el.dataset.opens, el.dataset.deadline);
    el.dataset.state = s.state; stub($('[data-stub]', el), s);
    return { el: el, s: s, d: el.dataset, text: norm(el.querySelector('.ticket-main').textContent + ' ' + (el.dataset.words || '')) };
  });
  function norm(t) { t = t.toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t; }

  // Boards: open, closed, saved
  var board = $('[data-board]'), limit = PAGE, draw = function () {};
  if (board) (function () {
    var kind = board.dataset.board, list = $('.list', board), q = $('#q');
    var params = new URLSearchParams(location.search);
    var f = { type: '', country: '', level: '', funding: '', sort: 'deadline', q: '' };
    var pool = items.filter(function (i) { return kind === 'saved' || (kind === 'closed') === (i.s.state === 'closed'); });

    $$('[data-filter]', board).forEach(function (sel) {
      var key = sel.dataset.filter, seen = {};
      pool.forEach(function (i) { (i.d[key] || '').split('|').forEach(function (v) { if (v) seen[v] = 1; }); });
      Object.keys(seen).sort().forEach(function (v) { sel.add(new Option(v, v)); });
      sel.addEventListener('change', function () { f[key] = sel.value; limit = PAGE; draw(true); });
    });
    var sort = $('[data-sort]', board);
    if (sort) sort.addEventListener('change', function () { f.sort = sort.value; draw(true); });
    if (kind === 'open') Object.keys(f).forEach(function (k) { if (params.get(k)) f[k] = params.get(k); });

    function sync() {
      $$('[data-filter]', board).forEach(function (s) { s.value = f[s.dataset.filter]; if (s.selectedIndex < 0) { f[s.dataset.filter] = ''; s.value = ''; } });
      if (sort) { sort.value = f.sort; if (sort.selectedIndex < 0) { f.sort = 'deadline'; sort.value = 'deadline'; } }
      if (q && q.value !== f.q) q.value = f.q;
    }
    function fits(i, skipType) {
      return (skipType || !f.type || i.d.type.split(' ').indexOf(f.type) > -1) && (!f.country || i.d.country === f.country) &&
        (!f.level || i.d.level.split('|').indexOf(f.level) > -1) && (!f.funding || i.d.funding === f.funding) &&
        norm(f.q).split(/\s+/).every(function (w) { return !w || i.text.indexOf(w) > -1; });
    }
    var order = { soon: 0, open: 1, rolling: 2, upcoming: 3, closed: 4 };
    var names = { soon: 'Closing within 7 days', open: 'Open now', rolling: 'Open all year', upcoming: 'Opening soon', closed: 'Closed' };
    function cmp(a, b) {
      if (f.sort === 'newest' && kind === 'open') return b.d.posted < a.d.posted ? -1 : b.d.posted > a.d.posted ? 1 : 0;
      return order[a.s.state] - order[b.s.state] || (a.s.state === 'closed' ? b.s.d - a.s.d : a.s.state === 'upcoming' ? a.s.o - b.s.o : (a.s.d || 0) - (b.s.d || 0));
    }
    draw = function (push) {
      sync();
      var hit = pool.filter(function (i) { return kind === 'saved' ? saved.indexOf(i.d.id) > -1 : fits(i); }).sort(cmp);
      list.textContent = '';
      var last = '', heads = kind !== 'closed' && f.sort === 'deadline';
      hit.slice(0, limit).forEach(function (i) {
        if (heads && i.s.state !== last) { last = i.s.state; var h = document.createElement('h2'); h.className = 'group'; h.textContent = names[last]; list.appendChild(h); }
        list.appendChild(i.el);
      });
      list.classList.add('ready');
      $('[data-count]', board).textContent = hit.length ? hit.length + (hit.length === 1 ? ' opportunity' : ' opportunities') : '';
      $('[data-empty]', board).hidden = hit.length > 0;
      $('[data-more]', board).hidden = hit.length <= limit;
      $$('.types button', board).forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.type === f.type);
        b.hidden = !!b.dataset.type && b.dataset.type !== f.type && !pool.some(function (i) { return i.d.type.split(' ').indexOf(b.dataset.type) > -1; });
        $('span', b).textContent = pool.filter(function (i) { return fits(i, true) && (!b.dataset.type || i.d.type.split(' ').indexOf(b.dataset.type) > -1); }).length;
      });
      if (push && kind === 'open') {
        var p = new URLSearchParams();
        Object.keys(f).forEach(function (k) { if (f[k] && !(k === 'sort' && f[k] === 'deadline')) p.set(k, f[k]); });
        var s = p.toString();
        try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); } catch (e) {}
      }
      paintSaved();
    };
    $$('.types button', board).forEach(function (b) { b.addEventListener('click', function () { f.type = b.dataset.type; limit = PAGE; draw(true); }); });
    $('[data-more]', board).addEventListener('click', function () { limit += PAGE; draw(); });
    var clear = $('[data-clear]', board);
    if (clear) clear.addEventListener('click', function () { f = { type: '', country: '', level: '', funding: '', sort: 'deadline', q: '' }; limit = PAGE; draw(true); });
    if (q) {
      q.addEventListener('input', function () { f.q = q.value; limit = PAGE; draw(true); });
      $('[data-search]').addEventListener('submit', function (e) { e.preventDefault(); board.scrollIntoView(); q.blur(); });
    }
    draw();
  })();

  // Single opportunity
  var post = $('[data-post]');
  if (post) (function () {
    var d = post.dataset, s = status(d.opens, d.deadline), pass = $('.pass'), apply = $('[data-apply]'), ics = $('[data-ics]');
    pass.dataset.state = s.state; stub($('[data-stub]', pass), s);
    if (s.state === 'closed') {
      var n = $('[data-closed-note]'); n.hidden = false;
      n.textContent = 'This closed on ' + fmt(s.d, { day: 'numeric', month: 'long', year: 'numeric' }) + '. The details below are kept so you can prepare in case it opens again.';
      apply.textContent = 'Check for the next round';
      if (ics) ics.hidden = true;
      var c = $('.crumb a'); c.textContent = 'All closed opportunities'; c.href = c.href.replace(/\/?$/, '/closed/');
    }
    var shown = 0;
    items.sort(function (a, b) { return (a.s.d || Infinity) - (b.s.d || Infinity) || 0; }).forEach(function (i) {
      var ok = i.s.state !== 'closed' && shown < 3; i.el.hidden = !ok; if (ok) { shown++; i.el.parentNode.appendChild(i.el); }
    });
    $('[data-similar]').hidden = !shown;
    var link = $('link[rel=canonical]').href;
    $('[data-copy]').addEventListener('click', function () { copy(link, 'Link copied'); });
    if (ics) ics.addEventListener('click', function () {
      function esc(t) { return t.replace(/[\\;,]/g, '\\$&'); }
      function ymd(t) { return new Date(t).toISOString().slice(0, 10).replace(/-/g, ''); }
      var body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OpportunityNest//EN', 'BEGIN:VEVENT', 'UID:' + d.id + '@opportunitynest',
        'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + ymd(s.d), 'DTEND;VALUE=DATE:' + ymd(s.d + DAY),
        'SUMMARY:' + esc('Deadline: ' + d.title), 'DESCRIPTION:' + esc((d.note ? d.note + '. ' : '') + link), 'URL:' + link,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Deadline in 3 days', 'TRIGGER:-P3D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = d.id + '.ics'; document.body.appendChild(a); a.click(); a.remove();
      toast('Calendar file downloaded');
    });
  })();
  paintSaved();
})();
