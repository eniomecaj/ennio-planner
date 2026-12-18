// Planner widget for Scriptable (iPhone). Shows today's next blocks, Top 3 and habits.
// Setup: install Scriptable from the App Store, paste this as a new script, run it once to sign in,
// then add a Scriptable widget to your Home Screen and pick this script.
const SB_URL = "https://rklcbvzwzyhhjgmqsbzf.supabase.co";
const SB_KEY = "sb_publishable_3gKzyWIvAE-7LyJlNLANSQ_oHNMt4UO";
const APP_URL = "https://eniomecaj.github.io/ennio-planner/";
const ORANGE = new Color("#ff7a1a"), BG = new Color("#0b0b0d"), MUT = new Color("#8b8b94"), TXT = Color.white();

const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtT = m => { let h = Math.floor(m / 60) % 24, mm = m % 60; const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return mm ? `${h}:${pad(mm)}${ap}` : `${h}${ap}`; };

async function token() {
  let rt = Keychain.contains("planner_rt") ? Keychain.get("planner_rt") : null;
  const call = async (grant, body) => {
    const r = new Request(`${SB_URL}/auth/v1/token?grant_type=${grant}`);
    r.method = "POST"; r.headers = { apikey: SB_KEY, "Content-Type": "application/json" }; r.body = JSON.stringify(body);
    const j = await r.loadJSON(); if (!j.access_token) throw new Error(j.error_description || j.msg || "Sign-in failed");
    Keychain.set("planner_rt", j.refresh_token); return j;
  };
  if (rt) { try { return await call("refresh_token", { refresh_token: rt }); } catch (e) { Keychain.remove("planner_rt"); } }
  if (config.runsInWidget) throw new Error("Open Scriptable and run this script once to sign in.");
  const a = new Alert(); a.title = "Sign in to your planner";
  a.addTextField("Email"); a.addSecureTextField("Password"); a.addAction("Sign in"); a.addCancelAction("Cancel");
  if ((await a.present()) === -1) throw new Error("Cancelled");
  return await call("password", { email: a.textFieldValue(0), password: a.textFieldValue(1) });
}

async function load() {
  const tk = await token(), today = ymd(new Date());
  const r = new Request(`${SB_URL}/rest/v1/planner_docs?select=id,j&id=in.(core,events,dates,d${today})`);
  r.headers = { apikey: SB_KEY, Authorization: `Bearer ${tk.access_token}` };
  const rows = await r.loadJSON(); const doc = {};
  (rows || []).forEach(x => { try { doc[x.id] = JSON.parse(x.j); } catch (e) {} });
  const core = doc.core || {}, events = (doc.events || {}).items || [], day = ((doc["d" + today] || {}).day) || {};
  const dow = new Date().getDay();
  const occ = events.filter(e => {
    if (e.yearly) return today.slice(5) === e.yearly;
    if (e.days) return e.days.includes(dow) && today >= (e.from || "") && (!e.until || today <= e.until) && !(e.skip || []).includes(today);
    if (e.endDate) return today >= e.date && today <= e.endDate;
    return e.date === today;
  }).sort((a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || (a.start || 0) - (b.start || 0));
  let next = null;
  ((doc.dates || {}).items || []).forEach(o => { if (!o.date) return; let d = o.date;
    if (o.yearly) { const y = +today.slice(0, 4); d = `${y}-${o.date.slice(5)}`; if (d < today) d = `${y + 1}-${o.date.slice(5)}`; }
    if (d < today) return; const n = Math.round((new Date(d + "T12:00") - new Date(today + "T12:00")) / 864e5);
    if (!next || n < next.n) next = { n, name: (o.em ? o.em + " " : "") + o.name }; });
  return { core, occ, day, next };
}

function build(data, err) {
  const w = new ListWidget(); w.backgroundColor = BG; w.url = APP_URL; w.setPadding(14, 14, 14, 14);
  const fam = config.widgetFamily || "medium";
  if (err) { const t = w.addText(err); t.textColor = MUT; t.font = Font.systemFont(12); return w; }
  const { core, occ, day, next } = data, now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
  const head = w.addStack(); head.centerAlignContent();
  const d = head.addText(now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase());
  d.font = Font.boldSystemFont(13); d.textColor = ORANGE; head.addSpacer();
  const habits = core.habits || [], hd = habits.filter(h => (day.habits || {})[h.id]).length;
  const top = (day.top3 || []).filter(x => x.t && x.t.trim()), td = top.filter(x => x.d).length;
  const st = head.addText(`✓ ${hd}/${habits.length}  ★ ${td}/${top.length || 3}`); st.font = Font.mediumMonospacedSystemFont(11); st.textColor = MUT;
  w.addSpacer(8);
  const done = day.done || {};
  const timed = occ.filter(e => !e.allDay && e.end > nm);
  const list = (fam === "small" ? timed.slice(0, 2) : timed.slice(0, 4));
  if (!list.length) { const t = w.addText("Nothing else booked today"); t.textColor = MUT; t.font = Font.systemFont(13); }
  list.forEach((e, i) => {
    const row = w.addStack(); row.centerAlignContent();
    const tm = row.addText(fmtT(e.start)); tm.font = Font.mediumMonospacedSystemFont(11); tm.textColor = (e.start <= nm) ? ORANGE : MUT; tm.minimumScaleFactor = .8;
    row.addSpacer(8);
    const ti = row.addText(e.title); ti.font = Font.semiboldSystemFont(fam === "small" ? 12 : 14); ti.textColor = done[e.id] ? MUT : TXT; ti.lineLimit = 1;
    if (i < list.length - 1) w.addSpacer(5);
  });
  if (fam !== "small" && top.length) {
    w.addSpacer(8); const nxt = top.find(x => !x.d);
    if (nxt) { const t = w.addText("Top 3 · " + nxt.t); t.font = Font.systemFont(12); t.textColor = MUT; t.lineLimit = 1; }
  }
  w.addSpacer();
  if (fam !== "small") {
    const foot = w.addStack(); foot.centerAlignContent();
    const wt = core.targets && core.targets.water || 8;
    const a = foot.addText(`≈ ${day.water || 0}/${wt}  ↗ ${day.move || 0}m`); a.font = Font.mediumMonospacedSystemFont(11); a.textColor = MUT;
    foot.addSpacer();
    if (next) { const b = foot.addText(`${next.n === 0 ? "Today" : next.n + "d"} · ${next.name}`); b.font = Font.semiboldSystemFont(11); b.textColor = new Color("#ff7a90"); b.lineLimit = 1; }
  }
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  return w;
}

let widget;
try { widget = build(await load()); } catch (e) { widget = build(null, e.message); }
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentMedium();
Script.complete();
