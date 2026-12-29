/**
 * Platform.js – חיבור המערכת ל-Google: גיליון, דואר, יומן ו-Drive.
 * ההגדרות (כתובת האתר, מנהלי המערכת) נמצאות בקובץ Settings שנמצא רק בעורך של Google ולא בגיטהאב.
 */
function setup() {
  if (!SETTINGS.SITE_URL) throw new Error('מלאו קודם את SITE_URL בקובץ Settings.');
  var props = PropertiesService.getScriptProperties(), ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('פתחו את העורך מתוך הגיליון: תוספים > Apps Script.');
  props.setProperty('SHEET_ID', ss.getId());
  if (!props.getProperty('PEPPER')) props.setProperty('PEPPER', Utilities.getUuid() + Utilities.getUuid());
  ss.setSpreadsheetTimeZone('Asia/Jerusalem');
  Object.keys(LabCore.SCHEMA).forEach(function (t) {
    make_(ss, t);
  });
  ['משתמשים', 'מחוזות'].forEach(function (n) { ss.getSheetByName(n).hideSheet(); });
  Calendar.Settings.get('timezone'); // בקשת הרשאה ליומן כבר בהתקנה
  DriveApp.getRootFolder();
  SETTINGS.ADMINS.forEach(function (a) { LabCore.create(platform_()).firstAdmin(a.name, a.email, SETTINGS.INITIAL_PASSWORD); });
  Logger.log('ההתקנה הושלמה. מנהלי המערכת: ' + SETTINGS.ADMINS.map(function (a) { return a.email; }).join(', '));
}

/* בונה לשונית לפי ההגדרה ב-Core. בטוח להרצה חוזרת: לא מוחק נתונים. */
function make_(ss, t) {
  var def = LabCore.SCHEMA[t], sh = ss.getSheetByName(def[0]) || ss.insertSheet(def[0]);
  if (sh.getMaxColumns() < def[1].length) sh.insertColumnsAfter(sh.getMaxColumns(), def[1].length - sh.getMaxColumns());
  sh.setRightToLeft(true);
  sh.getRange(1, 1, sh.getMaxRows(), def[1].length).setNumberFormat('@');
  sh.getRange(1, 1, 1, def[1].length).setValues([def[1].map(function (c) { return c[1]; })]).setFontWeight('bold').setBackground('#fdeec8');
  sh.setFrozenRows(1); return sh;
}

/* שולח למנהלי המערכת קישור לבחירת סיסמה */
function resendAdminLink() { SETTINGS.ADMINS.forEach(function (a) { LabCore.create(platform_()).firstAdmin(a.name, a.email); }); }

function doGet() { return ContentService.createTextOutput('מערכת מעבדת השלומות פעילה.'); }

function doPost(e) {
  var out, req, lock = LockService.getScriptLock();
  try {
    req = JSON.parse(e.postData.contents);
    // קריאות בלבד אינן צריכות נעילה; כל השאר ממתינות זו לזו כדי שלא יידרסו נתונים.
    var readOnly = ['boot', 'list', 'submission', 'texts', 'file', 'report', 'log'].indexOf(req.action) >= 0;
    if (!readOnly) lock.waitLock(25000);
    out = LabCore.create(platform_()).handle(req);
    if (!readOnly) SpreadsheetApp.flush();
  } catch (err) {
    console.error(err);
    out = { ok: false, code: 'server', error: 'המערכת עמוסה כרגע. נסו שוב בעוד רגע.' };
  } finally { try { lock.releaseLock(); } catch (x) {} }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function platform_() {
  var props = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  var ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID')), pepper = props.getProperty('PEPPER'), TZ = 'Asia/Jerusalem';
  function sheet(t) { return ss.getSheetByName(LabCore.SCHEMA[t][0]) || make_(ss, t); } // לשונית חדשה נוצרת לבד אחרי עדכון גרסה
  function keys(t) { return LabCore.SCHEMA[t][1].map(function (c) { return c[0]; }); }
  function cell(v) { v = v === undefined || v === null ? '' : String(v); return /^[=+']/.test(v) ? '\u200B' + v : v; } // מונע הפיכת טקסט לנוסחה
  function toRow(t, r) { return keys(t).map(function (k) { return cell(r[k]); }); }
  function stamp(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm:ss'); }
  function append(t, list) {
    if (!list.length) return;
    var sh = sheet(t), n = keys(t).length, at = sh.getLastRow() + 1, miss = at + list.length - 1 - sh.getMaxRows();
    if (miss > 0) sh.insertRowsAfter(sh.getMaxRows(), miss + 20);
    sh.getRange(at, 1, list.length, n).setNumberFormat('@').setValues(list.map(function (r) { return toRow(t, r); }));
  }
  function rowOf(t, id) {
    var sh = sheet(t), last = sh.getLastRow(); if (last < 2) return 0;
    var ids = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
    for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
    return 0;
  }
  function event(o) {
    var start = o.date + 'T' + o.time + ':00', p = o.date.split('-').map(Number), h = o.time.split(':').map(Number);
    var end = new Date(Date.UTC(p[0], p[1] - 1, p[2], h[0], h[1] + o.duration)).toISOString().slice(0, 19);
    return { summary: o.title, description: o.description, location: o.location, start: { dateTime: start, timeZone: TZ }, end: { dateTime: end, timeZone: TZ },
      attendees: o.guests.map(function (g) { return { email: g }; }), guestsCanModify: false, guestsCanInviteOthers: false, reminders: { useDefault: false, overrides: [{ method: 'email', minutes: 1440 }, { method: 'popup', minutes: 30 }] } };
  }
  return {
    now: function () { return stamp(new Date()); },
    addHours: function (h) { return stamp(new Date(Date.now() + h * 3600000)); },
    isFuture: function (d, t) { return d + ' ' + t > stamp(new Date()).slice(0, 16); },
    uuid: function () { return Utilities.getUuid().replace(/-/g, ''); },
    hash: function (salt, pw) {
      var k = Utilities.newBlob(salt + pepper).getBytes(), v = Utilities.computeHmacSha256Signature(Utilities.newBlob(pw).getBytes(), k);
      for (var i = 0; i < 300; i++) v = Utilities.computeHmacSha256Signature(v, k);
      return Utilities.base64Encode(v);
    },
    owner: function () { return SETTINGS.OWNER || SETTINGS.ADMINS[0].email; }, // הבורר הסופי: OWNER בהגדרות, ואם אין, המנהל הראשון ברשימה
    siteUrl: function () { return SETTINGS.SITE_URL; },
    cache: { get: function (k) { return cache.get(k); }, put: function (k, v, s) { cache.put(k, v, s); }, remove: function (k) { cache.remove(k); } },
    db: {
      all: function (t) {
        var sh = sheet(t), last = sh.getLastRow(), ks = keys(t); if (last < 2) return [];
        return sh.getRange(2, 1, last - 1, ks.length).getDisplayValues().filter(function (r) { return r[0] !== ''; }).map(function (r) { var o = {}; ks.forEach(function (k, i) { o[k] = r[i].replace(/^\u200B/, ''); }); return o; });
      },
      where: function (t, k, v) { // קורא רק את השורות הדרושות, בלי לטעון את כל התמלולים
        var sh = sheet(t), last = sh.getLastRow(), ks = keys(t), c = ks.indexOf(k) + 1; if (last < 2) return [];
        var at = []; sh.getRange(2, c, last - 1, 1).getDisplayValues().forEach(function (r, i) { if (r[0] === v) at.push(i + 2); });
        if (!at.length) return []; var a = at[0], z = at[at.length - 1], near = z - a < at.length * 3 + 5; // רצף שורות נקרא בבת אחת
        var got = near ? sh.getRange(a, 1, z - a + 1, ks.length).getDisplayValues() : at.map(function (n) { return sh.getRange(n, 1, 1, ks.length).getDisplayValues()[0]; });
        return got.filter(function (r) { return r[c - 1] === v; }).map(function (r) { var o = {}; ks.forEach(function (x, i) { o[x] = r[i].replace(/^\u200B/, ''); }); return o; });
      },
      put: function (t, r) { var n = rowOf(t, r.id); if (n) sheet(t).getRange(n, 1, 1, keys(t).length).setValues([toRow(t, r)]); else append(t, [r]); },
      del: function (t, id) { var n = rowOf(t, id); if (n) sheet(t).deleteRow(n); },
      append: function (t, r) { sheet(t).appendRow(toRow(t, r)); }, appendMany: append
    },
    mail: function (m) { MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.body, name: 'מעבדת השלומות | Education for Life', replyTo: 'office@efl.org.il',
      htmlBody: '<div dir="rtl" style="font-family:Heebo,Arial,sans-serif;font-size:16px;line-height:1.6;color:#1f2421">' + m.body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(https:\/\/[^\s]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>') + '</div>' }); },
    calendar: { // זימון יומן רשמי: Google שולח לכל המשתתפים הזמנה, עדכון או ביטול
      send: function (o) {
        if (o.eventId) try { return Calendar.Events.patch(event(o), 'primary', o.eventId, { sendUpdates: 'all' }).id; } catch (e) { console.error(e); }
        return Calendar.Events.insert(event(o), 'primary', { sendUpdates: 'all' }).id;
      },
      cancel: function (id) { try { Calendar.Events.remove('primary', id, { sendUpdates: 'all' }); } catch (e) { if (!/deleted|Not Found|410|404/i.test(String(e))) throw e; } }
    },
    drive: {
      name: function (id) { return DriveApp.getFileById(id).getName(); },
      read: function (id) {
        var f = DriveApp.getFileById(id); if (f.getSize() > 25 * 1048576) throw new Error('הקובץ גדול מדי לפתיחה מהמערכת');
        var b = f.getBlob(); return { name: f.getName(), mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
      }
    },
    error: function (e) { console.error(e && e.stack || e); }
  };
}
