(function () {
  'use strict';
  var form = document.getElementById('write'), msg = form.querySelector('[data-msg]'), N = window.OppNest, el = form.elements;
  var story = Array.prototype.slice.call(form.querySelectorAll('[data-story]'));
  function val(n) { return el[n].value.trim(); }
  function safe(t) { return t.replace(/\{(?=[{%])/g, '{ '); }
  function q(t) { return JSON.stringify(safe(t.replace(/\s+/g, ' '))); }
  function slug(t) {
    t = t.replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[łŁ]/g, 'l');
    var s = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '') || 'post';
    var used = Array.prototype.map.call(document.querySelectorAll('tr[data-slug]'), function (r) { return r.dataset.slug; }).concat('write'), base = s, n = 2;
    while (used.indexOf(s) > -1) s = base + '-' + n++;
    return s;
  }
  function kind() { story.forEach(function (x) { x.hidden = val('kind') !== 'Success story'; }); }
  el.kind.addEventListener('change', kind); kind();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var is = val('kind') === 'Success story';
    var bad = !val('title') ? ['title', 'Add a title.'] : !val('summary') ? ['summary', 'Add a one-sentence summary.'] : !val('text') ? ['text', 'Write the text of the post.'] :
      is && !el.agreed.checked ? ['agreed', 'Publish a success story only if it is true and the person agreed. Tick the box to confirm.'] : null;
    msg.className = 'msg full';
    if (bad) { msg.textContent = bad[1]; el[bad[0]].focus(); return; }
    var n = new Date(), p = function (x) { return ('0' + x).slice(-2); };
    var out = ['---', 'title: ' + q(val('title')), 'kind: ' + q(val('kind'))];
    if (is && val('person')) out.push('person: ' + q(val('person')));
    out.push('posted: ' + n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()), 'summary: ' + q(val('summary')), '---', '', safe(val('text')).replace(/</g, '&lt;'), '');
    var text = out.join('\n');
    var base = 'https://github.com/' + form.dataset.repo + '/new/' + form.dataset.branch + '/_blog?filename=' + encodeURIComponent(slug(val('title')) + '.md');
    var url = base + '&value=' + encodeURIComponent(text);
    msg.className = 'msg ok full';
    if (url.length > 7000) { N.copy(text, 'Text copied'); url = base; msg.textContent = 'This one is long, so the text was copied for you. Paste it into the empty box on GitHub, then press Commit.'; }
    else msg.textContent = 'GitHub is open in a new tab. Press the green Commit button there to publish.';
    window.open(url, '_blank', 'noopener');
  });
})();
