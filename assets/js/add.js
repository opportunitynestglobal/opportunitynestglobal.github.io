(function () {
  'use strict';
  var form = document.getElementById('add'), msg = form.querySelector('[data-msg]'), N = window.OppNest;
  var rows = Array.prototype.slice.call(document.querySelectorAll('tr[data-slug]'));
  var words = { closed: 'Closed', soon: 'Closing soon', open: 'Open', rolling: 'Open all year', upcoming: 'Opens later' };
  rows.forEach(function (r) { r.querySelector('[data-status]').textContent = words[N.status(r.dataset.opens, r.dataset.deadline).state]; });

  function val(n) { return form.elements[n].value.trim(); }
  function lines(n) { return val(n).split('\n').map(function (l) { return l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim(); }).filter(Boolean); }
  function levels() { return Array.prototype.slice.call(form.querySelectorAll('[name=level]:checked')).map(function (c) { return c.value; }); }
  function safe(t) { return t.replace(/\{(?=[{%])/g, '{ '); }
  function q(t) { return JSON.stringify(safe(t.replace(/\s+/g, ' '))); }
  function slug(t) {
    t = t.replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[łŁ]/g, 'l');
    var s = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '') || 'opportunity';
    var used = rows.map(function (r) { return r.dataset.slug; }), base = s, n = 2;
    while (used.indexOf(s) > -1) s = base + '-' + n++;
    return s;
  }
  function check() {
    var must = { title: 'Add a title.', organisation: 'Add the organisation.', country: 'Add the country.', apply_url: 'Add the official link.', summary: 'Add a one-sentence summary.' };
    for (var k in must) if (!val(k)) return [k, must[k]];
    if (!/^https?:\/\/[^\s"<>]+\.[^\s"<>]+$/i.test(val('apply_url'))) return ['apply_url', 'The official link must be a full web address starting with https://'];
    if (val('opens') && val('deadline') && val('opens') > val('deadline')) return ['deadline', 'The deadline is before the opening date.'];
    if (val('deadline') && N.status('', val('deadline')).state === 'closed') return ['deadline', 'That deadline has already passed. Check the year.'];
    return null;
  }
  function fail(e) { msg.className = 'msg full'; msg.textContent = e[1]; form.elements[e[0]].focus(); }
  function file() {
    var n = new Date(), p = function (x) { return ('0' + x).slice(-2); }, out = ['---'];
    out.push('title: ' + q(val('title')), 'type_of: ' + val('type_of'), 'organisation: ' + q(val('organisation')), 'country: ' + q(val('country')));
    if (levels().length) out.push('level: ' + JSON.stringify(levels()));
    out.push('funding: ' + q(val('funding')));
    if (val('eligible')) out.push('eligible: ' + q(val('eligible')));
    if (val('opens')) out.push('opens: ' + val('opens'));
    if (val('deadline')) out.push('deadline: ' + val('deadline'));
    if (val('deadline_note')) out.push('deadline_note: ' + q(val('deadline_note')));
    out.push('posted: ' + n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()), 'apply_url: ' + q(val('apply_url')), 'summary: ' + q(val('summary')), '---', '');
    [['get', 'What you get', 0], ['who', 'Who can apply', 0], ['how', 'How to apply', 1]].forEach(function (s) {
      var l = lines(s[0]); if (!l.length) return;
      out.push('## ' + s[1], '');
      l.forEach(function (x, i) { out.push((s[2] ? (i + 1) + '. ' : '- ') + safe(x).replace(/</g, '&lt;')); });
      out.push('');
    });
    return out.join('\n');
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = check(); if (bad) return fail(bad);
    var name = slug(val('title')) + '.md', text = file();
    var base = 'https://github.com/' + form.dataset.repo + '/new/' + form.dataset.branch + '/_opportunities?filename=' + encodeURIComponent(name);
    var url = base + '&value=' + encodeURIComponent(text);
    msg.className = 'msg ok full';
    if (url.length > 7000) { N.copy(text, 'Text copied'); url = base; msg.textContent = 'This one is long, so the text was copied for you. Paste it into the empty box on GitHub, then press Commit.'; }
    else msg.textContent = 'GitHub is open in a new tab. Press the green Commit button there to publish.';
    window.open(url, '_blank', 'noopener');
  });
  form.querySelector('[data-caption]').addEventListener('click', function () {
    var bad = check(); if (bad) return fail(bad);
    msg.textContent = '';
    var d = val('deadline'), date = d ? new Date(N.day(d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
    var get = lines('get').slice(0, 5), t = val('type_of');
    var c = [val('title'), '', val('summary'), '', '📍 ' + val('country'), '💰 ' + val('funding')];
    if (levels().length) c.push('🎓 ' + levels().join(', '));
    if (val('eligible')) c.push('🌍 ' + val('eligible'));
    c.push('⏰ ' + (date ? 'Deadline: ' + date + (val('deadline_note') ? ', ' + val('deadline_note') : '') : 'No fixed deadline'));
    if (get.length) c.push('', 'What you get:', get.map(function (x) { return '✅ ' + x; }).join('\n'));
    c.push('', 'Full details and the official link are on our website (link in bio).', '', '#' + t + 's #studyabroad #opportunities #' + val('country').normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase());
    N.copy(c.join('\n'), 'Caption copied');
  });
})();
