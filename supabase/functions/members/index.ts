// Vaquero DRC — Design Guidelines site: member management (Edge Function "members").
//   setup  — first administrator (needs the one-time setup code; works only while there's no admin)
//   invite — admin: make a 14-day invite link (a reset link if the person already has an account)
//   reset  — admin: make a 14-day password-reset link for a member
//   remove — admin: delete a member's account (their notes stay, with their name)
//   links  — admin: who has joined, and each pending link (shown again on the Members page)
//   grouplink — admin: the one shared join link for everyone on the member list (renew: make a new one)
//   join   — anyone with the shared link whose email is on the member list and who hasn't joined yet: set name + password
//   peek   — anyone holding a link: whose link is it, and is it still good?
//   redeem — anyone holding a link: set the password (the link then stops working)
// Links point at the site itself and carry a random token. Its SHA-256 is what's checked; the token itself is kept
// (private schema, admin-only via "links") until the link is used, replaced or expires, so it can be shown again.
// Supabase sends no email: Joshua sends the link from his own Gmail.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const LINK_DAYS = 14;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (msg: string, status = 400) => out({ error: msg }, status);

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function newToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const cleanEmail = (e: unknown) => String(e ?? "").trim().toLowerCase();
const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const okPassword = (p: string) => p.length >= 8;
function siteBase(o: unknown) {
  try {
    const u = new URL(String(o));
    if (u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin + u.pathname.replace(/[^/]*$/, "");
  } catch (_) { /* fall through */ }
  return null;
}

async function caller(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || token.split(".").length !== 3) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: p } = await admin.from("profiles").select("id,role,email,name").eq("id", data.user.id).maybeSingle();
  return p ? { user: data.user, profile: p } : null;
}

// a person who has never signed in gets a welcome invite; someone who has gets a password-reset link
async function linkKind(uid: string): Promise<"invite" | "reset"> {
  const { data } = await admin.auth.admin.getUserById(uid);
  return data?.user?.last_sign_in_at ? "reset" : "invite";
}
async function issueLink(uid: string, kind: "invite" | "reset", base: string) {
  const token = newToken();
  const { error } = await admin.rpc("svc_invite_put", { h: await sha256(token), uid, k: kind, days: LINK_DAYS, tok: token });
  if (error) throw error;
  const until = new Date(Date.now() + LINK_DAYS * 864e5).toISOString();
  return { link: `${base}#accept?k=${token}`, until };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("POST only", 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch (_) { return fail("Bad request"); }
  const action = String(body.action || "");

  try {
    /* ---------- no sign-in needed ---------- */
    if (action === "setup") {
      const { data: need } = await admin.rpc("setup_needed");
      if (!need) return fail("This site already has an administrator.", 409);
      const { data: hash } = await admin.rpc("setup_code_hash");
      if (!hash || (await sha256(String(body.code || "").trim().toUpperCase())) !== hash) return fail("That setup code isn't right.", 403);
      const email = cleanEmail(body.email), name = String(body.name || "").trim().slice(0, 80), password = String(body.password || "");
      if (!okEmail(email)) return fail("Enter a valid email address.");
      if (!okPassword(password)) return fail("Use a password of at least 8 characters.");
      const c = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
      if (c.error) return fail(c.error.message);
      const { data: claimed, error } = await admin.rpc("setup_first_admin", { uid: c.data.user!.id, mail: email, nm: name });
      if (error) { await admin.auth.admin.deleteUser(c.data.user!.id); return fail(error.message); }
      return out({ ok: true, claimed });
    }
    if (action === "join") {
      const code = String(body.code || "");
      const want = await admin.rpc("svc_setting_get", { k: "join_code_sha256" });
      if (!code || !want.data || (await sha256(code)) !== want.data) return fail("This link isn't valid any more. Ask Joshua for the current one.", 403);
      const email = cleanEmail(body.email), name = String(body.name || "").trim().slice(0, 80), password = String(body.password || "");
      if (!okEmail(email)) return fail("Enter a valid email address.");
      const { data: t } = await admin.rpc("svc_join_target", { mail: email });
      if (!t) return fail("That email isn't on the member list. Use the address Joshua has for you, or ask him to add it.", 404);
      if (t.joined) return fail("You've already joined. Sign in with your email and password; if you've forgotten it, ask Joshua for a password link.", 409);
      if (!name) return fail("Enter your name, so others know who wrote your notes.");
      if (!okPassword(password)) return fail("Use a password of at least 8 characters.");
      const r = await admin.auth.admin.updateUserById(t.user_id, { password, email_confirm: true });
      if (r.error) return fail(r.error.message);
      await admin.from("profiles").update({ name }).eq("id", t.user_id);
      await admin.rpc("svc_invites_close", { uid: t.user_id });
      return out({ ok: true, email });
    }
    if (action === "peek" || action === "redeem") {
      const h = await sha256(String(body.token || ""));
      const { data: inv } = await admin.rpc("svc_invite_get", { h });
      if (!inv) return fail("This link isn't valid. Ask for a new one.", 404);
      if (!inv.valid) return fail(inv.used ? "This link has already been used, or a newer one was sent. Ask for a new one if you need it." : "This link has expired. Ask for a new one.", 410);
      if (action === "peek") return out({ ok: true, email: inv.email, name: inv.name, kind: inv.kind });
      const password = String(body.password || "");
      if (!okPassword(password)) return fail("Use a password of at least 8 characters.");
      const r = await admin.auth.admin.updateUserById(inv.user_id, { password, email_confirm: true });
      if (r.error) return fail(r.error.message);
      const { data: used } = await admin.rpc("svc_invite_use", { h });
      if (!used) return fail("This link was just used. Ask for a new one.", 410);
      const name = String(body.name || "").trim().slice(0, 80);
      if (name) await admin.from("profiles").update({ name }).eq("id", inv.user_id);
      return out({ ok: true, email: inv.email });
    }

    /* ---------- administrators only ---------- */
    const me = await caller(req);
    if (!me || me.profile.role !== "admin") return fail("Only an administrator can do this.", 403);

    if (action === "invite") {
      const email = cleanEmail(body.email), name = String(body.name || "").trim().slice(0, 80);
      const role = body.role === "admin" ? "admin" : "member";
      const base = siteBase(body.origin);
      if (!okEmail(email)) return fail("Enter a valid email address.");
      if (!base) return fail("Unknown site address.");
      let { data: uid } = await admin.rpc("svc_user_id_by_email", { mail: email });
      let existed = !!uid;
      if (!uid) {
        const c = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { name } });
        if (c.error) return fail(c.error.message);
        uid = c.data.user!.id;
      }
      const { data: had } = await admin.from("profiles").select("id,name,role").eq("id", uid).maybeSingle();
      const { error } = await admin.from("profiles").upsert({ id: uid, email, name: name || had?.name || "", role: had ? had.role : role });
      if (error) return fail(error.message);
      existed = existed && !!had;
      const kind = await linkKind(uid as string);
      const { link, until } = await issueLink(uid as string, kind, base);
      return out({ ok: true, id: uid, link, until, existed, kind });
    }
    if (action === "reset") {
      const base = siteBase(body.origin);
      if (!base) return fail("Unknown site address.");
      const { data: p } = await admin.from("profiles").select("id").eq("id", String(body.id || "")).maybeSingle();
      if (!p) return fail("No such member.", 404);
      const kind = await linkKind(p.id);
      const { link, until } = await issueLink(p.id, kind, base);
      return out({ ok: true, link, until, kind });
    }
    if (action === "links") {
      // each member: joined yet? and their current unused link, so the Members page can show it again
      const base = siteBase(body.origin);
      if (!base) return fail("Unknown site address.");
      const { data, error } = await admin.rpc("svc_member_links");
      if (error) return fail(error.message);
      return out({ ok: true, members: (data || []).map((r: { user_id: string; joined: boolean; token: string | null; kind: string | null; expires_at: string | null }) => ({
        id: r.user_id, joined: r.joined,
        link: r.token ? `${base}#accept?k=${r.token}` : null, kind: r.kind, until: r.expires_at,
      })) });
    }
    if (action === "grouplink") {
      const base = siteBase(body.origin);
      if (!base) return fail("Unknown site address.");
      let { data: tok } = await admin.rpc("svc_setting_get", { k: "join_code" });
      if (!tok || body.renew) {
        tok = newToken().slice(0, 24);
        await admin.rpc("svc_setting_put", { k: "join_code", v: tok });
        await admin.rpc("svc_setting_put", { k: "join_code_sha256", v: await sha256(tok) });
      }
      return out({ ok: true, link: `${base}#join?c=${tok}` });
    }
    if (action === "remove") {
      const id = String(body.id || "");
      if (id === me.user.id) return fail("You can't remove yourself.");
      const { data: p } = await admin.from("profiles").select("id,role").eq("id", id).maybeSingle();
      if (!p) return fail("No such member.", 404);
      if (p.role === "admin") {
        const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
        if ((count || 0) <= 1) return fail("Keep at least one administrator.");
      }
      const r = await admin.auth.admin.deleteUser(id);
      if (r.error) return fail(r.error.message);
      return out({ ok: true });
    }
    return fail("Unknown action.");
  } catch (e) {
    return fail((e as Error).message || "Something went wrong.", 500);
  }
});
