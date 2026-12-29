/* כלי תצוגה קטנים. כל הטקסטים נכנסים כ-textNode, ולכן תוכן שמגיע מהגשות לא יכול להריץ קוד. */
function h(tag, attrs) {
  var el = document.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
  Object.keys(attrs || {}).forEach(function (k) {
    var v = attrs[k]; if (v === null || v === undefined || v === false) return;
    if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  });
  kids.forEach(function add(c) { if (Array.isArray(c)) c.forEach(add); else if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
  return el;
}
var UI = {
  toast: function (msg, err) { document.querySelectorAll('.toast').forEach(function (x) { x.remove(); }); var t = h('div', { class: 'toast' + (err ? ' err' : ''), role: err ? 'alert' : 'status' }, msg); document.body.append(t); setTimeout(function () { t.remove(); }, err ? 7000 : 3200); },
  busy: function (on) { var b = document.querySelector('.busy'); if (on && !b) document.body.append(h('div', { class: 'busy' })); if (!on && b) b.remove(); },
  fail: function (from, x) { // שגיאה בתוך חלון מוצגת בחלון עצמו, אחרת היא נסתרת מאחוריו
    var d = from.closest && from.closest('dialog'); if (!d || !d.open) return UI.toast(x.message, true);
    d.querySelectorAll('.derr').forEach(function (e) { e.remove(); }); var e = h('p', { class: 'derr note r', role: 'alert', tabindex: '-1' }, x.message); d.querySelector('.dfoot').before(e); e.scrollIntoView({ block: 'nearest' });
  },
  group: function (label, ctl) { ctl.setAttribute('aria-label', label); return h('div', { class: 'f' }, h('span', {}, label), ctl); },
  fill: function (form, v) { form.querySelectorAll('[name]').forEach(function (e) { if (!(e.name in v) || e.disabled) return; if (e.type === 'radio') e.checked = String(v[e.name]) === e.value; else if (e.type === 'checkbox') e.checked = (v[e.name] || []).indexOf(e.value) >= 0; else e.value = v[e.name]; }); },
  tabs: function (label, items, cur, pick, panel) { // לשוניות לפי תבנית הנגישות: חצים, Home ו-End
    var bar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label });
    items.forEach(function (t) { bar.append(h('button', { type: 'button', role: 'tab', id: 'tab-' + t[0], 'aria-controls': panel, 'aria-selected': String(t[0] === cur), tabindex: t[0] === cur ? '0' : '-1', onclick: function () { pick(t[0], true); } }, t[1])); });
    bar.addEventListener('keydown', function (e) { var i = items.findIndex(function (t) { return t[0] === cur; }), n = { ArrowLeft: i + 1, ArrowRight: i - 1, Home: 0, End: items.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); pick(items[(n + items.length) % items.length][0], true); });
    return bar;
  },
  btn: function (label, fn, cls, attrs) {
    return h('button', Object.assign({ type: 'button', class: 'btn ' + (cls || ''), onclick: function (e) { var b = e.currentTarget, r = fn(e); if (r && r.then) { b.disabled = true; r.catch(function (x) { UI.fail(b, x); }).then(function () { b.disabled = false; }); } } }, attrs || {}), label);
  },
  field: function (label, input, hint) { return h('label', { class: 'f' }, label, hint && h('small', {}, hint), input); },
  input: function (name, value, attrs) { return h('input', Object.assign({ name: name, value: value === undefined || value === null ? '' : value, autocomplete: 'off' }, attrs || {})); },
  area: function (name, value, attrs) { return h('textarea', Object.assign({ name: name, value: value || '', maxlength: 4000 }, attrs || {})); },
  select: function (name, opts, value, attrs) { return h('select', Object.assign({ name: name }, attrs || {}), opts.map(function (o) { var v = Array.isArray(o) ? o : [o, o]; return h('option', { value: v[0], selected: String(v[0]) === String(value === undefined || value === null ? '' : value) }, v[1]); })); },
  radios: function (name, opts, value, dis, inline) { return h('div', { class: 'opts' + (inline ? ' in' : ''), role: 'radiogroup' }, opts.map(function (o) { return h('label', {}, h('input', { type: 'radio', name: name, value: o, checked: o === value, disabled: dis }), o); })); },
  checks: function (name, opts, values, dis) { return h('div', { class: 'opts' }, opts.map(function (o) { var v = Array.isArray(o) ? o : [o, o]; return h('label', {}, h('input', { type: 'checkbox', name: name, value: v[0], checked: values.indexOf(v[0]) >= 0, disabled: dis }), v[1]); })); },
  read: function (form) { var o = {}; form.querySelectorAll('[name]').forEach(function (e) { if (e.type === 'radio') { if (!(e.name in o)) o[e.name] = ''; if (e.checked) o[e.name] = e.value; } else if (e.type === 'checkbox') { o[e.name] = o[e.name] || []; if (e.checked) o[e.name].push(e.value); } else o[e.name] = e.value; }); return o; },
  chip: function (t, c) { return h('span', { class: 'chip ' + (c || '') }, t); },
  dialog: function (title, body, foot) {
    var dirty = false, warned = false, d = h('dialog', { 'aria-label': title }, h('div', { class: 'stack' }, h('div', { class: 'row between' }, h('h2', {}, title), UI.btn('סגירה', function () { leave(); }, 't sm')), body, h('div', { class: 'row dfoot' }, foot || [])));
    function leave() { if (dirty && !warned) { warned = true; UI.fail(d.querySelector('.dfoot'), { message: 'יש שינויים שלא נשמרו. סגירה נוספת תמחק אותם.' }); return; } d.close(); }
    d.addEventListener('input', function () { dirty = true; warned = false; }); d.addEventListener('cancel', function (e) { if (dirty && !warned) { e.preventDefault(); leave(); } });
    d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal(); return d;
  },
  confirm: function (title, text, yes) { return new Promise(function (ok) { var done = false, d = UI.dialog(title, h('p', { style: 'white-space:pre-line' }, text), [UI.btn(yes, function () { done = true; d.close(); }, 'p'), UI.btn('ביטול', function () { d.close(); })]); d.addEventListener('close', function () { ok(done); }); }); },
  /* מריץ פעולה, ואם השרת מבקש אישור מפורש מציג את הסיבות ומריץ שוב */
  confirmable: async function (run, yes) { try { return await run(false); } catch (e) { if (e.code !== 'confirm') throw e; if (!await UI.confirm('כדאי לשים לב', e.message, yes)) return null; return run(true); } },
  money: function (v) { return v === null || v === undefined || v === '' ? 'לא צוין' : '\u2067' + Number(v).toLocaleString('en-US') + ' ₪\u2069'; },
  date: function (v) { if (!v) return ''; var m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d:\d\d))?/); return m ? Number(m[3]) + '.' + Number(m[2]) + '.' + m[1] + (m[4] ? ' בשעה ' + m[4] : '') : v; },
  score: function (v) { return v === null || v === undefined || v === '' ? '–' : String(v); },
  save: async function (name, blob) { // בתצוגה מקדימה של Claude ההורדה עוברת דרך המארח; באתר עצמו זו הורדה רגילה
    var host = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (host) return host.save({ filename: name, data: blob });
    var url = URL.createObjectURL(blob); h('a', { href: url, download: name }).click(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  },
  script: function (src) { UI._s = UI._s || {}; return UI._s[src] = UI._s[src] || new Promise(function (ok, no) { var s = h('script', { src: src, onload: ok, onerror: function () { delete UI._s[src]; no(new Error('טעינת רכיב נכשלה. בדקו את החיבור לאינטרנט.')); } }); document.head.append(s); }); }
};
