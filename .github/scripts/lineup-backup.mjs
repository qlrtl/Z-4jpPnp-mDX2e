// Backup for the Scuttle lineup manager. Runs on GitHub Actions every 5 minutes.
// It acts only when the bot in the browser has gone quiet (no heartbeat for 8+ minutes),
// and only applies a pre-planned swap if Sleeper's lineup still matches what the plan expected.
const TOK = process.env.SLEEPER_TOKEN || "";
const HB = +process.env.HB || 0;
const DRY = process.env.DRY === "1";
let plan = {};
try { plan = JSON.parse(process.env.PLAN || "{}"); } catch (e) { plan = {}; }
const now = Date.now();
const say = (m) => console.log(`::notice::${m}`);
const ageMin = Math.round((now - HB) / 6e4);

async function gql(query, variables) {
  const r = await fetch("https://sleeper.com/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: TOK },
    body: JSON.stringify({ query, variables: variables || {} }),
  });
  const text = await r.text();
  let j;
  try { j = JSON.parse(text); } catch (e) { throw new Error(`HTTP ${r.status}: ${text.slice(0, 150)}`); }
  if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.data;
}

async function main() {
  if (!TOK) { say("SLEEPER_TOKEN secret is missing"); return; }
  if (!DRY && now - HB < 8 * 6e4) { console.log(`bot alive (last seen ${ageMin} min ago)`); return; }
  if (!DRY && (!plan.live || !(plan.steps || []).length)) { console.log("no live plan"); return; }
  const open = (plan.steps || []).filter((s) => now >= s.notBefore && now <= s.notAfter);
  if (!DRY && !open.length) { console.log(`bot quiet ${ageMin} min, but no swap is due yet`); return; }

  const league = plan.league || "1371745555679543296";
  const round = plan.round;
  if (!round) { say("plan has no round"); return; }
  const legs = (await gql(`{matchup_legs_raw(league_id:"${league}",round:${round}){roster_id leg starters starters_games}}`)).matchup_legs_raw || [];
  const me = legs.find((x) => x.roster_id === plan.roster && (x.leg == null || x.leg === plan.leg)) || legs.find((x) => x.roster_id === plan.roster);
  if (!me) { say("could not find our matchup"); return; }
  const curSt = me.starters || [];
  const curSg = typeof me.starters_games === "string" ? JSON.parse(me.starters_games || "{}") : (me.starters_games || {});
  if (DRY) { say(`DRY RUN: read lineup OK (${curSt.length} starters, ${Object.keys(curSg).length} locked); bot last seen ${ageMin} min ago; ${open.length} step(s) open`); return; }

  const players = await fetch("https://api.sleeper.app/v1/players/nba").then((r) => r.json()).catch(() => ({}));
  const same = (a, b) => a.join() === b.join();
  for (const s of open) {
    if (same(curSt, s.to)) { say("planned swap is already in place"); continue; }
    if (!same(curSt, s.from)) { say("lineup changed since the plan was made; skipping"); continue; }
    const inj = (players[s.in] || {}).injury_status || "";
    if (/Out|IR|Sus|Doubtful/i.test(inj)) { say(`incoming player is listed ${inj}; skipping`); continue; }
    if (Object.keys(curSg).some((p) => !s.to.includes(p))) { say("plan would move a locked player; skipping"); continue; }
    const q = "mutation update_matchup_leg($round:Int!,$leg:Int!,$league_id:Snowflake!,$roster_id:Int!,$starters:[String],$starters_games:Map){update_matchup_leg(round:$round,leg:$leg,league_id:$league_id,roster_id:$roster_id,starters:$starters,starters_games:$starters_games){starters starters_games}}";
    const r = await gql(q, { round, leg: plan.leg, league_id: league, roster_id: plan.roster, starters: s.to, starters_games: JSON.stringify(curSg) });
    say(`BACKUP APPLIED (bot quiet ${ageMin} min): ${s.why} -> ${JSON.stringify(r.update_matchup_leg.starters)}`);
    return;
  }
}
main().catch((e) => { say(`error: ${e.message}`); process.exitCode = 0; });
