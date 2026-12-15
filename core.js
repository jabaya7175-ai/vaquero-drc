/* Vaquero DRC — Design Guidelines (members' site): shared helpers and the Supabase data layer.
   The document viewer (viewer.js) is the same code as the DRC site's; this file gives it what it expects. */
const CONFIG = {
  url: "https://azkgswnlchqpyieajiin.supabase.co",
  key: "sb_publishable_n9W7NpqpK29ZUJxfJDwI9Q_JKHOPMHG",
};
const sb = window.supabase.createClient(CONFIG.url, CONFIG.key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = d => { if (!d) return ""; const t = new Date(d.length === 10 ? d + "T12:00:00" : d); return isNaN(t) ? d : t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) };
function fmtWhen(d) { const t = new Date(d); if (isNaN(t)) return ""; return t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) + " · " + t.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) }
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("on"), 2600) }
function ask({ title, body = "", ok = "Confirm", danger = false }) {
  return new Promise(res => {
    let d = $("#askDlg"); if (!d) { d = document.createElement("div"); d.id = "askDlg"; d.className = "askscrim"; document.body.appendChild(d) }
    d.innerHTML = `<div class="askbox" role="alertdialog" aria-modal="true" aria-labelledby="askT"><h3 id="askT">${esc(title)}</h3>${body ? `<p>${body}</p>` : ""}
      <div class="row" style="justify-content:flex-end;margin-top:18px"><button type="button" class="btn" data-a="0">Cancel</button><button type="button" class="btn ${danger ? "dangerfill" : "primary"}" data-a="1">${esc(ok)}</button></div></div>`;
    d.hidden = false; const prevFocus = document.activeElement;
    const k = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false) } };
    const done = v => { d.hidden = true; removeEventListener("keydown", k, true); prevFocus?.focus?.(); res(v) };
    addEventListener("keydown", k, true);
    d.onclick = e => { const b = e.target.closest("[data-a]"); if (b) done(b.dataset.a === "1"); else if (e.target === d) done(false) };
    d.querySelector('[data-a="1"]').focus();
  })
}
function askDel(what) { closeMenus(); return ask({ title: `Delete ${what}?`, body: "This can't be undone.", ok: "Delete", danger: true }) }
function closeMenus(except) { document.querySelectorAll(".kebab .menu:not([hidden])").forEach(m => { if (m !== except) { m.hidden = true; m.previousElementSibling?.setAttribute("aria-expanded", "false") } }) }
document.addEventListener("click", e => {
  const kb = e.target.closest("[data-kb]");
  if (kb) { const m = kb.nextElementSibling; const open = m.hidden; closeMenus(m); m.hidden = !open; kb.setAttribute("aria-expanded", String(open)); return }
  if (!e.target.closest(".kebab .menu") || e.target.closest("a")) closeMenus();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenus() });

/* ---------- state ---------- */
const S = { me: "", profile: null, admin: false, anns: [], replies: [], names: {}, guidelines: [], cur: null, chan: null };
let canWrite = false;              // any signed-in member can add notes
const user = null;                 // (the claude.ai site looked names up here; names come from the notes themselves)
const canEdit = a => !!(canWrite && a && (a.by === S.me || S.admin));
const annName = a => (a && (a.byName || S.names[a.by])) || "Committee member";
function nameOf(id) { return S.names[id] || "Committee member" }
async function loadNames() { }
function logAct() { } function logAnnNew() { } function logAnnStatus() { }
const annLabel = a => (a.note || a.text || "").slice(0, 60);
/* the DRC site's markup tools aren't part of this site */
const MK = { on: false, sel: null, edit: null };
function drawMarks() { } function vwTags() { } function mkEndText() { } function mkBar() { } function redrawMarks() { }

/* ---------- changes made since the document was opened, so "Discard changes" can undo them ---------- */
const SESSION = { log: [] };
const logHas = (t, id) => SESSION.log.some(e => e.t === t && e.id === id);
function logAdd(t, id, ann) { SESSION.log.push({ t, id, ann }) }
function logOrig(t, id, orig) { if (logHas(t[0] === "n" ? "note+" : "reply+", id) || logHas(t, id)) return; SESSION.log.push({ t, id, orig }) }
function logGone(t, id) {   // something was deleted: what was added this session simply leaves the log
  SESSION.log = SESSION.log.filter(e => !(e.id === id || (t === "note" && e.ann === id)));
}
const sessionCount = () => SESSION.log.length;

/* ---------- notes: Supabase rows ⇄ the viewer's shape ---------- */
const mapAnn = r => ({ id: r.id, doc: "g:" + r.guideline_id, page: r.page, rects: r.rects || [], text: r.text || "", kind: r.kind, note: r.note || "", status: r.status || "",
  by: r.author, byName: r.author_name, at: r.at, edited: r.edited });
function upsertAnn(r) { const a = mapAnn(r); const i = S.anns.findIndex(x => x.id === a.id); if (i >= 0) S.anns[i] = a; else S.anns.push(a); annsChanged() }
const mapReply = r => ({ id: r.id, ann: r.annotation_id, body: r.body || "", by: r.author, byName: r.author_name, at: r.at, edited: r.edited });
function upsertReply(r) { const x = mapReply(r); const i = S.replies.findIndex(y => y.id === x.id); if (i >= 0) S.replies[i] = x; else S.replies.push(x); annsChanged() }
function dropReply(id) { const i = S.replies.findIndex(x => x.id === id); if (i >= 0) { S.replies.splice(i, 1); annsChanged() } }
function dropAnn(id) { S.replies = S.replies.filter(r => r.ann !== id); const i = S.anns.findIndex(x => x.id === id); if (i >= 0) { S.anns.splice(i, 1); annsChanged() } }
let annT = 0;
function annsChanged() {
  if (annT) return; annT = requestAnimationFrame(() => {
    annT = 0; if (typeof renderSide === "function" && !$("#viewer").hidden) { renderSide(); redrawAllAnns() }
    if (typeof onAnnsChanged === "function") onAnnsChanged();
  })
}
const sbErr = e => { const m = (e && e.message) || "Something went wrong"; return /JWT|session|not authenticated/i.test(m) ? "Your sign-in expired. Sign in again." : m };
/* the viewer writes through db.collection(...).add / db.doc(...).update|delete, as on the DRC site */
const db = {
  collection() {
    return {
      async add(d) {
        const row = { guideline_id: S.cur.id, page: d.page, rects: d.rects || [], text: d.text || "", kind: d.kind, note: d.note || "", status: d.status || (d.kind === "revision" ? "open" : "") };
        const { data, error } = await sb.from("annotations").insert(row).select().single();
        if (error) throw error; upsertAnn(data); logAdd("note+", data.id); return { id: data.id };
      }
    }
  },
  doc(path) {
    const id = path.split("/")[1];
    return {
      async update(u) {
        const p = {}; if ("note" in u) p.note = String(u.note ?? ""); if ("status" in u) p.status = u.status;
        { const a = S.anns.find(x => x.id === id); if (a) logOrig("note~", id, { note: a.note || "", status: a.status || "", edited: a.edited || null }) }
        const { data, error } = await sb.from("annotations").update(p).eq("id", id).select();
        if (error) throw error; if (!data || !data.length) throw new Error("You can only change your own notes.");
        upsertAnn(data[0]);
      },
      async delete() { const { error } = await sb.from("annotations").delete().eq("id", id); if (error) throw error; logGone("note", id); dropAnn(id) },
    }
  },
};
async function write(path, fn) { try { return await fn() } catch (e) { toast(sbErr(e)); throw e } }
async function trashDoc(path) { await write(path, () => db.doc(path).delete()) }
