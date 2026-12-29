/* הפקת PDF: בונה עמודי A4 בעברית, מצלם אותם ושומר קובץ להורדה. */
var Report = (function () {
  function kv(list) { return h('dl', { class: 'kv' }, list.filter(function (x) { return x[1] !== '' && x[1] !== null && x[1] !== undefined; }).map(function (x) { return [h('dt', {}, x[0]), h('dd', {}, String(x[1]))]; })); }
  function table(head, body) { return h('table', {}, h('thead', {}, h('tr', {}, head.map(function (c) { return h('th', {}, c); }))), h('tbody', {}, body.map(function (r) { return h('tr', {}, r.map(function (c) { return h('td', {}, c === '' || c === null || c === undefined ? '–' : String(c)); })); }))); }
  function text(title, t) { // טקסט ארוך מחולק לפסקאות כדי שיוכל לעבור בין עמודים
    if (!t) return []; var out = [h('h3', {}, title)];
    String(t).split(/\n+/).forEach(function (p) { while (p.length > 600) { var i = p.lastIndexOf(' ', 600); if (i < 200) i = 600; out.push(h('p', {}, p.slice(0, i))); p = p.slice(i).trim(); } if (p) out.push(h('p', {}, p)); });
    return out;
  }
  function blocks(d) {
    var s = d.sub, c = d.calc, e = d.districtEval, x = d.decision || {}, iv = d.interview, b = [];
    b.push(h('div', {}, h('p', { class: 'small' }, 'תיעוד הערכות | מחזור תשפ״ז'), h('h1', {}, s.name)), kv([['מסגרת', s.org], ['מחוז', s.district], ['סכום מבוקש', UI.money(s.amount)], ['זכאות', s.eligibility], ['שלב', c.stage]]));
    b = b.concat(text('תיאור היוזמה', s.description));
    b.push(h('h2', {}, 'סיכום ציונים'), table(['ציון ההצעה הכתובה', 'ציון הריאיון', 'בונוס', 'ציון סופי'], [[UI.score(c.written), UI.score(c.interview) + (c.required ? ' (' + c.done + ' מתוך ' + c.required + ' הערכות)' : ''), c.bonus, UI.score(c.final) + (c.provisional ? ' (זמני)' : '')]]));
    b.push(h('h2', {}, 'הדירוג המשותף של המחוז ושל EFL'));
    if (e) {
      b.push(table(['ממוצע המחוז', 'ממוצע EFL', 'ציון משותף'], [[UI.score(e.d) + ' (' + e.dn + ' דירוגים)', UI.score(e.e) + ' (' + e.en + ' דירוגים)', e.total]]));
      var rows = []; LAB_TEXT.district.forEach(function (g) { g.items.forEach(function (q) { rows.push([q[1], e[q[0]], LabMeta.dq[q[0]]]); }); }); rows.push(['ציון משותף', e.total, 100]);
      b.push(table(['קריטריון', 'ניקוד משותף', 'מרבי'], rows), kv([['המלצה', e.reco]]));
      (d.scoresAll || []).forEach(function (x) {
        b.push(h('h3', {}, x.userName + ' (' + x.side + ')' + (x.status === 'abstain' ? ': לא השתתף/ה בדירוג בשל קשר ליוזמה' : ' | ' + x.total + ' מתוך 100'))); if (x.status === 'abstain') return;
        b.push(table(Object.keys(LabMeta.dq).map(function (k) { return k.slice(1).replace('a', 'א').replace('b', 'ב').replace('c', 'ג'); }), [Object.keys(LabMeta.dq).map(function (k) { return x[k]; })]), kv([['המלצה', x.reco], ['מטעם מועצה', x.council], ['המועצה תקינה', x.councilValid], ['מיישמת את ״מתחברים״', x.mithabrim], ['לבירור', x.councilCheck], ['נשלח', UI.date(x.submittedAt)]]));
        b = b.concat(text('נימוק', x.reason), text('לבירור בוועדה הארצית', x.askNational));
      });
      if (d.picks.approvedAt) b.push(h('p', {}, (c.picked ? 'היוזמה נכללה בהמלצות המחוז' : 'היוזמה לא נכללה בהמלצות המחוז') + ' שאושרו בידי ' + d.picks.approvedBy + ', ' + UI.date(d.picks.approvedAt) + '.' + (d.picks.rationale ? ' נימוק: ' + d.picks.rationale : '')));
    } else b.push(h('p', {}, 'טרם מולאה הערכה.'));
    if (iv) b.push(h('h2', {}, 'ריאיון'), kv([['מועד', UI.date(iv.date + ' ' + iv.time)], ['הרכב', iv.memberNames], ['סטטוס', { draft: 'טיוטה', sent: 'זימון נשלח', cancelled: 'בוטל' }[iv.status]]]));
    b.push(h('h2', {}, 'הערכות אישיות בוועדה הארצית')); var done = d.nationalEvals.filter(function (n) { return n.status !== 'draft'; });
    if (!done.length) b.push(h('p', {}, 'טרם נשלחו הערכות.'));
    done.forEach(function (n) {
      b.push(h('h3', {}, n.userName + (n.status === 'abstain' ? ': לא השתתף/ה בהערכה בשל קשר ליוזמה' : ' | ' + n.total + ' מתוך 100')));
      if (n.status === 'abstain') return;
      b.push(table(LAB_TEXT.national.map(function (q) { return q[1]; }), [LAB_TEXT.national.map(function (q) { return n[q[0]] + ' מתוך 25'; })]), kv([['המלצה', n.reco], ['נשלח', UI.date(n.submittedAt)], ['בסיס לבונוס', n.bonusBasis]]));
      b = b.concat(text('מה השפיע על ההמלצה', n.reason), text('דוגמה התומכת בבונוס', n.bonusEvidence), text('תנאי או שינוי נדרש', n.condition));
    });
    b.push(h('h2', {}, 'החלטת הוועדה הארצית'));
    if (x.id) { b.push(kv([['סטטוס', x.status === 'approved' ? 'החלטה סופית של ' + x.approvedBy + ', ' + UI.date(x.approvedAt) : 'טיוטה'], ['המלצת הוועדה הארצית', x.committee], ['החלטה', x.decision], ['סכום המענק', x.amount === '' ? '' : UI.money(x.amount)], ['ציון סופי באישור', x.finalScore], ['בונוס', 'קהילה ' + (x.bonus1 || 0) + ', שילוב ' + (x.bonus2 || 0) + ', הרחבה ' + (x.bonus3 || 0)]])); b = b.concat(text('נימוק הבונוס', x.bonusReason), text('שיקולי עדיפות ואיזון', x.balance), text('תנאים', x.conditions)); }
    else b.push(h('p', {}, 'טרם נרשמה החלטה.'));
    if (d.gaps.length) b.push(h('h2', {}, 'פערים והשלמות'), table(['סוג', 'פירוט', 'סטטוס', 'מענה'], d.gaps.map(function (g) { return [g.type, g.text, g.status, g.note]; })));
    return b;
  }
  function page(name) { return h('div', { class: 'pg', dir: 'rtl' }, h('div', { class: 'ph' }, h('img', { src: 'assets/efl.png', alt: '' }), h('b', {}, 'מעבדת השלומות'), h('span', { class: 'lg' }, h('img', { src: 'assets/council.png', alt: '' }), h('img', { src: 'assets/ministry.png', alt: '' }))), h('div', { class: 'pc' }), h('div', { class: 'pf' }, h('span', {}, name), h('span', { class: 'no' }))); }
  function layout(root, d) {
    var LIMIT = 1123 - 22 - 34, pages = [], pg, box;
    function open() { pg = page(d.sub.name); root.append(pg); box = pg.querySelector('.pc'); pages.push(pg); }
    function fits() { return box.getBoundingClientRect().bottom - pg.getBoundingClientRect().top <= LIMIT; }
    open(); var list = blocks(d);
    list.forEach(function (b, i) {
      box.append(b);
      var head = /^H[23]$/.test(b.tagName);
      if (head && list[i + 1]) { var probe = list[i + 1].cloneNode(true); box.append(probe); var ok = fits() || list[i + 1].tagName === 'TABLE' && list[i + 1].rows.length > 8; probe.remove(); if (ok && fits()) return; if (box.children.length > 1) { b.remove(); open(); box.append(b); } return; }
      if (fits()) return;
      if (b.tagName === 'TABLE') { // טבלה ארוכה נחתכת בין שורות והכותרת חוזרת
        var cur = b, rows = Array.prototype.slice.call(b.tBodies[0].rows), rest = [];
        while (!fits() && cur.tBodies[0].rows.length > 1) { rest.unshift(cur.tBodies[0].lastElementChild); rest[0].remove(); }
        if (!fits() && box.children.length > 1) { rest = rows; b.remove(); }
        while (rest.length) { open(); cur = b.cloneNode(true); cur.tBodies[0].replaceChildren(); box.append(cur); while (rest.length) { cur.tBodies[0].append(rest[0]); if (!fits() && cur.tBodies[0].rows.length > 1) { rest[0].remove(); break; } rest.shift(); } }
      } else if (box.children.length > 1) { b.remove(); open(); box.append(b); }
    });
    pages.forEach(function (p, i) { p.querySelector('.no').textContent = 'עמוד ' + (i + 1) + ' מתוך ' + pages.length + ' | הופק ' + new Date().toLocaleDateString('he-IL'); });
    return pages;
  }
  async function make(list, filename) {
    await Promise.all([UI.script('vendor/jspdf.umd.min.js'), UI.script('vendor/html-to-image.js'), document.fonts.ready]);
    var root = h('div', { id: 'paper' }); document.body.append(root); UI.busy(true);
    try {
      var pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), first = true;
      for (var d of list) {
        root.replaceChildren(); var pages = layout(root, d);
        await Promise.all(Array.prototype.map.call(root.querySelectorAll('img'), function (i) { return i.decode().catch(function () {}); }));
        var font = Report._font = Report._font || await htmlToImage.getFontEmbedCSS(pages[0]);
        for (var p of pages) { var url = await htmlToImage.toJpeg(p, { quality: 0.92, pixelRatio: 2, width: 794, height: 1123, fontEmbedCSS: font, backgroundColor: '#fff' }); if (!first) pdf.addPage(); first = false; pdf.addImage(url, 'JPEG', 0, 0, 210, 297); }
      }
      await UI.save(filename.replace(/[^\w\u05d0-\u05ea .-]/g, '').trim() + '.pdf', pdf.output('blob'));
    } finally { root.remove(); UI.busy(false); }
  }
  /* הדפסה עם טקסט אמיתי: אפשר לחפש ולהעתיק, ולשמור כ-PDF מתוך חלון ההדפסה */
  async function print(list) {
    await document.fonts.ready; var root = h('div', { id: 'paper', class: 'print' }); document.body.append(root);
    list.forEach(function (d) { layout(root, d); }); await Promise.all(Array.prototype.map.call(root.querySelectorAll('img'), function (i) { return i.decode().catch(function () {}); }));
    window.addEventListener('afterprint', function () { root.remove(); }, { once: true }); window.print();
  }
  return { make: make, layout: layout, print: print };
})();
