// Scuttle lineup manager, running on GitHub Actions instead of the browser pane.
// Loads the exact same bot.js + lineup.js the browser uses, with small shims, and ticks every minute
// while any of your players has a game live or starting soon. Before GitHub's 6-hour job limit it
// starts a fresh copy of itself (relay), and exits when there is nothing to watch.
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const LIVE = process.env.LIVE === "1";
const MAX_MIN = +(process.env.MAX_MIN || 330);        // run length before handing off
const TICK_MS = 60e3;
const LOOKAHEAD_MS = 30 * 36e5;                         // stay on if a game starts within 6 hours
const started = Date.now();
const say = (m) => console.log(m);
const note = (m) => console.log(`::notice::${m}`);

if (!process.env.SLEEPER_TOKEN) { note("SLEEPER_TOKEN secret is missing"); process.exit(0); }

// ---- browser shims ----
const store = {
  token: process.env.SLEEPER_TOKEN,
  scuttle_lineup_cfg: JSON.stringify({ live: LIVE, fbHorizonMin: 1440, fbLeadMin: 240 }),
  scuttle_season: JSON.stringify({ players: {} }),
};
globalThis.window = globalThis;
globalThis.__ghRunner = true;
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
for (const k of ["token"]) Object.defineProperty(globalThis.localStorage, k, { get: () => store[k], enumerable: true });

// player list (names, positions, injuries)
globalThis.__scAllP = await fetch("https://api.sleeper.app/v1/players/nba").then((r) => r.json());
globalThis.__scAllPAt = Date.now();

(0, eval)(fs.readFileSync(path.join(DIR, "bot.js"), "utf8"));
(0, eval)(fs.readFileSync(path.join(DIR, "lineup.js"), "utf8"));
window.SleeperBot.stop && window.SleeperBot.stop();
window.ScuttleLineup.stop && window.ScuttleLineup.stop();

// recent form: last-10 average from each player's game history (what the browser reads from season data)
let lastSnap = null;
const origSnap = window.SleeperBot.snapshot;
window.SleeperBot.snapshot = async (...a) => {
  const s = await origSnap(...a);
  if (s) {
    lastSnap = s;
    const pl = {};
    for (const p in s.players) {
      const h = (s.players[p].hist || []).filter((x) => x > 0).slice(-10);
      if (h.length) pl[p] = { l10: h.reduce((x, y) => x + y, 0) / h.length };
    }
    store.scuttle_season = JSON.stringify({ players: pl });
  }
  return s;
};

// ---- relay helpers ----
async function dispatchNext() {
  const repo = process.env.GITHUB_REPOSITORY, tok = process.env.GITHUB_TOKEN;
  if (!repo || !tok) return say("no GITHUB_TOKEN; not handing off");
  const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/lineup-runner.yml/dispatches`, {
    method: "POST",
    headers: { authorization: `Bearer ${tok}`, accept: "application/vnd.github+json", "content-type": "application/json" },
    body: JSON.stringify({ ref: process.env.GITHUB_REF_NAME || "main", inputs: { live: LIVE ? "1" : "0" } }),
  });
  say(`handed off to a fresh run (HTTP ${r.status})`);
}

function watchState() {
  const s = lastSnap; if (!s) return { live: false, next: null };
  const now = Date.now(); let live = false, next = null;
  for (const p of s.ids || []) {
    if ((s.sg || {})[p]) continue; // locked players no longer matter this week
    for (const g of (s.players[p] || {}).games || []) {
      if (g.status !== "pre_game" && g.status !== "complete") live = true;
      if (g.status === "pre_game" && g.start > now && (next == null || g.start < next)) next = g.start;
    }
  }
  return { live, next };
}

// ---- main loop ----
let seen = 0, idleTicks = 0;
note(`lineup runner started (${LIVE ? "LIVE" : "read-only test"})`);
while (true) {
  await window.ScuttleLineup.tick();
  const L = window.ScuttleLineup.logs;
  for (; seen < L.length; seen++) {
    const line = L[seen];
    if (/applied|skipped|error|practice mode/.test(line)) note(line.slice(0, 400)); else say(line.slice(0, 1500));
  }
  if (seen > 250) { L.splice(0, L.length); seen = 0; }

  const { live, next } = watchState(), now = Date.now();
  const soon = next != null && next - now < LOOKAHEAD_MS;
  if (!live && !soon) {
    if (++idleTicks >= 2) { note(`nothing to watch (next game ${next ? new Date(next).toLocaleString("en-US", { timeZone: "America/New_York" }) : "none this week"}); stopping until the schedule wakes me`); break; }
  } else idleTicks = 0;

  const ranMin = (now - started) / 6e4;
  // hand off near the time limit, but never in the 10 minutes before a tip-off or while a game is in its final stretch
  if (ranMin > MAX_MIN && !(next && next - now < 10 * 6e4)) { if (LIVE) await dispatchNext(); else say("read-only test: not handing off"); break; }
  if (ranMin > MAX_MIN + 20) { if (LIVE) await dispatchNext(); else say("read-only test: not handing off"); break; }

  // check every minute when something is close; every 10 minutes when the next game is hours away
  const far = !live && next && next - now > 90 * 6e4;
  await new Promise((r) => setTimeout(r, far ? 10 * TICK_MS : TICK_MS));
}
process.exit(0);
