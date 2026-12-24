/** AI Creator Christmas Challenge. Runs inside Gloria's Google Sheet.
 *  First time: choose "setup" at the top, press Run, then Allow. */
const SITE = 'https://norvorgloria.github.io/christmas/';
const ADMIN = 'admin@glorianorvor.com';
const API = 'https://script.google.com/macros/s/AKfycbzItMRW8363RkmlbHDTXYFsNtg2GhESddYD1M2DNd9COfQZ6cgmaT9runkyA5MdfMH4Mg/exec';
const LUMEZ = 'https://lumez.app/creator/login';
const DEADLINE = new Date('2026-12-28T18:00:00Z');
const HEAD = ['Joined','Email','Name','WhatsApp','Creator','Account','Bio','Shares','Lumez link','Profile link','Submitted','Code','Invited by','Key','Reminders','Stopped','WhatsApp nudge','Extra profiles','Extra entries','Checked 25 January'];
const COL = HEAD.reduce((o, h, i) => (o[h] = i, o), {});
const REMINDERS = [
  ['r0','2026-12-25T09:00:00Z'], // only for creators without a Lumez account
  ['r1','2026-12-25T18:00:00Z'], ['r2','2026-12-26T09:00:00Z'], ['r3','2026-12-27T09:00:00Z'],
  ['r4','2026-12-27T18:00:00Z'], ['r5','2026-12-28T09:00:00Z'], ['r6','2026-12-28T15:00:00Z']];
const COPY = {
  r0: ['Create your free Lumez account today', 'You have joined the challenge. The next step is your free Lumez account, and you can do it today.'],
  r1: ['Your Christmas entry is waiting', 'You joined the challenge, and your entry is not finished yet.'],
  r2: ['Have you done this yet?', 'A small job for today. It is easier now than on the last afternoon.'],
  r3: ['One day left after today', 'The challenge closes tomorrow, Monday, at 6 PM GMT.'],
  r4: ['Can you finish this tonight?', 'Finish tonight and you can forget about it tomorrow.'],
  r5: ['It closes today at 6 PM GMT', 'This is the last day. I would hate for you to miss it.'],
  r6: ['3 hours left', 'Entries close at 6 PM GMT and I cannot take late ones.']};

function setup() {
  const sh = sheet_();
  view_('Sign ups', '=QUERY(Entries!A:T,"select A,C,B,D,E,K,M where B is not null order by A desc",1)');
  view_('Submissions', '=QUERY(Entries!A:T,"select K,C,B,D,I,J,R,S where I is not null order by K desc",1)');
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'remind').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('remind').timeBased().everyMinutes(15).create();
  Logger.log('Ready. Emails left today: ' + MailApp.getRemainingDailyQuota() + '. Sheet: ' + sh.getParent().getUrl());
}
function sheet_() {
  const ss = SpreadsheetApp.getActive(); let sh = ss.getSheetByName('Entries');
  if (!sh) { sh = ss.insertSheet('Entries'); sh.appendRow(HEAD); sh.setFrozenRows(1); sh.getRange('A1:T1').setFontWeight('bold'); sh.getRange('B:P').setNumberFormat('@'); }
  return sh;
}
/** Easy reading tabs. They fill themselves from Entries. */
function view_(name, formula) {
  const ss = SpreadsheetApp.getActive(), v = ss.getSheetByName(name) || ss.insertSheet(name);
  v.getRange('A1').setFormula(formula); v.setFrozenRows(1); v.getRange('A1:H1').setFontWeight('bold'); v.setColumnWidths(1, 8, 190);
}
const rows_ = sh => sh.getDataRange().getValues();
const clean_ = (s, n) => { s = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); return /^[=+\-@]/.test(s) ? "'" + s : s; };
const yes_ = v => v === true || String(v).toLowerCase() === 'yes';
const html_ = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents); lock.waitLock(20000);
    const sh = sheet_(), all = rows_(sh), closed = Date.now() > DEADLINE.getTime();
    if (d.action === 'join' || d.action === 'link') {
      const email = clean_(d.email, 120).toLowerCase();
      if (d.website) return out_({ ok: false, error: 'Please try again.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw Error('Please type a full email address.');
      const row = all.findIndex((r, i) => i && r[COL.Email] === email);
      if (row > 0) { sendLink_(all[row]); return out_({ ok: true, existing: true }); }
      if (d.action === 'link') return out_({ ok: true, missing: true });
      if (closed) throw Error('Entries are closed.');
      const code = Utilities.getUuid().replace(/\W/g, '').slice(0, 6).toUpperCase(), key = Utilities.getUuid();
      const ref = all.some((r, i) => i && r[COL.Code] === d.ref) ? d.ref : '';
      const r = HEAD.map(() => ''); r[0] = new Date(); r[COL.Email] = email; r[COL.Code] = code; r[COL['Invited by']] = ref; r[COL.Key] = key;
      sh.appendRow(r); mailSafe_(() => welcome_(r));
      return out_({ ok: true, key, me: state_(r, all) });
    }
    const i = all.findIndex((r, j) => j && d.key && r[COL.Key] === d.key);
    if (i < 1) throw Error('That link does not work any more. Ask for a new one.');
    const r = all[i], put = (h, v) => { r[COL[h]] = v; sh.getRange(i + 1, COL[h] + 1).setValue(v); };
    if (d.action === 'details') {
      const name = clean_(d.name, 80); if (!name) throw Error('Please add your name.');
      put('Name', name); put('Creator', d.creator ? 'yes' : 'no');
      const phone = String(d.phone || '').replace(/\D/g, '').slice(0, 15);
      if (phone.length >= 9) { put('WhatsApp', phone); nudge_(sh, i + 1, r); }
    } else if (d.action === 'task') {
      if (d.name === 'share') { const ok = ['WhatsApp','LinkedIn','Facebook','X','Telegram']; if (ok.includes(d.value)) put('Shares', [...new Set(String(r[COL.Shares]).split(',').filter(Boolean).concat(d.value))].join(',')); }
      else if (d.name === 'account') put('Account', d.value ? 'yes' : '');
      else if (d.name === 'bio') put('Bio', d.value ? 'yes' : '');
      else if (d.name === 'creator') put('Creator', 'yes');
    } else if (d.action === 'submit') {
      if (closed) throw Error('Entries are closed.');
      const lumez = clean_(d.lumez, 200), profile = clean_(d.profile, 200);
      if (!/^(https?:\/\/)?(www\.)?lumez\.app\/[\w.\-]+\/?$/i.test(lumez)) throw Error('Your Lumez link should look like lumez.app/yourname.');
      if (!/^(https?:\/\/)?(www\.|m\.|vm\.)?(tiktok\.com|instagram\.com|youtube\.com)\/\S+$/i.test(profile)) throw Error('Please paste your TikTok, Instagram or YouTube profile link.');
      if (all.some((x, j) => j && j !== i && String(x[COL['Lumez link']]).toLowerCase() === lumez.toLowerCase())) throw Error('That Lumez link is already in another entry.');
      const norm = u => String(u).toLowerCase().replace(/^https?:\/\//, '').replace(/^(www|m)\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
      const extra = (Array.isArray(d.extra) ? d.extra : []).slice(0, 3).map(x => clean_(x, 200)).filter(x => /^(https?:\/\/)?[\w\-]+(\.[\w\-]+)+\/\S+$/.test(x) && norm(x) !== norm(profile)).filter((x, j, a) => a.findIndex(y => norm(y) === norm(x)) === j);
      const fresh = !r[COL.Submitted];
      put('Lumez link', lumez); put('Profile link', profile); put('Extra profiles', extra.join('\n')); put('Extra entries', extra.length); put('Account', 'yes'); put('Bio', 'yes'); put('Submitted', new Date().toISOString());
      if (fresh) mailSafe_(() => submitted_(r, all));
    } else if (d.action !== 'get') throw Error('Unknown request.');
    return out_({ ok: true, me: state_(r, all) });
  } catch (err) { return out_({ ok: false, error: err.message }); }
  finally { try { lock.releaseLock(); } catch (x) {} }
}
function state_(r, all) {
  const mine = all.filter((x, i) => i && x[COL['Invited by']] === r[COL.Code]);
  return { name: String(r[COL.Name]).replace(/^'/, ''), stage: r[COL.Name] ? 'tasks' : 'details', creator: yes_(r[COL.Creator]), account: yes_(r[COL.Account]), bio: yes_(r[COL.Bio]),
    shares: String(r[COL.Shares]).split(',').filter(Boolean), submitted: !!r[COL.Submitted], extra: +r[COL['Extra entries']] || 0, code: r[COL.Code], joined: mine.length, done: mine.filter(x => x[COL.Submitted]).length };
}
function nudge_(sh, row, r) {
  const first = String(r[COL.Name]).replace(/^'/, '').split(' ')[0];
  const t = 'Hi ' + first + ', it is Gloria. Your AI Creator Christmas Challenge entry closes Monday at 6 PM GMT. Your portal link is in your email. Can I help you finish?';
  sh.getRange(row, COL['WhatsApp nudge'] + 1).setFormula('=HYPERLINK("https://wa.me/' + r[COL.WhatsApp] + '?text=' + encodeURIComponent(t) + '","Send WhatsApp")');
}

// Emails
function mail_(r, subject, paras, button, lumez) {
  const link = SITE + '#k=' + r[COL.Key], stop = API + '?stop=' + r[COL.Key];
  const first = String(r[COL.Name]).replace(/^'/, '').split(' ')[0], hi = first ? 'Hi ' + first + ',' : 'Hey friend,';
  const text = [hi].concat(paras, lumez ? ['Create my Lumez account: ' + LUMEZ, 'When you finish, come back to your portal and submit your links.'] : [], button + ': ' + link, 'Gloria', 'Stop these reminders: ' + stop).join('\n\n');
  const html = '<div style="font:17px/1.6 Arial,sans-serif;color:#161616;max-width:560px"><p>' + html_(hi) + '</p>' + paras.map(p => '<p>' + html_(p).replace(html_(SITE + '#watch'), '<a href="' + SITE + '#watch" style="color:#161616;font-weight:bold">Watch the video</a>') + '</p>').join('') +
    (lumez ? '<p style="margin:26px 0 14px"><a href="' + LUMEZ + '" style="background:#161616;color:#ffffff;font-weight:bold;text-decoration:none;padding:15px 24px;border-radius:10px;display:inline-block">Create my Lumez account</a></p><p>When you finish, come back to your portal and submit your links.</p>' : '') +
    '<p style="margin:26px 0"><a href="' + link + '" style="background:#FFCE1F;color:#161616;font-weight:bold;text-decoration:none;padding:15px 24px;border-radius:10px;display:inline-block">' + html_(button) + '</a></p><p>Gloria</p>' +
    '<p style="font-size:13px;color:#5b6480">This link is private to you. You joined the AI Creator Christmas Challenge, run by Gloria Norvor. <a href="' + stop + '" style="color:#5b6480">Stop these reminders</a></p></div>';
  MailApp.sendEmail({ to: r[COL.Email], subject, body: text, htmlBody: html, name: 'Gloria Norvor', replyTo: ADMIN });
}
const VIDEO = 'Please watch the video first. It takes less than a minute and shows you every step. ' + SITE + '#watch';
const HOW = 'Do you need a Lumez account? It is free. The button below opens their login page. Press Create account at the bottom, then choose where you post and add your channel name, your email and a password.';
function mailSafe_(fn) { try { fn(); } catch (e) { console.error(e); } }
function welcome_(r) { mail_(r, 'You are in. Here is your portal', ['I am so glad you joined the AI Creator Christmas Challenge.', VIDEO, 'This button opens your own portal. Keep this email, because it is how you come back to submit your links.', 'When you open your Lumez account, Lumez will send you a separate email that leads to their site. Follow their steps, then come back here and submit your links.', 'Everything closes on Monday 28 December at 6 PM GMT.', HOW], 'Open my portal', true); }
function sendLink_(r) {
  const c = CacheService.getScriptCache(), k = 'l' + r[COL.Key]; if (c.get(k)) return; c.put(k, '1', 300);
  mailSafe_(() => mail_(r, 'Your portal link', ['Here is the link to your challenge portal.'], 'Open my portal'));
}
function submitted_(r, all) {
  mail_(r, 'I have your entry', ['Your links are in.', 'Please keep your Lumez link in your bio for at least 4 weeks, until Monday 25 January 2027. I will check before the draw, and entries without it cannot win.', 'Winners are announced by the end of January. If you win, I will email you and send your prize.', 'You have a second way to win. Share your personal link, and if someone who joins through it wins, you get a prize too.'], 'Get my sharing link');
  const host = all.find((x, i) => i && x[COL.Code] === r[COL['Invited by']] && r[COL['Invited by']]);
  if (host && !host[COL.Stopped]) mailSafe_(() => mail_(host, 'Someone you invited just finished', ['A person who joined through your link has submitted their entry.', 'If they win, you win too.'], 'See my portal'));
  mailSafe_(() => MailApp.sendEmail({ to: ADMIN, name: 'Christmas Challenge', subject: String(r[COL.Name]).replace(/^'/, '') + ' has finished their entry',
    body: 'Hi Gloria,\n\n' + String(r[COL.Name]).replace(/^'/, '') + ' has just finished their Christmas Challenge entry. You can see both links in the Submissions tab of your sheet.\n\nPlease check that the Lumez link is in their bio, and check it again after 25 January before you draw the winners.\n\n' + SpreadsheetApp.getActive().getUrl() }));
}
/** Runs every 15 minutes. Sends each reminder once, only to people who still have something to do. */
function remind(now) {
  now = now instanceof Date ? now : new Date(); if (now > DEADLINE) return keep_(now);
  const due = REMINDERS.filter(x => new Date(x[1]) <= now && now - new Date(x[1]) < 3 * 36e5).pop(); if (!due) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  let list; const sh = sheet_();
  try { list = pick_(rows_(sh), due[0], now); list.forEach(x => sh.getRange(x.row, COL.Reminders + 1).setValue(x.sent)); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  list.forEach(x => mailSafe_(() => { const m = message_(x.r, due[0]); mail_(x.r, m[0], m[1], m[2], m[3]); }));
}
/** Two short notes after the deadline, so finished entrants keep the link in their bio. */
function keep_(now) {
  const k = [['k1','2027-01-11T09:00:00Z','Is your Lumez link still in your bio?','You are halfway. Keep your Lumez link in your bio until Monday 25 January to stay in the draw.'],
             ['k2','2027-01-22T09:00:00Z','Three more days','Keep your Lumez link in your bio until Monday 25 January. I will check, then announce the winners by the end of January.']]
    .find(x => now >= new Date(x[1]) && now - new Date(x[1]) < 3 * 36e5); if (!k) return;
  const sh = sheet_(); rows_(sh).forEach((r, i) => {
    if (!i || !r[COL.Submitted] || r[COL.Stopped] || String(r[COL.Reminders]).split(',').includes(k[0])) return;
    sh.getRange(i + 1, COL.Reminders + 1).setValue(String(r[COL.Reminders]).split(',').filter(Boolean).concat(k[0]).join(','));
    mailSafe_(() => mail_(r, k[2], [k[3]], 'Open my portal'));
  });
}
function pick_(all, id, now) {
  return all.map((r, i) => ({ r, row: i + 1 })).slice(1).filter(({ r }) => {
    if (!r[COL.Email] || r[COL.Stopped] || r[COL.Submitted]) return false;
    if (String(r[COL.Reminders]).split(',').includes(id)) return false;
    if (id === 'r0' && (!r[COL.Name] || !yes_(r[COL.Creator]) || yes_(r[COL.Account]))) return false;
    if (id !== 'r6' && now - new Date(r[0]) < 6 * 36e5) return false;
    return !(r[COL.Name] && !yes_(r[COL.Creator]) && String(r[COL.Shares]).split(',').filter(Boolean).length >= 5);
  }).slice(0, Math.max(0, MailApp.getRemainingDailyQuota() - 50)).map(x => ({ ...x, sent: String(x.r[COL.Reminders]).split(',').filter(Boolean).concat(id).join(',') }));
}
function message_(r, id) {
  const c = COPY[id];
  if (!r[COL.Name]) return [c[0], [c[1], 'You left your email but have not opened your portal yet. It takes two quick questions.'], 'Finish joining'];
  if (!yes_(r[COL.Creator])) return [c[0], [c[1], 'You chose to win by sharing. Send your personal link to creators you know, and if one of them wins, you win too.'], 'Share my link'];
  if (!yes_(r[COL.Account])) return [c[0], [c[1], VIDEO, HOW, 'Have you already created it? Open your portal and tick the first step.'], 'Open my portal', true];
  const next = !yes_(r[COL.Bio]) ? 'Your next step is to put your Lumez link in your bio.' : 'You only have to paste your two links and press submit.';
  return [c[0], [c[1], next], 'Finish my entry'];
}
function doGet(e) {
  const k = e && e.parameter && e.parameter.stop; if (!k) return HtmlService.createHtmlOutput('The challenge is running.');
  const page = t => HtmlService.createHtmlOutput('<div style="font:20px Arial;padding:40px;max-width:520px">' + t + '</div>');
  if (e.parameter.go !== '1') return page('<p>Stop reminders for this challenge?</p><p><a href="' + API + '?stop=' + encodeURIComponent(k) + '&go=1" target="_top">Yes, stop them</a></p>');
  const sh = sheet_(), i = rows_(sh).findIndex((r, j) => j && r[COL.Key] === k); if (i > 0) sh.getRange(i + 1, COL.Stopped + 1).setValue('yes');
  return page('Done. You will not get any more reminders.');
}
