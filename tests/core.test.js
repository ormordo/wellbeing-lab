// הרצה: node --test tests/core.test.js
const test = require('node:test'), assert = require('node:assert');
const Core = require('../apps-script/Core.js');
function world() {
  const T = {}, cache = {}, mails = [], cal = []; let n = 0, tick = 0; Object.keys(Core.SCHEMA).forEach(t => T[t] = []);
  const row = (t, r) => Object.fromEntries(Core.SCHEMA[t][1].map(([k]) => [k, r[k] == null ? '' : String(r[k])]));
  const P = { now: () => { const q = ++tick; return '2027-01-01 10:' + String(Math.floor(q / 60)).padStart(2, '0') + ':' + String(q % 60).padStart(2, '0'); }, addHours: () => '2027-01-04 10:00:00', isFuture: d => d > '2027-01-01', uuid: () => 'u' + (++n) + 'abcdefgh', hash: (s, p) => s + '#' + p, siteUrl: () => 'https://x/', owner: () => 'a@x.org', error: e => { throw e; },
    cache: { get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } },
    db: { all: t => T[t].map(r => ({ ...r })), where: (t, k, v) => T[t].filter(r => r[k] === v).map(r => ({ ...r })), put: (t, r) => { const i = T[t].findIndex(x => x.id === r.id); i < 0 ? T[t].push(row(t, r)) : T[t][i] = row(t, r); }, del: (t, id) => { T[t] = T[t].filter(r => r.id !== id); }, append: (t, r) => T[t].push(row(t, r)), appendMany: (t, l) => l.forEach(r => T[t].push(row(t, r))) },
    mail: m => mails.push(m), calendar: { send: o => { cal.push(o); return o.eventId || 'ev1'; }, cancel: id => cal.push({ cancel: id }) }, drive: { name: id => id.startsWith('A') ? 'טופס - מגיש.pdf' : 'אחר.pdf', read: () => ({}) } };
  const core = Core.create(P), call = (action, payload, token) => core.handle({ action, payload, token }), ok = (...a) => { const r = call(...a); assert.ok(r.ok, a[0] + ': ' + r.error); return r.data; }, no = (re, ...a) => { const r = call(...a); assert.equal(r.ok, false, a[0] + ' should fail'); assert.match(r.error, re); return r; };
  const link = core.firstAdmin('מנהל', 'a@x.org'), admin = ok('setPassword', { invite: link.split('/').pop(), password: 'longpass1' }).token;
  const user = (name, role, district, perm) => ok('saveUser', { name, email: name + '@x.org', role, district, perm }, admin).id;
  const natLogin = (id, name) => { ok('inviteUser', { id }, admin); return ok('setPassword', { invite: mails.at(-1).body.match(/set-password\/(\S+)/)[1], password: 'longpass1' }).token; };
  const sub = (name, district, eligibility = 'זכאית') => ok('saveSubmission', { name, org: 'בי"ס', district, eligibility, email: 's@x.org', phone: '050', amount: 9000 }, admin).id;
  return { T, mails, cal, call, ok, no, admin, user, natLogin, sub, link };
}
const full = (v) => { const o = {}; Object.keys(Core.DQ).forEach(k => o[k] = Math.round(Core.DQ[k] * v)); return { ...o, conflict: 'לא', council: 'לא', mithabrim: 'לא רלוונטי', reco: Core.ENUM.dReco[0], reason: 'כי' }; };
test('משקלי הטפסים מסתכמים ב-100', () => { for (const q of [Core.DQ, Core.NQ]) assert.equal(Object.values(q).reduce((a, b) => a + b), 100); });
test('התהליך המלא: מחוז, זימון, ארצית, החלטה, הודעה', () => {
  const w = world(), { ok, no, admin } = w, d1 = w.user('d1', 'district', 'צפון', 'approve'), d2 = w.user('d2', 'district', 'צפון', 'edit'); w.user('d3', 'district', 'מרכז', 'approve');
  ok('setDistrictPassword', { district: 'צפון', password: 'north1234' }, admin); ok('setDistrictPassword', { district: 'מרכז', password: 'center123' }, admin);
  const ids = ['א', 'ב', 'ג', 'ד'].map(n => w.sub(n, 'צפון')); w.sub('לא זכאית', 'צפון', 'לא זכאית'); const other = w.sub('זר', 'מרכז');
  no(/שגויה/, 'loginDistrict', { district: 'צפון', password: 'center123' });
  assert.equal(ok('loginDistrict', { district: 'צפון', password: 'north1234' }).members.length, 2);
  const A = ok('loginDistrict', { district: 'צפון', password: 'north1234', memberId: d1 }).token, B = ok('loginDistrict', { district: 'צפון', password: 'north1234', memberId: d2 }).token;
  assert.equal(ok('list', {}, A).subs.length, 5); no(/הרשאה/, 'submission', { id: other }, A); no(/EFL/, 'saveUser', {}, A); no(/EFL/, 'report', { ids }, A);
  assert.equal(ok('submission', { id: ids[0] }, A).sub.phone, '');
  const tm = w.user('tm', 'admin'), E2 = w.natLogin(tm), V = w.user('dv', 'district', 'צפון', 'view'), VT = ok('loginDistrict', { district: 'צפון', password: 'north1234', memberId: V }).token;
  const rate = (id, v, t, x) => ok('saveScore', { id, ...full(v), submit: true, ...x }, t).eval, row = (id, t) => ok('list', {}, t).subs.find(x => x.id === id), picks = (l, x, t = admin) => ['savePicks', { district: 'צפון', picks: l, approve: true, ...x }, t];
  no(/לא תקין/, 'saveScore', { id: ids[0], q1: 11 }, A); no(/בכל השאלות/, 'saveScore', { id: ids[0], ...full(1), q9: '', submit: true }, A); no(/קשר ליוזמה/, 'saveScore', { id: ids[0], ...full(1), conflict: '', submit: true }, A); no(/צפייה בלבד/, 'saveScore', { id: ids[0], q1: 1 }, VT); no(/הרשאה/, 'saveScore', { id: other, q1: 1 }, A);
  ok('saveScore', { id: ids[0], q1: 5 }, A); ok('saveScore', { id: ids[0], q1: 5 }, B); assert.equal(no(/עודכן/, 'saveScore', { id: ids[0], q1: 6 }, A).code, 'conflict');
  assert.equal(Number(rate(ids[0], 1, A, { version: 1 }).total), 100); no(/כבר נשלח/, 'saveScore', { id: ids[0], version: 2, q1: 1 }, A);
  let x = row(ids[0], A); assert.equal(x.written, null); assert.equal(x.d, 100); assert.equal(x.dn, 1); assert.equal(x.dm, 2); assert.equal(x.em, 1); // צד אחד לא מספיק
  no(/חסר דירוג של צוות EFL/, ...picks([ids[0]]));
  assert.equal(ok('submission', { id: ids[0] }, B).districtEval, null); assert.equal(ok('submission', { id: ids[0] }, B).scoresAll, undefined); assert.equal(row(ids[0], B).written, null); assert.equal(row(ids[0], B).scores, undefined); assert.equal(ok('submission', { id: ids[0] }, admin).districtEval, null);
  const eT = Number(rate(ids[0], .5, admin).total); assert.equal(row(ids[0], A).written, Math.round((100 + eT) / 2 * 10) / 10); assert.equal(row(ids[0], A).bigGap, true); assert.equal(row(ids[0], B).written, null); assert.equal(row(ids[0], E2).e, eT); // מספיק אחד מצוות EFL
  const bT = Number(rate(ids[0], .8, B, { version: 1 }).total); assert.equal(row(ids[0], B).written, Math.round(((100 + bT) / 2 + eT) / 2 * 10) / 10); // ממוצע המחוז מול EFL, 50/50
  ok('reopen', { what: 'score', id: ids[0] + '|' + d2 }, admin); ok('reopen', { what: 'score', id: ids[0] + '|' + w.T.users[0].id }, admin); rate(ids[0], 1, admin, { version: 2 }); assert.equal(row(ids[0], A).written, 100);
  no(/קשר ליוזמה/, 'saveScore', { id: ids[1], conflict: 'לא', abstain: true }, B); ok('saveScore', { id: ids[1], conflict: 'כן', abstain: true }, B); assert.equal(row(ids[1], B).dm, 1);
  [.9, .8, .5].forEach((v, i) => { rate(ids[i + 1], v, A); rate(ids[i + 1], v, i ? E2 : admin); });
  no(/בורר הסופי/, ...picks(ids.slice(0, 3), {}, A)); no(/בורר הסופי/, ...picks(ids.slice(0, 3), {}, E2)); assert.equal(no(/עוד לא סיימו לדרג: d2/, ...picks(ids.slice(0, 3))).code, 'confirm');
  no(/נימוק/, ...picks([ids[0], ids[1], ids[3]], { confirm: true })); ok('savePicks', { district: 'צפון', picks: [ids[3]] }, admin); assert.equal(row(ids[3], admin).picked, false);
  const pend = w.sub('בבדיקה', 'צפון', 'בבדיקה'); no(/זכאות לכל/, ...picks(ids.slice(0, 3), { confirm: true })); no(/למה היוזמה/, 'setEligibility', { id: pend, eligibility: 'לא זכאית' }, admin); no(/EFL/, 'setEligibility', { id: pend, eligibility: 'זכאית' }, A); ok('setEligibility', { id: pend, eligibility: 'לא זכאית', reason: 'הוגשה באיחור' }, admin); ok(...picks(ids.slice(0, 3), { confirm: true })); no(/כבר אושרו/, 'savePicks', { district: 'צפון', picks: ids.slice(0, 3) }, admin); no(/הדירוג נסגר/, 'saveScore', { id: ids[0], q1: 1 }, B); assert.equal(row(ids[0], B).written, 100);
  const n1 = w.user('n1', 'national', '', 'approve'), n2 = w.user('n2', 'national', '', 'edit'), N1 = w.natLogin(n1), N2 = w.natLogin(n2);
  assert.equal(ok('submission', { id: ids[0] }, N2).mine, null); assert.equal(row(other, N2).written, null); no(/לא הוקצתה/, 'saveNationalEval', { id: ids[0], n1: 1 }, N2); no(/עדת המחוז/, 'saveScore', { id: other, q1: 1 }, N2);
  const iv = { id: ids[0], date: '2027-02-01', time: '10:00', duration: 30, link: 'https://meet/x', members: [n1, n2], send: true };
  no(/https/, 'saveInterview', { ...iv, link: 'http://x' }, admin); no(/עבר/, 'saveInterview', { ...iv, date: '2026-01-01' }, admin); no(/קישור/, 'saveInterview', { ...iv, link: '' }, admin); no(/EFL/, 'saveInterview', iv, N1);
  ok('saveInterview', iv, admin); assert.deepEqual(w.cal[0].guests, ['n1@x.org', 'n2@x.org']); assert.match(w.cal[0].description, /https:\/\/meet\/x/); assert.match(w.cal[0].description, new RegExp('#/submission/' + ids[0]));
  ok('saveInterview', { ...iv, time: '11:00' }, admin); assert.equal(w.cal[1].eventId, 'ev1');
  const seen = ok('submission', { id: ids[0] }, N2); assert.equal(Number(seen.districtEval.total), 100); assert.equal(seen.nationalEvals, undefined); assert.equal(seen.summary.final, undefined);
  const ev = { id: ids[0], conflict: 'לא', n1: 20, n2: 20, n3: 20, n4: 20, reco: Core.ENUM.nReco[0], reason: 'טוב' };
  no(/דוגמה/, 'saveNationalEval', { ...ev, submit: true, bonusBasis: [Core.ENUM.bonusBasis[0]] }, N2); ok('saveNationalEval', { ...ev, submit: true }, N2); no(/כבר נשלחה/, 'saveNationalEval', ev, N2);
  const dec = { id: ids[0], bonus1: 3, bonus2: 1, bonus3: 0, bonusReason: 'שותפים', decision: 'מענק', amount: 8000 };
  no(/בורר הסופי/, 'saveDecision', { ...dec, approve: true }, N1); no(/בורר הסופי/, 'saveDecision', { ...dec, approve: true }, E2); let r = ok('saveDecision', dec, N1); assert.equal(r.calc.final, 99); assert.equal(r.calc.provisional, true);
  no(/עודכנה/, 'saveDecision', dec, admin); dec.version = 1; assert.equal(no(/הושלמו 1 מתוך 2/, 'saveDecision', { ...dec, approve: true }, admin).code, 'confirm'); dec.version = Number(w.T.decisions[0].version);
  no(/קשר/, 'saveNationalEval', { id: ids[0], conflict: 'לא', abstain: true }, N1); ok('saveNationalEval', { id: ids[0], conflict: 'כן', abstain: true }, N1);
  let m = ok('draftMessage', { id: ids[0], type: 'זכייה' }, admin); assert.match(m.body, /8,000/); no(/אחרי אישור/, 'saveMessage', { ...m, send: true }, admin);
  no(/בין/, 'saveDecision', { ...dec, amount: 12000, approve: true }, admin); r = ok('saveDecision', { ...dec, approve: true, version: Number(w.T.decisions[0].version) }, admin); assert.equal(r.calc.provisional, false); assert.equal(Number(r.decision.finalScore), 99);
  assert.match(r.decision.committee, /^מענק, 8000 ש"ח \(n1/); assert.equal(r.decision.approvedBy, 'מנהל'); no(/השתנתה אחרי/, 'saveMessage', { ...m, send: true }, admin); m = ok('draftMessage', { id: ids[0], type: 'זכייה' }, admin); const wrong = ok('draftMessage', { id: ids[0], type: 'אי־בחירה' }, admin); no(/לא מתאים/, 'saveMessage', { ...wrong, send: true }, admin);
  no(/פתחו קודם את ההחלטה/, 'reopen', { what: 'national', id: ids[0] + '|' + n2 }, admin);
  const before = w.mails.length; ok('saveMessage', { ...m, send: true }, admin); assert.equal(w.mails.length, before + 1); no(/נשלחה/, 'saveMessage', { ...m, send: true }, admin);
  ok('cancelInterview', { id: ids[0] }, admin); assert.equal(w.cal.at(-1).cancel, 'ev1'); assert.equal(ok('report', { ids }, admin).length, 4);
  no(/בורר הסופי/, 'reopen', { what: 'decision', id: ids[0] }, E2); no(/לערוך את הפרטים/, 'saveUser', { id: w.T.users[0].id, name: 'x', email: 'a@x.org', role: 'admin' }, E2); no(/בקובץ ההגדרות/, 'saveUser', { id: w.T.users[0].id, name: 'x', email: 'new@x.org', role: 'admin' }, admin); no(/שמורה לבורר/, 'saveUser', { name: 'x', email: 'a@x.org', role: 'district', district: 'צפון', perm: 'edit' }, E2);
  ok('reopen', { what: 'decision', id: ids[0] }, admin); no(/המלצות/, 'reopen', { what: 'score', id: ids[0] + '|' + d1 }, admin); no(/בורר הסופי/, 'reopen', { what: 'picks', id: 'צפון' }, E2); ok('reopen', { what: 'picks', id: 'צפון' }, admin); ok('reopen', { what: 'score', id: ids[0] + '|' + d1 }, admin);
});
test('כניסה: נעילה, קישור חד פעמי וביטול הרשאה מיידי', () => {
  const w = world(); w.no(/אינו תקף/, 'setPassword', { invite: w.link.split('/').pop(), password: 'another12' });
  for (let i = 0; i < 8; i++) w.no(/שגויים/, 'login', { email: 'a@x.org', password: 'bad' }); w.no(/יותר מדי/, 'login', { email: 'a@x.org', password: 'longpass1' });
  const id = w.user('n', 'national', '', 'edit'), t = w.natLogin(id); w.ok('list', {}, t); w.ok('saveUser', { id, name: 'n', email: 'n@x.org', role: 'national', perm: 'edit', active: false }, w.admin); w.no(/אינו פעיל/, 'list', {}, t); w.no(/לא מוכרת/, 'constructor', {}, w.admin); w.no(/פג תוקף/, 'list', {}, 'x');
});
test('ייבוא חוזר לא דורס, וקובצי Drive מתחברים לתמלול', () => {
  const w = world(), data = { submissions: [{ id: 'q1', name: 'x', org: 'y', district: 'דרום' }], gaps: [{ id: 'g1', submissionId: 'q1', type: 'אחר', text: 't', status: 'פתוח' }], fields: [{ id: 'f1', submissionId: 'q1', section: 'א', label: 'טלפון', value: '050' }], documents: [{ id: 'd1', submissionId: 'q1', kind: 'א', name: 'טופס - מגיש.pdf', text: 'א'.repeat(50000), textStatus: 'מלא' }, { id: 'd2', submissionId: 'q1', kind: 'א', driveId: 'A'.repeat(30) }, { id: 'd3', submissionId: 'q1', kind: 'ב', driveId: 'B'.repeat(30) }] };
  w.ok('importData', data, w.admin); assert.deepEqual(w.ok('importData', data, w.admin), { submissions: 0, gaps: 0, documents: 0, fields: 0, skipped: 1 }); assert.equal(w.ok('linkDrive', {}, w.admin).linked, 2); assert.equal(w.ok('importData', data, w.admin).documents, 0); assert.equal(w.T.documents.length, 2);
  const d = w.ok('submission', { id: 'q1' }, w.admin).documents; assert.equal(d.length, 2); assert.ok(d[0].hasFile); assert.equal(w.ok('texts', { id: 'q1' }, w.admin).d1.length, 50000); assert.equal(w.ok('submission', { id: 'q1' }, w.admin).fields[0].value, '050');
});
test('תקציב, פניות להשלמה, יום ראיונות ותזכורות', () => {
  const w = world(), { ok, no, admin, T } = w, F = '2027-02-01', d1 = w.user('d1', 'district', 'צפון', 'approve'), n1 = w.user('n1', 'national', '', 'edit'); w.user('n2', 'national', '', 'edit'); ok('setDistrictPassword', { district: 'צפון', password: 'north1234' }, admin); const A = ok('loginDistrict', { district: 'צפון', password: 'north1234', memberId: d1 }).token, N = w.natLogin(n1);
  const ids = ['א', 'ב', 'ג'].map(n => w.sub(n, 'צפון')); assert.ok(ok('list', {}, admin).missing.some(x => x.district === 'צפון' && x.items.length === 3)); assert.equal(ok('remind', { users: [d1] }, admin).sent, 1); assert.match(w.mails.at(-1).body, /• א/);
  ids.forEach(id => [A, admin].forEach(t => ok('saveScore', { id, ...full(1), submit: true }, t))); ok('savePicks', { district: 'צפון', picks: ids, approve: true }, admin);
  const day = { date: F, duration: 30, link: 'https://m/1', members: [n1], items: [{ id: ids[0], time: '10:00' }, { id: ids[1], time: '10:20' }] }; no(/חפיפה/, 'saveSchedule', day, admin); day.items[1].time = '10:40'; assert.equal(ok('saveSchedule', day, admin).sent, 2); assert.equal(w.cal.length, 2);
  assert.equal(no(/התנגשות/, 'saveInterview', { id: ids[2], date: F, time: '10:15', duration: 30, link: 'https://m/1', members: [n1], send: true }, admin).code, 'confirm'); ok('saveInterview', { id: ids[2], date: F, time: '12:00', duration: 30, link: 'https://m/1', members: [n1], send: true }, admin);
  const ev = { conflict: 'לא', n1: 20, n2: 20, n3: 20, n4: 20, reco: Core.ENUM.nReco[0], reason: 'טוב', submit: true }; ids.forEach(id => ok('saveNationalEval', { ...ev, id }, N));
  const dec = (id, amount) => ({ id, decision: 'מענק', amount, approve: true, confirm: true }); ok('saveDecision', dec(ids[0], 10000), admin); ok('saveDecision', dec(ids[1], 9000), admin); no(/חורג מהתקציב/, 'saveDecision', dec(ids[2], 3001), admin); ok('saveDecision', { ...dec(ids[2], 3000), version: Number(T.decisions.find(x => x.id === ids[2]).version) }, admin); assert.equal(ok('list', {}, admin).granted, 22000);
  const L = ok('list', {}, admin).subs; assert.ok(L.every(x => x.expected === 'זכייה')); const made = ok('draftMany', { ids, type: 'auto' }, admin).made; assert.equal(made.length, 3); assert.equal(ok('draftMany', { ids, type: 'auto' }, admin).made.length, 0); assert.equal(ok('sendMany', { ids: made }, admin).done, 0); assert.equal(ok('approveMany', { ids: made }, admin).done, 3); assert.equal(ok('sendMany', { ids: made }, admin).done, 3); assert.ok(ok('list', {}, admin).subs.every(x => !x.expected));
  const p = w.sub('חדשה', 'דרום', 'בבדיקה'), g = ok('saveGap', { submissionId: p, type: 'מסמך חסר', text: 'חסר נספח ב', status: 'פתוח' }, admin); no(/תאריך יעד/, 'draftMessage', { id: p, type: 'פנייה להשלמות', gaps: [g.id] }, admin); const m = ok('draftMessage', { id: p, type: 'פנייה להשלמות', gaps: [g.id], due: '2027-01-10' }, admin); assert.match(m.body, /1\. חסר נספח ב/); ok('saveMessage', { ...m, send: true }, admin); assert.equal(T.gaps[0].due, '2027-01-10'); assert.ok(T.gaps[0].askedAt);
  const e = { id: p, date: F, time: '15:00', duration: 30, link: 'https://m/2', members: [n1], send: true }; assert.equal(no(/בבדיקה/, 'saveInterview', e, admin).code, 'confirm'); ok('saveInterview', { ...e, confirm: true }, admin); const st = () => ok('list', {}, admin).subs.find(x => x.id === p).applicant; assert.equal(st(), 'מעבר לשלב הארצי');
  let k = ok('draftMessage', { id: p, type: st() }, admin); ok('saveMessage', { ...k, send: true }, admin); assert.equal(st(), ''); ok('saveInterview', { ...e, time: '16:00', confirm: true }, admin); assert.equal(st(), 'עדכון מועד הריאיון'); ok('cancelInterview', { id: p }, admin); assert.equal(st(), 'ביטול הריאיון'); assert.ok(!T.assignments.some(a => a.submissionId === p));
});
test('החלפת סיסמת מחוז מנתקת כניסות קיימות', () => {
  const w = world(), d = w.user('d', 'district', 'צפון', 'edit'); w.ok('setDistrictPassword', { district: 'צפון', password: 'north1234' }, w.admin); const t = w.ok('loginDistrict', { district: 'צפון', password: 'north1234', memberId: d }).token; w.ok('list', {}, t); w.ok('setDistrictPassword', { district: 'צפון', password: 'north5678' }, w.admin); w.no(/הוחלפה/, 'list', {}, t);
});
