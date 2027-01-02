// Sample documents: locked on the owner's device, opened on the visitor's device.
// A .locked file = "OPPNEST1" + 16 bytes salt + 12 bytes iv + AES-256-GCM data. The key comes from the password (PBKDF2).
(function () {
  'use strict';
  var MAGIC = 'OPPNEST1', ROUNDS = 600000, MAX = 20 * 1048576;
  var KINDS = ['CV', 'Cover letter', 'Motivation letter', 'Research proposal', 'Recommendation letter', 'Email to a professor', 'Other'];
  var TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
  var enc = new TextEncoder(), dec = new TextDecoder(), C = window.crypto, N = window.OppNest;
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function clean(p) { return p.normalize('NFKC').trim(); }
  async function key(p, salt) {
    var k = await C.subtle.importKey('raw', enc.encode(clean(p)), 'PBKDF2', false, ['deriveKey']);
    return C.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: ROUNDS }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  function join(parts) {
    var n = parts.reduce(function (a, p) { return a + p.length; }, 0), out = new Uint8Array(n), at = 0;
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  async function lock(docs, p) {
    var head = enc.encode(JSON.stringify(docs.map(function (d) { return { title: d.title, kind: d.kind, note: d.note, file: d.file, size: d.data.length }; })));
    var len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length);
    var plain = join([len, head].concat(docs.map(function (d) { return d.data; })));
    var salt = C.getRandomValues(new Uint8Array(16)), iv = C.getRandomValues(new Uint8Array(12));
    var box = await C.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await key(p, salt), plain);
    return join([enc.encode(MAGIC), salt, iv, new Uint8Array(box)]);
  }
  async function unlock(bytes, p) {
    if (dec.decode(bytes.subarray(0, 8)) !== MAGIC) throw new Error('format');
    var plain;
    try { plain = new Uint8Array(await C.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(24, 36) }, await key(p, bytes.subarray(8, 24)), bytes.subarray(36))); }
    catch (e) { throw new Error('password'); }
    var n = new DataView(plain.buffer).getUint32(0), at = 4 + n;
    return JSON.parse(dec.decode(plain.subarray(4, at))).map(function (d) { d.data = plain.slice(at, at += d.size); return d; });
  }
  async function get(url) {
    var r = await fetch(encodeURI(url), { cache: 'no-cache' });
    if (!r.ok) throw new Error('network');
    return new Uint8Array(await r.arrayBuffer());
  }
  function why(e) {
    return e.message === 'password' ? "That password doesn't work. Check capital letters and try again." :
      e.message === 'format' ? 'The locked file is damaged. Please tell us.' : 'The documents could not be loaded. Check your connection and try again.';
  }
  function make(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }
  function size(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function ext(f) { return (/\.([a-z0-9]+)$/i.exec(f) || ['', ''])[1].toLowerCase(); }
  function save(data, name, type) {
    var a = make('a'), u = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-show]'); if (!b) return;
    var i = $('input', b.parentNode), on = i.type === 'password';
    i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on);
  });
  async function busy(form, text, job) {
    var b = $('button.btn:not([type=button])', form), m = $('[data-msg]', form), was = b.textContent;
    m.textContent = ''; b.disabled = true; b.textContent = text;
    try { await job(); } catch (e) { m.textContent = e.say || why(e); }
    b.disabled = false; b.textContent = was;
  }

  // The visitor's page
  var page = $('[data-vault]'), form = $('[data-unlock]');
  if (page && form) (function () {
    var open = $('[data-open]'), list = $('[data-docs]'), pw = $('#pw'), urls = [];
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(form, 'Opening…', async function () {
        var docs = await unlock(await get(page.dataset.vault), pw.value);
        show(docs); pw.value = ''; form.hidden = true; open.hidden = false; $('[data-count]').focus();
      });
    });
    function show(docs) {
      list.textContent = '';
      $('[data-count]').textContent = docs.length + (docs.length === 1 ? ' document' : ' documents');
      KINDS.forEach(function (k) {
        var some = docs.filter(function (d) { return (KINDS.indexOf(d.kind) > -1 ? d.kind : 'Other') === k; });
        if (!some.length) return;
        list.appendChild(make('h2', k, 'group'));
        some.forEach(function (d) {
          var row = make('article', '', 'doc'), text = make('div'), acts = make('div', '', 'row'), t = TYPES[ext(d.file)];
          text.appendChild(make('h3', d.title));
          if (d.note) text.appendChild(make('p', d.note));
          text.appendChild(make('p', ext(d.file).toUpperCase() + ', ' + size(d.data.length), 'facts'));
          if (t) {
            var a = make('a', 'Open', 'btn'); a.href = URL.createObjectURL(new Blob([d.data], { type: t })); urls.push(a.href);
            a.target = '_blank'; a.setAttribute('aria-label', 'Open ' + d.title); acts.appendChild(a);
          }
          var b = make('button', 'Download', 'btn alt'); b.type = 'button'; b.setAttribute('aria-label', 'Download ' + d.title);
          b.addEventListener('click', function () { save(d.data, d.file, t); });
          acts.appendChild(b); row.appendChild(text); row.appendChild(acts); list.appendChild(row);
        });
      });
    }
    $('[data-lock]').addEventListener('click', function () {
      urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = [];
      list.textContent = ''; open.hidden = true; form.hidden = false; pw.focus();
    });
  })();

  // The owner's page
  var man = $('[data-manage]');
  if (man) (function () {
    var docs = [], load = $('[data-load]'), mk = $('[data-make]'), rows = $('[data-rows]'), nw = $('#new'), next = $('[data-next]'), dirty = false;
    function stale() { dirty = docs.length > 0; next.hidden = true; }
    function total() { return docs.reduce(function (a, d) { return a + d.data.length; }, 0); }
    function field(d, name, label, el) {
      var l = make('label', label); el.value = d[name]; el.addEventListener('input', function () { d[name] = el.value; stale(); }); l.appendChild(el); return l;
    }
    function draw() {
      rows.textContent = '';
      docs.forEach(function (d) {
        var r = make('div', '', 'docedit'), s = make('select'), x = make('button', 'Remove', 'btn alt');
        KINDS.forEach(function (k) { s.add(new Option(k, k)); });
        x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + d.title);
        x.addEventListener('click', function () { docs.splice(docs.indexOf(d), 1); stale(); draw(); });
        r.appendChild(field(d, 'title', 'Title', make('input')));
        r.appendChild(field(d, 'kind', 'Type', s));
        r.appendChild(field(d, 'note', 'Short note (optional)', make('input')));
        r.appendChild(make('p', d.file + ', ' + size(d.data.length), 'facts')); r.appendChild(x); rows.appendChild(r);
      });
      $('[data-size]').textContent = docs.length ? docs.length + (docs.length === 1 ? ' document, ' : ' documents, ') + size(total()) + ' of 20 MB' : '';
    }
    function guess(f) {
      f = f.toLowerCase().replace(/[_-]+/g, ' ');
      return /cover/.test(f) ? 'Cover letter' : /motivation|statement|\bsop\b/.test(f) ? 'Motivation letter' : /proposal/.test(f) ? 'Research proposal' :
        /recommend|reference/.test(f) ? 'Recommendation letter' : /e ?mail/.test(f) ? 'Email to a professor' : /\bcv\b|resume|curriculum/.test(f) ? 'CV' : 'Other';
    }
    if (load) {
      load.addEventListener('submit', function (e) {
        e.preventDefault();
        busy(load, 'Opening…', async function () { docs = await unlock(await get(man.dataset.manage), $('#old').value); nw.value = clean($('#old').value); load.hidden = true; mk.hidden = false; draw(); });
      });
      $('[data-fresh]').addEventListener('click', function () { load.hidden = true; mk.hidden = false; });
    }
    var input = $('#files'), drop = $('[data-drop]'), added = $('[data-added]');
    function tell(text, good) { added.className = good ? 'msg ok' : 'msg'; added.textContent = text; }
    async function add(files) {
      var all = Array.prototype.slice.call(files), ok = 0, bad = [];
      if (!all.length) return;
      tell('Reading your files…', true);
      for (var i = 0; i < all.length; i++) {
        var f = all[i], t = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        try {
          if (ext(f.name) === 'locked') throw new Error('this file is already locked');
          if (f.size > MAX) throw new Error('it is bigger than 20 MB');
          var data = new Uint8Array(await f.arrayBuffer());
          if (!data.length) throw new Error('the file is empty');
          docs.push({ title: t.charAt(0).toUpperCase() + t.slice(1), kind: guess(f.name), note: '', file: f.name, data: data }); ok++;
        } catch (e) { bad.push(f.name + ' was not added: ' + (/^(this|it|the) /.test(e.message) ? e.message : 'it could not be read. If it is in iCloud or Google Drive, download it to this device first') + '.'); }
      }
      input.value = ''; $('[data-msg]', mk).textContent = ''; stale(); draw();
      tell((ok ? ok + (ok === 1 ? ' document' : ' documents') + ' added. Check the title and type below. ' : '') + bad.join(' '), !bad.length);
    }
    $('[data-pick]').addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () { add(input.files); });
    ['dragover', 'drop'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }); });
    ['dragenter', 'dragover'].forEach(function (n) { drop.addEventListener(n, function () { drop.classList.add('on'); }); });
    ['dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, function () { drop.classList.remove('on'); }); });
    drop.addEventListener('drop', function (e) { add(e.dataTransfer.files); });
    nw.addEventListener('input', stale);
    $('[data-gen]').addEventListener('click', function () {
      var abc = 'abcdefghjkmnpqrstuvwxyz23456789', out = '', b = new Uint8Array(1);
      while (out.replace(/-/g, '').length < 16) { C.getRandomValues(b); if (b[0] >= 248) continue; if (/(^|-)[^-]{4}$/.test(out)) out += '-'; out += abc[b[0] % 31]; }
      nw.value = out; stale();
    });
    $('[data-copypw]').addEventListener('click', function () { if (nw.value) N.copy(clean(nw.value), 'Password copied'); });
    mk.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(mk, 'Locking…', async function () {
        function stop(t) { var x = new Error(t); x.say = t; throw x; }
        var p = clean(nw.value);
        next.hidden = true;
        if (!docs.length) { tell('Add your files here first.'); drop.scrollIntoView({ block: 'center' }); stop('There are no documents yet. Add your files in the box at the top first.'); };
        if (docs.some(function (d) { return !d.title.trim(); })) stop('Every document needs a title.');
        if (total() > MAX) stop('The documents are more than 20 MB together. Remove one or make the files smaller.');
        if (p.length < 12) stop('Use at least 12 characters, or press "Make one for me".');
        var out = await lock(docs, p), back = await unlock(out, p);
        if (back.length !== docs.length) stop('Something went wrong. Please try again.');
        var name = 'samples-' + new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-') + '.locked';
        save(out, name); dirty = false;
        $('[data-name]').textContent = name; $('[data-go]').href = man.dataset.upload; next.hidden = false;
      });
    });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  })();
})();
