/* מצב הדגמה: אותה לוגיקת שרת בדיוק (apps-script/Core.js), עם מסד נתונים בזיכרון הדפדפן ונתונים בדויים. */
window.LabDemo = (function () {
  var T = {}, cache = {}, outbox = [], n = 0;
  Object.keys(LabCore.SCHEMA).forEach(function (t) { T[t] = []; });
  function pad(x) { return ('0' + x).slice(-2); }
  function stamp(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function row(t, r) { var o = {}; LabCore.SCHEMA[t][1].forEach(function (c) { var v = r[c[0]]; o[c[0]] = v === undefined || v === null ? '' : String(v); }); return o; }
  var P = {
    now: function () { return stamp(new Date()); }, addHours: function (h) { return stamp(new Date(Date.now() + h * 36e5)); },
    isFuture: function (d, t) { return d + ' ' + t > stamp(new Date()).slice(0, 16); },
    uuid: function () { return (++n).toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12); },
    hash: function (s, p) { return 'demo|' + s + '|' + p; },
    owner: function () { return 'admin@example.org'; },
    siteUrl: function () { return location.href.split('#')[0]; },
    cache: { get: function (k) { return cache[k] || null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } },
    db: {
      all: function (t) { return T[t].map(function (r) { return Object.assign({}, r); }); },
      where: function (t, k, v) { return T[t].filter(function (r) { return r[k] === v; }).map(function (r) { return Object.assign({}, r); }); },
      put: function (t, r) { var i = T[t].findIndex(function (x) { return x.id === r.id; }); if (i < 0) T[t].push(row(t, r)); else T[t][i] = row(t, r); },
      del: function (t, id) { T[t] = T[t].filter(function (r) { return r.id !== id; }); },
      append: function (t, r) { T[t].push(row(t, r)); }, appendMany: function (t, l) { l.forEach(function (r) { T[t].push(row(t, r)); }); }
    },
    mail: function (m) { outbox.push(Object.assign({ kind: 'דואר' }, m)); },
    calendar: { send: function (o) { outbox.push({ kind: o.eventId ? 'עדכון זימון' : 'זימון יומן', to: o.guests.join(', '), subject: o.title + ' · ' + o.date + ' ' + o.time, body: o.description }); return o.eventId || P.uuid(); }, cancel: function () { outbox.push({ kind: 'ביטול זימון', to: '', subject: 'הריאיון בוטל', body: '' }); } },
    drive: { name: function () { return 'מסמך לדוגמה'; }, read: function () { return { name: 'מסמך לדוגמה.txt', mime: 'text/plain;charset=utf-8', data: btoa(unescape(encodeURIComponent('\ufeffזהו קובץ לדוגמה. במערכת האמיתית ייפתח כאן מסמך המקור מ-Drive.'))) }; } },
    error: function (e) { console.error(e); }
  };
  function seed() {
    var U = [['a1', 'אורי לדוגמה', 'admin@example.org', 'admin', '', 'approve'], ['a2', 'ענת לדוגמה', 'team@example.org', 'admin', '', 'approve'], ['d1', 'נועה לדוגמה', 'noa@example.org', 'district', 'צפון', 'approve'], ['d2', 'סמיר לדוגמה', 'samir@example.org', 'district', 'צפון', 'edit'], ['d3', 'יעל לדוגמה', 'yael@example.org', 'district', 'מרכז', 'approve'], ['n1', 'דנה לדוגמה', 'dana@example.org', 'national', '', 'approve'], ['n2', 'אמיר לדוגמה', 'amir@example.org', 'national', '', 'edit'], ['n3', 'רונה לדוגמה', 'rona@example.org', 'national', '', 'edit']];
    U.forEach(function (u) { P.db.put('users', { id: u[0], name: u[1], email: u[2], role: u[3], district: u[4], perm: u[5], active: 'כן', salt: 'x', hash: P.hash('x', 'demo1234') }); });
    LabCore.DISTRICTS.forEach(function (d) { P.db.put('districts', { id: d, salt: 'x', hash: P.hash('x', 'demo1234') }); });
    var X = [
      ['s1', 'ספסל לשניים', 'תיכון הדגמה א׳', 'צפון', 8000, 'תלמידי י׳ מקימים בחצר פינות ישיבה שמזמינות שיחה בין שכבות, ומפעילים בהן מפגש שבועי בהנחיית נוער.', 'כן', 'זכאית', [9, 4, 3, 5, 3, 3, 4, 13, 8, 7, 8, 8, 4]],
      ['s2', 'רדיו השכונה', 'מרכז נוער הדגמה', 'צפון', 9500, 'קבוצת נוער מפיקה תוכנית רדיו שבועית עם ותיקי השכונה, לומדת לראיין ומשדרת סיפורים מקומיים.', 'לא', 'זכאית', [8, 5, 3, 5, 4, 3, 5, 12, 9, 8, 7, 7, 4]],
      ['s3', 'גינה של כולם', 'חטיבת הדגמה ב׳', 'צפון', 6200, 'תלמידים, הורים ושכנים מקימים גינה קהילתית ומטפלים בה בתורנות.', 'לא', 'זכאית', [7, 3, 4, 4, 2, 2, 3, 9, 8, 7, 7, 6, 4]],
      ['s4', 'שקט, מקשיבים', 'תיכון הדגמה ג׳', 'צפון', 4800, 'סדנאות הקשבה בהובלת מועצת התלמידים לקראת דיוני כיתה.', 'כן', 'זכאית', [6, 3, 3, 4, 3, 3, 4, 8, 5, 5, 6, 5, 3]],
      ['s5', 'במה פתוחה', 'תיכון הדגמה ד׳', 'מרכז', 7000, 'ערבי במה חודשיים שתלמידים מפיקים, עם מקום ליצירה מכל סוג.', 'לא ברור מההגשה', 'בבדיקה', null],
      ['s6', 'מטבח משותף', 'בית ספר הדגמה ה׳', 'מרכז', 10000, 'תלמידים ומשפחות מבשלים יחד ומתעדים מתכונים וסיפורים.', 'לא', 'זכאית', null],
      ['s7', 'יד ביד בהפסקה', 'חטיבת הדגמה ו׳', 'דרום', 5500, 'חונכות בין שכבות בהפסקות, בהובלת צוות תלמידים.', 'כן', 'זכאית', null]];
    X.forEach(function (x) {
      P.db.put('submissions', { id: x[0], name: x[1], org: x[2], district: x[3], amount: x[4], description: x[5], council: x[6], eligibility: x[7], track: LabCore.ENUM.track[x[0] === 's3' ? 1 : 0], audience: 'תלמידי ט׳–י״ב', orgType: 'בית ספר', contact: 'איש קשר לדוגמה', role: 'רכזת חברתית', phone: '050-0000000', email: 'school@example.org', submittedAt: '2026-12-15 10:00:00', precheck: 'נתוני הדגמה בלבד.' });
      P.db.put('documents', { id: x[0] + 'a', submissionId: x[0], kind: 'נספח א - טופס הגשה', name: 'נספח א.pdf', driveId: 'demo', textStatus: 'מלא' });
      P.db.put('texts', { id: x[0] + 'a', submissionId: x[0], text: 'שם היוזמה: ' + x[1] + '\nשם הגוף: ' + x[2] + '\n\nהצורך המקומי:\n' + x[5] + '\n\nסכום מבוקש: ' + x[4] + ' ש"ח' });
      [['1. מגיש היוזמה', 'שם איש/אשת הקשר', 'איש קשר לדוגמה'], ['2. פרטי הגוף', 'שם הגוף', x[2]], ['4. הצורך המקומי', 'הצורך', x[5]], ['6. היוזמה', 'שם התוכנית', x[1]], ['6. היוזמה', 'תיאור היוזמה', x[5]], ['7. המשכיות', 'מי יחליף את מוביל/ת היוזמה', 'לא מולא'], ['8. תקציב', 'חומרים וציוד', Math.round(x[4] * .6) + ' ₪'], ['8. תקציב', 'הנחיה', Math.round(x[4] * .4) + ' ₪'], ['8. תקציב', 'סכום מבוקש', x[4] + ' ₪']].forEach(function (f, i) { P.db.put('formFields', { id: x[0] + 'f' + i, submissionId: x[0], section: f[0], label: f[1], value: f[2] }); });
      P.db.put('documents', { id: x[0] + 'b', submissionId: x[0], kind: 'תוכנית עבודה', name: 'תוכנית עבודה.pdf', driveId: 'demo', textStatus: 'חלקי לבדיקה' });
      P.db.put('texts', { id: x[0] + 'b', submissionId: x[0], text: 'ינואר: הקמת צוות מוביל\nפברואר: תכנון\nמרץ–מאי: הפעלה ומשוב\nאחראית: [לא קריא]' });
      if (x[8]) [['d1', 'נועה לדוגמה', 'מחוז', 0], ['a1', 'אורי לדוגמה', 'EFL', x[0] === 's3' ? -2 : 0]].forEach(function (u) {
        var r = { id: x[0] + '|' + u[0], submissionId: x[0], district: x[3], userId: u[0], userName: u[1], side: u[2], status: 'submitted', conflict: 'לא', council: x[6], councilValid: x[6] === 'כן' ? 'כן' : '', mithabrim: x[6] === 'כן' ? 'חלקית' : 'לא רלוונטי', reco: LabCore.ENUM.dReco[0], reason: 'צורך ברור, ובני הנוער מובילים חלק ממשי מהעבודה.', askNational: u[2] === 'מחוז' ? 'מי ימשיך את הפעילות בשנה הבאה?' : '', submittedAt: P.now(), version: 2 }, t = 0; Object.keys(LabCore.DQ).forEach(function (k, i) { r[k] = Math.max(0, x[8][i] + u[3]); t += r[k]; }); r.total = t; P.db.put('scores', r);
      });
    });
    [['s1', 'מסמך חסר', 'חסר אישור מהמועצה המחוזית.', 'פתוח'], ['s2', 'שאלה למגישים', 'מי אחראי לציוד ההקלטה?', 'הושלם'], ['s5', 'סתירה בין מסמכים', 'בטופס סומן "מועצה" ובתוכנית העבודה מופיע צוות בית הספר.', 'דורש החלטה'], ['s6', 'מסמך חסר', 'נספח ב הוגש ללא חותמת.', 'פתוח']].forEach(function (g, i) { P.db.put('gaps', { id: 'g' + i, submissionId: g[0], type: g[1], text: g[2], status: g[3], updatedAt: P.now() }); });
    P.db.put('districtPicks', { id: 'צפון', status: 'approved', picks: 's2,s1,s3', names: 'רדיו השכונה | ספסל לשניים | גינה של כולם', approvedBy: 'אורי לדוגמה', approvedAt: P.now() });
    ['n1', 'n2', 'n3'].forEach(function (u) { ['s1', 's2'].forEach(function (s) { P.db.put('assignments', { id: s + '|' + u, submissionId: s, userId: u }); }); });
    [['n1', 'דנה לדוגמה', [22, 19, 20, 21]], ['n2', 'אמיר לדוגמה', [20, 18, 21, 19]]].forEach(function (e) { P.db.put('nationalEvals', { id: 's2|' + e[0], submissionId: 's2', userId: e[0], userName: e[1], status: 'submitted', conflict: 'לא', n1: e[2][0], n2: e[2][1], n3: e[2][2], n4: e[2][3], total: e[2][0] + e[2][1] + e[2][2] + e[2][3], reco: LabCore.ENUM.nReco[0], reason: 'הצוות הציג דוגמאות ברורות. כדאי לבדוק את זמינות הציוד.', bonusBasis: LabCore.ENUM.bonusBasis[0], bonusEvidence: 'שותפות פעילה עם מועדון הוותיקים.', submittedAt: P.now() }); });
  }
  seed();
  var core = LabCore.create(P);
  return { call: function (req) { return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(JSON.stringify(core.handle(JSON.parse(JSON.stringify(req)))))); }, 120); }); }, outbox: outbox, tables: T,
    logins: [['EFL, בורר סופי', { action: 'login', payload: { email: 'admin@example.org', password: 'demo1234' } }], ['EFL, צוות', { action: 'login', payload: { email: 'team@example.org', password: 'demo1234' } }], ['ועדה מחוזית, צפון', { action: 'loginDistrict', payload: { district: 'צפון', password: 'demo1234', memberId: 'd1' } }], ['ועדה מחוזית, מרכז', { action: 'loginDistrict', payload: { district: 'מרכז', password: 'demo1234', memberId: 'd3' } }], ['ועדה ארצית, יו״ר', { action: 'login', payload: { email: 'dana@example.org', password: 'demo1234' } }], ['ועדה ארצית, חברה', { action: 'login', payload: { email: 'rona@example.org', password: 'demo1234' } }]] };
})();
