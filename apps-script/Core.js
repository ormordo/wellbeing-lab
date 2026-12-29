/**
 * Core.js – כל הלוגיקה של המערכת (הרשאות, שמירה, ניקוד, הודעות).
 * הקובץ אינו תלוי ב-Google: הוא מקבל אובייקט platform. ב-Apps Script הפלטפורמה היא Platform.js,
 * ובמצב הדגמה בדפדפן היא js/demo.js. כך אותו קוד בדיוק נבדק ורץ בשני המקומות.
 */
var LabCore = (function () {
  'use strict';

  var CONFIG = {
    budgetTotal: 22000, grantMin: 1500, grantMax: 10000, threshold: 60, picksPerDistrict: 3,
    weightWritten: 0.75, weightInterview: 0.25, inviteHours: 72, sessionSeconds: 21600,
    weightDistrict: 0.5, weightEfl: 0.5, bigGap: 15, maxLoginFails: 8, lockSeconds: 900, maxResets: 3, resetSeconds: 3600, minPassword: 8
  };
  var DISTRICTS = ['דרום', 'התיישבותי', 'חיפה', 'חרדי', 'ירושלים', 'מרכז', 'צפון', 'תל אביב'];
  var DQ = { q1: 10, q2a: 5, q2b: 5, q2c: 5, q3a: 5, q3b: 5, q3c: 5, q4: 15, q5: 10, q6: 10, q7: 10, q8: 10, q9: 5 };
  var NQ = { n1: 25, n2: 25, n3: 25, n4: 25 };
  var ENUM = {
    eligibility: ['בבדיקה', 'זכאית', 'לא זכאית'],
    gapStatus: ['פתוח', 'הושלם', 'דורש החלטה'],
    gapType: ['מסמך חסר', 'סתירה בין מסמכים', 'שאלה למגישים', 'אחר'],
    council: ['כן', 'לא', 'לא ברור מההגשה'],
    track: ['מסלול א׳: תלמידים ובני נוער', 'מסלול ב׳: אנשי חינוך'],
    councilValid: ['כן', 'לא', 'טרם אומת'],
    mithabrim: ['כן', 'חלקית', 'לא', 'לא ברור מההגשה', 'לא רלוונטי'],
    dReco: ['להמליץ על מעבר לשלב הארצי', 'להמליץ בכפוף לבירור', 'לא להמליץ'],
    nReco: ['להמליץ על מענק', 'להמליץ על מענק בתנאים', 'רשימת המתנה', 'לא להמליץ'],
    decision: ['מענק', 'מענק בכפוף לתנאים', 'רשימת המתנה', 'אי־המלצה'],
    bonusBasis: ['שיתוף פעולה קהילתי בפועל', 'שילוב משמעותי של קבוצות שונות', 'אפשרות מבוססת להרחיב את היוזמה', 'לא ראיתי בסיס לבונוס'],
    msgType: ['פנייה להשלמות', 'אי־עמידה בתנאי הסף', 'מעבר לשלב הארצי', 'אי־מעבר', 'עדכון מועד הריאיון', 'ביטול הריאיון', 'זכייה', 'זכייה בכפוף להתאמות', 'רשימת המתנה', 'אי־בחירה'],
    role: ['admin', 'district', 'national'],
    perm: ['view', 'edit', 'approve']
  };

  /* מבנה הגיליון: שם פנימי -> [לשונית, [[שדה, כותרת]...]] */
  var S = {
    submissions: ['הגשות', [['id', 'מזהה'], ['name', 'שם היוזמה'], ['org', 'בית ספר / מסגרת'], ['district', 'מחוז'], ['orgType', 'סוג הגוף'], ['orgNo', 'מספר גוף'], ['address', 'כתובת'], ['audience', 'קהל היעד'], ['amount', 'סכום מבוקש'], ['description', 'תיאור היוזמה'], ['contact', 'איש קשר'], ['role', 'תפקיד'], ['phone', 'טלפון'], ['email', 'דוא"ל'], ['submittedAt', 'מועד הגשה'], ['council', 'מועצה (בדיקה מקדימה)'], ['precheck', 'סיכום בדיקה מקדימה'], ['eligibility', 'זכאות'], ['eligReason', 'נימוק זכאות'], ['track', 'מסלול'], ['updatedAt', 'עודכן']]],
    gaps: ['פערים', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['type', 'סוג'], ['text', 'פירוט'], ['status', 'סטטוס'], ['note', 'מענה / הערה'], ['askedAt', 'נשלחה פנייה'], ['due', 'תאריך יעד'], ['updatedBy', 'עודכן בידי'], ['updatedAt', 'עודכן']]],
    documents: ['מסמכים', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['kind', 'סוג מסמך'], ['name', 'שם קובץ'], ['driveId', 'מזהה Drive'], ['textStatus', 'מצב תמלול']]],
    texts: ['תמלולים', [['id', 'מזהה מסמך'], ['submissionId', 'מזהה יוזמה'], ['text', 'תמלול'], ['text2', 'תמלול (המשך)']]],
    formFields: ['שדות הטפסים', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['section', 'חלק בטופס'], ['label', 'שדה'], ['value', 'מה נכתב']]],
    scores: ['דירוגים אישיים', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['district', 'מחוז'], ['userId', 'מזהה מדרג'], ['userName', 'מי דירג/ה'], ['side', 'מטעם'], ['status', 'סטטוס'], ['conflict', 'קשר ליוזמה'], ['council', 'מטעם מועצה'], ['councilValid', 'מועצה תקינה'], ['mithabrim', 'מיישמת מתחברים'], ['councilCheck', 'לבירור (מועצה)'], ['q1', '1 צורך'], ['q2a', '2א תרומה'], ['q2b', '2ב גוף-רגש-מחשבה'], ['q2c', '2ג קשר'], ['q3a', '3א מגוון פנימי'], ['q3b', '3ב מקום לדרכים'], ['q3c', '3ג יכולת'], ['q4', '4 הובלת נוער'], ['q5', '5 קהילה'], ['q6', '6 המשכיות'], ['q7', '7 ישימות'], ['q8', '8 השפעה'], ['q9', '9 תקציב'], ['total', 'ציון'], ['reco', 'המלצה'], ['reason', 'נימוק'], ['askNational', 'לבירור בארצית'], ['updatedAt', 'עודכן'], ['submittedAt', 'נשלח'], ['version', 'גרסה'], ['editor', 'עורך']]],
    districtPicks: ['המלצות מחוזיות', [['id', 'מחוז'], ['status', 'סטטוס'], ['picks', 'מזהי יוזמות'], ['names', 'יוזמות מומלצות'], ['rationale', 'נימוק לשינוי סדר'], ['approvedBy', 'אושר בידי'], ['approvedAt', 'אושר']]],
    nationalEvals: ['הערכות ארציות', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['userId', 'מזהה חבר ועדה'], ['userName', 'חבר/ת ועדה'], ['status', 'סטטוס'], ['conflict', 'קשר ליוזמה'], ['n1', '1 שינוי וצורך'], ['n2', '2 ביצוע'], ['n3', '3 שלומות'], ['n4', '4 נוער ומדידה'], ['total', 'ציון'], ['reco', 'המלצה'], ['reason', 'נימוק'], ['bonusBasis', 'בסיס לבונוס'], ['bonusEvidence', 'דוגמה לבונוס'], ['condition', 'תנאי'], ['updatedAt', 'עודכן'], ['submittedAt', 'נשלח']]],
    interviews: ['ראיונות', [['id', 'מזהה יוזמה'], ['date', 'תאריך'], ['time', 'שעה'], ['duration', 'משך (דקות)'], ['link', 'קישור'], ['location', 'מקום'], ['notes', 'הנחיות'], ['members', 'הרכב (מזהים)'], ['memberNames', 'הרכב'], ['status', 'סטטוס'], ['eventId', 'מזהה אירוע'], ['sentBy', 'נשלח בידי'], ['sentAt', 'נשלח']]],
    decisions: ['החלטות', [['id', 'מזהה יוזמה'], ['bonus1', 'בונוס קהילה'], ['bonus2', 'בונוס שילוב'], ['bonus3', 'בונוס הרחבה'], ['bonusReason', 'נימוק בונוס'], ['balance', 'עדיפות ואיזון'], ['decision', 'החלטה'], ['amount', 'סכום מענק'], ['conditions', 'תנאים'], ['status', 'סטטוס'], ['finalScore', 'ציון סופי באישור'], ['updatedBy', 'עודכן בידי'], ['updatedAt', 'עודכן'], ['approvedBy', 'אושר בידי'], ['approvedAt', 'אושר'], ['version', 'גרסה'], ['editor', 'עורך'], ['committee', 'המלצת הוועדה הארצית']]],
    messages: ['הודעות', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['type', 'סוג'], ['to', 'נמען'], ['subject', 'נושא'], ['body', 'תוכן'], ['status', 'סטטוס'], ['gapIds', 'פערים'], ['due', 'תאריך יעד'], ['updatedBy', 'עודכן בידי'], ['updatedAt', 'עודכן'], ['sentAt', 'נשלח']]],
    users: ['משתמשים', [['id', 'מזהה'], ['name', 'שם'], ['email', 'דוא"ל'], ['role', 'תפקיד'], ['district', 'מחוז'], ['perm', 'הרשאה'], ['active', 'פעיל'], ['salt', 'salt'], ['hash', 'hash'], ['inviteHash', 'invite'], ['inviteExp', 'invite exp'], ['lastLogin', 'כניסה אחרונה'], ['remindedAt', 'תזכורת אחרונה'], ['tempPw', 'סיסמה התחלתית']]],
    assignments: ['הקצאות', [['id', 'מזהה'], ['submissionId', 'מזהה יוזמה'], ['userId', 'מזהה חבר ועדה']]],
    districts: ['מחוזות', [['id', 'מחוז'], ['salt', 'salt'], ['hash', 'hash']]],
    log: ['יומן פעולות', [['at', 'מועד'], ['who', 'מי'], ['action', 'פעולה'], ['submissionId', 'מזהה יוזמה'], ['details', 'פרטים']]]
  };

  function Fail(msg, code) { this.message = msg; this.code = code || 'error'; }
  function need(cond, msg, code) { if (!cond) throw new Fail(msg, code); }
  function str(v, max) { v = v === undefined || v === null ? '' : String(v); max = max || 4000; need(v.length <= max, 'הטקסט ארוך מדי (עד ' + max + ' תווים)'); return v.trim(); }
  function oneOf(list, v, label, optional) { v = str(v); if (!v && optional) return ''; need(list.indexOf(v) >= 0, 'ערך לא תקין: ' + label); return v; }
  function csv(v) { return v ? String(v).split(',').filter(String) : []; }
  function num(v) { return v === '' || v === null || v === undefined ? null : Number(v); }
  function round1(x) { return Math.round(x * 10) / 10; }
  function isEmail(v) { return /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(v); }
  function byId(rows) { var m = {}; rows.forEach(function (r) { m[r.id] = r; }); return m; }
  function heDate(d) { var p = String(d).split('-'); return p.length === 3 ? Number(p[2]) + '.' + Number(p[1]) + '.' + p[0] : d; }

  function create(P) {
    var memo = {};
    function rows(t) { if (!memo[t]) memo[t] = P.db.all(t); return memo[t]; }
    function get(t, id) { return rows(t).filter(function (r) { return r.id === id; })[0] || null; }
    // הזיכרון הזמני מתעדכן יחד עם הגיליון, כדי שפעולה אחת לא תקרא אותה לשונית שוב ושוב
    function put(t, rec) {
      P.db.put(t, rec);
      if (memo[t]) { var r = {}, i = -1; S[t][1].forEach(function (c) { var v = rec[c[0]]; r[c[0]] = v === undefined || v === null ? '' : String(v); }); memo[t].forEach(function (x, n) { if (x.id === rec.id) i = n; }); if (i < 0) memo[t].push(r); else memo[t][i] = r; }
      return rec;
    }
    function del(t, id) { P.db.del(t, id); if (memo[t]) memo[t] = memo[t].filter(function (x) { return x.id !== id; }); }
    function log(ses, action, sid, details) { P.db.append('log', { at: P.now(), who: ses ? ses.name : 'מערכת', action: action, submissionId: sid || '', details: details || '' }); }

    /* ---------- כניסה ---------- */
    function hashPw(salt, pw) { return P.hash(salt, pw); }
    function throttle(key) { need(Number(P.cache.get('f:' + key) || 0) < CONFIG.maxLoginFails, 'יותר מדי ניסיונות. נסו שוב בעוד 15 דקות.', 'locked'); }
    function failed(key) { P.cache.put('f:' + key, String(Number(P.cache.get('f:' + key) || 0) + 1), CONFIG.lockSeconds); }
    // החלפת סיסמה (אישית או מחוזית) מבטלת כניסות קודמות
    function stampOf(u) { var d = u.role === 'district' ? get('districts', u.district) : u; return d ? String(d.salt).slice(0, 12) : ''; }
    function session(user) {
      var token = P.uuid() + P.uuid();
      P.cache.put('s:' + token, user.id + '|' + stampOf(user), CONFIG.sessionSeconds);
      user.lastLogin = P.now(); put('users', user);
      log(user, 'כניסה למערכת');
      return { token: token, me: publicUser(user) };
    }
    function publicUser(u) { return { id: u.id, name: u.name, email: u.email, role: u.role, district: u.district, perm: u.perm, tempPw: u.tempPw === 'כן', owner: isOwner(u) }; }
    /* הבורר הסופי: מאשר את המלצות המחוזות ואת ההחלטה הסופית. נקבע לפי ההגדרות בשרת, ולא דרך המסכים. */
    function isOwner(u) { return u.role === 'admin' && u.active === 'כן' && u.email.toLowerCase() === P.owner().toLowerCase(); }
    function owner(s) { need(isOwner(s), 'האישור הזה שמור לבורר הסופי, ' + ownerName() + '.', 'forbidden'); }
    function ownerName() { var u = rows('users').filter(isOwner)[0]; return u ? u.name : 'מנכ"ל EFL'; }
    function auth(token) {
      var raw = token && P.cache.get('s:' + token);
      need(raw, 'פג תוקף הכניסה. יש להיכנס מחדש.', 'auth');
      var u = get('users', raw.split('|')[0]);
      need(u && u.active === 'כן', 'המשתמש אינו פעיל.', 'auth');
      need(raw.split('|')[1] === stampOf(u), 'הסיסמה הוחלפה. יש להיכנס מחדש.', 'auth');
      P.cache.put('s:' + token, raw, CONFIG.sessionSeconds);
      return u;
    }
    function invite(user, reset) {
      var t = P.uuid() + P.uuid();
      user.inviteHash = hashPw('invite', t); user.inviteExp = P.addHours(CONFIG.inviteHours); put('users', user);
      var link = P.siteUrl() + '#/set-password/' + t;
      P.mail({ to: user.email, subject: reset ? 'איפוס סיסמה | מערכת מעבדת השלומות' : 'הזמנה למערכת הבחירה | מעבדת השלומות',
        body: 'שלום ' + user.name + ',\n\n' + (reset ? 'התקבלה בקשה לאיפוס הסיסמה שלך.' : 'צוות EFL הוסיף אותך למערכת הבחירה של מעבדת השלומות.') +
          '\nלבחירת סיסמה אישית: ' + link + '\n\nהקישור תקף ל-' + CONFIG.inviteHours + ' שעות. אם לא ביקשת זאת, אפשר להתעלם מההודעה.\n\nצוות EFL' });
      return link;
    }

    var open = {
      boot: function () { return { districts: DISTRICTS, config: CONFIG, enums: ENUM, dq: DQ, nq: NQ }; },
      loginDistrict: function (p) {
        var d = oneOf(DISTRICTS, p.district, 'מחוז'); throttle('d' + d);
        var rec = get('districts', d);
        if (!rec || !rec.hash || rec.hash !== hashPw(rec.salt, str(p.password, 200))) { failed('d' + d); throw new Fail('הסיסמה שגויה, או שטרם הוגדרה סיסמה למחוז.', 'login'); }
        var members = rows('users').filter(function (u) { return u.role === 'district' && u.district === d && u.active === 'כן'; });
        need(members.length, 'טרם הוגדרו חברי ועדה למחוז. פנו לצוות EFL.', 'login');
        if (!p.memberId) return { members: members.map(function (u) { return { id: u.id, name: u.name }; }) };
        var m = members.filter(function (u) { return u.id === p.memberId; })[0];
        need(m, 'חבר הוועדה לא נמצא.', 'login'); P.cache.remove('f:d' + d);
        return session(m);
      },
      login: function (p) {
        var e = str(p.email, 200).toLowerCase(); throttle('u' + e);
        var u = rows('users').filter(function (x) { return x.email.toLowerCase() === e && x.role !== 'district' && x.active === 'כן'; })[0];
        if (!u || !u.hash || u.hash !== hashPw(u.salt, str(p.password, 200))) { failed('u' + e); throw new Fail('הדוא"ל או הסיסמה שגויים.', 'login'); }
        P.cache.remove('f:u' + e);
        return session(u);
      },
      setPassword: function (p) {
        var pw = str(p.password, 200); need(pw.length >= CONFIG.minPassword, 'הסיסמה צריכה לכלול לפחות ' + CONFIG.minPassword + ' תווים.');
        var h = hashPw('invite', str(p.invite, 200));
        var u = rows('users').filter(function (x) { return x.inviteHash && x.inviteHash === h; })[0];
        need(u && u.inviteExp > P.now() && u.active === 'כן', 'הקישור אינו תקף. בקשו קישור חדש מצוות EFL.', 'login');
        u.salt = P.uuid(); u.hash = hashPw(u.salt, pw); u.inviteHash = ''; u.inviteExp = ''; u.tempPw = '';
        return session(u);
      },
      forgot: function (p) {
        var e = str(p.email, 200).toLowerCase(); var k = 'f:r' + e, c = Number(P.cache.get(k) || 0); if (c >= CONFIG.maxResets) return { ok: true }; P.cache.put(k, String(c + 1), CONFIG.resetSeconds);
        var u = rows('users').filter(function (x) { return x.email.toLowerCase() === e && x.role !== 'district' && x.active === 'כן'; })[0];
        if (u) invite(u, true);
        return { ok: true };
      }
    };

    /* ---------- הרשאות וחישובים ---------- */
    function admin(s) { need(s.role === 'admin', 'הפעולה פתוחה לצוות EFL בלבד.', 'forbidden'); }
    function assigned(s, sid) { return rows('assignments').some(function (a) { return a.userId === s.id && a.submissionId === sid; }); }
    function isChair(s) { return s.role === 'admin' || (s.role === 'national' && s.perm === 'approve'); }
    function canSee(s, sub) { return s.role === 'admin' || (s.role === 'district' && sub.district === s.district) || s.role === 'national'; }
    function approvedPicks(d) { var p = get('districtPicks', d); return p && p.status === 'approved' ? p : null; }
    function isPicked(sub) { var p = approvedPicks(sub.district); return !!p && csv(p.picks).indexOf(sub.id) >= 0; }
    function interviewOrPick(sub) { return get('interviews', sub.id) || isPicked(sub); }
    function confirmFirst(p, list) { list = list.filter(Boolean); if (list.length && !p.confirm) throw new Fail(list.join('\n'), 'confirm'); }
    function dropAssignments(test) { // מסיר הקצאות של מי שעוד לא שלח/ה הערכה
      rows('assignments').filter(test).forEach(function (a) { var e = get('nationalEvals', a.id); if (!e || e.status === 'draft') del('assignments', a.id); });
    }
    function granted(exceptId) { return rows('decisions').reduce(function (t, d) { return t + (d.id !== exceptId && d.status === 'approved' && d.decision.indexOf('מענק') === 0 ? Number(d.amount || 0) : 0); }, 0); }
    function sameEditor(cur, p) { return cur.editor && cur.editor === str(p.editor, 40); }
    function visible(s, id) { var sub = get('submissions', str(id)); need(sub && canSee(s, sub), 'היוזמה לא נמצאה או שאין הרשאה לצפות בה.', 'forbidden'); return sub; }

    /* ---------- הדירוג המשותף: כל המורשים במחוז + כל המורשים ב-EFL, לפחות אחד/ת מכל צד ---------- */
    var DIST = 'מחוז', EFL = 'EFL';
    function rates(u) { return u.perm !== 'view' && (u.role === 'admin' || u.role === 'district'); }
    function raters(d) { return rows('users').filter(function (u) { return u.active === 'כן' && rates(u) && (u.role === 'admin' || u.district === d); }); }
    function finished(sid, uid) { var x = get('scores', sid + '|' + uid); return !!x && x.status !== 'draft'; }
    function mean(l) { return l.length ? l.reduce(function (t, v) { return t + Number(v); }, 0) / l.length : null; }
    function combo(sub) {
      var all = rows('scores').filter(function (x) { return x.submissionId === sub.id; }), sent = all.filter(function (x) { return x.status === 'submitted'; }), of = function (side) { return sent.filter(function (x) { return x.side === side; }); }, D = of(DIST), E = of(EFL);
      if (!all.length) return { any: false, sent: [], total: null, d: null, e: null, dn: 0, en: 0 };
      function both(k) { var d = mean(D.map(function (x) { return x[k]; })), e = mean(E.map(function (x) { return x[k]; })); return d === null || e === null ? null : round1(CONFIG.weightDistrict * d + CONFIG.weightEfl * e); }
      var o = { any: true, sent: sent, total: both('total'), d: D.length ? round1(mean(D.map(function (x) { return x.total; }))) : null, e: E.length ? round1(mean(E.map(function (x) { return x.total; }))) : null, dn: D.length, en: E.length, crit: {} };
      Object.keys(DQ).forEach(function (k) { o.crit[k] = both(k); });
      var no = sent.filter(function (x) { return x.reco === ENUM.dReco[2]; }).length, some = sent.some(function (x) { return x.reco === ENUM.dReco[1]; });
      o.reco = o.total === null ? '' : no * 2 >= sent.length ? ENUM.dReco[2] : some || no ? ENUM.dReco[1] : ENUM.dReco[0];
      return o;
    }
    /* מי שעוד לא דירג/ה לא רואה את הציונים של האחרים, כדי שכל דירוג יהיה עצמאי */
    function hidden(s, sub) {
      if (sub.eligibility === 'לא זכאית' || approvedPicks(sub.district)) return false;
      if (s.role === 'admin') return !combo(sub).en && !finished(sub.id, s.id); // מספיק דירוג אחד מצוות EFL
      return s.role === 'national' ? true : !rates(s) || !finished(sub.id, s.id);
    }
    function combined(sub) { // סיכום לתצוגה ול-PDF
      var c = combo(sub); if (!c.any || (c.total === null && !c.sent.length)) return null;
      function join(k) { return c.sent.filter(function (x) { return x[k]; }).map(function (x) { return x.userName + ' (' + x.side + '): ' + x[k]; }).join('\n'); }
      return merge({ total: c.total === null ? '' : c.total, d: c.d, e: c.e, dn: c.dn, en: c.en, reco: c.reco, reason: join('reason'), askNational: join('askNational'), ready: c.total !== null }, c.crit);
    }
    function calc(sub) {
      var de = combo(sub), dec = get('decisions', sub.id) || {}, iv = get('interviews', sub.id);
      var written = de.total;
      var asg = rows('assignments').filter(function (a) { return a.submissionId === sub.id; }).map(function (a) { return a.userId; });
      var evs = rows('nationalEvals').filter(function (e) { return e.submissionId === sub.id; });
      var abst = evs.filter(function (e) { return e.status === 'abstain'; }).map(function (e) { return e.userId; });
      var done = evs.filter(function (e) { return e.status === 'submitted'; });
      var doneIds = done.map(function (e) { return e.userId; });
      var required = asg.filter(function (u) { return abst.indexOf(u) < 0; });
      doneIds.forEach(function (u) { if (required.indexOf(u) < 0) required.push(u); });
      var interview = done.length ? round1(done.reduce(function (t, e) { return t + Number(e.total); }, 0) / done.length) : null;
      var bonus = Number(dec.bonus1 || 0) + Number(dec.bonus2 || 0) + Number(dec.bonus3 || 0);
      var final = written !== null && interview !== null ? round1(CONFIG.weightWritten * written + CONFIG.weightInterview * interview + bonus) : null;
      var picked = isPicked(sub);
      if (dec.status === 'approved' && dec.finalScore !== '') final = Number(dec.finalScore);
      var complete = required.length > 0 && done.length === required.length;
      var stage = 'טרם הוערכה';
      if (de.any) stage = 'בדירוג';
      if (written !== null) stage = 'דורגה';
      if (picked) stage = 'הומלצה לשלב הארצי';
      if (iv && iv.status === 'sent') stage = 'זומנה לריאיון';
      if (done.length) stage = complete ? 'הוערכה בוועדה הארצית' : 'בהערכה ארצית';
      if (dec.status === 'approved') stage = 'התקבלה החלטה';
      return { written: written, draftTotal: written, interview: interview, bonus: bonus, final: final, provisional: final !== null && dec.status !== 'approved' && !complete,
        done: done.length, required: required.length, picked: picked, stage: stage, evalStatus: written !== null ? 'approved' : de.any ? 'draft' : '', decision: dec.decision || '', decisionStatus: dec.status || '', amount: num(dec.amount) };
    }
    function summary(s, sub) {
      var c = calc(sub), de = combo(sub), hide = hidden(s, sub), g = rows('gaps').filter(function (x) { return x.submissionId === sub.id && x.status !== 'הושלם'; });
      var o = { id: sub.id, name: sub.name, org: sub.org, district: sub.district, amount: num(sub.amount), eligibility: sub.eligibility, council: sub.council, track: sub.track, stage: c.stage,
        openGaps: g.length, reco: hide ? '' : de.reco || '', about: String(sub.description || '').slice(0, 260), hidden: hide, needDecision: g.filter(function (x) { return x.status === 'דורש החלטה'; }).length, written: hide ? null : c.written, draftTotal: hide ? null : c.draftTotal, evalStatus: c.evalStatus, picked: c.picked };
      if (s.role !== 'national') {
        var my = get('scores', sub.id + '|' + s.id), team = raters(sub.district).filter(function (u) { var x = get('scores', sub.id + '|' + u.id); return !x || x.status !== 'abstain'; }), side = function (r) { return team.filter(function (u) { return u.role === r; }).length; };
        o.myStatus = my ? my.status : ''; o.myTotal = my && my.status !== 'abstain' ? num(my.total) : null; o.dn = de.dn; o.en = de.en; o.dm = Math.max(side('district'), de.dn); o.em = 1;
        if (!hide && de.any) { o.scores = de.crit; o.d = de.d; o.e = de.e; o.bigGap = de.d !== null && de.e !== null && Math.abs(de.d - de.e) > CONFIG.bigGap; }
      }
      if (isChair(s)) ['interview', 'bonus', 'final', 'provisional', 'done', 'required', 'decision', 'decisionStatus'].forEach(function (k) { o[k] = c[k]; });
      if (hide && isChair(s) && c.decisionStatus !== 'approved') o.final = null;
      if (isChair(s)) o.grant = c.amount;
      if (s.role === 'national') {
        var mine = get('nationalEvals', sub.id + '|' + s.id); o.mine = mine ? mine.status : ''; o.myTotal = mine ? num(mine.total) : null; o.assigned = assigned(s, sub.id);
        var iv = get('interviews', sub.id); if (iv && iv.status === 'sent') o.interviewAt = iv.date + ' ' + iv.time;
      }
      if (s.role === 'admin') { var v = get('interviews', sub.id); o.interviewStatus = v ? v.status : ''; o.interviewAt = v ? v.date + ' ' + v.time : ''; if (v) { o.interviewEnd = v.duration; o.interviewers = v.memberNames; } o.applicant = applicantState(sub, v);
        o.overdue = g.some(function (x) { return x.due && x.status === 'פתוח' && x.due < P.now().slice(0, 10); }); o.asked = g.some(function (x) { return !!x.askedAt; }); o.lastMessage = lastSent(sub.id); o.expected = expectedType(sub, c, v); o.eligReason = sub.eligReason; o.hasEmail = isEmail(sub.email); }
      return o;
    }
    function sentOf(sid) { return rows('messages').filter(function (m) { return m.submissionId === sid && m.status === 'נשלחה'; }); }
    function lastSent(sid) { var l = sentOf(sid).sort(function (a, b) { return a.sentAt < b.sentAt ? 1 : -1; })[0]; return l ? { type: l.type, at: l.sentAt } : null; }
    /* האם המגישים יודעים את מה שהוועדה יודעת על הריאיון */
    function applicantState(sub, v) {
      if (!v || v.status === 'draft') return ''; var kinds = ['מעבר לשלב הארצי', 'עדכון מועד הריאיון', 'ביטול הריאיון'], last = sentOf(sub.id).filter(function (m) { return kinds.indexOf(m.type) >= 0; }).sort(function (a, b) { return a.sentAt < b.sentAt ? 1 : -1; })[0];
      if (v.status === 'cancelled') return last && last.type !== 'ביטול הריאיון' ? 'ביטול הריאיון' : '';
      if (!last || last.type === 'ביטול הריאיון') return 'מעבר לשלב הארצי'; return tells(last.body, v) ? '' : 'עדכון מועד הריאיון';
    }
    function tells(body, v) { return [heDate(v.date), v.time, v.link].every(function (x) { return !x || body.indexOf(x) >= 0; }); }
    var RESULT = { 'מענק': 'זכייה', 'מענק בכפוף לתנאים': 'זכייה בכפוף להתאמות', 'רשימת המתנה': 'רשימת המתנה', 'אי־המלצה': 'אי־בחירה' };
    /* ההודעה שמתאימה למצב היוזמה עכשיו, אם עדיין לא נשלחה */
    function expectedType(sub, c, v) {
      var dec = get('decisions', sub.id), t = '';
      if (dec && dec.status === 'approved') t = RESULT[dec.decision];
      else if (sub.eligibility === 'לא זכאית') t = 'אי־עמידה בתנאי הסף';
      else if (v && v.status !== 'draft') t = applicantState(sub, v);
      else if (sub.eligibility === 'זכאית' && approvedPicks(sub.district) && !c.picked) t = 'אי־מעבר';
      return t && sentOf(sub.id).some(function (m) { return m.type === t; }) && t !== 'עדכון מועד הריאיון' && t !== 'מעבר לשלב הארצי' ? '' : t;
    }
    /* חוסם הודעה שסותרת את ההחלטה או שנכתבה לפני שהיא השתנתה */
    function checkMessage(m, p) {
      var sub = get('submissions', m.submissionId), dec = get('decisions', m.submissionId), v = get('interviews', m.submissionId), ok = dec && dec.status === 'approved', results = Object.keys(RESULT).map(function (k) { return RESULT[k]; }), t = m.type, name = sub.name + ': ';
      if (results.indexOf(t) >= 0) { need(ok, name + 'אפשר לשלוח הודעת החלטה רק אחרי אישור ההחלטה.'); need(RESULT[dec.decision] === t, name + 'סוג ההודעה לא מתאים להחלטה שאושרה (' + dec.decision + ').'); need(m.updatedAt >= dec.approvedAt, name + 'ההחלטה השתנתה אחרי שהוכנה ההודעה. הכינו טיוטה חדשה.'); }
      if (t === 'אי־עמידה בתנאי הסף') need(sub.eligibility === 'לא זכאית', name + 'היוזמה לא סומנה כלא זכאית.');
      if (t === 'אי־מעבר') need(!ok && sub.eligibility === 'זכאית' && approvedPicks(sub.district) && !isPicked(sub) && !(v && v.status === 'sent'), name + 'אפשר לשלוח "אי־מעבר" רק אחרי אישור המלצות המחוז, וליוזמה זכאית שלא הומלצה ולא זומנה.');
      if (t === 'מעבר לשלב הארצי' || t === 'עדכון מועד הריאיון') { need(v && v.status === 'sent', name + 'אין זימון פעיל לריאיון.'); need(tells(m.body, v), name + 'ההודעה לא כוללת את המועד, השעה והקישור המעודכנים. הכינו טיוטה חדשה.'); }
      if (t === 'ביטול הריאיון') need(v && v.status === 'cancelled', name + 'הריאיון לא בוטל.');
      need(isEmail(m.to), name + 'כתובת הנמען אינה תקינה.'); need(m.subject && m.body, name + 'יש למלא נושא ותוכן.'); need(m.body.indexOf('[להשלים') < 0, name + 'נשאר בהודעה סימון [להשלים].');
      confirmFirst(p, [t !== 'פנייה להשלמות' && t !== 'עדכון מועד הריאיון' && sentOf(sub.id).some(function (x) { return x.type === t; }) && name + 'הודעה מסוג זה כבר נשלחה.']);
    }
    function sendMessage(s, r) {
      P.mail({ to: r.to, subject: r.subject, body: r.body }); r.status = 'נשלחה'; r.sentAt = P.now(); put('messages', r);
      csv(r.gapIds).forEach(function (id) { var g = get('gaps', id); if (g) { g.askedAt = r.sentAt; g.due = r.due; put('gaps', g); } });
      log(s, 'שליחת הודעה למגישים', r.submissionId, r.type + ' · ' + r.to); return r;
    }
    function newMessage(s, sub, type, gaps, due) {
      var m = template(type, sub, get('decisions', sub.id) || {}, get('interviews', sub.id), gaps || [], due);
      return put('messages', { id: P.uuid().slice(0, 8), submissionId: sub.id, type: type, to: sub.email, subject: m.subject, body: m.body, status: 'טיוטה', gapIds: (gaps || []).map(function (g) { return g.id; }).join(','), due: due || '', updatedBy: s.name, updatedAt: P.now(), sentAt: '' });
    }
    /* מי עוד לא סיים/ה */
    function missing() {
      var out = [], subs = rows('submissions'), S0 = byId(subs), decided = function (id) { return (get('decisions', id) || {}).status === 'approved'; };
      rows('users').filter(function (u) { return u.active === 'כן' && u.role === 'national' && u.perm !== 'view'; }).forEach(function (u) {
        var L = rows('assignments').filter(function (a) { return a.userId === u.id && S0[a.submissionId] && !decided(a.submissionId); }).filter(function (a) { var e = get('nationalEvals', a.id); return !e || e.status === 'draft'; });
        if (L.length) out.push({ kind: 'national', userId: u.id, name: u.name, items: L.map(function (a) { return S0[a.submissionId].name; }), lastLogin: u.lastLogin, remindedAt: u.remindedAt });
      });
      DISTRICTS.forEach(function (d) {
        var L = subs.filter(function (x) { return x.district === d && x.eligibility !== 'לא זכאית'; }); if (!L.length || approvedPicks(d)) return;
        var M = raters(d).filter(function (u) { return u.role === 'district'; }), names = function (l) { return l.map(function (x) { return x.name; }); }, left = L.filter(function (x) { return calc(x).written === null; });
        out.push({ kind: 'district', district: d, items: names(left), picksOnly: !left.length, members: M.map(function (u) { return { id: u.id, name: u.name, lastLogin: u.lastLogin, remindedAt: u.remindedAt, items: names(L.filter(function (x) { return !finished(x.id, u.id); }))}; }), noRater: !M.length, noPassword: !(get('districts', d) || {}).hash, pending: L.filter(function (x) { return x.eligibility === 'בבדיקה'; }).length });
      });
      rows('users').filter(function (u) { return u.active === 'כן' && u.role === 'admin'; }).forEach(function (u) {
        var L = subs.filter(function (x) { return x.eligibility !== 'לא זכאית' && !approvedPicks(x.district) && !combo(x).en && !finished(x.id, u.id); });
        if (L.length) out.push({ kind: 'efl', userId: u.id, name: u.name, items: L.map(function (x) { return x.name; }), lastLogin: u.lastLogin, remindedAt: u.remindedAt });
      });
      return out;
    }
    function clash(id, date, time, dur, ids) {
      var a = mins(time), b = a + Number(dur);
      return rows('interviews').filter(function (x) { return x.id !== id && x.status === 'sent' && x.date === date && mins(x.time) < b && mins(x.time) + Number(x.duration) > a && csv(x.members).some(function (m) { return ids.indexOf(m) >= 0; }); }).map(function (x) { return 'התנגשות: ' + get('submissions', x.id).name + ' בשעה ' + x.time + ', עם חברי ועדה משותפים.'; });
    }
    function mins(t) { var p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
    function pickInfo(d) { var p = get('districtPicks', d); return { district: d, picks: p ? csv(p.picks) : [], rationale: p ? p.rationale : '', status: p ? p.status : '', approvedBy: p ? p.approvedBy : '', approvedAt: p ? p.approvedAt : '' }; }
    function detail(s, sub, light) {
      var hide = hidden(s, sub), all = isChair(s);
      if (s.role !== 'admin') { sub = merge({}, sub); sub.phone = sub.email = ''; } // פרטי קשר גלויים לצוות EFL בלבד
      var o = { sub: sub, summary: summary(s, sub), gaps: rows('gaps').filter(function (g) { return g.submissionId === sub.id; }), districtEval: hide ? null : combined(sub), picks: pickInfo(sub.district) };
      if (s.role !== 'national') {
        o.myScore = get('scores', sub.id + '|' + s.id); o.canRate = rates(s) && sub.eligibility !== 'לא זכאית' && !approvedPicks(sub.district);
        o.raters = raters(sub.district).map(function (u) { var x = get('scores', sub.id + '|' + u.id); return { id: u.id, name: u.name, side: u.role === 'admin' ? EFL : DIST, status: x ? x.status : '' }; });
        if (!hide) o.scoresAll = rows('scores').filter(function (x) { return x.submissionId === sub.id && x.status !== 'draft'; });
      }
      o.documents = rows('documents').filter(function (d) { return d.submissionId === sub.id; }).map(function (d) { return { id: d.id, kind: d.kind, name: d.name, hasFile: !!d.driveId, textStatus: d.textStatus }; });
      if (!light) o.fields = P.db.where('formFields', 'submissionId', sub.id).map(function (f) { return { section: f.section, label: f.label, value: s.role !== 'admin' && f.value && /טלפון|נייד|דוא|מייל/.test(f.label) ? 'גלוי לצוות EFL בלבד' : f.value }; });
      if (s.role !== 'district') {
        var iv = get('interviews', sub.id); if (iv && (s.role === 'admin' || iv.status === 'sent')) o.interview = iv;
        o.mine = get('nationalEvals', sub.id + '|' + s.id);
      }
      if (all) {
        o.calc = calc(sub); if (hide && o.calc.decisionStatus !== 'approved') o.calc.written = o.calc.final = o.calc.draftTotal = null; o.granted = granted(sub.id); o.decision = get('decisions', sub.id);
        o.nationalEvals = rows('nationalEvals').filter(function (e) { return e.submissionId === sub.id && (e.status !== 'draft' || e.userId === s.id); });
        var U = byId(rows('users'));
        o.assignees = rows('assignments').filter(function (a) { return a.submissionId === sub.id && U[a.userId]; }).map(function (a) { return { id: a.userId, name: U[a.userId].name }; });
      }
      if (s.role === 'admin') o.messages = rows('messages').filter(function (m) { return m.submissionId === sub.id; });
      return o;
    }
    function scores(def, p, strict) {
      var out = {}, t = 0, any = false;
      Object.keys(def).forEach(function (k) {
        var v = num(p[k]);
        if (v === null) { need(!strict, 'יש לתת ציון בכל השאלות לפני האישור.'); out[k] = ''; return; }
        need(v >= 0 && v <= def[k] && Math.floor(v) === v, 'ציון לא תקין.'); out[k] = v; t += v; any = true;
      });
      out.total = any ? t : ''; return out;
    }
    function merge(a, b) { Object.keys(b).forEach(function (k) { a[k] = b[k]; }); return a; }
    function rankRows(d) {
      return rows('submissions').filter(function (x) { return x.district === d && x.eligibility === 'זכאית'; });
    }

    /* ---------- פעולות ---------- */
    var act = {
      logout: function (s, p, token) { P.cache.remove('s:' + token); return { ok: true }; },
      list: function (s) {
        var subs = rows('submissions').filter(function (x) { return canSee(s, x); }).map(function (x) { return summary(s, x); });
        var o = { me: publicUser(s), subs: subs, picks: (s.role === 'district' ? [s.district] : DISTRICTS).map(pickInfo) };
        if (s.role === 'admin') o.users = rows('users').map(function (u) { var r = publicUser(u); r.active = u.active; r.hasPassword = !!u.hash; r.lastLogin = u.lastLogin; r.assigned = rows('assignments').filter(function (a) { return a.userId === u.id; }).map(function (a) { return a.submissionId; }); return r; });
        if (s.role === 'admin') o.districtPw = rows('districts').filter(function (d) { return d.hash; }).map(function (d) { return d.id; });
        o.ownerName = ownerName(); if (s.role === 'admin') { o.messages = rows('messages'); o.missing = missing(); o.granted = granted(''); }
        return o;
      },
      changePassword: function (s, p) {
        need(s.role !== 'district', 'את סיסמת המחוז מחליף צוות EFL.', 'forbidden'); var pw = str(p.password, 200), u = get('users', s.id); need(pw.length >= CONFIG.minPassword, 'הסיסמה צריכה לכלול לפחות ' + CONFIG.minPassword + ' תווים.');
        u.salt = P.uuid(); u.hash = hashPw(u.salt, pw); u.tempPw = ''; u.inviteHash = u.inviteExp = ''; put('users', u); log(s, 'החלפת סיסמה אישית', '', ''); return session(u);
      },
      submission: function (s, p) { var d = detail(s, visible(s, p.id)); if (p.list) d.list = act.list(s); return d; },
      texts: function (s, p) { var sub = visible(s, p.id), o = {}; P.db.where('texts', 'submissionId', sub.id).forEach(function (t) { o[t.id] = t.text + t.text2; }); return o; },
      file: function (s, p) {
        var d = get('documents', str(p.docId)); need(d, 'המסמך לא נמצא.'); visible(s, d.submissionId); need(d.driveId, 'לא חובר קובץ מקור למסמך זה.');
        log(s, 'פתיחת מסמך', d.submissionId, d.name); var f = P.drive.read(d.driveId); f.name = d.name || 'מסמך'; return f;
      },

      /* דירוג אישי של חבר/ת ועדה מחוזית או של צוות EFL */
      saveScore: function (s, p) {
        var sub = visible(s, p.id); need(s.role === 'district' || s.role === 'admin', 'את הדירוג הזה ממלאים ועדת המחוז וצוות EFL.', 'forbidden'); need(rates(s), 'יש לך הרשאת צפייה בלבד.', 'forbidden');
        need(sub.eligibility !== 'לא זכאית', 'היוזמה סומנה כלא זכאית.'); need(!approvedPicks(sub.district), 'המלצות המחוז כבר אושרו, והדירוג נסגר.');
        var id = sub.id + '|' + s.id, cur = get('scores', id);
        need(!cur || cur.status === 'draft', 'הדירוג שלך כבר נשלח. לפתיחה מחדש פנו לצוות EFL.');
        need(!cur || Number(cur.version) === Number(p.version || 0) || sameEditor(cur, p), 'הטופס עודכן בחלון אחר שלך.', 'conflict');
        var r = merge(cur || {}, { id: id, submissionId: sub.id, district: sub.district, userId: s.id, userName: s.name, side: s.role === 'admin' ? EFL : DIST, updatedAt: P.now(), submittedAt: '', version: Number(cur ? cur.version : 0) + 1, editor: str(p.editor, 40) });
        r.conflict = oneOf(['כן', 'לא'], p.conflict, 'קשר ליוזמה', !p.submit && !p.abstain);
        if (p.abstain) {
          need(r.conflict === 'כן', 'אפשר להימנע רק כשמסומן קשר ליוזמה.'); Object.keys(DQ).concat(['total', 'reco', 'reason', 'askNational', 'council', 'councilValid', 'mithabrim', 'councilCheck']).forEach(function (k) { r[k] = ''; });
          r.status = 'abstain'; r.submittedAt = r.updatedAt; put('scores', r); log(s, 'הימנעות מדירוג', sub.id); return { eval: r, summary: summary(s, sub) };
        }
        if (p.submit) need(r.conflict === 'לא', 'סימנת קשר ליוזמה. אפשר רק לציין שאינך משתתף/ת בדירוג.');
        merge(r, scores(DQ, p, p.submit));
        r.council = oneOf(ENUM.council, p.council, 'מועצה', !p.submit);
        r.councilValid = r.council === 'לא' ? '' : oneOf(ENUM.councilValid, p.councilValid, 'תקינות המועצה', !p.submit);
        r.mithabrim = oneOf(ENUM.mithabrim, p.mithabrim, 'מתחברים', !p.submit);
        r.councilCheck = str(p.councilCheck); r.reco = oneOf(ENUM.dReco, p.reco, 'המלצה', !p.submit); r.reason = str(p.reason); r.askNational = str(p.askNational);
        if (p.submit) { need(r.reason, 'יש לכתוב בקצרה מה עמד מאחורי ההמלצה.'); r.submittedAt = r.updatedAt; log(s, 'שליחת דירוג', sub.id, r.side); }
        r.status = p.submit ? 'submitted' : 'draft'; put('scores', r); return { eval: r, summary: summary(s, sub) };
      },
      savePicks: function (s, p) {
        owner(s); var D = oneOf(DISTRICTS, p.district, 'מחוז');
        need(!approvedPicks(D), 'ההמלצות כבר אושרו. פתחו אותן קודם מחדש.');
        var el = rankRows(D), ids = (p.picks || []).map(String), seen = {}, reco = {}, why = str(p.rationale);
        need(ids.length <= CONFIG.picksPerDistrict, 'אפשר להמליץ על עד שלוש יוזמות.');
        el.forEach(function (x) { seen[x.id] = calc(x).written; reco[x.id] = combo(x).reco; });
        ids.forEach(function (i, n) { need(seen[i] !== undefined && ids.indexOf(i) === n, 'נבחרה יוזמה שאינה זכאית.'); });
        var r = { id: D, status: 'draft', picks: ids.join(','), names: ids.map(function (i) { return get('submissions', i).name; }).join(' | '), rationale: why, approvedBy: '', approvedAt: '' };
        if (p.approve) {
          var wait = rows('submissions').filter(function (x) { return x.district === D && x.eligibility === 'בבדיקה'; });
          need(!wait.length, 'אי אפשר לאשר המלצות לפני שצוות EFL קובע זכאות לכל יוזמות המחוז. ממתינות: ' + wait.map(function (x) { return x.name; }).join(', '));
          need(el.length, 'אין במחוז יוזמות שסומנו כזכאיות.');
          el.forEach(function (x) { var c = combo(x); need(c.dn, x.name + ': חסר דירוג של לפחות חבר/ת ועדה אחד/ת מהמחוז.'); need(c.en, x.name + ': חסר דירוג של צוות EFL.'); });
          var late = raters(D).filter(function (u) { return u.role === 'district'; }).map(function (u) { var k = el.filter(function (x) { return !finished(x.id, u.id); }).length; return k ? u.name + ' (' + k + ')' : ''; }).filter(Boolean);
          confirmFirst(p, [late.length && 'עוד לא סיימו לדרג: ' + late.join(', ') + '. האישור יסגור את הדירוג בלעדיהם.']);
          var rec = el.filter(function (x) { return reco[x.id] !== ENUM.dReco[2]; }), sc = function (l) { return l.sort(function (a, b) { return b - a; }); };
          var top = sc(rec.map(function (x) { return seen[x.id]; })).slice(0, CONFIG.picksPerDistrict).join(), chosen = sc(ids.map(function (i) { return seen[i]; })).join(), against = ids.some(function (i) { return reco[i] === ENUM.dReco[2]; });
          need((top === chosen && !against) || why, against ? 'נבחרה יוזמה שהמדרגים לא המליצו עליה. יש לכתוב נימוק.' : 'ההמלצה שונה מסדר הציונים. יש לכתוב נימוק.');
          r.status = 'approved'; r.approvedBy = s.name; r.approvedAt = P.now(); log(s, 'אישור המלצות המחוז', '', D + (why ? ': ' + why : ''));
        }
        put('districtPicks', r); return pickInfo(D);
      },

      saveNationalEval: function (s, p) {
        var sub = visible(s, p.id); need(s.role === 'national' && assigned(s, sub.id), 'היוזמה לא הוקצתה לך.', 'forbidden');
        need(s.perm !== 'view', 'יש לך הרשאת צפייה בלבד.', 'forbidden');
        var id = sub.id + '|' + s.id, cur = get('nationalEvals', id);
        need(!cur || cur.status === 'draft', 'ההערכה כבר נשלחה. לפתיחה מחדש פנו לצוות EFL.');
        need((get('decisions', sub.id) || {}).status !== 'approved', 'כבר התקבלה החלטה ביוזמה זו.');
        var r = { id: id, submissionId: sub.id, userId: s.id, userName: s.name, updatedAt: P.now(), submittedAt: '' };
        r.conflict = oneOf(['כן', 'לא'], p.conflict, 'קשר ליוזמה', !p.submit && !p.abstain);
        if (p.abstain) { need(r.conflict === 'כן', 'אפשר להימנע רק כשמסומן קשר ליוזמה.'); r.status = 'abstain'; r.submittedAt = r.updatedAt; put('nationalEvals', r); log(s, 'הימנעות מהערכה', sub.id); return { eval: r }; }
        if (p.submit) need(r.conflict === 'לא', 'סימנת קשר ליוזמה. אפשר רק לציין שאינך משתתף/ת בהערכה.');
        merge(r, scores(NQ, p, p.submit));
        r.reco = oneOf(ENUM.nReco, p.reco, 'המלצה', !p.submit); r.reason = str(p.reason); r.bonusEvidence = str(p.bonusEvidence); r.condition = str(p.condition);
        var b = (p.bonusBasis || []).map(function (x) { return oneOf(ENUM.bonusBasis, x, 'בונוס'); });
        need(b.length < 2 || b.indexOf(ENUM.bonusBasis[3]) < 0, 'אי אפשר לסמן גם בסיס לבונוס וגם "לא ראיתי בסיס לבונוס".');
        r.bonusBasis = b.join(' | ');
        if (p.submit) { need(r.reason, 'יש לכתוב מה השפיע על ההמלצה.'); need(!b.length || b[0] === ENUM.bonusBasis[3] || r.bonusEvidence, 'סימנת בסיס לבונוס. יש להוסיף דוגמה קצרה.'); }
        r.status = p.submit ? 'submitted' : 'draft'; if (p.submit) { r.submittedAt = r.updatedAt; log(s, 'שליחת הערכה ארצית', sub.id); }
        put('nationalEvals', r); return { eval: r };
      },
      saveDecision: function (s, p) {
        var sub = visible(s, p.id); need(isChair(s), 'המסך פתוח ליו"ר הוועדה הארצית ולצוות EFL.', 'forbidden');
        var cur = get('decisions', sub.id); need(!cur || cur.status !== 'approved', 'ההחלטה כבר אושרה. פתחו אותה מחדש כדי לערוך.');
        if (p.approve) owner(s);
        need(!cur || Number(cur.version || 0) === Number(p.version || 0) || sameEditor(cur, p), 'ההחלטה עודכנה בינתיים בידי ' + (cur && cur.updatedBy) + '. טענו מחדש כדי לא לדרוס את השינויים.', 'conflict');
        var r = cur || { id: sub.id }; r.version = Number(r.version || 0) + 1; r.editor = str(p.editor, 40);
        [1, 2, 3].forEach(function (i) { var v = num(p['bonus' + i]) || 0; need(v >= 0 && v <= 3 && Math.floor(v) === v, 'בונוס: 0 עד 3 נקודות.'); r['bonus' + i] = v; });
        r.bonusReason = str(p.bonusReason); r.balance = str(p.balance); r.conditions = str(p.conditions);
        r.decision = oneOf(ENUM.decision, p.decision, 'החלטה', !p.approve);
        var grant = r.decision.indexOf('מענק') === 0, a = num(p.amount); need(a === null || (a >= 0 && a === a), 'סכום לא תקין.');
        r.amount = grant && a !== null ? a : '';
        if (r.bonus1 + r.bonus2 + r.bonus3 > 0 && p.approve) need(r.bonusReason, 'יש לנמק את נקודות הבונוס.');
        if (p.approve && grant) need(a >= CONFIG.grantMin && a <= CONFIG.grantMax, 'סכום המענק צריך להיות בין ' + CONFIG.grantMin + ' ל-' + CONFIG.grantMax + ' ש"ח.');
        if (p.approve && r.decision === ENUM.decision[1]) need(r.conditions, 'יש לפרט את התנאים.');
        r.updatedBy = s.name; r.updatedAt = P.now(); r.status = 'draft';
        if (s.role === 'national') r.committee = (r.decision || 'טרם נבחרה המלצה') + (r.amount !== '' ? ', ' + r.amount + ' ש"ח' : '') + (r.conditions ? '. תנאים: ' + r.conditions : '') + ' (' + s.name + ', ' + heDate(P.now().slice(0, 10)) + ')';
        put('decisions', r);
        if (p.approve) {
          var c = calc(sub), used = granted(sub.id);
          if (grant) {
            need(sub.eligibility === 'זכאית', 'אפשר לאשר מענק רק ליוזמה שסומנה כזכאית.'); need(c.final !== null, 'אי אפשר לאשר מענק בלי ציון הצעה וציון ריאיון.');
            need(used + a <= CONFIG.budgetTotal, 'האישור חורג מהתקציב. אושרו כבר ' + used + ' ש"ח, ונותרו ' + (CONFIG.budgetTotal - used) + ' ש"ח.');
          }
          confirmFirst(p, [!r.committee && 'יו"ר הוועדה הארצית עוד לא רשמ/ה המלצה ליוזמה הזו.', c.provisional && 'הושלמו ' + c.done + ' מתוך ' + c.required + ' הערכות ארציות. האישור יסגור את הציון בלעדיהן.', grant && c.written < CONFIG.threshold && 'ציון ההצעה הוא ' + c.written + ', מתחת לרף של ' + CONFIG.threshold + '.', grant && !c.picked && 'היוזמה אינה בין המלצות המחוז.']);
          r.finalScore = c.final === null ? '' : c.final; r.status = 'approved'; r.approvedBy = s.name; r.approvedAt = P.now(); put('decisions', r); log(s, 'החלטה סופית', sub.id, r.decision + (r.amount !== '' ? ' · ' + r.amount + ' ש"ח' : '') + (c.provisional ? ' · נסגר עם הערכות חסרות' : ''));
        }
        return detail(s, sub, true);
      },

      /* ---------- צוות EFL ---------- */
      reopen: function (s, p) {
        admin(s); var what = str(p.what), id = str(p.id), r; if (what === 'picks' || what === 'decision') owner(s);
        if (what === 'score' || what === 'national') need((get('decisions', id.split('|')[0]) || {}).status !== 'approved', 'כבר אושרה החלטה ביוזמה זו. פתחו קודם את ההחלטה.');
        if (what === 'score') { r = get('scores', id); need(r, 'אין דירוג.'); need(!approvedPicks(r.district), 'המלצות המחוז כבר אושרו. פתחו קודם אותן.'); r.status = 'draft'; r.submittedAt = ''; r.version = Number(r.version) + 1; put('scores', r); }
        else if (what === 'picks') { r = approvedPicks(id); need(r, 'אין המלצות מאושרות.'); r.status = 'draft'; r.approvedBy = r.approvedAt = ''; put('districtPicks', r); }
        else if (what === 'national') { r = get('nationalEvals', id); need(r, 'אין הערכה.'); r.status = 'draft'; r.submittedAt = ''; put('nationalEvals', r); }
        else if (what === 'decision') { r = get('decisions', id); need(r, 'אין החלטה.'); r.status = 'draft'; r.approvedBy = r.approvedAt = r.finalScore = ''; r.version = Number(r.version || 0) + 1; r.editor = ''; put('decisions', r); }
        else throw new Fail('פעולה לא מוכרת.');
        log(s, 'פתיחה מחדש', what === 'picks' ? '' : id.split('|')[0], what); return { ok: true };
      },
      saveSubmission: function (s, p) {
        admin(s); var r = (p.id && get('submissions', str(p.id))) || null; need(!p.id || r, 'היוזמה לא נמצאה.');
        r = r || { id: P.uuid().slice(0, 8) };
        ['name', 'org', 'orgType', 'orgNo', 'address', 'audience', 'description', 'contact', 'role', 'phone', 'email', 'council', 'track', 'precheck', 'submittedAt'].forEach(function (k) { if (p[k] !== undefined) r[k] = str(p[k]); });
        need(r.name && r.org, 'יש למלא שם יוזמה ושם מסגרת.');
        if (p.district !== undefined || !r.district) { var d = oneOf(DISTRICTS, p.district, 'מחוז'); need(!r.district || d === r.district || !rows('scores').some(function (x) { return x.submissionId === r.id; }), 'אי אפשר להעביר מחוז אחרי שהחל הדירוג.'); r.district = d; }
        r.eligibility = r.eligibility || oneOf(ENUM.eligibility, p.eligibility || 'בבדיקה', 'זכאות');
        if (p.amount !== undefined) { var a = num(p.amount); need(a === null || a >= 0, 'סכום לא תקין.'); r.amount = a === null ? '' : a; }
        r.updatedAt = P.now(); put('submissions', r); log(s, p.id ? 'עדכון הגשה' : 'הוספת הגשה', r.id, r.eligibility); return r;
      },
      setEligibility: function (s, p) {
        admin(s); var sub = visible(s, p.id), v = oneOf(ENUM.eligibility, p.eligibility, 'זכאות'), why = str(p.reason);
        need(v !== 'לא זכאית' || why, 'יש לכתוב בקצרה למה היוזמה אינה זכאית.');
        need(v === sub.eligibility || !approvedPicks(sub.district), 'המלצות המחוז כבר אושרו. פתחו אותן לפני שינוי זכאות.');
        sub.eligibility = v; sub.eligReason = why; sub.updatedAt = P.now(); put('submissions', sub); log(s, 'קביעת זכאות', sub.id, v + (why ? ': ' + why : '')); return summary(s, sub);
      },
      saveGap: function (s, p) {
        admin(s); var sub = visible(s, p.submissionId), r = p.id ? get('gaps', str(p.id)) : { id: P.uuid().slice(0, 8), submissionId: sub.id }; need(r && r.submissionId === sub.id, 'הפער לא נמצא.');
        r.type = oneOf(ENUM.gapType, p.type || r.type, 'סוג'); r.text = str(p.text !== undefined ? p.text : r.text); need(r.text, 'יש לפרט את הפער.');
        r.status = oneOf(ENUM.gapStatus, p.status || r.status || 'פתוח', 'סטטוס'); r.note = str(p.note !== undefined ? p.note : r.note); r.updatedBy = s.name; r.updatedAt = P.now();
        put('gaps', r); log(s, p.id ? 'עדכון פער' : 'הוספת פער', sub.id, r.type + ' · ' + r.status); return r;
      },
      saveDocument: function (s, p) {
        admin(s); var sub = visible(s, p.submissionId), r = p.id ? get('documents', str(p.id)) : { id: P.uuid().slice(0, 8), submissionId: sub.id }; need(r && r.submissionId === sub.id, 'המסמך לא נמצא.');
        if (p.kind !== undefined) r.kind = str(p.kind); if (p.name !== undefined) r.name = str(p.name); if (p.drive !== undefined) r.driveId = driveId(p.drive);
        if (p.text !== undefined) { var t = str(p.text, 80000); put('texts', { id: r.id, submissionId: sub.id, text: t.slice(0, 40000), text2: t.slice(40000) }); }
        r.textStatus = str(p.textStatus !== undefined ? p.textStatus : r.textStatus) || 'אין תמלול'; need(r.name, 'יש לתת שם למסמך.');
        put('documents', r); log(s, 'עדכון מסמך', sub.id, r.name); return { id: r.id };
      },
      saveUser: function (s, p) {
        admin(s); var r = p.id ? get('users', str(p.id)) : { id: P.uuid().slice(0, 8), salt: '', hash: '', inviteHash: '', inviteExp: '', lastLogin: '' }; need(r, 'המשתמש לא נמצא.');
        need(!p.id || !isOwner(r) || r.id === s.id, 'רק ' + r.name + ' יכול/ה לערוך את הפרטים האלה.', 'forbidden'); if (p.id && isOwner(r)) need(str(p.email, 200).toLowerCase() === r.email, 'כתובת הבורר הסופי נקבעת בקובץ ההגדרות של השרת.');
        need(isOwner(r) || str(p.email, 200).toLowerCase() !== P.owner().toLowerCase(), 'הכתובת הזו שמורה לבורר הסופי.');
        r.name = str(p.name, 100); r.email = str(p.email, 200).toLowerCase(); r.role = oneOf(ENUM.role, p.role, 'תפקיד'); r.perm = r.role === 'admin' ? 'approve' : oneOf(ENUM.perm, p.perm, 'הרשאה');
        need(r.name, 'יש למלא שם.'); need(isEmail(r.email), 'כתובת הדוא"ל אינה תקינה.');
        r.district = r.role === 'district' ? oneOf(DISTRICTS, p.district, 'מחוז') : ''; var on = p.active === false ? 'לא' : 'כן';
        need(!(r.id === s.id && (on === 'לא' || r.role !== 'admin')), 'אי אפשר להסיר את הרשאת הניהול של עצמך.'); r.active = on;
        need(!rows('users').some(function (u) { return u.id !== r.id && u.email.toLowerCase() === r.email && u.role === r.role && u.district === r.district; }), 'כבר קיים משתמש כזה.');
        if (r.role !== 'district') need(!rows('users').some(function (u) { return u.id !== r.id && u.email.toLowerCase() === r.email && u.role !== 'district'; }), 'הדוא"ל כבר רשום למשתמש אחר.');
        put('users', r); log(s, 'עדכון משתמש', '', r.name + ' · ' + r.role + ' · ' + r.perm + ' · פעיל: ' + r.active);
        if (r.active !== 'כן' || r.role !== 'national') dropAssignments(function (a) { return a.userId === r.id; });
        if (p.invite) inviteUser(s, r); return publicUser(r);
      },
      inviteUser: function (s, p) { admin(s); var u = get('users', str(p.id)); need(u && u.active === 'כן', 'המשתמש אינו פעיל.'); inviteUser(s, u); return { ok: true }; },
      setDistrictPassword: function (s, p) {
        admin(s); var d = oneOf(DISTRICTS, p.district, 'מחוז'), pw = str(p.password, 200); need(pw.length >= CONFIG.minPassword, 'סיסמת המחוז צריכה לכלול לפחות ' + CONFIG.minPassword + ' תווים.');
        var salt = P.uuid(); put('districts', { id: d, salt: salt, hash: hashPw(salt, pw) }); P.cache.remove('f:d' + d); log(s, 'קביעת סיסמת מחוז', '', d); return { ok: true };
      },
      assign: function (s, p) {
        admin(s); var sub = visible(s, p.id), ids = (p.users || []).map(String), U = byId(rows('users'));
        ids.forEach(function (u) { need(U[u] && U[u].role === 'national' && U[u].active === 'כן', 'אפשר להקצות רק חברי ועדה ארצית פעילים.'); });
        rows('assignments').filter(function (a) { return a.submissionId === sub.id && ids.indexOf(a.userId) < 0; }).forEach(function (a) { del('assignments', a.id); });
        ids.forEach(function (u) { put('assignments', { id: sub.id + '|' + u, submissionId: sub.id, userId: u }); });
        log(s, 'הקצאת חברי ועדה', sub.id, ids.map(function (u) { return U[u].name; }).join(', ')); return detail(s, sub, true);
      },
      saveInterview: function (s, p) {
        admin(s); var sub = visible(s, p.id), cur = get('interviews', sub.id), U = byId(rows('users'));
        var r = cur || { id: sub.id, status: 'draft', eventId: '', sentAt: '', sentBy: '' };
        r.date = str(p.date); r.time = str(p.time); r.duration = num(p.duration) || 30; r.link = str(p.link, 1000); r.location = str(p.location); r.notes = str(p.notes);
        need(!r.link || /^https:\/\/\S+$/.test(r.link), 'הקישור צריך להתחיל ב-https://');
        var ids = (p.members || []).map(String);
        ids.forEach(function (u) { need(U[u] && U[u].active === 'כן' && U[u].role !== 'district', 'הרכב הוועדה כולל משתמש לא מתאים.'); });
        r.members = ids.join(','); r.memberNames = ids.map(function (u) { return U[u].name; }).join(', ');
        if (p.send) {
          need((get('decisions', sub.id) || {}).status !== 'approved', sub.name + ': כבר אושרה החלטה ביוזמה זו.');
          need(/^\d{4}-\d\d-\d\d$/.test(r.date) && /^\d\d:\d\d$/.test(r.time), 'יש למלא תאריך ושעה.'); need(P.isFuture(r.date, r.time), 'מועד הריאיון כבר עבר.');
          need(r.link || r.location, 'יש להוסיף קישור לפגישה או מקום.'); need(ids.length, 'יש לבחור את הרכב הוועדה.'); need(r.duration >= 5 && r.duration <= 480, 'משך הריאיון אינו תקין.');
          need(sub.eligibility !== 'לא זכאית', sub.name + ': היוזמה סומנה כלא זכאית.');
          confirmFirst(p, [sub.eligibility === 'בבדיקה' && sub.name + ': הזכאות עדיין בבדיקה.', calc(sub).written === null && sub.name + ': עדיין אין דירוג משותף של המחוז ושל EFL.'].concat(clash(sub.id, r.date, r.time, r.duration, ids)));
          var url = P.siteUrl() + '#/submission/' + sub.id;
          r.eventId = P.calendar.send({ eventId: r.status === 'sent' ? r.eventId : '', title: 'ריאיון: ' + sub.name + ' | מעבדת השלומות', date: r.date, time: r.time, duration: Number(r.duration), location: r.link || r.location,
            guests: ids.map(function (u) { return U[u].email; }),
            description: 'ריאיון בוועדה הארצית של מעבדת השלומות\n\nהיוזמה: ' + sub.name + '\nהמסגרת: ' + sub.org + ' (מחוז ' + sub.district + ')\n' + (r.link ? 'קישור לפגישה: ' + r.link + '\n' : '') + (r.location ? 'מקום: ' + r.location + '\n' : '') + (r.notes ? '\n' + r.notes + '\n' : '') + '\nתיק היוזמה וטופס ההערכה: ' + url });
          var had = r.status === 'sent'; r.status = 'sent'; r.sentAt = P.now(); r.sentBy = s.name;
          dropAssignments(function (a) { return a.submissionId === sub.id && ids.indexOf(a.userId) < 0; });
          ids.forEach(function (u) { if (U[u].role === 'national') put('assignments', { id: sub.id + '|' + u, submissionId: sub.id, userId: u }); });
          log(s, had ? 'עדכון זימון לריאיון' : 'שליחת זימון לריאיון', sub.id, heDate(r.date) + ' ' + r.time + ' · ' + r.memberNames);
        }
        put('interviews', r); return detail(s, sub, true);
      },
      cancelInterview: function (s, p) {
        admin(s); var sub = visible(s, p.id), r = get('interviews', sub.id); need(r && r.status === 'sent', 'אין זימון פעיל.');
        P.calendar.cancel(r.eventId); r.status = 'cancelled'; r.eventId = ''; r.sentAt = P.now(); put('interviews', r); dropAssignments(function (a) { return a.submissionId === sub.id; }); log(s, 'ביטול זימון לריאיון', sub.id); return detail(s, sub, true);
      },
      /* יום ראיונות: אותו קישור והרכב לכמה יוזמות. נבדק הכול לפני שנשלח הזימון הראשון. */
      saveSchedule: function (s, p) {
        admin(s); var items = p.items || [], ids = (p.members || []).map(String), warn = []; need(items.length && items.length <= 12, 'אפשר לשלוח עד 12 זימונים בבת אחת.');
        items.forEach(function (x, i) {
          var sub = visible(s, x.id), iv = get('interviews', sub.id); need(!(iv && iv.status === 'sent'), sub.name + ': כבר נשלח זימון.');
          items.slice(0, i).forEach(function (y) { need(mins(y.time) >= mins(x.time) + Number(p.duration) || mins(y.time) + Number(p.duration) <= mins(x.time), 'יש חפיפה בין הראיונות ברשימה.'); });
          if (sub.eligibility === 'בבדיקה') warn.push(sub.name + ': הזכאות עדיין בבדיקה.'); if (calc(sub).written === null) warn.push(sub.name + ': עדיין אין דירוג משותף של המחוז ושל EFL.'); warn = warn.concat(clash(sub.id, p.date, x.time, p.duration, ids));
        });
        confirmFirst(p, warn);
        items.forEach(function (x) { act.saveInterview(s, { id: x.id, date: p.date, time: x.time, duration: p.duration, link: p.link, location: p.location, notes: p.notes, members: ids, send: true, confirm: true }); });
        return { sent: items.length };
      },
      remind: function (s, p) {
        admin(s); var M = missing(), n = 0;
        (p.users || []).map(String).forEach(function (id) {
          var u = get('users', id); need(u && u.active === 'כן', 'המשתמש אינו פעיל.'); var m = M.filter(function (x) { return x.userId === id || (x.members || []).some(function (y) { return y.id === id; }); })[0]; if (!m) return;
          var me1 = m.members ? m.members.filter(function (y) { return y.id === id; })[0] : m, L = me1.items; if (!L.length) return;
          var what = 'נשארו לך לדירוג:\n' + L.map(function (x) { return '• ' + x; }).join('\n');
          P.mail({ to: u.email, subject: 'תזכורת: יוזמות לדירוג | מעבדת השלומות', body: 'שלום ' + u.name + ',\n\nכדי שנוכל להתקדם בתהליך הבחירה, חסר לנו עוד משהו ממך' + (m.kind === 'district' ? ' בוועדת מחוז ' + m.district : m.kind === 'efl' ? ' בצוות EFL' : ' בוועדה הארצית') + '.\n' + what + '\n\nכניסה למערכת: ' + P.siteUrl() + '\n\nאם משהו מעכב אותך, אפשר להשיב להודעה הזו.\nצוות EFL' });
          u.remindedAt = P.now(); put('users', u); n++;
        });
        need(n, 'אין הערכות חסרות למי שנבחרו.'); log(s, 'שליחת תזכורת', '', n + ' נמענים'); return { sent: n };
      },
      draftMessage: function (s, p) {
        admin(s); var sub = visible(s, p.id), type = oneOf(ENUM.msgType, p.type, 'סוג הודעה'), g = [];
        if (type === 'פנייה להשלמות') { g = rows('gaps').filter(function (x) { return x.submissionId === sub.id && (p.gaps || []).indexOf(x.id) >= 0; }); need(g.length, 'יש לבחור לפחות פער אחד.'); need(/^\d{4}-\d\d-\d\d$/.test(p.due || ''), 'יש לבחור תאריך יעד.'); need(p.due >= P.now().slice(0, 10), 'תאריך היעד כבר עבר.'); }
        return newMessage(s, sub, type, g, g.length ? p.due : '');
      },
      /* הכנת טיוטות לכמה יוזמות. ליוזמה שיש לה כבר טיוטה מאותו סוג לא נוצרת כפילות. */
      draftMany: function (s, p) {
        admin(s); var made = [], skip = 0;
        (p.ids || []).slice(0, 60).forEach(function (id) {
          var sub = visible(s, id), type = p.type === 'auto' ? expectedType(sub, calc(sub), get('interviews', sub.id)) : oneOf(ENUM.msgType, p.type, 'סוג'), g = [];
          if (type === 'פנייה להשלמות') { g = rows('gaps').filter(function (x) { return x.submissionId === sub.id && x.status === 'פתוח' && !x.askedAt; }); need(/^\d{4}-\d\d-\d\d$/.test(p.due || ''), 'יש לבחור תאריך יעד.'); if (!g.length) type = ''; }
          if (!type || rows('messages').some(function (m) { return m.submissionId === id && m.type === type && m.status !== 'נשלחה'; })) { skip++; return; }
          made.push(newMessage(s, sub, type, g, g.length ? p.due : '').id);
        });
        return { made: made, skipped: skip };
      },
      saveMessage: function (s, p) {
        admin(s); var r = get('messages', str(p.id)); need(r && r.status !== 'נשלחה', 'אי אפשר לערוך הודעה שנשלחה.');
        if (p.remove) { del('messages', r.id); return { removed: true }; }
        var to = str(p.to, 300), sj = str(p.subject, 300), bd = str(p.body, 10000), changed = to !== r.to || sj !== r.subject || bd !== r.body, was = r.updatedAt;
        r.to = to; r.subject = sj; r.body = bd; r.status = p.approve || p.send ? 'אושרה' : 'טיוטה'; r.updatedBy = s.name;
        if (p.approve || p.send) { r.updatedAt = was; checkMessage(r, p); } else if (changed) r.updatedAt = was; // המועד נשאר מועד ההכנה, כדי לזהות טיוטה שההחלטה השתנתה אחריה
        put('messages', r); return p.send ? sendMessage(s, r) : r;
      },
      approveMany: function (s, p) { admin(s); var bad = [], n = 0; (p.ids || []).forEach(function (id) { var r = get('messages', String(id)); if (!r || r.status !== 'טיוטה') return; try { checkMessage(r, { confirm: true }); r.status = 'אושרה'; r.updatedBy = s.name; put('messages', r); n++; } catch (e) { if (!(e instanceof Fail)) throw e; bad.push(e.message); } }); return { done: n, problems: bad }; },
      sendMany: function (s, p) {
        admin(s); var bad = [], n = 0; need((p.ids || []).length <= 10, 'אפשר לשלוח עד 10 הודעות בכל פעם.');
        p.ids.forEach(function (id) { var r = get('messages', String(id)); if (!r || r.status !== 'אושרה') return; try { checkMessage(r, {}); sendMessage(s, r); n++; } catch (e) { if (!(e instanceof Fail)) throw e; bad.push(e.message); } });
        return { done: n, problems: bad };
      },
      report: function (s, p) { admin(s); return (p.ids || []).map(function (id) { return detail(s, visible(s, id), true); }); },
      log: function (s) { admin(s); return P.db.all('log').slice(-500).reverse(); },
      importData: function (s, p) {
        admin(s); var n = { submissions: 0, gaps: 0, documents: 0, fields: 0, skipped: 0 }, have = byId(rows('submissions')), fresh = {};
        var batch = { submissions: [], gaps: [], documents: [], texts: [], formFields: [] };
        (p.submissions || []).forEach(function (x) {
          var id = str(x.id, 40); need(id && x.name && x.org && DISTRICTS.indexOf(x.district) >= 0, 'שורה לא תקינה בקובץ: ' + (x.name || x.id));
          if (have[id]) { n.skipped++; return; }
          var r = {}; S.submissions[1].forEach(function (c) { r[c[0]] = str(x[c[0]]); }); r.eligibility = ENUM.eligibility.indexOf(r.eligibility) >= 0 ? r.eligibility : 'בבדיקה'; r.updatedAt = P.now(); batch.submissions.push(r); fresh[id] = 1; n.submissions++;
        });
        var gapIds = byId(rows('gaps')), docIds = byId(rows('documents'));
        (p.gaps || []).forEach(function (g) { var id = str(g.id, 40); if (gapIds[id] || !(fresh[g.submissionId] || have[g.submissionId])) return; batch.gaps.push({ id: id, submissionId: str(g.submissionId), type: oneOf(ENUM.gapType, g.type, 'סוג פער'), text: str(g.text), status: oneOf(ENUM.gapStatus, g.status, 'סטטוס'), note: '', askedAt: '', due: '', updatedBy: 'ייבוא', updatedAt: P.now() }); n.gaps++; });
        var linked = {}; if ((p.documents || []).length) rows('documents').forEach(function (d) { if (d.driveId) linked[d.submissionId + '|' + d.driveId] = 1; });
        (p.documents || []).forEach(function (d) { var id = str(d.id, 40); if (d.driveId && linked[d.submissionId + '|' + d.driveId]) return; if (docIds[id] || !(fresh[d.submissionId] || have[d.submissionId])) return; var t = str(d.text, 80000); batch.documents.push({ id: id, submissionId: str(d.submissionId), kind: str(d.kind), name: str(d.name), driveId: d.driveId ? driveId(d.driveId) : '', textStatus: str(d.textStatus) }); if (t) batch.texts.push({ id: id, submissionId: str(d.submissionId), text: t.slice(0, 40000), text2: t.slice(40000) }); n.documents++; });
        var ffIds = (p.fields || []).length ? byId(rows('formFields')) : {};
        (p.fields || []).forEach(function (f) { var id = str(f.id, 40); if (ffIds[id] || !(fresh[f.submissionId] || have[f.submissionId])) return; batch.formFields.push({ id: id, submissionId: str(f.submissionId), section: str(f.section), label: str(f.label), value: str(f.value, 20000) }); n.fields++; });
        ['submissions', 'gaps', 'documents', 'texts', 'formFields'].forEach(function (t) { if (batch[t].length) { P.db.appendMany(t, batch[t]); delete memo[t]; } });
        log(s, 'ייבוא נתונים', '', JSON.stringify(n)); return n;
      },
      /* מתאים קבצים שהועלו בטופס (קישורי Drive) לתמלולים לפי שם הקובץ. מטפל בכל קריאה במספר מוגבל. */
      linkDrive: function (s, p) {
        admin(s); if (p && p.retry) rows('documents').forEach(function (d) { if (d.driveId && d.name.indexOf('קובץ ללא גישה') === 0) { d.name = ''; put('documents', d); } }); var docs = rows('documents'), todo = docs.filter(function (d) { return d.driveId && !d.name; }).slice(0, 40), key = function (n) { return String(n).replace(/\d{9}/g, '').toLowerCase().replace(/[^a-z0-9\u05d0-\u05ea]/g, ''); };
        var ok = 0, bad = 0;
        todo.forEach(function (d) {
          var name; try { name = P.drive.name(d.driveId); } catch (e) { d.name = 'קובץ ללא גישה (' + d.kind + ')'; put('documents', d); bad++; return; }
          var hit = rows('documents').filter(function (t) { return t.submissionId === d.submissionId && !t.driveId && key(t.name) === key(name); })[0];
          if (hit) { hit.driveId = d.driveId; put('documents', hit); del('documents', d.id); } else { d.name = name.replace(/\s*\(?\d{9}\)?/g, '').trim() || 'קובץ (' + d.kind + ')'; d.textStatus = 'אין תמלול'; put('documents', d); } ok++;
        });
        return { linked: ok, failed: bad, left: rows('documents').filter(function (d) { return d.driveId && !d.name; }).length };
      }
    };
    function inviteUser(s, u) {
      if (u.role === 'district') P.mail({ to: u.email, subject: 'הזמנה לוועדה המחוזית | מעבדת השלומות', body: 'שלום ' + u.name + ',\n\nצוות EFL הוסיף אותך לוועדה המחוזית של מחוז ' + u.district + ' במעבדת השלומות.\nכניסה למערכת: ' + P.siteUrl() + '\nבחרו "ועדה מחוזית", את המחוז ואת שמכם. את סיסמת המחוז תקבלו בנפרד מצוות EFL.\n\nצוות EFL' });
      else invite(u, false);
      log(s, 'שליחת הזמנה למשתמש', '', u.name);
    }
    function driveId(v) { v = str(v, 500); if (!v) return ''; var m = v.match(/[-\w]{25,}/); need(m, 'קישור Drive לא תקין.'); return m[0]; }

    return {
      handle: function (req) {
        memo = {};
        try {
          var a = String(req.action || ''), p = req.payload || {};
          if (Object.prototype.hasOwnProperty.call(open, a)) return { ok: true, data: open[a](p) };
          need(Object.prototype.hasOwnProperty.call(act, a), 'פעולה לא מוכרת.');
          return { ok: true, data: act[a](auth(req.token), p, req.token) };
        } catch (e) {
          if (e instanceof Fail) return { ok: false, error: e.message, code: e.code };
          P.error(e); return { ok: false, error: 'אירעה תקלה במערכת. נסו שוב, ואם היא חוזרת פנו לצוות EFL.', code: 'server' };
        }
      },
      /* initial: סיסמה התחלתית מההגדרות. בלעדיה נשלח קישור לבחירת סיסמה. לא דורס סיסמה שכבר נבחרה. */
      firstAdmin: function (name, email, initial) {
        memo = {}; var u = rows('users').filter(function (x) { return x.role === 'admin' && x.email === email.toLowerCase(); })[0] ||
          { id: P.uuid().slice(0, 8), name: name, email: email.toLowerCase(), role: 'admin', district: '', perm: 'approve', active: 'כן', salt: '', hash: '', lastLogin: '' };
        if (initial) { if (!u.hash) { u.salt = P.uuid(); u.hash = hashPw(u.salt, initial); u.tempPw = 'כן'; put('users', u); } return ''; }
        return invite(u, false);
      }
    };
  }

  function template(type, sub, dec, iv, gaps, due) {
    var when = iv && iv.date ? 'מועד הריאיון: ' + heDate(iv.date) + ' בשעה ' + iv.time + ' (כ-' + iv.duration + ' דקות)\n' + (iv.link ? 'קישור לפגישה: ' + iv.link + '\n' : '') + (iv.location ? 'מקום: ' + iv.location + '\n' : '') : 'מועד הריאיון: [להשלים]\n';
    var hi = 'שלום ' + (sub.contact || 'רב') + ',\n\nתודה שהגשתם את היוזמה "' + sub.name + '" (' + sub.org + ') למעבדת השלומות.\n\n', sign = '\n\nבברכה,\nצוות Education for Life\noffice@efl.org.il', b, grant = dec.amount !== '' && dec.amount !== undefined ? Number(dec.amount).toLocaleString('en-US') + ' ש"ח' : '[להשלים סכום]';
    if (type === 'מעבר לשלב הארצי') b = 'אנחנו שמחים לבשר שהיוזמה עוברת לשלב הארצי, שבו תציגו אותה בפני ועדת הבחירה בריאיון.\n\n' + when + '\nכדאי להכין הצגה קצרה: מה הצורך, מה תעשו, מה מובילים בני הנוער ואיך תדעו שהיוזמה הצליחה.\n\nהשלב הבא: אשרו לנו את הגעתכם במענה להודעה זו.';
    if (type === 'פנייה להשלמות') b = 'עברנו על ההגשה, וכדי להמשיך בבדיקה חסרים לנו כמה פרטים:\n\n' + gaps.map(function (g, i) { return (i + 1) + '. ' + g.text; }).join('\n') + '\n\nהשלב הבא: שלחו את ההשלמות במענה להודעה זו עד ' + heDate(due) + '. אם משהו לא ברור או שצריך עוד זמן, כתבו לנו.';
    if (type === 'אי־עמידה בתנאי הסף') b = 'בדקנו את ההגשה מול תנאי הסף של הקול הקורא, והיא לא תוכל להמשיך לשלב ההערכה במחזור הזה.\nהסיבה: ' + (sub.eligReason || '[להשלים סיבה]') + '\n\nאנחנו יודעים שהושקעה מחשבה בהכנת היוזמה, ומעריכים את הרצון לקדם שלומות במסגרת שלכם.\n\nהשלב הבא: אם נראה לכם שנפלה טעות, אפשר להשיב להודעה זו.';
    if (type === 'עדכון מועד הריאיון') b = 'פרטי הריאיון שלכם בוועדה הארצית השתנו. אלה הפרטים המעודכנים:\n\n' + when + '\nאנחנו מתנצלים על השינוי.\n\nהשלב הבא: אשרו לנו במענה להודעה זו שהמועד מתאים.';
    if (type === 'ביטול הריאיון') b = 'הריאיון שנקבע ליוזמה בוועדה הארצית בוטל.\nאנחנו מתנצלים על השינוי ויודעים שנערכתם אליו.\n\nהשלב הבא: [להשלים: מועד חדש או עדכון על ההמשך]';
    if (type === 'אי־מעבר') b = 'הוועדה המחוזית בחנה את ההגשות במחוז, והיוזמה שלכם לא עוברת הפעם לשלב הארצי.\nאנחנו יודעים שהושקעו בה מחשבה ועבודה, ומעריכים את המחויבות שלכם למסגרת ולקהילה.\n\nהשלב הבא: אם תרצו לשמוע מה עלה בוועדה, אפשר להשיב להודעה זו.';
    if (type === 'זכייה') b = 'אנחנו שמחים לבשר שהיוזמה נבחרה לקבל מענק של ' + grant + '.\n\nהשלב הבא: נשלח אליכם כתב קבלת מענק לחתימה ואת רשימת המסמכים להשלמה. הזכייה נכנסת לתוקף לאחר החתימה, השלמת המסמכים ואישור תוכנית העבודה והתקציב.';
    if (type === 'זכייה בכפוף להתאמות') b = 'אנחנו שמחים לבשר שהיוזמה נבחרה לקבל מענק של ' + grant + ', בכפוף להתאמות הבאות:\n' + (dec.conditions || '[להשלים תנאים]') + '\n\nהשלב הבא: שלחו לנו תוכנית עבודה ותקציב מעודכנים לפי ההתאמות. הזכייה נכנסת לתוקף לאחר אישורם וחתימה על כתב קבלת מענק.';
    if (type === 'רשימת המתנה') b = 'ועדת הבחירה הארצית התרשמה מהיוזמה והחליטה לכלול אותה ברשימת ההמתנה.\nאם יתפנה תקציב במחזור הנוכחי, ניצור איתכם קשר.\n\nהשלב הבא: אין צורך לעשות דבר כרגע. נעדכן אתכם בכל שינוי.';
    if (type === 'אי־בחירה') b = 'ועדת הבחירה הארצית סיימה את הדיון, והיוזמה שלכם לא נבחרה למענק במחזור הנוכחי.\nתודה על ההכנה ועל הריאיון. ההיכרות עם העשייה שלכם הייתה חשובה לנו.\n\nהשלב הבא: אם תרצו לשמוע מה עלה בוועדה, אפשר להשיב להודעה זו.';
    return { subject: 'מעבדת השלומות | ' + sub.name, body: hi + b + sign };
  }

  return { create: create, SCHEMA: S, CONFIG: CONFIG, ENUM: ENUM, DQ: DQ, NQ: NQ, DISTRICTS: DISTRICTS };
})();
if (typeof module !== 'undefined') module.exports = LabCore;
