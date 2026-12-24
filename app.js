(() => {
"use strict";
const C = window.CHALLENGE, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const demo = !C.api, END = new Date(C.deadline).getTime();
const store = { get(k){ try { return localStorage.getItem(k) } catch { return null } }, set(k,v){ try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k,v) } catch {} } };
const KEY = "aicc_portal";
let me = null, key = null, timer;
$("#demo").hidden = !demo;

// Server calls. Preview mode answers from memory so the whole journey can be tried.
const fake = { p: null };
async function call(action, data = {}) {
  if (demo) {
    await new Promise(r => setTimeout(r, 250));
    if (action === "join") { fake.p = { name:"", stage:"details", creator:null, account:false, bio:false, shares:[], submitted:false, code:"PREVIEW", joined:0, done:0 }; return { ok:true, key:"preview", me:fake.p }; }
    if (action === "details") Object.assign(fake.p, { name:data.name, creator:data.creator, stage:"tasks" });
    if (action === "task") data.name === "share" ? fake.p.shares = [...new Set([...fake.p.shares, data.value])] : fake.p[data.name] = data.value;
    if (action === "submit") Object.assign(fake.p, { submitted:true, extra:data.extra.length, account:true, bio:true });
    return { ok:true, me:fake.p };
  }
  const res = await fetch(C.api, { method:"POST", body:JSON.stringify({ action, key, ...data }) });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error || "Something went wrong. Please try again.");
  return out;
}
const problem = e => /fetch|network|JSON|load failed/i.test(e.message) ? "We could not connect. Check your internet and try again." : e.message;

async function send(form, fn) {
  const btn = $("button.btn", form), err = $(".err", form); err.textContent = ""; btn.disabled = true;
  try { await fn(new FormData(form)); } catch (e) { err.textContent = problem(e); } finally { btn.disabled = false; }
}
const goodEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

// Landing
const params = new URLSearchParams(location.search);
if (/^[A-Z0-9]{4,10}$/i.test(params.get("r") || "")) store.set("aicc_ref", params.get("r").toUpperCase());
$$("[data-join]").forEach(f => f.addEventListener("submit", ev => { ev.preventDefault(); send(f, async d => {
  const email = String(d.get("email")).trim().toLowerCase();
  if (!goodEmail(email)) throw new Error("Please type a full email address, like you@example.com.");
  await join(email, d.get("website"));
}); }));

const dlg = $("#login"), say = (t, good) => { const e = $(".err", dlg); e.textContent = t; e.classList.toggle("good", !!good); };
let joinNow = false;
function mode(join) { joinNow = join; $("#loginGo").textContent = join ? "Join with this email" : "Open my portal"; }
function openLogin(email = "", note = "", good = false) { if (first.open) first.close(); $("#email3").value = email; mode(false); say(note, good); if (!dlg.open) dlg.showModal(); }
$("#openLogin").onclick = () => me ? show(me) : openLogin();
$("#closeLogin").onclick = () => dlg.close();
$("#email3").oninput = () => { mode(false); say(""); };
async function join(email, website = "") {
  const r = await call("join", { email, website, ref:store.get("aicc_ref") || "" });
  if (r.existing) { openLogin(email, "You have already joined. We have just emailed your portal link. The email is from Gloria Norvor. Check your spam folder too.", true); return; }
  key = r.key; if (!demo) store.set(KEY, key); if (dlg.open) dlg.close(); if (first.open) first.close(); show(r.me);
}
$("#loginForm").onsubmit = ev => { ev.preventDefault(); send(ev.target, async d => {
  const email = String(d.get("email")).trim().toLowerCase(); say("");
  if (!goodEmail(email)) throw new Error("Please type a full email address.");
  if (demo) throw new Error("This is a preview, so no email is sent. Join the challenge to see the portal.");
  if (joinNow) return join(email);
  const r = await call("link", { email });
  if (r.missing) { mode(true); say("This email has not joined the challenge yet. A Lumez account is separate. Press the button to join, and your portal opens straight away."); }
  else say("We have emailed your portal link. The email is from Gloria Norvor. Check your spam folder too.", true);
}); };

// The video opens by itself for everyone who lands here. Phones block sound until a tap, so it starts silent with captions.
const first = $("#first"), vid = $("#firstVid"), phone = matchMedia("(max-width:700px)").matches, file = phone && C.videoPhone ? C.videoPhone : C.video, poster = phone ? "poster2.jpg" : "poster.jpg";
function watch() { if (!C.video || first.open) return; $("#howto").pause(); vid.currentTime = 0; vid.muted = true; $("#sound").hidden = false; first.showModal(); $("#sound").focus({ preventScroll:true }); vid.play().catch(() => {}); }
if (C.video) { $("#watch").hidden = false; $("#howto").src = vid.src = file; $("#howto").poster = vid.poster = poster; }
$("#sound").onclick = () => { vid.muted = false; vid.currentTime = 0; vid.controls = true; $("#sound").hidden = true; vid.play().catch(() => {}); };
vid.onclick = () => { if (vid.muted) $("#sound").click(); };
vid.onvolumechange = () => { if (!vid.muted) $("#sound").hidden = true; };
first.onclose = () => vid.pause(); $("#closeFirst").onclick = () => first.close();
$("#firstPortal").onclick = () => { first.close(); openLogin(); };
document.addEventListener("click", e => { if (e.target.closest("[data-watch]")) watch(); });

// Countdown
function tick() {
  const n = Math.max(0, Math.floor((END - Date.now()) / 1000)), v = [["days",n/86400|0],["hours",(n/3600|0)%24],["minutes",(n/60|0)%60],["seconds",n%60]];
  $$(".clock").forEach(c => c.innerHTML = n ? v.map(([l,x]) => `<span><b>${String(x).padStart(2,"0")}</b>${l}</span>`).join("") : "<span><b>Closed</b>Thank you for taking part</span>");
  if (!n) { clearInterval(timer); $$("[data-join] button").forEach(b => { b.disabled = true; b.textContent = "Entries are closed"; }); }
}
timer = setInterval(tick, 1000); tick();

// Snowman
const PX = ["....kkkk....","....kkkk....","....yyyy....","..kkkkkkkk..","...wwwwww...","...wkwwkw...","...wwoooo...","...wwwwww...","..rrrrrrrr..","...wwwwrr...","b.wwwkwrrw.b",".bwwwwwwwwb.","..wwwkwwww..","..wwwwwwww..","...wwwwww..."];
const PC = {k:"#5C7BFF",y:"#FFC93C",w:"#FFFFFF",o:"#FF8A3D",r:"#E5484D",b:"#B0764A"};
$("#px").innerHTML = PX.map((r,y) => [...r].map((c,x) => PC[c] ? `<rect x="${18+x*12}" y="${66+y*12}" width="12" height="12" fill="${PC[c]}"/>` : "").join("")).join("") + `<rect y="246" width="180" height="54" fill="#CFE8FF"/>` + [[24,30],[132,42],[72,24],[156,102],[12,120]].map(([x,y]) => `<rect x="${x}" y="${y}" width="6" height="6" fill="#fff"/>`).join("");
const names = ["Flat cartoon","Scribble","Pixel art","Paper cut"]; let cur = 0;
$("#thumbs").innerHTML = names.map((n,i) => `<button type="button" aria-label="${n}" aria-pressed="${!i}"><svg viewBox="0 0 180 300" preserveAspectRatio="xMidYMid slice"><use href="#s${i}"/></svg></button>`).join("");
function style(i) { cur = i; $("#bigSnow use").setAttribute("href", "#s"+i); $("#styleName").textContent = names[i]; $$("#thumbs button").forEach((b,j) => b.setAttribute("aria-pressed", i === j)); }
let auto; $$("#thumbs button").forEach((b,i) => b.onclick = () => { clearInterval(auto); style(i); });
if (!matchMedia("(prefers-reduced-motion:reduce)").matches) { auto = setInterval(() => style((cur+1)%4), 1700);
  $(".snow").innerHTML = Array.from({length:26}, (_,i) => `<i style="left:${i*37%100}%;animation-duration:${8+i%7}s;animation-delay:-${i*1.3%12}s;scale:${.5+i%4*.25}"></i>`).join(""); }

// Portal
function show(state) { me = state; $("#landing").hidden = true; $("#portal").hidden = false; draw(); scrollTo(0,0); $("#hello").focus({preventScroll:true}); }
const link = () => C.site + "?r=" + me.code;
function shareList() {
  const u = encodeURIComponent(link()), t = "Do you make animated videos? There is a free Christmas challenge for AI video creators with about $100 in prizes. It closes Monday 28 December at 6 PM GMT. I joined, and if you win through my link I get a prize too.";
  return [["WhatsApp","https://wa.me/?text="+encodeURIComponent(t+"\n\n")+u],["LinkedIn","https://www.linkedin.com/sharing/share-offsite/?url="+u],["Facebook","https://www.facebook.com/sharer/sharer.php?u="+u],["X","https://twitter.com/intent/tweet?text="+encodeURIComponent(t)+"&url="+u],["Telegram","https://t.me/share/url?url="+u+"&text="+encodeURIComponent(t)]];
}
function draw() {
  const closed = Date.now() > END, first = (me.name || "").split(" ")[0];
  $("#hello").textContent = me.stage === "details" ? "You are in. Two quick questions." : me.submitted ? `Your entry is in, ${first}` : `Welcome, ${first}`;
  $("#psub").textContent = me.stage === "details" ? "Then your portal opens." : me.submitted ? "Now share your link for a second way to win." : me.creator ? `Finish these steps by ${C.deadlineText}.` : "Share your link. If someone you invited wins, you win too.";
  const body = $("#pbody");
  if (me.stage === "details") {
    body.innerHTML = `<form class="card" id="details" novalidate>
      <div class="field"><label for="dname">Your name</label><input id="dname" name="name" autocomplete="name" maxlength="80"></div>
      <div class="field"><label for="dphone">WhatsApp number with country code</label><input id="dphone" name="phone" type="tel" autocomplete="tel" placeholder="+233 24 000 0000" maxlength="24"><p class="fine">Optional. Gloria may send you a reminder there.</p></div>
      <fieldset class="pick"><legend>Do you have an animated video with 20,000 views or more?</legend>
      <label><input type="radio" name="creator" value="yes">Yes, I do</label><label><input type="radio" name="creator" value="no">Not yet, I want to win by sharing</label></fieldset>
      <button class="btn">Open my portal</button><p class="err" role="alert"></p></form>`;
    $("#details").onsubmit = ev => { ev.preventDefault(); send(ev.target, async d => {
      const name = String(d.get("name")).trim(), phone = String(d.get("phone")).trim();
      if (!name) throw new Error("Please add your name.");
      if (phone && phone.replace(/\D/g,"").length < 9) throw new Error("That WhatsApp number looks too short. Include the country code.");
      if (!d.get("creator")) throw new Error("Please choose yes or not yet.");
      show((await call("details", { name, phone, creator:d.get("creator") === "yes" })).me); }); };
    return;
  }
  const shared = Math.min(5, me.shares.length), steps = me.creator ? [me.account, me.bio, me.submitted] : [shared === 5];
  const pct = Math.round(steps.filter(Boolean).length / steps.length * 100);
  const tickBtn = (k,l) => `<button type="button" class="tick" data-task="${k}" aria-pressed="${!!me[k]}" aria-label="${l}">${me[k] ? "✓" : ""}</button>`;
  const creator = `<section class="card"><h2>My checklist</h2><button type="button" class="play small" data-watch><i aria-hidden="true"></i>Watch how to do it</button><div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress"><i style="width:${pct}%"></i></div>
    ${me.submitted ? `<p class="lead"><b>We have your links.</b> Now keep your Lumez link in your bio until Monday 25 January 2027. Winners are announced by the end of January.</p><p>You have <b>${1 + (+me.extra || 0)}</b> ${me.extra ? "entries" : "entry"} in the draw.</p>` : `<ul class="todo">
    <li>${tickBtn("account","Mark account as opened")}<div><b>Open your free Lumez creator account</b><p>The page says Welcome back. Press <b>Create account</b> at the bottom, then add your channel name, your email and a password. After that, choose your most viewed animated video.</p><p><b>Lumez will email you from their own site. When you finish there, come back to this portal to submit.</b></p><a class="btn" href="${C.lumezSignup}" target="_blank" rel="noopener">Create my Lumez account</a></div></li>
    <li>${tickBtn("bio","Mark bio link as added")}<div><b>Put your Lumez link in your bio</b><p>It looks like lumez.app/yourname, and it is in the email Lumez sends you. Add it on TikTok, Instagram or YouTube, and keep it there for at least 4 weeks.</p></div></li>
    <li><span class="tick" aria-hidden="true"></span><form id="submit" novalidate><b>Submit both links</b>
      <div class="field"><label for="slumez">My Lumez link</label><input id="slumez" name="lumez" inputmode="url" placeholder="lumez.app/yourname" maxlength="200"></div>
      <div class="field"><label for="sprofile">My profile with the link in the bio</label><input id="sprofile" name="profile" inputmode="url" placeholder="tiktok.com/@yourname" maxlength="200"></div>
      <div class="more"><p><b>Extra chances.</b> Did you add the link to other profiles too? Each one is an extra entry.</p>${[1,2,3].map(n => `<div class="field"><label for="x${n}">Extra profile ${n}</label><input id="x${n}" name="x${n}" inputmode="url" placeholder="Optional" maxlength="200"></div>`).join("")}</div>
      <button class="btn" ${closed ? "disabled" : ""}>${closed ? "Entries are closed" : "Submit my entry"}</button><p class="err" role="alert"></p></form></li></ul>`}</section>`;
  const share = `<section class="card sky"><h2>${me.creator ? "Bonus. Share and win again" : "Share in 5 places"}</h2><p>If someone who joins through your link wins, you win too.</p><p class="mylink">${esc(link())}</p>
    <div class="shares"><button type="button" id="copy">Copy link</button>${shareList().map(([n,u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" data-share="${n}" class="${me.shares.includes(n) ? "done" : ""}">${n}<span>${me.shares.includes(n) ? "✓" : ""}</span></a>`).join("")}</div><p class="fine">${shared} of 5 done. Share where people know you, please do not spam.</p></section>
    <section class="card"><div class="nums"><div><b>${+me.joined || 0}</b>joined through you</div><div><b>${+me.done || 0}</b>finished their entry</div></div></section>`;
  body.innerHTML = me.creator ? creator + `<div class="stack">${share}</div>` : `<div class="stack">${share}</div><section class="card"><h2>Did a video reach 20,000 views?</h2><p>You can enter as a creator too.</p><button type="button" class="btn" id="becomeCreator">Enter as a creator</button><p class="err" role="alert"></p></section>`;
  const save = async (name, value) => { try { me = (await call("task", { name, value })).me; draw(); } catch (e) { alertLine(problem(e)); } };
  $$("[data-task]").forEach(b => b.onclick = () => save(b.dataset.task, !me[b.dataset.task]));
  $$("[data-share]").forEach(a => a.addEventListener("click", () => save("share", a.dataset.share)));
  $("#copy").onclick = async ev => { try { await navigator.clipboard.writeText(link()); ev.target.textContent = "Copied"; } catch { getSelection().selectAllChildren($(".mylink")); ev.target.textContent = "Press and hold to copy"; } };
  if ($("#becomeCreator")) $("#becomeCreator").onclick = () => save("creator", true);
  if ($("#submit")) $("#submit").onsubmit = ev => { ev.preventDefault(); send(ev.target, async d => {
    const lumez = String(d.get("lumez")).trim(), profile = String(d.get("profile")).trim();
    if (!/^(https?:\/\/)?(www\.)?lumez\.app\/[\w.\-]+\/?$/i.test(lumez)) throw new Error("Your Lumez link should look like lumez.app/yourname.");
    if (!/^(https?:\/\/)?(www\.|m\.|vm\.)?(tiktok\.com|instagram\.com|youtube\.com)\/\S+$/i.test(profile)) throw new Error("Please paste your TikTok, Instagram or YouTube profile link.");
    const extra = [1,2,3].map(n => String(d.get("x"+n)).trim()).filter(Boolean);
    if (extra.some(x => !/^(https?:\/\/)?[\w\-]+(\.[\w\-]+)+\/\S+$/.test(x))) throw new Error("One of your extra profile links does not look right. Paste the full link.");
    show((await call("submit", { lumez, profile, extra })).me); }); };
}
function alertLine(t) { const e = $("#pbody .err"); if (e) e.textContent = t; }

// Coming back
const m = location.hash.match(/^#k=([\w-]{20,60})$/);
if (m) { key = m[1]; store.set(KEY, key); history.replaceState(null, "", location.pathname + location.search); } else if (!demo) key = store.get(KEY);
if (key && !demo) call("get").then(r => show(r.me)).catch(e => { if (/link/i.test(e.message)) { store.set(KEY, null); key = null; if (m) openLogin("", e.message); else watch(); } });
if (location.hash === "#watch" || !key || demo) watch();
})();
