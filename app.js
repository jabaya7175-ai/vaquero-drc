/* Vaquero DRC — Design Guidelines (members' site): pages, sign-in, members. */
const app = $("#app");
const fnUrl = CONFIG.url + "/functions/v1/members";
async function callFn(body, auth) {
  const h = { "Content-Type": "application/json", apikey: CONFIG.key };
  if (auth) { const { data } = await sb.auth.getSession(); if (data.session) h.Authorization = "Bearer " + data.session.access_token }
  let r; try { r = await fetch(fnUrl, { method: "POST", headers: h, body: JSON.stringify(body) }) } catch (_) { throw new Error("Couldn't reach the server. Check your connection.") }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || "Something went wrong.");
  return j;
}
const siteBase = () => location.origin + location.pathname;
const params = h => new URLSearchParams((h.split("?")[1]) || "");
function busy(btn, on, label) { if (!btn) return; if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || "Working…"; btn.disabled = true } else { btn.textContent = btn.dataset.l || btn.textContent; btn.disabled = false } }
function formErr(f, m) { const e = f.querySelector(".ferr"); if (e) { e.textContent = m || ""; e.hidden = !m } }
const pwField = (name, label, auto) => `<label class="wide">${label}<span class="pw"><input name="${name}" type="password" minlength="8" required autocomplete="${auto}"><button type="button" class="pwshow" data-pwshow aria-label="Show password" title="Show password">Show</button></span></label>`;
document.addEventListener("click", e => { const b = e.target.closest("[data-pwshow]"); if (!b) return; const i = b.previousElementSibling; const show = i.type === "password"; i.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-label", show ? "Hide password" : "Show password") });

/* ---------- header ---------- */
function renderNav() {
  const n = $("#topnav");
  if (!S.profile) { n.hidden = true; n.innerHTML = ""; return }
  const v = (location.hash.split("?")[0] || "#list").slice(1);
  n.hidden = false;
  n.innerHTML = `<a href="#list" class="${v === "list" || v.startsWith("g/") ? "on" : ""}">Guidelines</a>
    ${S.admin ? `<a href="#members" class="${v === "members" ? "on" : ""}">Members</a>` : ""}
    <span class="sp"></span>
    <a href="#account" class="who ${v === "account" ? "on" : ""}" title="Your account">${esc(S.profile.name || S.profile.email)}</a>
    <button type="button" class="linkbtn" id="signOut">Sign out</button>`;
  $("#signOut").onclick = async () => { await sb.auth.signOut(); S.profile = null; S.me = ""; S.admin = false; location.hash = "#signin"; route() };
}

/* ---------- sign in / first-time setup / invite link ---------- */
async function renderSignin(msg) {
  let need = false; try { const { data } = await sb.rpc("setup_needed"); need = !!data } catch (_) { }
  app.innerHTML = `<div class="authwrap"><form class="authcard pform" id="fSignin" novalidate>
      <h3>Sign in</h3><p class="note" style="margin:0 0 16px">The Vaquero Design Guidelines, for Design Review Committee members.</p>
      ${msg ? `<p class="okmsg">${esc(msg)}</p>` : ""}
      <div class="pgrid"><label class="wide">Email<input name="email" type="email" required autocomplete="username"></label>
      ${pwField("password", "Password", "current-password")}</div>
      <p class="ferr" hidden></p>
      <div class="row" style="justify-content:space-between;margin-top:18px"><span class="note">Forgot your password? Ask Joshua for a new link.</span><button class="btn primary" type="submit">Sign in</button></div>
    </form>
    ${need ? `<p class="note" style="text-align:center;margin-top:14px">Setting this site up for the first time? <a href="#setup">Create the administrator account</a></p>` : ""}</div>`;
  const f = $("#fSignin"); f.email.focus();
  f.onsubmit = async e => {
    e.preventDefault(); formErr(f, ""); const b = f.querySelector("[type=submit]"); busy(b, true, "Signing in…");
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    busy(b, false);
    if (error) { formErr(f, /invalid/i.test(error.message) ? "That email and password don't match." : error.message); return }
    location.hash = "#list"; route();
  };
}
function renderSetup() {
  app.innerHTML = `<div class="authwrap"><form class="authcard pform" id="fSetup" novalidate>
      <h3>Create the administrator account</h3><p class="note" style="margin:0 0 16px">This works once, with the setup code. The administrator invites members, and the notes brought over from the DRC site are signed in this name.</p>
      <div class="pgrid"><label class="wide">Setup code<input name="code" required autocomplete="off" placeholder="VQ-…"></label>
      <label>Name<input name="name" required autocomplete="name"></label><label>Email<input name="email" type="email" required autocomplete="username"></label>
      ${pwField("password", "Password (8 characters or more)", "new-password")}</div>
      <p class="ferr" hidden></p>
      <div class="row" style="justify-content:flex-end;margin-top:18px"><a class="btn" href="#signin">Cancel</a><button class="btn primary" type="submit">Create account</button></div>
    </form></div>`;
  const f = $("#fSetup"); f.code.focus();
  f.onsubmit = async e => {
    e.preventDefault(); formErr(f, ""); const b = f.querySelector("[type=submit]"); busy(b, true, "Creating…");
    try {
      const r = await callFn({ action: "setup", code: f.code.value, name: f.name.value, email: f.email.value, password: f.password.value });
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) throw error;
      toast(`Welcome. ${r.claimed} notes are now in your name.`); location.hash = "#list"; route();
    } catch (err) { busy(b, false); formErr(f, err.message) }
  };
}
async function renderAccept() {
  const token = params(location.hash).get("k") || "";
  app.innerHTML = `<div class="authwrap"><div class="authcard pform"><p class="note">Checking your link…</p></div></div>`;
  let info; try { info = await callFn({ action: "peek", token }) } catch (err) {
    app.innerHTML = `<div class="authwrap"><div class="authcard pform"><h3>This link doesn't work</h3><p style="margin:8px 0 18px">${esc(err.message)}</p><a class="btn" href="#signin">Go to sign in</a></div></div>`; return
  }
  await sb.auth.signOut().catch(() => { });
  const inv = info.kind === "invite";
  app.innerHTML = `<div class="authwrap"><form class="authcard pform" id="fAccept" novalidate>
      <h3>${inv ? "Welcome" : "Choose a new password"}</h3>
      <p class="note" style="margin:0 0 16px">${inv ? "You've been invited to read the Vaquero Design Guidelines and add comments. Choose a password to finish." : "Choose a new password for your account."} You'll sign in as <b>${esc(info.email)}</b>.</p>
      <div class="pgrid">${inv ? `<label class="wide">Your name<input name="name" value="${esc(info.name || "")}" autocomplete="name" required></label>` : ""}
      ${pwField("password", "Password (8 characters or more)", "new-password")}${pwField("again", "Type it again", "new-password")}</div>
      <p class="ferr" hidden></p>
      <div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn primary" type="submit">${inv ? "Finish" : "Save password"}</button></div>
    </form></div>`;
  const f = $("#fAccept"); (f.name || f.password).focus();
  f.onsubmit = async e => {
    e.preventDefault(); formErr(f, "");
    if (f.password.value.length < 8) return formErr(f, "Use a password of at least 8 characters.");
    if (f.password.value !== f.again.value) return formErr(f, "The two passwords don't match.");
    if (inv && !f.name.value.trim()) return formErr(f, "Enter your name, so others know who wrote your notes.");
    const b = f.querySelector("[type=submit]"); busy(b, true, "Saving…");
    try {
      const r = await callFn({ action: "redeem", token, password: f.password.value, name: inv ? f.name.value : "" });
      const { error } = await sb.auth.signInWithPassword({ email: r.email, password: f.password.value });
      if (error) throw error;
      history.replaceState(null, "", "#list"); route();
    } catch (err) { busy(b, false); formErr(f, err.message) }
  };
}

/* the one group link: people on the member list enter their email, name and a password */
async function renderJoin() {
  const code = params(location.hash).get("c") || "";
  await sb.auth.signOut().catch(() => { });
  app.innerHTML = `<div class="authwrap"><form class="authcard pform" id="fJoin" novalidate>
      <h3>Welcome</h3>
      <p class="note" style="margin:0 0 16px">You've been invited to read the Vaquero Design Guidelines and add comments. Enter the email address the invitation was sent to, your name, and a password.</p>
      <div class="pgrid"><label class="wide">Email<input name="email" type="email" required autocomplete="username"></label>
      <label class="wide">Your name<input name="name" required autocomplete="name"></label>
      ${pwField("password", "Password (8 characters or more)", "new-password")}${pwField("again", "Type it again", "new-password")}</div>
      <p class="ferr" hidden></p>
      <div class="row" style="justify-content:space-between;margin-top:18px"><a class="note" href="#signin">Already joined? Sign in</a><button class="btn primary" type="submit">Join</button></div>
    </form></div>`;
  const f = $("#fJoin"); f.email.focus();
  f.onsubmit = async e => {
    e.preventDefault(); formErr(f, "");
    if (!f.name.value.trim()) return formErr(f, "Enter your name, so others know who wrote your notes.");
    if (f.password.value.length < 8) return formErr(f, "Use a password of at least 8 characters.");
    if (f.password.value !== f.again.value) return formErr(f, "The two passwords don't match.");
    const b = f.querySelector("[type=submit]"); busy(b, true, "Joining…");
    try {
      const r = await callFn({ action: "join", code, email: f.email.value, name: f.name.value, password: f.password.value });
      const { error } = await sb.auth.signInWithPassword({ email: r.email, password: f.password.value });
      if (error) throw error;
      history.replaceState(null, "", "#list"); route();
    } catch (err) { busy(b, false); formErr(f, err.message) }
  };
}

/* ---------- guidelines list ---------- */
let counts = {};
async function loadGuidelines() {
  const { data, error } = await sb.from("guidelines").select("id,title,sort,notes,pdf_path,pdf_name,pages,page_labels,toc,updated_at").order("sort");
  if (error) throw error; S.guidelines = data;
}
async function renderList() {
  app.innerHTML = `<div class="page"><p class="note">Loading…</p></div>`;
  try { await loadGuidelines() } catch (e) { app.innerHTML = `<div class="page"><p>${esc(sbErr(e))}</p></div>`; return }
  const { data: rows } = await sb.from("annotations").select("id,guideline_id,page,kind,status,note,text,author,author_name,at").order("at", { ascending: false });
  counts = {}; (rows || []).forEach(r => { const c = counts[r.guideline_id] = counts[r.guideline_id] || { all: 0, open: 0, mine: 0 }; c.all++; if (r.kind === "revision" && r.status !== "done") c.open++; if (r.author === S.me) c.mine++ });
  const lbl = (g, p) => { const l = (g.page_labels || [])[p - 1]; return l ? "Page " + l : "p. " + p };
  const recent = (rows || []).slice(0, 12);
  app.innerHTML = `<div class="page">
    <h1 class="ph">Design Guidelines</h1>
    <p class="lede">Read the guidelines, select a passage to highlight it, add a note, or flag it for the next edition. Everyone on the committee sees each other's notes as they're added.</p>
    <div class="gcards">${S.guidelines.map(g => { const c = counts[g.id] || { all: 0, open: 0, mine: 0 }; return `
      <a class="gcard" href="#g/${esc(g.id)}" ${g.pdf_path ? "" : 'aria-disabled="true"'}>
        <div class="gt">${esc(g.title)}</div>
        <div class="note">${esc(g.notes || "")}${g.pages ? ` · ${g.pages} pages` : ""}</div>
        <div class="gstats"><span><b>${c.all}</b> note${c.all === 1 ? "" : "s"}</span><span><b>${c.open}</b> open revision${c.open === 1 ? "" : "s"}</span>${c.mine ? `<span><b>${c.mine}</b> yours</span>` : ""}</div>
        ${g.pdf_path ? `<span class="btn primary">Open</span>` : `<span class="note">${S.admin ? `The PDF isn't uploaded yet — <span class="lnk" data-go="#members">upload it on the Members page</span>.` : "Not available yet."}</span>`}
      </a>`}).join("")}</div>
    <h2 class="h2">Latest notes</h2>
    ${recent.length ? `<div class="recent">${recent.map(r => { const g = S.guidelines.find(x => x.id === r.guideline_id) || {}; return `
      <a class="rrow k-${esc(r.kind)}" href="#g/${esc(r.guideline_id)}?p=${r.page}&n=${esc(r.id)}">
        <span class="rk">${esc(KIND_LABEL[r.kind] || "Note")}${r.kind === "revision" && r.status === "done" ? " · resolved" : ""}</span>
        <span class="rt">${esc(r.note || "“" + (r.text || "").slice(0, 120) + "”")}</span>
        <span class="note">${esc((g.title || "").replace("Design Guidelines — ", ""))} · ${esc(lbl(g, r.page))} · ${esc(r.author_name || "Committee member")} · ${esc(fmtWhen(r.at))}</span></a>`}).join("")}</div>` : `<p class="note">No notes yet.</p>`}
  </div>`;
  app.querySelectorAll("[data-go]").forEach(s => s.addEventListener("click", e => { e.preventDefault(); location.hash = s.dataset.go }));
}

/* ---------- opening a guideline in the viewer ---------- */
async function openGuideline(id, page, noteId) {
  if (!S.guidelines.length) await loadGuidelines();
  const g = S.guidelines.find(x => x.id === id);
  if (!g) { location.hash = "#list"; return }
  if (!g.pdf_path) { toast("That PDF isn't uploaded yet"); location.hash = "#list"; return }
  if (!$("#viewer").hidden && S.cur && S.cur.id === id) { if (page) goto(page, true); if (noteId) focusAnn(noteId, true); return }
  if (app.innerHTML.trim() === "") await renderList();
  const [{ data: signed, error: e1 }, { data: rows, error: e2 }, { data: txt }] = await Promise.all([
    sb.storage.from("guidelines").createSignedUrl(g.pdf_path, 60 * 60 * 8),
    sb.from("annotations").select("*").eq("guideline_id", id),
    sb.from("guidelines").select("page_text").eq("id", id).single(),
    sb.from("replies").select("*").eq("guideline_id", id),
  ]).then(r => { S.replies = (r[3].data || []).map(mapReply); return r });
  if (e1 || e2) { toast(sbErr(e1 || e2)); location.hash = "#list"; return }
  S.cur = g; S.anns = (rows || []).map(mapAnn); SESSION.log = [];
  if (S.chan) { sb.removeChannel(S.chan); S.chan = null }
  S.chan = sb.channel("notes-" + id).on("postgres_changes", { event: "*", schema: "public", table: "annotations", filter: "guideline_id=eq." + id }, p => {
    if (p.eventType === "DELETE") dropAnn(p.old.id); else upsertAnn(p.new);
  }).on("postgres_changes", { event: "*", schema: "public", table: "replies", filter: "guideline_id=eq." + id }, p => {
    if (p.eventType === "DELETE") dropReply(p.old.id); else upsertReply(p.new);
  }).subscribe();
  await openViewer({ key: "g:" + id, title: g.title, url: signed.signedUrl, type: "application/pdf", page: page || 1,
    gd: { pageLabels: g.page_labels, toc: g.toc }, text: txt && Array.isArray(txt.page_text) ? txt.page_text : null });
  if (noteId) setTimeout(() => focusAnn(noteId, true), 400);
}
function onViewerClosed() {
  if (S.chan) { sb.removeChannel(S.chan); S.chan = null }
  S.cur = null; const h = location.hash.split("?")[0]; if (h.startsWith("#g/") || !h || h === "#list") { history.replaceState(null, "", "#list"); renderNav(); renderList() }
}

/* ---------- members (administrator) ---------- */
/* the group link card: one link, one email to everyone who hasn't joined */
function groupCard(ms, st, link) {
  if (!link) return `<div class="linkbox"><div class="note">The group link couldn't be loaded. Refresh the page to try again.</div></div>`;
  const waiting = ms.filter(m => m.id !== S.me && !(st.get(m.id) && st.get(m.id).joined));
  const subject = "Invitation: Vaquero Design Guidelines";
  const body = `Hello,\n\nYou're invited to read the Vaquero Design Guidelines online and add your comments and revision notes. Open this link, enter the email address this message was sent to, your name, and a password of your choosing:\n\n${link}\n\nAfter that, sign in at ${siteBase()} with your email and password.\n\nJoshua`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(S.profile.email)}&bcc=${encodeURIComponent(waiting.map(m => m.email).join(","))}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return `<div class="linkbox group"><div class="note"><b>Group invite link</b> · for everyone on the list below · doesn't expire</div>
    <div class="lrow"><input readonly value="${esc(link)}" aria-label="Group invite link"><button type="button" class="btn" data-copy="${esc(link)}">Copy link</button></div>
    <div class="row" style="margin-top:8px">${waiting.length ? `<a class="btn primary" href="${esc(gmail)}" target="_blank" rel="noopener">Write it in Gmail to ${waiting.length} ${waiting.length === 1 ? "person" : "people"}</a>` : `<span class="note">Everyone on the list has joined.</span>`}
      <button type="button" class="btn" data-copy="${esc(body)}">Copy message</button>
      <span class="kebab"><button type="button" class="btn" data-kb aria-label="More" aria-haspopup="menu" aria-expanded="false">&#8943;</button><span class="menu" role="menu" hidden><button type="button" role="menuitem" class="danger" data-renew>Make a new group link…</button></span></span></div>
    ${waiting.length ? `<div class="note" style="margin-top:8px">Goes to you, with ${waiting.map(m => esc(m.name || m.email)).join(", ")} in BCC so they don't see each other's addresses.</div>` : ""}</div>`;
}
/* each member's status, and the link to send them if they haven't used it yet */
function accessCell(m, x) {
  if (m.id === S.me || (x && x.joined && !x.link)) return `<span class="ok">● Joined</span>`;
  if (!x) return `<span class="note">—</span>`;
  if (x.link) {
    const t = mailText(m.name, x.link, x.until, x.kind === "reset");
    const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(m.email)}&su=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.body)}`;
    return `<div class="note">${x.kind === "reset" ? "Password link" : x.joined ? "Joined · new link" : "Not joined yet"} · own link expires ${esc(fmtDate(x.until))}</div>
      <div class="row acc-b"><button type="button" class="btn small" data-copy="${esc(x.link)}" title="A link just for this person">Copy own link</button><a class="btn small" href="${esc(gmail)}" target="_blank" rel="noopener">Email just them</a></div>`;
  }
  return x.joined ? `<span class="ok">● Joined</span>` : `<div class="note">Not joined yet · can use the group link</div><div class="row acc-b"><button type="button" class="btn small" data-relink="${esc(m.id)}" title="A link just for this person; any earlier one stops working">Make own link</button></div>`;
}
function mailText(name, link, until, reset) {
  const first = (name || "").split(" ")[0];
  const subject = reset ? "Your Vaquero Design Guidelines password link" : "Invitation: Vaquero Design Guidelines";
  const body = `${first ? "Hi " + first + "," : "Hello,"}\n\n${reset ? "Here's a link to set a new password for the Vaquero Design Guidelines site:" : "You're invited to read the Vaquero Design Guidelines online and add your comments and revision notes. Open this link to choose your password:"}\n\n${link}\n\nThe link works once and expires on ${fmtDate(until)}. After that, sign in at ${siteBase()} with your email and password.\n\nJoshua`;
  return { subject, body };
}
function linkBox(m, link, until, reset) {
  const t = mailText(m.name, link, until, reset);
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(m.email)}&su=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.body)}`;
  const mailto = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.body)}`;
  return `<div class="linkbox"><div class="note"><b>${reset ? "Password link" : "Invite link"} for ${esc(m.name || m.email)}</b> · works once · expires ${esc(fmtDate(until))}</div>
    <div class="lrow"><input readonly value="${esc(link)}" aria-label="Link"><button type="button" class="btn" data-copy="${esc(link)}">Copy link</button></div>
    <div class="row" style="margin-top:8px"><a class="btn primary" href="${esc(gmail)}" target="_blank" rel="noopener">Write it in Gmail</a><a class="btn" href="${esc(mailto)}">Open in Mail</a>
    <button type="button" class="btn" data-copy="${esc(t.body)}">Copy message</button></div></div>`;
}
let lastLink = null;
async function renderMembers() {
  if (!S.admin) { location.hash = "#list"; return }
  app.innerHTML = `<div class="page"><p class="note">Loading…</p></div>`;
  const [{ data: ms, error }, _, lk, gl] = await Promise.all([sb.from("profiles").select("*").order("created_at"), loadGuidelines(),
    callFn({ action: "links", origin: siteBase() }, true).catch(() => null), callFn({ action: "grouplink", origin: siteBase() }, true).catch(() => null)]);
  const st = new Map(((lk && lk.members) || []).map(x => [x.id, x]));
  if (error) { app.innerHTML = `<div class="page"><p>${esc(sbErr(error))}</p></div>`; return }
  app.innerHTML = `<div class="page">
    <h1 class="ph">Members</h1>
    <p class="lede">Add everyone to the list, then send them all the group link in one email. Each person opens it, types the email you added for them, their name and a password. Only emails on this list can join. Members can change only their own notes; administrators can change anyone's.</p>
    ${groupCard(ms, st, gl && gl.link)}
    <form class="pform invite" id="fInvite" novalidate><div class="pgrid">
      <label>Name<input name="name" required autocomplete="off"></label><label>Email<input name="email" type="email" required autocomplete="off"></label>
      <label class="wide chk"><span><input type="checkbox" name="admin"> Administrator (can invite and remove members, and edit anyone's notes)</span></label></div>
      <p class="ferr" hidden></p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" type="submit">Add to the list</button></div></form>
    <div id="linkOut">${lastLink && lastLink.reset ? linkBox(lastLink.m, lastLink.link, lastLink.until, lastLink.reset) : ""}</div>
    <table class="mtable"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th></th></tr></thead><tbody>
    ${ms.map(m => `<tr><td>${esc(m.name || "—")}${m.id === S.me ? ' <span class="note">(you)</span>' : ""}</td><td>${esc(m.email)}</td>
      <td>${m.id === S.me ? (m.role === "admin" ? "Administrator" : "Member") : `<select data-role="${esc(m.id)}" aria-label="Role for ${esc(m.name || m.email)}"><option value="member" ${m.role === "member" ? "selected" : ""}>Member</option><option value="admin" ${m.role === "admin" ? "selected" : ""}>Administrator</option></select>`}</td>
      <td class="acc">${accessCell(m, st.get(m.id))}</td>
      <td class="acts">${m.id === S.me ? "" : `<span class="kebab"><button type="button" class="btn small" data-kb aria-label="Options for ${esc(m.name || m.email)}" aria-haspopup="menu" aria-expanded="false">&#8943;</button><span class="menu" role="menu" hidden>
        <button type="button" role="menuitem" data-reset="${esc(m.id)}">${st.get(m.id) && st.get(m.id).joined ? "New password link" : "New invite link"}</button><button type="button" role="menuitem" class="danger" data-remove="${esc(m.id)}">Remove member…</button></span></span>`}</td></tr>`).join("")}
    </tbody></table>
    <h2 class="h2">Guideline PDFs</h2>
    <p class="lede">Upload each PDF once. Replacing it later keeps the notes, which are tied to page numbers — so replace it only with an edition that has the same pages, or the notes will point at the wrong places.</p>
    <div class="pdfs">${S.guidelines.map(g => `<div class="pdfrow"><div><b>${esc(g.title)}</b><div class="note">${g.pdf_path ? `${esc(g.pdf_name || "PDF")} · ${g.pages} pages · updated ${esc(fmtWhen(g.updated_at))}` : "Not uploaded yet"}</div><div class="note" id="up-${esc(g.id)}"></div></div>
      <label class="btn ${g.pdf_path ? "" : "primary"}">${g.pdf_path ? "Replace PDF…" : "Upload PDF…"}<input type="file" accept="application/pdf" data-upload="${esc(g.id)}" hidden></label></div>`).join("")}</div>
  </div>`;
  const f = $("#fInvite");
  f.onsubmit = async e => {
    e.preventDefault(); formErr(f, ""); const b = f.querySelector("[type=submit]"); busy(b, true, "Making link…");
    try {
      const r = await callFn({ action: "invite", name: f.name.value, email: f.email.value, role: f.admin.checked ? "admin" : "member", origin: siteBase() }, true);
      lastLink = { m: { name: f.name.value.trim(), email: f.email.value.trim() }, link: r.link, until: r.until, reset: r.kind === "reset" };
      if (r.kind !== "reset") lastLink = null;
      toast(r.kind === "reset" ? "They've already joined — here's a password link" : `${f.name.value.trim() || "They're"} added — send them the group link`); renderMembers();
    } catch (err) { busy(b, false); formErr(f, err.message) }
  };
  app.querySelectorAll("[data-role]").forEach(s => s.addEventListener("change", async () => {
    const { data, error } = await sb.from("profiles").update({ role: s.value }).eq("id", s.dataset.role).select();
    if (error || !data || !data.length) { toast(error ? sbErr(error) : "Couldn't change that"); renderMembers(); return } toast("Role changed");
  }));
  app.querySelectorAll("[data-reset],[data-relink]").forEach(b => b.addEventListener("click", async () => {
    closeMenus(); const m = ms.find(x => x.id === (b.dataset.reset || b.dataset.relink));
    try { const r = await callFn({ action: "reset", id: m.id, origin: siteBase() }, true); lastLink = { m, link: r.link, until: r.until, reset: r.kind === "reset" }; renderMembers(); toast(r.kind === "reset" ? "Password link ready" : "New invite link ready") } catch (err) { toast(err.message) }
  }));
  app.querySelectorAll("[data-remove]").forEach(b => b.addEventListener("click", async () => {
    closeMenus(); const m = ms.find(x => x.id === b.dataset.remove);
    if (!await ask({ title: `Remove ${m.name || m.email}?`, body: "They won't be able to sign in any more. Their notes stay, with their name on them. You can invite them again later.", ok: "Remove", danger: true })) return;
    try { await callFn({ action: "remove", id: m.id }, true); if (lastLink && lastLink.m.email === m.email) lastLink = null; toast("Removed"); renderMembers() } catch (err) { toast(err.message) }
  }));
  app.querySelector("[data-renew]")?.addEventListener("click", async () => {
    if (!await ask({ title: "Make a new group link?", body: "The current group link stops working. People who already joined aren't affected; send the new link to anyone who hasn't.", ok: "Make new link", danger: true })) return;
    try { await callFn({ action: "grouplink", origin: siteBase(), renew: true }, true); toast("New group link ready"); renderMembers() } catch (err) { toast(err.message) }
  });
  app.querySelectorAll("[data-upload]").forEach(inp => inp.addEventListener("change", () => { const file = inp.files[0]; inp.value = ""; if (file) uploadPdf(inp.dataset.upload, file) }));
}
document.addEventListener("click", async e => { const b = e.target.closest("[data-copy]"); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.copy); toast("Copied") } catch (_) { toast("Copy isn't available here — select the text instead") } });

/* upload a guideline PDF: store it, read its page count and text (for search) in the browser, save both */
async function uploadPdf(id, file) {
  const g = S.guidelines.find(x => x.id === id), st = $("#up-" + id), say = t => { if (st) st.textContent = t };
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") { toast("Choose a PDF file"); return }
  let doc; try { say("Reading the PDF…"); doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise } catch (_) { say(""); toast("That file couldn't be read as a PDF"); return }
  const n = doc.numPages;
  if (g.pdf_path && g.pages && n !== g.pages && !await ask({ title: "Different number of pages", body: `The current PDF has ${g.pages} pages and this one has ${n}. Notes are tied to page numbers, so some may land on the wrong page. Replace it anyway?`, ok: "Replace", danger: true })) { say(""); return }
  if (!g.pdf_path && g.pages && n !== g.pages && !await ask({ title: "Is this the right file?", body: `The notes brought over were made on a ${g.pages}-page PDF, and this one has ${n} pages. Upload it anyway?`, ok: "Upload" })) { say(""); return }
  const text = [];
  for (let i = 1; i <= n; i++) { say(`Reading page ${i} of ${n} for search…`); try { const p = await doc.getPage(i); const tc = await p.getTextContent(); text.push(tc.items.map(t => t.str).join(" ").replace(/\s+/g, " ").trim()) } catch (_) { text.push("") } }
  say("Uploading…");
  const path = `${id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
  const { error: ue } = await sb.storage.from("guidelines").upload(path, file, { contentType: "application/pdf", upsert: false });
  if (ue) { say(""); toast(sbErr(ue)); return }
  const old = g.pdf_path;
  const { error } = await sb.from("guidelines").update({ pdf_path: path, pdf_name: file.name, pages: n, page_text: text }).eq("id", id);
  if (error) { say(""); toast(sbErr(error)); sb.storage.from("guidelines").remove([path]); return }
  if (old) sb.storage.from("guidelines").remove([old]);
  toast("PDF saved"); renderMembers();
}

/* ---------- account ---------- */
function renderAccount() {
  const p = S.profile;
  app.innerHTML = `<div class="page narrow"><h1 class="ph">Your account</h1>
    <form class="pform card2" id="fName" novalidate><h3>Name</h3><p class="note" style="margin:0 0 12px">Shown on your notes.</p>
      <div class="pgrid"><label class="wide">Name<input name="name" value="${esc(p.name)}" required autocomplete="name"></label><label class="wide">Email<input value="${esc(p.email)}" disabled></label></div>
      <p class="ferr" hidden></p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" type="submit">Save name</button></div></form>
    <form class="pform card2" id="fPw" novalidate><h3>Password</h3>
      <div class="pgrid">${pwField("password", "New password (8 characters or more)", "new-password")}${pwField("again", "Type it again", "new-password")}</div>
      <p class="ferr" hidden></p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" type="submit">Change password</button></div></form></div>`;
  const fn = $("#fName"), fp = $("#fPw");
  fn.onsubmit = async e => {
    e.preventDefault(); formErr(fn, ""); const v = fn.name.value.trim(); if (!v) return formErr(fn, "Enter your name.");
    const { error } = await sb.from("profiles").update({ name: v }).eq("id", S.me); if (error) return formErr(fn, sbErr(error));
    S.profile.name = v; renderNav(); toast("Name saved");
  };
  fp.onsubmit = async e => {
    e.preventDefault(); formErr(fp, "");
    if (fp.password.value.length < 8) return formErr(fp, "Use a password of at least 8 characters.");
    if (fp.password.value !== fp.again.value) return formErr(fp, "The two passwords don't match.");
    const b = fp.querySelector("[type=submit]"); busy(b, true, "Saving…");
    const { error } = await sb.auth.updateUser({ password: fp.password.value }); busy(b, false);
    if (error) return formErr(fp, error.message); fp.reset(); toast("Password changed");
  };
}

/* ---------- router ---------- */
async function loadMe() {
  const { data } = await sb.auth.getSession(); const s = data.session;
  if (!s) { S.profile = null; S.me = ""; S.admin = false; canWrite = false; return false }
  if (S.profile && S.me === s.user.id) return true;
  const { data: p } = await sb.from("profiles").select("*").eq("id", s.user.id).maybeSingle();
  if (!p) { await sb.auth.signOut(); S.profile = null; return "noaccess" }
  S.profile = p; S.me = p.id; S.admin = p.role === "admin"; canWrite = true; S.names[p.id] = p.name || p.email;
  return true;
}
let routing = 0;
async function route() {
  const my = ++routing, h = location.hash || "#list", v = h.split("?")[0];
  if (v === "#accept") { if (!$("#viewer").hidden) closeViewer(); S.profile = null; renderNav(); return renderAccept() }
  if (v === "#setup") { renderNav(); return renderSetup() }
  if (v === "#join") { if (!$("#viewer").hidden) closeViewer(); S.profile = null; renderNav(); return renderJoin() }
  const ok = await loadMe(); if (my !== routing) return;
  renderNav();
  if (ok !== true) { if (!$("#viewer").hidden) closeViewer(); return renderSignin(ok === "noaccess" ? "This account doesn't have access any more. Ask Joshua if you think that's a mistake." : "") }
  if (v === "#signin") { history.replaceState(null, "", "#list"); return route() }
  if (v.startsWith("#g/")) { const q = params(h); return openGuideline(decodeURIComponent(v.slice(3)), +q.get("p") || 1, q.get("n")) }
  if (!$("#viewer").hidden) { await saveAndClose(); if (!$("#viewer").hidden) return }
  if (v === "#members") return renderMembers();
  if (v === "#account") return renderAccount();
  return renderList();
}
addEventListener("hashchange", route);
sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT" && S.profile) { S.profile = null; route() } });
route();
